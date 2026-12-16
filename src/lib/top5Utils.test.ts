import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPodiumEntries,
  normalizeTop5Entries,
  PODIUM_RANK_ORDER,
  STANDINGS_RANK_ORDER,
} from './top5Utils.ts';

test('podium rank order follows symmetrical 5-3-1-2-4 layout', () => {
  assert.deepEqual([...PODIUM_RANK_ORDER], [5, 3, 1, 2, 4]);
  assert.deepEqual([...STANDINGS_RANK_ORDER], [1, 2, 3, 4, 5]);
});

test('normalizeTop5Entries fills missing ranks and preserves custom score/subtitle', () => {
  const result = normalizeTop5Entries('ajans', 'Ajans', [
    { id: 'a1', rank: 1, name: 'Anadolu Ajans', avatarUrl: '/a.jpg', subtitle: 'ID 101', score: '2.5M' },
    { id: 'a3', rank: 3, name: 'Yıldız Ajans', avatarUrl: '' },
  ]);

  assert.equal(result.length, 5);
  assert.deepEqual(
    result.map((e) => e.rank),
    [1, 2, 3, 4, 5],
  );
  assert.equal(result[0].name, 'Anadolu Ajans');
  assert.equal(result[0].subtitle, 'ID 101');
  assert.equal(result[0].score, '2.5M');
  assert.equal(result[1].name, 'Ajans #2');
  assert.equal(result[2].name, 'Yıldız Ajans');
});

test('buildPodiumEntries arranges normalized entries into 5-3-1-2-4 podium sequence', () => {
  const podium = buildPodiumEntries('yayinci', 'Yayıncı', [
    { id: 'y1', rank: 1, name: 'Birinci', avatarUrl: '' },
    { id: 'y2', rank: 2, name: 'İkinci', avatarUrl: '' },
    { id: 'y3', rank: 3, name: 'Üçüncü', avatarUrl: '' },
    { id: 'y4', rank: 4, name: 'Dördüncü', avatarUrl: '' },
    { id: 'y5', rank: 5, name: 'Beşinci', avatarUrl: '' },
  ]);

  assert.deepEqual(
    podium.map((e) => e.name),
    ['Beşinci', 'Üçüncü', 'Birinci', 'İkinci', 'Dördüncü'],
  );
});
