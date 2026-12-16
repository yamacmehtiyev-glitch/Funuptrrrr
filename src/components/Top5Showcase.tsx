import { useMemo, useState } from 'react';
import {
  Award,
  Crown,
  HeartHandshake,
  LayoutGrid,
  ListOrdered,
  Medal,
  Mic,
  Search,
  Shield,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { buildPodiumEntries, normalizeTop5Entries } from '../lib/top5Utils';
import { Top5CatalogKey, Top5Entry } from '../types/siteConfig';
import { FestiveCardOverlay } from './FestiveDecor';

interface Top5ShowcaseProps {
  heading: string;
  catalogs: Record<Top5CatalogKey, Top5Entry[]>;
}

const CATALOG_META: {
  key: Top5CatalogKey;
  title: string;
  tagline: string;
  accentText: string;
  accentBg: string;
  barClass: string;
  borderClass: string;
  festiveVariant: 'gold' | 'teal' | 'crimson' | 'emerald';
  icon: typeof Crown;
}[] = [
  {
    key: 'ajans',
    title: 'AJANS',
    tagline: 'Yılbaşı Liderleri',
    accentText: 'text-amber-300',
    accentBg: 'bg-amber-400/12 border-amber-300/30',
    barClass: 'from-amber-300 to-yellow-200',
    borderClass: 'border-amber-300/35',
    festiveVariant: 'gold',
    icon: Shield,
  },
  {
    key: 'aile',
    title: 'AİLE',
    tagline: 'En Güçlü Aileler',
    accentText: 'text-teal-300',
    accentBg: 'bg-teal-400/12 border-teal-300/30',
    barClass: 'from-teal-300 to-emerald-300',
    borderClass: 'border-teal-300/35',
    festiveVariant: 'teal',
    icon: Award,
  },
  {
    key: 'destekci',
    title: 'DESTEKÇİ',
    tagline: 'Gönlü Zenginler',
    accentText: 'text-pink-300',
    accentBg: 'bg-pink-400/12 border-pink-300/30',
    barClass: 'from-pink-300 to-rose-300',
    borderClass: 'border-pink-300/35',
    festiveVariant: 'crimson',
    icon: HeartHandshake,
  },
  {
    key: 'yayinci',
    title: 'YAYINCI',
    tagline: 'Odanın Yıldızları',
    accentText: 'text-sky-300',
    accentBg: 'bg-sky-400/12 border-sky-300/30',
    barClass: 'from-sky-300 to-cyan-200',
    borderClass: 'border-sky-300/35',
    festiveVariant: 'emerald',
    icon: Mic,
  },
];

const PODIUM_TIER_STYLE: Record<
  number,
  {
    avatarSize: string;
    pedestalHeight: string;
    pedestalClass: string;
    badgeClass: string;
    rowRankClass: string;
    tierLabel: string;
    pedestalTitle: string;
    barPercent: number;
    liftOffset: string;
  }
> = {
  1: {
    avatarSize: 'w-14 h-14 sm:w-20 sm:h-20',
    pedestalHeight: 'h-16 sm:h-20',
    pedestalClass:
      'bg-gradient-to-b from-amber-300/38 via-amber-400/18 to-amber-500/8 border-amber-300/60 shadow-[0_0_24px_rgba(251,191,36,0.24)]',
    badgeClass: 'bg-amber-300 text-slate-950',
    rowRankClass: 'text-amber-300',
    tierLabel: 'Şampiyon',
    pedestalTitle: 'Altın',
    barPercent: 100,
    liftOffset: '-translate-y-1',
  },
  2: {
    avatarSize: 'w-11 h-11 sm:w-16 sm:h-16',
    pedestalHeight: 'h-11 sm:h-14',
    pedestalClass:
      'bg-gradient-to-b from-slate-200/28 via-slate-300/12 to-slate-400/5 border-slate-200/45',
    badgeClass: 'bg-slate-200 text-slate-950',
    rowRankClass: 'text-slate-200',
    tierLabel: '2. Sıra',
    pedestalTitle: 'Gümüş',
    barPercent: 82,
    liftOffset: '',
  },
  3: {
    avatarSize: 'w-11 h-11 sm:w-16 sm:h-16',
    pedestalHeight: 'h-9 sm:h-12',
    pedestalClass:
      'bg-gradient-to-b from-orange-300/26 via-amber-700/15 to-amber-900/5 border-orange-300/45',
    badgeClass: 'bg-orange-300 text-slate-950',
    rowRankClass: 'text-orange-300',
    tierLabel: '3. Sıra',
    pedestalTitle: 'Bronz',
    barPercent: 68,
    liftOffset: '',
  },
  4: {
    avatarSize: 'w-10 h-10 sm:w-14 sm:h-14',
    pedestalHeight: 'h-6 sm:h-8',
    pedestalClass:
      'bg-gradient-to-b from-teal-300/20 via-teal-500/8 to-transparent border-teal-300/35',
    badgeClass: 'bg-[#0b1730] text-teal-200',
    rowRankClass: 'text-teal-300',
    tierLabel: '4. Sıra',
    pedestalTitle: 'Finalist',
    barPercent: 52,
    liftOffset: '',
  },
  5: {
    avatarSize: 'w-10 h-10 sm:w-14 sm:h-14',
    pedestalHeight: 'h-5 sm:h-7',
    pedestalClass:
      'bg-gradient-to-b from-emerald-300/20 via-emerald-500/8 to-transparent border-emerald-300/35',
    badgeClass: 'bg-[#0b1730] text-emerald-200',
    rowRankClass: 'text-emerald-300',
    tierLabel: '5. Sıra',
    pedestalTitle: 'Finalist',
    barPercent: 40,
    liftOffset: '',
  },
};

export function Top5Showcase({ heading, catalogs }: Top5ShowcaseProps) {
  const [selectedCategory, setSelectedCategory] = useState<Top5CatalogKey>('ajans');
  const [viewMode, setViewMode] = useState<'full' | 'podium'>('full');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeEntryKey, setActiveEntryKey] = useState<string | null>(null);

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const activeCategoryMeta = useMemo(
    () => CATALOG_META.find((c) => c.key === selectedCategory) || CATALOG_META[0],
    [selectedCategory],
  );

  const visibleCatalogs = useMemo(() => {
    if (!normalizedSearch) return [activeCategoryMeta];
    const list = normalizeTop5Entries(
      activeCategoryMeta.key,
      activeCategoryMeta.title,
      catalogs[activeCategoryMeta.key],
    );
    const hasMatch =
      activeCategoryMeta.title.toLowerCase().includes(normalizedSearch) ||
      list.some(
        (e) =>
          e.name.toLowerCase().includes(normalizedSearch) ||
          (e.subtitle && e.subtitle.toLowerCase().includes(normalizedSearch)) ||
          (e.score && e.score.toLowerCase().includes(normalizedSearch)),
      );
    return hasMatch ? [activeCategoryMeta] : [];
  }, [activeCategoryMeta, normalizedSearch, catalogs]);

  return (
    <section aria-label="Zirvedekiler Top 5 Tablosu" className="space-y-4">
      {/* Section Header + Interactive Filter, Search & Display Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-amber-300 shrink-0" />
            <h2 className="font-display ny-title-3d text-xl sm:text-2xl font-extrabold">
              {heading}
            </h2>
          </div>

          {/* Search input visible inline on mobile/tablet beside title */}
          <div className="relative w-40 sm:w-52 xl:hidden">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Top 5 içinde ara"
              placeholder="İsim veya ID ara..."
              className="w-full min-h-[38px] rounded-xl border border-white/12 bg-[#071024]/92 pl-8 pr-7 text-xs text-white placeholder:text-slate-400 focus:border-amber-300 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Aramayı temizle"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between xl:justify-end gap-2">
          {/* Desktop Search */}
          <div className="relative hidden xl:block w-48">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Top 5 içinde ara"
              placeholder="İsim veya ID ara..."
              className="w-full min-h-[42px] rounded-xl border border-white/12 bg-[#071024]/92 pl-8 pr-7 text-xs text-white placeholder:text-slate-400 focus:border-amber-300 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Aramayı temizle"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Category Tab Selector (Strictly Single Active Category) */}
          <div
            role="tablist"
            aria-label="Top 5 kategori seçimi"
            className="flex items-center gap-1 p-1 rounded-xl border border-white/12 bg-[#071024]/92 overflow-x-auto max-w-full"
          >
            {CATALOG_META.map((cat) => (
              <button
                key={cat.key}
                type="button"
                role="tab"
                onClick={() => {
                  setSelectedCategory(cat.key);
                  setActiveEntryKey(null);
                }}
                aria-selected={selectedCategory === cat.key}
                className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                  selectedCategory === cat.key
                    ? 'bg-amber-300 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {cat.title}
              </button>
            ))}
          </div>

          {/* View Mode Toggle: Podium + Table vs Podium Only */}
          <div
            role="group"
            aria-label="Görünüm modu"
            className="flex items-center gap-1 p-1 rounded-xl border border-white/12 bg-[#071024]/92 shrink-0"
          >
            <button
              type="button"
              onClick={() => setViewMode('full')}
              aria-pressed={viewMode === 'full'}
              className={`min-h-[36px] px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                viewMode === 'full'
                  ? 'bg-teal-300 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <ListOrdered className="w-3.5 h-3.5" />
              <span>Podyum + Tablo</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('podium')}
              aria-pressed={viewMode === 'podium'}
              className={`min-h-[36px] px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                viewMode === 'podium'
                  ? 'bg-teal-300 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Podyum</span>
            </button>
          </div>
        </div>
      </div>

      {/* Empty Search Fallback */}
      {visibleCatalogs.length === 0 ? (
        <div className="rounded-2xl border border-white/12 bg-[#071024]/92 p-8 text-center space-y-3">
          <p className="text-sm text-slate-300">
            {activeCategoryMeta.title} listesinde &ldquo;{searchQuery}&rdquo; aramasına uygun kayıt bulunamadı.
          </p>
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="min-h-[40px] px-4 rounded-xl bg-amber-300 text-slate-950 text-xs font-bold cursor-pointer"
          >
            Aramayı Temizle
          </button>
        </div>
      ) : (
        /* Single Active Top 5 Leaderboard Card */
        <div className="grid grid-cols-1 gap-5">
          {visibleCatalogs.map((cat) => {
            const Icon = cat.icon;
            const rawList = catalogs[cat.key];
            const podiumEntries = buildPodiumEntries(cat.key, cat.title, rawList);
            const allStandings = normalizeTop5Entries(cat.key, cat.title, rawList);
            const standingsEntries =
              normalizedSearch && !cat.title.toLowerCase().includes(normalizedSearch)
                ? allStandings.filter(
                    (e) =>
                      e.name.toLowerCase().includes(normalizedSearch) ||
                      (e.subtitle && e.subtitle.toLowerCase().includes(normalizedSearch)) ||
                      (e.score && e.score.toLowerCase().includes(normalizedSearch)),
                  )
                : allStandings;

            const isFocusedSingle = visibleCatalogs.length === 1;
            const selectedEntryInCard =
              allStandings.find((e) => `${cat.key}:${e.id}` === activeEntryKey) || null;
            const selectedTier = selectedEntryInCard
              ? PODIUM_TIER_STYLE[selectedEntryInCard.rank] || PODIUM_TIER_STYLE[4]
              : null;

            return (
              <section
                key={cat.key}
                aria-label={`${cat.title} Top 5`}
                className={`ny-festive-card animate-card-enter rounded-3xl border ${cat.borderClass} bg-[#071024]/92 p-4 sm:p-6 pt-6 sm:pt-7 space-y-5`}
              >
                <FestiveCardOverlay variant={cat.festiveVariant} />

                {/* Card Header */}
                <div className="relative z-10 flex items-center justify-between gap-3 border-b border-white/10 pb-3.5">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${cat.accentBg}`}
                    >
                      <Icon className={`w-4 h-4 ${cat.accentText}`} />
                    </div>
                    <div>
                      <h3 className="font-display text-base sm:text-lg font-extrabold tracking-wide text-white leading-tight">
                        {cat.title}
                      </h3>
                      <p className="text-xs text-slate-300/85">{cat.tagline}</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-mono-num text-xs font-bold text-amber-200/90">
                      TOP 5
                    </span>
                    <div className="text-[11px] text-slate-400">
                      {allStandings[0]?.name}
                    </div>
                  </div>
                </div>

                {/* Symmetrical 5-Seat Stepped Podium: 5 · 3 · [1] · 2 · 4 */}
                <div
                  className={`relative z-10 grid grid-cols-5 items-end gap-1.5 sm:gap-3 pt-5 ${
                    isFocusedSingle ? 'max-w-3xl mx-auto' : ''
                  }`}
                >
                  {podiumEntries.map((entry) => {
                    const rank = Number(entry.rank) || 1;
                    const tier = PODIUM_TIER_STYLE[rank] || PODIUM_TIER_STYLE[4];
                    const isFirst = rank === 1;
                    const entryKey = `${cat.key}:${entry.id}`;
                    const isSelected = activeEntryKey === entryKey;
                    const isSearchMatch =
                      normalizedSearch.length > 0 &&
                      (entry.name.toLowerCase().includes(normalizedSearch) ||
                        (entry.subtitle && entry.subtitle.toLowerCase().includes(normalizedSearch)));

                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() =>
                          setActiveEntryKey((prev) => (prev === entryKey ? null : entryKey))
                        }
                        aria-pressed={isSelected}
                        aria-label={`${cat.title} #${rank} ${entry.name}`}
                        className={`flex flex-col items-center text-center group cursor-pointer focus-visible:outline-none ${tier.liftOffset}`}
                      >
                        {/* Circular Portrait + Topper */}
                        <div className="relative">
                          {isFirst ? (
                            <div
                              aria-hidden="true"
                              className="absolute -top-4 left-1/2 -translate-x-1/2 z-10 text-amber-300 drop-shadow-[0_2px_8px_rgba(251,191,36,0.85)]"
                            >
                              <Crown className="w-4 h-4 sm:w-5 sm:h-5 fill-amber-300" />
                            </div>
                          ) : (
                            <svg
                              aria-hidden="true"
                              viewBox="0 0 26 14"
                              className="w-5 h-3 absolute -top-2 left-1/2 -translate-x-1/2 z-10 drop-shadow"
                            >
                              <path
                                d="M2 12 C6 4, 20 4, 24 12"
                                fill="none"
                                stroke="#10b981"
                                strokeWidth="2.4"
                                strokeLinecap="round"
                              />
                              <path
                                d="M4 10 C8 6, 18 6, 22 10"
                                fill="none"
                                stroke="#f8fafc"
                                strokeWidth="1.2"
                                strokeLinecap="round"
                                strokeOpacity="0.85"
                              />
                              <circle cx="13" cy="5" r="2.2" fill="#ef4444" />
                              <circle cx="8" cy="7" r="1.4" fill="#fde68a" />
                              <circle cx="18" cy="7" r="1.4" fill="#fde68a" />
                            </svg>
                          )}

                          <div
                            className={`ny-avatar-ring rounded-full p-[2.5px] sm:p-[3px] transition-transform duration-150 group-hover:scale-105 ${
                              isSelected || isSearchMatch
                                ? 'ring-2 ring-teal-300 scale-105'
                                : ''
                            } ${tier.avatarSize}`}
                          >
                            <div className="w-full h-full rounded-full bg-[#060d1f] overflow-hidden flex items-center justify-center border border-[#030712]">
                              {entry.avatarUrl ? (
                                <img
                                  src={entry.avatarUrl}
                                  alt={entry.name}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full rounded-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full rounded-full bg-gradient-to-b from-[#132548] to-[#060c1d] flex items-center justify-center">
                                  <Icon className={`w-4 h-4 sm:w-5 sm:h-5 opacity-80 ${cat.accentText}`} />
                                </div>
                              )}
                            </div>
                          </div>

                          <span
                            className={`absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 rounded-full font-mono-num text-[10px] font-extrabold border border-[#030712] shadow ${tier.badgeClass}`}
                          >
                            {rank}
                          </span>
                        </div>

                        {/* Name Directly Below Circular Portrait */}
                        <span
                          className={`mt-2 w-full break-words leading-tight transition-colors duration-150 ${
                            isFirst
                              ? 'text-[11px] sm:text-xs font-bold text-amber-200'
                              : 'text-[10px] sm:text-[11px] font-bold text-slate-100 group-hover:text-amber-200'
                          }`}
                          title={entry.name}
                        >
                          {entry.name}
                        </span>

                        {entry.score && (
                          <span className="font-mono-num text-[10px] text-teal-300 truncate max-w-full mt-0.5">
                            {entry.score}
                          </span>
                        )}

                        {/* Stepped Metallic Pedestal (Tier Title Without Redundant Rank Number) */}
                        <div
                          className={`mt-1.5 w-full rounded-t-xl border-x border-t ${tier.pedestalHeight} ${
                            isSelected ? 'ring-1 ring-teal-300/70 brightness-125' : ''
                          } ${tier.pedestalClass} flex flex-col items-center justify-center relative overflow-hidden transition-all duration-150`}
                        >
                          <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-transparent via-white/60 to-transparent" />
                          {isFirst ? (
                            <span className="inline-flex items-center gap-1 text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-amber-200">
                              <Sparkles className="w-3 h-3 hidden sm:inline" />
                              <span>{tier.pedestalTitle}</span>
                            </span>
                          ) : (
                            <span className="text-[9px] sm:text-[11px] font-bold tracking-wide text-slate-200/90">
                              {tier.pedestalTitle}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Entry Spotlight Detail Bar */}
                {selectedEntryInCard && selectedTier && (
                  <div
                    role="status"
                    className="relative z-10 rounded-xl border border-teal-300/35 bg-[#050d20]/95 px-3.5 py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`font-mono-num text-xs font-extrabold shrink-0 ${selectedTier.rowRankClass}`}
                      >
                        #{selectedEntryInCard.rank}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-white truncate">
                          {selectedEntryInCard.name}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {selectedEntryInCard.subtitle || `${cat.title} · ${selectedTier.tierLabel}`}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-num text-xs font-bold text-teal-300">
                        {selectedEntryInCard.score || selectedTier.tierLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveEntryKey(null)}
                        aria-label="Seçimi kapat"
                        className="text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Structured Ranked Standings Ledger (1 -> 5) */}
                {viewMode === 'full' && (
                  <div className="relative z-10 border-t border-white/10 pt-3">
                    <div className="grid grid-cols-[1fr_auto] items-center text-[11px] font-semibold text-slate-400 px-2.5 pb-1.5">
                      <span>Sıra · İsim</span>
                      <span>Derece / Puan</span>
                    </div>
                    <div className="divide-y divide-white/8">
                      {standingsEntries.map((entry) => {
                        const rank = entry.rank;
                        const tier = PODIUM_TIER_STYLE[rank] || PODIUM_TIER_STYLE[4];
                        const entryKey = `${cat.key}:${entry.id}`;
                        const isSelected = activeEntryKey === entryKey;

                        return (
                          <button
                            key={entry.id}
                            type="button"
                            onClick={() =>
                              setActiveEntryKey((prev) => (prev === entryKey ? null : entryKey))
                            }
                            aria-pressed={isSelected}
                            className={`w-full min-h-[50px] px-2.5 py-2 flex items-center justify-between gap-3 text-left rounded-lg transition-colors duration-150 cursor-pointer ${
                              isSelected ? 'bg-teal-400/12' : 'hover:bg-white/[0.04]'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <span
                                className={`font-mono-num w-6 text-xs font-extrabold shrink-0 ${tier.rowRankClass}`}
                              >
                                {String(rank).padStart(2, '0')}
                              </span>

                              <div className="w-8 h-8 rounded-full border border-white/15 bg-[#060d1f] overflow-hidden flex items-center justify-center shrink-0">
                                {entry.avatarUrl ? (
                                  <img
                                    src={entry.avatarUrl}
                                    alt={entry.name}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <Icon className={`w-3.5 h-3.5 opacity-80 ${cat.accentText}`} />
                                )}
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  {rank <= 3 && (
                                    <Medal
                                      aria-hidden="true"
                                      className={`w-3.5 h-3.5 shrink-0 ${tier.rowRankClass}`}
                                    />
                                  )}
                                  <span
                                    className={`text-xs sm:text-sm font-bold break-words leading-snug ${
                                      rank === 1 ? 'text-amber-200' : 'text-white'
                                    }`}
                                  >
                                    {entry.name}
                                  </span>
                                </div>
                                <div className="mt-1 flex items-center gap-2">
                                  <div className="h-1 flex-1 max-w-[120px] rounded-full bg-white/8 overflow-hidden">
                                    <div
                                      className={`h-full rounded-full bg-gradient-to-r ${cat.barClass}`}
                                      style={{ width: `${tier.barPercent}%` }}
                                    />
                                  </div>
                                  {entry.subtitle && (
                                    <span className="text-[11px] text-slate-400 truncate">
                                      {entry.subtitle}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              <span
                                className={`font-mono-num text-xs font-bold ${
                                  entry.score ? 'text-teal-300' : 'text-slate-300'
                                }`}
                              >
                                {entry.score || tier.tierLabel}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </section>
  );
}
