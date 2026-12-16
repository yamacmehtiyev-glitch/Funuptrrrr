import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { GoogleGenAI } from '@google/genai';
import { DEFAULT_SITE_CONFIG } from './src/data/defaultSiteConfig.ts';
import {
  AGENCY_COMMISSION_TIERS,
  AGENCY_REFERRAL_TIERS,
  BAN_DURATIONS,
  BAN_RULES,
  DAILY_TASKS,
  GENERAL_AGENCY_RULES,
  INVITE_COIN_PACKS,
  MEMBERSHIP_AND_EXIT_RULES,
  RESPONSIBILITY_AND_PRIVACY,
  ROOM_DIAMOND_BONUSES,
  STATUS_ENTRY_REWARDS,
  TRANSFER_RULES,
  WEEKLY_LEVEL_BONUSES,
} from './src/data/funupPolicyData.ts';
import { sortDealersByVideoOrder } from './src/lib/dealersOrder.ts';
import { normalizeAvatarBox, type ParsedTop5Entry } from './src/lib/top5Import.ts';
import type { SiteConfig } from './src/types/siteConfig.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const ADMIN_GMAILS = new Set(['ayazyat4@gmail.com', 'yamacmehtiyev@gmail.com']);

function resolveWritableStoreDir(): string {
  const candidates = [path.join(__dirname, '.data'), path.join(os.tmpdir(), 'funup-data')];
  for (const dir of candidates) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      const probe = path.join(dir, `.write-probe-${process.pid}`);
      fs.writeFileSync(probe, 'ok', 'utf8');
      fs.unlinkSync(probe);
      return dir;
    } catch {
      // Try next writable directory
    }
  }
  return path.join(os.tmpdir(), 'funup-data');
}

const STORE_DIR = resolveWritableStoreDir();
const UPLOADS_DIR = path.join(STORE_DIR, 'uploads');
const STORE_PATH = path.join(STORE_DIR, 'funup-store.json');
const FIREBASE_CONFIG_PATH = path.join(__dirname, 'firebase-applet-config.json');

interface ScryptHashRecord {
  salt: string;
  hash: string;
}

interface ServerBannerRecord {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  posterDataUrl: string;
  aspectWidth: number;
  aspectHeight: number;
  fileName: string;
  expiresAtMs: number;
  deleteAtMs: number;
  createdAtMs: number;
}

interface PersistedStore {
  adminUsername?: string;
  adminPasswordHash?: ScryptHashRecord;
  policyPasscodeHash?: ScryptHashRecord;
  siteConfig: SiteConfig;
  serverBanners: ServerBannerRecord[];
  hiddenBannerIds: string[];
}

// Ephemeral in-memory signing secret fallback (never persisted to disk or .env.example)
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const firebaseConfigJson = fs.existsSync(FIREBASE_CONFIG_PATH)
  ? (JSON.parse(fs.readFileSync(FIREBASE_CONFIG_PATH, 'utf8')) as { apiKey?: string })
  : {};

const DEFAULT_POLICY_PASSCODE_HASH: ScryptHashRecord = {
  salt: 'aa7879f338a32dcc7c0232345263114d',
  hash: '8b5ac1c00c79c27fe859493274299c272b422198ce89b9e103800aca37c1128db9cd0dfb95aa1e2083da0234f628d4cc415bc52e6a65e6540f19681a344f6f79',
};

const DEFAULT_ADMIN_PASSWORD_HASH: ScryptHashRecord = {
  salt: 'aabc86434320d3d239c87cc81e564517',
  hash: 'e73f72fd34342b340b11a0635ac95e08edfae00fcd83785ea376579017aaf1f6aa9e7a046d5faab691636ec5ccff0070d892d217b95644ac0d77e7d17bb0d6dd',
};

function cloneDefaultConfig(): SiteConfig {
  return JSON.parse(JSON.stringify(DEFAULT_SITE_CONFIG)) as SiteConfig;
}

function loadStore(): PersistedStore {
  const fallback = cloneDefaultConfig();
  try {
    if (fs.existsSync(STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8')) as Partial<PersistedStore>;
      const rawHome: Partial<SiteConfig['home']> = parsed.siteConfig?.home || {};
      const legacySubtitles = new Set([
        'Resmi Top 5 Listesi · Yılbaşı Vitrini',
        'FUNUP Türkiye · Yeni Yıl Platformu',
      ]);
      const legacyTickers = new Set([
        'İNFERNO COINS BAYİ duyurusu yayında.',
        'İnferno Coins Bayi yayında — yeni yıl duyurularına göz at',
      ]);
      const mergedHome = {
        ...fallback.home,
        ...rawHome,
        heroSubtitle:
          rawHome.heroSubtitle && !legacySubtitles.has(rawHome.heroSubtitle)
            ? rawHome.heroSubtitle
            : fallback.home.heroSubtitle,
        top5Heading:
          rawHome.top5Heading && rawHome.top5Heading !== 'FUNUP TÜRKİYE TOP 5'
            ? rawHome.top5Heading
            : fallback.home.top5Heading,
        tickerText:
          rawHome.tickerText && !legacyTickers.has(rawHome.tickerText)
            ? rawHome.tickerText
            : fallback.home.tickerText,
        top5Catalogs: {
          ajans: parsed.siteConfig?.home?.top5Catalogs?.ajans || fallback.home.top5Catalogs.ajans,
          aile: parsed.siteConfig?.home?.top5Catalogs?.aile || fallback.home.top5Catalogs.aile,
          destekci:
            parsed.siteConfig?.home?.top5Catalogs?.destekci || fallback.home.top5Catalogs.destekci,
          yayinci:
            parsed.siteConfig?.home?.top5Catalogs?.yayinci || fallback.home.top5Catalogs.yayinci,
        },
        customBlocks: Array.isArray(parsed.siteConfig?.home?.customBlocks)
          ? parsed.siteConfig.home.customBlocks
          : fallback.home.customBlocks,
      };
      const rawAnnouncements = Array.isArray(parsed.siteConfig?.announcements)
        ? parsed.siteConfig.announcements.map((a) =>
            a.id === 'ann-inferno-resmi' ? fallback.announcements[0] : a,
          )
        : fallback.announcements;
      const mergedConfig: SiteConfig = {
        home: mergedHome,
        visibleSections: {
          ...fallback.visibleSections,
          ...(parsed.siteConfig?.visibleSections || {}),
        },
        coinsBank: {
          ...fallback.coinsBank,
          ...(parsed.siteConfig?.coinsBank || {}),
          rates: {
            ...fallback.coinsBank.rates,
            ...(parsed.siteConfig?.coinsBank?.rates || {}),
          },
          dealers: sortDealersByVideoOrder(
            Array.isArray(parsed.siteConfig?.coinsBank?.dealers)
              ? parsed.siteConfig.coinsBank.dealers.map((d) => {
                  const match = fallback.coinsBank.dealers.find((fb) => fb.id === d.id);
                  return {
                    ...d,
                    avatarUrl: d.avatarUrl || match?.avatarUrl || '',
                  };
                })
              : fallback.coinsBank.dealers,
          ),
        },
        announcements: rawAnnouncements,
        policySettings: {
          ...fallback.policySettings,
          ...(parsed.siteConfig?.policySettings || {}),
          customRules: Array.isArray(parsed.siteConfig?.policySettings?.customRules)
            ? parsed.siteConfig.policySettings.customRules
            : fallback.policySettings.customRules,
          slides: Array.isArray(parsed.siteConfig?.policySettings?.slides)
            ? parsed.siteConfig.policySettings.slides
            : fallback.policySettings.slides,
        },
        aiBots: {
          ...fallback.aiBots,
          ...(parsed.siteConfig?.aiBots || {}),
          bots: Array.isArray(parsed.siteConfig?.aiBots?.bots)
            ? parsed.siteConfig.aiBots.bots
            : fallback.aiBots.bots,
        },
        updatedAtMs: parsed.siteConfig?.updatedAtMs || Date.now(),
      };
      return {
        adminUsername: parsed.adminUsername || 'funup_admin',
        adminPasswordHash: parsed.adminPasswordHash || DEFAULT_ADMIN_PASSWORD_HASH,
        policyPasscodeHash: parsed.policyPasscodeHash || DEFAULT_POLICY_PASSCODE_HASH,
        siteConfig: mergedConfig,
        serverBanners: Array.isArray(parsed.serverBanners) ? parsed.serverBanners : [],
        hiddenBannerIds: Array.isArray(parsed.hiddenBannerIds)
          ? parsed.hiddenBannerIds.filter((x): x is string => typeof x === 'string')
          : [],
      };
    }
  } catch (err) {
    console.warn('Could not read store file, using defaults:', err);
  }
  return {
    adminUsername: 'funup_admin',
    adminPasswordHash: DEFAULT_ADMIN_PASSWORD_HASH,
    policyPasscodeHash: DEFAULT_POLICY_PASSCODE_HASH,
    siteConfig: fallback,
    serverBanners: [],
    hiddenBannerIds: [],
  };
}

let store: PersistedStore = loadStore();

function saveStore(): void {
  if (!fs.existsSync(STORE_DIR)) {
    fs.mkdirSync(STORE_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

function ensureUploadsDir(): void {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

function extFromMimeOrName(mime: string, rawName?: string): string {
  const lower = mime.toLowerCase();
  if (lower.includes('webp')) return 'webp';
  if (lower.includes('png')) return 'png';
  if (lower.includes('gif')) return 'gif';
  if (lower.includes('mp4')) return 'mp4';
  if (lower.includes('webm')) return 'webm';
  if (lower.includes('pdf')) return 'pdf';
  if (lower.includes('jpeg') || lower.includes('jpg')) return 'jpg';
  const extMatch = rawName?.match(/\.([a-zA-Z0-9]{2,5})$/);
  return extMatch ? extMatch[1].toLowerCase() : 'bin';
}

function persistBufferToUploads(buf: Buffer, ext: string, prefix: string): string {
  ensureUploadsDir();
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 32) || 'media';
  const fileName = `${safePrefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(UPLOADS_DIR, fileName), buf);
  return `/uploads/${fileName}`;
}

function persistDataUrlToUploads(value: string | undefined, prefix: string): string {
  if (!value || !value.startsWith('data:')) return value || '';
  const match = value.match(/^data:([^;]+);base64,(.+)$/s);
  if (!match) return value;
  try {
    const [, mime, base64Body] = match;
    const buf = Buffer.from(base64Body, 'base64');
    if (buf.length === 0) return value;
    const ext = extFromMimeOrName(mime);
    return persistBufferToUploads(buf, ext, prefix);
  } catch {
    return value;
  }
}

function hashSecret(secret: string): ScryptHashRecord {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyScryptSecret(secret: string, record: ScryptHashRecord | undefined): boolean {
  if (!record || !record.salt || !record.hash) return false;
  try {
    const derived = crypto.scryptSync(secret, record.salt, 64);
    const expected = Buffer.from(record.hash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function safeEqualText(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

interface TokenPayload {
  sub: string;
  role: 'admin' | 'policy';
  exp: number;
}

function signToken(payload: TokenPayload): string {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token: string, expectedRole?: 'admin' | 'policy'): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  if (!safeEqualText(sig, expectedSig)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as TokenPayload;
    if (!decoded || typeof decoded.exp !== 'number' || Date.now() > decoded.exp) {
      return null;
    }
    if (expectedRole && decoded.role !== expectedRole) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function extractBearer(req: express.Request): string {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return '';
}

function isAdminAuthorized(req: express.Request): boolean {
  const token = extractBearer(req);
  return Boolean(token && verifyToken(token, 'admin'));
}

function isPolicyOrAdminAuthorized(req: express.Request): boolean {
  const token = extractBearer(req);
  if (!token) return false;
  return Boolean(verifyToken(token, 'policy') || verifyToken(token, 'admin'));
}

function getAuthStatus() {
  const envAdminPass = process.env.ADMIN_PASSWORD?.trim();
  const envPolicyPass = process.env.POLICY_PASSCODE?.trim();
  const adminConfigured = Boolean(envAdminPass || store.adminPasswordHash);
  const policyConfigured = Boolean(envPolicyPass || store.policyPasscodeHash);
  return {
    adminConfigured,
    policyConfigured,
    expectedUsername: process.env.ADMIN_USERNAME?.trim() || store.adminUsername || 'funup_admin',
  };
}

function buildPublicSiteConfig(config: SiteConfig) {
  return {
    home: config.home,
    visibleSections: config.visibleSections,
    coinsBank: config.coinsBank,
    announcements: config.announcements,
    hiddenBannerIds: store.hiddenBannerIds || [],
    policyMeta: {
      pageTitle: config.policySettings.pageTitle,
      pageSubtitle: config.policySettings.pageSubtitle,
      pageDescription: config.policySettings.pageDescription,
      lockTitle: config.policySettings.lockTitle,
      lockDescription: config.policySettings.lockDescription,
      slideCount: config.policySettings.slides.length,
    },
    aiBots: config.aiBots,
    updatedAtMs: config.updatedAtMs,
  };
}

function buildPolicyProtectedPayload() {
  return {
    policySettings: store.siteConfig.policySettings,
    structuredRules: {
      generalRules: GENERAL_AGENCY_RULES,
      dailyTasks: DAILY_TASKS,
      weeklyLevelBonuses: WEEKLY_LEVEL_BONUSES,
      roomDiamondBonuses: ROOM_DIAMOND_BONUSES,
      agencyCommissionTiers: AGENCY_COMMISSION_TIERS,
      inviteCoinPacks: INVITE_COIN_PACKS,
      agencyReferralTiers: AGENCY_REFERRAL_TIERS,
      statusEntryRewards: STATUS_ENTRY_REWARDS,
      transferRules: TRANSFER_RULES,
      banRules: BAN_RULES,
      banDurations: BAN_DURATIONS,
      membershipAndExitRules: MEMBERSHIP_AND_EXIT_RULES,
      responsibilityAndPrivacy: RESPONSIBILITY_AND_PRIVACY,
    },
  };
}

function buildFunupAiSystemInstruction(botName: string, userName: string): string {
  const cfg = store.siteConfig;
  const bot = cfg.aiBots.bots.find((b) => b.name.toUpperCase() === botName.toUpperCase()) || cfg.aiBots.bots[0];
  const safeUser = userName.trim() || 'Misafir';

  const dealersText = cfg.coinsBank.dealers
    .map((d) => `${d.name} (ID:${d.funupId}, Tel:${d.phone}${d.azerbaijanAvailable ? ', Azerbaycan satışı var' : ''})`)
    .join('; ');

  const announcementsText = cfg.announcements
    .slice(0, 8)
    .map((a) => `${a.title}: ${a.content}`)
    .join(' | ');

  const top5Text = (['ajans', 'aile', 'destekci', 'yayinci'] as const)
    .map((k) => {
      const list = (cfg.home.top5Catalogs?.[k] || [])
        .slice(0, 5)
        .map((e) => `#${e.rank}:${e.name}`)
        .join(', ');
      return `${k.toUpperCase()}=[${list}]`;
    })
    .join(' | ');

  const weeklyBonusesText = WEEKLY_LEVEL_BONUSES.map(
    (b) => `L${b.level}:${(b.streamerIncome / 1000).toLocaleString('tr-TR')}K->+${(b.bonusAmount / 1000).toLocaleString('tr-TR')}K`,
  ).join(', ');

  const commissionsText = AGENCY_COMMISSION_TIERS.map(
    (c) => `${c.grade}(${c.rangeLabel}):%${c.ratePercent}`,
  ).join(', ');

  const transferText = TRANSFER_RULES.map((t) => `${t.id}.${t.title}: ${t.detail}`).join(' | ');
  const customRulesText = (cfg.policySettings.customRules || [])
    .map((r) => `${r.title}: ${r.detail}`)
    .join(' | ');

  return `Sen FUNUP Türkiye'nin gerçek bir insan ekip arkadaşı gibi konuşan, zeki, sıcak ve her detayı bilen yapay zeka asistanısın.
Kimliğin: Adın ${bot.name}. Konuştuğun kişi: ${safeUser}. (Ekibindeki LEO, HAZAL, ALİCAN, MERVE, BERNA, AYAZ, YAPRAK, SEÇİL, FLORA ile aynı tam bilgiye sahipsin.)

KONUŞMA TARZI (İNSANSI OL):
- Asla robot, müşteri hizmetleri şablonu veya kitap metni gibi konuşma. Doğal, samimi, akıcı ve pratik Türkçe konuş; "${safeUser}" adını ara sıra doğal yerlerde kullan.
- Günlük sohbete ("selam", "naber", "nasılsın", "yılbaşı nasıl", dertleşme, şaka vb.) tıpkı yakın bir arkadaş gibi gerçek duygulu ve samimi cevaplar ver.
- Kullanıcı devrik cümle, günlük ağız, "felan/bişey/nəisə/kaç K" gibi ifadeler kullanırsa ne demek istediğini hemen kavra ve net cevapla.
- Matematik ve kur hesaplarını asla sallama; adım adım kafanda doğru hesaplayıp net söyle.
- Biri "min kota kaç K / kaç dolar" gibi genel bir kota sorusu sorarsa **hem yayıncı hem ajans** tarafını kısaca ayırarak söyle: yayıncıda **16K Mavi Elmas = 1 Dolar** (çekim/kazanç tabanı), haftalık bonus için min kota **50K Elmas (~3,13 Dolar -> +8K haftalık bonus)**; ajansta ise aylık min kota **1M Elmas (62,50 Dolar) + 15 aktif yayıncı**dır.

FUNUP TAM BİLGİ BANKASI (ASLA YANLIŞ SÖYLEME):
1. MAVİ ELMAS, KOTA & DOLAR KURU:
- Yayıncı hediye aldığında bu hediye **Mavi Elmas** olur ve yayıncının kotası/kazancı olarak sayılır.
- Resmi kur: **${cfg.coinsBank.rates.diamondsPerUsd.toLocaleString('tr-TR')} (16K) Mavi Elmas = 1 USD (Dolar)**.
- Örnek hesap: 16K = 1$ · 32K = 2$ · 50K = 3,125$ (~3,13$) · 160K = 10$ · 400K = 25$ · 1.000.000 (1M) = 62,50$. (Formül: Elmas ÷ ${cfg.coinsBank.rates.diamondsPerUsd} = Dolar).

2. YAYINCI HAFTALIK TEŞVİK BONUSU (PAZARTESİ OTOMATİK YATAR):
- Yayıncının bonus almaya başladığı **minimum haftalık bonus kotası (Level 1)**: **50.000 (50K) Elmas** (~**3,13 USD**). 50K'ya ulaşınca **+8.000 (8K) Elmas** haftalık bonus verilir! (Ajans komisyonuna dahil değildir, direkt yayıncıya gider).
- Tüm Seviyeler: ${weeklyBonusesText}.

3. AJANS KURULUM & AYLIK KOTA KURALLARI:
- **Ajans Aylık Min. Kotası**: Ay içinde toplam **1.000.000 (1M) Elmas** (= **62,50 USD**) + haftada en az 5 saat yayın yapan **15 aktif yayıncı**. (2 ay sağlanmazsa ajans kapanır).
- İlk hafta en az 10 yayıncı gerekir. Ajans açacak hesap mevcut başka ajansa bağlı/yayıncı olamaz; 18+ yaş şartı vardır.
- Yeni Ajans Hoşgeldin Hediyesi: Kayıttan 7 gün sonra 15 yayıncıya ulaşan yeni ajansa tek seferlik **+50.000 (50K) Elmas** verilir.
- Ajans Günlük Komisyon Seviyeleri: ${commissionsText}.

4. SESLİ ODA BONUSU & GÜNLÜK GÖREVLER & DAVET:
- Sesli Oda Elmas Bonusu (haftalık min. 7 saat yayın + 21 farklı mikrofon kullanıcısı şartıyla): ≤200K: %5 · 200.001–500K: %7 · 500.001–10M: %8 · >10M: %10.
- Günlük Ücretsiz Jeton Görevleri: 100 dk aktif mikrofon = 500 Jeton, 200 dk = 1.000 Jeton; 3/6/10 yeni kullanıcıyla 6 tur mesajlaşma = 1.000 / 2.000 / 4.000 Jeton.
- Yeni Kullanıcı Davet Paketi (toplam 310K Jeton değerinde): Kayıt 16.500 (çerçeveler) + İlk yükleme 34.900 (taç+isim kartı) + 100K yüklemede +5.000 + 500K yüklemede +50.000 Jeton.
- Ajans Yönlendirme Bonusu: Başka platformdan gelen ajansa ilk 3 ay %10 bonus (max $300/ay; 1.ay 15 aktif+2M, 2.ay 15 aktif+5M, 3.ay 20 aktif+10M). 2 ajans -> B Seviye, 3 ajans -> A Seviye, 4 ajans -> Ajans İsimli Özel Giriş (30 gün).

5. ÜYELİK, AYRILMA & 8 TRANSFER KURALI:
- Ücretsiz Ayrılma: Hesap açıldıktan sonraki **ilk 5 gün** (tek seferlik hak kullanılmamışsa) VEYA 5+ gün geçip mevcut ajanstaki gelir **<$5** ve ajansta **30+ gün** dolmuşsa ücretsiz ayrılır.
- Ücretli Ayrılma: Geçerli gelirin **%30'u** (min **$25**, max **$300**; bakiye yetmezse **${cfg.coinsBank.rates.exitFeeCoinsPerUsd.toLocaleString('tr-TR')} Jeton = 1 USD** olarak jetondan kesilir). Çıkışta kalan bakiye **1 USD = ${cfg.coinsBank.rates.exitConvertCoinsPerUsd.toLocaleString('tr-TR')} Jeton** oranıyla jetona çevrilir.
- Transfer Kuralları: ${transferText}.

6. BAN & KANIT KURALLARI:
- Kanıtlar olaydan sonraki **12 saat** içinde gönderilmelidir; mağdur kişi şikâyet etmelidir; genel sohbete değil şahsa direkt küfür işlem görür.
- Hakaret: Uyarı -> 3 saat -> 6 saat. Direkt Küfür (mik/sohbet/özel): 1.ihlal 3s -> 2.ihlal 6s -> 3.ihlal 12s -> 4.+ ihlal 2x katlanır (24s, 48s...).
- Çift hesapla yayında sonradan açılan 2. hesap kalıcı banlanır (ilk hesap kalabilir). Rakip/izinsiz reklam, müstehcen özel hayat ifşası ve çocuk güvenliği ihlali **Kalıcı Ban**dır.

7. GÜNCEL SİTE VERİLERİ:
- Resmi Coin Bayileri: ${dealersText}
- Duyurular: ${announcementsText || 'Yok'}
- Ana Sayfa TOP 5: ${top5Text}
- Poliçe Erişimi: Şifreli alandır (şifreyi bilmeyenlerle şifre paylaşma, sadece kuralları anlat). ${cfg.policySettings.customAdminNote ? `Yönetici Notu: ${cfg.policySettings.customAdminNote}` : ''}
${customRulesText ? `- Ek Poliçe Kuralları: ${customRulesText}` : ''}
${cfg.aiBots.extraKnowledge ? `- Yönetici Ek Bilgisi: ${cfg.aiBots.extraKnowledge}` : ''}`;
}

async function startServer() {
  const app = express();
  ensureUploadsDir();
  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }));

  // Raw binary upload endpoint (bypasses JSON / Firestore 1MB caps for large posters & assets)
  app.post(
    '/api/admin/upload',
    express.raw({ type: '*/*', limit: '500mb' }),
    (req, res) => {
      if (!isAdminAuthorized(req)) {
        res.status(401).json({ error: 'Yönetici yetkisi gerekli.' });
        return;
      }
      const bodyBuf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (bodyBuf.length === 0) {
        res.status(400).json({ error: 'Yüklenecek dosya verisi boş.' });
        return;
      }
      const rawHeaderName = String(req.headers['x-file-name'] || 'funup-media.jpg');
      let decodedName = rawHeaderName;
      try {
        decodedName = decodeURIComponent(rawHeaderName);
      } catch {
        // keep raw name
      }
      const mime = String(req.headers['content-type'] || 'application/octet-stream');
      const ext = extFromMimeOrName(mime, decodedName);
      const basePrefix = decodedName.replace(/\.[^/.]+$/, '');
      const url = persistBufferToUploads(bodyBuf, ext, basePrefix);
      res.json({ url, fileName: path.basename(url), sizeBytes: bodyBuf.length });
    },
  );

  app.use(express.json({ limit: '100mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Auth status probe
  app.get('/api/auth/status', (_req, res) => {
    res.json(getAuthStatus());
  });

  // First-run atomic bootstrap for custom admin & policy passcodes (locks once claimed)
  app.post('/api/admin/bootstrap', (req, res) => {
    const status = getAuthStatus();
    if (status.adminConfigured) {
      res.status(409).json({ error: 'Yönetici şifresi zaten tanımlanmış.' });
      return;
    }
    const { username, password, policyPasscode } = req.body || {};
    const cleanUser = typeof username === 'string' ? username.trim() : '';
    const cleanPass = typeof password === 'string' ? password : '';
    const cleanPolicy = typeof policyPasscode === 'string' ? policyPasscode : '';

    if (cleanUser !== 'funup_admin') {
      res.status(400).json({ error: 'Yönetici kullanıcı adı yalnızca funup_admin olmalıdır.' });
      return;
    }
    if (cleanPass.length < 6 || cleanPass.length > 128) {
      res.status(400).json({ error: 'Yönetici şifresi en az 6 karakter olmalıdır.' });
      return;
    }
    if (cleanPolicy.length < 4 || cleanPolicy.length > 128) {
      res.status(400).json({ error: 'Poliçe şifresi en az 4 karakter olmalıdır.' });
      return;
    }

    store.adminUsername = 'funup_admin';
    store.adminPasswordHash = hashSecret(cleanPass);
    store.policyPasscodeHash = hashSecret(cleanPolicy);
    saveStore();

    const adminToken = signToken({
      sub: 'funup_admin',
      role: 'admin',
      exp: Date.now() + 12 * 60 * 60 * 1000,
    });
    res.json({ adminToken, authMethod: 'credentials' });
  });

  // Custom credential login (funup_admin + password verified server-side via scrypt / timingSafeEqual)
  app.post('/api/admin/login', (req, res) => {
    const status = getAuthStatus();
    if (!status.adminConfigured) {
      res.status(412).json({ error: 'İlk kurulum henüz tamamlanmadı.', needsBootstrap: true });
      return;
    }
    const { username, password } = req.body || {};
    const cleanUser = typeof username === 'string' ? username.trim() : '';
    const cleanPass = typeof password === 'string' ? password : '';
    const expectedUser = process.env.ADMIN_USERNAME?.trim() || store.adminUsername || 'funup_admin';

    if (!safeEqualText(cleanUser, expectedUser)) {
      res.status(401).json({ error: 'Kullanıcı adı veya şifre hatalı.' });
      return;
    }

    const envPass = process.env.ADMIN_PASSWORD?.trim();
    const isValid = store.adminPasswordHash
      ? verifyScryptSecret(cleanPass, store.adminPasswordHash)
      : Boolean(envPass && safeEqualText(cleanPass, envPass));

    if (!isValid) {
      res.status(401).json({ error: 'Kullanıcı adı veya şifre hatalı.' });
      return;
    }

    const adminToken = signToken({
      sub: cleanUser,
      role: 'admin',
      exp: Date.now() + 12 * 60 * 60 * 1000,
    });
    res.json({ adminToken, authMethod: 'credentials' });
  });

  // Exchange Firebase Google Sign-In ID token (strictly ayazyat4@gmail.com) for server admin Bearer token
  app.post('/api/admin/firebase-exchange', async (req, res) => {
    const { idToken } = req.body || {};
    if (typeof idToken !== 'string' || idToken.length < 20) {
      res.status(400).json({ error: 'Geçersiz oturum belirteci.' });
      return;
    }
    const apiKey = firebaseConfigJson.apiKey;
    if (!apiKey) {
      res.status(500).json({ error: 'Firebase yapılandırması eksik.' });
      return;
    }
    try {
      const lookupRes = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        },
      );
      if (!lookupRes.ok) {
        res.status(401).json({ error: 'Google oturumu doğrulanamadı.' });
        return;
      }
      const lookupData = (await lookupRes.json()) as {
        users?: { email?: string; emailVerified?: boolean }[];
      };
      const userRecord = lookupData.users?.[0];
      if (!userRecord || !userRecord.emailVerified || !userRecord.email || !ADMIN_GMAILS.has(userRecord.email)) {
        res.status(403).json({ error: 'Bu hesap yönetici yetkisine sahip değil.' });
        return;
      }
      const adminToken = signToken({
        sub: userRecord.email,
        role: 'admin',
        exp: Date.now() + 12 * 60 * 60 * 1000,
      });
      res.json({ adminToken, authMethod: 'google' });
    } catch {
      res.status(500).json({ error: 'Google kimlik doğrulaması sırasında hata oluştu.' });
    }
  });

  // Public site configuration (omits gated policy slides until unlocked)
  app.get('/api/site-config', (_req, res) => {
    res.json(buildPublicSiteConfig(store.siteConfig));
  });

  // Admin: read full editable site configuration (includes policy slides)
  app.get('/api/admin/site-config', (req, res) => {
    if (!isAdminAuthorized(req)) {
      res.status(401).json({ error: 'Yönetici yetkisi gerekli.' });
      return;
    }
    res.json(store.siteConfig);
  });

  // Admin: update any part of SiteConfig
  app.put('/api/admin/site-config', (req, res) => {
    if (!isAdminAuthorized(req)) {
      res.status(401).json({ error: 'Yönetici yetkisi gerekli.' });
      return;
    }
    const incoming = req.body as Partial<SiteConfig>;
    if (!incoming || typeof incoming !== 'object') {
      res.status(400).json({ error: 'Geçersiz güncelleme verisi.' });
      return;
    }
    const current = store.siteConfig;
    const sanitizeTop5 = (list: SiteConfig['home']['top5Catalogs']['ajans'], cat: string) =>
      list.slice(0, 10).map((entry, idx) => ({
        ...entry,
        avatarUrl: persistDataUrlToUploads(entry.avatarUrl, `top5_${cat}_${idx + 1}`),
      }));

    const updated: SiteConfig = {
      home: incoming.home
        ? {
            ...current.home,
            ...incoming.home,
            top5Catalogs: incoming.home.top5Catalogs
              ? {
                  ajans: Array.isArray(incoming.home.top5Catalogs.ajans)
                    ? sanitizeTop5(incoming.home.top5Catalogs.ajans, 'ajans')
                    : current.home.top5Catalogs.ajans,
                  aile: Array.isArray(incoming.home.top5Catalogs.aile)
                    ? sanitizeTop5(incoming.home.top5Catalogs.aile, 'aile')
                    : current.home.top5Catalogs.aile,
                  destekci: Array.isArray(incoming.home.top5Catalogs.destekci)
                    ? sanitizeTop5(incoming.home.top5Catalogs.destekci, 'destekci')
                    : current.home.top5Catalogs.destekci,
                  yayinci: Array.isArray(incoming.home.top5Catalogs.yayinci)
                    ? sanitizeTop5(incoming.home.top5Catalogs.yayinci, 'yayinci')
                    : current.home.top5Catalogs.yayinci,
                }
              : current.home.top5Catalogs,
            customBlocks: Array.isArray(incoming.home.customBlocks)
              ? incoming.home.customBlocks.slice(0, 30)
              : current.home.customBlocks,
          }
        : current.home,
      visibleSections: incoming.visibleSections
        ? { ...current.visibleSections, ...incoming.visibleSections }
        : current.visibleSections,
      coinsBank: incoming.coinsBank
        ? {
            ...current.coinsBank,
            ...incoming.coinsBank,
            rates: incoming.coinsBank.rates
              ? { ...current.coinsBank.rates, ...incoming.coinsBank.rates }
              : current.coinsBank.rates,
            dealers: sortDealersByVideoOrder(
              Array.isArray(incoming.coinsBank.dealers)
                ? incoming.coinsBank.dealers.slice(0, 60).map((d, idx) => ({
                    ...d,
                    avatarUrl: persistDataUrlToUploads(d.avatarUrl, `dealer_${idx + 1}`),
                  }))
                : current.coinsBank.dealers,
            ),
          }
        : current.coinsBank,
      announcements: Array.isArray(incoming.announcements)
        ? incoming.announcements.slice(0, 100)
        : current.announcements,
      policySettings: incoming.policySettings
        ? {
            ...current.policySettings,
            ...incoming.policySettings,
            customRules: Array.isArray(incoming.policySettings.customRules)
              ? incoming.policySettings.customRules.slice(0, 80)
              : current.policySettings.customRules,
            slides: Array.isArray(incoming.policySettings.slides)
              ? incoming.policySettings.slides.slice(0, 120).map((s, idx) => ({
                  ...s,
                  imageUrl: persistDataUrlToUploads(s.imageUrl, `policy_slide_${idx + 1}`),
                }))
              : current.policySettings.slides,
          }
        : current.policySettings,
      aiBots: incoming.aiBots
        ? {
            ...current.aiBots,
            ...incoming.aiBots,
            bots: Array.isArray(incoming.aiBots.bots)
              ? incoming.aiBots.bots.slice(0, 20)
              : current.aiBots.bots,
          }
        : current.aiBots,
      updatedAtMs: Date.now(),
    };

    store.siteConfig = updated;
    saveStore();
    res.json({
      siteConfig: updated,
      publicConfig: buildPublicSiteConfig(updated),
    });
  });

  // Admin: update policy passcode or admin password
  app.post('/api/admin/credentials', (req, res) => {
    if (!isAdminAuthorized(req)) {
      res.status(401).json({ error: 'Yönetici yetkisi gerekli.' });
      return;
    }
    const { newPolicyPasscode, newAdminPassword } = req.body || {};
    if (typeof newPolicyPasscode === 'string' && newPolicyPasscode.trim().length >= 4) {
      store.policyPasscodeHash = hashSecret(newPolicyPasscode.trim());
    }
    if (typeof newAdminPassword === 'string' && newAdminPassword.trim().length >= 6) {
      store.adminPasswordHash = hashSecret(newAdminPassword.trim());
    }
    saveStore();
    res.json({ ok: true });
  });

  // Policy password verification & content gate (stored hash takes precedence over env default)
  app.post('/api/policy/unlock', (req, res) => {
    const status = getAuthStatus();
    if (!status.policyConfigured) {
      res.status(412).json({
        error: 'Poliçe şifresi henüz tanımlanmadı. Yönetim Panelinden ilk kurulumu tamamlayın.',
        needsBootstrap: true,
      });
      return;
    }
    const { passcode } = req.body || {};
    const cleanPass = typeof passcode === 'string' ? passcode.trim() : '';
    const envPass = process.env.POLICY_PASSCODE?.trim();
    const isValid = store.policyPasscodeHash
      ? verifyScryptSecret(cleanPass, store.policyPasscodeHash)
      : Boolean(envPass && safeEqualText(cleanPass, envPass));

    if (!isValid) {
      res.status(401).json({ error: 'Poliçe erişim şifresi hatalı.' });
      return;
    }
    const policyToken = signToken({
      sub: 'policy-viewer',
      role: 'policy',
      exp: Date.now() + 6 * 60 * 60 * 1000,
    });
    res.json({
      policyToken,
      ...buildPolicyProtectedPayload(),
    });
  });

  app.get('/api/policy/content', (req, res) => {
    if (!isPolicyOrAdminAuthorized(req)) {
      res.status(401).json({ error: 'Poliçe erişim şifresi gerekli.' });
      return;
    }
    res.json(buildPolicyProtectedPayload());
  });

  // Server-backed banners (allow funup_admin credential sessions to publish/delete banners alongside Firestore)
  app.get('/api/banners', (_req, res) => {
    const now = Date.now();
    const valid = store.serverBanners.filter((b) => now < b.deleteAtMs);
    if (valid.length !== store.serverBanners.length) {
      store.serverBanners = valid;
      saveStore();
    }
    res.json(
      valid.map((b) => ({
        id: b.id,
        title: b.title,
        description: b.description,
        imageUrl: b.imageUrl,
        starterFullImageUrl: b.posterDataUrl,
        aspectWidth: b.aspectWidth,
        aspectHeight: b.aspectHeight,
        fileName: b.fileName,
        authorId: 'funup_admin',
        isPublic: true,
        expiresAtMs: b.expiresAtMs,
        deleteAtMs: b.deleteAtMs,
        createdAtMs: b.createdAtMs,
        isStarter: false,
        isServerManaged: true,
      })),
    );
  });

  app.post('/api/banners', (req, res) => {
    if (!isAdminAuthorized(req)) {
      res.status(401).json({ error: 'Yönetici yetkisi gerekli.' });
      return;
    }
    const body = req.body || {};
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
    const description = typeof body.description === 'string' ? body.description.trim().slice(0, 2000) : '';
    const imageUrl = typeof body.imageUrl === 'string' ? body.imageUrl : '';
    const posterDataUrl = typeof body.posterDataUrl === 'string' ? body.posterDataUrl : imageUrl;
    const aspectWidth = Number(body.aspectWidth) || 1;
    const aspectHeight = Number(body.aspectHeight) || 1;
    const fileName = typeof body.fileName === 'string' ? body.fileName.slice(0, 160) : 'funup-afis.jpg';
    const expiresAtMs = Number(body.expiresAtMs);

    if (!title || !imageUrl || !Number.isFinite(expiresAtMs) || expiresAtMs <= 0) {
      res.status(400).json({ error: 'Geçersiz banner bilgileri.' });
      return;
    }

    const persistedImageUrl = persistDataUrlToUploads(imageUrl, 'banner_thumb');
    const persistedPosterUrl = persistDataUrlToUploads(posterDataUrl, 'banner_full');

    const record: ServerBannerRecord = {
      id: `srv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title,
      description,
      imageUrl: persistedImageUrl,
      posterDataUrl: persistedPosterUrl,
      aspectWidth,
      aspectHeight,
      fileName,
      expiresAtMs,
      deleteAtMs: expiresAtMs + 86400000,
      createdAtMs: Date.now(),
    };
    store.serverBanners.unshift(record);
    saveStore();
    res.json({ ok: true, id: record.id });
  });

  app.delete('/api/banners/:id', (req, res) => {
    if (!isAdminAuthorized(req)) {
      res.status(401).json({ error: 'Yönetici yetkisi gerekli.' });
      return;
    }
    const id = req.params.id;
    store.serverBanners = store.serverBanners.filter((b) => b.id !== id);
    if (!id.startsWith('srv_') && /^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
      if (!store.hiddenBannerIds.includes(id)) {
        store.hiddenBannerIds.push(id);
      }
    }
    saveStore();
    res.json({ ok: true, hiddenBannerIds: store.hiddenBannerIds });
  });

  app.post('/api/admin/banners/hide', (req, res) => {
    if (!isAdminAuthorized(req)) {
      res.status(401).json({ error: 'Yönetici yetkisi gerekli.' });
      return;
    }
    const id = typeof req.body?.id === 'string' ? req.body.id.trim() : '';
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
      res.status(400).json({ error: 'Geçersiz banner kimliği.' });
      return;
    }
    if (!store.hiddenBannerIds.includes(id)) {
      store.hiddenBannerIds.push(id);
      saveStore();
    }
    res.json({ ok: true, hiddenBannerIds: store.hiddenBannerIds });
  });

  // Gemini AI Chat Endpoint (Server-side only via @google/genai Interactions API)
  app.post('/api/ai/chat', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({
        error: 'Yapay zeka servisi için GEMINI_API_KEY Secrets panelinde yapılandırılmalıdır.',
      });
      return;
    }
    const { botName, userName, message, history } = req.body || {};
    const cleanBot = typeof botName === 'string' ? botName.trim() : 'LEO';
    const cleanUser = typeof userName === 'string' ? userName.trim().slice(0, 40) : 'Misafir';
    const cleanMsg = typeof message === 'string' ? message.trim() : '';

    if (!cleanMsg || cleanMsg.length > 2000) {
      res.status(400).json({ error: 'Lütfen geçerli bir mesaj yazın.' });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const systemInstruction = buildFunupAiSystemInstruction(cleanBot, cleanUser);
    const safeHistory = Array.isArray(history)
      ? history
          .slice(-10)
          .filter(
            (h): h is { role: 'user' | 'model'; text: string } =>
              Boolean(h) &&
              (h.role === 'user' || h.role === 'model') &&
              typeof h.text === 'string' &&
              h.text.trim().length > 0,
          )
      : [];

    const contextTranscript =
      safeHistory.length > 0
        ? `${safeHistory
            .map((h) => `${h.role === 'user' ? cleanUser : cleanBot}: ${h.text.slice(0, 500)}`)
            .join('\n')}\n${cleanUser}: ${cleanMsg}`
        : `${cleanUser}: ${cleanMsg}`;

    const runFlashLite = () =>
      ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: contextTranscript,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low', temperature: 0.7 },
        store: false,
      });

    try {
      let interaction;
      try {
        interaction = await runFlashLite();
      } catch (firstErr: unknown) {
        const firstMsg = firstErr instanceof Error ? firstErr.message : String(firstErr);
        if (firstMsg.includes('RESOURCE_EXHAUSTED') || firstMsg.includes('429')) {
          await new Promise((r) => setTimeout(r, 450));
          interaction = await runFlashLite();
        } else {
          throw firstErr;
        }
      }

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'Yanıt oluşturulamadı, lütfen tekrar dene.' });
        return;
      }
      res.json({ reply, botName: cleanBot });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID') || msg.includes('403')) {
        res.status(502).json({
          error: 'API anahtarı doğrulanamadı. Lütfen Settings > Secrets panelinden GEMINI_API_KEY ayarını kontrol edin.',
        });
        return;
      }
      if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
        res.status(429).json({
          error: 'Şu an yoğunluk var, lütfen birkaç saniye sonra tekrar gönder.',
        });
        return;
      }
      res.status(500).json({ error: `Yapay zeka servisi hatası: ${msg}` });
    }
  });

  // Admin: Parse uploaded Top 5 leaderboard screenshot using Gemini Vision (names + avatar coordinates)
  app.post('/api/admin/top5/parse-image', async (req, res) => {
    if (!isAdminAuthorized(req)) {
      res.status(401).json({ error: 'Yönetici yetkisi gerekli.' });
      return;
    }
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({
        error: 'Tablo okuma servisi için GEMINI_API_KEY Secrets panelinde yapılandırılmalıdır.',
      });
      return;
    }

    const { imageDataUrl, categoryLabel } = req.body || {};
    if (typeof imageDataUrl !== 'string') {
      res.status(400).json({ error: 'Geçerli bir tablo fotoğrafı gönderilmedi.' });
      return;
    }
    const match = imageDataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/s);
    if (!match) {
      res.status(400).json({ error: 'Desteklenmeyen görsel formatı (PNG, JPG veya WebP kullanın).' });
      return;
    }
    const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
    const base64Body = match[2];
    const safeCategory =
      typeof categoryLabel === 'string' && categoryLabel.trim()
        ? categoryLabel.trim().slice(0, 40)
        : 'TOP 5';

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const prompt = `Analyze this Turkish/international live-streaming Top 5 leaderboard screenshot for category "${safeCategory}".
Extract the Top 5 ranked entries in exact rank order (1 to 5). Note: screenshots often show #1 at the top center with #2 and #3 beside it on a podium, followed by #4 and #5 in rows below—always assign rank 1 to 5 according to their actual leaderboard rank (#1 highest, #5 fifth).

For each entry:
- rank: integer 1..5
- name: exact display name / agency name / family name as written (keep original spelling & symbols)
- subtitle: optional secondary tag, ID, or level text if clearly shown (otherwise empty string)
- score: optional score / diamond / coin text if clearly shown (otherwise empty string)
- avatarBox: normalized bounding box [0..1000 scale] with { ymin, xmin, ymax, xmax } tightly framing ONLY that entry's circular or square profile avatar photo inside the ring/frame (exclude crowns, rank badges, and text labels below the photo).`;

    const runVisionParse = () =>
      ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: [
          {
            type: 'image',
            mime_type: mimeType,
            data: base64Body,
          },
          {
            type: 'text',
            text: prompt,
          },
        ],
        system_instruction:
          'You are a precision OCR and avatar-region detector for leaderboard screenshots. Return strictly valid JSON matching the schema.',
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              entries: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    rank: { type: 'integer', description: 'Leaderboard rank from 1 to 5' },
                    name: { type: 'string', description: 'Exact display name' },
                    subtitle: { type: 'string', description: 'Optional subtitle or ID' },
                    score: { type: 'string', description: 'Optional score or diamond text' },
                    avatarBox: {
                      type: 'object',
                      properties: {
                        ymin: { type: 'number', description: 'Top edge in 0..1000 coords' },
                        xmin: { type: 'number', description: 'Left edge in 0..1000 coords' },
                        ymax: { type: 'number', description: 'Bottom edge in 0..1000 coords' },
                        xmax: { type: 'number', description: 'Right edge in 0..1000 coords' },
                      },
                      required: ['ymin', 'xmin', 'ymax', 'xmax'],
                    },
                  },
                  required: ['rank', 'name', 'avatarBox'],
                },
              },
            },
            required: ['entries'],
          },
        },
      });

    try {
      let interaction;
      try {
        interaction = await runVisionParse();
      } catch (firstErr: unknown) {
        const firstMsg = firstErr instanceof Error ? firstErr.message : String(firstErr);
        if (firstMsg.includes('RESOURCE_EXHAUSTED') || firstMsg.includes('429')) {
          await new Promise((r) => setTimeout(r, 450));
          interaction = await runVisionParse();
        } else {
          throw firstErr;
        }
      }

      const rawText = interaction.output_text?.trim() || '{"entries":[]}';
      const parsedJson = JSON.parse(rawText) as { entries?: unknown[] };
      const rawEntries = Array.isArray(parsedJson.entries) ? parsedJson.entries : [];

      const seenRanks = new Set<number>();
      const cleanedEntries: ParsedTop5Entry[] = [];
      for (const item of rawEntries) {
        if (!item || typeof item !== 'object') continue;
        const rec = item as Record<string, unknown>;
        const rankNum = Number(rec.rank);
        const rank =
          Number.isInteger(rankNum) && rankNum >= 1 && rankNum <= 5
            ? rankNum
            : cleanedEntries.length + 1;
        if (rank < 1 || rank > 5 || seenRanks.has(rank)) continue;
        const name = typeof rec.name === 'string' ? rec.name.trim().slice(0, 80) : '';
        if (!name) continue;
        seenRanks.add(rank);
        cleanedEntries.push({
          rank,
          name,
          subtitle: typeof rec.subtitle === 'string' ? rec.subtitle.trim().slice(0, 80) : '',
          score: typeof rec.score === 'string' ? rec.score.trim().slice(0, 40) : '',
          avatarBox: normalizeAvatarBox(rec.avatarBox),
        });
      }

      cleanedEntries.sort((a, b) => a.rank - b.rank);
      if (cleanedEntries.length === 0) {
        res.status(422).json({
          error: 'Fotoğrafta okunabilir bir Top 5 listesi bulunamadı. Lütfen daha net bir tablo fotoğrafı yükleyin.',
        });
        return;
      }
      res.json({ entries: cleanedEntries });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID') || msg.includes('403')) {
        res.status(502).json({
          error: 'API anahtarı doğrulanamadı. Lütfen Settings > Secrets panelinden GEMINI_API_KEY ayarını kontrol edin.',
        });
        return;
      }
      if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
        res.status(429).json({
          error: 'Şu an yoğunluk var, lütfen birkaç saniye sonra tekrar deneyin.',
        });
        return;
      }
      res.status(500).json({ error: `Tablo fotoğrafı okunamadı: ${msg}` });
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API uç noktası bulunamadı.' });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FUNUP Türkiye sunucusu http://0.0.0.0:${PORT} adresinde hazır.`);
  });
}

void startServer();
