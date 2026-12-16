import { useState } from 'react';
import { ChevronDown, Megaphone, Pin, Plus, Settings2 } from 'lucide-react';
import { BannerFilter, BannerItem } from '../types/banner';
import { AnnouncementItem } from '../types/siteConfig';
import { BannerCard } from './BannerCard';
import { FestiveCardOverlay } from './FestiveDecor';

interface AnnouncementsViewProps {
  announcements: AnnouncementItem[];
  banners: BannerItem[];
  bannersLoading: boolean;
  filter: BannerFilter;
  nowMs: number;
  isAdmin: boolean;
  onFilterChange: (next: BannerFilter) => void;
  onOpenBanner: (banner: BannerItem) => void;
  onDeleteBanner: (banner: BannerItem) => void;
  onOpenAddBanner: () => void;
  onOpenAdminPanel: () => void;
}

export function AnnouncementsView({
  announcements,
  banners,
  bannersLoading,
  filter,
  nowMs,
  isAdmin,
  onFilterChange,
  onOpenBanner,
  onDeleteBanner,
  onOpenAddBanner,
  onOpenAdminPanel,
}: AnnouncementsViewProps) {
  const [expandedAnnId, setExpandedAnnId] = useState<string | null>(null);

  const sortedAnnouncements = [...announcements].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.createdAtMs - a.createdAtMs;
  });

  const activeCount = banners.filter((b) => nowMs < b.expiresAtMs).length;
  const expiredCount = banners.filter((b) => nowMs >= b.expiresAtMs).length;

  const filteredBanners =
    filter === 'active'
      ? banners.filter((b) => nowMs < b.expiresAtMs)
      : filter === 'expired'
        ? banners.filter((b) => nowMs >= b.expiresAtMs)
        : banners;

  return (
    <section className="relative z-10 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-5 sm:pt-8 pb-24 md:pb-16 space-y-6">
      {/* Concise Header */}
      <div className="animate-card-enter flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/12 pb-4">
        <div>
          <h1 className="font-display ny-title-3d text-2xl sm:text-4xl font-extrabold">
            Duyurular &amp; Afişler
          </h1>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenAdminPanel}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-teal-300/35 bg-[#081628]/85 text-teal-200 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 hover:border-teal-300/60 cursor-pointer"
            >
              <Settings2 className="w-4 h-4" />
              <span>Duyuru Yönet</span>
            </button>
            <button
              type="button"
              onClick={onOpenAddBanner}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-300 text-slate-950 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 hover:brightness-105 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Banner Ekle</span>
            </button>
          </div>
        )}
      </div>

      {/* Expandable Text Announcements (Read-only for visitors, no delete controls) */}
      {sortedAnnouncements.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-amber-300" />
            <h2 className="font-display ny-title-3d text-lg sm:text-xl font-bold">
              Resmi Duyurular
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {sortedAnnouncements.map((item) => {
              const isOpen = expandedAnnId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setExpandedAnnId((prev) => (prev === item.id ? null : item.id))}
                  className={`ny-festive-card animate-card-enter text-left rounded-2xl border p-4 pt-6 transition-colors duration-200 cursor-pointer ${
                    item.pinned
                      ? 'border-amber-300/35 bg-[#12162d]/94'
                      : 'border-white/14 bg-[#071024]/92 hover:border-white/25'
                  }`}
                >
                  <FestiveCardOverlay variant={item.pinned ? 'gold' : 'teal'} compact />
                  <div className="relative z-10 flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-teal-300 inline-flex items-center gap-1.5">
                      {item.pinned && <Pin className="w-3.5 h-3.5 text-amber-300" />}
                      {item.tag}
                    </span>
                    <div className="flex items-center gap-2 text-slate-400 font-mono-num">
                      <span>{item.dateLabel}</span>
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-amber-300' : ''
                        }`}
                      />
                    </div>
                  </div>
                  <h3 className="relative z-10 text-sm sm:text-base font-bold text-white mt-2">{item.title}</h3>
                  {isOpen ? (
                    <p className="relative z-10 mt-2.5 pt-2.5 border-t border-white/10 text-xs sm:text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                      {item.content}
                    </p>
                  ) : (
                    <p className="relative z-10 mt-1 text-xs text-slate-400">Detayları görmek için dokun</p>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Time-limited Banner Gallery (shown when banners exist or admin is logged in) */}
      {(banners.length > 0 || isAdmin) && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display ny-title-3d text-xl sm:text-2xl font-bold">
              Etkinlik Afişleri
            </h2>

            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#081022]/90 border border-white/12 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => onFilterChange('all')}
                className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  filter === 'all' ? 'bg-amber-300 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                Tümü ({banners.length})
              </button>
              <button
                type="button"
                onClick={() => onFilterChange('active')}
                className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  filter === 'active'
                    ? 'bg-teal-300 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Aktif ({activeCount})
              </button>
              <button
                type="button"
                onClick={() => onFilterChange('expired')}
                className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  filter === 'expired'
                    ? 'bg-rose-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Biten ({expiredCount})
              </button>
            </div>
          </div>

          {bannersLoading ? (
            <div className="rounded-2xl border border-white/12 bg-[#081022]/85 p-12 text-center text-sm text-slate-300">
              Afişler yükleniyor...
            </div>
          ) : filteredBanners.length === 0 ? (
            <div className="rounded-2xl border border-white/12 bg-[#081022]/88 p-10 text-center max-w-lg mx-auto">
              <h3 className="font-display ny-title-3d text-2xl font-bold mb-2">
                Henüz Afiş Eklenmedi
              </h3>
              <p className="text-sm text-slate-300 mb-4">
                Yönetici olarak buradan yeni etkinlik afişi ekleyebilirsin.
              </p>
              {isAdmin && (
                <button
                  type="button"
                  onClick={onOpenAddBanner}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-amber-300 text-slate-950 text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Yeni Banner Ekle</span>
                </button>
              )}
            </div>
          ) : (
            <div className="columns-1 sm:columns-2 lg:columns-3 gap-6 space-y-6">
              {filteredBanners.map((banner, idx) => (
                <div key={banner.id} className="break-inside-avoid">
                  <BannerCard
                    banner={banner}
                    index={idx}
                    nowMs={nowMs}
                    canDelete={Boolean(isAdmin)}
                    onOpen={onOpenBanner}
                    onDelete={isAdmin ? onDeleteBanner : () => undefined}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
