import { ChangeEvent, useEffect, useState } from 'react';
import {
  Bot,
  Check,
  Coins,
  Crown,
  Eye,
  EyeOff,
  FileText,
  Home,
  ImagePlus,
  KeyRound,
  LayoutGrid,
  Megaphone,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  cropTop5AvatarsFromDataUrl,
  prepareAnalysisImageDataUrl,
  processSquareAvatarFile,
  processUploadedPoster,
} from '../lib/imageUtils';
import { uploadAdminMedia } from '../lib/mediaUpload';
import {
  mergeParsedTop5Entries,
  type NormalizedAvatarBox,
  type ParsedTop5Entry,
} from '../lib/top5Import';
import { BannerItem } from '../types/banner';
import {
  AnnouncementItem,
  CoinDealerItem,
  CustomPolicyRule,
  CustomSiteBlock,
  PolicySlideCategory,
  PolicySlideItem,
  SiteConfig,
  Top5CatalogKey,
  VisibleSectionsConfig,
} from '../types/siteConfig';

interface AdminPanelViewProps {
  adminToken: string;
  banners: BannerItem[];
  onSiteConfigUpdated: (nextConfig: SiteConfig) => void;
  onOpenAddBanner: () => void;
  onDeleteBanner: (banner: BannerItem) => void;
}

type AdminTab = 'top5' | 'sections' | 'home' | 'announcements' | 'dealers' | 'policies' | 'bots';

const TOP5_TABS: { key: Top5CatalogKey; label: string }[] = [
  { key: 'ajans', label: 'AJANS' },
  { key: 'aile', label: 'AİLE' },
  { key: 'destekci', label: 'DESTEKÇİ' },
  { key: 'yayinci', label: 'YAYINCI' },
];

const SECTION_TOGGLES: { key: keyof VisibleSectionsConfig; label: string }[] = [
  { key: 'top5', label: 'Ana Sayfa TOP 5 Listesi' },
  { key: 'countdown', label: 'Yeni Yıl Geri Sayımı' },
  { key: 'ticker', label: 'Üst Duyuru Şeridi' },
  { key: 'duyurular', label: 'Duyurular Sayfası' },
  { key: 'coinsBank', label: 'Coins Bank Sayfası' },
  { key: 'policeler', label: 'Poliçeler Sayfası' },
  { key: 'yapayZeka', label: 'Destek (Yapay Zeka) Butonu & Sayfası' },
];

export function AdminPanelView({
  adminToken,
  banners,
  onSiteConfigUpdated,
  onOpenAddBanner,
  onDeleteBanner,
}: AdminPanelViewProps) {
  const [draft, setDraft] = useState<SiteConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('top5');
  const [activeTop5Cat, setActiveTop5Cat] = useState<Top5CatalogKey>('ajans');

  const [newPolicyPass, setNewPolicyPass] = useState('');
  const [newAdminPass, setNewAdminPass] = useState('');
  const [savingCreds, setSavingCreds] = useState(false);
  const [parsingTop5Image, setParsingTop5Image] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch('/api/admin/site-config', {
      headers: { Authorization: `Bearer ${adminToken}` },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('Yönetim verileri yüklenemedi.');
        return (await res.json()) as SiteConfig;
      })
      .then((data) => {
        if (!cancelled) setDraft(data);
      })
      .catch((err) => {
        if (!cancelled) setErrorMsg(err instanceof Error ? err.message : 'Veri okuma hatası.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [adminToken]);

  const handleSaveAll = async () => {
    if (!draft || saving) return;
    setSaving(true);
    setErrorMsg(null);
    setSaveNotice(null);
    try {
      const res = await fetch('/api/admin/site-config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(draft),
      });
      const data = (await res.json()) as { siteConfig?: SiteConfig; error?: string };
      if (!res.ok || !data.siteConfig) {
        throw new Error(data.error || 'Güncelleme kaydedilemedi.');
      }
      setDraft(data.siteConfig);
      onSiteConfigUpdated(data.siteConfig);
      setSaveNotice('Tüm güncellemeler kaydedildi ve canlıya alındı.');
      window.setTimeout(() => setSaveNotice(null), 3000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Kaydetme hatası.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateCredentials = async () => {
    if (!newPolicyPass.trim() && !newAdminPass.trim()) return;
    setSavingCreds(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/credentials', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          newPolicyPasscode: newPolicyPass.trim() || undefined,
          newAdminPassword: newAdminPass.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) throw new Error(data.error || 'Şifreler güncellenemedi.');
      setNewPolicyPass('');
      setNewAdminPass('');
      setSaveNotice('Şifreler güncellendi.');
      window.setTimeout(() => setSaveNotice(null), 3000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Şifre güncellenemedi.');
    } finally {
      setSavingCreds(false);
    }
  };

  if (loading || !draft) {
    return (
      <section className="relative z-10 max-w-6xl mx-auto px-4 pt-10 pb-24">
        <div className="rounded-2xl border border-white/14 bg-[#081022]/85 p-10 text-center text-sm text-slate-300">
          {errorMsg || 'Yönetim Paneli hazırlanıyor...'}
        </div>
      </section>
    );
  }

  const handleTop5AvatarUpload = async (
    catKey: Top5CatalogKey,
    idx: number,
    e: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await processSquareAvatarFile(file);
      const uploaded = await uploadAdminMedia(dataUrl, `top5-${catKey}-${idx + 1}.jpg`, adminToken);
      const list = [...(draft.home.top5Catalogs[catKey] || [])];
      list[idx] = { ...list[idx], avatarUrl: uploaded.url };
      setDraft({
        ...draft,
        home: {
          ...draft.home,
          top5Catalogs: { ...draft.home.top5Catalogs, [catKey]: list },
        },
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Resim yüklenemedi.');
    }
  };

  const handleTop5ScreenshotImport = async (
    catKey: Top5CatalogKey,
    e: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || parsingTop5Image) return;

    const categoryLabel =
      TOP5_TABS.find((t) => t.key === catKey)?.label || catKey.toUpperCase();

    setParsingTop5Image(true);
    setErrorMsg(null);
    setSaveNotice(null);
    try {
      const analysisDataUrl = await prepareAnalysisImageDataUrl(file);
      const parseRes = await fetch('/api/admin/top5/parse-image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          imageDataUrl: analysisDataUrl,
          categoryLabel,
        }),
      });
      const parseData = (await parseRes.json()) as {
        entries?: ParsedTop5Entry[];
        error?: string;
      };
      if (!parseRes.ok || !Array.isArray(parseData.entries) || parseData.entries.length === 0) {
        throw new Error(parseData.error || 'Tablo fotoğrafından kayıt okunamadı.');
      }

      const boxesByRank: Record<number, NormalizedAvatarBox | null | undefined> = {};
      for (const entry of parseData.entries) {
        if (entry.avatarBox) {
          boxesByRank[entry.rank] = entry.avatarBox;
        }
      }

      const croppedDataUrls = await cropTop5AvatarsFromDataUrl(analysisDataUrl, boxesByRank);
      const uploadedAvatarUrls: Record<number, string> = {};
      await Promise.all(
        Object.entries(croppedDataUrls).map(async ([rankStr, dataUrl]) => {
          const rank = Number(rankStr);
          const uploaded = await uploadAdminMedia(
            dataUrl,
            `top5-${catKey}-${rank}-auto.jpg`,
            adminToken,
          );
          uploadedAvatarUrls[rank] = uploaded.url;
        }),
      );

      setDraft((prev) => {
        if (!prev) return prev;
        const merged = mergeParsedTop5Entries(
          catKey,
          categoryLabel,
          prev.home.top5Catalogs[catKey],
          parseData.entries || [],
          uploadedAvatarUrls,
        );
        return {
          ...prev,
          home: {
            ...prev.home,
            top5Catalogs: {
              ...prev.home.top5Catalogs,
              [catKey]: merged,
            },
          },
        };
      });

      const avatarCount = Object.keys(uploadedAvatarUrls).length;
      setSaveNotice(
        `${categoryLabel} için ${parseData.entries.length} isim ve ${avatarCount} profil fotoğrafı otomatik yerleştirildi. Canlıya almak için "Değişiklikleri Kaydet"e basabilirsin.`,
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Tablo fotoğrafı otomatik okunamadı.',
      );
    } finally {
      setParsingTop5Image(false);
    }
  };

  const handlePolicySlideImageUpload = async (
    idx: number,
    e: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const processed = await processUploadedPoster(file);
      const uploaded = await uploadAdminMedia(
        processed.posterDataUrl,
        `policy-${idx + 1}-${processed.fileName}`,
        adminToken,
      );
      const next = [...draft.policySettings.slides];
      next[idx] = { ...next[idx], imageUrl: uploaded.url };
      setDraft({
        ...draft,
        policySettings: { ...draft.policySettings, slides: next },
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Poliçe görseli yüklenemedi.');
    }
  };

  const handleDealerAvatarUpload = async (idx: number, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await processSquareAvatarFile(file);
      const uploaded = await uploadAdminMedia(dataUrl, `dealer-${idx + 1}.jpg`, adminToken);
      const next = [...draft.coinsBank.dealers];
      next[idx] = { ...next[idx], avatarUrl: uploaded.url };
      setDraft({ ...draft, coinsBank: { ...draft.coinsBank, dealers: next } });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Bayi profil resmi yüklenemedi.');
    }
  };

  const addCustomBlock = () => {
    const newBlock: CustomSiteBlock = {
      id: `blk_${Date.now()}`,
      badge: 'Yeni Özellik',
      title: 'Yeni Bölüm Başlığı',
      subtitle: 'Kısa açıklama...',
      buttonLabel: 'İncele',
      targetSection: 'duyurular',
      externalUrl: '',
      visible: true,
    };
    setDraft({
      ...draft,
      home: {
        ...draft.home,
        customBlocks: [newBlock, ...(draft.home.customBlocks || [])],
      },
    });
  };

  const addCustomPolicyRule = () => {
    const rule: CustomPolicyRule = {
      id: `prule_${Date.now()}`,
      title: 'Yeni Özel Kural',
      detail: 'Kural detayını buraya yazın...',
      category: 'general',
    };
    setDraft({
      ...draft,
      policySettings: {
        ...draft.policySettings,
        customRules: [rule, ...(draft.policySettings.customRules || [])],
      },
    });
  };

  const addPolicySlide = () => {
    const nextNum =
      draft.policySettings.slides.reduce((m, s) => Math.max(m, s.pageNumber), 0) + 1;
    const newSlide: PolicySlideItem = {
      pageNumber: nextNum,
      imageUrl: '/assets/policy-pages/page-01.jpg',
      title: `Özel Poliçe Sayfası ${nextNum}`,
      category: 'general',
      summary: 'Sayfa açıklaması...',
      highlights: [],
    };
    setDraft({
      ...draft,
      policySettings: {
        ...draft.policySettings,
        slides: [newSlide, ...draft.policySettings.slides],
      },
    });
  };

  const addAnnouncement = () => {
    const newItem: AnnouncementItem = {
      id: `ann_${Date.now()}`,
      title: 'Yeni Duyuru',
      content: 'Duyuru detayı...',
      tag: 'Güncelleme',
      pinned: false,
      dateLabel: new Date().toLocaleDateString('tr-TR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
      createdAtMs: Date.now(),
    };
    setDraft({ ...draft, announcements: [newItem, ...draft.announcements] });
  };

  const addDealer = () => {
    const newDealer: CoinDealerItem = {
      id: `dealer_${Date.now()}`,
      name: 'YENİ RESMİ BAYİ',
      funupId: '600000000',
      phone: '+90 500 000 00 00',
      whatsappDigits: '905000000000',
      azerbaijanAvailable: false,
    };
    setDraft({
      ...draft,
      coinsBank: {
        ...draft.coinsBank,
        dealers: [...draft.coinsBank.dealers, newDealer],
      },
    });
  };

  return (
    <section className="relative z-10 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-5 sm:pt-8 pb-28 md:pb-16 space-y-5">
      {/* Sticky Top Control Header */}
      <div className="rounded-2xl border border-amber-300/30 bg-[#081022]/92 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-400/15 border border-amber-300/35 flex items-center justify-center text-amber-300 shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-teal-300">Yönetim Paneli</p>
            <h1 className="font-display ny-title-3d text-xl sm:text-2xl font-extrabold">
              FUNUP Türkiye Tam Kontrol
            </h1>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleSaveAll()}
          disabled={saving}
          className="min-h-[44px] px-5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-300 text-slate-950 text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-lg hover:brightness-105 disabled:opacity-60 cursor-pointer shrink-0"
        >
          {saving ? <Save className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
          <span>{saving ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}</span>
        </button>
      </div>

      {saveNotice && (
        <div className="rounded-xl border border-emerald-400/40 bg-emerald-950/80 px-4 py-2.5 text-xs sm:text-sm text-emerald-100">
          {saveNotice}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-rose-400/40 bg-rose-950/85 px-4 py-2.5 text-xs sm:text-sm text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* Admin Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-[#081022]/92 border border-white/12">
        {[
          { id: 'top5' as const, label: 'TOP 5 Katalogları', icon: Crown },
          { id: 'sections' as const, label: 'Bölüm Kaldır / Ekle', icon: LayoutGrid },
          { id: 'home' as const, label: 'Ana Sayfa', icon: Home },
          { id: 'announcements' as const, label: 'Duyuru & Banner', icon: Megaphone },
          { id: 'dealers' as const, label: 'Coins Bank', icon: Coins },
          { id: 'policies' as const, label: 'Poliçeler & Şifre', icon: FileText },
          { id: 'bots' as const, label: 'Yapay Zeka', icon: Bot },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                active ? 'bg-amber-300 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: TOP 5 CATALOGS (Resim Ekle + İsim Yaz) */}
      {activeTab === 'top5' && (
        <div className="rounded-2xl border border-white/14 bg-[#081022]/92 p-4 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">
                TOP 5 Katalogları (Resim &amp; İsim)
              </h2>
              <p className="text-xs text-slate-400">
                Kategori seç, yuvarlak profil resmi ekle ve ismini yaz.
              </p>
            </div>
            <input
              type="text"
              value={draft.home.top5Heading || 'FUNUP TÜRKİYE TOP 5'}
              onChange={(e) =>
                setDraft({ ...draft, home: { ...draft.home, top5Heading: e.target.value } })
              }
              placeholder="TOP 5 Başlık"
              className="min-h-[40px] rounded-xl border border-white/15 bg-[#040814] px-3 text-xs sm:text-sm font-bold text-white"
            />
          </div>

          <div className="grid grid-cols-4 gap-2">
            {TOP5_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTop5Cat(t.key)}
                className={`min-h-[42px] rounded-xl border text-xs font-extrabold cursor-pointer transition-colors ${
                  activeTop5Cat === t.key
                    ? 'border-amber-300 bg-amber-300 text-slate-950'
                    : 'border-white/12 bg-[#040814] text-slate-300 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Automatic Leaderboard Screenshot Reader & 5-Slot Populator */}
          <div className="rounded-2xl border border-teal-300/35 bg-gradient-to-r from-teal-950/55 via-[#07152e]/85 to-amber-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-teal-400/15 border border-teal-300/35 flex items-center justify-center text-teal-300 shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-extrabold text-white">
                  Tablolu Fotoğraftan Otomatik Doldur ({TOP5_TABS.find((t) => t.key === activeTop5Cat)?.label})
                </h3>
                <p className="text-[11px] sm:text-xs text-slate-300 mt-0.5">
                  5 kişilik sıralama tablosu fotoğrafını yükle; isimler ve 5 profil fotoğrafı sırasıyla otomatik okunup yerleştirilsin.
                </p>
              </div>
            </div>

            <label
              className={`min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-teal-300 to-emerald-300 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-2 shrink-0 shadow-md transition-opacity ${
                parsingTop5Image ? 'opacity-65 cursor-wait' : 'hover:brightness-105 cursor-pointer'
              }`}
            >
              <ImagePlus className="w-4 h-4" />
              <span>
                {parsingTop5Image ? 'Tablo Okunuyor...' : 'Tablo Fotoğrafı Yükle'}
              </span>
              <input
                type="file"
                accept="image/*"
                disabled={parsingTop5Image}
                className="hidden"
                onChange={(e) => void handleTop5ScreenshotImport(activeTop5Cat, e)}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            {(draft.home.top5Catalogs[activeTop5Cat] || []).map((entry, idx) => (
              <div
                key={entry.id}
                className="rounded-2xl border border-white/12 bg-[#050a18] p-3.5 flex flex-col items-center gap-3"
              >
                <span className="font-mono-num text-xs font-extrabold text-amber-300">
                  #{entry.rank} Sıra
                </span>

                <div className="ny-avatar-ring w-20 h-20 rounded-full p-[3px]">
                  <div className="w-full h-full rounded-full bg-[#060d1f] overflow-hidden flex items-center justify-center">
                    {entry.avatarUrl ? (
                      <img
                        src={entry.avatarUrl}
                        alt={entry.name}
                        className="w-full h-full rounded-full object-cover"
                      />
                    ) : (
                      <span className="font-mono-num text-lg font-extrabold text-amber-200">
                        {entry.rank}
                      </span>
                    )}
                  </div>
                </div>

                <label className="w-full min-h-[38px] px-3 rounded-xl border border-teal-300/35 bg-teal-400/10 text-teal-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-teal-400/20">
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>{entry.avatarUrl ? 'Resmi Değiştir' : 'Resim Ekle'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleTop5AvatarUpload(activeTop5Cat, idx, e)}
                  />
                </label>

                <input
                  type="text"
                  value={entry.name}
                  onChange={(e) => {
                    const list = [...(draft.home.top5Catalogs[activeTop5Cat] || [])];
                    list[idx] = { ...entry, name: e.target.value };
                    setDraft({
                      ...draft,
                      home: {
                        ...draft.home,
                        top5Catalogs: { ...draft.home.top5Catalogs, [activeTop5Cat]: list },
                      },
                    });
                  }}
                  placeholder="İsim yaz..."
                  className="w-full min-h-[40px] rounded-xl border border-white/15 bg-[#040814] px-3 text-center text-xs sm:text-sm font-bold text-white"
                />

                <input
                  type="text"
                  value={entry.subtitle || ''}
                  onChange={(e) => {
                    const list = [...(draft.home.top5Catalogs[activeTop5Cat] || [])];
                    list[idx] = { ...entry, subtitle: e.target.value };
                    setDraft({
                      ...draft,
                      home: {
                        ...draft.home,
                        top5Catalogs: { ...draft.home.top5Catalogs, [activeTop5Cat]: list },
                      },
                    });
                  }}
                  placeholder="Alt bilgi / ID (opsiyonel)"
                  className="w-full min-h-[36px] rounded-xl border border-white/12 bg-[#040814] px-3 text-center text-xs text-slate-200"
                />

                <input
                  type="text"
                  value={entry.score || ''}
                  onChange={(e) => {
                    const list = [...(draft.home.top5Catalogs[activeTop5Cat] || [])];
                    list[idx] = { ...entry, score: e.target.value };
                    setDraft({
                      ...draft,
                      home: {
                        ...draft.home,
                        top5Catalogs: { ...draft.home.top5Catalogs, [activeTop5Cat]: list },
                      },
                    });
                  }}
                  placeholder="Puan / Elmas (opsiyonel)"
                  className="w-full min-h-[36px] rounded-xl border border-white/12 bg-[#040814] px-3 text-center font-mono-num text-xs text-teal-300"
                />

                {entry.avatarUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      const list = [...(draft.home.top5Catalogs[activeTop5Cat] || [])];
                      list[idx] = { ...entry, avatarUrl: '' };
                      setDraft({
                        ...draft,
                        home: {
                          ...draft.home,
                          top5Catalogs: { ...draft.home.top5Catalogs, [activeTop5Cat]: list },
                        },
                      });
                    }}
                    className="text-[11px] text-rose-300 hover:text-rose-200 cursor-pointer"
                  >
                    Resmi Kaldır
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: REMOVE/HIDE SECTIONS & ADD CUSTOM FEATURES */}
      {activeTab === 'sections' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-white/14 bg-[#081022]/92 p-4 sm:p-6 space-y-4">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">
                Bölümleri Aç / Kaldır
              </h2>
              <p className="text-xs text-slate-400">
                Sitede istemediğin herhangi bir bölümü tek dokunuşla gizleyip kaldırabilirsin.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {SECTION_TOGGLES.map((item) => {
                const enabled = draft.visibleSections[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        visibleSections: {
                          ...draft.visibleSections,
                          [item.key]: !enabled,
                        },
                      })
                    }
                    className={`min-h-[48px] px-4 rounded-xl border flex items-center justify-between gap-3 text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
                      enabled
                        ? 'border-emerald-400/45 bg-emerald-950/35 text-emerald-100'
                        : 'border-rose-400/35 bg-rose-950/25 text-rose-200'
                    }`}
                  >
                    <span className="text-left">{item.label}</span>
                    {enabled ? (
                      <Eye className="w-4 h-4 text-emerald-300 shrink-0" />
                    ) : (
                      <EyeOff className="w-4 h-4 text-rose-300 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Add New Custom Feature Blocks */}
          <div className="rounded-2xl border border-white/14 bg-[#081022]/92 p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-white">
                  Özel Blok &amp; Özellik Ekle
                </h2>
                <p className="text-xs text-slate-400">
                  Ana sayfaya yeni butonlar, kampanya kartları veya harici bağlantılar ekle.
                </p>
              </div>
              <button
                type="button"
                onClick={addCustomBlock}
                className="min-h-[40px] px-4 rounded-xl bg-teal-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Yeni Özellik Ekle</span>
              </button>
            </div>

            {(draft.home.customBlocks || []).length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/15 p-6 text-center text-xs text-slate-400">
                Henüz özel blok eklenmedi. Yukarıdan &ldquo;Yeni Özellik Ekle&rdquo; butonuna basabilirsin.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(draft.home.customBlocks || []).map((blk, idx) => (
                  <div
                    key={blk.id}
                    className="rounded-xl border border-white/12 bg-[#050a18] p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={blk.badge}
                        onChange={(e) => {
                          const next = [...draft.home.customBlocks];
                          next[idx] = { ...blk, badge: e.target.value };
                          setDraft({ ...draft, home: { ...draft.home, customBlocks: next } });
                        }}
                        placeholder="Etiket"
                        className="min-h-[36px] rounded-lg border border-white/12 bg-[#040814] px-2.5 text-xs text-teal-300"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            home: {
                              ...draft.home,
                              customBlocks: draft.home.customBlocks.filter((b) => b.id !== blk.id),
                            },
                          })
                        }
                        className="text-rose-400 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={blk.title}
                      onChange={(e) => {
                        const next = [...draft.home.customBlocks];
                        next[idx] = { ...blk, title: e.target.value };
                        setDraft({ ...draft, home: { ...draft.home, customBlocks: next } });
                      }}
                      placeholder="Başlık"
                      className="w-full min-h-[40px] rounded-lg border border-white/12 bg-[#040814] px-3 text-sm font-bold text-white"
                    />
                    <input
                      type="text"
                      value={blk.subtitle}
                      onChange={(e) => {
                        const next = [...draft.home.customBlocks];
                        next[idx] = { ...blk, subtitle: e.target.value };
                        setDraft({ ...draft, home: { ...draft.home, customBlocks: next } });
                      }}
                      placeholder="Kısa açıklama"
                      className="w-full min-h-[38px] rounded-lg border border-white/12 bg-[#040814] px-3 text-xs text-slate-300"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={blk.buttonLabel}
                        onChange={(e) => {
                          const next = [...draft.home.customBlocks];
                          next[idx] = { ...blk, buttonLabel: e.target.value };
                          setDraft({ ...draft, home: { ...draft.home, customBlocks: next } });
                        }}
                        placeholder="Buton yazısı"
                        className="min-h-[38px] rounded-lg border border-white/12 bg-[#040814] px-2.5 text-xs text-white"
                      />
                      <select
                        value={blk.targetSection}
                        onChange={(e) => {
                          const next = [...draft.home.customBlocks];
                          next[idx] = {
                            ...blk,
                            targetSection: e.target.value as CustomSiteBlock['targetSection'],
                          };
                          setDraft({ ...draft, home: { ...draft.home, customBlocks: next } });
                        }}
                        className="min-h-[38px] rounded-lg border border-white/12 bg-[#040814] px-2 text-xs text-amber-200"
                      >
                        <option value="duyurular">Duyurular</option>
                        <option value="coins-bank">Coins Bank</option>
                        <option value="policeler">Poliçeler</option>
                        <option value="yapay-zeka">Destek (AI)</option>
                      </select>
                    </div>
                    <input
                      type="url"
                      value={blk.externalUrl || ''}
                      onChange={(e) => {
                        const next = [...draft.home.customBlocks];
                        next[idx] = { ...blk, externalUrl: e.target.value };
                        setDraft({ ...draft, home: { ...draft.home, customBlocks: next } });
                      }}
                      placeholder="İsteğe bağlı dış link (https://...)"
                      className="w-full min-h-[36px] rounded-lg border border-white/12 bg-[#040814] px-2.5 text-xs text-slate-300"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: HOME TEXTS */}
      {activeTab === 'home' && (
        <div className="rounded-2xl border border-white/14 bg-[#081022]/92 p-4 sm:p-6 space-y-4">
          <h2 className="text-base sm:text-lg font-bold text-white">Ana Sayfa Yazıları</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Ana Başlık</label>
              <input
                type="text"
                value={draft.home.heroTitle}
                onChange={(e) =>
                  setDraft({ ...draft, home: { ...draft.home, heroTitle: e.target.value } })
                }
                className="w-full min-h-[42px] rounded-xl border border-white/15 bg-[#040814] px-3 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Alt Başlık</label>
              <input
                type="text"
                value={draft.home.heroSubtitle}
                onChange={(e) =>
                  setDraft({ ...draft, home: { ...draft.home, heroSubtitle: e.target.value } })
                }
                className="w-full min-h-[42px] rounded-xl border border-white/15 bg-[#040814] px-3 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Sayaç Başlığı</label>
              <input
                type="text"
                value={draft.home.countdownLabel}
                onChange={(e) =>
                  setDraft({ ...draft, home: { ...draft.home, countdownLabel: e.target.value } })
                }
                className="w-full min-h-[42px] rounded-xl border border-white/15 bg-[#040814] px-3 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Üst Duyuru Şeridi</label>
              <input
                type="text"
                value={draft.home.tickerText}
                onChange={(e) =>
                  setDraft({ ...draft, home: { ...draft.home, tickerText: e.target.value } })
                }
                className="w-full min-h-[42px] rounded-xl border border-white/15 bg-[#040814] px-3 text-sm text-white"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Alt Bilgi (Footer)</label>
            <input
              type="text"
              value={draft.home.footerText}
              onChange={(e) =>
                setDraft({ ...draft, home: { ...draft.home, footerText: e.target.value } })
              }
              className="w-full min-h-[42px] rounded-xl border border-white/15 bg-[#040814] px-3 text-sm text-white"
            />
          </div>
        </div>
      )}

      {/* TAB 4: ANNOUNCEMENTS & BANNERS */}
      {activeTab === 'announcements' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-white/14 bg-[#081022]/92 p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base sm:text-lg font-bold text-white">Metin Duyuruları</h2>
              <button
                type="button"
                onClick={addAnnouncement}
                className="min-h-[40px] px-4 rounded-xl bg-teal-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Yeni Duyuru Ekle</span>
              </button>
            </div>

            <div className="space-y-3">
              {draft.announcements.map((ann, idx) => (
                <div
                  key={ann.id}
                  className="rounded-xl border border-white/12 bg-[#050a18] p-3.5 space-y-2.5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      value={ann.title}
                      onChange={(e) => {
                        const next = [...draft.announcements];
                        next[idx] = { ...ann, title: e.target.value };
                        setDraft({ ...draft, announcements: next });
                      }}
                      className="sm:col-span-2 min-h-[38px] rounded-lg border border-white/12 bg-[#040814] px-3 text-sm font-bold text-white"
                    />
                    <input
                      type="text"
                      value={ann.tag}
                      onChange={(e) => {
                        const next = [...draft.announcements];
                        next[idx] = { ...ann, tag: e.target.value };
                        setDraft({ ...draft, announcements: next });
                      }}
                      className="min-h-[38px] rounded-lg border border-white/12 bg-[#040814] px-3 text-xs text-teal-300"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={ann.content}
                    onChange={(e) => {
                      const next = [...draft.announcements];
                      next[idx] = { ...ann, content: e.target.value };
                      setDraft({ ...draft, announcements: next });
                    }}
                    className="w-full rounded-lg border border-white/12 bg-[#040814] p-2.5 text-xs text-slate-200"
                  />
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        const next = [...draft.announcements];
                        next[idx] = { ...ann, pinned: !ann.pinned };
                        setDraft({ ...draft, announcements: next });
                      }}
                      className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                        ann.pinned
                          ? 'border-amber-300/50 bg-amber-400/20 text-amber-200'
                          : 'border-white/12 text-slate-400'
                      }`}
                    >
                      {ann.pinned ? 'Sabitlendi' : 'Sabitle'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          announcements: draft.announcements.filter((a) => a.id !== ann.id),
                        })
                      }
                      className="text-rose-400 hover:text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Kaldır</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-white/14 bg-[#081022]/92 p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base sm:text-lg font-bold text-white">
                Süreli Afiş Bannerları ({banners.length})
              </h2>
              <button
                type="button"
                onClick={onOpenAddBanner}
                className="min-h-[40px] px-4 rounded-xl bg-amber-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Banner Ekle</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {banners.map((b) => (
                <div
                  key={b.id}
                  className="rounded-xl border border-white/12 bg-[#050a18] p-3 flex items-center gap-3 justify-between"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={b.imageUrl}
                      alt={b.title}
                      className="w-12 h-12 rounded-lg object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-white truncate">{b.title}</div>
                      <div className="text-[11px] text-slate-400">
                        {Date.now() >= b.expiresAtMs ? 'Süresi Bitti' : 'Aktif'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteBanner(b)}
                    className="h-9 w-9 rounded-lg text-rose-400 hover:bg-rose-500/15 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: COINS BANK & DEALERS */}
      {activeTab === 'dealers' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-white/14 bg-[#081022]/92 p-4 sm:p-6 space-y-4">
            <h2 className="text-base sm:text-lg font-bold text-white">Coins Bank Başlık &amp; Oranlar</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <input
                type="text"
                value={draft.coinsBank.heroTitle}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    coinsBank: { ...draft.coinsBank, heroTitle: e.target.value },
                  })
                }
                placeholder="Ana Başlık"
                className="min-h-[42px] rounded-xl border border-white/15 bg-[#040814] px-3 text-sm text-white"
              />
              <input
                type="text"
                value={draft.coinsBank.securityDescription}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    coinsBank: { ...draft.coinsBank, securityDescription: e.target.value },
                  })
                }
                placeholder="Güvenlik Notu"
                className="min-h-[42px] rounded-xl border border-white/15 bg-[#040814] px-3 text-sm text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">1 USD = Elmas</label>
                <input
                  type="number"
                  value={draft.coinsBank.rates.diamondsPerUsd}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      coinsBank: {
                        ...draft.coinsBank,
                        rates: {
                          ...draft.coinsBank.rates,
                          diamondsPerUsd: Number(e.target.value) || 16000,
                        },
                      },
                    })
                  }
                  className="w-full min-h-[40px] rounded-lg border border-white/15 bg-[#040814] px-2.5 font-mono-num text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Kesinti Jeton</label>
                <input
                  type="number"
                  value={draft.coinsBank.rates.exitFeeCoinsPerUsd}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      coinsBank: {
                        ...draft.coinsBank,
                        rates: {
                          ...draft.coinsBank.rates,
                          exitFeeCoinsPerUsd: Number(e.target.value) || 10000,
                        },
                      },
                    })
                  }
                  className="w-full min-h-[40px] rounded-lg border border-white/15 bg-[#040814] px-2.5 font-mono-num text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Ayrılış Jeton</label>
                <input
                  type="number"
                  value={draft.coinsBank.rates.exitConvertCoinsPerUsd}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      coinsBank: {
                        ...draft.coinsBank,
                        rates: {
                          ...draft.coinsBank.rates,
                          exitConvertCoinsPerUsd: Number(e.target.value) || 8200,
                        },
                      },
                    })
                  }
                  className="w-full min-h-[40px] rounded-lg border border-white/15 bg-[#040814] px-2.5 font-mono-num text-xs text-white"
                />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-white/14 bg-[#081022]/92 p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base sm:text-lg font-bold text-white">
                Bayiler ({draft.coinsBank.dealers.length})
              </h2>
              <button
                type="button"
                onClick={addDealer}
                className="min-h-[40px] px-4 rounded-xl bg-amber-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Bayi Ekle</span>
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {draft.coinsBank.dealers.map((dealer, idx) => (
                <div
                  key={dealer.id}
                  className="rounded-xl border border-white/12 bg-[#050a18] p-3.5 space-y-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <label className="relative w-11 h-11 rounded-full bg-[#081022] border border-amber-300/40 overflow-hidden flex items-center justify-center shrink-0 cursor-pointer hover:border-teal-300">
                      {dealer.avatarUrl ? (
                        <img
                          src={dealer.avatarUrl}
                          alt={dealer.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ImagePlus className="w-4 h-4 text-slate-400" />
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => void handleDealerAvatarUpload(idx, e)}
                      />
                    </label>
                    <input
                      type="text"
                      value={dealer.name}
                      onChange={(e) => {
                        const next = [...draft.coinsBank.dealers];
                        next[idx] = { ...dealer, name: e.target.value };
                        setDraft({ ...draft, coinsBank: { ...draft.coinsBank, dealers: next } });
                      }}
                      className="flex-1 min-h-[38px] rounded-lg border border-white/12 bg-[#040814] px-2.5 text-sm font-bold text-white"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          coinsBank: {
                            ...draft.coinsBank,
                            dealers: draft.coinsBank.dealers.filter((d) => d.id !== dealer.id),
                          },
                        })
                      }
                      className="h-9 w-9 rounded-lg text-rose-400 hover:bg-rose-500/15 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={dealer.funupId}
                      onChange={(e) => {
                        const next = [...draft.coinsBank.dealers];
                        next[idx] = { ...dealer, funupId: e.target.value };
                        setDraft({ ...draft, coinsBank: { ...draft.coinsBank, dealers: next } });
                      }}
                      placeholder="FunUp ID"
                      className="min-h-[36px] rounded-lg border border-white/12 bg-[#040814] px-2.5 font-mono-num text-xs text-white"
                    />
                    <input
                      type="text"
                      value={dealer.phone}
                      onChange={(e) => {
                        const raw = e.target.value;
                        const digits = raw.replace(/\D/g, '').replace(/^900/, '90');
                        const next = [...draft.coinsBank.dealers];
                        next[idx] = { ...dealer, phone: raw, whatsappDigits: digits };
                        setDraft({ ...draft, coinsBank: { ...draft.coinsBank, dealers: next } });
                      }}
                      placeholder="Telefon"
                      className="min-h-[36px] rounded-lg border border-white/12 bg-[#040814] px-2.5 font-mono-num text-xs text-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const next = [...draft.coinsBank.dealers];
                      next[idx] = { ...dealer, azerbaijanAvailable: !dealer.azerbaijanAvailable };
                      setDraft({ ...draft, coinsBank: { ...draft.coinsBank, dealers: next } });
                    }}
                    className={`min-h-[34px] px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                      dealer.azerbaijanAvailable
                        ? 'border-pink-400/50 bg-pink-500/15 text-pink-300'
                        : 'border-white/12 text-slate-400'
                    }`}
                  >
                    {dealer.azerbaijanAvailable ? 'Azerbaycan Etiketi Aktif' : 'Azerbaycan Etiketi Ekle'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: POLICIES CUSTOMIZATION & PASSCODES */}
      {activeTab === 'policies' && (
        <div className="space-y-5">
          {/* Credentials */}
          <div className="rounded-2xl border border-amber-300/30 bg-[#081022]/92 p-4 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-amber-300" />
              <h2 className="text-base sm:text-lg font-bold text-white">Şifre Güncelleme</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <input
                type="password"
                value={newPolicyPass}
                onChange={(e) => setNewPolicyPass(e.target.value)}
                placeholder="Yeni Poliçe Şifresi (boşsa değişmez)"
                className="min-h-[42px] rounded-xl border border-white/15 bg-[#040814] px-3.5 text-sm text-white"
              />
              <input
                type="password"
                value={newAdminPass}
                onChange={(e) => setNewAdminPass(e.target.value)}
                placeholder="Yeni Yönetici Şifresi (boşsa değişmez)"
                className="min-h-[42px] rounded-xl border border-white/15 bg-[#040814] px-3.5 text-sm text-white"
              />
            </div>
            <button
              type="button"
              disabled={savingCreds || (!newPolicyPass.trim() && !newAdminPass.trim())}
              onClick={() => void handleUpdateCredentials()}
              className="min-h-[42px] px-5 rounded-xl bg-amber-300 text-slate-950 text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              {savingCreds ? 'Güncelleniyor...' : 'Yeni Şifreleri Kaydet'}
            </button>
          </div>

          {/* Policy Appearance & Custom Note */}
          <div className="rounded-2xl border border-white/14 bg-[#081022]/92 p-4 sm:p-6 space-y-4">
            <h2 className="text-base sm:text-lg font-bold text-white">Poliçe Özelleştirme</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              <input
                type="text"
                value={draft.policySettings.pageTitle}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    policySettings: { ...draft.policySettings, pageTitle: e.target.value },
                  })
                }
                placeholder="Başlık"
                className="min-h-[42px] rounded-xl border border-white/15 bg-[#040814] px-3 text-sm text-white"
              />
              <select
                value={draft.policySettings.accentColor || 'gold'}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    policySettings: {
                      ...draft.policySettings,
                      accentColor: e.target.value as SiteConfig['policySettings']['accentColor'],
                    },
                  })
                }
                className="min-h-[42px] rounded-xl border border-white/15 bg-[#040814] px-3 text-sm text-amber-200"
              >
                <option value="gold">Tema: Altın Yılbaşı</option>
                <option value="teal">Tema: Turkuaz Buz</option>
                <option value="crimson">Tema: Yılbaşı Kırmızı</option>
                <option value="emerald">Tema: Zümrüt Çam</option>
              </select>
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    policySettings: {
                      ...draft.policySettings,
                      showCalculator: !draft.policySettings.showCalculator,
                    },
                  })
                }
                className={`min-h-[42px] rounded-xl border px-3 text-xs font-bold cursor-pointer ${
                  draft.policySettings.showCalculator
                    ? 'border-emerald-400/40 bg-emerald-950/35 text-emerald-200'
                    : 'border-white/15 bg-[#040814] text-slate-400'
                }`}
              >
                {draft.policySettings.showCalculator
                  ? 'Ban Hesaplayıcı: Açık'
                  : 'Ban Hesaplayıcı: Gizli'}
              </button>
            </div>
            <textarea
              rows={2}
              value={draft.policySettings.customAdminNote}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  policySettings: { ...draft.policySettings, customAdminNote: e.target.value },
                })
              }
              placeholder="Poliçe üstünde görünecek yönetici notu (isteğe bağlı)..."
              className="w-full rounded-xl border border-white/15 bg-[#040814] p-3 text-xs sm:text-sm text-white"
            />
          </div>

          {/* Add Custom Policy Rules */}
          <div className="rounded-2xl border border-white/14 bg-[#081022]/92 p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base sm:text-lg font-bold text-white">
                Özel Poliçe Kuralları ({(draft.policySettings.customRules || []).length})
              </h2>
              <button
                type="button"
                onClick={addCustomPolicyRule}
                className="min-h-[40px] px-4 rounded-xl bg-teal-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Özel Kural Ekle</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {(draft.policySettings.customRules || []).map((rule, idx) => (
                <div
                  key={rule.id}
                  className="rounded-xl border border-white/12 bg-[#050a18] p-3.5 space-y-2.5"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={rule.title}
                      onChange={(e) => {
                        const next = [...(draft.policySettings.customRules || [])];
                        next[idx] = { ...rule, title: e.target.value };
                        setDraft({
                          ...draft,
                          policySettings: { ...draft.policySettings, customRules: next },
                        });
                      }}
                      className="flex-1 min-h-[38px] rounded-lg border border-white/12 bg-[#040814] px-2.5 text-sm font-bold text-white"
                    />
                    <select
                      value={rule.category}
                      onChange={(e) => {
                        const next = [...(draft.policySettings.customRules || [])];
                        next[idx] = {
                          ...rule,
                          category: e.target.value as PolicySlideCategory,
                        };
                        setDraft({
                          ...draft,
                          policySettings: { ...draft.policySettings, customRules: next },
                        });
                      }}
                      className="min-h-[38px] rounded-lg border border-white/12 bg-[#040814] px-2 text-xs text-teal-200"
                    >
                      <option value="general">Genel</option>
                      <option value="income">Gelir</option>
                      <option value="membership">Üyelik</option>
                      <option value="ban">Ban</option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          policySettings: {
                            ...draft.policySettings,
                            customRules: (draft.policySettings.customRules || []).filter(
                              (r) => r.id !== rule.id,
                            ),
                          },
                        })
                      }
                      className="text-rose-400 hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={rule.detail}
                    onChange={(e) => {
                      const next = [...(draft.policySettings.customRules || [])];
                      next[idx] = { ...rule, detail: e.target.value };
                      setDraft({
                        ...draft,
                        policySettings: { ...draft.policySettings, customRules: next },
                      });
                    }}
                    className="w-full rounded-lg border border-white/12 bg-[#040814] p-2.5 text-xs text-slate-300"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Illustrated Slides Editor (Add / Upload Photo / Remove) */}
          <div className="rounded-2xl border border-white/14 bg-[#081022]/92 p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base sm:text-lg font-bold text-white">
                Resimli Poliçe Sayfaları ({draft.policySettings.slides.length})
              </h2>
              <button
                type="button"
                onClick={addPolicySlide}
                className="min-h-[40px] px-4 rounded-xl bg-amber-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Yeni Sayfa Ekle</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 max-h-[520px] overflow-y-auto pr-1">
              {draft.policySettings.slides.map((slide, idx) => (
                <div
                  key={`${slide.pageNumber}_${idx}`}
                  className="rounded-xl border border-white/10 bg-[#050a18] p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono-num font-bold text-amber-300">
                      Sayfa {slide.pageNumber}
                    </span>
                    <div className="flex items-center gap-2">
                      <label className="px-2.5 py-1 rounded-lg border border-teal-300/35 bg-teal-400/10 text-[11px] font-semibold text-teal-200 cursor-pointer">
                        Görsel Değiştir
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => void handlePolicySlideImageUpload(idx, e)}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            policySettings: {
                              ...draft.policySettings,
                              slides: draft.policySettings.slides.filter((_, i) => i !== idx),
                            },
                          })
                        }
                        className="text-rose-400 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={slide.title}
                    onChange={(e) => {
                      const next = [...draft.policySettings.slides];
                      next[idx] = { ...slide, title: e.target.value };
                      setDraft({
                        ...draft,
                        policySettings: { ...draft.policySettings, slides: next },
                      });
                    }}
                    className="w-full min-h-[38px] rounded-lg border border-white/12 bg-[#040814] px-2.5 text-xs font-bold text-white"
                  />
                  <textarea
                    rows={2}
                    value={slide.summary}
                    onChange={(e) => {
                      const next = [...draft.policySettings.slides];
                      next[idx] = { ...slide, summary: e.target.value };
                      setDraft({
                        ...draft,
                        policySettings: { ...draft.policySettings, slides: next },
                      });
                    }}
                    className="w-full rounded-lg border border-white/12 bg-[#040814] p-2 text-xs text-slate-300"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: AI EXTRA KNOWLEDGE */}
      {activeTab === 'bots' && (
        <div className="rounded-2xl border border-white/14 bg-[#081022]/92 p-4 sm:p-6 space-y-4">
          <h2 className="text-base sm:text-lg font-bold text-white">Yapay Zeka Bilgi Bankası</h2>
          <p className="text-xs text-slate-400">
            Eklediğin her bilgi tüm asistanların (LEO, HAZAL, ALİCAN, MERVE, BERNA, AYAZ, YAPRAK,
            SEÇİL, FLORA) yanıtlarına hemen yansır.
          </p>
          <textarea
            rows={4}
            value={draft.aiBots.extraKnowledge}
            onChange={(e) =>
              setDraft({
                ...draft,
                aiBots: { ...draft.aiBots, extraKnowledge: e.target.value },
              })
            }
            placeholder="Ek özel bilgi, kampanya veya duyuru notu..."
            className="w-full rounded-xl border border-teal-300/25 bg-[#040814] p-3.5 text-sm text-white"
          />
        </div>
      )}
    </section>
  );
}
