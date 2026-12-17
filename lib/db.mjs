// Document store with the artifact's shape: collections of JSON documents, last write wins per document.
// rev is a counter that changes on every write, so open pages can poll cheaply for changes.
import { DatabaseSync } from 'node:sqlite';

export function openDb(file) {
  const db = new DatabaseSync(file);
  db.exec(`CREATE TABLE IF NOT EXISTS docs (coll TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, updated TEXT NOT NULL, PRIMARY KEY (coll, id));
           CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v INTEGER NOT NULL);
           INSERT OR IGNORE INTO meta VALUES ('rev', 0);`);
  const bump = db.prepare(`UPDATE meta SET v = v + 1 WHERE k = 'rev'`);
  const getRev = db.prepare(`SELECT v FROM meta WHERE k = 'rev'`);
  const upsert = db.prepare(`INSERT INTO docs VALUES (?, ?, ?, ?) ON CONFLICT (coll, id) DO UPDATE SET data = excluded.data, updated = excluded.updated`);
  const remove = db.prepare(`DELETE FROM docs WHERE coll = ? AND id = ?`);
  const list = db.prepare(`SELECT coll, id, data FROM docs`);
  const count = db.prepare(`SELECT COUNT(*) AS n FROM docs`);

  return {
    rev: () => getRev.get().v,
    count: () => count.get().n,
    all() {
      const out = { rev: getRev.get().v, shows: [], discover: [], config: null };
      for (const r of list.all()) {
        const data = JSON.parse(r.data);
        if (r.coll === 'config') { if (r.id === 'main') out.config = data; }
        else out[r.coll].push(data);
      }
      return out;
    },
    put(coll, id, data) {
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('document must be an object');
      upsert.run(coll, id, JSON.stringify(data), new Date().toISOString());
      bump.run();
    },
    del(coll, id) { remove.run(coll, id); bump.run(); },
    close: () => db.close(),
  };
}
