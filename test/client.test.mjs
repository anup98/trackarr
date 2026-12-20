import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { knownIndex } from '../lib/client.mjs';
import { fillShow, undatedUpcoming } from '../lib/fill.mjs';

test('known titles: by id, by title, but not a remake with another IMDb id', () => {
  const k = knownIndex({ shows: [{ title: 'The Lion King', imdb: 'tt1' }, { title: 'Frieren', mal: 'https://myanimelist.net/anime/52991' }], discover: [{ title: 'Nope', dismissed: true }] });
  assert.ok(k.has({ title: 'Other', imdb: 'tt1' }));
  assert.ok(k.has({ title: 'x', mal: 52991 }));
  assert.ok(k.has({ title: 'The Lion King' }));
  assert.ok(!k.has({ title: 'The Lion King', imdb: 'tt2' }));
  assert.ok(k.has({ title: 'nope', imdb: 'tt9' }), 'a dismissed title stays blocked');
  k.add({ title: 'The Lion King', imdb: 'tt2' });
  assert.ok(k.has({ title: 'The Lion King', imdb: 'tt2' }));
});

test('fill takes the latest facts but keeps your own fields and season notes', () => {
  const s = { kind: 'TV', title: 'Mine', status: 'Old prose', statusType: 'confirmed', premise: 'old', note: 'my note', rating: 4, epTotal: 10, epWatched: 5,
    where: ['Hulu'], seasons: [{ n: 'Season 1', d: '2020', note: 'skip ep 3' }], scoreApprox: true, score: 8 };
  const changed = fillShow(s, { title: 'Theirs', status: 'Season 2: 3 out, next Jan 14, 2027', statusType: 'airing', airsAt: '2027-01-14T20:00:00Z', premise: 'new',
    epTotal: 13, eps: '13 eps', where: [], score: 8.24, seasons: [{ n: 'Season 1', d: '2020', e: 10 }, { n: 'Season 2', d: '2026' }] }, ['Hulu']);
  assert.equal(s.title, 'Mine');
  assert.equal(s.premise, 'new');
  assert.equal(s.epTotal, 13);
  assert.deepEqual(s.where, ['Hulu'], 'an empty answer keeps what was there');
  assert.equal(s.seasons[0].note, 'skip ep 3');
  assert.equal(s.score, 8.2);
  assert.equal(s.scoreApprox, undefined);
  assert.equal(s.airDay, new Date('2027-01-14T20:00:00Z').getDay());
  assert.equal(s.note, 'my note');
  assert.ok(changed.includes('status') && !changed.includes('note'));
  assert.deepEqual(fillShow(s, { premise: 'new' }), []);
});

test('a released film keeps a status about its sequel', () => {
  const s = { kind: 'Movie', status: 'Sequel dated', statusType: 'confirmed', years: '2024' };
  fillShow(s, { status: 'Released', statusType: 'ended' });
  assert.equal(s.status, 'Sequel dated');
});

test('undated upcoming: no release year for a film, nothing aired for a series', () => {
  assert.ok(undatedUpcoming({ kind: 'Movie', statusType: 'confirmed', years: '' }));
  assert.ok(!undatedUpcoming({ kind: 'Movie', statusType: 'confirmed', years: '', nextDate: '2027-05' }));
  assert.ok(!undatedUpcoming({ kind: 'TV', statusType: 'confirmed', epTotal: 8 }));
});

test('--help prints the run docs without any settings', () => {
  for (const name of ['sync-arr', 'fill', 'discover']) {
    const out = execFileSync(process.execPath, [join(import.meta.dirname, `../scripts/${name}.mjs`), '--help'], { env: {}, encoding: 'utf8' });
    assert.match(out, new RegExp(`scripts/${name}\\.mjs \\[--write\\]`));
    assert.match(out, /JELLYFIN_KEY/);
    assert.ok(!out.includes('import '));
  }
});
