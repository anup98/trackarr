// Facts about titles for "Fill in details" and "Check for updates", from sources that answer plain requests:
// TV: Sonarr's search + TVmaze (episodes, next season). Films: Radarr's search. Anime: AniList.
// Read-only: searching through Sonarr/Radarr adds nothing to them.
const DAY_MS = 86_400_000;
const GENRES = { 'Science Fiction': 'Sci-Fi', 'Science-Fiction': 'Sci-Fi', Suspense: 'Thriller', Espionage: 'Spy', History: 'Historical' };
const SERVICES = { 'Amazon Prime Video': 'Prime Video', 'Disney Plus': 'Disney+' };
const SEASON_NAMES = { WINTER: 'Winter', SPRING: 'Spring', SUMMER: 'Summer', FALL: 'Fall' };
const DEMOS = { Shounen: 'Shonen', Seinen: 'Seinen', Shoujo: 'Shojo', Josei: 'Josei' };
const SOURCES = { ORIGINAL: 'Original', LIGHT_NOVEL: 'Light novel', NOVEL: 'Novel', VIDEO_GAME: 'Video game' };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Returns the parsed body, or null for 404. Waits and retries when a service says "too many requests" or is briefly down.
async function request(url, options = {}) {
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(url, { ...options, signal: AbortSignal.timeout(30_000) });
    if (r.status === 404) return null;
    if (r.status === 429 && attempt < 4) { await sleep((Number(r.headers.get('retry-after')) || 10) * 1000); continue; }
    // Sonarr's search answers 503 now and then when its metadata server is slow; a retry usually works.
    if (r.status === 503 && attempt < 3) { await sleep(5000); continue; }
    if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`);
    return r.json();
  }
}

const norm = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const bare = (t) => norm(t.replace(/ \(\d{4}\)$/, ''));
// Search results are ranked loosely ("Dune" gives Part Three first), so an exact title wins, and the best known one
// when several share it. Sonarr writes remakes as "Paradise (2025)"; that still counts as exact.
const votes = (r) => r.ratings?.votes || r.ratings?.imdb?.votes || 0;
export const bestMatch = (results, title) => results.filter((r) => bare(r.title) === norm(title)).sort((a, b) => votes(b) - votes(a))[0] || results[0] || null;

// search(term) -> results. "Dune 1984" means the 1984 one, unless nothing called "Dune" is from 1984, as with
// "Wonder Woman 1984". The year is tried first because Sonarr's search can hang on a title with a year in it.
export async function findByTitle(search, title) {
  const y = /^(.+?)[\s(]+((?:19|20)\d\d)\)?$/.exec(title.trim());
  const hit = y && (await search(y[1]) || []).find((r) => bare(r.title) === norm(y[1]) && r.year === Number(y[2]));
  return hit || bestMatch(await search(title) || [], title);
}

// One series or film from Sonarr's or Radarr's search: exact by id when there is one (TheTVDB for Sonarr, TMDB for
// Radarr, then IMDb), else by title.
function findInArr(url, key, { title, imdb, tvdb, tmdb }) {
  const search = (term) => request(`${url}/lookup?term=${encodeURIComponent(term)}`, { headers: { 'X-Api-Key': key } });
  const id = tvdb ? `tvdb:${tvdb}` : tmdb ? `tmdb:${tmdb}` : imdb ? `imdb:${imdb}` : null;
  return id ? search(id).then((r) => r?.[0] || null) : findByTitle(search, title);
}
const genres = (list) => [...new Set((list || []).map((g) => GENRES[g] || g))].slice(0, 4);
// "2027-01-07" -> "Jan 7, 2027", "2027-10" -> "Oct 2027", "2027" -> "2027"
const longDate = (d) => (d.length === 4 ? d : new Date(d).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC', ...(d.length === 10 ? { day: 'numeric' } : {}) }));
const services = (names) => [...new Set(names.filter(Boolean).map((n) => SERVICES[n] || n))];

// ---- TV ----

const mazeIds = new Map();
// TheTVDB id first: TVmaze links every show to it, while its IMDb links are sometimes missing.
async function mazeShow({ imdb, tvdbId }) {
  for (const key of [tvdbId && `thetvdb=${tvdbId}`, imdb && `imdb=${imdb}`].filter(Boolean)) {
    if (!mazeIds.has(key)) {
      const s = await request(`https://api.tvmaze.com/lookup/shows?${key}`);
      if (!s) continue;
      mazeIds.set(key, s.id);
    }
    return request(`https://api.tvmaze.com/shows/${mazeIds.get(key)}?embed[]=seasons&embed[]=nextepisode&embed[]=episodes`);
  }
  return null;
}

// What is coming for a series: {statusType, status, nextDate?, airsAt?}.
export function tvNews(show, now = Date.now()) {
  const { seasons, episodes, nextepisode: next } = show._embedded;
  const aired = episodes.filter((e) => e.airstamp && Date.parse(e.airstamp) <= now);
  const lastSeason = Math.max(0, ...aired.map((e) => e.season));
  if (next && next.season <= lastSeason) return { statusType: 'airing', airsAt: next.airstamp, ...airingSeason(show, next, now) };
  const coming = seasons.find((s) => s.number > lastSeason);
  if (coming) {
    const date = next?.season === coming.number ? next.airdate : coming.premiereDate;
    return date
      ? { statusType: 'confirmed', status: `Season ${coming.number} premieres ${longDate(date)}`, nextDate: date }
      : { statusType: 'confirmed', status: `Season ${coming.number} announced, no date yet` };
  }
  if (show.status === 'Ended') return { statusType: 'ended', status: `Ended after ${lastSeason} season${lastSeason === 1 ? '' : 's'}` };
  return { statusType: 'tba', status: 'Nothing new dated yet' };
}

// "Season 4: 8 out, 4 more dated, next Jan 14, 2027". With a confirmed episode order (TVmaze's episodeOrder) it says
// "8 of 20 out", and once every ordered episode has a date, airEnd is the finale's date.
function airingSeason(show, next, now) {
  const { seasons, episodes } = show._embedded;
  const order = seasons.find((x) => x.number === next.season)?.episodeOrder || null;
  const eps = episodes.filter((e) => e.season === next.season && e.type === 'regular');
  const out = eps.filter((e) => e.airstamp && Date.parse(e.airstamp) <= now).length;
  const dated = eps.filter((e) => e.airdate);
  const finale = order && dated.length >= order ? dated.at(-1).airdate : null;
  const parts = [order ? `${out} of ${order} out` : `${out} out`];
  if (!order && dated.length > out) parts.push(`${dated.length - out} more dated`);
  parts.push(`next ${longDate(next.airdate)}`);
  if (finale) parts.push(`finale ${longDate(finale)}`);
  return { status: `Season ${next.season}: ${parts.join(', ')}`, ...(finale ? { airEnd: finale } : {}) };
}

export function tvSeasons(show, now = Date.now()) {
  return show._embedded.seasons.map((s) => {
    const eps = show._embedded.episodes.filter((e) => e.season === s.number && e.type === 'regular');
    const done = eps.length > 0 && eps.every((e) => e.airstamp && Date.parse(e.airstamp) <= now);
    const year = s.premiereDate?.slice(0, 4);
    return { n: `Season ${s.number}`, d: year || 'Announced, no date', t: 'tv', ...(done ? { e: eps.length } : {}) };
  });
}

async function tvDetails(cfg, q) {
  const s = await findInArr(`${cfg.sonarrUrl}/api/v3/series`, cfg.sonarrKey, { title: q.title, imdb: q.imdb, tvdb: q.tvdb });
  if (!s) return null;
  const base = {
    title: s.title.replace(/ \(\d{4}\)$/, ''), kind: 'TV', imdb: s.imdbId || undefined, premise: s.overview, genres: genres(s.genres),
    score: s.ratings?.value || null, studios: [s.network].filter(Boolean),
  };
  const show = await mazeShow({ imdb: s.imdbId, tvdbId: s.tvdbId });
  if (!show) return { ...base, years: String(s.year || ''), statusType: 'tba', status: 'Episode list not found' };
  const now = Date.now();
  const news = tvNews(show, now);
  const epTotal = show._embedded.episodes.filter((e) => e.type === 'regular' && e.airstamp && Date.parse(e.airstamp) <= now).length;
  const seasons = tvSeasons(show, now);
  const out = seasons.filter((x) => x.e).length;
  return {
    ...base, ...news, epTotal, seasons, where: services([show.webChannel?.name]),
    eps: `${epTotal} eps${out ? ` (${out} season${out === 1 ? '' : 's'})` : ''}`,
    years: yearSpan(show.premiered?.slice(0, 4), show.ended?.slice(0, 4), news.statusType),
    ...(news.statusType === 'ended' ? { finale: true } : {}),
  };
}

function yearSpan(from, to, statusType) {
  if (!from) return '';
  if (statusType !== 'ended') return `${from}–present`;
  return !to || to === from ? from : `${from}–${to}`;
}

// ---- Films ----

export function movieNews(m, now = Date.now()) {
  if (m.status === 'released') return { statusType: 'ended', status: m.digitalRelease && Date.parse(m.digitalRelease) <= now ? `Out to stream or rent since ${longDate(m.digitalRelease.slice(0, 10))}` : 'Released' };
  if (m.inCinemas) {
    const date = m.inCinemas.slice(0, 10);
    return Date.parse(m.inCinemas) <= now
      ? { statusType: 'confirmed', status: 'In theaters, no streaming date yet' }
      : { statusType: 'confirmed', status: `In theaters ${longDate(date)}`, nextDate: date };
  }
  return { statusType: 'confirmed', status: 'Announced, no date yet' };
}

const findMovie = (cfg, q) => findInArr(`${cfg.radarrUrl}/api/v3/movie`, cfg.radarrKey, { title: q.title, imdb: q.imdb, tmdb: q.tmdb });

async function movieDetails(cfg, q) {
  const m = await findMovie(cfg, q);
  if (!m) return null;
  const time = m.runtime ? `, ${Math.floor(m.runtime / 60) ? `${Math.floor(m.runtime / 60)}h ` : ''}${m.runtime % 60}m` : '';
  return {
    title: m.title, kind: 'Movie', imdb: m.imdbId || undefined, premise: m.overview, genres: genres(m.genres), eps: `Film${time}`, epTotal: 1,
    score: m.ratings?.imdb?.value || null, years: m.year ? String(m.year) : '', ...movieNews(m),
  };
}

// ---- Anime ----

const ANIME_FIELDS = `id idMal title{english romaji} format status episodes season seasonYear startDate{year month day} endDate{year}
  averageScore genres source tags{name} studios(isMain:true){nodes{name}} nextAiringEpisode{episode airingAt}
  externalLinks{site type} description(asHtml:false) relations{edges{relationType node{id type format}}}`;

async function anilist(args, variables) {
  const query = `query($v:${args === 'search' ? 'String' : '[Int]'}){Page(perPage:50){media(${args}:$v,type:ANIME){${ANIME_FIELDS}}}}`;
  const r = await request('https://graphql.anilist.co', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query, variables: { v: variables } }) });
  return r?.data.Page.media || [];
}

// AniList lists every season as its own entry. Follows prequel/sequel links from the starting entries, one request per step.
async function loadChains(start) {
  const known = new Map(start.map((m) => [m.id, m]));
  let todo = linked(start);
  while (todo.length) {
    const got = [];
    for (let i = 0; i < todo.length; i += 50) got.push(...await anilist('id_in', todo.slice(i, i + 50)));
    for (const m of got) known.set(m.id, m);
    todo = linked(got);
  }
  return known;
  function linked(list) { return [...new Set(list.flatMap(nextIds))].filter((id) => !known.has(id)); }
}
const nextIds = (m) => m.relations.edges.filter((e) => ['PREQUEL', 'SEQUEL'].includes(e.relationType) && e.node.type === 'ANIME' && ['TV', 'TV_SHORT', 'ONA', 'MOVIE'].includes(e.node.format)).map((e) => e.node.id);

const fuzzyDate = (d) => [d?.year, d?.month, d?.day].reduce((s, n) => (n && s !== null ? (s ? `${s}-${String(n).padStart(2, '0')}` : String(n)) : s === '' ? null : s), '') || '';

export function chainOf(first, known) {
  const seen = new Set([first.id]);
  const list = [first];
  for (const m of list) for (const id of nextIds(m)) if (!seen.has(id) && known.has(id)) { seen.add(id); list.push(known.get(id)); }
  return list.sort((a, b) => (fuzzyDate(a.startDate) || '9999').localeCompare(fuzzyDate(b.startDate) || '9999'));
}

const animeTitle = (m) => m.title.english || m.title.romaji;

export function animeNews(chain) {
  const airing = chain.find((m) => m.status === 'RELEASING');
  if (airing) return { statusType: 'airing', status: `${animeTitle(airing)} is airing`, ...(airing.nextAiringEpisode ? { airsAt: new Date(airing.nextAiringEpisode.airingAt * 1000).toISOString() } : {}) };
  const coming = chain.find((m) => m.status === 'NOT_YET_RELEASED');
  if (coming) {
    const date = fuzzyDate(coming.startDate);
    return { statusType: 'confirmed', status: `${animeTitle(coming)} ${date ? `is due ${longDate(date)}` : 'announced, no date yet'}`, ...(date ? { nextDate: date } : {}) };
  }
  return chain.every((m) => m.format === 'MOVIE') ? { statusType: 'ended', status: 'Released' } : { statusType: 'tba', status: 'No new season listed' };
}

export function animeDetails(first, chain) {
  const isFilm = first.format === 'MOVIE';
  const tv = chain.filter((m) => m.format !== 'MOVIE');
  const released = (m) => (m.status === 'FINISHED' ? m.episodes || 0 : (m.nextAiringEpisode?.episode || 1) - 1);
  const epTotal = isFilm ? 1 : tv.reduce((n, m) => n + (m.status === 'NOT_YET_RELEASED' ? 0 : released(m)), 0);
  const news = animeNews(isFilm ? [first] : chain);
  const head = chain[0];
  const last = chain.at(-1);
  const tag = first.tags.find((t) => DEMOS[t.name]);
  return {
    title: animeTitle(isFilm ? first : tv[0]), kind: isFilm ? 'Movie' : 'TV', mal: first.idMal ? `https://myanimelist.net/anime/${first.idMal}` : undefined,
    premise: String(first.description || '').replace(/<[^>]+>/g, '').split(/\(Source:/)[0].replace(/\s+/g, ' ').trim(),
    genres: genres(first.genres), score: first.averageScore ? first.averageScore / 10 : null, studios: first.studios.nodes.map((s) => s.name).slice(0, 3),
    demo: tag ? DEMOS[tag.name] : SOURCES[first.source] || '', where: services(first.externalLinks.filter((l) => l.type === 'STREAMING').map((l) => l.site)),
    epTotal, eps: isFilm ? 'Film' : `${epTotal} eps`, ...news,
    years: isFilm ? String(first.startDate?.year || '') : yearSpan(String(head.startDate?.year || ''), String(last.endDate?.year || last.startDate?.year || ''), news.statusType === 'tba' ? 'ended' : news.statusType),
    seasons: isFilm ? [] : chain.map((m) => ({
      n: animeTitle(m), t: m.format === 'MOVIE' ? 'film' : 'tv', score: m.averageScore ? m.averageScore / 10 : undefined,
      d: m.season && m.seasonYear ? `${SEASON_NAMES[m.season]} ${m.seasonYear}` : fuzzyDate(m.startDate).slice(0, 4) || 'Announced, no date',
      ...(m.format !== 'MOVIE' && m.status === 'FINISHED' && m.episodes ? { e: m.episodes } : {}),
    })),
  };
}

const malId = (url) => Number(/anime\/(\d+)/.exec(url || '')?.[1]) || null;

// ---- What the page asks for ----

// Details for one title, or null when nothing matches. q: {domain, title, kind?, imdb?, mal?, tvdb?, tmdb?}
// A film on the TV list (a TV film such as a special) is looked up as a film. Anime AniList doesn't list,
// like western-made anime (Blue Eye Samurai), is looked up as TV or film.
export async function details(cfg, q) {
  const asFilm = q.domain === 'movie' || q.kind === 'Movie';
  if (q.domain === 'anime') {
    const found = malId(q.mal) ? await anilist('idMal_in', [malId(q.mal)]) : await anilist('search', q.title);
    const first = found.find((m) => [m.title.english, m.title.romaji].some((t) => norm(t) === norm(q.title))) || found[0];
    if (first) return animeDetails(first, chainOf(first, await loadChains([first])));
  }
  return asFilm ? movieDetails(cfg, q) : tvDetails(cfg, q);
}

// Is this worth showing, given what the list already says? Only new facts count: your own notes are usually richer,
// so "announced" says nothing new about a title already marked confirmed, nor does a vaguer date.
export function isNew(show, news, now = Date.now()) {
  const was = show.statusType;
  if (news.statusType === 'airing') return was !== 'airing';
  if (news.statusType === 'confirmed') {
    if (news.nextDate) return !String(show.nextDate || '').startsWith(news.nextDate);
    return was !== 'confirmed' && was !== 'airing';
  }
  if (news.statusType === 'ended') return was === 'airing' || was === 'tba' || (was === 'confirmed' && show.domain === 'movie' && !show.complete);
  return was === 'airing' && !(show.nextDate && Date.parse(show.nextDate) > now - DAY_MS);
}

// shows: [{id, domain, kind, title, imdb, mal, statusType, nextDate, complete}] -> {updates, unchecked}
export async function updates(cfg, shows) {
  const out = [], unchecked = [];
  const judge = (s, news) => { if (isNew(s, news) && !(s.complete && !['airing', 'confirmed'].includes(news.statusType))) out.push({ id: s.id, ...news }); };

  const anime = shows.filter((s) => s.domain === 'anime' && malId(s.mal));
  const start = [];
  for (let i = 0; i < anime.length; i += 50) start.push(...await anilist('idMal_in', anime.slice(i, i + 50).map((s) => malId(s.mal))));
  const known = await loadChains(start);
  for (const s of anime) {
    const first = start.find((m) => m.idMal === malId(s.mal));
    // A film's entry is about that film, not the series around it.
    if (first) judge(s, animeNews(first.format === 'MOVIE' ? [first] : chainOf(first, known))); else unchecked.push(s.title);
  }

  for (const s of shows.filter((x) => !anime.includes(x))) {
    // Radarr can't tell whether a finished film has a sequel coming, so those aren't checked.
    if (!(s.imdb || s.tvdb || s.tmdb) || s.domain === 'anime' || (s.domain === 'movie' && s.complete)) { unchecked.push(s.title); continue; }
    if (s.domain === 'movie') {
      const m = await findMovie(cfg, s);
      // A day already on the list is usually the US date; Radarr has the first one anywhere.
      if (m && !(movieNews(m).nextDate && s.nextDate?.length === 10)) judge(s, movieNews(m)); else if (!m) unchecked.push(s.title);
    } else {
      const show = await mazeShow({ imdb: s.imdb, tvdbId: s.tvdb });
      if (show) judge(s, tvNews(show)); else unchecked.push(s.title);
    }
  }
  return { updates: out, unchecked };
}
