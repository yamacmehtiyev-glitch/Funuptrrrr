import { ArrowUpRight, Clock, Trash2 } from 'lucide-react';
import { BannerItem } from '../types/banner';
import { formatCountdownCompact } from '../lib/timeUtils';
import { FestiveCardOverlay } from './FestiveDecor';

interface BannerCardProps {
  banner: BannerItem;
  index: number;
  nowMs: number;
  canDelete: boolean;
  onOpen: (banner: BannerItem) => void;
  onDelete: (banner: BannerItem) => void;
}

export function BannerCard({
  banner,
  index,
  nowMs,
  canDelete,
  onOpen,
  onDelete,
}: BannerCardProps) {
  const isExpired = nowMs >= banner.expiresAtMs;
  const remainingToExpire = banner.expiresAtMs - nowMs;
  const isUrgent = !isExpired && remainingToExpire <= 3600 * 1000;
  const isEndingSoon = !isExpired && !isUrgent && remainingToExpire <= 24 * 3600 * 1000;

  return (
    <article
      className={`ny-festive-card animate-card-enter group relative flex flex-col rounded-2xl border transition-transform duration-200 hover:-translate-y-1 ${
        isExpired
          ? 'bg-[#090e1c]/94 border-rose-500/25 opacity-85'
          : 'bg-[#081022]/92 border-white/14 shadow-[0_14px_36px_rgba(0,0,0,0.48)] hover:border-amber-300/50'
      }`}
    >
      <FestiveCardOverlay variant={isExpired ? 'crimson' : 'gold'} compact />
      {/* Clickable Adaptive Poster Surface */}
      <button
        type="button"
        onClick={() => onOpen(banner)}
        className="relative w-full overflow-hidden rounded-t-2xl bg-[#040814] text-left focus-visible:outline-2 focus-visible:outline-teal-300 cursor-pointer"
      >
        <div
          className="relative w-full overflow-hidden"
          style={{
            aspectRatio: `${banner.aspectWidth} / ${banner.aspectHeight}`,
          }}
        >
          <img
            src={banner.imageUrl}
            alt={banner.title}
            referrerPolicy="no-referrer"
            loading="lazy"
            decoding="async"
            className={`w-full h-full object-contain transition-transform duration-300 group-hover:scale-[1.02] ${
              isExpired ? 'grayscale-[45%] brightness-75' : ''
            }`}
          />

          {/* Subtle bottom contrast scrim */}
          <div
            className="absolute inset-x-0 bottom-0 h-16 pointer-events-none"
            style={{
              background:
                'linear-gradient(180deg, transparent 0%, rgba(4, 8, 20, 0.86) 100%)',
            }}
          />
        </div>
      </button>

      {/* Card Footer Metadata (Zero-pill clean inline typography) */}
      <div className="flex flex-col gap-3 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <button
            type="button"
            onClick={() => onOpen(banner)}
            className="text-left focus-visible:outline-2 focus-visible:outline-teal-300 cursor-pointer flex-1 min-w-0"
          >
            <h3 className="text-base sm:text-lg font-semibold text-white leading-snug line-clamp-2 group-hover:text-amber-200 transition-colors">
              {banner.title}
            </h3>
          </button>

          {canDelete && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(banner);
              }}
              aria-label={`${banner.title} bannerını sil`}
              className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Countdown / Expiry Status Line */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs sm:text-sm">
          <div className="flex items-center gap-2 min-w-0">
            <Clock
              className={`w-4 h-4 shrink-0 ${
                isExpired
                  ? 'text-rose-400'
                  : isUrgent
                    ? 'text-rose-400'
                    : isEndingSoon
                      ? 'text-amber-300'
                      : 'text-teal-300'
              }`}
            />
            {isExpired ? (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="font-semibold text-rose-300">Süresi Bitti</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="font-mono-num text-xs text-slate-400">
                  {formatCountdownCompact(banner.deleteAtMs, nowMs)} sonra silinecek
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-slate-400">Kalan:</span>
                <span
                  className={`font-mono-num font-semibold ${
                    isUrgent
                      ? 'text-rose-300'
                      : isEndingSoon
                        ? 'text-amber-300'
                        : 'text-teal-200'
                  }`}
                >
                  {formatCountdownCompact(banner.expiresAtMs, nowMs)}
                </span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onOpen(banner)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-amber-200 hover:text-amber-100 whitespace-nowrap shrink-0 min-h-[44px] px-1 cursor-pointer"
          >
            <span>Afişi Aç</span>
            <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </button>
        </div>
      </div>
    </article>
  );
}
