// Adds every Sonarr series and Radarr film that is not on the list yet, with details and progress from Jellyfin.
//
// Run from the app folder:
//   node --env-file=.env scripts/sync-arr.mjs [--write]
//
// Arguments:
//   --write     save the new titles; without it the script only reports
//   --help, -h  show this text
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
// Needs: Node 24 or newer, the Trackarr server running, Sonarr and Radarr running, Jellyfin running, and internet access.
//
// Changes: adds titles to the Trackarr list. Titles already there are not touched, and nothing is written to
// Jellyfin, Sonarr or Radarr. Watched goes to Complete (or Waiting when more is coming), started to Watching, the
// rest to Plan. Titles announced without a date are skipped. A title you removed from the list is added again
// if Sonarr or Radarr still has it.
// Output: one line per title on the screen, with "!" lines for anything to check.
//
// Example, save the new titles:
//   node --env-file=.env scripts/sync-arr.mjs --write
import { details } from '../lib/lookup.mjs';
import { loadStack, stackConfig } from '../lib/stack.mjs';
import { fillShow, problems, undatedUpcoming } from '../lib/fill.mjs';
import { getAll, putDoc, knownIndex, slug, args, helpIfAsked } from '../lib/client.mjs';

await helpIfAsked(import.meta.filename);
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
