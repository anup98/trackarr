// One-time import of the artifact's database export (config.json, shows.json, discover.json: [{id, data}]).
// Refuses a database that already has documents, so it can't overwrite live data.
// Usage: node scripts/import.mjs <export-dir>   (TRACKARR_DB selects the database file)
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { openDb } from '../lib/db.mjs';

const dir = process.argv[2];
if (!dir) { console.error('usage: import.mjs <export-dir>'); process.exit(2); }
const db = openDb(process.env.TRACKARR_DB || 'trackarr.db');
if (db.count() > 0) { console.error(`refusing: database already has ${db.count()} documents`); process.exit(1); }

for (const coll of ['config', 'shows', 'discover']) {
  const rows = JSON.parse(readFileSync(join(dir, `${coll}.json`), 'utf8'));
  for (const r of rows) db.put(coll, r.id, r.data);
  console.log(coll, rows.length);
}
console.log('total', db.count());
db.close();
