// Brings the facts of every title on the list up to date, and lists titles that need a human look.
//
// Run from the app folder:
//   node --env-file=.env scripts/fill.mjs [--write] [title]
//
// Arguments:
//   --write     save the changes; without it the script only reports
//   title       only titles containing this text (quote it when it has spaces); default: every title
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
// The whole list can take 10 minutes or more, because the sources limit how fast they answer.
//
// Changes: description, episodes, seasons, years, genres, studios, score, status and dates, plus missing IMDb,
// TheTVDB, TMDB and MyAnimeList links. Your title, section, progress, rating, notes, awards and dub stay. Nothing is
// written to Jellyfin, Sonarr or Radarr. The rules are in lib/fill.mjs.
// Output: one line per changed title on the screen, with "!" lines for anything to check.
//
// Example, update one show:
//   node --env-file=.env scripts/fill.mjs --write elsbeth
import { details } from '../lib/lookup.mjs';
import { loadStack, stackConfig } from '../lib/stack.mjs';
import { fillShow, problems } from '../lib/fill.mjs';
import { getAll, putDoc, malId, norm, args, helpIfAsked } from '../lib/client.mjs';

await helpIfAsked(import.meta.filename);
const cfg = stackConfig();
const write = args.has('--write');
const filter = [...args].find((a) => !a.startsWith('--'))?.toLowerCase();
const [all, stack] = await Promise.all([getAll(), loadStack(cfg)]);
const shows = all.shows.filter((s) => !filter || s.title.toLowerCase().includes(filter));
const roleOf = (s) => all.config.domains[s.domain]?.sections.find((x) => x.id === s.section)?.role;
const report = [];
let changedCount = 0;

// The server's copy of a title: same IMDb id, else same title and same kind (series or film).
function onServer(s) {
  const kind = s.kind === 'Movie' ? 'movie' : 'series';
  return stack.items.find((it) => s.imdb && it.imdb === s.imdb) || stack.items.find((it) => it.kind === kind && norm(it.title) === norm(s.title)) || null;
}

for (const [i, s] of shows.entries()) {
  const before = { epTotal: s.epTotal, status: s.status };
  const it = onServer(s);
  const ids = [];
  for (const k of ['imdb', 'tvdb', 'tmdb']) if (it?.[k] && !s[k]) { s[k] = it[k]; ids.push(k); }
  const byId = s.domain === 'anime' ? !!malId(s.mal) : !!(s.imdb || s.tvdb || s.tmdb);
  let d = null, err = null;
  try { d = await details(cfg, { domain: s.domain, title: s.title, kind: s.kind, imdb: s.imdb, mal: s.mal, tvdb: s.tvdb, tmdb: s.tmdb }); }
  catch (e) { err = String(e.message || e); }
  const changed = [...ids, ...(d ? fillShow(s, d, all.config.domains[s.domain]?.allServices || []) : [])];
  const issues = err ? [`lookup failed: ${err}`] : problems(s, d, byId, roleOf(s));
  if (changed.length) {
    changedCount++;
    if (write) await putDoc('shows', s.id, s);
  }
  const shown = changed.map((k) => (k === 'epTotal' && before.epTotal ? `episodes ${before.epTotal}→${s.epTotal}` : k === 'status' ? `status "${s.status}"` : k));
  if (changed.length || issues.length) report.push({ title: s.title, domain: s.domain, changed: [...new Set(shown)], issues });
  process.stderr.write(`\r${i + 1}/${shows.length}`);
}
process.stderr.write('\n');

for (const r of report) {
  console.log(`${r.title} [${r.domain}]${r.changed.length ? `  updated: ${r.changed.join(', ')}` : ''}`);
  for (const p of r.issues) console.log(`    ! ${p}`);
}
const flagged = report.filter((r) => r.issues.length);
console.log(`\n${shows.length} titles, ${changedCount} ${write ? 'updated' : 'would be updated (run with --write)'}, ${flagged.length} need a look.`);
