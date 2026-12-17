// Read-only view of the media stack for the tracker: what Jellyfin says you watched, and what Sonarr/Radarr
// have on disk. Nothing here writes to Jellyfin or the *arr apps.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Keys come from env vars in development, or from systemd credentials in production
// (jellyfin.key holds the bare key; stack.env is the media stack's env file, of which only the two *arr keys are read).
export function readKeys(env) {
  const keys = { jellyfinKey: env.JELLYFIN_KEY, sonarrKey: env.SONARR_API_KEY, radarrKey: env.RADARR_API_KEY };
  const dir = env.CREDENTIALS_DIRECTORY;
  if (dir) {
    keys.jellyfinKey = readFileSync(join(dir, 'jellyfin.key'), 'utf8').trim();
    for (const line of readFileSync(join(dir, 'stack.env'), 'utf8').split('\n')) {
      const [k, ...v] = line.split('=');
      if (k === 'SONARR_API_KEY') keys.sonarrKey = v.join('=').trim();
      if (k === 'RADARR_API_KEY') keys.radarrKey = v.join('=').trim();
    }
  }
  for (const [k, v] of Object.entries(keys)) if (!v) throw new Error(`missing ${k}`);
  return keys;
}

async function getJson(url, headers) {
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`${new URL(url).port} ${r.status} ${new URL(url).pathname}`);
  return r.json();
}

// Position of episode (season, ep) in the whole series, counting every regular (non-special) episode before it.
// The tracker counts progress the same way: "ep 77" means 77 episodes in, across all seasons.
// eps: [{s, e}] for every known episode of the series (Sonarr's list includes ones not on disk).
export function absolutePosition(eps, season, ep) {
  return eps.filter((x) => x.s > 0 && (x.s < season || (x.s === season && x.e <= ep))).length;
}

// The furthest regular episode marked played, or null.
export function furthestPlayed(played) {
  let best = null;
  for (const p of played) {
    if (!(p.s > 0)) continue;
    if (!best || p.s > best.s || (p.s === best.s && p.e > best.e)) best = p;
  }
  return best;
}

export async function loadStack(cfg) {
  const jf = { Authorization: `MediaBrowser Token="${cfg.jellyfinKey}"` };
  const users = await getJson(`${cfg.jellyfinUrl}/Users`, jf);
  const user = cfg.jellyfinUser ? users.find((u) => u.Name === cfg.jellyfinUser) : users[0];
  if (!user) throw new Error(`Jellyfin user "${cfg.jellyfinUser}" not found`);
  const base = `${cfg.jellyfinUrl}/Users/${user.Id}/Items?Recursive=true`;

  const [libItems, playedEps, series, movies] = await Promise.all([
    getJson(`${base}&IncludeItemTypes=Series,Movie&Fields=ProviderIds`, jf),
    getJson(`${base}&IncludeItemTypes=Episode&IsPlayed=true`, jf),
    getJson(`${cfg.sonarrUrl}/api/v3/series`, { 'X-Api-Key': cfg.sonarrKey }),
    getJson(`${cfg.radarrUrl}/api/v3/movie`, { 'X-Api-Key': cfg.radarrKey }),
  ]);

  const playedBySeries = new Map();
  for (const e of playedEps.Items) {
    const list = playedBySeries.get(e.SeriesId) || [];
    list.push({ s: e.ParentIndexNumber, e: e.IndexNumber, last: e.UserData?.LastPlayedDate || null });
    playedBySeries.set(e.SeriesId, list);
  }
  const sonarrByTvdb = new Map(series.map((s) => [String(s.tvdbId), s]));
  const sonarrByImdb = new Map(series.filter((s) => s.imdbId).map((s) => [s.imdbId, s]));
  const radarrByImdb = new Map(movies.filter((m) => m.imdbId).map((m) => [m.imdbId, m]));
  const radarrByTmdb = new Map(movies.map((m) => [String(m.tmdbId), m]));

  const items = [];
  const seen = new Set();
  for (const it of libItems.Items) {
    const ids = it.ProviderIds || {};
    if (it.Type === 'Series') {
      const son = sonarrByTvdb.get(ids.Tvdb) || sonarrByImdb.get(ids.Imdb);
      if (son) seen.add(son);
      const played = playedBySeries.get(it.Id) || [];
      const top = furthestPlayed(played);
      let pos = null;
      if (top) {
        // Sonarr knows every episode, so its numbering gives the true position; without it, only what's on disk.
        const eps = son ? await sonarrEpisodes(cfg, son.id) : await jellyfinEpisodes(cfg, jf, it.Id, user.Id);
        pos = absolutePosition(eps, top.s, top.e);
      }
      const last = played.map((p) => p.last).filter(Boolean).sort().pop() || null;
      items.push({
        kind: 'series', title: it.Name, imdb: ids.Imdb || son?.imdbId || null,
        jf: { id: it.Id, pos, at: top ? { s: top.s, e: top.e } : null, last },
        arr: son ? sonarrInfo(son) : null,
      });
    } else {
      const rad = radarrByImdb.get(ids.Imdb) || radarrByTmdb.get(ids.Tmdb);
      if (rad) seen.add(rad);
      items.push({
        kind: 'movie', title: it.Name, imdb: ids.Imdb || rad?.imdbId || null,
        jf: { id: it.Id, played: !!it.UserData?.Played, last: it.UserData?.LastPlayedDate || null },
        arr: rad ? radarrInfo(rad) : null,
      });
    }
  }
  // Monitored in Sonarr/Radarr but nothing in Jellyfin yet (not downloaded, or still importing).
  for (const s of series) if (!seen.has(s)) items.push({ kind: 'series', title: s.title, imdb: s.imdbId || null, jf: null, arr: sonarrInfo(s) });
  for (const m of movies) if (!seen.has(m)) items.push({ kind: 'movie', title: m.title, imdb: m.imdbId || null, jf: null, arr: radarrInfo(m) });

  return { jellyfinUser: user.Name, items };
}

async function sonarrEpisodes(cfg, seriesId) {
  const eps = await getJson(`${cfg.sonarrUrl}/api/v3/episode?seriesId=${seriesId}`, { 'X-Api-Key': cfg.sonarrKey });
  return eps.map((e) => ({ s: e.seasonNumber, e: e.episodeNumber }));
}

async function jellyfinEpisodes(cfg, jf, seriesId, userId) {
  const r = await getJson(`${cfg.jellyfinUrl}/Shows/${seriesId}/Episodes?userId=${userId}`, jf);
  return r.Items.map((e) => ({ s: e.ParentIndexNumber, e: e.IndexNumber }));
}

function sonarrInfo(s) {
  const st = s.statistics || {};
  return { app: 'sonarr', monitored: !!s.monitored, have: st.episodeFileCount || 0, aired: st.episodeCount || 0, next: s.nextAiring || null, ended: s.status === 'ended' };
}

function radarrInfo(m) {
  return { app: 'radarr', monitored: !!m.monitored, hasFile: !!m.hasFile, available: !!m.isAvailable, release: m.digitalRelease || m.physicalRelease || m.inCinemas || null };
}
