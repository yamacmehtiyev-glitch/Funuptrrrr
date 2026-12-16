import type { Top5CatalogKey, Top5Entry } from '../types/siteConfig.ts';

export const PODIUM_RANK_ORDER = [5, 3, 1, 2, 4] as const;
export const STANDINGS_RANK_ORDER = [1, 2, 3, 4, 5] as const;

export function normalizeTop5Entries(
  catKey: Top5CatalogKey,
  catTitle: string,
  rawList: Top5Entry[] | undefined,
): Top5Entry[] {
  const safeList = Array.isArray(rawList) ? rawList : [];
  return STANDINGS_RANK_ORDER.map((rank) => {
    const byRank = safeList.find((e) => Number(e.rank) === rank);
    const positional = safeList[rank - 1];
    const match =
      byRank || (positional && positional.rank == null ? positional : undefined);
    if (match) {
      return {
        ...match,
        id: match.id || `${catKey}-top-${rank}`,
        rank,
        name: match.name?.trim() || `${catTitle} #${rank}`,
        avatarUrl: match.avatarUrl || '',
        subtitle: match.subtitle?.trim() || '',
        score: match.score?.trim() || '',
      };
    }
    return {
      id: `${catKey}-top-${rank}`,
      rank,
      name: `${catTitle} #${rank}`,
      avatarUrl: '',
      subtitle: '',
      score: '',
    };
  });
}

export function buildPodiumEntries(
  catKey: Top5CatalogKey,
  catTitle: string,
  rawList: Top5Entry[] | undefined,
): Top5Entry[] {
  const normalized = normalizeTop5Entries(catKey, catTitle, rawList);
  return PODIUM_RANK_ORDER.map(
    (rank) => normalized.find((e) => e.rank === rank) || normalized[rank - 1],
  );
}
