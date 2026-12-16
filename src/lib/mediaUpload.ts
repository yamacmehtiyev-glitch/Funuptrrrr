export interface UploadedMediaResult {
  url: string;
  fileName: string;
  sizeBytes: number;
}

export async function uploadAdminMedia(
  blobOrDataUrl: Blob | string,
  fileName: string,
  adminToken: string,
): Promise<UploadedMediaResult> {
  let blob: Blob;
  if (typeof blobOrDataUrl === 'string') {
    const res = await fetch(blobOrDataUrl);
    blob = await res.blob();
  } else {
    blob = blobOrDataUrl;
  }

  const response = await fetch('/api/admin/upload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': blob.type || 'application/octet-stream',
      'X-File-Name': encodeURIComponent(fileName || 'funup-media.jpg'),
    },
    body: blob,
  });

  const data = (await response.json()) as UploadedMediaResult & { error?: string };
  if (!response.ok || !data.url) {
    throw new Error(data.error || 'Medya sunucuya yüklenemedi.');
  }
  return data;
}
