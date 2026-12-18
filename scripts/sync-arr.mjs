// Adds every Sonarr series and Radarr film that is not on the list yet, with details filled in and progress from Jellyfin.
// Films and series announced without a date are skipped. Watched in Jellyfin -> Complete (or Waiting when more is coming), started -> Watching, otherwise -> Plan.
// Usage: node scripts/sync-arr.mjs [--write]   Without --write it only reports. Same environment as scripts/fill.mjs.
import { details } from '../lib/lookup.mjs';
import { loadStack, stackConfig } from '../lib/stack.mjs';
import { fillShow, problems, undatedUpcoming } from '../lib/fill.mjs';
import { getAll, putDoc, knownIndex, slug, args } from '../lib/client.mjs';

const cfg = stackConfig();
const write = args.has('--write');
const all = await getAll();
const known = knownIndex({ shows: all.shows, discover: [] });
const stack = await loadStack(cfg);
let order = Math.max(0, ...all.shows.map((s) => s.order || 0));
const added = [];

const sectionFor = (domain, role) => all.config.domains[domain].sections.find((x) => x.role === role)?.id;

function placeOf(s, jf) {
  if (!jf) return 'queue';
  if (s.kind === 'Movie') return jf.played ? 'done' : 'queue';
  if (!jf.pos) return 'queue';
  if (s.epTotal && jf.pos >= s.epTotal) return s.statusType === 'ended' ? 'done' : 'upcoming';
  return 'active';
}

for (const it of stack.items.filter((x) => x.arr)) {
  const domain = it.arr.anime ? 'anime' : it.kind === 'movie' ? 'movie' : 'tv';
  if (known.has({ imdb: it.imdb, title: it.title })) continue;
  let d = null, err = null;
  const kind = it.kind === 'movie' ? 'Movie' : 'TV';
  try { d = await details(cfg, { domain, kind, title: it.title.replace(/ \(\d{4}\)$/, ''), imdb: it.imdb, tvdb: it.tvdb, tmdb: it.tmdb }); }
  catch (e) { err = String(e.message || e); }
  const s = {
    id: `arr-${slug(it.imdb || it.title)}`, domain, title: d?.title || it.title.replace(/ \(\d{4}\)$/, ''), kind, eps: kind === 'Movie' ? 'Film' : 'Episodes not set',
    where: [], dub: 'Not set', status: 'Not set', statusType: 'tba', premise: '', note: '', rating: 0, epWatched: 0, epTotal: kind === 'Movie' ? 1 : 0,
    score: null, scoreNote: '', awards: [], years: '', seasons: [], demo: '', genres: [], studios: [], order: ++order,
    ...(it.imdb ? { imdb: it.imdb } : {}), ...(it.tvdb ? { tvdb: it.tvdb } : {}), ...(it.tmdb ? { tmdb: it.tmdb } : {}),
  };
  if (d) fillShow(s, d, all.config.domains[domain].allServices || []);
  if (undatedUpcoming(s)) { console.log(`skipped ${s.title}: not out yet and no date`); continue; }
  const role = placeOf(s, it.jf);
  if (!sectionFor(domain, role)) throw new Error(`${domain} has no ${role} section`);
  s.section = sectionFor(domain, role);
  // Same bookkeeping as the page's Jellyfin sync (public/js/stack.js), so it doesn't apply this progress again.
  const pos = kind === 'Movie' ? (it.jf?.played ? 1 : 0) : it.jf?.pos || 0;
  if (pos) { s.jfPos = pos; s.epWatched = s.epTotal ? Math.min(pos, s.epTotal) : pos; if (it.jf.last) s.lastWatched = it.jf.last; }
  known.add(s);
  if (write) await putDoc('shows', s.id, s);
  added.push({ s, role, issues: err ? [`lookup failed: ${err}`] : problems(s, d, true, role) });
  process.stderr.write(`\r${added.length} added`);
}
process.stderr.write('\n');

for (const { s, role, issues } of added) {
  console.log(`${s.title} [${s.domain}] -> ${role}${s.epWatched ? `, watched ${s.epWatched}/${s.epTotal || '?'}` : ''}`);
  for (const p of issues) console.log(`    ! ${p}`);
}
console.log(`\n${added.length} titles ${write ? 'added' : 'would be added (run with --write)'}.`);
