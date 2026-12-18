// Fills a title's empty fields from lookup details (lib/lookup.mjs), with the same rules as the page's
// "Fill in details" (public/js/events.js, data-refill): what you wrote stays, only gaps are filled.
// One exception: the episode count grows when more episodes have aired, since an old count makes progress wrong.
const empty = (v) => v === undefined || v === null || v === '' || v === 'Not set' || v === 'Episodes not set' || (Array.isArray(v) && !v.length);

// Mirrors applyDates in public/js/ai.js: a release date when something is coming, a weekday while it airs.
function applyDates(s, d) {
  if (d.nextDate) { s.nextDate = d.nextDate; delete s.airDay; delete s.airEnd; }
  else if (d.airsAt) { s.airDay = new Date(d.airsAt).getDay(); delete s.airEnd; delete s.nextDate; }
}

// services: the streaming services the domain knows (config domains.<d>.allServices); others are dropped like the page does.
// Returns the names of the fields it changed.
export function fillShow(s, d, services = []) {
  const changed = [];
  const set = (k, v) => { s[k] = v; changed.push(k); };
  if (empty(s.status)) { applyDates(s, d); if (d.status) { set('status', d.status); set('statusType', d.statusType); } }
  if (d.imdb && !s.imdb) set('imdb', d.imdb);
  if (d.mal && !s.mal) set('mal', d.mal);
  const where = (d.where || []).filter((w) => services.includes(w));
  const fields = { eps: d.eps, premise: d.premise, where, years: d.years, studios: (d.studios || []).slice(0, 3), demo: d.demo, genres: d.genres, seasons: d.seasons };
  for (const [k, v] of Object.entries(fields)) if (!empty(v) && empty(s[k])) set(k, v);
  if (d.score && !s.score) { set('score', Math.round(d.score * 10) / 10); s.scoreApprox = true; }
  if (typeof d.finale === 'boolean' && typeof s.finale !== 'boolean') set('finale', d.finale);
  const total = s.kind === 'Movie' ? 1 : d.epTotal;
  if (total && (!s.epTotal || (s.kind !== 'Movie' && total > s.epTotal))) {
    set('epTotal', total);
    // Hand-written counts like "Parts 1–5: 152 eps" stay; only the plain generated form is rewritten.
    if (s.kind !== 'Movie' && d.eps && /^\d+ eps( \(\d+ seasons?\))?$/.test(s.eps)) s.eps = d.eps;
  }
  return changed;
}

// Things worth a human look after filling: a lookup by title may have found a different title, or gaps remain.
export function problems(s, d, byId) {
  if (!d) return ['nothing found'];
  const out = [];
  const n = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  if (!byId && n(d.title) !== n(s.title)) out.push(`matched "${d.title}" by title, check it is the same one`);
  if ((s.kind === 'Movie') !== (d.kind === 'Movie')) out.push(`list says ${s.kind}, lookup says ${d.kind}`);
  if (s.domain !== 'anime' && !s.imdb) out.push('no IMDb id');
  if (s.domain === 'anime' && !s.mal) out.push('no MyAnimeList link');
  const missing = ['premise', 'genres', 'years'].filter((k) => empty(s[k]));
  if (s.kind !== 'Movie' && !s.epTotal) missing.push('episode count');
  if (missing.length) out.push(`still missing: ${missing.join(', ')}`);
  return out;
}
