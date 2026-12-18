import { test } from 'node:test';
import assert from 'node:assert/strict';
import { animeNews, bestMatch, chainOf, findByTitle, isNew, movieNews, tvNews, tvSeasons } from '../lib/lookup.mjs';

const NOW = Date.parse('2026-12-17T12:00:00Z');
const ep = (season, number, day) => ({ season, number, type: 'regular', airdate: day, airstamp: `${day}T20:00:00+00:00` });
const show = (seasons, episodes, extra = {}) => ({ status: 'Running', ...extra, _embedded: { seasons, episodes, nextepisode: extra.next } });

test('an exact title beats the popular one, and a year in brackets still counts as exact', () => {
  assert.equal(bestMatch([{ title: 'Dune: Part Three' }, { title: 'Dune' }], 'dune').title, 'Dune');
  assert.equal(bestMatch([{ title: 'Paradise', ratings: { votes: 811 } }, { title: 'Paradise (2025)', ratings: { votes: 94303 } }], 'Paradise').title, 'Paradise (2025)');
  assert.equal(bestMatch([], 'x'), null);
});

test('a year picks the right one, unless it belongs to the title', async () => {
  const all = [{ title: 'Dune', year: 2021 }, { title: 'Dune', year: 1984 }, { title: 'Wonder Woman', year: 2017 }, { title: 'Wonder Woman 1984', year: 2020 }];
  const search = async (t) => all.filter((r) => r.title.toLowerCase().startsWith(t.toLowerCase()));
  assert.equal((await findByTitle(search, 'dune 1984')).year, 1984);
  assert.equal((await findByTitle(search, 'Wonder Woman 1984')).year, 2020);
  assert.equal(await findByTitle(search, 'nope 1999'), null);
});

test('tv: airing, dated, undated, ended and quiet', () => {
  const s1 = { number: 1, premiereDate: '2025-01-01' };
  const past = [ep(1, 1, '2025-01-01')];
  const mid = ep(1, 2, '2026-12-20'), premiere = ep(2, 1, '2027-01-07');
  assert.deepEqual(tvNews(show([s1], [...past, mid], { next: mid }), NOW), { statusType: 'airing', status: 'Season 1: 1 out, 1 more dated, next Dec 20, 2026', airsAt: mid.airstamp });
  const ordered = { number: 1, premiereDate: '2025-01-01', episodeOrder: 3 };
  const fin = ep(1, 3, '2027-01-14');
  assert.deepEqual(tvNews(show([ordered], [...past, mid, fin], { next: mid }), NOW), { statusType: 'airing', status: 'Season 1: 1 of 3 out, next Dec 20, 2026, finale Jan 14, 2027', airsAt: mid.airstamp, airEnd: '2027-01-14' });
  assert.deepEqual(tvNews(show([s1, { number: 2, premiereDate: null }], [...past, premiere], { next: premiere }), NOW), { statusType: 'confirmed', status: 'Season 2 premieres Jan 7, 2027', nextDate: '2027-01-07' });
  assert.equal(tvNews(show([s1, { number: 2, premiereDate: null }], past), NOW).status, 'Season 2 announced, no date yet');
  assert.equal(tvNews(show([s1], past, { status: 'Ended' }), NOW).status, 'Ended after 1 season');
  assert.equal(tvNews(show([s1], past), NOW).statusType, 'tba');
});

test('a season only gets an episode count once it has fully aired', () => {
  const seasons = tvSeasons(show([{ number: 1, premiereDate: '2025-01-01' }, { number: 2, premiereDate: '2026-12-10' }], [ep(1, 1, '2025-01-01'), ep(2, 1, '2026-12-10'), ep(2, 2, '2026-12-24')]), NOW);
  assert.deepEqual(seasons.map((s) => s.e), [1, undefined]);
});

test('anime: follows sequels, skips other relations, keeps partial dates', () => {
  const m = (id, status, startDate, rel = []) => ({ id, status, startDate, format: 'TV', title: { english: `A${id}` }, relations: { edges: rel.map(([relationType, rid]) => ({ relationType, node: { id: rid, type: 'ANIME', format: 'TV' } })) } });
  const known = new Map([m(1, 'FINISHED', { year: 2020 }, [['SEQUEL', 2], ['SPIN_OFF', 9]]), m(2, 'FINISHED', { year: 2023 }, [['PREQUEL', 1], ['SEQUEL', 3]]), m(3, 'NOT_YET_RELEASED', { year: 2027, month: 10 }, [['PREQUEL', 2]]), m(9, 'RELEASING', { year: 2026 })].map((x) => [x.id, x]));
  const chain = chainOf(known.get(2), known);
  assert.deepEqual(chain.map((x) => x.id), [1, 2, 3]);
  assert.deepEqual(animeNews(chain), { statusType: 'confirmed', status: 'A3 is due Oct 2027', nextDate: '2027-10' });
});

test('films: announced, coming, in theaters, out', () => {
  assert.equal(movieNews({ status: 'announced' }, NOW).status, 'Announced, no date yet');
  assert.equal(movieNews({ status: 'announced', inCinemas: '2027-05-01T00:00:00Z' }, NOW).nextDate, '2027-05-01');
  assert.equal(movieNews({ status: 'inCinemas', inCinemas: '2026-12-15T00:00:00Z' }, NOW).status, 'In theaters, no streaming date yet');
  assert.equal(movieNews({ status: 'released', digitalRelease: '2026-01-02T00:00:00Z' }, NOW).statusType, 'ended');
});

test('only new facts are offered, never a vaguer version of your own note', () => {
  const dated = { statusType: 'confirmed', nextDate: '2027-01-07' };
  assert.equal(isNew({ statusType: 'confirmed', nextDate: '2027-01' }, dated, NOW), true);
  assert.equal(isNew({ statusType: 'confirmed', nextDate: '2027-01-07' }, dated, NOW), false);
  assert.equal(isNew({ statusType: 'confirmed', nextDate: '2027-10' }, { statusType: 'confirmed', nextDate: '2027' }, NOW), false);
  assert.equal(isNew({ statusType: 'confirmed' }, { statusType: 'confirmed' }, NOW), false);
  assert.equal(isNew({ statusType: 'confirmed', domain: 'tv' }, { statusType: 'ended' }, NOW), false);
  assert.equal(isNew({ statusType: 'airing' }, { statusType: 'ended' }, NOW), true);
});
