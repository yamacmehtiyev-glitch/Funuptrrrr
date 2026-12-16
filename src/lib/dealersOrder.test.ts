import test from 'node:test';
import assert from 'node:assert/strict';
import { CANONICAL_DEALER_ORDER, sortDealersByVideoOrder } from './dealersOrder.ts';
import { DEFAULT_SITE_CONFIG } from '../data/defaultSiteConfig.ts';

test('defaultSiteConfig dealers match the exact video sequence', () => {
  const ids = DEFAULT_SITE_CONFIG.coinsBank.dealers.map((d) => d.id);
  assert.deepEqual(ids, [...CANONICAL_DEALER_ORDER]);

  const names = DEFAULT_SITE_CONFIG.coinsBank.dealers.map((d) => d.name);
  assert.deepEqual(names, [
    'Anadolu Coins Bank',
    'Bulut & Yağmur Coins Bayi',
    'Raindrop Coins Bayi',
    'Doğan Güneş Ajans',
    "Anka'm Ajans",
    'Hanedan Ajans',
    'İnferno Coins Bayi',
  ]);
});

test('sortDealersByVideoOrder restores canonical order even from scrambled legacy data', () => {
  const scrambled = [...DEFAULT_SITE_CONFIG.coinsBank.dealers].reverse();
  const customDealer = {
    id: 'dealer-custom-99',
    name: 'Ekstra Bayi',
    funupId: '600999999',
    phone: '+90 500 000 00 00',
    whatsappDigits: '905000000000',
    azerbaijanAvailable: false,
  };
  const sorted = sortDealersByVideoOrder([...scrambled, customDealer]);

  assert.deepEqual(
    sorted.map((d) => d.id),
    [...CANONICAL_DEALER_ORDER, 'dealer-custom-99'],
  );
});

test('defaultSiteConfig dealers match exact photo assets and verified video contact details', () => {
  const dealers = DEFAULT_SITE_CONFIG.coinsBank.dealers;
  assert.equal(dealers[0].avatarUrl, '/assets/aistudio/IMG_20261216_230417_036d2859.jpg');
  assert.equal(dealers[1].avatarUrl, '/assets/aistudio/IMG_20261216_230433_76f99566.jpg');
  assert.equal(dealers[2].avatarUrl, '/assets/aistudio/IMG_20261216_230445_0b8e3bd7.jpg');
  assert.equal(dealers[3].avatarUrl, '/assets/aistudio/IMG_20261216_230459_78cdb56f.jpg');
  assert.equal(dealers[3].phone, '+90 543 432 59 33');
  assert.equal(dealers[4].avatarUrl, '/assets/aistudio/IMG_20261216_230512_1c5eaf34.jpg');
  assert.equal(dealers[5].avatarUrl, '/assets/aistudio/IMG_20261216_230524_050a7df2.jpg');
  assert.equal(dealers[6].avatarUrl, '/assets/aistudio/IMG_20261216_230533_f9159213.jpg');
});
