import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ArrowRight,
  Bot,
  Coins,
  FileText,
  Home,
  LogIn,
  LogOut,
  Megaphone,
  Plus,
  Settings2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isAdminEmail,
  OperationType,
} from './lib/firebase';
import { ProcessedPoster } from './lib/imageUtils';
import { uploadAdminMedia } from './lib/mediaUpload';
import { STARTER_BANNERS } from './lib/starterBanners';
import { ONE_DAY_MS } from './lib/timeUtils';
import { DEFAULT_SITE_CONFIG } from './data/defaultSiteConfig';
import { BannerFilter, BannerItem } from './types/banner';
import { SiteConfig } from './types/siteConfig';
import { AddBannerModal } from './components/AddBannerModal';
import { AdminAuthModal, AuthStatusInfo } from './components/AdminAuthModal';
import { AdminPanelView } from './components/AdminPanelView';
import { AiSupportView } from './components/AiSupportView';
import { AnnouncementsView } from './components/AnnouncementsView';
import { CoinsBankView } from './components/CoinsBankView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FestiveCardOverlay } from './components/FestiveDecor';
import { FunupHolidayLogo } from './components/FunupHolidayLogo';
import { NewYearCountdown } from './components/NewYearCountdown';
import { NewYearScene3D } from './components/NewYearScene3D';
import { PoliciesView } from './components/PoliciesView';
import { PosterDetailPage } from './components/PosterDetailPage';
import { Top5Showcase } from './components/Top5Showcase';

const DISMISSED_STARTERS_KEY = 'funup_ny_dismissed_starters_v1';

type AppSection = 'ana-sayfa' | 'duyurular' | 'coins-bank' | 'policeler' | 'yapay-zeka' | 'yonetim';

interface PublicSiteConfigResponse {
  home: SiteConfig['home'];
  visibleSections: SiteConfig['visibleSections'];
  coinsBank: SiteConfig['coinsBank'];
  announcements: SiteConfig['announcements'];
  hiddenBannerIds?: string[];
  policyMeta: {
    pageTitle: string;
    pageSubtitle: string;
    pageDescription: string;
    lockTitle: string;
    lockDescription: string;
    slideCount: number;
  };
  aiBots: SiteConfig['aiBots'];
  updatedAtMs: number;
}

function parseHashRoute(): {
  section: AppSection;
  bannerId: string | null;
  isAdminRoute: boolean;
} {
  const hash = window.location.hash || '';
  if (hash === '#/yonetim') {
    return { section: 'yonetim', bannerId: null, isAdminRoute: true };
  }
  if (hash === '#/duyurular') {
    return { section: 'duyurular', bannerId: null, isAdminRoute: false };
  }
  if (hash === '#/coins-bank') {
    return { section: 'coins-bank', bannerId: null, isAdminRoute: false };
  }
  if (hash === '#/policeler') {
    return { section: 'policeler', bannerId: null, isAdminRoute: false };
  }
  if (hash === '#/yapay-zeka') {
    return { section: 'yapay-zeka', bannerId: null, isAdminRoute: false };
  }
  const match = hash.match(/^#\/afis\/([a-zA-Z0-9_-]+)$/);
  if (match) {
    return { section: 'duyurular', bannerId: match[1], isAdminRoute: false };
  }
  return { section: 'ana-sayfa', bannerId: null, isAdminRoute: false };
}

function readDismissedStarters(): string[] {
  try {
    const raw = localStorage.getItem(DISMISSED_STARTERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function FunupPlatformApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // In-memory security tokens & cached policy payload (never stored in localStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [policyToken, setPolicyToken] = useState<string | null>(null);
  const [cachedPolicySettings, setCachedPolicySettings] = useState<SiteConfig['policySettings'] | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatusInfo>({
    adminConfigured: true,
    policyConfigured: true,
    expectedUsername: 'funup_admin',
  });

  const [siteConfig, setSiteConfig] = useState<PublicSiteConfigResponse>(() => ({
    home: DEFAULT_SITE_CONFIG.home,
    visibleSections: DEFAULT_SITE_CONFIG.visibleSections,
    coinsBank: DEFAULT_SITE_CONFIG.coinsBank,
    announcements: DEFAULT_SITE_CONFIG.announcements,
    hiddenBannerIds: [],
    policyMeta: {
      pageTitle: DEFAULT_SITE_CONFIG.policySettings.pageTitle,
      pageSubtitle: DEFAULT_SITE_CONFIG.policySettings.pageSubtitle,
      pageDescription: DEFAULT_SITE_CONFIG.policySettings.pageDescription,
      lockTitle: DEFAULT_SITE_CONFIG.policySettings.lockTitle,
      lockDescription: DEFAULT_SITE_CONFIG.policySettings.lockDescription,
      slideCount: DEFAULT_SITE_CONFIG.policySettings.slides.length,
    },
    aiBots: DEFAULT_SITE_CONFIG.aiBots,
    updatedAtMs: DEFAULT_SITE_CONFIG.updatedAtMs,
  }));

  const [firestoreBanners, setFirestoreBanners] = useState<BannerItem[]>([]);
  const [serverBanners, setServerBanners] = useState<BannerItem[]>([]);
  const [bannersLoading, setBannersLoading] = useState(true);
  const [dismissedStarterIds, setDismissedStarterIds] = useState<string[]>(() =>
    readDismissedStarters(),
  );

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [filter, setFilter] = useState<BannerFilter>('all');

  const initialRoute = parseHashRoute();
  const [activeSection, setActiveSection] = useState<AppSection>(initialRoute.section);
  const [selectedBannerId, setSelectedBannerId] = useState<string | null>(initialRoute.bannerId);

  const [fullPosterUrl, setFullPosterUrl] = useState<string>('');
  const [loadingFullPoster, setLoadingFullPoster] = useState(false);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const musicAudioRef = useRef<HTMLAudioElement | null>(null);

  const cleanedExpiredIdsRef = useRef<Set<string>>(new Set());
  const isGoogleAdmin = Boolean(user?.emailVerified && isAdminEmail(user.email));
  const isAdmin = Boolean(isGoogleAdmin || adminToken);

  // Persistent looping Christmas background music at gentle 15% volume (30% quieter)
  useEffect(() => {
    const audio = musicAudioRef.current;
    if (!audio) return;
    audio.volume = 0.15;
    audio.loop = true;

    let unlockCleanup: (() => void) | null = null;

    if (musicEnabled) {
      const attemptPlay = () => {
        audio.volume = 0.15;
        return audio.play();
      };

      const p = attemptPlay();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          const onFirstInteraction = () => {
            if (!musicEnabled) return;
            void attemptPlay().catch(() => {
              // Ignore if user explicitly muted or browser denies audio
            });
            window.removeEventListener('pointerdown', onFirstInteraction);
            window.removeEventListener('keydown', onFirstInteraction);
          };
          window.addEventListener('pointerdown', onFirstInteraction, { once: true });
          window.addEventListener('keydown', onFirstInteraction, { once: true });
          unlockCleanup = () => {
            window.removeEventListener('pointerdown', onFirstInteraction);
            window.removeEventListener('keydown', onFirstInteraction);
          };
        });
      }
    } else {
      audio.pause();
    }

    return () => {
      unlockCleanup?.();
    };
  }, [musicEnabled]);

  const refreshAuthStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/status');
      if (res.ok) {
        const data = (await res.json()) as AuthStatusInfo;
        setAuthStatus(data);
      }
    } catch {
      // ignore offline probe
    }
  }, []);

  const refreshSiteConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/site-config');
      if (res.ok) {
        const data = (await res.json()) as PublicSiteConfigResponse;
        setSiteConfig(data);
      }
    } catch {
      // keep fallback config
    }
  }, []);

  const refreshServerBanners = useCallback(async () => {
    try {
      const res = await fetch('/api/banners');
      if (res.ok) {
        const data = (await res.json()) as BannerItem[];
        setServerBanners(Array.isArray(data) ? data : []);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void refreshAuthStatus();
    void refreshSiteConfig();
    void refreshServerBanners();
  }, [refreshAuthStatus, refreshSiteConfig, refreshServerBanners]);

  // Check banner expiry every 30 seconds without causing 1-second full-app re-renders
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  // Auth subscription: enforce admin-only Google session + exchange token for backend management
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      if (nextUser && (!nextUser.emailVerified || !isAdminEmail(nextUser.email))) {
        await signOut(auth);
        setUser(null);
      } else if (nextUser) {
        setUser(nextUser);
        try {
          const idToken = await nextUser.getIdToken();
          const res = await fetch('/api/admin/firebase-exchange', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken }),
          });
          if (res.ok) {
            const data = (await res.json()) as { adminToken?: string };
            if (data.adminToken) setAdminToken(data.adminToken);
          }
        } catch {
          // ignore exchange failure
        }
      } else {
        setUser(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Hash navigation sync
  useEffect(() => {
    const onHashChange = () => {
      const route = parseHashRoute();
      setActiveSection(route.section);
      setSelectedBannerId(route.bannerId);
      if (route.isAdminRoute && !isAdmin) {
        setAdminModalOpen(true);
      }
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [isAdmin]);

  // Open admin auth modal on initial #/yonetim visit if not logged in
  useEffect(() => {
    if (authReady && activeSection === 'yonetim' && !isAdmin) {
      setAdminModalOpen(true);
    }
  }, [authReady, activeSection, isAdmin]);

  // Public Firestore listener
  useEffect(() => {
    const bannersQuery = query(
      collection(db, 'banners'),
      where('isPublic', '==', true),
      limit(50),
    );
    const unsub = onSnapshot(
      bannersQuery,
      (snapshot) => {
        const loaded: BannerItem[] = [];
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          const createdTs = d.createdAt?.toMillis ? d.createdAt.toMillis() : Date.now();
          loaded.push({
            id: docSnap.id,
            title: String(d.title || ''),
            description: String(d.description || ''),
            imageUrl: String(d.imageUrl || ''),
            aspectWidth: Number(d.aspectWidth) || 1,
            aspectHeight: Number(d.aspectHeight) || 1,
            fileName: String(d.fileName || 'funup-afis.jpg'),
            authorId: String(d.authorId || ''),
            isPublic: Boolean(d.isPublic),
            expiresAtMs: Number(d.expiresAtMs) || 0,
            deleteAtMs: Number(d.deleteAtMs) || 0,
            createdAtMs: createdTs,
            isStarter: false,
          });
        });
        setFirestoreBanners(loaded);
        setBannersLoading(false);
      },
      (error) => {
        setBannersLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'banners');
      },
    );
    return unsub;
  }, []);

  // Automatic 24-hour post-expiry cleanup in Firestore when Google admin is signed in
  useEffect(() => {
    if (!authReady || !isGoogleAdmin) return;

    const toPurge = firestoreBanners.filter((b) => {
      if (nowMs < b.deleteAtMs) return false;
      if (cleanedExpiredIdsRef.current.has(b.id)) return false;
      return true;
    });

    if (toPurge.length === 0) return;
    toPurge.forEach((b) => cleanedExpiredIdsRef.current.add(b.id));

    const runCleanup = async () => {
      const liveUser = auth.currentUser;
      if (!liveUser || !liveUser.emailVerified || !isAdminEmail(liveUser.email)) return;
      const batch = writeBatch(db);
      toPurge.forEach((b) => {
        batch.delete(doc(db, 'bannerAssets', b.id));
        batch.delete(doc(db, 'banners', b.id));
      });
      try {
        await batch.commit();
      } catch {
        // ignore cleanup skip
      }
    };
    void runCleanup();
  }, [authReady, isGoogleAdmin, firestoreBanners, nowMs]);

  const visibleBanners = useMemo(() => {
    const hiddenSet = new Set(siteConfig.hiddenBannerIds || []);
    const activeStarters = STARTER_BANNERS.filter(
      (s) => !dismissedStarterIds.includes(s.id) && !hiddenSet.has(s.id) && nowMs < s.deleteAtMs,
    );
    const activeFirestore = firestoreBanners.filter(
      (b) => !hiddenSet.has(b.id) && nowMs < b.deleteAtMs,
    );
    const activeServer = serverBanners.filter(
      (b) => !hiddenSet.has(b.id) && nowMs < b.deleteAtMs,
    );

    const combined = [...activeServer, ...activeFirestore, ...activeStarters];
    combined.sort((a, b) => {
      const aExpired = nowMs >= a.expiresAtMs;
      const bExpired = nowMs >= b.expiresAtMs;
      if (aExpired !== bExpired) return aExpired ? 1 : -1;
      return b.createdAtMs - a.createdAtMs;
    });
    return combined;
  }, [firestoreBanners, serverBanners, dismissedStarterIds, siteConfig.hiddenBannerIds, nowMs]);

  const selectedBanner = useMemo(
    () => visibleBanners.find((b) => b.id === selectedBannerId) || null,
    [visibleBanners, selectedBannerId],
  );

  useEffect(() => {
    if (selectedBannerId && !bannersLoading && !selectedBanner) {
      window.location.hash = '#/duyurular';
      setSelectedBannerId(null);
      setActionNotice('Bu banner 24 saatlik süresini tamamladığı için otomatik kaldırıldı.');
    }
  }, [selectedBannerId, bannersLoading, selectedBanner]);

  useEffect(() => {
    if (!selectedBanner) {
      setFullPosterUrl('');
      setLoadingFullPoster(false);
      return;
    }

    if (selectedBanner.isStarter || selectedBanner.isServerManaged) {
      setFullPosterUrl(selectedBanner.starterFullImageUrl || selectedBanner.imageUrl);
      setLoadingFullPoster(false);
      return;
    }

    let cancelled = false;
    setLoadingFullPoster(true);
    setFullPosterUrl('');

    const fetchAsset = async () => {
      try {
        const snap = await getDoc(doc(db, 'bannerAssets', selectedBanner.id));
        if (!cancelled) {
          if (snap.exists()) {
            const data = snap.data();
            setFullPosterUrl(String(data.posterDataUrl || selectedBanner.imageUrl));
          } else {
            setFullPosterUrl(selectedBanner.imageUrl);
          }
          setLoadingFullPoster(false);
        }
      } catch {
        if (!cancelled) {
          setFullPosterUrl(selectedBanner.imageUrl);
          setLoadingFullPoster(false);
        }
      }
    };
    void fetchAsset();

    return () => {
      cancelled = true;
    };
  }, [selectedBanner]);

  const navigateSection = useCallback(
    (section: AppSection) => {
      setSelectedBannerId(null);
      setActiveSection(section);
      window.location.hash = section === 'ana-sayfa' ? '' : `#/${section}`;
      if (section === 'yonetim' && !isAdmin) {
        setAdminModalOpen(true);
      }
      window.scrollTo(0, 0);
    },
    [isAdmin],
  );

  const handleGoogleSignIn = useCallback(async () => {
    const result = await signInWithPopup(auth, googleProvider);
    const signedUser = result.user;
    if (!signedUser.emailVerified || !isAdminEmail(signedUser.email)) {
      await signOut(auth);
      throw new Error('Bu alan yalnızca yetkili FUNUP yönetici Gmail hesabına açıktır.');
    }
    const idToken = await signedUser.getIdToken();
    const res = await fetch('/api/admin/firebase-exchange', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    const data = (await res.json()) as { adminToken?: string; error?: string };
    if (!res.ok || !data.adminToken) {
      throw new Error(data.error || 'Sunucu yönetici oturumu açılamadı.');
    }
    setAdminToken(data.adminToken);
    setActiveSection('yonetim');
    window.location.hash = '#/yonetim';
    setActionNotice('Yönetici modu aktif: Yönetim Paneli açıldı.');
    window.setTimeout(() => setActionNotice(null), 3500);
  }, []);

  const handleCredentialsLogin = useCallback(async (username: string, password: string) => {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const data = (await res.json()) as { adminToken?: string; error?: string };
    if (!res.ok || !data.adminToken) {
      throw new Error(data.error || 'Kullanıcı adı veya şifre hatalı.');
    }
    setAdminToken(data.adminToken);
    setActiveSection('yonetim');
    window.location.hash = '#/yonetim';
    setActionNotice('funup_admin girişi doğrulandı. Tüm güncellemeler aktif.');
    window.setTimeout(() => setActionNotice(null), 3500);
  }, []);

  const handleBootstrapAdmin = useCallback(
    async (username: string, password: string, policyPasscode: string) => {
      const res = await fetch('/api/admin/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, policyPasscode }),
      });
      const data = (await res.json()) as { adminToken?: string; error?: string };
      if (!res.ok || !data.adminToken) {
        throw new Error(data.error || 'İlk kurulum tamamlanamadı.');
      }
      setAdminToken(data.adminToken);
      await refreshAuthStatus();
      setActiveSection('yonetim');
      window.location.hash = '#/yonetim';
      setActionNotice('İlk kurulum tamamlandı! Yönetim Paneli ve Poliçe şifresi aktif.');
      window.setTimeout(() => setActionNotice(null), 4000);
    },
    [refreshAuthStatus],
  );

  const handleSignOut = useCallback(async () => {
    await signOut(auth);
    setAdminToken(null);
    setAddModalOpen(false);
    if (activeSection === 'yonetim') {
      navigateSection('ana-sayfa');
    }
  }, [activeSection, navigateSection]);

  const handleOpenBanner = useCallback((banner: BannerItem) => {
    window.location.hash = `#/afis/${banner.id}`;
    setSelectedBannerId(banner.id);
    window.scrollTo(0, 0);
  }, []);

  const handleBackToAnnouncements = useCallback(() => {
    window.location.hash = '#/duyurular';
    setSelectedBannerId(null);
    setActiveSection('duyurular');
    window.scrollTo(0, 0);
  }, []);

  const handleCreateBanner = useCallback(
    async (payload: {
      title: string;
      description: string;
      expiresAtMs: number;
      poster: ProcessedPoster;
    }) => {
      const currentUser = auth.currentUser;
      if (currentUser && currentUser.emailVerified && isAdminEmail(currentUser.email)) {
        const bannerId = `funup_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const deleteAtMs = payload.expiresAtMs + ONE_DAY_MS;

        const batch = writeBatch(db);

        batch.set(doc(db, 'banners', bannerId), {
          title: payload.title,
          description: payload.description,
          imageUrl: payload.poster.thumbnailDataUrl,
          aspectWidth: payload.poster.aspectWidth,
          aspectHeight: payload.poster.aspectHeight,
          fileName: payload.poster.fileName,
          authorId: currentUser.uid,
          isPublic: true,
          expiresAtMs: payload.expiresAtMs,
          deleteAtMs,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        batch.set(doc(db, 'bannerAssets', bannerId), {
          bannerId,
          authorId: currentUser.uid,
          posterDataUrl: payload.poster.posterDataUrl,
          fileName: payload.poster.fileName,
          createdAt: serverTimestamp(),
        });

        await batch.commit();
      } else if (adminToken) {
        const [thumbUp, posterUp] = await Promise.all([
          uploadAdminMedia(
            payload.poster.thumbnailDataUrl,
            `thumb_${payload.poster.fileName}`,
            adminToken,
          ),
          uploadAdminMedia(
            payload.poster.rawFile || payload.poster.posterDataUrl,
            payload.poster.rawFile?.name || payload.poster.fileName,
            adminToken,
          ),
        ]);

        const res = await fetch('/api/banners', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            title: payload.title,
            description: payload.description,
            imageUrl: thumbUp.url,
            posterDataUrl: posterUp.url,
            aspectWidth: payload.poster.aspectWidth,
            aspectHeight: payload.poster.aspectHeight,
            fileName: payload.poster.fileName,
            expiresAtMs: payload.expiresAtMs,
          }),
        });
        if (!res.ok) {
          throw new Error('Banner sunucuya kaydedilemedi.');
        }
        await refreshServerBanners();
      } else {
        throw new Error('Banner ekleme yetkisi yalnızca FUNUP yöneticisine aittir.');
      }

      setActionNotice('Yeni FUNUP Türkiye bannerı Duyurular bölümünde yayınlandı.');
      window.setTimeout(() => setActionNotice(null), 3500);
    },
    [adminToken, refreshServerBanners],
  );

  const handleDeleteBanner = useCallback(
    async (banner: BannerItem) => {
      if (!isAdmin) return;

      if (banner.isStarter) {
        const next = [...dismissedStarterIds, banner.id];
        setDismissedStarterIds(next);
        try {
          localStorage.setItem(DISMISSED_STARTERS_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        if (selectedBannerId === banner.id) handleBackToAnnouncements();
        return;
      }

      if (banner.isServerManaged && adminToken) {
        await fetch(`/api/banners/${encodeURIComponent(banner.id)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${adminToken}` },
        });
        await refreshServerBanners();
        if (selectedBannerId === banner.id) handleBackToAnnouncements();
        setActionNotice('Banner kaldırıldı.');
        window.setTimeout(() => setActionNotice(null), 3000);
        return;
      }

      const hideOnServer = async () => {
        if (!adminToken) return false;
        const res = await fetch('/api/admin/banners/hide', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ id: banner.id }),
        });
        if (!res.ok) return false;
        const data = (await res.json()) as { hiddenBannerIds?: string[] };
        setSiteConfig((prev) => ({
          ...prev,
          hiddenBannerIds: data.hiddenBannerIds || [...(prev.hiddenBannerIds || []), banner.id],
        }));
        return true;
      };

      const liveUser = auth.currentUser;
      const hasGoogleAdmin = Boolean(liveUser?.emailVerified && isAdminEmail(liveUser.email));

      if (hasGoogleAdmin) {
        const batch = writeBatch(db);
        batch.delete(doc(db, 'bannerAssets', banner.id));
        batch.delete(doc(db, 'banners', banner.id));
        try {
          await batch.commit();
          if (selectedBannerId === banner.id) handleBackToAnnouncements();
          setActionNotice('Banner kaldırıldı.');
          window.setTimeout(() => setActionNotice(null), 3000);
          return;
        } catch {
          // Fall back cleanly to server-side hide if adminToken is available
          if (await hideOnServer()) {
            if (selectedBannerId === banner.id) handleBackToAnnouncements();
            setActionNotice('Banner yayından kaldırıldı.');
            window.setTimeout(() => setActionNotice(null), 3000);
            return;
          }
          setActionNotice('Banner kaldırılırken yetki doğrulanamadı. Lütfen Google ile tekrar giriş yapın.');
          window.setTimeout(() => setActionNotice(null), 4000);
          return;
        }
      }

      // Logged in via funup_admin credentials without Google Firebase Auth session:
      // hide the banner on the server so it disappears immediately for everyone without an unauthorized Firestore delete.
      if (await hideOnServer()) {
        if (selectedBannerId === banner.id) handleBackToAnnouncements();
        setActionNotice('Banner yayından kaldırıldı.');
        window.setTimeout(() => setActionNotice(null), 3000);
        return;
      }

      setActionNotice('Bu bannerı silmek için Google yönetici hesabınızla giriş yapın.');
      window.setTimeout(() => setActionNotice(null), 4000);
    },
    [isAdmin, dismissedStarterIds, selectedBannerId, handleBackToAnnouncements, adminToken, refreshServerBanners],
  );

  const handleSiteConfigUpdated = useCallback(
    (nextFullConfig: SiteConfig) => {
      setCachedPolicySettings(nextFullConfig.policySettings);
      setSiteConfig((prev) => ({
        home: nextFullConfig.home,
        visibleSections: nextFullConfig.visibleSections,
        coinsBank: nextFullConfig.coinsBank,
        announcements: nextFullConfig.announcements,
        hiddenBannerIds: prev.hiddenBannerIds || [],
        policyMeta: {
          pageTitle: nextFullConfig.policySettings.pageTitle,
          pageSubtitle: nextFullConfig.policySettings.pageSubtitle,
          pageDescription: nextFullConfig.policySettings.pageDescription,
          lockTitle: nextFullConfig.policySettings.lockTitle,
          lockDescription: nextFullConfig.policySettings.lockDescription,
          slideCount: nextFullConfig.policySettings.slides.length,
        },
        aiBots: nextFullConfig.aiBots,
        updatedAtMs: nextFullConfig.updatedAtMs,
      }));
    },
    [],
  );

  const vis = siteConfig.visibleSections;
  const isFullScreenAi = !selectedBanner && activeSection === 'yapay-zeka';

  const navItems: { id: AppSection; label: string }[] = [
    { id: 'ana-sayfa' as const, label: 'FUNUP Türkiye' },
    ...(vis.duyurular ? [{ id: 'duyurular' as const, label: 'Duyurular' }] : []),
    ...(vis.coinsBank ? [{ id: 'coins-bank' as const, label: 'Coins Bank' }] : []),
    ...(vis.policeler ? [{ id: 'policeler' as const, label: 'Poliçeler' }] : []),
    ...(vis.yapayZeka ? [{ id: 'yapay-zeka' as const, label: 'Destek' }] : []),
  ];

  const mobileTabs = [
    { id: 'ana-sayfa' as const, label: 'Ana Sayfa', icon: Home, show: true },
    { id: 'duyurular' as const, label: 'Duyurular', icon: Megaphone, show: vis.duyurular },
    { id: 'coins-bank' as const, label: 'Coin Bayi', icon: Coins, show: vis.coinsBank },
    { id: 'policeler' as const, label: 'Poliçeler', icon: FileText, show: vis.policeler },
    { id: 'yapay-zeka' as const, label: 'Destek', icon: Bot, show: vis.yapayZeka },
  ].filter((t) => t.show);

  const activeCustomBlocks = (siteConfig.home.customBlocks || []).filter((b) => b.visible);

  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-hidden text-slate-100">
      {/* Persistent Top-Level Background Christmas Music (15% gentle volume, continues across pages) */}
      <audio
        ref={musicAudioRef}
        src="/assets/aistudio/atlasaudio-christmas-background-635588_efce678b.mp3"
        loop
        preload="auto"
        className="hidden"
      />

      {/* Live Animated 3D New Year Tree & Winter World (paused while full-screen AI chat covers screen) */}
      <NewYearScene3D paused={isFullScreenAi} />

      {/* Top Header (hidden during full-screen AI chat for max keyboard room) */}
      {!isFullScreenAi && (
        <header className="sticky top-0 z-30 h-14 sm:h-16 border-b border-white/12 bg-[#030712]/92 px-3 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto h-full flex items-center justify-between gap-3">
            {/* Zone 1: FUNUP Logo with Cleanly Perched Santa Hat + Wordmark */}
            <div className="flex items-center gap-2.5 shrink-0">
              <FunupHolidayLogo
                size="sm"
                onClick={() => navigateSection('ana-sayfa')}
                onSecretAdminTrigger={() => {
                  if (!isAdmin) {
                    setAdminModalOpen(true);
                  } else {
                    navigateSection('yonetim');
                  }
                }}
              />
              <button
                type="button"
                onClick={() => navigateSection('ana-sayfa')}
                className="font-display ny-title-3d text-base sm:text-xl font-bold tracking-wide whitespace-nowrap shrink-0 cursor-pointer"
              >
                FUNUP TÜRKİYE
              </button>
            </div>

            {/* Zone 2: Single-line Navigation Links (Desktop) */}
            <nav
              aria-label="Ana menü"
              className="hidden lg:flex items-center gap-6 text-sm font-medium"
            >
              {navItems.map((item) => {
                const isCurrent = !selectedBanner && activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateSection(item.id)}
                    className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                      isCurrent
                        ? 'text-amber-200 border-amber-300'
                        : 'text-slate-300 border-transparent hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => navigateSection('yonetim')}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                    activeSection === 'yonetim'
                      ? 'text-teal-200 border-teal-300'
                      : 'text-teal-300/80 border-transparent hover:text-teal-200'
                  }`}
                >
                  Yönetim Paneli
                </button>
              )}
            </nav>

            {/* Zone 3: Music toggle + Login / Admin actions */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setMusicEnabled((v) => !v)}
                aria-label={musicEnabled ? 'Müziği kapat' : 'Müziği aç'}
                title={musicEnabled ? 'Müziği Kapat' : 'Müziği Aç'}
                className="h-10 w-10 flex items-center justify-center rounded-xl border border-white/14 bg-[#081022]/85 text-slate-200 hover:border-teal-300/50 transition-colors cursor-pointer"
              >
                {musicEnabled ? (
                  <Volume2 className="w-4 h-4 text-teal-300" />
                ) : (
                  <VolumeX className="w-4 h-4 text-slate-400" />
                )}
              </button>

              {!isAdmin ? (
                <button
                  type="button"
                  onClick={() => setAdminModalOpen(true)}
                  className="h-10 px-3 rounded-xl border border-amber-300/35 bg-[#081022]/85 text-amber-200 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 hover:border-amber-300/75 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogIn className="w-4 h-4 text-amber-300" />
                  <span>Login</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => navigateSection('yonetim')}
                    aria-label="Yönetim Paneli"
                    className="lg:hidden h-10 w-10 flex items-center justify-center rounded-xl border border-teal-300/35 bg-[#081628] text-teal-200 cursor-pointer"
                  >
                    <Settings2 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setAddModalOpen(true)}
                    className="h-10 px-3 sm:px-4 rounded-xl bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-300 text-slate-950 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 shadow-[0_6px_20px_rgba(251,191,36,0.3)] hover:brightness-105 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span className="hidden sm:inline">Banner Ekle</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    aria-label="Yönetici çıkış yap"
                    title="Yönetici Oturumunu Kapat"
                    className="h-10 w-10 flex items-center justify-center rounded-xl border border-white/14 bg-[#081022] text-slate-300 hover:text-white hover:border-rose-400/40 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>
        </header>
      )}

      {/* Notification Banner */}
      {!isFullScreenAi && actionNotice && (
        <div className="relative z-20 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-3">
          <div className="rounded-xl border border-teal-300/35 bg-[#081628]/88 backdrop-blur-md px-4 py-2.5 text-xs sm:text-sm text-teal-100 flex items-center justify-between gap-3">
            <span>{actionNotice}</span>
            <button
              type="button"
              onClick={() => setActionNotice(null)}
              className="text-xs font-semibold text-teal-300 hover:text-white cursor-pointer"
            >
              Kapat
            </button>
          </div>
        </div>
      )}

      {/* VIEW ROUTER */}
      {selectedBanner ? (
        <main>
          <PosterDetailPage
            banner={selectedBanner}
            fullPosterUrl={fullPosterUrl}
            loadingFullPoster={loadingFullPoster}
            nowMs={nowMs}
            canDelete={isAdmin}
            onBackHome={handleBackToAnnouncements}
            onDelete={(b) => void handleDeleteBanner(b)}
          />
        </main>
      ) : activeSection === 'duyurular' ? (
        <main>
          <AnnouncementsView
            announcements={siteConfig.announcements}
            banners={visibleBanners}
            bannersLoading={bannersLoading}
            filter={filter}
            nowMs={nowMs}
            isAdmin={isAdmin}
            onFilterChange={setFilter}
            onOpenBanner={handleOpenBanner}
            onDeleteBanner={(b) => void handleDeleteBanner(b)}
            onOpenAddBanner={() => setAddModalOpen(true)}
            onOpenAdminPanel={() => navigateSection('yonetim')}
          />
        </main>
      ) : activeSection === 'coins-bank' ? (
        <main>
          <CoinsBankView coinsBankConfig={siteConfig.coinsBank} />
        </main>
      ) : activeSection === 'policeler' ? (
        <main>
          <PoliciesView
            policyMeta={siteConfig.policyMeta}
            policyConfigured={authStatus.policyConfigured}
            policyToken={policyToken}
            adminToken={adminToken}
            cachedPolicySettings={cachedPolicySettings}
            onPolicySettingsLoaded={(settings) => setCachedPolicySettings(settings)}
            onUnlockSuccess={(token, settings) => {
              setPolicyToken(token);
              setCachedPolicySettings(settings);
            }}
            onOpenAdminLogin={() => setAdminModalOpen(true)}
          />
        </main>
      ) : activeSection === 'yapay-zeka' ? (
        <main>
          <AiSupportView
            aiBotsConfig={siteConfig.aiBots}
            onBack={() => navigateSection('ana-sayfa')}
          />
        </main>
      ) : activeSection === 'yonetim' && adminToken ? (
        <main>
          <AdminPanelView
            adminToken={adminToken}
            banners={visibleBanners}
            onSiteConfigUpdated={handleSiteConfigUpdated}
            onOpenAddBanner={() => setAddModalOpen(true)}
            onDeleteBanner={(b) => void handleDeleteBanner(b)}
          />
        </main>
      ) : (
        /* HOME PAGE: CLEAN FUNUP TÜRKİYE + SADECE TOP 5 LİSTESİ */
        <main className="relative z-10 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-5 sm:pt-8 pb-24 md:pb-14 space-y-6">
          {/* Optional Ticker Strip */}
          {vis.ticker && siteConfig.home.tickerText && (
            <button
              type="button"
              onClick={() => navigateSection('duyurular')}
              className="w-full rounded-2xl border border-amber-300/30 bg-[#081226]/90 px-3.5 py-2.5 text-left flex items-center justify-between gap-2 hover:border-amber-300/55 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Megaphone className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="text-xs sm:text-sm font-medium text-amber-100 truncate">
                  {siteConfig.home.tickerText}
                </span>
              </div>
              <ArrowRight className="w-4 h-4 text-teal-300 shrink-0" />
            </button>
          )}

          {/* Clean Compact Hero + Optional New Year Countdown */}
          <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-white/12">
            <div className="animate-hero-breath flex items-center gap-3.5">
              <FunupHolidayLogo
                size="lg"
                onSecretAdminTrigger={() => {
                  if (!isAdmin) {
                    setAdminModalOpen(true);
                  } else {
                    navigateSection('yonetim');
                  }
                }}
              />
              <div>
                <p className="ny-subtitle-3d text-xs font-semibold tracking-wide">
                  {siteConfig.home.heroSubtitle}
                </p>
                <h1 className="font-display ny-title-3d text-2xl sm:text-4xl font-extrabold leading-[1.1] mt-0.5">
                  {siteConfig.home.heroTitle}
                </h1>
              </div>
            </div>

            {vis.countdown && <NewYearCountdown label={siteConfig.home.countdownLabel} />}
          </section>

          {/* ONLY TOP 5 LIST ON HOMEPAGE (AJANS · AİLE · DESTEKÇİ · YAYINCI) */}
          {vis.top5 && (
            <Top5Showcase
              heading={siteConfig.home.top5Heading || 'Zirvedekiler · TOP 5'}
              catalogs={siteConfig.home.top5Catalogs}
            />
          )}

          {/* Admin-Added Custom Blocks (if any) */}
          {activeCustomBlocks.length > 0 && (
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeCustomBlocks.map((block) => (
                <div
                  key={block.id}
                  className="ny-festive-card rounded-2xl border border-white/16 bg-[#071024]/92 p-4 pt-6 flex flex-col justify-between gap-3"
                >
                  <FestiveCardOverlay variant="teal" compact />
                  <div className="relative z-10">
                    {block.badge && (
                      <span className="text-[11px] font-bold text-teal-300">{block.badge}</span>
                    )}
                    <h3 className="text-base font-bold text-white mt-0.5">{block.title}</h3>
                    {block.subtitle && (
                      <p className="text-xs text-slate-300 mt-1">{block.subtitle}</p>
                    )}
                  </div>
                  {block.buttonLabel && (
                    <button
                      type="button"
                      onClick={() => {
                        if (block.externalUrl && /^https?:\/\//i.test(block.externalUrl)) {
                          window.open(block.externalUrl, '_blank', 'noopener,noreferrer');
                        } else {
                          navigateSection(block.targetSection);
                        }
                      }}
                      className="relative z-10 min-h-[38px] px-3.5 rounded-xl bg-amber-300 text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-1.5 self-start cursor-pointer"
                    >
                      <span>{block.buttonLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </section>
          )}
        </main>
      )}

      {/* Compact Desktop "Destek" Quick Button (Mobile already has Destek tab in bottom bar) */}
      {vis.yapayZeka && !selectedBanner && !isFullScreenAi && (
        <button
          type="button"
          onClick={() => navigateSection('yapay-zeka')}
          aria-label="Destek Sohbetini Aç"
          className="hidden lg:inline-flex fixed bottom-5 right-3 z-30 h-9 px-3 rounded-full border border-teal-200/45 bg-gradient-to-r from-teal-400 to-emerald-400 text-slate-950 text-xs font-extrabold shadow-[0_6px_18px_rgba(45,212,191,0.35)] items-center gap-1.5 hover:scale-105 active:scale-95 transition-transform cursor-pointer"
        >
          <Bot className="w-3.5 h-3.5" />
          <span>Destek</span>
        </button>
      )}

      {/* Mobile Bottom Thumb Navigation (hidden in full-screen AI mode) */}
      {!selectedBanner && !isFullScreenAi && (
        <nav
          aria-label="Mobil alt menü"
          style={{ gridTemplateColumns: `repeat(${mobileTabs.length}, minmax(0, 1fr))` }}
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-15 border-t border-white/14 bg-[#040814]/95 grid items-center px-1 pb-[env(safe-area-inset-bottom)]"
        >
          {mobileTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => navigateSection(tab.id)}
                className={`min-h-[46px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                  active ? 'text-amber-300' : 'text-slate-400'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Quiet Footer */}
      {!selectedBanner && !isFullScreenAi && (
        <footer className="relative z-10 border-t border-white/10 bg-[#040814]/90 py-4 px-4 mb-15 lg:mb-0 text-center text-xs text-slate-400">
          {siteConfig.home.footerText}
        </footer>
      )}

      {/* Add Banner Modal (Admin Only) */}
      {isAdmin && (
        <AddBannerModal
          open={addModalOpen}
          isAdmin={isAdmin}
          user={user}
          onSignIn={handleGoogleSignIn}
          onClose={() => setAddModalOpen(false)}
          onSubmit={handleCreateBanner}
        />
      )}

      {/* Hidden Admin Verification Modal (Triggered via #/yonetim or 5 taps on FUNUP Logo) */}
      <AdminAuthModal
        open={adminModalOpen && !isAdmin}
        authStatus={authStatus}
        onCredentialsLogin={handleCredentialsLogin}
        onBootstrap={handleBootstrapAdmin}
        onClose={() => {
          setAdminModalOpen(false);
          if (window.location.hash === '#/yonetim') {
            window.location.hash = '';
            setActiveSection('ana-sayfa');
          }
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FunupPlatformApp />
    </ErrorBoundary>
  );
}
