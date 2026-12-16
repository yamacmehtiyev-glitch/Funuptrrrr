import { normalizeTop5Entries } from './top5Utils.ts';
import type { Top5CatalogKey, Top5Entry } from '../types/siteConfig.ts';

export interface NormalizedAvatarBox {
  ymin: number;
  xmin: number;
  ymax: number;
  xmax: number;
}

export interface ParsedTop5Entry {
  rank: number;
  name: string;
  subtitle?: string;
  score?: string;
  avatarBox?: NormalizedAvatarBox | null;
}

export interface PixelCropRect {
  sx: number;
  sy: number;
  size: number;
}

export function normalizeAvatarBox(raw: unknown): NormalizedAvatarBox | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Record<string, unknown>;
  const ymin = Number(candidate.ymin);
  const xmin = Number(candidate.xmin);
  const ymax = Number(candidate.ymax);
  const xmax = Number(candidate.xmax);
  if (
    !Number.isFinite(ymin) ||
    !Number.isFinite(xmin) ||
    !Number.isFinite(ymax) ||
    !Number.isFinite(xmax)
  ) {
    return null;
  }
  const cyMin = Math.max(0, Math.min(1000, ymin));
  const cxMin = Math.max(0, Math.min(1000, xmin));
  const cyMax = Math.max(0, Math.min(1000, ymax));
  const cxMax = Math.max(0, Math.min(1000, xmax));
  if (cyMax - cyMin < 8 || cxMax - cxMin < 8) {
    return null;
  }
  return { ymin: cyMin, xmin: cxMin, ymax: cyMax, xmax: cxMax };
}

export function computeSquareAvatarCropRect(
  box: NormalizedAvatarBox | null | undefined,
  imgWidth: number,
  imgHeight: number,
): PixelCropRect | null {
  const normalized = normalizeAvatarBox(box);
  if (!normalized || imgWidth < 16 || imgHeight < 16) return null;

  const left = (normalized.xmin / 1000) * imgWidth;
  const right = (normalized.xmax / 1000) * imgWidth;
  const top = (normalized.ymin / 1000) * imgHeight;
  const bottom = (normalized.ymax / 1000) * imgHeight;

  const boxW = right - left;
  const boxH = bottom - top;
  if (boxW < 8 || boxH < 8) return null;

  const maxAllowed = Math.min(imgWidth, imgHeight);
  const rawSide = Math.min(
    maxAllowed,
    Math.max(16, Math.round(((boxW + boxH) / 2) * 0.96)),
  );
  const cx = (left + right) / 2;
  const cy = (top + bottom) / 2;

  const sx = Math.max(0, Math.min(imgWidth - rawSide, Math.round(cx - rawSide / 2)));
  const sy = Math.max(0, Math.min(imgHeight - rawSide, Math.round(cy - rawSide / 2)));

  return { sx, sy, size: rawSide };
}

export function mergeParsedTop5Entries(
  catKey: Top5CatalogKey,
  catTitle: string,
  existingEntries: Top5Entry[] | undefined,
  parsedEntries: ParsedTop5Entry[],
  uploadedAvatarUrlsByRank: Record<number, string>,
): Top5Entry[] {
  const base = normalizeTop5Entries(catKey, catTitle, existingEntries);
  const validParsed = parsedEntries
    .filter((p) => p && typeof p.name === 'string' && p.name.trim().length > 0)
    .map((p, i) => {
      const numericRank = Number(p.rank);
      const rank =
        Number.isInteger(numericRank) && numericRank >= 1 && numericRank <= 5
          ? numericRank
          : i + 1;
      return { ...p, rank };
    });

  return base.map((slot) => {
    const match = validParsed.find((p) => p.rank === slot.rank);
    if (!match) return slot;
    const croppedUrl = uploadedAvatarUrlsByRank[slot.rank];
    return {
      ...slot,
      name: match.name.trim(),
      subtitle: match.subtitle?.trim() ?? '',
      score: match.score?.trim() ?? '',
      avatarUrl: croppedUrl || slot.avatarUrl || '',
    };
  });
}
