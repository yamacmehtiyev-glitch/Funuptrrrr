import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Check,
  Download,
  FileText,
  Gift,
  Image as ImageIcon,
  KeyRound,
  Lock,
  Maximize2,
  Search,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  X,
} from 'lucide-react';
import {
  BAN_DURATIONS,
  BAN_RULES,
  EXCHANGE_RATES,
  GENERAL_AGENCY_RULES,
  MEMBERSHIP_AND_EXIT_RULES,
  POLICY_PDF_FILENAME,
  POLICY_PDF_PATH,
  RESPONSIBILITY_AND_PRIVACY,
  TRANSFER_RULES,
} from '../data/funupPolicyData';
import { downloadPosterImage } from '../lib/imageUtils';
import { PolicySlideCategory, PolicySlideItem, SiteConfig } from '../types/siteConfig';
import { FestiveCardOverlay } from './FestiveDecor';

interface PoliciesViewProps {
  policyMeta: {
    pageTitle: string;
    pageSubtitle: string;
    pageDescription: string;
    lockTitle: string;
    lockDescription: string;
    slideCount: number;
  };
  policyConfigured: boolean;
  policyToken: string | null;
  adminToken: string | null;
  cachedPolicySettings?: SiteConfig['policySettings'] | null;
  onPolicySettingsLoaded?: (policySettings: SiteConfig['policySettings']) => void;
  onUnlockSuccess: (token: string, policySettings: SiteConfig['policySettings']) => void;
  onOpenAdminLogin: () => void;
}

type PolicyTab = 'illustrated' | 'general' | 'membership' | 'ban' | 'privacy';

const CATEGORY_LABELS: Record<'all' | PolicySlideCategory, string> = {
  all: 'Tümü',
  general: 'Genel',
  income: 'Gelir',
  membership: 'Üyelik',
  ban: 'Ban',
};

const ACCENT_STYLES: Record<
  'gold' | 'teal' | 'crimson' | 'emerald',
  { border: string; tabActive: string; badge: string }
> = {
  gold: {
    border: 'border-amber-300/30',
    tabActive: 'bg-amber-300 text-slate-950',
    badge: 'text-amber-300',
  },
  teal: {
    border: 'border-teal-300/30',
    tabActive: 'bg-teal-300 text-slate-950',
    badge: 'text-teal-300',
  },
  crimson: {
    border: 'border-rose-400/35',
    tabActive: 'bg-rose-400 text-slate-950',
    badge: 'text-rose-300',
  },
  emerald: {
    border: 'border-emerald-300/30',
    tabActive: 'bg-emerald-300 text-slate-950',
    badge: 'text-emerald-300',
  },
};

function PolicySlideImage({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className: string;
}) {
  const [retryCount, setRetryCount] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    setRetryCount(0);
    setLoaded(false);
    setFailed(false);
  }, [src]);

  const resolvedSrc = useMemo(() => {
    if (!src) return '';
    if (retryCount === 0 || src.startsWith('data:')) return src;
    const sep = src.includes('?') ? '&' : '?';
    return `${src}${sep}_r=${retryCount}`;
  }, [src, retryCount]);

  useEffect(() => {
    if (imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
      setLoaded(true);
      setFailed(false);
    }
  }, [imgEl, resolvedSrc]);

  return (
    <>
      {!loaded && !failed && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[#071024] animate-pulse"
        />
      )}
      {failed ? (
        <div
          onClick={(e) => {
            e.stopPropagation();
            setFailed(false);
            setLoaded(false);
            setRetryCount((c) => c + 1);
          }}
          className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#040814] p-4 text-center"
        >
          <ImageIcon className="w-6 h-6 text-amber-300/80" />
          <span className="text-xs text-slate-300">Görsel yüklenemedi</span>
          <span className="px-3 py-1.5 rounded-lg bg-amber-300 text-slate-950 text-[11px] font-bold">
            Tekrar Yükle
          </span>
        </div>
      ) : (
        <img
          ref={setImgEl}
          src={resolvedSrc}
          alt={alt}
          loading="eager"
          decoding="sync"
          onLoad={() => {
            setLoaded(true);
            setFailed(false);
          }}
          onError={() => {
            if (retryCount < 2) {
              window.setTimeout(() => {
                setRetryCount((c) => c + 1);
              }, 350 * (retryCount + 1));
            } else {
              setFailed(true);
            }
          }}
          className={`${className} ${loaded ? 'opacity-100' : 'opacity-0'} transition-opacity duration-200`}
        />
      )}
    </>
  );
}

export function PoliciesView({
  policyMeta,
  policyConfigured,
  policyToken,
  adminToken,
  cachedPolicySettings,
  onPolicySettingsLoaded,
  onUnlockSuccess,
  onOpenAdminLogin,
}: PoliciesViewProps) {
  const [passcode, setPasscode] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  const [policySettings, setPolicySettings] = useState<SiteConfig['policySettings'] | null>(
    () => cachedPolicySettings || null,
  );
  const [loadingContent, setLoadingContent] = useState(false);

  const [activeTab, setActiveTab] = useState<PolicyTab>('illustrated');
  const [slideCategory, setSlideCategory] = useState<'all' | PolicySlideCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [lightboxSlide, setLightboxSlide] = useState<PolicySlideItem | null>(null);

  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [downloadedPdf, setDownloadedPdf] = useState(false);

  // Automatic Ban Duration Estimator
  const [violationType, setViolationType] = useState<'insult' | 'profanity' | 'ad' | 'double'>('profanity');
  const [offenseCount, setOffenseCount] = useState<number>(1);

  const activeToken = adminToken || policyToken;

  useEffect(() => {
    if (cachedPolicySettings) {
      setPolicySettings((prev) => prev || cachedPolicySettings);
    }
  }, [cachedPolicySettings]);

  useEffect(() => {
    if (!activeToken) {
      setPolicySettings(null);
      return;
    }
    let cancelled = false;
    setLoadingContent(true);

    const loadWithRetry = async (attempt: number): Promise<void> => {
      try {
        const res = await fetch('/api/policy/content', {
          headers: { Authorization: `Bearer ${activeToken}` },
        });
        if (!res.ok) {
          throw new Error('Poliçe içeriği doğrulanamadı.');
        }
        const data = (await res.json()) as { policySettings: SiteConfig['policySettings'] };
        if (!cancelled && data.policySettings) {
          setPolicySettings(data.policySettings);
          onPolicySettingsLoaded?.(data.policySettings);
        }
      } catch {
        if (!cancelled && attempt < 1) {
          await new Promise((r) => window.setTimeout(r, 400));
          return loadWithRetry(attempt + 1);
        }
        // Keep cached policySettings if already loaded so slides never vanish on a transient hiccup
      } finally {
        if (!cancelled) {
          setLoadingContent(false);
        }
      }
    };

    void loadWithRetry(0);

    return () => {
      cancelled = true;
    };
  }, [activeToken, onPolicySettingsLoaded]);

  const handleUnlockSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!passcode.trim()) return;
    setUnlockError(null);
    setUnlocking(true);
    try {
      const res = await fetch('/api/policy/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcode.trim() }),
      });
      const data = (await res.json()) as {
        error?: string;
        policyToken?: string;
        policySettings?: SiteConfig['policySettings'];
      };
      if (!res.ok || !data.policyToken || !data.policySettings) {
        throw new Error(data.error || 'Poliçe şifresi doğrulanamadı.');
      }
      setPasscode('');
      setPolicySettings(data.policySettings);
      onUnlockSuccess(data.policyToken, data.policySettings);
    } catch (err) {
      setUnlockError(err instanceof Error ? err.message : 'Şifre hatalı.');
    } finally {
      setUnlocking(false);
    }
  };

  const banEstimate = useMemo(() => {
    if (violationType === 'ad') {
      return 'Kalıcı Ban — Uygulama içi veya dışı izinsiz reklam tespitinde kalıcı hesap kapatma uygulanır.';
    }
    if (violationType === 'double') {
      return 'İkinci Hesap Kalıcı Ban — Tespit edildiğinde sonradan açılan 2. hesap banlanır; ilk hesapla devam edilebilir.';
    }
    if (violationType === 'insult') {
      if (offenseCount <= 1) return 'Uyarı (1. Hakaret İhlali)';
      if (offenseCount === 2) return '3 Saat Ban (Tekrar Eden Hakaret)';
      return '6 Saat Ban (İkinci Tekrar Hakaret)';
    }
    if (offenseCount === 1) return '3 Saat Ban (1. Küfür İhlali)';
    if (offenseCount === 2) return '6 Saat Ban (2. Küfür İhlali)';
    if (offenseCount === 3) return '12 Saat Ban (3. Küfür İhlali)';
    const hours = 12 * Math.pow(2, offenseCount - 3);
    return `${hours} Saat Ban (${offenseCount}. İhlal — 4. ihlalden itibaren 2x katlanır)`;
  }, [violationType, offenseCount]);

  const handleDownloadPdf = async () => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      await downloadPosterImage(POLICY_PDF_PATH, POLICY_PDF_FILENAME);
      setDownloadedPdf(true);
      window.setTimeout(() => setDownloadedPdf(false), 3000);
    } finally {
      setDownloadingPdf(false);
    }
  };

  const q = searchQuery.trim().toLowerCase();

  const filteredSlides = useMemo(() => {
    const list = policySettings?.slides || [];
    return list.filter((s) => {
      if (slideCategory !== 'all' && s.category !== slideCategory) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q) ||
        s.highlights.some((h) => h.toLowerCase().includes(q)) ||
        `sayfa ${s.pageNumber}`.includes(q)
      );
    });
  }, [policySettings, slideCategory, q]);

  // LOCKED VIEW
  if (!activeToken || (!policySettings && loadingContent)) {
    return (
      <section className="relative z-10 max-w-md mx-auto px-4 sm:px-6 pt-12 sm:pt-16 pb-28">
        <div className="ny-festive-card animate-card-enter rounded-3xl border border-amber-300/35 bg-[#071024]/94 p-6 pt-8 sm:p-7 sm:pt-9 shadow-2xl space-y-5 text-center">
          <FestiveCardOverlay variant="gold" />
          <div className="relative z-10 w-14 h-14 mx-auto rounded-2xl bg-amber-400/15 border border-amber-300/35 flex items-center justify-center text-amber-300">
            <Lock className="w-7 h-7" />
          </div>

          <div className="space-y-1.5">
            <h1 className="font-display ny-title-3d text-2xl font-extrabold">
              {policyMeta.lockTitle}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300">
              {policyMeta.lockDescription}
            </p>
          </div>

          {!policyConfigured ? (
            <div className="rounded-2xl border border-amber-300/30 bg-amber-950/35 p-4 text-xs text-amber-100 space-y-3">
              <p>Poliçe şifresi henüz tanımlanmadı.</p>
              <button
                type="button"
                onClick={onOpenAdminLogin}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-amber-300 text-slate-950 font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Yönetim Kurulumunu Aç</span>
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => void handleUnlockSubmit(e)} className="space-y-4 text-left">
              {unlockError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-400/40 bg-rose-950/80 px-4 py-3 text-sm text-rose-200"
                >
                  {unlockError}
                </div>
              )}

              <div>
                <label htmlFor="policy-pass" className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Poliçe Erişim Şifresi
                </label>
                <input
                  id="policy-pass"
                  type="password"
                  required
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Erişim şifresini girin..."
                  className="w-full min-h-[48px] rounded-xl border border-white/15 bg-[#040814] px-4 text-sm text-white placeholder:text-slate-500 focus:border-amber-300 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={unlocking || loadingContent}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-300 text-slate-950 text-sm font-bold inline-flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(251,191,36,0.28)] hover:brightness-105 disabled:opacity-60 cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                <span>
                  {loadingContent
                    ? 'İçerik Yükleniyor...'
                    : unlocking
                      ? 'Doğrulanıyor...'
                      : 'Şifreyi Onayla ve Poliçeleri Aç'}
                </span>
              </button>
            </form>
          )}
        </div>
      </section>
    );
  }

  const activeSettings = policySettings;
  const allSlides = activeSettings?.slides || [];
  const customRules = activeSettings?.customRules || [];
  const accent = ACCENT_STYLES[activeSettings?.accentColor || 'gold'];
  const showCalculator = activeSettings?.showCalculator !== false;

  return (
    <section className="relative z-10 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-5 sm:pt-8 pb-24 md:pb-16 space-y-6">
      {/* Compact Header + Official PDF Download */}
      <div className="animate-card-enter flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/12 pb-5">
        <div>
          <div className={`inline-flex items-center gap-1.5 text-xs font-semibold mb-1 ${accent.badge}`}>
            <Unlock className="w-3.5 h-3.5" />
            <span>{activeSettings?.pageSubtitle || policyMeta.pageSubtitle}</span>
          </div>
          <h1 className="font-display ny-title-3d text-2xl sm:text-4xl font-extrabold">
            {activeSettings?.pageTitle || policyMeta.pageTitle}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => void handleDownloadPdf()}
          disabled={downloadingPdf}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-300 text-slate-950 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 hover:brightness-105 cursor-pointer shrink-0"
        >
          {downloadedPdf ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4" />}
          <span>{downloadingPdf ? 'İndiriliyor...' : downloadedPdf ? 'İndirildi' : 'PDF İndir'}</span>
        </button>
      </div>

      {/* Admin Custom Policy Note */}
      {activeSettings?.customAdminNote?.trim() && (
        <div className={`rounded-2xl border ${accent.border} bg-[#071024]/92 px-4 py-3 text-xs sm:text-sm text-teal-100`}>
          <span className={`font-bold mr-2 ${accent.badge}`}>Not:</span>
          {activeSettings.customAdminNote}
        </div>
      )}

      {/* Custom Admin Rules (if added from Admin Panel) */}
      {customRules.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {customRules.map((rule) => (
            <div
              key={rule.id}
              className={`ny-festive-card rounded-2xl border ${accent.border} bg-[#071024]/92 p-4 pt-6 space-y-1`}
            >
              <FestiveCardOverlay variant={activeSettings?.accentColor || 'gold'} compact />
              <div className={`relative z-10 text-[11px] font-bold uppercase ${accent.badge}`}>
                {CATEGORY_LABELS[rule.category]}
              </div>
              <h3 className="relative z-10 text-sm sm:text-base font-bold text-white">{rule.title}</h3>
              <p className="relative z-10 text-xs sm:text-sm text-slate-300">{rule.detail}</p>
            </div>
          ))}
        </div>
      )}

      {/* Search + Category Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#071024]/92 border border-white/12">
          {[
            { id: 'illustrated' as const, label: `Resimli (${allSlides.length})` },
            { id: 'general' as const, label: 'Genel' },
            { id: 'membership' as const, label: 'Üyelik' },
            { id: 'ban' as const, label: 'Ban' },
            { id: 'privacy' as const, label: 'Gizlilik' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === tab.id ? accent.tabActive : 'text-slate-300 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Ara..."
            className="w-full min-h-[42px] rounded-xl border border-white/15 bg-[#071024]/85 pl-10 pr-3.5 text-sm text-white placeholder:text-slate-500 focus:border-teal-300 focus:outline-none"
          />
        </div>
      </div>

      {/* TAB 0: ILLUSTRATED 27-PAGE PDF SLIDES WITH EXPLANATIONS */}
      {activeTab === 'illustrated' && (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2">
            {(['all', 'general', 'income', 'membership', 'ban'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSlideCategory(cat)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                  slideCategory === cat
                    ? 'border-teal-300 bg-teal-400/20 text-teal-200'
                    : 'border-white/12 bg-[#081022]/85 text-slate-300 hover:text-white'
                }`}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {filteredSlides.map((slide) => (
              <article
                key={`${slide.pageNumber}-${slide.imageUrl}`}
                className="ny-festive-card rounded-2xl border border-white/14 bg-[#081022]/92 overflow-hidden shadow-[0_14px_36px_rgba(0,0,0,0.48)] flex flex-col"
              >
                <FestiveCardOverlay variant={activeSettings?.accentColor || 'gold'} compact />
                {/* Illustrated PDF Slide Preview */}
                <button
                  type="button"
                  onClick={() => setLightboxSlide(slide)}
                  className="group relative w-full aspect-[16/9] bg-[#040814] overflow-hidden cursor-zoom-in"
                >
                  <PolicySlideImage
                    src={slide.imageUrl}
                    alt={`Sayfa ${slide.pageNumber} - ${slide.title}`}
                    className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#040814]/88 border border-amber-300/35 font-mono-num text-xs font-bold text-amber-300">
                    Sayfa {String(slide.pageNumber).padStart(2, '0')} / {allSlides.length}
                  </span>
                  <span className="absolute bottom-3 right-3 w-9 h-9 rounded-xl bg-[#040814]/88 border border-white/20 flex items-center justify-center text-white opacity-90 group-hover:border-teal-300">
                    <Maximize2 className="w-4 h-4" />
                  </span>
                </button>

                {/* Explanatory Details */}
                <div className="p-5 sm:p-6 space-y-3 flex-1 flex flex-col justify-between">
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-teal-300">
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>{CATEGORY_LABELS[slide.category]}</span>
                    </div>
                    <h2 className="text-lg font-bold text-white leading-snug">{slide.title}</h2>
                    <p className="text-sm text-slate-300 leading-relaxed">{slide.summary}</p>
                  </div>

                  {slide.highlights.length > 0 && (
                    <ul className="pt-3 border-t border-white/10 space-y-1.5 text-xs sm:text-sm text-amber-100/90">
                      {slide.highlights.map((h) => (
                        <li key={h} className="leading-relaxed">
                          • {h}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </article>
            ))}
          </div>

          {filteredSlides.length === 0 && (
            <div className="rounded-2xl border border-white/12 bg-[#081022]/85 p-8 text-center text-sm text-slate-300">
              Aramanıza uygun resimli poliçe sayfası bulunamadı.
            </div>
          )}
        </div>
      )}

      {/* TAB 1: General Rules + Welcome Gift */}
      {activeTab === 'general' && (
        <div className="animate-card-enter space-y-6">
          <div className="ny-festive-card rounded-2xl border border-teal-300/30 bg-[#071826]/92 p-5 pt-7 sm:p-6 sm:pt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <FestiveCardOverlay variant="teal" compact />
            <div className="relative z-10 flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-xl bg-teal-400/15 border border-teal-300/30 flex items-center justify-center text-teal-300 shrink-0">
                <Gift className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white">Yeni Ajans Hoşgeldin Hediyesi</h2>
                <p className="text-sm text-slate-300 mt-1">
                  Yeni ajans kaydından{' '}
                  <span className="font-semibold text-white">{EXCHANGE_RATES.welcomeWaitDays} gün sonra</span>,
                  yayıncı sayısı{' '}
                  <span className="font-semibold text-white">{EXCHANGE_RATES.welcomeRequiredStreamers} kişiye</span>{' '}
                  ulaştığında ajans sahibi bir defaya mahsus{' '}
                  <span className="font-mono-num font-bold text-amber-300">50.000 Elmas</span>{' '}
                  hoşgeldin ödülü alır.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {GENERAL_AGENCY_RULES.filter(
              (r) => !q || r.title.toLowerCase().includes(q) || r.detail.toLowerCase().includes(q),
            ).map((rule) => (
              <div
                key={rule.id}
                className="ny-festive-card rounded-2xl border border-white/14 bg-[#081022]/92 p-5 pt-7 space-y-2"
              >
                <FestiveCardOverlay variant="gold" compact />
                <div className="relative z-10 font-mono-num text-xs font-bold text-amber-300">Kural 0{rule.id}</div>
                <h3 className="relative z-10 text-base font-bold text-white">{rule.title}</h3>
                <p className="relative z-10 text-sm text-slate-300 leading-relaxed">{rule.detail}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: Membership, Exit & 8 Transfer Rules */}
      {activeTab === 'membership' && (
        <div className="animate-card-enter space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="ny-festive-card rounded-2xl border border-white/14 bg-[#081022]/92 p-5 pt-7 space-y-3">
              <FestiveCardOverlay variant="teal" compact />
              <h2 className="relative z-10 text-base font-bold text-teal-200">Üyelik Katılım Süreci</h2>
              <ul className="relative z-10 space-y-2 text-sm text-slate-300 leading-relaxed">
                {MEMBERSHIP_AND_EXIT_RULES.join.map((item) => (
                  <li key={item}>• {item}</li>
                ))}
              </ul>
            </div>

            <div className="ny-festive-card rounded-2xl border border-teal-300/25 bg-[#081022]/92 p-5 pt-7 space-y-3">
              <FestiveCardOverlay variant="emerald" compact />
              <h2 className="relative z-10 text-base font-bold text-emerald-300">Koşulsuz / Ücretsiz Ayrılma</h2>
              <ul className="relative z-10 space-y-2 text-sm text-slate-300 leading-relaxed">
                {MEMBERSHIP_AND_EXIT_RULES.freeExit.map((item) => (
                  <li key={item}>• {item}</li>
                ))}
              </ul>
            </div>

            <div className="ny-festive-card rounded-2xl border border-amber-300/25 bg-[#081022]/92 p-5 pt-7 space-y-3">
              <FestiveCardOverlay variant="gold" compact />
              <h2 className="relative z-10 text-base font-bold text-amber-300">Ücretli Ayrılma &amp; Dönüşüm</h2>
              <ul className="relative z-10 space-y-2 text-sm text-slate-300 leading-relaxed">
                {MEMBERSHIP_AND_EXIT_RULES.paidExit.map((item) => (
                  <li key={item}>• {item}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="ny-festive-card rounded-2xl border border-white/14 bg-[#081022]/92 p-5 pt-7 sm:p-6 sm:pt-8 space-y-4">
            <FestiveCardOverlay variant="gold" compact />
            <div className="relative z-10 flex items-center gap-2.5">
              <ArrowLeftRight className="w-5 h-5 text-amber-300" />
              <h2 className="text-lg font-bold text-white">8 Maddelik Transfer Kuralları</h2>
            </div>
            <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {TRANSFER_RULES.filter(
                (r) => !q || r.title.toLowerCase().includes(q) || r.detail.toLowerCase().includes(q),
              ).map((rule) => (
                <div
                  key={rule.id}
                  className="rounded-xl border border-white/10 bg-[#050a18] p-4 space-y-1"
                >
                  <div className="text-xs font-mono-num font-bold text-teal-300">
                    Madde {rule.id} · {rule.title}
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed">{rule.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Ban Rules & Estimator */}
      {activeTab === 'ban' && (
        <div className="animate-card-enter space-y-6">
          {showCalculator && (
            <div className="ny-festive-card rounded-2xl border border-rose-400/30 bg-[#120914]/92 p-5 pt-7 sm:p-6 sm:pt-8 space-y-4">
              <FestiveCardOverlay variant="crimson" compact />
              <div className="relative z-10 flex items-center gap-3">
                <ShieldAlert className="w-6 h-6 text-rose-400 shrink-0" />
                <div>
                  <h2 className="text-lg font-bold text-white">Otomatik Ban Süresi Hesaplayıcı</h2>
                  <p className="text-xs text-slate-400">
                    İhlal türünü ve tekrar sayısını seçerek geçerli yaptırımı anında gör
                  </p>
                </div>
              </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">İhlal Türü</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'profanity' as const, label: 'Direkt Küfür' },
                    { id: 'insult' as const, label: 'Hakaret' },
                    { id: 'ad' as const, label: 'Reklam' },
                    { id: 'double' as const, label: 'Çift Hesap' },
                  ].map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setViolationType(v.id)}
                      className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                        violationType === v.id
                          ? 'bg-rose-400 text-slate-950 border-rose-300'
                          : 'bg-[#080d1a] text-slate-200 border-white/14'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>

              {(violationType === 'profanity' || violationType === 'insult') && (
                <div>
                  <label htmlFor="offense-count" className="block text-xs font-semibold text-slate-300 mb-1.5">
                    İhlal Tekrar Sayısı: <span className="font-mono-num text-amber-300">{offenseCount}. İhlal</span>
                  </label>
                  <input
                    id="offense-count"
                    type="range"
                    min={1}
                    max={6}
                    value={offenseCount}
                    onChange={(e) => setOffenseCount(Number(e.target.value))}
                    className="w-full accent-rose-400 cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] font-mono-num text-slate-400 mt-1">
                    <span>1.</span>
                    <span>2.</span>
                    <span>3.</span>
                    <span>4.</span>
                    <span>5.</span>
                    <span>6.</span>
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-rose-400/30 bg-[#050a18] p-4 text-sm font-semibold text-rose-200">
              Sonuç: {banEstimate}
            </div>
          </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="ny-festive-card rounded-2xl border border-white/14 bg-[#081022]/92 p-5 pt-7 sm:p-6 sm:pt-8 space-y-3">
              <FestiveCardOverlay variant="crimson" compact />
              <h3 className="relative z-10 text-base font-bold text-white">Temel Ban &amp; Kanıt Kuralları</h3>
              <ul className="relative z-10 space-y-2.5 text-sm text-slate-300 leading-relaxed">
                {BAN_RULES.filter((b) => !q || b.toLowerCase().includes(q)).map((rule) => (
                  <li key={rule}>• {rule}</li>
                ))}
              </ul>
            </div>

            <div className="ny-festive-card rounded-2xl border border-white/14 bg-[#081022]/92 p-5 pt-7 sm:p-6 sm:pt-8 space-y-4">
              <FestiveCardOverlay variant="gold" compact />
              <h3 className="relative z-10 text-base font-bold text-white">Kademeli Ban Süreleri</h3>
              <div className="relative z-10 space-y-2">
                <div className="text-xs font-semibold text-amber-200">Hakaret</div>
                <p className="text-sm text-slate-300">{BAN_DURATIONS.insult.join(' → ')}</p>
              </div>
              <div className="relative z-10 space-y-2">
                <div className="text-xs font-semibold text-rose-300">Direkt Küfür (Mikrofon, Chat, Özel Mesaj)</div>
                <p className="text-sm text-slate-300">{BAN_DURATIONS.profanity.join(' · ')}</p>
              </div>
              <div className="relative z-10 space-y-2">
                <div className="text-xs font-semibold text-rose-400">Kalıcı Ban Sebepleri</div>
                <ul className="space-y-1 text-sm text-slate-300">
                  {BAN_DURATIONS.permanent.map((p) => (
                    <li key={p}>• {p}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Responsibilities & Privacy */}
      {activeTab === 'privacy' && (
        <div className="animate-card-enter grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="ny-festive-card rounded-2xl border border-white/14 bg-[#081022]/92 p-5 pt-7 sm:p-6 sm:pt-8 space-y-3">
            <FestiveCardOverlay variant="gold" compact />
            <div className="relative z-10 flex items-center gap-2.5">
              <FileText className="w-5 h-5 text-amber-300" />
              <h2 className="text-lg font-bold text-white">Ajans Lideri Sorumlulukları</h2>
            </div>
            <ul className="relative z-10 space-y-2.5 text-sm text-slate-300 leading-relaxed">
              {RESPONSIBILITY_AND_PRIVACY.leaderDuties.map((d) => (
                <li key={d}>• {d}</li>
              ))}
            </ul>
          </div>

          <div className="ny-festive-card rounded-2xl border border-white/14 bg-[#081022]/92 p-5 pt-7 sm:p-6 sm:pt-8 space-y-3">
            <FestiveCardOverlay variant="teal" compact />
            <div className="relative z-10 flex items-center gap-2.5">
              <Lock className="w-5 h-5 text-teal-300" />
              <h2 className="text-lg font-bold text-white">Gizlilik, Bilgi Güvenliği &amp; Yürürlük</h2>
            </div>
            <ul className="relative z-10 space-y-2.5 text-sm text-slate-300 leading-relaxed">
              {RESPONSIBILITY_AND_PRIVACY.privacy.map((p) => (
                <li key={p}>• {p}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Fullscreen Lightbox for Illustrated Policy Slides */}
      {lightboxSlide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxSlide.title}
          onClick={() => setLightboxSlide(null)}
          className="fixed inset-0 z-50 bg-[#02050d]/95 flex flex-col items-center justify-center p-4 gap-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl flex items-center justify-between gap-3"
          >
            <div className="text-sm sm:text-base font-bold text-white truncate">
              Sayfa {lightboxSlide.pageNumber}: {lightboxSlide.title}
            </div>
            <button
              type="button"
              onClick={() => setLightboxSlide(null)}
              aria-label="Kapat"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-[#0c162d] border border-white/20 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-5xl flex items-center justify-center"
          >
            <img
              src={lightboxSlide.imageUrl}
              alt={lightboxSlide.title}
              className="max-h-[70vh] w-auto object-contain rounded-xl border border-white/15 shadow-2xl"
            />
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl rounded-2xl border border-white/14 bg-[#081022]/95 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              {lightboxSlide.summary}
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={lightboxSlide.pageNumber <= 1}
                onClick={() => {
                  const prev = allSlides.find((s) => s.pageNumber === lightboxSlide.pageNumber - 1);
                  if (prev) setLightboxSlide(prev);
                }}
                className="min-h-[42px] px-3 rounded-xl border border-white/15 bg-[#040814] text-xs font-semibold text-white disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Önceki</span>
              </button>
              <button
                type="button"
                disabled={lightboxSlide.pageNumber >= allSlides.length}
                onClick={() => {
                  const next = allSlides.find((s) => s.pageNumber === lightboxSlide.pageNumber + 1);
                  if (next) setLightboxSlide(next);
                }}
                className="min-h-[42px] px-3 rounded-xl border border-white/15 bg-[#040814] text-xs font-semibold text-white disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Sonraki</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
