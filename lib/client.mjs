import { readFile } from 'node:fs/promises';

// For the scripts: reads and writes the running Trackarr server's documents over its API, so open pages see the
// change on their next poll and the scripts need no access to the database file.
const base = process.env.TRACKARR_URL || `http://127.0.0.1:${process.env.PORT || 8075}`;

export async function getAll() {
  const r = await fetch(`${base}/api/db`);
  if (!r.ok) throw new Error(`Trackarr at ${base} answered ${r.status}`);
  return r.json();
}

export async function putDoc(coll, id, data) {
  const r = await fetch(`${base}/api/doc/${coll}/${encodeURIComponent(id)}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
  if (!r.ok) throw new Error(`saving ${coll}/${id}: ${r.status}`);
}

export const norm = (t) => String(t || '').toLowerCase().replace(/&/g, 'and').replace(/ \(\d{4}\)$/, '').replace(/[^a-z0-9]+/g, '');
export const slug = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const malId = (url) => Number(/anime\/(\d+)/.exec(url || '')?.[1]) || null;

// Everything already known by IMDb id, MyAnimeList id or title, so a script never adds a title twice.
// Dismissed Discover items count too: that is the blacklist.
// A same-title match counts unless both have IMDb ids and they differ (The Lion King 1994 and 2019).
// c: {title, imdb?, mal?: number}
export function knownIndex(all) {
  const ids = new Set(), titles = new Map();
  const add = (x) => {
    if (x.imdb) ids.add(x.imdb);
    const mal = typeof x.mal === 'number' ? x.mal : malId(x.mal);
    if (mal) ids.add(`mal:${mal}`);
    const t = norm(x.title);
    titles.set(t, [...(titles.get(t) || []), x.imdb || null]);
  };
  [...all.shows, ...all.discover].forEach(add);
  const has = (c) => (c.imdb && ids.has(c.imdb)) || (c.mal && ids.has(`mal:${c.mal}`))
    || (titles.get(norm(c.title)) || []).some((imdb) => !imdb || !c.imdb || imdb === c.imdb);
  return { has, add };
}

export const args = new Set(process.argv.slice(2));

// --help prints the comment at the top of the script, so the help and the docs are the same text.
export async function helpIfAsked(file) {
  if (!args.has('--help') && !args.has('-h')) return;
  const lines = (await readFile(file, 'utf8')).split('\n');
  console.log(lines.slice(0, lines.findIndex((l) => !l.startsWith('//'))).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
  process.exit(0);
}
