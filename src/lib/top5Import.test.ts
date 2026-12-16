import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSquareAvatarCropRect,
  mergeParsedTop5Entries,
  normalizeAvatarBox,
} from './top5Import.ts';

test('normalizeAvatarBox rejects invalid or tiny boxes and clamps coordinates', () => {
  assert.equal(normalizeAvatarBox(null), null);
  assert.equal(normalizeAvatarBox({ ymin: 100, xmin: 100, ymax: 104, xmax: 104 }), null);

  const clamped = normalizeAvatarBox({ ymin: -20, xmin: 100, ymax: 300, xmax: 1050 });
  assert.deepEqual(clamped, { ymin: 0, xmin: 100, ymax: 300, xmax: 1000 });
});

test('computeSquareAvatarCropRect produces bounded square pixel coordinates', () => {
  const rect = computeSquareAvatarCropRect(
    { ymin: 200, xmin: 400, ymax: 400, xmax: 600 },
    1000,
    1000,
  );
  assert.ok(rect);
  assert.equal(rect.size, 192);
  assert.equal(rect.sx, 404);
  assert.equal(rect.sy, 204);

  const edgeRect = computeSquareAvatarCropRect(
    { ymin: 900, xmin: 900, ymax: 1000, xmax: 1000 },
    500,
    500,
  );
  assert.ok(edgeRect);
  assert.ok(edgeRect.sx + edgeRect.size <= 500);
  assert.ok(edgeRect.sy + edgeRect.size <= 500);
});

test('mergeParsedTop5Entries updates matched ranks with parsed names and cropped avatars', () => {
  const existing = [
    { id: 'ajans-top-1', rank: 1, name: 'Eski 1', avatarUrl: '/old1.jpg' },
    { id: 'ajans-top-2', rank: 2, name: 'Eski 2', avatarUrl: '/old2.jpg' },
    { id: 'ajans-top-3', rank: 3, name: 'Eski 3', avatarUrl: '/old3.jpg' },
    { id: 'ajans-top-4', rank: 4, name: 'Eski 4', avatarUrl: '/old4.jpg' },
    { id: 'ajans-top-5', rank: 5, name: 'Eski 5', avatarUrl: '/old5.jpg' },
  ];

  const merged = mergeParsedTop5Entries(
    'ajans',
    'AJANS',
    existing,
    [
      { rank: 1, name: 'ANADOLU AJANS', subtitle: 'ID 1001', score: '12.4M' },
      { rank: 2, name: 'HANEDAN AJANS', score: '9.8M' },
      { rank: 5, name: 'ANKA AJANS' },
    ],
    {
      1: '/uploads/crop1.jpg',
      2: '/uploads/crop2.jpg',
    },
  );

  assert.equal(merged.length, 5);
  assert.equal(merged[0].name, 'ANADOLU AJANS');
  assert.equal(merged[0].avatarUrl, '/uploads/crop1.jpg');
  assert.equal(merged[0].score, '12.4M');
  assert.equal(merged[1].name, 'HANEDAN AJANS');
  assert.equal(merged[1].avatarUrl, '/uploads/crop2.jpg');
  assert.equal(merged[2].name, 'Eski 3');
  assert.equal(merged[4].name, 'ANKA AJANS');
  assert.equal(merged[4].avatarUrl, '/old5.jpg');
});
