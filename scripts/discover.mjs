// Adds new picks to Discover (the "New picks" list), up to 10 of each kind per run:
//   Films: Radarr's recommendations from your Radarr library.
//   Anime: AniList's recommendations for anime you rated 4 or more.
//   TV:    TVmaze's best-rated scripted shows in English from the last two years.
//
// Run from the app folder:
//   node --env-file=.env scripts/discover.mjs [--write] [movie] [anime] [tv]
//
// Arguments:
//   --write             save the picks; without it the script only reports
//   movie, anime, tv    only these kinds; default: all three
//   --help, -h          show this text
//
// Settings (environment variables; `node --env-file=.env` reads them from .env, see .env.example):
//   JELLYFIN_KEY, SONARR_API_KEY, RADARR_API_KEY   required, also by scripts that don't use all three
//   JELLYFIN_URL   default http://127.0.0.1:8096
//   JELLYFIN_USER  whose progress to read, default: Jellyfin's first user
//   SONARR_URL     default http://127.0.0.1:8989
//   RADARR_URL     default http://127.0.0.1:7878
//   TRACKARR_URL   the Trackarr server to read and change, default http://127.0.0.1:<PORT>
//   PORT           used only when TRACKARR_URL is not set, default 8075
//
// Needs: Node 24 or newer, the Trackarr server running, Sonarr and Radarr running, and internet access.
//
// Changes: adds picks to Discover. Anything on your list or already in Discover is skipped. Titles you hid in the
// page are the blacklist (Discover > Blacklist) and are never added again. How many picks and the lowest scores
// are the constants below.
// Output: the picks and the full blacklist, on the screen.
//
// Example, new films and anime:
//   node --env-file=.env scripts/discover.mjs --write movie anime
import { details } from '../lib/lookup.mjs';
import { stackConfig } from '../lib/stack.mjs';
import { getAll, putDoc, knownIndex, slug, malId, args, helpIfAsked } from '../lib/client.mjs';

const PICKS = 10; // new picks per kind per run
const MIN_SCORE = { movie: 7.0, anime: 78, tv: 7.5 }; // IMDb /10, AniList /100, TVmaze /10
const MIN_IMDB_VOTES = 25_000;
const MIN_ANIME_RATING = 4;
const TV_YEARS = 2;

await helpIfAsked(import.meta.filename);
const cfg = stackConfig();
const write = args.has('--write');
const asked = ['movie', 'anime', 'tv'].filter((d) => args.has(d));
const domains = asked.length ? asked : ['movie', 'anime', 'tv'];
const all = await getAll();
const known = knownIndex(all);

async function json(url, options) {
  const r = await fetch(url, { ...options, signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`);
  return r.json();
}

// Each source returns candidates [{title, imdb?, mal?, why}], best first.
const sources = {
  async movie() {
    const list = await json(`${cfg.radarrUrl}/api/v3/importlist/movie?includeRecommendations=true`, { headers: { 'X-Api-Key': cfg.radarrKey } });
    return list
      .filter((m) => m.isRecommendation && !m.isExisting && !m.isExcluded && m.imdbId && (m.ratings?.imdb?.value || 0) >= MIN_SCORE.movie && (m.ratings?.imdb?.votes || 0) >= MIN_IMDB_VOTES)
      .sort((a, b) => b.ratings.imdb.value - a.ratings.imdb.value)
      .map((m) => ({ title: m.title, imdb: m.imdbId, why: `Recommended from your Radarr library, IMDb ★ ${m.ratings.imdb.value}` }));
  },
  async anime() {
    const liked = all.shows.filter((s) => s.domain === 'anime' && s.rating >= MIN_ANIME_RATING && malId(s.mal));
    const query = `query($ids:[Int]){Page(perPage:50){media(idMal_in:$ids,type:ANIME){idMal title{english romaji}
      recommendations(sort:RATING_DESC,perPage:8){nodes{rating mediaRecommendation{idMal title{english romaji} format averageScore isAdult}}}}}}`;
    const r = await json('https://graphql.anilist.co', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query, variables: { ids: liked.map((s) => malId(s.mal)) } }) });
    const recs = new Map();
    for (const m of r.data.Page.media) {
      for (const n of m.recommendations.nodes) {
        const x = n.mediaRecommendation;
        if (!x?.idMal || x.isAdult || !['TV', 'ONA', 'MOVIE'].includes(x.format) || (x.averageScore || 0) < MIN_SCORE.anime) continue;
        const prev = recs.get(x.idMal);
        if (prev) { prev.votes += n.rating; continue; }
        recs.set(x.idMal, { title: x.title.english || x.title.romaji, mal: x.idMal, votes: n.rating, why: `Fans of ${m.title.english || m.title.romaji} recommend it, AniList ${x.averageScore}%` });
      }
    }
    return [...recs.values()].sort((a, b) => b.votes - a.votes);
  },
  async tv() {
    // TVmaze pages its index by show id, so the newest shows are on the last pages.
    let last = 300;
    while ((await fetch(`https://api.tvmaze.com/shows?page=${last + 1}`)).ok) last++;
    const since = String(new Date().getFullYear() - TV_YEARS);
    const shows = [];
    for (let p = last; p > 0; p--) {
      const page = await json(`https://api.tvmaze.com/shows?page=${p}`);
      shows.push(...page);
      if (page.every((s) => !s.premiered || s.premiered < since)) break;
    }
    return shows
      .filter((s) => s.type === 'Scripted' && s.language === 'English' && s.premiered >= since && s.externals?.imdb && (s.rating?.average || 0) >= MIN_SCORE.tv)
      .sort((a, b) => b.rating.average - a.rating.average)
      .map((s) => ({ title: s.name, imdb: s.externals.imdb, why: `New on ${(s.webChannel || s.network)?.name || 'TV'} since ${s.premiered.slice(0, 4)}, TVmaze ★ ${s.rating.average}` }));
  },
};

let order = Math.max(0, ...all.discover.map((x) => x.order || 0));
const report = [];
for (const domain of domains) {
  const services = all.config.domains[domain].allServices || [];
  let added = 0;
  for (const c of await sources[domain]()) {
    if (added >= PICKS) break;
    if (known.has(c)) continue;
    const d = await details(cfg, { domain, title: c.title, imdb: c.imdb, mal: c.mal ? `https://myanimelist.net/anime/${c.mal}` : undefined });
    if (!d) { report.push(`  ? ${c.title} [${domain}]: no details found, skipped`); continue; }
    // A recommended later season ("Attack on Titan Season 3") resolves to its series, which may already be known.
    if (known.has({ title: d.title, imdb: d.imdb, mal: malId(d.mal) })) { known.add(c); continue; }
    const item = {
      key: `pick-${slug(d.title)}`, domain, dismissed: false, title: d.title, kind: d.kind, eps: d.eps || '', epTotal: d.epTotal || 0,
      score: d.score ? Math.round(d.score * 10) / 10 : null, years: d.years || '', demo: d.demo || '', genres: d.genres || [], studios: (d.studios || []).slice(0, 3),
      lists: 'popular', awards: [], onList: null, where: (d.where || []).filter((w) => services.includes(w)), dub: 'Not set', premise: d.premise || '',
      seasons: d.seasons || [], accolade: c.why, order: ++order, ...(d.imdb ? { imdb: d.imdb } : {}), ...(d.mal ? { mal: d.mal } : {}),
    };
    known.add({ ...item, mal: c.mal });
    if (write) await putDoc('discover', item.key, item);
    report.push(`  + ${item.title} [${domain}] ${item.years}: ${c.why}`);
    added++;
  }
  report.push(`${domain}: ${added} new pick${added === 1 ? '' : 's'}`);
}
console.log(report.join('\n'));

const blacklist = all.discover.filter((x) => x.dismissed);
console.log(`\nBlacklist (dismissed in Discover, never added again): ${blacklist.length}`);
for (const x of blacklist) console.log(`  - ${x.title} [${x.domain}]`);
if (!write) console.log('\nNothing saved (run with --write).');
