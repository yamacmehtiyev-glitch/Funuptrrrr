import { useMemo, useState } from 'react';
import {
  BadgeCheck,
  Calculator,
  Check,
  ChevronDown,
  Copy,
  Crown,
  Diamond,
  Globe,
  MessageCircle,
  Search,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Users,
  Zap,
} from 'lucide-react';
import {
  AGENCY_COMMISSION_TIERS,
  AGENCY_REFERRAL_TIERS,
  DAILY_TASKS,
  INVITE_COIN_PACKS,
  ROOM_DIAMOND_BONUSES,
  STATUS_ENTRY_REWARDS,
  WEEKLY_LEVEL_BONUSES,
} from '../data/funupPolicyData';
import { sortDealersByVideoOrder } from '../lib/dealersOrder';
import { SiteConfig } from '../types/siteConfig';
import { FestiveCardOverlay } from './FestiveDecor';

interface CoinsBankViewProps {
  coinsBankConfig: SiteConfig['coinsBank'];
}

type KurAccordionKey = 'diamond' | 'levels' | 'commission' | 'tasks' | 'exit';

function formatNum(n: number): string {
  return new Intl.NumberFormat('tr-TR').format(Math.round(n));
}

function formatUsd(n: number): string {
  return new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

function buildSafeWhatsAppUrl(digits: string, dealerName: string): string {
  const cleanDigits = digits.replace(/\D/g, '');
  if (!cleanDigits) return '#';
  const text = encodeURIComponent(
    `Merhaba ${dealerName}, FUNUP resmi coin yükleme hakkında bilgi almak istiyorum.`,
  );
  return `https://wa.me/${cleanDigits}?text=${text}`;
}

export function CoinsBankView({ coinsBankConfig }: CoinsBankViewProps) {
  const [subTab, setSubTab] = useState<'dealers' | 'calculators'>('dealers');
  const [dealerSearch, setDealerSearch] = useState('');
  const [azOnly, setAzOnly] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  // Start collapsed so mobile Kur & Bonus fits compactly and opens strictly one section at a time
  const [openAccordion, setOpenAccordion] = useState<KurAccordionKey | null>(null);

  // Calculator state for Streamers & Agency Owners
  const [diamondInput, setDiamondInput] = useState<string>('1000000');
  const [levelSearch, setLevelSearch] = useState<string>('');
  const [accountDays, setAccountDays] = useState<string>('45');
  const [agencyDays, setAgencyDays] = useState<string>('35');
  const [agencyUsdIncome, setAgencyUsdIncome] = useState<string>('120');
  const [usedFirstFreeExit, setUsedFirstFreeExit] = useState<boolean>(false);

  const rates = coinsBankConfig.rates;

  const orderedDealers = useMemo(
    () => sortDealersByVideoOrder(coinsBankConfig.dealers),
    [coinsBankConfig.dealers],
  );

  const filteredDealers = useMemo(() => {
    const q = dealerSearch.trim().toLowerCase();
    return orderedDealers.filter((d) => {
      if (azOnly && !d.azerbaijanAvailable) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.funupId.toLowerCase().includes(q) ||
        d.phone.toLowerCase().includes(q) ||
        (d.azerbaijanAvailable && 'azerbaycan'.includes(q))
      );
    });
  }, [orderedDealers, dealerSearch, azOnly]);

  const handleCopyId = async (funupId: string) => {
    try {
      await navigator.clipboard.writeText(funupId);
      setCopiedId(funupId);
      window.setTimeout(() => setCopiedId((prev) => (prev === funupId ? null : prev)), 2200);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  const parsedDiamonds = Math.max(0, Number(diamondInput.replace(/\D/g, '')) || 0);

  const calc = useMemo(() => {
    const usdValue = parsedDiamonds / Math.max(1, rates.diamondsPerUsd);
    const commissionTier =
      AGENCY_COMMISSION_TIERS.find(
        (t) =>
          parsedDiamonds >= t.minDiamonds &&
          (t.maxDiamonds === null || parsedDiamonds < t.maxDiamonds),
      ) || AGENCY_COMMISSION_TIERS[0];

    const agencyCommissionUsd = usdValue * (commissionTier.ratePercent / 100);
    const matchedBonus = [...WEEKLY_LEVEL_BONUSES]
      .reverse()
      .find((b) => parsedDiamonds >= b.streamerIncome);

    return {
      usdValue,
      commissionTier,
      agencyCommissionUsd,
      matchedBonus,
    };
  }, [parsedDiamonds, rates.diamondsPerUsd]);

  const exitCalc = useMemo(() => {
    const accD = Math.max(0, Number(accountDays) || 0);
    const agD = Math.max(0, Number(agencyDays) || 0);
    const usd = Math.max(0, Number(agencyUsdIncome) || 0);

    const freeViaFirstFiveDays = accD <= 5 && !usedFirstFreeExit;
    const freeViaLowIncome = accD > 5 && usd < 5 && agD >= 30;
    const isFree = freeViaFirstFiveDays || freeViaLowIncome;

    const rawFee = usd * 0.3;
    const clampedFeeUsd = isFree ? 0 : Math.min(300, Math.max(25, rawFee));
    const feeInCoins = clampedFeeUsd * rates.exitFeeCoinsPerUsd;

    return {
      isFree,
      reason: freeViaFirstFiveDays
        ? 'İlk 5 gün ve ilk hak kullanılmamış — Ücretsiz Ayrılma uygun.'
        : freeViaLowIncome
          ? 'Gelir 5 USD altında ve ajansta 30+ gün — Ücretsiz Ayrılma uygun.'
          : 'Ücretli ayrılma (%30, min $25 / max $300).',
      clampedFeeUsd,
      feeInCoins,
    };
  }, [accountDays, agencyDays, agencyUsdIncome, usedFirstFreeExit, rates.exitFeeCoinsPerUsd]);

  const filteredLevels = useMemo(() => {
    const q = levelSearch.trim().toLowerCase();
    if (!q) return WEEKLY_LEVEL_BONUSES;
    return WEEKLY_LEVEL_BONUSES.filter(
      (row) =>
        `level ${row.level}`.includes(q) ||
        String(row.streamerIncome).includes(q) ||
        String(row.bonusAmount).includes(q),
    );
  }, [levelSearch]);

  const toggleAccordion = (key: KurAccordionKey) => {
    setOpenAccordion((prev) => (prev === key ? null : key));
  };

  return (
    <section className="relative z-10 max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 pt-5 sm:pt-8 pb-24 md:pb-16 space-y-5">
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#081022]/92 border border-amber-300/25 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setSubTab('dealers')}
            className={`min-h-[44px] px-4 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'dealers'
                ? 'bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 shadow-md'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Resmi Bayiler ({coinsBankConfig.dealers.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setSubTab('calculators');
              setOpenAccordion(null);
            }}
            className={`min-h-[44px] px-4 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'calculators'
                ? 'bg-teal-300 text-slate-950 shadow-md'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Kur &amp; Bonus
          </button>
        </div>
      </div>

      {subTab === 'dealers' ? (
        <div className="space-y-5">
          {/* 3D Animated New Year Official Coins Bank Hero Banner */}
          <div className="ny-festive-card animate-card-enter coins-card-3d crystal-sweep relative overflow-hidden rounded-3xl border border-amber-200/45 bg-gradient-to-br from-[#c2410c] via-[#f59e0b] to-[#b45309] p-5 sm:p-8 pt-7 sm:pt-9 shadow-[0_26px_64px_rgba(245,158,11,0.28)]">
            <FestiveCardOverlay variant="gold" />

            <svg
              viewBox="0 0 180 180"
              aria-hidden="true"
              className="hidden sm:block absolute -right-4 -bottom-4 w-44 h-44 opacity-35 pointer-events-none"
            >
              <defs>
                <radialGradient id="goldCoin3d" cx="35%" cy="30%" r="70%">
                  <stop offset="0%" stopColor="#fef9c3" />
                  <stop offset="55%" stopColor="#facc15" />
                  <stop offset="100%" stopColor="#92400e" />
                </radialGradient>
              </defs>
              <circle cx="95" cy="95" r="68" fill="url(#goldCoin3d)" />
              <circle cx="95" cy="95" r="54" fill="none" stroke="#fffbeb" strokeWidth="3" strokeDasharray="8 6" />
              <text
                x="95"
                y="112"
                textAnchor="middle"
                fill="#78350f"
                fontSize="54"
                fontWeight="bold"
              >
                ₺
              </text>
            </svg>

            <div className="relative z-10 max-w-2xl space-y-2.5">
              <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-white drop-shadow-[0_4px_12px_rgba(0,0,0,0.45)]">
                {coinsBankConfig.heroTitle}
              </h1>
              <p className="text-xs sm:text-base font-medium text-amber-50/95 leading-relaxed">
                {coinsBankConfig.heroSubtitle}
              </p>

              <div className="pt-1.5 flex flex-wrap items-center gap-4 text-xs sm:text-sm font-bold text-white">
                <span className="inline-flex items-center gap-2">
                  <span className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center">
                    <Zap className="w-4 h-4 text-amber-100" />
                  </span>
                  {coinsBankConfig.badgePrimary}
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center">
                    <ShieldCheck className="w-4 h-4 text-amber-100" />
                  </span>
                  {coinsBankConfig.badgeSecondary}
                </span>
              </div>
            </div>
          </div>

          {/* Compact Filter & Search Strip */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-white/12 bg-[#071024]/92 p-3.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAzOnly(false)}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  !azOnly ? 'bg-amber-300 text-slate-950' : 'bg-[#040814] text-slate-300 hover:text-white'
                }`}
              >
                Tümü ({coinsBankConfig.dealers.length})
              </button>
              <button
                type="button"
                onClick={() => setAzOnly(true)}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  azOnly ? 'bg-pink-400 text-slate-950' : 'bg-[#040814] text-slate-300 hover:text-white'
                }`}
              >
                Azerbaycan Satışı
              </button>
            </div>

            <div className="relative w-full sm:w-72 shrink-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={dealerSearch}
                onChange={(e) => setDealerSearch(e.target.value)}
                placeholder="Bayi adı veya FunUp ID ara..."
                className="w-full min-h-[42px] rounded-xl border border-white/15 bg-[#040814] pl-10 pr-3.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-300 focus:outline-none"
              />
            </div>
          </div>

          {/* 3D Animated New Year Dealer Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredDealers.map((dealer, idx) => {
              const waUrl = buildSafeWhatsAppUrl(
                dealer.whatsappDigits || dealer.phone,
                dealer.name,
              );
              const isCopied = copiedId === dealer.funupId;

              return (
                <article
                  key={dealer.id}
                  className="ny-festive-card animate-card-enter coins-card-3d relative overflow-hidden rounded-2xl border border-amber-300/28 bg-gradient-to-b from-[#0b152b]/95 to-[#060c1b]/95 p-5 pt-7 sm:p-6 sm:pt-8 shadow-[0_16px_40px_rgba(0,0,0,0.48)] hover:border-amber-300/60 flex flex-col justify-between gap-4"
                >
                  <FestiveCardOverlay variant={idx % 2 === 0 ? 'gold' : 'teal'} compact />

                  <div className="relative z-10 space-y-3">
                    <span className="font-mono-num text-xs font-bold text-amber-300/90 absolute -top-2 right-0">
                      #{String(idx + 1).padStart(2, '0')}
                    </span>

                    <div className="flex items-center gap-3 sm:gap-3.5 pr-8 min-w-0">
                      {/* Festive COINS BANK Frame + Centered Circular Portrait */}
                      <div className="w-22 h-22 sm:w-26 sm:h-26 shrink-0 relative">
                        <div className="absolute left-[50.5%] top-[44.1%] -translate-x-1/2 -translate-y-1/2 w-[57.5%] h-[57.5%] rounded-full bg-[#060d1f] overflow-hidden flex items-center justify-center z-0">
                          {dealer.avatarUrl ? (
                            <img
                              src={dealer.avatarUrl}
                              alt={dealer.name}
                              loading="eager"
                              decoding="sync"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="font-display text-base font-extrabold text-amber-200">
                              {dealer.name.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <img
                          src="/assets/aistudio/file_00000000d0f882108f56b1ca5fb54e1f_dfd12949.png"
                          alt=""
                          aria-hidden="true"
                          className="relative z-10 w-full h-full object-contain pointer-events-none select-none"
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        {/* Verified Coins Bank Badge + Complete Unclipped Dealer Name */}
                        <div className="flex items-start gap-1.5 min-w-0">
                          <span
                            title="Resmi Onaylı Coins Bank"
                            className="inline-flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-sky-400/18 border border-sky-300/45 text-sky-300 shrink-0 mt-0.5 shadow-[0_0_12px_rgba(56,189,248,0.35)]"
                          >
                            <BadgeCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-sky-400/25" />
                          </span>
                          <h2 className="font-display text-sm sm:text-lg font-extrabold tracking-wide text-amber-100 leading-snug break-words">
                            {dealer.name}
                          </h2>
                        </div>
                        <p className="text-[11px] font-semibold text-teal-300/90 mt-1">
                          Resmi Onaylı Coins Bank
                        </p>
                      </div>
                    </div>

                    {dealer.azerbaijanAvailable && (
                      <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-pink-400">
                        <svg
                          viewBox="0 0 24 16"
                          aria-label="Azerbaycan Bayrağı"
                          className="w-5 h-3.5 rounded-[2px] shrink-0 shadow-sm ring-1 ring-white/25"
                        >
                          <rect width="24" height="5.33" y="0" fill="#00B5E2" />
                          <rect width="24" height="5.34" y="5.33" fill="#EF3340" />
                          <rect width="24" height="5.33" y="10.67" fill="#509E2F" />
                          <circle cx="11.1" cy="8" r="2.05" fill="#FFFFFF" />
                          <circle cx="11.65" cy="8" r="1.65" fill="#EF3340" />
                          <polygon
                            points="15.15,8 14.62,8.17 14.87,8.67 14.37,8.42 14.2,8.95 14.03,8.42 13.53,8.67 13.78,8.17 13.25,8 13.78,7.83 13.53,7.33 14.03,7.58 14.2,7.05 14.37,7.58 14.87,7.33 14.62,7.83"
                            fill="#FFFFFF"
                          />
                        </svg>
                        <span>Azerbaycan için satış mevcuttur</span>
                      </div>
                    )}

                    <div className="pt-2 space-y-2 text-sm border-t border-white/10">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-slate-400">FunUp ID</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono-num font-bold text-white">
                            {dealer.funupId}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopyId(dealer.funupId)}
                            aria-label={`${dealer.name} ID Kopyala`}
                            className="min-h-[34px] px-2.5 rounded-lg border border-white/12 bg-[#040814] text-xs font-semibold text-teal-300 hover:border-teal-300/50 inline-flex items-center gap-1 cursor-pointer"
                          >
                            {isCopied ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                                <span className="text-emerald-300">Kopyalandı</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>Kopyala</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <span className="text-slate-400">İletişim</span>
                        <span className="font-mono-num font-bold text-amber-200">
                          {dealer.phone}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Signature Green WhatsApp Button */}
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="relative z-10 min-h-[48px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#22c55e] to-[#16a34a] text-white text-sm font-bold inline-flex items-center justify-center gap-2.5 shadow-[0_8px_24px_rgba(34,197,94,0.3)] hover:brightness-110 active:scale-[0.98] transition-all"
                  >
                    <MessageCircle className="w-5 h-5" />
                    <span>Mesaj İçin Dokun</span>
                  </a>
                </article>
              );
            })}
          </div>

          {filteredDealers.length === 0 && (
            <div className="rounded-2xl border border-white/12 bg-[#081022]/92 p-8 text-center text-sm text-slate-300">
              Aramana uygun resmi coin bayisi bulunamadı.
            </div>
          )}

          {/* Security Footer Box */}
          <div className="ny-festive-card rounded-2xl border border-sky-400/30 bg-[#07182b]/92 p-5 pt-7 space-y-3">
            <FestiveCardOverlay variant="teal" compact />
            <div className="relative z-10 flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-sky-400/15 border border-sky-300/30 flex items-center justify-center text-sky-300 shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-white">
                  {coinsBankConfig.securityTitle}
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">
                  {coinsBankConfig.securityDescription}
                </p>
              </div>
            </div>

            <div className="relative z-10 pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span className="font-semibold text-teal-200">{coinsBankConfig.socialHandle}</span>
              <span className="inline-flex items-center gap-1.5 font-mono-num text-slate-300">
                <Globe className="w-3.5 h-3.5 text-amber-300" />
                {coinsBankConfig.websiteUrl}
              </span>
            </div>
          </div>
        </div>
      ) : (
        /* COMPACT MOBILE-FIRST ACCORDION: ONLY ONE OPEN AT A TIME, NO ROOM RANKING CALCULATOR */
        <div className="space-y-3">
          <div className="px-1 pb-1">
            <h1 className="font-display ny-title-3d text-xl sm:text-2xl font-extrabold">
              Yayıncı &amp; Ajans Kur ve Bonus Rehberi
            </h1>
            <p className="text-xs text-slate-300 mt-0.5">
              İhtiyacın olan başlığa dokun; birini açınca diğeri otomatik kapanır.
            </p>
          </div>

          {/* 1. Diamond -> USD & Agency Commission */}
          <div className="ny-festive-card rounded-2xl border border-teal-300/28 bg-[#081022]/92 overflow-hidden">
            <FestiveCardOverlay variant="teal" compact />
            <button
              type="button"
              onClick={() => toggleAccordion('diamond')}
              className="relative z-10 w-full px-4 sm:px-5 py-4 pt-5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] cursor-pointer"
            >
              <span className="flex items-center gap-2.5 text-sm sm:text-base font-bold text-white">
                <Diamond className="w-4 h-4 text-teal-300 shrink-0" />
                <span>Elmas &amp; Nakit Kur Hesaplama</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                  openAccordion === 'diamond' ? 'rotate-180 text-teal-300' : ''
                }`}
              />
            </button>
            {openAccordion === 'diamond' && (
              <div className="relative z-10 px-4 sm:px-5 pb-5 pt-3 border-t border-white/10 space-y-3.5">
                <div className="text-xs text-slate-300">
                  Resmi Kur: <span className="font-mono-num font-bold text-teal-300">{formatNum(rates.diamondsPerUsd)} Elmas = 1 USD</span>
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  value={diamondInput}
                  onChange={(e) => setDiamondInput(e.target.value.replace(/\D/g, ''))}
                  aria-label="Elmas miktarı"
                  className="w-full min-h-[46px] rounded-xl border border-white/15 bg-[#040814] px-4 font-mono-num text-base font-bold text-teal-200 focus:border-teal-300 focus:outline-none"
                />
                <div className="flex flex-wrap gap-1.5">
                  {[400000, 1000000, 5000000, 18000000, 50000000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setDiamondInput(String(preset))}
                      className="min-h-[34px] px-2.5 rounded-lg border border-white/12 bg-[#050b18] text-xs font-mono-num text-slate-300 hover:border-teal-300/50 cursor-pointer"
                    >
                      {formatNum(preset)}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-white/10 bg-[#050a18] p-3">
                    <div className="text-xs text-slate-400">Yayıncı Nakit</div>
                    <div className="font-mono-num text-lg font-bold text-amber-300 mt-0.5">
                      ${formatUsd(calc.usdValue)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#050a18] p-3">
                    <div className="text-xs text-slate-400">
                      Ajans ({calc.commissionTier.grade} · %{calc.commissionTier.ratePercent})
                    </div>
                    <div className="font-mono-num text-lg font-bold text-teal-200 mt-0.5">
                      ${formatUsd(calc.agencyCommissionUsd)}
                    </div>
                  </div>
                </div>
                {calc.matchedBonus && (
                  <div className="rounded-xl border border-amber-300/25 bg-amber-950/25 px-3.5 py-2.5 text-xs text-amber-100 flex items-center justify-between gap-2">
                    <span>Eşleşen Haftalık Bonus (Level {calc.matchedBonus.level})</span>
                    <span className="font-mono-num font-bold text-amber-300">
                      +{formatNum(calc.matchedBonus.bonusAmount)} Elmas
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 2. Weekly Streamer Bonuses (Level 1 - 30) */}
          <div className="ny-festive-card rounded-2xl border border-amber-300/28 bg-[#081022]/92 overflow-hidden">
            <FestiveCardOverlay variant="gold" compact />
            <button
              type="button"
              onClick={() => toggleAccordion('levels')}
              className="relative z-10 w-full px-4 sm:px-5 py-4 pt-5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] cursor-pointer"
            >
              <span className="flex items-center gap-2.5 text-sm sm:text-base font-bold text-white">
                <Crown className="w-4 h-4 text-amber-300 shrink-0" />
                <span>Haftalık Yayıncı Bonusları (Level 1 – 30)</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                  openAccordion === 'levels' ? 'rotate-180 text-amber-300' : ''
                }`}
              />
            </button>
            {openAccordion === 'levels' && (
              <div className="relative z-10 px-4 sm:px-5 pb-5 pt-3 border-t border-white/10 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <p className="text-xs text-slate-300">
                    Pazartesi günleri otomatik tanımlanır; ajans komisyonuna dahil değildir.
                  </p>
                  <input
                    type="text"
                    value={levelSearch}
                    onChange={(e) => setLevelSearch(e.target.value)}
                    placeholder="Level ara..."
                    className="min-h-[38px] rounded-lg border border-white/15 bg-[#040814] px-3 text-xs text-white"
                  />
                </div>
                <div className="max-h-72 overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {filteredLevels.map((row) => (
                    <div
                      key={row.level}
                      className="rounded-xl border border-white/10 bg-[#050a18] p-2.5 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-xs font-bold text-amber-200">Level {row.level}</div>
                        <div className="font-mono-num text-[11px] text-slate-400">
                          {formatNum(row.streamerIncome)}
                        </div>
                      </div>
                      <div className="font-mono-num text-xs font-bold text-teal-300">
                        +{formatNum(row.bonusAmount)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 3. Agency Commission & Voice Room Bonus */}
          <div className="ny-festive-card rounded-2xl border border-emerald-300/28 bg-[#081022]/92 overflow-hidden">
            <FestiveCardOverlay variant="emerald" compact />
            <button
              type="button"
              onClick={() => toggleAccordion('commission')}
              className="relative z-10 w-full px-4 sm:px-5 py-4 pt-5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] cursor-pointer"
            >
              <span className="flex items-center gap-2.5 text-sm sm:text-base font-bold text-white">
                <Users className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>Ajans Komisyonları (J – A) &amp; Oda Bonusu</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                  openAccordion === 'commission' ? 'rotate-180 text-emerald-300' : ''
                }`}
              />
            </button>
            {openAccordion === 'commission' && (
              <div className="relative z-10 px-4 sm:px-5 pb-5 pt-3 border-t border-white/10 grid grid-cols-1 md:grid-cols-2 gap-5 max-h-80 overflow-y-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-white/12 text-slate-400">
                      <th className="py-2">Seviye</th>
                      <th className="py-2">Toplam Elmas</th>
                      <th className="py-2 text-right">Oran</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/8">
                    {AGENCY_COMMISSION_TIERS.map((tier) => (
                      <tr key={tier.grade}>
                        <td className="py-2 font-mono-num font-bold text-amber-200">{tier.grade}</td>
                        <td className="py-2 font-mono-num text-slate-200">{tier.rangeLabel}</td>
                        <td className="py-2 text-right font-mono-num font-bold text-teal-300">
                          %{tier.ratePercent}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="space-y-3">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-white/12 text-slate-400">
                        <th className="py-2">Haftalık Oda Elması</th>
                        <th className="py-2 text-right">Bonus</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/8">
                      {ROOM_DIAMOND_BONUSES.map((row) => (
                        <tr key={row.incomeLabel}>
                          <td className="py-2 text-slate-200">
                            {row.incomeLabel}{' '}
                            <span className="text-[11px] text-slate-400">
                              ({row.minHours}s · {row.minMicUsers} kişi)
                            </span>
                          </td>
                          <td className="py-2 text-right font-mono-num font-bold text-amber-300">
                            %{row.ratePercent}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="grid grid-cols-3 gap-2 text-center pt-1">
                    {AGENCY_REFERRAL_TIERS.map((r) => (
                      <div key={r.monthLabel} className="rounded-lg border border-white/10 bg-[#050a18] p-2">
                        <div className="text-[11px] text-slate-400">{r.monthLabel}</div>
                        <div className="font-mono-num text-sm font-bold text-amber-300">%{r.bonusPercent}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 4. Daily Tasks & Invite Packs */}
          <div className="ny-festive-card rounded-2xl border border-teal-300/25 bg-[#081022]/92 overflow-hidden">
            <FestiveCardOverlay variant="teal" compact />
            <button
              type="button"
              onClick={() => toggleAccordion('tasks')}
              className="relative z-10 w-full px-4 sm:px-5 py-4 pt-5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] cursor-pointer"
            >
              <span className="flex items-center gap-2.5 text-sm sm:text-base font-bold text-white">
                <TrendingUp className="w-4 h-4 text-teal-300 shrink-0" />
                <span>Günlük Görevler &amp; Davet Ödülleri</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                  openAccordion === 'tasks' ? 'rotate-180 text-teal-300' : ''
                }`}
              />
            </button>
            {openAccordion === 'tasks' && (
              <div className="relative z-10 px-4 sm:px-5 pb-5 pt-3 border-t border-white/10 grid grid-cols-1 md:grid-cols-2 gap-4 max-h-80 overflow-y-auto">
                <div className="space-y-2">
                  {[...DAILY_TASKS.broadcast, ...DAILY_TASKS.messaging].map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center justify-between rounded-xl border border-white/10 bg-[#050a18] px-3.5 py-2.5 text-xs sm:text-sm"
                    >
                      <span className="text-slate-200">{item.label}</span>
                      <span className="font-mono-num font-bold text-amber-300">
                        +{formatNum(item.coins)} Jeton
                      </span>
                    </div>
                  ))}
                </div>
                <div className="space-y-2">
                  {INVITE_COIN_PACKS.map((pack) => (
                    <div
                      key={pack.stage}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#050a18] px-3.5 py-2.5 text-xs sm:text-sm"
                    >
                      <div>
                        <div className="font-semibold text-white">{pack.stage}</div>
                        <div className="text-[11px] text-slate-400">{pack.items}</div>
                      </div>
                      <span className="font-mono-num font-bold text-teal-200 shrink-0">
                        {formatNum(pack.totalCoins)}
                      </span>
                    </div>
                  ))}
                  <div className="text-[11px] text-slate-400 pt-1">
                    {STATUS_ENTRY_REWARDS.map((s) => `${s.tier}: ${s.requirement}`).join(' · ')}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 5. Exit Fee Calculator */}
          <div className="ny-festive-card rounded-2xl border border-rose-400/28 bg-[#081022]/92 overflow-hidden">
            <FestiveCardOverlay variant="crimson" compact />
            <button
              type="button"
              onClick={() => toggleAccordion('exit')}
              className="relative z-10 w-full px-4 sm:px-5 py-4 pt-5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] cursor-pointer"
            >
              <span className="flex items-center gap-2.5 text-sm sm:text-base font-bold text-white">
                <Calculator className="w-4 h-4 text-rose-300 shrink-0" />
                <span>Ajanstan Ayrılma Ücreti Hesaplama</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                  openAccordion === 'exit' ? 'rotate-180 text-rose-300' : ''
                }`}
              />
            </button>
            {openAccordion === 'exit' && (
              <div className="relative z-10 px-4 sm:px-5 pb-5 pt-3 border-t border-white/10 space-y-3.5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Hesap Yaşı (Gün)</label>
                    <input
                      type="number"
                      min={0}
                      value={accountDays}
                      onChange={(e) => setAccountDays(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl border border-white/15 bg-[#040814] px-3 font-mono-num text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Ajansta Gün</label>
                    <input
                      type="number"
                      min={0}
                      value={agencyDays}
                      onChange={(e) => setAgencyDays(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl border border-white/15 bg-[#040814] px-3 font-mono-num text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Gelir (USD)</label>
                    <input
                      type="number"
                      min={0}
                      value={agencyUsdIncome}
                      onChange={(e) => setAgencyUsdIncome(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl border border-white/15 bg-[#040814] px-3 font-mono-num text-sm text-white"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={() => setUsedFirstFreeExit((v) => !v)}
                      className={`w-full min-h-[42px] px-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                        usedFirstFreeExit
                          ? 'border-rose-400/40 bg-rose-950/60 text-rose-200'
                          : 'border-teal-300/35 bg-teal-950/40 text-teal-200'
                      }`}
                    >
                      {usedFirstFreeExit ? 'İlk Hak Kullanıldı' : 'İlk Hak Açık'}
                    </button>
                  </div>
                </div>
                <div className="rounded-xl border border-white/12 bg-[#050a18] p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-200">
                    <ShieldAlert
                      className={`w-4 h-4 shrink-0 ${
                        exitCalc.isFree ? 'text-teal-300' : 'text-amber-300'
                      }`}
                    />
                    <span>{exitCalc.reason}</span>
                  </div>
                  <div className="font-mono-num text-base font-bold text-amber-300">
                    ${formatUsd(exitCalc.clampedFeeUsd)} ({formatNum(exitCalc.feeInCoins)} Jeton)
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
