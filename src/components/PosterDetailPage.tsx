import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Clock, Download, Maximize2, Trash2, X } from 'lucide-react';
import { BannerItem } from '../types/banner';
import { formatCountdownCompact } from '../lib/timeUtils';
import { downloadPosterImage } from '../lib/imageUtils';

interface PosterDetailPageProps {
  banner: BannerItem;
  fullPosterUrl: string;
  loadingFullPoster: boolean;
  nowMs: number;
  canDelete: boolean;
  onBackHome: () => void;
  onDelete: (banner: BannerItem) => void;
}

export function PosterDetailPage({
  banner,
  fullPosterUrl,
  loadingFullPoster,
  nowMs,
  canDelete,
  onBackHome,
  onDelete,
}: PosterDetailPageProps) {
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);

  const isExpired = nowMs >= banner.expiresAtMs;
  const activeImageSrc = fullPosterUrl || banner.imageUrl;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (zoomOpen) setZoomOpen(false);
        else onBackHome();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomOpen, onBackHome]);

  const handleDownloadPoster = async () => {
    if (downloading) return;
    setDownloadError(null);
    setDownloading(true);
    try {
      await downloadPosterImage(activeImageSrc, banner.fileName || `${banner.title}.jpg`);
      setDownloaded(true);
      window.setTimeout(() => setDownloaded(false), 3000);
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Afiş indirilemedi.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <section
      aria-label={banner.title}
      className="relative z-10 min-h-[calc(100vh-4rem)] pb-24 md:pb-12 pt-4 sm:pt-8 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto"
    >
      {/* Top Action Strip: Mandatory Return Home + Poster Download (NO Share button, NO Next/Prev banner!) */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#081022]/92 border border-white/15 text-sm font-semibold text-slate-100 hover:border-teal-300/50 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-teal-300" />
          <span>Duyurulara Dön</span>
        </button>

        <div className="hidden md:flex items-center gap-3">
          {canDelete && (
            <button
              type="button"
              onClick={() => onDelete(banner)}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-rose-950/75 border border-rose-400/30 text-sm font-semibold text-rose-200 hover:bg-rose-900/85 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Sil</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleDownloadPoster()}
            disabled={downloading || loadingFullPoster}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 text-slate-950 text-sm font-bold shadow-[0_8px_24px_rgba(251,191,36,0.3)] hover:brightness-105 active:scale-[0.98] transition-all disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {downloaded ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4" />}
            <span>
              {downloading
                ? 'İndiriliyor...'
                : downloaded
                  ? 'Afiş İndirildi'
                  : 'Afiş İndir'}
            </span>
          </button>
        </div>
      </div>

      {downloadError && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-rose-400/40 bg-rose-950/85 px-4 py-3 text-sm text-rose-200"
        >
          {downloadError}
        </div>
      )}

      {/* Main Poster Showcase Layout */}
      <div
        className={`animate-card-enter grid gap-6 lg:gap-8 items-start ${
          banner.description.trim()
            ? 'lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.85fr)]'
            : 'grid-cols-1 max-w-4xl mx-auto'
        }`}
      >
        <div className="relative flex flex-col items-center justify-center rounded-2xl border border-white/15 bg-[#060c1b]/92 p-3 sm:p-5 shadow-[0_24px_64px_rgba(0,0,0,0.65)]">
          <div
            className="relative w-full flex items-center justify-center overflow-hidden rounded-xl bg-[#030610]"
            style={{
              aspectRatio: `${banner.aspectWidth} / ${banner.aspectHeight}`,
              maxHeight: '76vh',
            }}
          >
            <img
              src={activeImageSrc}
              alt={banner.title}
              referrerPolicy="no-referrer"
              onClick={() => setZoomOpen(true)}
              className="w-full h-full object-contain cursor-zoom-in"
            />

            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              aria-label="Afişi tam ekran büyüt"
              className="absolute bottom-3 right-3 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#040814]/85 border border-white/20 text-slate-100 hover:border-amber-300/60 transition-colors cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>

          {loadingFullPoster && (
            <p className="mt-3 text-xs text-teal-300">
              Afiş hazırlanıyor...
            </p>
          )}
        </div>

        <div className="flex flex-col gap-5 rounded-2xl border border-white/14 bg-[#081022]/92 p-5 sm:p-6 shadow-[0_18px_48px_rgba(0,0,0,0.5)]">
          <div>
            <h1 className="font-display ny-title-3d text-2xl sm:text-3xl font-bold leading-tight">
              {banner.title}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-slate-400">
              <span>FUNUP Afiş</span>
              <span aria-hidden="true">·</span>
              <span>
                {banner.aspectWidth} × {banner.aspectHeight}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#050a18]/90 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-400 mb-1.5">
              <Clock className={`w-4 h-4 ${isExpired ? 'text-rose-400' : 'text-teal-300'}`} />
              <span>{isExpired ? 'Banner Durumu' : 'Yayında Kalma Süresi'}</span>
            </div>
            {isExpired ? (
              <div>
                <p className="text-lg font-bold text-rose-300">Süresi Bitti</p>
                <p className="mt-1 font-mono-num text-xs text-slate-400">
                  {formatCountdownCompact(banner.deleteAtMs, nowMs)} sonra silinecek
                </p>
              </div>
            ) : (
              <p className="font-mono-num text-xl sm:text-2xl font-bold text-teal-200">
                {formatCountdownCompact(banner.expiresAtMs, nowMs)}
              </p>
            )}
          </div>

          {banner.description.trim().length > 0 && (
            <div className="pt-4 border-t border-white/10">
              <h2 className="text-sm font-semibold text-amber-200 mb-2">Açıklama</h2>
              <p className="text-sm sm:text-base text-slate-200 leading-relaxed whitespace-pre-line">
                {banner.description}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Bottom Bar */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-white/15 bg-[#040814]/95 px-4 py-2.5 flex items-center gap-3">
        <button
          type="button"
          onClick={onBackHome}
          className="min-h-[48px] px-4 rounded-xl bg-[#0c162d] border border-white/15 text-sm font-semibold text-slate-100 flex items-center justify-center gap-2 shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-teal-300" />
          <span>Geri</span>
        </button>

        <button
          type="button"
          onClick={() => void handleDownloadPoster()}
          disabled={downloading || loadingFullPoster}
          className="flex-1 min-h-[48px] px-4 rounded-xl bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 text-slate-950 text-sm font-bold flex items-center justify-center gap-2 shadow-lg cursor-pointer disabled:opacity-60"
        >
          {downloaded ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4" />}
          <span>
            {downloading
              ? 'İndiriliyor...'
              : downloaded
                ? 'İndirildi'
                : 'Afiş İndir'}
          </span>
        </button>

        {canDelete && (
          <button
            type="button"
            onClick={() => onDelete(banner)}
            aria-label="Bannerı sil"
            className="min-h-[48px] min-w-[48px] rounded-xl bg-rose-950/85 border border-rose-400/35 text-rose-200 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Lightbox Fullscreen Poster Preview */}
      {zoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Tam ekran afiş görünümü"
          onClick={() => setZoomOpen(false)}
          className="fixed inset-0 z-50 bg-[#02050d]/95 flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            aria-label="Tam ekranı kapat"
            className="fixed top-4 right-4 min-h-[44px] min-w-[44px] rounded-xl bg-[#0c162d] border border-white/20 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={activeImageSrc}
            alt={banner.title}
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl"
          />
        </div>
      )}
    </section>
  );
}
