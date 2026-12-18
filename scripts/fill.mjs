// Fills in missing details for every title on the list, and lists the titles that need a human look.
// Usage: node scripts/fill.mjs [--write] [title filter]   Without --write it only reports.
// Needs the server's settings in the environment (see .env.example) and the server running (TRACKARR_URL).
import { details } from '../lib/lookup.mjs';
import { stackConfig } from '../lib/stack.mjs';
import { fillShow, problems } from '../lib/fill.mjs';
import { getAll, putDoc, malId, args } from '../lib/client.mjs';

const cfg = stackConfig();
const write = args.has('--write');
const filter = [...args].find((a) => !a.startsWith('--'))?.toLowerCase();
const all = await getAll();
const shows = all.shows.filter((s) => !filter || s.title.toLowerCase().includes(filter));
const report = [];
let changedCount = 0;

for (const [i, s] of shows.entries()) {
  const byId = s.domain === 'anime' ? !!malId(s.mal) : !!s.imdb;
  let d = null, err = null;
  try { d = await details(cfg, { domain: s.domain, title: s.title, imdb: s.imdb, mal: s.mal }); }
  catch (e) { err = String(e.message || e); }
  const before = s.epTotal;
  const changed = d ? fillShow(s, d, all.config.domains[s.domain]?.allServices || []) : [];
  const issues = err ? [`lookup failed: ${err}`] : problems(s, d, byId);
  if (changed.length) {
    changedCount++;
    if (write) await putDoc('shows', s.id, s);
  }
  const shown = changed.map((k) => (k === 'epTotal' && before ? `episodes ${before}→${s.epTotal}` : k));
  if (changed.length || issues.length) report.push({ title: s.title, domain: s.domain, changed: shown, issues });
  process.stderr.write(`\r${i + 1}/${shows.length}`);
}
process.stderr.write('\n');

for (const r of report) {
  console.log(`${r.title} [${r.domain}]${r.changed.length ? `  filled: ${r.changed.join(', ')}` : ''}`);
  for (const p of r.issues) console.log(`    ! ${p}`);
}
const flagged = report.filter((r) => r.issues.length).length;
console.log(`\n${shows.length} titles, ${changedCount} ${write ? 'updated' : 'would be updated (run with --write)'}, ${flagged} need a look.`);
