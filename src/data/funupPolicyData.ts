export interface LevelBonusTier {
  level: number;
  streamerIncome: number;
  bonusAmount: number;
}

export interface CommissionTier {
  grade: string;
  minDiamonds: number;
  maxDiamonds: number | null;
  rangeLabel: string;
  ratePercent: number;
}

export interface RoomBonusTier {
  incomeLabel: string;
  minHours: number;
  minMicUsers: number;
  ratePercent: number;
}

export interface ReferralMonthTier {
  monthLabel: string;
  activeStreamers: number;
  minDiamonds: number;
  minDiamondsLabel: string;
  bonusPercent: number;
}

export interface PolicyRuleItem {
  id: number;
  title: string;
  detail: string;
}

export const POLICY_PDF_PATH = '/assets/aistudio/FunUP_Ajans_poltikas__26.pdf.pdf_21084707.pdf';
export const POLICY_PDF_FILENAME = 'FUNUP-Ajans-ve-Yayinci-Policesi-2026.pdf';

export const EXCHANGE_RATES = {
  diamondsPerUsd: 16000,
  exitFeeCoinsPerUsd: 10000,
  exitConvertCoinsPerUsd: 8200,
  coinsPerMicRank: 100,
  welcomeBonusDiamonds: 50000,
  welcomeRequiredStreamers: 15,
  welcomeWaitDays: 7,
  maxReferralUsdPerMonth: 300,
};

export const GENERAL_AGENCY_RULES: PolicyRuleItem[] = [
  {
    id: 1,
    title: 'İlk Hafta Yayıncı Hedefi',
    detail: 'İlk 1 hafta içinde en az 10 yayıncı ajansa dahil edilmelidir.',
  },
  {
    id: 2,
    title: 'Ajans Kurucu Hesap Şartı',
    detail:
      'Ajans açılacak hesap yayıncı olmamalıdır. Mevcut bir ajansın üyesiyseniz yeni bir ajans açamazsınız.',
  },
  {
    id: 3,
    title: 'Aylık 1 Milyon Elmas Kotası',
    detail: 'Ajansın 1 ay içinde toplam 1.000.000 Elmas kotasını tamamlaması gerekir.',
  },
  {
    id: 4,
    title: 'Minimum 15 Aktif Yayıncı',
    detail:
      'Ay içinde ajansa bağlı en az 15 aktif yayıncı bulunmalıdır (Aktif yayıncı: haftalık en az 5 saat yayın yapan).',
  },
  {
    id: 5,
    title: '18+ Yaş Sınırı',
    detail: 'Kullanıcı 18 yaşını doldurmuş olmalıdır.',
  },
  {
    id: 6,
    title: '2 Ay Değerlendirme Süresi',
    detail: 'Bu şartlar sağlanamazsa 2 ay sonunda ajans kapatılır.',
  },
];

export const DAILY_TASKS = {
  broadcast: [
    { label: '100 dakika aktif mikrofon yayını', coins: 500 },
    { label: '200 dakika aktif mikrofon yayını', coins: 1000 },
  ],
  messaging: [
    { label: '3 yeni kullanıcı ile 6 tur mesajlaşma', coins: 1000 },
    { label: '6 yeni kullanıcı ile 6 tur mesajlaşma', coins: 2000 },
    { label: '10 yeni kullanıcı ile 6 tur mesajlaşma', coins: 4000 },
  ],
};

export const WEEKLY_LEVEL_BONUSES: LevelBonusTier[] = [
  { level: 1, streamerIncome: 50000, bonusAmount: 8000 },
  { level: 3, streamerIncome: 400000, bonusAmount: 65000 },
  { level: 4, streamerIncome: 1000000, bonusAmount: 160000 },
  { level: 5, streamerIncome: 2500000, bonusAmount: 400000 },
  { level: 7, streamerIncome: 4500000, bonusAmount: 810000 },
  { level: 8, streamerIncome: 5500000, bonusAmount: 990000 },
  { level: 9, streamerIncome: 7000000, bonusAmount: 1330000 },
  { level: 10, streamerIncome: 9000000, bonusAmount: 1620000 },
  { level: 12, streamerIncome: 12500000, bonusAmount: 2500000 },
  { level: 15, streamerIncome: 18000000, bonusAmount: 3600000 },
  { level: 17, streamerIncome: 22000000, bonusAmount: 4400000 },
  { level: 20, streamerIncome: 31000000, bonusAmount: 6200000 },
  { level: 22, streamerIncome: 38000000, bonusAmount: 8360000 },
  { level: 24, streamerIncome: 45000000, bonusAmount: 9900000 },
  { level: 25, streamerIncome: 55000000, bonusAmount: 12000000 },
  { level: 26, streamerIncome: 65000000, bonusAmount: 14000000 },
  { level: 27, streamerIncome: 75000000, bonusAmount: 16000000 },
  { level: 28, streamerIncome: 85000000, bonusAmount: 18000000 },
  { level: 29, streamerIncome: 100000000, bonusAmount: 20000000 },
  { level: 30, streamerIncome: 110000000, bonusAmount: 22000000 },
];

export const ROOM_DIAMOND_BONUSES: RoomBonusTier[] = [
  { incomeLabel: '≤ 200.000 Elmas', minHours: 7, minMicUsers: 21, ratePercent: 5 },
  { incomeLabel: '200.001 – 500.000 Elmas', minHours: 7, minMicUsers: 21, ratePercent: 7 },
  { incomeLabel: '500.001 – 10.000.000 Elmas', minHours: 7, minMicUsers: 21, ratePercent: 8 },
  { incomeLabel: '> 10.000.000 Elmas', minHours: 7, minMicUsers: 21, ratePercent: 10 },
];

export const AGENCY_COMMISSION_TIERS: CommissionTier[] = [
  { grade: 'J', minDiamonds: 0, maxDiamonds: 5000000, rangeLabel: '0 – 5 M', ratePercent: 22 },
  { grade: 'M', minDiamonds: 5000000, maxDiamonds: 50000000, rangeLabel: '5M – 50M', ratePercent: 25 },
  { grade: 'S', minDiamonds: 50000000, maxDiamonds: 100000000, rangeLabel: '50M – 100M', ratePercent: 27 },
  { grade: 'L', minDiamonds: 100000000, maxDiamonds: 500000000, rangeLabel: '100M – 500M', ratePercent: 29 },
  { grade: 'D', minDiamonds: 500000000, maxDiamonds: 1000000000, rangeLabel: '500M – 1000M', ratePercent: 32 },
  { grade: 'C', minDiamonds: 1000000000, maxDiamonds: 1500000000, rangeLabel: '1000M – 1500M', ratePercent: 35 },
  { grade: 'A', minDiamonds: 1500000000, maxDiamonds: null, rangeLabel: '≥ 1500M', ratePercent: 38 },
];

export const INVITE_COIN_PACKS = [
  { stage: 'Kayıt Ol', items: 'Profil Çerçevesi (6.000) + Oda Çerçevesi (10.500)', totalCoins: 16500 },
  { stage: 'İlk Yükleme', items: 'Özel Taç Çerçevesi (10.400) + İsim Kartı (24.500)', totalCoins: 34900 },
  { stage: 'Toplam 100.000 Jeton Yükleme', items: 'Ekstra Jeton Ödülü', totalCoins: 5000 },
  { stage: 'Toplam 500.000 Jeton Yükleme', items: 'Büyük Jeton Ödülü', totalCoins: 50000 },
];

export const AGENCY_REFERRAL_TIERS: ReferralMonthTier[] = [
  { monthLabel: '1. Ay', activeStreamers: 15, minDiamonds: 2000000, minDiamondsLabel: '2.000.000', bonusPercent: 10 },
  { monthLabel: '2. Ay', activeStreamers: 15, minDiamonds: 5000000, minDiamondsLabel: '5.000.000', bonusPercent: 10 },
  { monthLabel: '3. Ay', activeStreamers: 20, minDiamonds: 10000000, minDiamondsLabel: '10.000.000', bonusPercent: 10 },
];

export const STATUS_ENTRY_REWARDS = [
  {
    tier: 'B Seviyesi Özel Giriş',
    requirement: 'Ay içinde her biri en az 2.000.000 elmas gelirine ulaşan 2 veya daha fazla ajans yönlendiren ajans',
    duration: 'Takip eden ay boyunca 30 gün',
  },
  {
    tier: 'A Seviyesi Özel Giriş',
    requirement: 'Ay içinde her biri en az 2.000.000 elmas gelirine ulaşan 3 ajans yönlendiren ajans',
    duration: 'Takip eden ay boyunca 30 gün',
  },
  {
    tier: 'Ajans İsmi ile Kişiselleştirilmiş Giriş',
    requirement: 'Ay içinde her biri en az 2.000.000 elmas gelirine ulaşan 4 ajans yönlendiren ajans',
    duration: 'Takip eden ay boyunca 30 gün',
  },
];

export const TRANSFER_RULES: PolicyRuleItem[] = [
  { id: 1, title: 'Tek Ajanstan Limit', detail: 'Bir ajans farklı bir ajanstan en fazla 5 yayıncı alabilir.' },
  {
    id: 2,
    title: 'Aylık Toplam Limit',
    detail:
      'Bir ayda diğer bütün ajanslardan toplam en fazla 10 yayıncı transfer edilebilir ve yayıncının kendi isteğiyle katılmış olması gerekir (ücretli veya ücretsiz dahil).',
  },
  { id: 3, title: 'İhlal İadesi', detail: 'İhlal olduğu takdirde yayıncı eski ajansına geri transfer edilir.' },
  {
    id: 4,
    title: 'Ajans İçi Çekim Yasağı',
    detail: 'Farklı bir ajansın aktif yayıncısını uygulama içi kendi ajansınıza davet etmek yasaktır.',
  },
  {
    id: 5,
    title: 'Komisyon Cezası',
    detail: 'Davet yasağı ihlal edilirse davet eden ajans, son 30 günlük gelirinin %10 komisyon cezasını öder.',
  },
  { id: 6, title: 'Yayıncı Aylık Hakkı', detail: 'Bir yayıncı bir ay içinde sadece 2 kez transfer hakkına sahiptir.' },
  {
    id: 7,
    title: 'Hakaret Durumunda Ücretsiz Transfer',
    detail: 'Ajans sahibi yayıncısına sebepsiz küfür veya hakaret ederse yayıncı ücretsiz transfer hakkına sahip olur.',
  },
  {
    id: 8,
    title: 'Sebepsiz Atılma Koruması',
    detail:
      'Yayıncı, ajans sahibi tarafından sebepsiz yere ajans odasından atılırsa ve bu durum kanıtlanırsa yine ücretsiz transfer hakkı kazanır.',
  },
];

export const BAN_RULES: string[] = [
  'Kanıtlar ihlal gerçekleştikten sonraki 12 saat içinde gönderilmelidir; 12 saati geçen kanıtlara işlem yapılmaz.',
  'İhlallere işlem yapılabilmesi için ihlalin yapıldığı kişi şikâyet etmelidir.',
  'Odada geçen genel sohbet içinde edilen küfür veya hakaretlere işlem yapılmaz; sadece direkt şahsa edilen küfürler için işlem yapılır.',
  'Uygulama dışındaki olaylara işlem uygulanmaz (Reklam hariç). Uygulama dışında reklam yapıldığına dair şikâyet gelirse inceleme yapılır.',
  'İki hesapla yayın yapmak ban sebebidir. Tespit edilirse ikinci (daha sonra açılan) hesap banlanır; ilk hesapla yayıncılığa devam edilebilir.',
  'Çocuklara yönelik uygunsuz içerik, ima veya davranış kesinlikle tolere edilmez ve kalıcı ban ile sonuçlanır.',
  'Cinsel içerikli mesajlar, ima, paylaşım veya davranışlar ortam güvenliğini tehdit eder; durumun ağırlığına göre geçici ya da kalıcı ban uygulanır.',
];

export const BAN_DURATIONS = {
  insult: ['Uyarı', '3 Saat Ban', '6 Saat Ban'],
  profanity: ['1. İhlal: 3 Saat', '2. İhlal: 6 Saat', '3. İhlal: 12 Saat', '4.+ İhlal: Süre 2x katlanır (24s, 48s...)'],
  permanent: ['Uygulama / Rakip Reklamı', 'Özel Hayatın İhlali (Müstehcen Fotoğraf vb.)', 'Çocuk Güvenliği İhlali'],
};

export const MEMBERSHIP_AND_EXIT_RULES = {
  join: [
    'Yayıncılar ajansa katılmak için [Üyelik Daveti] başlatır veya alır.',
    'Ajans lideri başvuruyu onayladığında yayıncı ajansın resmi üyesi olur.',
    'Ajans lideri başvuruyu reddeder veya yanıt süresi aşılırsa yayıncı başka ajanslara başvuru yapabilir.',
    'Bir hesap aynı anda yalnızca bir ajansa bağlı olabilir.',
  ],
  freeExit: [
    'Kullanıcı FUNUP hesabını oluşturduktan sonraki ilk 5 gün içindeyse ve tek seferlik koşulsuz ayrılma hakkını daha önce kullanmamışsa ücretsiz ayrılabilir.',
    'Hesap oluşturma üzerinden 5 günden fazla geçmişse; mevcut ajanstaki geçerli gelir 5 USD altındaysa ve mevcut ajansa katılımı en az 30 gün olduysa ücretsiz ayrılabilir.',
  ],
  paidExit: [
    'Ayrılma ücreti mevcut ajanstaki geçerli gelirin %30’una göre hesaplanır (3 ay altı toplam katılım süresine, 3 ay ve üzeri son 3 aya göre).',
    'En az 25 ABD Doları, en çok 300 ABD Doları uygulanır.',
    'Bakiyedeki dolar yetersizse kesinti cinslerine otomatik devam edilir (10.000 Jeton = 1 Dolar).',
    'Yayıncı mevcut ajansından ayrılırsa bakiyesindeki dolar otomatik olarak 1 USD = 8.200 Jeton oranında jetona dönüştürülür.',
  ],
};

export const RESPONSIBILITY_AND_PRIVACY = {
  leaderDuties: [
    'Ajansa bağlı yayıncıların aktifliğini ve performansını sağlamak',
    'Yayıncıların uygulama kurallarına uygun hareket etmelerini denetlemek',
    'Ekip bağlılığını yönetmek ve uygulama yönetimi ile düzenli iletişim yürütmek',
    'Performans düşüklüğü veya kural ihlallerinde uygulama komisyon kesintisi veya iş birliği sonlandırma hakkını saklı tutar.',
  ],
  privacy: [
    'Ajans lideri, kendisine iletilen finansal bilgi, operasyonel veri, ticari strateji, teknik altyapı ve işleyiş süreçlerinin gizli bilgi olduğunu kabul eder.',
    'Bu bilgiler üçüncü şahıslarla, rakip platformlarla veya kamuya açık ortamlarda izinsiz paylaşılamaz.',
    'Gizlilik yükümlülüğü ajans sözleşmesi sona erdikten sonra dahi süresiz olarak geçerliliğini korur.',
    'İşbu sözleşme 01.01.2026 tarihi itibarıyla yürürlüktedir.',
  ],
};
