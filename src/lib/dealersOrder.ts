import type { CoinDealerItem } from '../types/siteConfig.ts';

/**
 * Canonical display order matching the official Coins Bank video sequence:
 * 1. Anadolu Coins Bank
 * 2. Bulut & Yağmur Coins Bayi
 * 3. Raindrop Coins Bayi
 * 4. Doğan Güneş Ajans
 * 5. Anka'm Ajans
 * 6. Hanedan Ajans
 * 7. İnferno Coins Bayi
 */
export const CANONICAL_DEALER_ORDER: readonly string[] = [
  'dealer-anadolu',
  'dealer-bulutyagmur',
  'dealer-raindrop',
  'dealer-dogangunes',
  'dealer-ankam',
  'dealer-hanedan',
  'dealer-inferno',
];

export function sortDealersByVideoOrder(dealers: CoinDealerItem[]): CoinDealerItem[] {
  const orderMap = new Map<string, number>(
    CANONICAL_DEALER_ORDER.map((id, idx) => [id, idx]),
  );
  return [...dealers].sort((a, b) => {
    const idxA = orderMap.get(a.id);
    const idxB = orderMap.get(b.id);
    if (idxA !== undefined && idxB !== undefined) return idxA - idxB;
    if (idxA !== undefined) return -1;
    if (idxB !== undefined) return 1;
    return 0;
  });
}
