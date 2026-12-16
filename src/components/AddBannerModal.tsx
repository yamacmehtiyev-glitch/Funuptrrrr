import { ChangeEvent, DragEvent, FormEvent, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { Clock, ImagePlus, LogIn, Upload, X } from 'lucide-react';
import { ProcessedPoster, processUploadedPoster } from '../lib/imageUtils';
import { ONE_DAY_MS } from '../lib/timeUtils';

interface AddBannerModalProps {
  open: boolean;
  isAdmin: boolean;
  user: User | null;
  onSignIn: () => Promise<void>;
  onClose: () => void;
  onSubmit: (payload: {
    title: string;
    description: string;
    expiresAtMs: number;
    poster: ProcessedPoster;
  }) => Promise<void>;
}

const DURATION_PRESETS = [
  { label: '1 Dakika (Test)', ms: 60 * 1000 },
  { label: '1 Saat', ms: 3600 * 1000 },
  { label: '12 Saat', ms: 12 * 3600 * 1000 },
  { label: '24 Saat', ms: ONE_DAY_MS },
  { label: '3 Gün', ms: 3 * ONE_DAY_MS },
  { label: '7 Gün', ms: 7 * ONE_DAY_MS },
];

export function AddBannerModal({
  open,
  isAdmin,
  user,
  onSignIn,
  onClose,
  onSubmit,
}: AddBannerModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedPresetMs, setSelectedPresetMs] = useState<number>(3 * ONE_DAY_MS);
  const [customDateTime, setCustomDateTime] = useState('');
  const [useCustomDate, setUseCustomDate] = useState(false);
  const [processedPoster, setProcessedPoster] = useState<ProcessedPoster | null>(null);
  const [processingImage, setProcessingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setProcessingImage(true);
    try {
      const processed = await processUploadedPoster(file);
      setProcessedPoster(processed);
      if (!title.trim()) {
        const cleanBase = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
        if (cleanBase) setTitle(cleanBase.slice(0, 120));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Görsel işlenemedi.');
    } finally {
      setProcessingImage(false);
    }
  };

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    void handleFile(e.target.files?.[0]);
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    void handleFile(e.dataTransfer.files?.[0]);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!isAdmin && !user) {
      try {
        await onSignIn();
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Yönetici girişi yapılamadı.');
        return;
      }
    }

    if (!processedPoster) {
      setErrorMsg('Lütfen önce bir banner / afiş görseli yükleyin.');
      return;
    }

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setErrorMsg('Lütfen banner için kısa bir başlık yazın.');
      return;
    }

    let expiresAtMs = Date.now() + selectedPresetMs;
    if (useCustomDate) {
      const parsed = Date.parse(customDateTime);
      if (Number.isNaN(parsed) || parsed <= Date.now()) {
        setErrorMsg('Lütfen gelecekte geçerli bir bitiş tarihi ve saati seçin.');
        return;
      }
      expiresAtMs = parsed;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        title: cleanTitle.slice(0, 120),
        description: description.trim().slice(0, 2000),
        expiresAtMs,
        poster: processedPoster,
      });
      setTitle('');
      setDescription('');
      setProcessedPoster(null);
      setUseCustomDate(false);
      setCustomDateTime('');
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Banner kaydedilirken bir hata oluştu.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Yeni Yıl Bannerı Ekle"
      className="fixed inset-0 z-50 bg-[#02050d]/85 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
    >
      <div className="w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-white/15 bg-[#081022] shadow-[0_28px_80px_rgba(0,0,0,0.85)]">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 border-b border-white/10 bg-[#081022]">
          <div>
            <h2 className="font-display ny-title-3d text-xl sm:text-2xl font-bold">
              Yeni Banner Ekle
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Görsel boyutuna otomatik uyum sağlar · Süre bitiminden 24 saat sonra otomatik silinir
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/5 text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 sm:p-6 space-y-5">
          {!isAdmin && !user && (
            <div className="rounded-xl border border-teal-400/30 bg-teal-950/45 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs sm:text-sm text-teal-100 leading-relaxed">
                Banner yayınlamak için yetkili yönetici hesabınla giriş yapman gerekir.
              </p>
              <button
                type="button"
                onClick={() => void onSignIn()}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-400 text-slate-950 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shrink-0 hover:bg-teal-300 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Google ile Giriş Yap</span>
              </button>
            </div>
          )}

          {/* Drag & Drop / Tap Image Uploader */}
          <div>
            <label className="block text-sm font-semibold text-slate-200 mb-2">
              Afiş / Banner Görseli
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={onFileChange}
              className="hidden"
            />
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={onDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`relative rounded-2xl border-2 border-dashed p-4 sm:p-6 text-center cursor-pointer transition-colors ${
                dragActive
                  ? 'border-amber-300 bg-amber-400/10'
                  : 'border-white/20 bg-[#050a18] hover:border-teal-300/60'
              }`}
            >
              {processingImage ? (
                <div className="py-10 text-sm text-teal-200">
                  Görsel boyutlandırılıyor ve optimize ediliyor...
                </div>
              ) : processedPoster ? (
                <div className="flex flex-col items-center gap-3">
                  <div
                    className="relative max-h-72 overflow-hidden rounded-xl border border-white/15 bg-[#030610]"
                    style={{
                      aspectRatio: `${processedPoster.aspectWidth} / ${processedPoster.aspectHeight}`,
                    }}
                  >
                    <img
                      src={processedPoster.posterDataUrl}
                      alt="Yüklenen afiş önizlemesi"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-300">
                    <span>
                      {processedPoster.aspectWidth} × {processedPoster.aspectHeight} px
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-teal-300 font-semibold">Değiştirmek için dokun</span>
                  </div>
                </div>
              ) : (
                <div className="py-8 flex flex-col items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-teal-400/15 border border-teal-300/30 flex items-center justify-center text-teal-300">
                    <ImagePlus className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">
                      Fotoğraf seçmek için dokun veya sürükle bırak
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      Dikey, yatay veya kare görseller tam boyutuna göre otomatik şekillenir
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Title */}
          <div>
            <label htmlFor="banner-title" className="block text-sm font-semibold text-slate-200 mb-1.5">
              Banner Başlığı
            </label>
            <input
              id="banner-title"
              type="text"
              maxLength={120}
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Örn: FUNUP Yılbaşı Özel Çekilişi"
              className="w-full min-h-[44px] rounded-xl border border-white/15 bg-[#050a18] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-teal-300 focus:outline-none"
            />
          </div>

          {/* Optional Description */}
          <div>
            <label htmlFor="banner-desc" className="block text-sm font-semibold text-slate-200 mb-1.5">
              Açıklama (İsteğe Bağlı)
            </label>
            <textarea
              id="banner-desc"
              rows={3}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Banner açıldığında afişin yanında görünmesini istediğin detayları yazabilirsin..."
              className="w-full rounded-xl border border-white/15 bg-[#050a18] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-teal-300 focus:outline-none resize-y"
            />
          </div>

          {/* Duration Selector */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="flex items-center gap-1.5 text-sm font-semibold text-slate-200">
                <Clock className="w-4 h-4 text-amber-300" />
                <span>Yayında Kalma Süresi</span>
              </label>
              <button
                type="button"
                onClick={() => setUseCustomDate((v) => !v)}
                className="text-xs font-semibold text-teal-300 hover:text-teal-200 min-h-[36px] px-2 cursor-pointer"
              >
                {useCustomDate ? 'Hazır Sürelere Dön' : 'Özel Tarih / Saat Seç'}
              </button>
            </div>

            {useCustomDate ? (
              <input
                type="datetime-local"
                value={customDateTime}
                onChange={(e) => setCustomDateTime(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-white/15 bg-[#050a18] px-3.5 py-2.5 text-sm text-white focus:border-teal-300 focus:outline-none"
              />
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {DURATION_PRESETS.map((preset) => {
                  const active = selectedPresetMs === preset.ms;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setSelectedPresetMs(preset.ms)}
                      className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-amber-300 text-slate-950 border-amber-200'
                          : 'bg-[#050a18] text-slate-200 border-white/14 hover:border-white/30'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-rose-400/40 bg-rose-950/80 px-4 py-3 text-sm text-rose-200"
            >
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-white/15 text-sm font-semibold text-slate-300 hover:text-white cursor-pointer"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              disabled={submitting || processingImage}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-teal-400 to-emerald-400 text-slate-950 text-sm font-bold inline-flex items-center gap-2 hover:brightness-105 disabled:opacity-60 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>{submitting ? 'Yayınlanıyor...' : 'Bannerı Yayınla'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
