import {
  computeSquareAvatarCropRect,
  type NormalizedAvatarBox,
} from './top5Import';

export interface ProcessedPoster {
  thumbnailDataUrl: string;
  posterDataUrl: string;
  aspectWidth: number;
  aspectHeight: number;
  fileName: string;
  rawFile?: File;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Görsel okunamadı.'));
    img.src = src;
  });
}

function renderResizedDataUrl(
  img: HTMLImageElement,
  maxEdge: number,
  mimeType: string,
  quality: number,
): string {
  const naturalW = img.naturalWidth || img.width || 1;
  const naturalH = img.naturalHeight || img.height || 1;
  const scale = Math.min(1, maxEdge / Math.max(naturalW, naturalH));
  const targetW = Math.max(1, Math.round(naturalW * scale));
  const targetH = Math.max(1, Math.round(naturalH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Tarayıcı görsel işleme desteği bulunamadı.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetW, targetH);

  return canvas.toDataURL(mimeType, quality);
}

function sanitizeFileName(rawName: string, ext: string): string {
  const base = rawName.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  const clean = base.slice(0, 80) || 'funup-afis';
  return `${clean}.${ext}`;
}

export async function processUploadedPoster(file: File): Promise<ProcessedPoster> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Lütfen geçerli bir görsel dosyası seçin (PNG, JPG, WebP, GIF).');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const aspectWidth = img.naturalWidth || 1;
    const aspectHeight = img.naturalHeight || 1;

    const isTransparentPng = file.type === 'image/png';
    const preferredMime = isTransparentPng ? 'image/webp' : 'image/jpeg';
    const fileExt = preferredMime === 'image/webp' ? 'webp' : 'jpg';

    let posterDataUrl = renderResizedDataUrl(img, 1600, preferredMime, 0.88);
    if (posterDataUrl.length > 760000) {
      posterDataUrl = renderResizedDataUrl(img, 1400, preferredMime, 0.8);
    }
    if (posterDataUrl.length > 760000) {
      posterDataUrl = renderResizedDataUrl(img, 1100, 'image/jpeg', 0.76);
    }
    if (posterDataUrl.length > 820000) {
      posterDataUrl = renderResizedDataUrl(img, 900, 'image/jpeg', 0.7);
    }
    if (posterDataUrl.length > 830000) {
      posterDataUrl = renderResizedDataUrl(img, 720, 'image/jpeg', 0.62);
    }

    let thumbnailDataUrl = renderResizedDataUrl(img, 640, 'image/jpeg', 0.78);
    if (thumbnailDataUrl.length > 140000) {
      thumbnailDataUrl = renderResizedDataUrl(img, 480, 'image/jpeg', 0.7);
    }
    if (thumbnailDataUrl.length > 155000) {
      thumbnailDataUrl = renderResizedDataUrl(img, 360, 'image/jpeg', 0.62);
    }

    return {
      thumbnailDataUrl,
      posterDataUrl,
      aspectWidth,
      aspectHeight,
      fileName: sanitizeFileName(file.name, fileExt),
      rawFile: file,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function processSquareAvatarFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Lütfen geçerli bir görsel seçin (PNG, JPG, WebP).');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const w = img.naturalWidth || img.width || 1;
    const h = img.naturalHeight || img.height || 1;
    const side = Math.min(w, h);
    const sx = Math.round((w - side) / 2);
    const sy = Math.round((h - side) / 2);

    const canvas = document.createElement('canvas');
    canvas.width = 240;
    canvas.height = 240;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Tarayıcı görsel işleme desteği bulunamadı.');
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, side, side, 0, 0, 240, 240);
    return canvas.toDataURL('image/jpeg', 0.82);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function prepareAnalysisImageDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Lütfen geçerli bir tablo fotoğrafı seçin (PNG, JPG, WebP).');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    return renderResizedDataUrl(img, 1600, 'image/jpeg', 0.9);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function cropTop5AvatarsFromDataUrl(
  sourceDataUrl: string,
  boxesByRank: Record<number, NormalizedAvatarBox | null | undefined>,
): Promise<Record<number, string>> {
  const img = await loadImageElement(sourceDataUrl);
  const naturalW = img.naturalWidth || img.width || 1;
  const naturalH = img.naturalHeight || img.height || 1;

  const canvas = document.createElement('canvas');
  canvas.width = 240;
  canvas.height = 240;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Tarayıcı görsel işleme desteği bulunamadı.');
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const croppedByRank: Record<number, string> = {};
  for (const [rankKey, box] of Object.entries(boxesByRank)) {
    const rank = Number(rankKey);
    const rect = computeSquareAvatarCropRect(box, naturalW, naturalH);
    if (!rect) continue;
    ctx.clearRect(0, 0, 240, 240);
    ctx.drawImage(img, rect.sx, rect.sy, rect.size, rect.size, 0, 0, 240, 240);
    croppedByRank[rank] = canvas.toDataURL('image/jpeg', 0.86);
  }
  return croppedByRank;
}

function dataUrlToBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(',');
  if (parts.length < 2) {
    throw new Error('Geçersiz görsel verisi.');
  }
  const mimeMatch = parts[0].match(/:(.*?);/);
  const mimeType = mimeMatch?.[1] || 'image/jpeg';
  const binary = atob(parts[1]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export async function downloadPosterImage(imageSrc: string, rawFileName: string): Promise<void> {
  let blob: Blob;
  if (imageSrc.startsWith('data:')) {
    blob = dataUrlToBlob(imageSrc);
  } else {
    const response = await fetch(imageSrc);
    if (!response.ok) {
      throw new Error('Afiş dosyası indirilemedi.');
    }
    blob = await response.blob();
  }

  const extFromMime = blob.type.includes('png')
    ? 'png'
    : blob.type.includes('webp')
      ? 'webp'
      : 'jpg';
  const downloadName = rawFileName.includes('.')
    ? rawFileName
    : sanitizeFileName(rawFileName, extFromMime);

  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = downloadName;
  link.rel = 'noopener noreferrer';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => {
    URL.revokeObjectURL(blobUrl);
  }, 2500);
}
