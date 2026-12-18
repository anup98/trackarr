import { test } from 'node:test';
import assert from 'node:assert/strict';
import { knownIndex } from '../lib/client.mjs';
import { fillShow } from '../lib/fill.mjs';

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

test('fill keeps what is written, fills gaps, and only grows the episode count', () => {
  const s = { kind: 'TV', status: 'My note', premise: 'mine', genres: [], epTotal: 10, eps: '10 eps', where: [] };
  const changed = fillShow(s, { status: 'Ended', statusType: 'ended', premise: 'theirs', genres: ['Drama'], epTotal: 12, eps: '12 eps', where: ['Netflix', 'Odd'] }, ['Netflix']);
  assert.equal(s.status, 'My note');
  assert.equal(s.premise, 'mine');
  assert.deepEqual(s.genres, ['Drama']);
  assert.deepEqual(s.where, ['Netflix']);
  assert.equal(s.epTotal, 12);
  assert.deepEqual(changed.sort(), ['epTotal', 'genres', 'where']);
  fillShow(s, { epTotal: 8 });
  assert.equal(s.epTotal, 12);
});
