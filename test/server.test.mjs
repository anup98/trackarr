import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../lib/db.mjs';
import { absolutePosition, furthestPlayed } from '../lib/stack.mjs';

test('absolute position counts every earlier regular episode, not specials', () => {
  // JoJo as Sonarr numbers it: S1 26 eps, S2 48, S3 39, plus specials in season 0.
  const eps = [];
  for (const [s, n] of [[0, 5], [1, 26], [2, 48], [3, 39]]) for (let e = 1; e <= n; e++) eps.push({ s, e });
  assert.equal(absolutePosition(eps, 3, 3), 77);
  assert.equal(absolutePosition(eps, 1, 1), 1);
  assert.equal(absolutePosition(eps, 2, 48), 74);
});

test('furthest played ignores specials and picks the latest season/episode', () => {
  assert.equal(furthestPlayed([]), null);
  assert.deepEqual(furthestPlayed([{ s: 3, e: 2 }, { s: 0, e: 9 }, { s: 3, e: 3 }, { s: 1, e: 20 }]), { s: 3, e: 3 });
});

test('db keeps documents per collection and bumps rev on writes', () => {
  const db = openDb(':memory:');
  const r0 = db.rev();
  db.put('shows', 'a', { id: 'a', title: 'A' });
  db.put('config', 'main', { domains: {} });
  db.put('shows', 'a', { id: 'a', title: 'A2' });
  const all = db.all();
  assert.equal(all.shows.length, 1);
  assert.equal(all.shows[0].title, 'A2');
  assert.deepEqual(all.config, { domains: {} });
  assert.equal(db.rev(), r0 + 3);
  db.del('shows', 'a');
  assert.equal(db.all().shows.length, 0);
  assert.throws(() => db.put('shows', 'b', [1]));
});
