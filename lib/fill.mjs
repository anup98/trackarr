// Brings a title's facts up to date from lookup details (lib/lookup.mjs): premise, episodes, dates, seasons, scores and
// status take the source's latest value whenever the source has one. Yours stay: title, section, progress, rating,
// notes (season notes too), awards, dub, and links already set.
const empty = (v) => v === undefined || v === null || v === '' || v === 'Not set' || v === 'Episodes not set' || (Array.isArray(v) && !v.length);
const today = () => new Date().toISOString().slice(0, 10);

// Mirrors applyDates in public/js/ai.js: a release date when something is coming, a weekday while it airs.
function applyDates(s, d) {
  if (d.nextDate) { s.nextDate = d.nextDate; delete s.airDay; delete s.airEnd; }
  else if (d.airsAt) { s.airDay = new Date(d.airsAt).getDay(); if (d.airEnd) s.airEnd = d.airEnd; else delete s.airEnd; delete s.nextDate; }
  else { delete s.nextDate; delete s.airDay; delete s.airEnd; }
}

// services: the streaming services the domain knows (config domains.<d>.allServices); others are dropped like the page does.
// Returns the names of the fields it changed.
export function fillShow(s, d, services = []) {
  const before = JSON.stringify(s);
  const old = { ...s };
  if (d.imdb && !s.imdb) s.imdb = d.imdb;
  if (d.mal && !s.mal) s.mal = d.mal;
  const notes = new Map((s.seasons || []).filter((x) => x.note).map((x) => [x.n, x.note]));
  const facts = {
    premise: d.premise, eps: s.kind === 'Movie' ? null : d.eps, years: d.years, genres: d.genres, studios: (d.studios || []).slice(0, 3), demo: d.demo,
    where: (d.where || []).filter((w) => services.includes(w)), epTotal: s.kind === 'Movie' ? 1 : d.epTotal,
    seasons: d.seasons?.map((x) => (notes.has(x.n) ? { ...x, note: notes.get(x.n) } : x)),
  };
  for (const [k, v] of Object.entries(facts)) if (!empty(v)) s[k] = v;
  if (d.score) { s.score = Math.round(d.score * 10) / 10; delete s.scoreApprox; }
  if (typeof d.finale === 'boolean') s.finale = d.finale;
  // For a film that is out, the source only says "Released"; a status about its sequel says more, until its date passes.
  const sequelNote = s.kind === 'Movie' && d.statusType === 'ended' && s.statusType === 'confirmed' && !(s.nextDate && s.nextDate <= today());
  if (d.status && !sequelNote) { s.status = d.status; s.statusType = d.statusType; applyDates(s, d); }
  if (JSON.stringify(s) === before) return [];
  return [...new Set([...Object.keys(s), ...Object.keys(old)])].filter((k) => JSON.stringify(s[k]) !== JSON.stringify(old[k]));
}

// Announced but not out, with no date: a film with no release year, or a series with no aired episode.
export const undatedUpcoming = (s) => s.statusType === 'confirmed' && !s.nextDate && (s.kind === 'Movie' ? !s.years : !s.epTotal);

// Things worth a human look after filling. role: the section's role (queue, active, upcoming, done).
export function problems(s, d, byId, role) {
  if (!d) return ['nothing found'];
  const out = [];
  const n = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  if (!byId && n(d.title) !== n(s.title)) out.push(`matched "${d.title}" by title, check it is the same one`);
  if ((s.kind === 'Movie') !== (d.kind === 'Movie')) out.push(`list says ${s.kind}, lookup says ${d.kind}`);
  if (s.domain !== 'anime' && !s.imdb) out.push('no IMDb id');
  if (s.domain === 'anime' && !s.mal && !s.imdb) out.push('no MyAnimeList link');
  if (undatedUpcoming(s)) out.push('not out yet and no date');
  const missing = ['premise', 'genres'].filter((k) => empty(s[k]));
  if (!s.years && !undatedUpcoming(s)) missing.push('years');
  if (s.kind !== 'Movie' && !s.epTotal && !s.nextDate && !undatedUpcoming(s)) missing.push('episode count');
  if (missing.length) out.push(`still missing: ${missing.join(', ')}`);
  if (role === 'done' && s.kind !== 'Movie' && s.epWatched && s.epTotal > s.epWatched) out.push(`in Complete, but ${s.epTotal - (s.epWatched || 0)} episodes not watched yet`);
  return out;
}
