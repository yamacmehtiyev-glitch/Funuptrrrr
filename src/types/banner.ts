export interface BannerItem {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  aspectWidth: number;
  aspectHeight: number;
  fileName: string;
  authorId: string;
  isPublic: boolean;
  expiresAtMs: number;
  deleteAtMs: number;
  createdAtMs: number;
  isStarter?: boolean;
  starterFullImageUrl?: string;
  isServerManaged?: boolean;
}

export type BannerFilter = 'all' | 'active' | 'expired';
