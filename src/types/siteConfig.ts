export interface CoinDealerItem {
  id: string;
  name: string;
  funupId: string;
  phone: string;
  whatsappDigits: string;
  azerbaijanAvailable: boolean;
  avatarUrl?: string;
  note?: string;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  content: string;
  tag: string;
  pinned: boolean;
  dateLabel: string;
  createdAtMs: number;
}

export type PolicySlideCategory = 'general' | 'income' | 'membership' | 'ban';

export interface PolicySlideItem {
  pageNumber: number;
  imageUrl: string;
  title: string;
  category: PolicySlideCategory;
  summary: string;
  highlights: string[];
}

export interface CustomPolicyRule {
  id: string;
  title: string;
  detail: string;
  category: PolicySlideCategory;
}

export interface AiBotProfile {
  id: string;
  name: string;
  role: string;
  specialty: string;
  greeting: string;
  accentHex: string;
  badgeText: string;
}

export interface HomeFeatureCard {
  id: string;
  title: string;
  description: string;
  targetSection: 'duyurular' | 'coins-bank' | 'policeler' | 'yapay-zeka';
}

export type Top5CatalogKey = 'ajans' | 'aile' | 'destekci' | 'yayinci';

export interface Top5Entry {
  id: string;
  rank: number;
  name: string;
  avatarUrl: string;
  subtitle?: string;
  score?: string;
}

export interface CustomSiteBlock {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  buttonLabel: string;
  targetSection: 'ana-sayfa' | 'duyurular' | 'coins-bank' | 'policeler' | 'yapay-zeka';
  externalUrl?: string;
  visible: boolean;
}

export interface VisibleSectionsConfig {
  countdown: boolean;
  ticker: boolean;
  top5: boolean;
  duyurular: boolean;
  coinsBank: boolean;
  policeler: boolean;
  yapayZeka: boolean;
}

export interface SiteConfig {
  home: {
    brandBadge: string;
    heroTitle: string;
    heroSubtitle: string;
    heroDescription: string;
    countdownLabel: string;
    tickerText: string;
    spotlightTitle: string;
    spotlightSubtitle: string;
    featureCards: HomeFeatureCard[];
    footerText: string;
    top5Heading: string;
    top5Catalogs: Record<Top5CatalogKey, Top5Entry[]>;
    customBlocks: CustomSiteBlock[];
  };
  visibleSections: VisibleSectionsConfig;
  coinsBank: {
    heroTitle: string;
    heroSubtitle: string;
    badgePrimary: string;
    badgeSecondary: string;
    helperNote: string;
    securityTitle: string;
    securityDescription: string;
    socialHandle: string;
    websiteUrl: string;
    dealers: CoinDealerItem[];
    rates: {
      diamondsPerUsd: number;
      exitFeeCoinsPerUsd: number;
      exitConvertCoinsPerUsd: number;
      coinsPerMicRank: number;
    };
  };
  announcements: AnnouncementItem[];
  policySettings: {
    pageTitle: string;
    pageSubtitle: string;
    pageDescription: string;
    lockTitle: string;
    lockDescription: string;
    customAdminNote: string;
    accentColor: 'gold' | 'teal' | 'crimson' | 'emerald';
    showCalculator: boolean;
    customRules: CustomPolicyRule[];
    slides: PolicySlideItem[];
  };
  aiBots: {
    heading: string;
    subtitle: string;
    extraKnowledge: string;
    bots: AiBotProfile[];
  };
  updatedAtMs: number;
}
