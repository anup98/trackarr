// Brings every title on the list up to date (see lib/fill.mjs for what changes), and lists titles that need a human look.
// Ids from Jellyfin, Sonarr and Radarr (TheTVDB, TMDB, IMDb) are saved on matching titles first, so lookups are exact.
// Usage: node scripts/fill.mjs [--write] [title filter]   Without --write it only reports.
// Needs the server's settings in the environment (see .env.example) and the server running (TRACKARR_URL).
import { details } from '../lib/lookup.mjs';
import { loadStack, stackConfig } from '../lib/stack.mjs';
import { fillShow, problems } from '../lib/fill.mjs';
import { getAll, putDoc, malId, norm, args } from '../lib/client.mjs';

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
