export interface ServerUserRecord {
  id: number;
  employeeCode: string;
  identifier: string;
  fullName: string;
  email: string;
  phone: string;
  role: 'customer' | 'staff' | 'admin';
  department: string;
  position: string;
  monthlyTaskTarget: number;
  status: 'Active' | 'Inactive';
  passwordHash: string;
  passwordSalt: string;
  tokenVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface ServerStoreProduct {
  id: number;
  sku: string;
  modelName?: string;
  officialTitle?: string;
  officialUrl?: string;
  name: string;
  category: string;
  flavor: string;
  description: string;
  price: number;
  stock: number;
  isFeatured: boolean;
  totalSold: number;
  promoDiscount: number;
  promoLabel?: string;
  image: string;
}

export interface ServerOrderItemLine {
  productId: number;
  name: string;
  qty: number;
  unitPrice: number;
}

export interface ServerStoreOrder {
  orderNumber: string;
  customerId?: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  address: string;
  city: string;
  notes: string;
  paymentMethod: string;
  paymentStatus: 'Lunas' | 'Termin' | 'Termin B2B' | 'Menunggu Pembayaran' | 'Dibatalkan';
  orderStatus: string;
  totalAmount: number;
  items: OrderItemLineAlias[];
  createdAt: string;
  createdAtMs?: number;
}

type OrderItemLineAlias = ServerOrderItemLine;

export interface ServerB2bPic {
  id: number;
  fullName: string;
  jobTitle: string;
  department: string;
  whatsappPhone: string;
  email: string;
  relationshipNotes: string;
  isPrimary: boolean;
}

export interface ServerB2bActivity {
  id: number;
  activityType: 'Communication' | 'Follow-up' | 'Note' | 'Audit';
  channel: string;
  summary: string;
  detail: string;
  nextFollowUpDate?: string;
  isFollowUpDone: boolean;
  createdBy: string;
  createdAt: string;
  createdAtMs?: number;
}

export const SERVER_CUSTOMER_SOURCES = [
  'Instagram',
  'TikTok',
  'Facebook',
  'Google',
  'WhatsApp',
  'Marketplace',
  'Rekomendasi Teman/Keluarga',
  'Datang Langsung ke Toko',
  'Lainnya',
  'Belum Diketahui',
] as const;

export type ServerCustomerSource = (typeof SERVER_CUSTOMER_SOURCES)[number];

export interface ServerUtmParams {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  landingPath?: string;
  capturedAtMs?: number;
}

export interface ServerCustomerSourceHistoryEntry {
  id: number;
  previousSource: string;
  nextSource: string;
  reason: string;
  editedBy: string;
  editedAt: string;
  editedAtMs: number;
}

export interface ServerB2bCompanyOrder {
  id: number;
  orderNumber: string;
  productId?: number;
  productName: string;
  qty: number;
  grossAmountIdr: number;
  discountPercent: number;
  discountFixedIdr: number;
  netAmountIdr: number;
  paymentStatus: 'Lunas' | 'Termin' | 'Termin B2B' | 'Menunggu Pembayaran' | 'Dibatalkan';
  orderDate: string;
  orderDateMs: number;
  notes: string;
  couponCode?: string;
  rewardTitle?: string;
  createdBy: string;
  createdAt: string;
}

export interface ServerB2bCompany {
  id: number;
  ptName: string;
  brandName: string;
  industry: string;
  address: string;
  city: string;
  province?: string;
  country: string;
  website: string;
  companyPhone: string;
  companyEmail: string;
  npwp: string;
  companySize: string;
  leadSource: string;
  customerSource?: ServerCustomerSource;
  firstTouchAttribution?: string;
  lastTouchAttribution?: string;
  campaignName?: string;
  utmParams?: ServerUtmParams;
  sourceHistory?: ServerCustomerSourceHistoryEntry[];
  approvedGoldDiscount15?: boolean;
  approvedGoldDiscountBy?: string;
  approvedGoldDiscountAt?: string;
  interestedProduct: string;
  businessNeeds: string;
  estimatedValueIdr: number;
  discountPercent?: number;
  discountFixedIdr?: number;
  discountCode?: string;
  discountNote?: string;
  discountedValueIdr?: number;
  cooperationNotes: string;
  assignedStaff: string;
  prospectStatus: string;
  initialCommunicationNote: string;
  isCustomer: boolean;
  isArchived: boolean;
  approvedAt?: string;
  approvedAtMs?: number;
  convertedAt?: string;
  convertedBy?: string;
  createdAt: string;
  createdAtMs?: number;
  pics: ServerB2bPic[];
  activities: ServerB2bActivity[];
  orders?: ServerB2bCompanyOrder[];
}

export interface ServerB2bDiscountOffer {
  id: number;
  code: string;
  title: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  minOrderIdr: number;
  minQty: number;
  maxDiscountIdr?: number;
  targetScope: 'all' | 'company' | 'product';
  targetCompanyId?: number;
  targetCompanyName?: string;
  targetProductId?: number;
  targetProductName?: string;
  validUntil: string;
  notes?: string;
  isActive: boolean;
  createdBy: string;
  createdAt: string;
}

export interface ServerWorkScheduleItem {
  id: number;
  scheduleCode: string;
  companyId: number;
  ptName: string;
  brandName?: string;
  industry: string;
  city: string;
  companyPicName?: string;
  companyPicPhone?: string;
  picUsername: string;
  picFullName: string;
  activityTitle: string;
  notes: string;
  scheduledDate: string;
  dueDate: string;
  dueTime: string;
  deadlineMs: number;
  status: 'Terjadwal' | 'Selesai';
  completedAt?: string;
  completedAtMs?: number | null;
  createdBy: string;
  createdAt: string;
  createdAtMs: number;
}

export interface ServerWorkOverdueNotification {
  id: number;
  scheduleId: number;
  scheduleCode: string;
  companyId: number;
  ptName: string;
  picUsername: string;
  picFullName: string;
  activityTitle: string;
  notes: string;
  dueDate: string;
  dueTime: string;
  deadlineMs: number;
  lateDurationLabel: string;
  title: string;
  message: string;
  targetAudience: 'admin';
  isRead: boolean;
  isResolved: boolean;
  createdAt: string;
  createdAtMs: number;
}

export type ServerLoyaltyTier = 'Bronze' | 'Silver' | 'Gold' | 'Platinum';

export interface ServerLoyaltyConfig {
  recencyWeight: number;
  frequencyWeight: number;
  monetaryWeight: number;
  furnitureInactivityCycleDays: number;
  gold15DiscountEnabledByAdmin: boolean;
  tierRules: Array<{
    tier: ServerLoyaltyTier;
    minScore: number;
    benefitSummary: string;
    defaultDiscountPercent: number;
    requiresAdminApproval: boolean;
  }>;
  updatedAt?: string;
  updatedBy?: string;
}

export interface ServerEarlyWarningThresholds {
  furnitureInactivityDays: number;
  loyalInactivityDays: number;
  frequencyDropPct: number;
  retentionDropPct: number;
  emailOpenDropPct: number;
  complaintSpikePct: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface ServerCrmDatabase {
  products: ServerStoreProduct[];
  orders: ServerStoreOrder[];
  b2bCompanies: ServerB2bCompany[];
  b2bDiscounts: ServerB2bDiscountOffer[];
  workSchedules: ServerWorkScheduleItem[];
  workNotifications: ServerWorkOverdueNotification[];
  marketingCosts: Array<Record<string, unknown>>;
  loyaltyConfig: ServerLoyaltyConfig;
  couponRedemptions: Array<Record<string, unknown>>;
  emailCampaigns: Array<Record<string, unknown>>;
  websitePromos: Array<Record<string, unknown>>;
  websiteEngagementEvents: Array<Record<string, unknown>>;
  customerSurveys: Array<Record<string, unknown>>;
  customerComplaints: Array<Record<string, unknown>>;
  earlyWarningThresholds: ServerEarlyWarningThresholds;
  earlyWarningCases: Array<Record<string, unknown>>;
  stockCuratedWarehouseApplied?: boolean;
  ruangrupaB2bRebrandApplied?: boolean;
  authPasscodesNormalizedV2?: boolean;
  users: ServerUserRecord[];
  settings: {
    companyName: string;
    email: string;
    whatsapp: string;
    address: string;
    announcement: string;
  };
  b2bDraft: unknown;
}

export function inferProvinceFromCity(city?: string): string {
  const c = (city || '').trim().toLowerCase();
  if (!c) return 'Belum Diketahui';
  if (c.includes('jakarta')) return 'DKI Jakarta';
  if (c.includes('tangerang') || c.includes('serpong') || c.includes('bsd') || c.includes('cilegon') || c.includes('serang')) return 'Banten';
  if (c.includes('bekasi') || c.includes('bandung') || c.includes('bogor') || c.includes('depok') || c.includes('karawang') || c.includes('cikarang') || c.includes('cirebon')) return 'Jawa Barat';
  if (c.includes('semarang') || c.includes('solo') || c.includes('surakarta')) return 'Jawa Tengah';
  if (c.includes('yogyakarta') || c.includes('jogja') || c.includes('sleman')) return 'DI Yogyakarta';
  if (c.includes('surabaya') || c.includes('malang') || c.includes('sidoarjo')) return 'Jawa Timur';
  if (c.includes('denpasar') || c.includes('bali') || c.includes('badung') || c.includes('uluwatu') || c.includes('seminyak')) return 'Bali';
  if (c.includes('medan')) return 'Sumatera Utara';
  if (c.includes('makassar')) return 'Sulawesi Selatan';
  if (c.includes('balikpapan') || c.includes('samarinda')) return 'Kalimantan Timur';
  return 'Lainnya';
}

export function inferCustomerSourceFromLeadSource(leadSource?: string): ServerCustomerSource {
  const s = (leadSource || '').trim().toLowerCase();
  if (!s) return 'Belum Diketahui';
  if ((SERVER_CUSTOMER_SOURCES as readonly string[]).some((src) => src.toLowerCase() === s)) {
    return (SERVER_CUSTOMER_SOURCES as readonly string[]).find((src) => src.toLowerCase() === s) as ServerCustomerSource;
  }
  if (s.includes('instagram') || s.includes('ig')) return 'Instagram';
  if (s.includes('tiktok')) return 'TikTok';
  if (s.includes('facebook') || s.includes('fb')) return 'Facebook';
  if (s.includes('google') || s.includes('portal') || s.includes('website') || s.includes('seo')) return 'Google';
  if (s.includes('whatsapp') || s.includes('wa')) return 'WhatsApp';
  if (s.includes('marketplace') || s.includes('tokopedia') || s.includes('shopee')) return 'Marketplace';
  if (s.includes('refer') || s.includes('rekomendasi') || s.includes('partner')) return 'Rekomendasi Teman/Keluarga';
  if (s.includes('showroom') || s.includes('toko') || s.includes('kunjungan') || s.includes('forum') || s.includes('pameran')) return 'Datang Langsung ke Toko';
  if (s.includes('cold') || s.includes('outreach')) return 'Lainnya';
  return 'Belum Diketahui';
}

export function buildDefaultLoyaltyConfig(): ServerLoyaltyConfig {
  return {
    recencyWeight: 30,
    frequencyWeight: 35,
    monetaryWeight: 35,
    furnitureInactivityCycleDays: 180,
    gold15DiscountEnabledByAdmin: false,
    tierRules: [
      {
        tier: 'Bronze',
        minScore: 0,
        benefitSummary: 'Akses katalog layanan, jadwal konsultansi standar, dan riwayat pembelian.',
        defaultDiscountPercent: 0,
        requiresAdminApproval: true,
      },
      {
        tier: 'Silver',
        minScore: 40,
        benefitSummary: 'Prioritas survey lapangan & opsi potongan khusus berdasarkan persetujuan admin.',
        defaultDiscountPercent: 5,
        requiresAdminApproval: true,
      },
      {
        tier: 'Gold',
        minScore: 65,
        benefitSummary: 'Prioritas konsultansi material + opsi diskon khusus 15% jika ditetapkan & disetujui admin.',
        defaultDiscountPercent: 15,
        requiresAdminApproval: true,
      },
      {
        tier: 'Platinum',
        minScore: 85,
        benefitSummary: 'Dedicated Senior Consultant, review desain prioritas & negosiasi retainer tahunan.',
        defaultDiscountPercent: 20,
        requiresAdminApproval: true,
      },
    ],
  };
}

export function buildDefaultEarlyWarningThresholds(): ServerEarlyWarningThresholds {
  return {
    furnitureInactivityDays: 180,
    loyalInactivityDays: 120,
    frequencyDropPct: 30,
    retentionDropPct: 10,
    emailOpenDropPct: 25,
    complaintSpikePct: 25,
  };
}

function makeArchitecturalThumbSvg(code: string, subtitle: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120" fill="none"><rect width="160" height="120" rx="12" fill="#F6F3EC"/><rect x="8" y="8" width="144" height="104" rx="8" stroke="#DDD4C4" stroke-width="1.5" fill="#FAF8F4"/><path d="M26 76L62 42L98 76" stroke="#9A6B3F" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M74 76L104 48L134 76" stroke="#6E685F" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><rect x="44" y="58" width="36" height="24" rx="2" stroke="#24211D" stroke-width="1.75" fill="#EFEAE0"/><line x1="20" y1="88" x2="140" y2="88" stroke="#C59B6D" stroke-width="2"/><text x="20" y="28" fill="#9A6B3F" font-family="sans-serif" font-size="10" font-weight="700" letter-spacing="1">${code}</text><text x="20" y="103" fill="#6E685F" font-family="sans-serif" font-size="8.5" font-weight="600">${subtitle}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const CURATED_WAREHOUSE_STOCK_BY_ID: Record<number, number> = {
  1: 12,
  2: 8,
  3: 15,
  4: 10,
  5: 20,
  6: 14,
  7: 11,
};

export function getCuratedWarehouseStock(productId?: number): number {
  if (typeof productId === 'number' && CURATED_WAREHOUSE_STOCK_BY_ID[productId]) {
    return CURATED_WAREHOUSE_STOCK_BY_ID[productId];
  }
  const presets = [12, 8, 15, 10, 20, 14, 11];
  if (typeof productId === 'number' && productId > 0) {
    return presets[(productId - 1) % presets.length];
  }
  return 12;
}

export function buildRuangrupaPackages(): ServerStoreProduct[] {
  return [
    {
      id: 1,
      sku: 'RRP-FS-01',
      modelName: 'FEASIBILITY',
      officialTitle: 'Studi Kelayakan, Riset Pasar & Valuasi Tapak Komersial',
      name: 'Studi Kelayakan & Valuasi Komersial',
      category: 'Advisory & Valuasi',
      flavor: 'Analisis HBU, proyeksi ROI & studi serapan pasar',
      description:
        'Kajian kelayakan finansial dan tata guna lahan komersial untuk proyek gedung perkantoran, ritel, hotel, maupun kawasan campuran sebelum keputusan akuisisi atau pengembangan.',
      price: 45000000,
      stock: 12,
      isFeatured: true,
      totalSold: 18,
      promoDiscount: 0,
      image: makeArchitecturalThumbSvg('RRP-FS-01', 'FEASIBILITY ADVISORY'),
    },
    {
      id: 2,
      sku: 'RRP-MP-02',
      modelName: 'MASTERPLAN',
      officialTitle: 'Perencanaan Masterplan Kawasan & Zoning Komersial',
      name: 'Masterplan Kawasan & Zoning Komersial',
      category: 'Perencanaan Ruang',
      flavor: 'Konsep tata massa, KDB/KLB & sirkulasi kendaraan',
      description:
        'Penyusunan masterplan arsitektural kawasan bisnis, pergudangan terpadu, dan area komersial dengan optimalisasi rasio efisiensi lahan (GFA/NLA) serta kepatuhan tata ruang.',
      price: 65000000,
      stock: 8,
      isFeatured: true,
      totalSold: 14,
      promoDiscount: 0,
      image: makeArchitecturalThumbSvg('RRP-MP-02', 'MASTERPLAN ZONING'),
    },
    {
      id: 3,
      sku: 'RRP-OF-03',
      modelName: 'WORKSPACE',
      officialTitle: 'Konsultansi Tata Ruang & Fit-Out Kantor Korporat',
      name: 'Konsultansi & Fit-Out Kantor Korporat',
      category: 'Interior Komersial',
      flavor: 'Space planning ergonomis, akustik & material oak-travertine',
      description:
        'Perancangan tata letak kantor pusat, ruang direksi, dan zona kolaborasi korporat yang memaksimalkan produktivitas tim serta identitas visual perusahaan.',
      price: 38500000,
      stock: 15,
      isFeatured: true,
      totalSold: 26,
      promoDiscount: 0,
      image: makeArchitecturalThumbSvg('RRP-OF-03', 'CORPORATE WORKSPACE'),
    },
    {
      id: 4,
      sku: 'RRP-HL-04',
      modelName: 'HOSPITALITY',
      officialTitle: 'Konsep Interior, Material & Lobby Hotel / Resort',
      name: 'Konsep Interior & Lobby Hotel / Resort',
      category: 'Hospitality Design',
      flavor: 'Palet cream, beige, warm grey, oak & travertine premium',
      description:
        'Pendampingan desain arsitektur interior hospitality mulai dari lobby lounge, restoran, hingga unit kamar dengan kurasi material alami dan spesifikasi FF&E komersial.',
      price: 52000000,
      stock: 10,
      isFeatured: true,
      totalSold: 19,
      promoDiscount: 0,
      image: makeArchitecturalThumbSvg('RRP-HL-04', 'HOSPITALITY CONCEPT'),
    },
    {
      id: 5,
      sku: 'RRP-AM-05',
      modelName: 'RETAINER',
      officialTitle: 'Retainer Manajemen Aset, Tenant Mix & Okupansi',
      name: 'Retainer Manajemen Aset & Okupansi',
      category: 'Manajemen Aset',
      flavor: 'Strategi sewa komersial, tenant mix & efisiensi opex gedung',
      description:
        'Layanan advisory berkelanjutan untuk pemilik gedung komersial dan properti investasi guna meningkatkan okupansi tenant korporat serta nilai kapitalisasi aset.',
      price: 28000000,
      stock: 20,
      isFeatured: true,
      totalSold: 22,
      promoDiscount: 0,
      image: makeArchitecturalThumbSvg('RRP-AM-05', 'ASSET MANAGEMENT'),
    },
    {
      id: 6,
      sku: 'RRP-MEP-06',
      modelName: 'TECH-AUDIT',
      officialTitle: 'Audit Teknis Struktur, MEP & Sertifikasi Bangunan Hijau',
      name: 'Audit Struktur, MEP & Bangunan Hijau',
      category: 'Audit Teknis',
      flavor: 'Due diligence teknis pra-akuisisi & kesiapan SLF',
      description:
        'Inspeksi menyeluruh sistem mekanikal, elektrikal, tata udara, dan kelaikan struktur bangunan untuk transaksi properti, perpanjangan SLF, maupun sertifikasi efisiensi energi.',
      price: 32000000,
      stock: 14,
      isFeatured: false,
      totalSold: 16,
      promoDiscount: 0,
      image: makeArchitecturalThumbSvg('RRP-MEP-06', 'TECHNICAL AUDIT'),
    },
    {
      id: 7,
      sku: 'RRP-STG-07',
      modelName: 'SHOW-UNIT',
      officialTitle: 'Desain Show Unit Properti & Marketing Gallery',
      name: 'Desain Show Unit & Marketing Gallery',
      category: 'Marketing Properti',
      flavor: 'Staging unit apartemen/ruko siap jual & moodboard kurasi',
      description:
        'Konsep desain marketing gallery pengembang properti dan show unit residensial maupun komersial guna mempercepat konversi penjualan proyek properti.',
      price: 42000000,
      stock: 11,
      isFeatured: true,
      totalSold: 21,
      promoDiscount: 0,
      image: makeArchitecturalThumbSvg('RRP-STG-07', 'SHOW UNIT GALLERY'),
    },
  ];
}

export function buildRuangrupaDiscounts(): ServerB2bDiscountOffer[] {
  return [
    {
      id: 1,
      code: 'RRP-CORP-12',
      title: 'Retainer Advisory Kantor & Aset Komersial 12%',
      discountType: 'percent',
      discountValue: 12,
      minOrderIdr: 50000000,
      minQty: 2,
      targetScope: 'all',
      validUntil: '2026-12-31',
      notes: 'Berlaku untuk paket kontrak konsultansi multi-gedung atau retainer minimal 2 fase.',
      isActive: true,
      createdBy: 'A',
      createdAt: '15 Nov 2026',
    },
    {
      id: 2,
      code: 'RRP-HOSP-15',
      title: 'Paket Masterplan & Hospitality Advisory 15%',
      discountType: 'percent',
      discountValue: 15,
      minOrderIdr: 90000000,
      minQty: 2,
      targetScope: 'product',
      targetProductId: 4,
      targetProductName: 'Konsep Interior & Lobby Hotel / Resort',
      validUntil: '2026-12-31',
      notes: 'Khusus jaringan hotel, resor, apartemen servis, dan kawasan wisata terpadu.',
      isActive: true,
      createdBy: 'G',
      createdAt: '20 Nov 2026',
    },
  ];
}

export function buildInitialServerDb(nowMs: number = Date.now()): ServerCrmDatabase {
  const isoToday = new Date(nowMs).toISOString().slice(0, 10);
  const seededCompanies = buildExpandedB2bCompanies(nowMs);
  const seededSchedules = buildExpandedWorkSchedules(seededCompanies, nowMs);
  const seededWorkNotifs = syncOverdueWorkNotifications(seededSchedules, [], nowMs);

  return {
    products: buildRuangrupaPackages(),
    orders: [],
    b2bCompanies: seededCompanies,
    b2bDiscounts: buildRuangrupaDiscounts(),
    workSchedules: seededSchedules,
    workNotifications: seededWorkNotifs,
    marketingCosts: [],
    loyaltyConfig: buildDefaultLoyaltyConfig(),
    couponRedemptions: [],
    emailCampaigns: [],
    websitePromos: [],
    websiteEngagementEvents: [],
    customerSurveys: [],
    customerComplaints: [],
    earlyWarningThresholds: buildDefaultEarlyWarningThresholds(),
    earlyWarningCases: [],
    stockCuratedWarehouseApplied: true,
    ruangrupaB2bRebrandApplied: true,
    users: [
      {
        id: 1,
        employeeCode: 'ADM-001',
        identifier: '@admin',
        fullName: 'Administrator Ruangrupa',
        email: 'admin@ruangrupaproperti.id',
        phone: '081199001122',
        role: 'admin',
        department: 'Executive Management',
        position: 'Managing Partner / Admin',
        monthlyTaskTarget: 10,
        status: 'Active',
        passwordHash: '',
        passwordSalt: '',
        tokenVersion: 1,
        createdAt: isoToday,
        updatedAt: isoToday,
      },
      {
        id: 2,
        employeeCode: 'EMP-A',
        identifier: 'A',
        fullName: 'Karyawan A',
        email: 'a.team@ruangrupaproperti.id',
        phone: '081288990001',
        role: 'staff',
        department: 'Advisory & Valuasi',
        position: 'Senior Property Consultant',
        monthlyTaskTarget: 8,
        status: 'Active',
        passwordHash: '',
        passwordSalt: '',
        tokenVersion: 1,
        createdAt: isoToday,
        updatedAt: isoToday,
      },
      {
        id: 3,
        employeeCode: 'EMP-S',
        identifier: 'S',
        fullName: 'Karyawan S',
        email: 's.team@ruangrupaproperti.id',
        phone: '081288990002',
        role: 'staff',
        department: 'Client Relations',
        position: 'Client Relations Lead',
        monthlyTaskTarget: 8,
        status: 'Active',
        passwordHash: '',
        passwordSalt: '',
        tokenVersion: 1,
        createdAt: isoToday,
        updatedAt: isoToday,
      },
      {
        id: 4,
        employeeCode: 'EMP-C',
        identifier: 'C',
        fullName: 'Karyawan C',
        email: 'c.team@ruangrupaproperti.id',
        phone: '081288990003',
        role: 'staff',
        department: 'Corporate Leasing',
        position: 'Commercial Leasing Advisor',
        monthlyTaskTarget: 8,
        status: 'Active',
        passwordHash: '',
        passwordSalt: '',
        tokenVersion: 1,
        createdAt: isoToday,
        updatedAt: isoToday,
      },
      {
        id: 5,
        employeeCode: 'EMP-G',
        identifier: 'G',
        fullName: 'Karyawan G',
        email: 'g.team@ruangrupaproperti.id',
        phone: '081288990004',
        role: 'staff',
        department: 'Desain & Fit-Out',
        position: 'Commercial Interior Lead',
        monthlyTaskTarget: 8,
        status: 'Active',
        passwordHash: '',
        passwordSalt: '',
        tokenVersion: 1,
        createdAt: isoToday,
        updatedAt: isoToday,
      },
      {
        id: 6,
        employeeCode: 'EMP-F',
        identifier: 'F',
        fullName: 'Karyawan F',
        email: 'f.team@ruangrupaproperti.id',
        phone: '081288990005',
        role: 'staff',
        department: 'Audit Teknis',
        position: 'Technical & MEP Specialist',
        monthlyTaskTarget: 8,
        status: 'Active',
        passwordHash: '',
        passwordSalt: '',
        tokenVersion: 1,
        createdAt: isoToday,
        updatedAt: isoToday,
      },
    ],
    settings: {
      companyName: 'Ruangrupa Properti',
      email: 'consultancy@ruangrupaproperti.id',
      whatsapp: '+62 811-9008-7766',
      address: 'Jl. Kemang Raya No. 48, Jakarta Selatan 12730',
      announcement:
        'Platform CRM terpadu untuk konsultansi properti komersial, studi kelayakan lahan, masterplan kawasan, dan advisory interior.',
    },
    b2bDraft: null,
  };
}

function fmtIdDate(ms: number, withTime = false): string {
  const d = new Date(ms);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const base = `${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`;
  if (!withTime) return base;
  return `${base}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function buildExpandedB2bCompanies(nowMs: number = Date.now()): ServerB2bCompany[] {
  const dayMs = 86400000;
  const isoAt = (daysAgo: number) => new Date(nowMs - daysAgo * dayMs).toISOString().slice(0, 10);

  const makeOrder = (
    id: number,
    orderNumber: string,
    productId: number,
    productName: string,
    qty: number,
    unitPrice: number,
    discountPercent: number,
    daysAgo: number,
    paymentStatus: 'Lunas' | 'Termin' | 'Termin B2B' | 'Menunggu Pembayaran',
    createdBy: string,
    notes: string
  ): ServerB2bCompanyOrder => {
    const grossAmountIdr = qty * unitPrice;
    const netAmountIdr = Math.round(grossAmountIdr * (1 - discountPercent / 100));
    return {
      id,
      orderNumber,
      productId,
      productName,
      qty,
      grossAmountIdr,
      discountPercent,
      discountFixedIdr: 0,
      netAmountIdr,
      paymentStatus,
      orderDate: isoAt(daysAgo),
      orderDateMs: nowMs - daysAgo * dayMs,
      notes,
      createdBy,
      createdAt: fmtIdDate(nowMs - daysAgo * dayMs),
    };
  };

  return [
    {
      id: 1,
      ptName: 'PT Arsitektur Ruang Nusantara',
      brandName: 'Nusantara Commercial Hub',
      industry: 'Korporasi & Perkantoran',
      address: 'Kawasan CBD Alam Sutera Kav. 14, Tangerang Selatan',
      city: 'Tangerang',
      country: 'Indonesia',
      website: 'https://ruangnusantara.co.id',
      companyPhone: '021-8998-7766',
      companyEmail: 'procurement@ruangnusantara.co.id',
      npwp: '01.234.567.8-012.000',
      companySize: '51 - 200 Karyawan',
      leadSource: 'Portal Ruangrupa Properti',
      interestedProduct: 'Konsultansi & Fit-Out Kantor Korporat, Studi Kelayakan & Valuasi Komersial',
      businessNeeds: 'Kajian tata ruang gedung perkantoran 6 lantai serta konsultansi fit-out kantor korporat Alam Sutera.',
      estimatedValueIdr: 120000000,
      cooperationNotes: 'Membutuhkan survei lokasi dan jadwal presentasi konsep ruang kerja modern ke direksi.',
      assignedStaff: 'A',
      prospectStatus: 'Negotiation',
      initialCommunicationNote: 'Kontak utama merespons positif proposal space planning dan valuasi efisiensi lantai.',
      isCustomer: false,
      isArchived: false,
      createdAt: fmtIdDate(nowMs - 19 * dayMs),
      createdAtMs: nowMs - 19 * dayMs,
      pics: [
        {
          id: 1,
          fullName: 'Irwan Wijaya',
          jobTitle: 'Head of Real Estate & Procurement',
          department: 'Corporate Real Estate',
          whatsappPhone: '081299887766',
          email: 'irwan@ruangnusantara.co.id',
          relationshipNotes: 'Decision Maker utama persetujuan konsultan properti & fit-out',
          isPrimary: true,
        },
      ],
      activities: [
        {
          id: 1,
          activityType: 'Follow-up',
          channel: 'WhatsApp',
          summary: 'Follow-up proposal konsultansi fit-out gedung 6 lantai Alam Sutera',
          detail: 'Kirim deck analisis NLA/GFA serta timeline pengerjaan desain & supervisi.',
          nextFollowUpDate: '2026-12-04',
          isFollowUpDone: false,
          createdBy: 'A',
          createdAt: fmtIdDate(nowMs - 9 * dayMs),
          createdAtMs: nowMs - 9 * dayMs,
        },
      ],
    },
    {
      id: 2,
      ptName: 'CV Graha Hunian Modern',
      brandName: 'Graha Residence & Co-Living',
      industry: 'Properti & Pengembang Residensial',
      address: 'Jl. Boulevard Kelapa Gading Blok LA No. 12',
      city: 'Jakarta Utara',
      country: 'Indonesia',
      website: 'https://grahahunian.id',
      companyPhone: '021-4584-9900',
      companyEmail: 'rina@grahahunian.id',
      npwp: '02.345.678.9-034.000',
      companySize: '201 - 500 Karyawan',
      leadSource: 'Referensi / Referral',
      interestedProduct: 'Desain Show Unit & Marketing Gallery, Studi Kelayakan & Valuasi Komersial',
      businessNeeds: 'Perancangan show unit tower residensial & kajian kelayakan komersial podium Kelapa Gading.',
      estimatedValueIdr: 195000000,
      cooperationNotes: 'Kontrak advisory aktif dengan termin bertahap per tahapan deliverable proyek.',
      assignedStaff: 'A',
      prospectStatus: 'Approved',
      initialCommunicationNote: 'Sudah disetujui dan resmi berstatus Klien Korporat Ruangrupa Properti.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(75),
      approvedAtMs: nowMs - 75 * dayMs,
      convertedAt: fmtIdDate(nowMs - 75 * dayMs),
      convertedBy: 'A',
      createdAt: fmtIdDate(nowMs - 90 * dayMs),
      createdAtMs: nowMs - 90 * dayMs,
      pics: [
        {
          id: 3,
          fullName: 'Rina Marlina',
          jobTitle: 'Direktur Pengembangan Proyek',
          department: 'Executive',
          whatsappPhone: '081388776655',
          email: 'rina@grahahunian.id',
          relationshipNotes: 'Penandatangan kontrak advisory utama',
          isPrimary: true,
        },
      ],
      activities: [
        {
          id: 2,
          activityType: 'Follow-up',
          channel: 'Telepon',
          summary: 'Evaluasi serah terima konsep show unit Tower B Kelapa Gading',
          detail: 'Pastikan revisi palet material travertine & pencahayaan lobby disetujui.',
          nextFollowUpDate: '2026-12-10',
          isFollowUpDone: false,
          createdBy: 'A',
          createdAt: fmtIdDate(nowMs - 4 * dayMs),
          createdAtMs: nowMs - 4 * dayMs,
        },
      ],
      orders: [
        makeOrder(1, 'B2B-2026-0001', 1, 'Studi Kelayakan & Valuasi Komersial', 2, 45000000, 10, 62, 'Lunas', 'A', 'Kajian kelayakan & proyeksi yield tower A-B.'),
        makeOrder(2, 'B2B-2026-0002', 7, 'Desain Show Unit & Marketing Gallery', 2, 42000000, 10, 28, 'Lunas', 'A', 'Desain show unit tipe studio & 2BR.'),
        makeOrder(3, 'B2B-2026-0006', 5, 'Retainer Manajemen Aset & Okupansi', 1, 28000000, 10, 4, 'Termin', 'A', 'Retainer optimasi sewa area ritel podium.'),
      ],
    },
    {
      id: 3,
      ptName: 'PT Indotama Hospitality Persada',
      brandName: 'Indotama Boutique Hotel',
      industry: 'Hotel & Hospitality',
      address: 'SCBD Equity Tower Lt. 22, Senayan',
      city: 'Jakarta Selatan',
      country: 'Indonesia',
      website: 'https://indotama.com',
      companyPhone: '021-5150-3344',
      companyEmail: 'hendra@indotama.com',
      npwp: '03.456.789.0-056.000',
      companySize: '> 500 Karyawan',
      leadSource: 'Forum Investasi Properti',
      interestedProduct: 'Konsep Interior & Lobby Hotel / Resort, Audit Struktur, MEP & Bangunan Hijau',
      businessNeeds: 'Konsep revitalisasi lobby & kamar tamu 5 properti butik hotel di Jakarta dan Bali.',
      estimatedValueIdr: 210000000,
      cooperationNotes: 'Pendampingan bertahap lintas properti Jakarta & Bali.',
      assignedStaff: 'G',
      prospectStatus: 'Approved',
      initialCommunicationNote: 'Moodboard material oak-beige-travertine disetujui komite desain Indotama.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(85),
      approvedAtMs: nowMs - 85 * dayMs,
      convertedAt: fmtIdDate(nowMs - 85 * dayMs),
      convertedBy: 'G',
      createdAt: fmtIdDate(nowMs - 100 * dayMs),
      createdAtMs: nowMs - 100 * dayMs,
      pics: [
        {
          id: 4,
          fullName: 'Hendra Kusuma',
          jobTitle: 'VP Asset & Hospitality Design',
          department: 'Design & Development',
          whatsappPhone: '081122334455',
          email: 'hendra@indotama.com',
          relationshipNotes: 'Penentu konsep interior dan audit kualitas properti hotel',
          isPrimary: true,
        },
      ],
      activities: [
        {
          id: 4,
          activityType: 'Follow-up',
          channel: 'Meeting',
          summary: 'Presentasi progres konsep lobby & kamar properti Seminyak',
          detail: 'Approval spesifikasi finishing batu alam dan tata cahaya hangat.',
          nextFollowUpDate: '2026-11-26',
          isFollowUpDone: true,
          createdBy: 'G',
          createdAt: fmtIdDate(nowMs - 3 * dayMs),
          createdAtMs: nowMs - 3 * dayMs,
        },
      ],
      orders: [
        makeOrder(1, 'B2B-2026-0003', 4, 'Konsep Interior & Lobby Hotel / Resort', 2, 52000000, 15, 70, 'Lunas', 'G', 'Revitalisasi lobby & lounge Senayan.'),
        makeOrder(2, 'B2B-2026-0004', 4, 'Konsep Interior & Lobby Hotel / Resort', 2, 52000000, 15, 36, 'Lunas', 'G', 'Pengembangan sayap vila Seminyak Bali.'),
        makeOrder(3, 'B2B-2026-0005', 6, 'Audit Struktur, MEP & Bangunan Hijau', 1, 32000000, 10, 5, 'Lunas', 'G', 'Audit MEP & sertifikasi efisiensi energi.'),
      ],
    },
    {
      id: 4,
      ptName: 'PT Kreasi Klinik & Edukasi Jatim',
      brandName: 'Kreasi Hub Surabaya',
      industry: 'Pendidikan & Fasilitas Publik',
      address: 'Jl. Raya Darmo Permai III No. 28',
      city: 'Surabaya',
      country: 'Indonesia',
      website: 'https://kreasihub.id',
      companyPhone: '031-8432-5511',
      companyEmail: 'partner@kreasihub.id',
      npwp: '04.112.223.4-605.000',
      companySize: '51 - 200 Karyawan',
      leadSource: 'Cold Outreach Advisory',
      interestedProduct: 'Masterplan Kawasan & Zoning Komersial',
      businessNeeds: 'Penataan masterplan kampus terpadu dan zona fasilitas publik Surabaya Barat.',
      estimatedValueIdr: 95000000,
      cooperationNotes: 'Menunggu persetujuan penawaran kajian zoning & tata massa.',
      assignedStaff: 'G',
      prospectStatus: 'Quotation Sent',
      initialCommunicationNote: 'Proposal resmi Ruangrupa Properti telah dikirim ke Direktur Operasional.',
      isCustomer: false,
      isArchived: false,
      createdAt: fmtIdDate(nowMs - 9 * dayMs),
      createdAtMs: nowMs - 9 * dayMs,
      pics: [
        {
          id: 5,
          fullName: 'Bagas Prakoso',
          jobTitle: 'Commercial Director',
          department: 'Commercial',
          whatsappPhone: '081577889900',
          email: 'bagas@kreasihub.id',
          relationshipNotes: 'Kontak negosiasi masterplan fasilitas kampus',
          isPrimary: true,
        },
      ],
      activities: [
        {
          id: 3,
          activityType: 'Follow-up',
          channel: 'Meeting',
          summary: 'Review penawaran QUO-RRP-2026-041 dengan Pak Bagas',
          detail: 'Konfirmasi cakupan kajian KDB/KLB dan tata sirkulasi kawasan.',
          nextFollowUpDate: '2026-12-02',
          isFollowUpDone: false,
          createdBy: 'G',
          createdAt: fmtIdDate(nowMs - 7 * dayMs),
          createdAtMs: nowMs - 7 * dayMs,
        },
      ],
    },
    {
      id: 5,
      ptName: 'PT Awan Digital Nusantara',
      brandName: 'AwanCloud HQ',
      industry: 'Teknologi & SaaS',
      address: 'Menara Karya Lt. 18, Kuningan',
      city: 'Jakarta Selatan',
      country: 'Indonesia',
      website: 'https://awandigital.id',
      companyPhone: '021-5790-2211',
      companyEmail: 'ops@awandigital.id',
      npwp: '05.221.334.1-011.000',
      companySize: '201 - 500 Karyawan',
      leadSource: 'Portal Ruangrupa Properti',
      interestedProduct: 'Konsultansi & Fit-Out Kantor Korporat',
      businessNeeds: 'Ekspansi ruang kerja 3 lantai di Kuningan dengan desain akustik & ruang kolaborasi.',
      estimatedValueIdr: 155000000,
      cooperationNotes: 'Kontrak tahunan ekspansi workstation & ruang rapat HQ Jakarta.',
      assignedStaff: 'A',
      prospectStatus: 'Approved',
      initialCommunicationNote: 'Order advisory rutin tiap ekspansi lantai kantor.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(125),
      approvedAtMs: nowMs - 125 * dayMs,
      convertedAt: fmtIdDate(nowMs - 125 * dayMs),
      convertedBy: 'A',
      createdAt: fmtIdDate(nowMs - 135 * dayMs),
      createdAtMs: nowMs - 135 * dayMs,
      pics: [
        {
          id: 6,
          fullName: 'Dimas Prasetyo',
          jobTitle: 'VP Workplace Strategy',
          department: 'Workplace Ops',
          whatsappPhone: '081233445566',
          email: 'dimas@awandigital.id',
          relationshipNotes: 'Kontak ekspansi kantor Kuningan',
          isPrimary: true,
        },
      ],
      activities: [],
      orders: [
        makeOrder(1, 'B2B-2026-0007', 3, 'Konsultansi & Fit-Out Kantor Korporat', 2, 38500000, 12, 118, 'Lunas', 'A', 'Desain lantai 18 & zona engineering.'),
        makeOrder(2, 'B2B-2026-0008', 6, 'Audit Struktur, MEP & Bangunan Hijau', 1, 32000000, 12, 58, 'Lunas', 'A', 'Audit tata udara & beban listrik ruang server.'),
        makeOrder(3, 'B2B-2026-0009', 3, 'Konsultansi & Fit-Out Kantor Korporat', 1, 38500000, 12, 12, 'Lunas', 'A', 'Ekspansi lantai 19 divisi produk.'),
      ],
    },
    {
      id: 6,
      ptName: 'RS Mitra Sehat Sentosa',
      brandName: 'Mitra Sehat Medical Tower',
      industry: 'Kesehatan & Rumah Sakit',
      address: 'Jl. Jenderal Ahmad Yani No. 45',
      city: 'Bekasi',
      country: 'Indonesia',
      website: 'https://mitrasehat.co.id',
      companyPhone: '021-8890-4455',
      companyEmail: 'logistik@mitrasehat.co.id',
      npwp: '06.332.445.2-407.000',
      companySize: '> 500 Karyawan',
      leadSource: 'Referensi / Referral',
      interestedProduct: 'Audit Struktur, MEP & Bangunan Hijau, Konsep Interior & Lobby Hotel / Resort',
      businessNeeds: 'Kajian perluasan sayap rawat inap VIP dan audit teknis MEP standar rumah sakit.',
      estimatedValueIdr: 140000000,
      cooperationNotes: 'Prioritas kepatuhan SLF dan alur sirkulasi pasien.',
      assignedStaff: 'S',
      prospectStatus: 'Approved',
      initialCommunicationNote: 'Disetujui manajemen rumah sakit untuk sayap rawat inap baru.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(95),
      approvedAtMs: nowMs - 95 * dayMs,
      convertedAt: fmtIdDate(nowMs - 95 * dayMs),
      convertedBy: 'S',
      createdAt: fmtIdDate(nowMs - 110 * dayMs),
      createdAtMs: nowMs - 110 * dayMs,
      pics: [
        {
          id: 7,
          fullName: 'dr. Ratna Sari',
          jobTitle: 'Kepala Pengembangan Fasilitas',
          department: 'General Affairs',
          whatsappPhone: '081377665544',
          email: 'ratna@mitrasehat.co.id',
          relationshipNotes: 'Penanggung jawab fasilitas gedung rumah sakit',
          isPrimary: true,
        },
      ],
      activities: [],
      orders: [
        makeOrder(1, 'B2B-2026-0010', 6, 'Audit Struktur, MEP & Bangunan Hijau', 2, 32000000, 10, 78, 'Lunas', 'S', 'Audit kelayakan struktur & MEP sayap timur.'),
        makeOrder(2, 'B2B-2026-0011', 4, 'Konsep Interior & Lobby Hotel / Resort', 1, 52000000, 12, 21, 'Lunas', 'S', 'Desain lobby hospitality & lounge keluarga VIP.'),
      ],
    },
    {
      id: 7,
      ptName: 'PT Kopi Senja Sejahtera',
      brandName: 'Kopi Senja Flagship Property',
      industry: 'Komersial F&B & Ritel',
      address: 'Jl. Senopati No. 64, Kebayoran Baru',
      city: 'Jakarta Selatan',
      country: 'Indonesia',
      website: 'https://kopisenja.id',
      companyPhone: '021-7220-8811',
      companyEmail: 'expansion@kopisenja.id',
      npwp: '07.441.556.3-013.000',
      companySize: '51 - 200 Karyawan',
      leadSource: 'Forum Investasi Properti',
      interestedProduct: 'Studi Kelayakan & Valuasi Komersial, Desain Show Unit & Marketing Gallery',
      businessNeeds: 'Evaluasi lokasi ekspansi flagship store dan desain konsep flagship ruang komersial.',
      estimatedValueIdr: 115000000,
      cooperationNotes: 'Repeat advisory setiap pembukaan lokasi flagship di Jakarta & Tangerang.',
      assignedStaff: 'S',
      prospectStatus: 'Approved',
      initialCommunicationNote: 'Konsep arsitektur earthy & oak menyatu dengan brand identity klien.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(105),
      approvedAtMs: nowMs - 105 * dayMs,
      convertedAt: fmtIdDate(nowMs - 105 * dayMs),
      convertedBy: 'S',
      createdAt: fmtIdDate(nowMs - 115 * dayMs),
      createdAtMs: nowMs - 115 * dayMs,
      pics: [
        {
          id: 8,
          fullName: 'Kevin Tanoto',
          jobTitle: 'Founder & Expansion Director',
          department: 'Real Estate & Store Ops',
          whatsappPhone: '081199882233',
          email: 'kevin@kopisenja.id',
          relationshipNotes: 'Pengambil keputusan akuisisi sewa lokasi & desain outlet',
          isPrimary: true,
        },
      ],
      activities: [],
      orders: [
        makeOrder(1, 'B2B-2026-0012', 1, 'Studi Kelayakan & Valuasi Komersial', 1, 45000000, 10, 92, 'Lunas', 'S', 'Riset trafik & valuasi sewa area Senopati.'),
        makeOrder(2, 'B2B-2026-0013', 7, 'Desain Show Unit & Marketing Gallery', 1, 42000000, 10, 48, 'Lunas', 'S', 'Konsep flagship store Kemang.'),
        makeOrder(3, 'B2B-2026-0014', 5, 'Retainer Manajemen Aset & Okupansi', 1, 28000000, 10, 7, 'Lunas', 'S', 'Negosiasi kontrak sewa cabang PIK.'),
      ],
    },
    {
      id: 8,
      ptName: 'PT Mega Ritel Mandiri',
      brandName: 'Mega Lifestyle Mall',
      industry: 'Ritel & Pusat Perbelanjaan',
      address: 'Jl. Thamrin Boulevard No. 10',
      city: 'Jakarta Pusat',
      country: 'Indonesia',
      website: 'https://megaritel.co.id',
      companyPhone: '021-3190-5500',
      companyEmail: 'storeops@megaritel.co.id',
      npwp: '08.552.667.4-022.000',
      companySize: '> 500 Karyawan',
      leadSource: 'Portal Ruangrupa Properti',
      interestedProduct: 'Retainer Manajemen Aset & Okupansi',
      businessNeeds: 'Kurasi ulang tenant mix pusat perbelanjaan & efisiensi ruang ritel lantai 1-3.',
      estimatedValueIdr: 98000000,
      cooperationNotes: 'Pembayaran termin 14 hari setelah laporan bulanan.',
      assignedStaff: 'C',
      prospectStatus: 'Approved',
      initialCommunicationNote: 'Fokus peningkatan yield sewa per meter persegi area komersial.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(65),
      approvedAtMs: nowMs - 65 * dayMs,
      convertedAt: fmtIdDate(nowMs - 65 * dayMs),
      convertedBy: 'C',
      createdAt: fmtIdDate(nowMs - 80 * dayMs),
      createdAtMs: nowMs - 80 * dayMs,
      pics: [
        {
          id: 9,
          fullName: 'Tania Wijaya',
          jobTitle: 'Leasing & Mall Asset Lead',
          department: 'Asset Management',
          whatsappPhone: '081244556677',
          email: 'tania@megaritel.co.id',
          relationshipNotes: 'Koordinator leasing seluruh lantai komersial',
          isPrimary: true,
        },
      ],
      activities: [],
      orders: [
        makeOrder(1, 'B2B-2026-0015', 5, 'Retainer Manajemen Aset & Okupansi', 2, 28000000, 10, 52, 'Lunas', 'C', 'Re-zoning tenant mix Q3.'),
        makeOrder(2, 'B2B-2026-0016', 5, 'Retainer Manajemen Aset & Okupansi', 1, 28000000, 10, 16, 'Termin', 'C', 'Advisory negosiasi anchor tenant baru.'),
      ],
    },
    {
      id: 9,
      ptName: 'PT Bank Dana Cakra',
      brandName: 'Bank Cakra Priority Lounge',
      industry: 'Perbankan & Keuangan',
      address: 'Jl. Jend. Sudirman Kav. 52-53',
      city: 'Jakarta Selatan',
      country: 'Indonesia',
      website: 'https://bankcakra.co.id',
      companyPhone: '021-5299-1000',
      companyEmail: 'ga.procurement@bankcakra.co.id',
      npwp: '09.663.778.5-091.000',
      companySize: '> 500 Karyawan',
      leadSource: 'Referensi / Referral',
      interestedProduct: 'Konsultansi & Fit-Out Kantor Korporat, Audit Struktur, MEP & Bangunan Hijau',
      businessNeeds: 'Standarisasi desain interior lounge nasabah prioritas & kantor wilayah.',
      estimatedValueIdr: 180000000,
      cooperationNotes: 'Konsultan resmi pengadaan desain cabang utama.',
      assignedStaff: 'C',
      prospectStatus: 'Approved',
      initialCommunicationNote: 'Lolos proses kurasi vendor perbankan nasional.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(98),
      approvedAtMs: nowMs - 98 * dayMs,
      convertedAt: fmtIdDate(nowMs - 98 * dayMs),
      convertedBy: 'C',
      createdAt: fmtIdDate(nowMs - 112 * dayMs),
      createdAtMs: nowMs - 112 * dayMs,
      pics: [
        {
          id: 10,
          fullName: 'Budianto Halim',
          jobTitle: 'Head of Premises & Corporate Real Estate',
          department: 'Premises Management',
          whatsappPhone: '081188776611',
          email: 'budianto@bankcakra.co.id',
          relationshipNotes: 'Kontak renovasi cabang prioritas',
          isPrimary: true,
        },
      ],
      activities: [],
      orders: [
        makeOrder(1, 'B2B-2026-0017', 3, 'Konsultansi & Fit-Out Kantor Korporat', 2, 38500000, 12, 84, 'Lunas', 'C', 'Priority Lounge Sudirman & Pondok Indah.'),
        makeOrder(2, 'B2B-2026-0018', 6, 'Audit Struktur, MEP & Bangunan Hijau', 1, 32000000, 10, 24, 'Lunas', 'C', 'Audit teknis gedung kantor wilayah.'),
      ],
    },
    {
      id: 10,
      ptName: 'PT Lintas Ekspedisi Nusantara',
      brandName: 'LintasLog Hub',
      industry: 'Logistik & Pergudangan',
      address: 'Kawasan Industri MM2100 Blok E2, Cikarang',
      city: 'Bekasi',
      country: 'Indonesia',
      website: 'https://lintaslog.id',
      companyPhone: '021-8980-3322',
      companyEmail: 'facility@lintaslog.id',
      npwp: '10.774.889.6-413.000',
      companySize: '201 - 500 Karyawan',
      leadSource: 'Cold Outreach Advisory',
      interestedProduct: 'Masterplan Kawasan & Zoning Komersial',
      businessNeeds: 'Optimalisasi tata letak gudang logistik modern & kantor hub Cikarang.',
      estimatedValueIdr: 130000000,
      cooperationNotes: 'Koordinasi langsung bersama tim teknik kawasan MM2100.',
      assignedStaff: 'A',
      prospectStatus: 'Approved',
      initialCommunicationNote: 'Disetujui oleh GM Operasional Cikarang.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(55),
      approvedAtMs: nowMs - 55 * dayMs,
      convertedAt: fmtIdDate(nowMs - 55 * dayMs),
      convertedBy: 'A',
      createdAt: fmtIdDate(nowMs - 70 * dayMs),
      createdAtMs: nowMs - 70 * dayMs,
      pics: [
        {
          id: 11,
          fullName: 'Teguh Santosa',
          jobTitle: 'Facility & Property Manager',
          department: 'Facility',
          whatsappPhone: '081322114455',
          email: 'teguh@lintaslog.id',
          relationshipNotes: 'Kontak pengembangan hub Cikarang',
          isPrimary: true,
        },
      ],
      activities: [],
      orders: [
        makeOrder(1, 'B2B-2026-0019', 2, 'Masterplan Kawasan & Zoning Komersial', 1, 65000000, 10, 42, 'Lunas', 'A', 'Masterplan sirkulasi truk & gudang MM2100.'),
        makeOrder(2, 'B2B-2026-0020', 3, 'Konsultansi & Fit-Out Kantor Korporat', 1, 38500000, 10, 10, 'Lunas', 'A', 'Desain ruang control tower operasional.'),
      ],
    },
    {
      id: 11,
      ptName: 'PT Karya Baja Presisi',
      brandName: 'Karya Industrial Estate',
      industry: 'Manufaktur & Kawasan Industri',
      address: 'Kawasan Industri KIIC Lot K-8, Karawang',
      city: 'Karawang',
      country: 'Indonesia',
      website: 'https://karyabaja.co.id',
      companyPhone: '0267-845-2200',
      companyEmail: 'purchasing@karyabaja.co.id',
      npwp: '11.885.990.7-408.000',
      companySize: '> 500 Karyawan',
      leadSource: 'Portal Ruangrupa Properti',
      interestedProduct: 'Audit Struktur, MEP & Bangunan Hijau, Masterplan Kawasan & Zoning Komersial',
      businessNeeds: 'Audit bangunan industri & penataan kantor teknik di kawasan KIIC Karawang.',
      estimatedValueIdr: 110000000,
      cooperationNotes: 'PO resmi per kuartal untuk asesmen fasilitas.',
      assignedStaff: 'F',
      prospectStatus: 'Approved',
      initialCommunicationNote: 'Fokus sertifikasi kelaikan bangunan (SLF) dan efisiensi energi.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(72),
      approvedAtMs: nowMs - 72 * dayMs,
      convertedAt: fmtIdDate(nowMs - 72 * dayMs),
      convertedBy: 'F',
      createdAt: fmtIdDate(nowMs - 85 * dayMs),
      createdAtMs: nowMs - 85 * dayMs,
      pics: [
        {
          id: 12,
          fullName: 'Wahyu Nugroho',
          jobTitle: 'Plant Facility Director',
          department: 'Procurement & Engineering',
          whatsappPhone: '081566778899',
          email: 'wahyu@karyabaja.co.id',
          relationshipNotes: 'Kontak kepatuhan bangunan & fasilitas pabrik',
          isPrimary: true,
        },
      ],
      activities: [],
      orders: [
        makeOrder(1, 'B2B-2026-0021', 6, 'Audit Struktur, MEP & Bangunan Hijau', 2, 32000000, 12, 60, 'Lunas', 'F', 'Audit struktur & SLF gedung produksi.'),
        makeOrder(2, 'B2B-2026-0022', 3, 'Konsultansi & Fit-Out Kantor Korporat', 1, 38500000, 10, 18, 'Lunas', 'F', 'Tata ruang kantor R&D Karawang.'),
      ],
    },
    {
      id: 12,
      ptName: 'PT Visual Kreasi Studio',
      brandName: 'VisiKrea Compound',
      industry: 'Properti Kreatif & Media',
      address: 'Jl. Kemang Timur No. 32',
      city: 'Jakarta Selatan',
      country: 'Indonesia',
      website: 'https://visikrea.studio',
      companyPhone: '021-7190-6677',
      companyEmail: 'studio@visikrea.studio',
      npwp: '12.996.101.8-014.000',
      companySize: '11 - 50 Karyawan',
      leadSource: 'Portofolio Arsitektur Ruangrupa',
      interestedProduct: 'Konsultansi & Fit-Out Kantor Korporat',
      businessNeeds: 'Transformasi bangunan ruko 4 lantai menjadi compound studio kreatif Kemang.',
      estimatedValueIdr: 72000000,
      cooperationNotes: 'Mengutamakan pencahayaan alami dan elemen batu travertine serta oak.',
      assignedStaff: 'G',
      prospectStatus: 'Approved',
      initialCommunicationNote: 'Kontrak cepat setelah sesi kurasi moodboard.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(90),
      approvedAtMs: nowMs - 90 * dayMs,
      convertedAt: fmtIdDate(nowMs - 90 * dayMs),
      convertedBy: 'G',
      createdAt: fmtIdDate(nowMs - 98 * dayMs),
      createdAtMs: nowMs - 98 * dayMs,
      pics: [
        {
          id: 13,
          fullName: 'Fajar Ramadhan',
          jobTitle: 'Creative Director',
          department: 'Creative',
          whatsappPhone: '081277889911',
          email: 'fajar@visikrea.studio',
          relationshipNotes: 'Memilih konsep arsitektural studio',
          isPrimary: true,
        },
      ],
      activities: [],
      orders: [
        makeOrder(1, 'B2B-2026-0023', 3, 'Konsultansi & Fit-Out Kantor Korporat', 1, 38500000, 10, 80, 'Lunas', 'G', 'Desain interior & akustik studio produksi.'),
        makeOrder(2, 'B2B-2026-0024', 5, 'Retainer Manajemen Aset & Okupansi', 1, 28000000, 10, 29, 'Lunas', 'G', 'Kurasi tenant retail lantai dasar.'),
      ],
    },
    {
      id: 13,
      ptName: 'PT Ruang Kolaborasi Jakarta',
      brandName: 'KolabSpace Properties',
      industry: 'Coworking & Komersial',
      address: 'Jl. Menteng Raya No. 29',
      city: 'Jakarta Pusat',
      country: 'Indonesia',
      website: 'https://kolabspace.id',
      companyPhone: '021-3908-7744',
      companyEmail: 'hello@kolabspace.id',
      npwp: '13.107.212.9-071.000',
      companySize: '51 - 200 Karyawan',
      leadSource: 'Forum Investasi Properti',
      interestedProduct: 'Studi Kelayakan & Valuasi Komersial, Konsultansi & Fit-Out Kantor Korporat',
      businessNeeds: 'Akuisisi & desain 3 gedung coworking baru di Menteng, Blok M, dan Tebet.',
      estimatedValueIdr: 175000000,
      cooperationNotes: 'Retainer korporat 12% aktif.',
      assignedStaff: 'C',
      prospectStatus: 'Approved',
      initialCommunicationNote: 'Mitra strategis pengembangan properti ruang kerja Jakarta.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(130),
      approvedAtMs: nowMs - 130 * dayMs,
      convertedAt: fmtIdDate(nowMs - 130 * dayMs),
      convertedBy: 'C',
      createdAt: fmtIdDate(nowMs - 140 * dayMs),
      createdAtMs: nowMs - 140 * dayMs,
      pics: [
        {
          id: 14,
          fullName: 'Nadia Putri',
          jobTitle: 'Head of Real Estate & Space',
          department: 'Expansion',
          whatsappPhone: '081388991100',
          email: 'nadia@kolabspace.id',
          relationshipNotes: 'Kontak ekspansi gedung baru',
          isPrimary: true,
        },
      ],
      activities: [],
      orders: [
        makeOrder(1, 'B2B-2026-0025', 1, 'Studi Kelayakan & Valuasi Komersial', 1, 45000000, 12, 120, 'Lunas', 'C', 'Valuasi gedung heritage Menteng Raya.'),
        makeOrder(2, 'B2B-2026-0026', 3, 'Konsultansi & Fit-Out Kantor Korporat', 2, 38500000, 12, 66, 'Lunas', 'C', 'Konsep ruang member Blok M & Tebet.'),
        makeOrder(3, 'B2B-2026-0027', 5, 'Retainer Manajemen Aset & Okupansi', 1, 28000000, 12, 8, 'Lunas', 'C', 'Review kontrak sewa jangka panjang.'),
      ],
    },
    {
      id: 14,
      ptName: 'PT Energi Surya Khatulistiwa',
      brandName: 'SuryaGreen Tower',
      industry: 'Energi & Gedung Berkelanjutan',
      address: 'Gedung Energy Lt. 15, SCBD',
      city: 'Jakarta Selatan',
      country: 'Indonesia',
      website: 'https://suryagreen.co.id',
      companyPhone: '021-5140-8899',
      companyEmail: 'procurement@suryagreen.co.id',
      npwp: '14.218.323.0-054.000',
      companySize: '201 - 500 Karyawan',
      leadSource: 'Cold Outreach Advisory',
      interestedProduct: 'Audit Struktur, MEP & Bangunan Hijau',
      businessNeeds: 'Sertifikasi Green Building dan retrofitting energi kantor SCBD.',
      estimatedValueIdr: 95000000,
      cooperationNotes: 'Menunggu persetujuan anggaran Q1 komite investasi.',
      assignedStaff: 'F',
      prospectStatus: 'Interested',
      initialCommunicationNote: 'Tertarik dengan metodologi audit efisiensi energi Ruangrupa Properti.',
      isCustomer: false,
      isArchived: false,
      createdAt: fmtIdDate(nowMs - 18 * dayMs),
      createdAtMs: nowMs - 18 * dayMs,
      pics: [
        {
          id: 15,
          fullName: 'Rizal Hakim',
          jobTitle: 'Corporate Real Estate Lead',
          department: 'Corporate',
          whatsappPhone: '081266554433',
          email: 'rizal@suryagreen.co.id',
          relationshipNotes: 'Menekankan standar bangunan hijau & ESG',
          isPrimary: true,
        },
      ],
      activities: [],
    },
    {
      id: 15,
      ptName: 'PT Jaringan Prima Telekom',
      brandName: 'PrimaTel Data Campus',
      industry: 'Telekomunikasi & Infrastruktur',
      address: 'Jl. Gatot Subroto Kav. 38',
      city: 'Jakarta Selatan',
      country: 'Indonesia',
      website: 'https://primatel.id',
      companyPhone: '021-5200-4400',
      companyEmail: 'workspace@primatel.id',
      npwp: '15.329.434.1-063.000',
      companySize: '> 500 Karyawan',
      leadSource: 'Portal Ruangrupa Properti',
      interestedProduct: 'Audit Struktur, MEP & Bangunan Hijau, Konsultansi & Fit-Out Kantor Korporat',
      businessNeeds: 'Due diligence bangunan untuk fasilitas NOC & kantor regional Gatot Subroto.',
      estimatedValueIdr: 112000000,
      cooperationNotes: 'Standar redundansi kelistrikan & ketahanan struktur.',
      assignedStaff: 'F',
      prospectStatus: 'Approved',
      initialCommunicationNote: 'Sudah menyelesaikan 2 fase audit & tata ruang NOC.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(50),
      approvedAtMs: nowMs - 50 * dayMs,
      convertedAt: fmtIdDate(nowMs - 50 * dayMs),
      convertedBy: 'F',
      createdAt: fmtIdDate(nowMs - 65 * dayMs),
      createdAtMs: nowMs - 65 * dayMs,
      pics: [
        {
          id: 16,
          fullName: 'Aditya Mahendra',
          jobTitle: 'Infrastructure & Property Mgr',
          department: 'Engineering',
          whatsappPhone: '081155443322',
          email: 'aditya@primatel.id',
          relationshipNotes: 'Kontak due diligence gedung infrastruktur',
          isPrimary: true,
        },
      ],
      activities: [],
      orders: [
        makeOrder(1, 'B2B-2026-0028', 6, 'Audit Struktur, MEP & Bangunan Hijau', 2, 32000000, 12, 40, 'Lunas', 'F', 'Due diligence struktur lantai data & MEP.'),
        makeOrder(2, 'B2B-2026-0029', 3, 'Konsultansi & Fit-Out Kantor Korporat', 1, 38500000, 10, 11, 'Lunas', 'F', 'Desain ruang operasi NOC 24/7.'),
      ],
    },
    {
      id: 16,
      ptName: 'PT Biofarma Medika Utama',
      brandName: 'BioMed Science Park',
      industry: 'Farmasi & Riset',
      address: 'Jl. Pasteur No. 41',
      city: 'Bandung',
      country: 'Indonesia',
      website: 'https://biomedlab.id',
      companyPhone: '022-2034-5566',
      companyEmail: 'ga@biomedlab.id',
      npwp: '16.430.545.2-423.000',
      companySize: '201 - 500 Karyawan',
      leadSource: 'Referensi / Referral',
      interestedProduct: 'Masterplan Kawasan & Zoning Komersial',
      businessNeeds: 'Penataan ulang zoning gedung riset dan kantor administrasi Bandung.',
      estimatedValueIdr: 82000000,
      cooperationNotes: 'Sedang tahap verifikasi dokumen konsultan.',
      assignedStaff: 'S',
      prospectStatus: 'Contacted',
      initialCommunicationNote: 'Sudah dijadwalkan survei tapak kawasan Pasteur Bandung.',
      isCustomer: false,
      isArchived: false,
      createdAt: fmtIdDate(nowMs - 15 * dayMs),
      createdAtMs: nowMs - 15 * dayMs,
      pics: [
        {
          id: 17,
          fullName: 'Lestari Dewi',
          jobTitle: 'Facility Planning Lead',
          department: 'Administration',
          whatsappPhone: '081344556622',
          email: 'lestari@biomedlab.id',
          relationshipNotes: 'Kontak perencanaan fasilitas Bandung',
          isPrimary: true,
        },
      ],
      activities: [],
    },
    {
      id: 17,
      ptName: 'CV Panggung Karya Indonesia',
      brandName: 'KaryaEvent & MICE Venue',
      industry: 'Konvensi & Properti Venue',
      address: 'Jl. BSD Boulevard Barat No. 8',
      city: 'Tangerang',
      country: 'Indonesia',
      website: 'https://karyaevent.id',
      companyPhone: '021-5316-7788',
      companyEmail: 'prod@karyaevent.id',
      npwp: '17.541.656.3-451.000',
      companySize: '11 - 50 Karyawan',
      leadSource: 'Portal Ruangrupa Properti',
      interestedProduct: 'Desain Show Unit & Marketing Gallery',
      businessNeeds: 'Desain paviliun marketing gallery dan ruang pamer konvensi di BSD.',
      estimatedValueIdr: 84000000,
      cooperationNotes: 'Menyukai estetika paviliun tropis modern bernuansa cream & oak.',
      assignedStaff: 'C',
      prospectStatus: 'Approved',
      initialCommunicationNote: 'Klien tetap untuk pengembangan venue komersial.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(68),
      approvedAtMs: nowMs - 68 * dayMs,
      convertedAt: fmtIdDate(nowMs - 68 * dayMs),
      convertedBy: 'C',
      createdAt: fmtIdDate(nowMs - 80 * dayMs),
      createdAtMs: nowMs - 80 * dayMs,
      pics: [
        {
          id: 18,
          fullName: 'Yoga Pratama',
          jobTitle: 'Venue Development Director',
          department: 'Development',
          whatsappPhone: '081211998877',
          email: 'yoga@karyaevent.id',
          relationshipNotes: 'Koordinator desain paviliun pameran ICE BSD',
          isPrimary: true,
        },
      ],
      activities: [],
      orders: [
        makeOrder(1, 'B2B-2026-0030', 7, 'Desain Show Unit & Marketing Gallery', 1, 42000000, 10, 56, 'Lunas', 'C', 'Marketing gallery kawasan pameran BSD.'),
        makeOrder(2, 'B2B-2026-0031', 5, 'Retainer Manajemen Aset & Okupansi', 1, 28000000, 10, 13, 'Lunas', 'C', 'Strategi utilisasi venue korporat.'),
      ],
    },
    {
      id: 18,
      ptName: 'PT Pesona Bahari Bali',
      brandName: 'Bahari Villas & Resort',
      industry: 'Pariwisata & Resort',
      address: 'Jl. Pantai Berawa No. 108, Canggu',
      city: 'Badung',
      country: 'Indonesia',
      website: 'https://pesonabahari.com',
      companyPhone: '0361-844-9900',
      companyEmail: 'resort@pesonabahari.com',
      npwp: '18.652.767.4-906.000',
      companySize: '51 - 200 Karyawan',
      leadSource: 'Forum Investasi Properti',
      interestedProduct: 'Masterplan Kawasan & Zoning Komersial, Konsep Interior & Lobby Hotel / Resort',
      businessNeeds: 'Masterplan klaster 16 vila tepi pantai & konsep interior travertine-oak di Canggu dan Uluwatu.',
      estimatedValueIdr: 235000000,
      cooperationNotes: 'Pendampingan arsitektur bertahap per fase konstruksi vila.',
      assignedStaff: 'G',
      prospectStatus: 'Approved',
      initialCommunicationNote: 'Moodboard warna alami pantai & travertine disetujui pemilik resor.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(110),
      approvedAtMs: nowMs - 110 * dayMs,
      convertedAt: fmtIdDate(nowMs - 110 * dayMs),
      convertedBy: 'G',
      createdAt: fmtIdDate(nowMs - 125 * dayMs),
      createdAtMs: nowMs - 125 * dayMs,
      pics: [
        {
          id: 19,
          fullName: 'Made Wirawan',
          jobTitle: 'Resort Development Director',
          department: 'Management',
          whatsappPhone: '081899007766',
          email: 'made@pesonabahari.com',
          relationshipNotes: 'Kontak kontrak masterplan & interior resor Bali',
          isPrimary: true,
        },
      ],
      activities: [],
      orders: [
        makeOrder(1, 'B2B-2026-0032', 2, 'Masterplan Kawasan & Zoning Komersial', 1, 65000000, 12, 95, 'Lunas', 'G', 'Masterplan klaster vila Canggu.'),
        makeOrder(2, 'B2B-2026-0033', 4, 'Konsep Interior & Lobby Hotel / Resort', 2, 52000000, 15, 44, 'Lunas', 'G', 'Konsep interior lobby & beach club.'),
        makeOrder(3, 'B2B-2026-0034', 7, 'Desain Show Unit & Marketing Gallery', 1, 42000000, 10, 6, 'Termin', 'G', 'Villa show unit Uluwatu.'),
      ],
    },
    {
      id: 19,
      ptName: 'PT Agro Makmur Sejati',
      brandName: 'AgroMart Logistics Park',
      industry: 'Agribisnis & Kawasan Distribusi',
      address: 'Jl. Pajajaran No. 77',
      city: 'Bogor',
      country: 'Indonesia',
      website: 'https://agromakmur.co.id',
      companyPhone: '0251-832-4411',
      companyEmail: 'kantor@agromakmur.co.id',
      npwp: '19.763.878.5-404.000',
      companySize: '51 - 200 Karyawan',
      leadSource: 'Cold Outreach Advisory',
      interestedProduct: 'Studi Kelayakan & Valuasi Komersial',
      businessNeeds: 'Studi kelayakan ekspansi lahan pusat distribusi agribisnis terpadu di Bogor.',
      estimatedValueIdr: 55000000,
      cooperationNotes: 'Prospek awal membutuhkan proposal cakupan valuasi & HBU.',
      assignedStaff: 'A',
      prospectStatus: 'New Lead',
      initialCommunicationNote: 'Lead masuk dari formulir konsultansi Ruangrupa Properti.',
      isCustomer: false,
      isArchived: false,
      createdAt: fmtIdDate(nowMs - 5 * dayMs),
      createdAtMs: nowMs - 5 * dayMs,
      pics: [
        {
          id: 20,
          fullName: 'Haryanto Kusumo',
          jobTitle: 'Head of Corporate Assets',
          department: 'General Affairs',
          whatsappPhone: '081522334466',
          email: 'haryanto@agromakmur.co.id',
          relationshipNotes: 'Kontak awal studi lahan Bogor',
          isPrimary: true,
        },
      ],
      activities: [],
    },
    {
      id: 20,
      ptName: 'Lembaga Inkubasi Bisnis Daerah',
      brandName: 'UMKM Creative Hub Yogyakarta',
      industry: 'Pemerintahan & Layanan Publik',
      address: 'Jl. Merdeka Selatan No. 19',
      city: 'Yogyakarta',
      country: 'Indonesia',
      website: 'https://umkmcenter-yogya.go.id',
      companyPhone: '0274-512-900',
      companyEmail: 'layanan@umkmcenter-yogya.go.id',
      npwp: '20.874.989.6-541.000',
      companySize: '51 - 200 Karyawan',
      leadSource: 'Forum Investasi Properti',
      interestedProduct: 'Desain Show Unit & Marketing Gallery, Konsultansi & Fit-Out Kantor Korporat',
      businessNeeds: 'Revitalisasi gedung galeri kurasi produk lokal dan ruang pelatihan bisnis Yogyakarta.',
      estimatedValueIdr: 98000000,
      cooperationNotes: 'Follow-up jadwal paparan portofolio di e-procurement daerah.',
      assignedStaff: 'S',
      prospectStatus: 'Follow-up',
      initialCommunicationNote: 'Menunggu konfirmasi jadwal presentasi tim konsultan Yogyakarta.',
      isCustomer: false,
      isArchived: false,
      createdAt: fmtIdDate(nowMs - 12 * dayMs),
      createdAtMs: nowMs - 12 * dayMs,
      pics: [
        {
          id: 21,
          fullName: 'Sri Mulyaniati',
          jobTitle: 'Koordinator Program Gedung & Fasilitas',
          department: 'Program Publik',
          whatsappPhone: '081399112244',
          email: 'sri@umkmcenter-yogya.go.id',
          relationshipNotes: 'Kontak pengembangan gedung inkubator',
          isPrimary: true,
        },
      ],
      activities: [],
    },
  ].map((comp) => {
    const c = comp as ServerB2bCompany;
    const inferredSource = inferCustomerSourceFromLeadSource(c.leadSource);
    return {
      ...c,
      province: c.province || inferProvinceFromCity(c.city),
      customerSource: c.customerSource || inferredSource,
      firstTouchAttribution: c.firstTouchAttribution || inferredSource,
      lastTouchAttribution: c.lastTouchAttribution || inferredSource,
      sourceHistory: c.sourceHistory || [],
    };
  });
}

function isoDateFromOffset(nowMs: number, offsetDays: number): string {
  return new Date(nowMs + offsetDays * 86400000).toISOString().slice(0, 10);
}

function computeDeadlineMsFromIso(dateIso: string, timeStr: string): number {
  const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(dateIso)
    ? dateIso
    : new Date().toISOString().slice(0, 10);
  const cleanTime = /^\d{2}:\d{2}$/.test(timeStr) ? timeStr : '17:00';
  const parsed = Date.parse(`${cleanDate}T${cleanTime}:00+07:00`);
  return Number.isFinite(parsed) ? parsed : Date.now();
}

export function formatLateDurationLabel(deadlineMs: number, nowMs: number = Date.now()): string {
  const diffMs = Math.max(0, nowMs - deadlineMs);
  const totalHours = Math.floor(diffMs / 3600000);
  if (totalHours < 1) {
    const mins = Math.max(1, Math.floor(diffMs / 60000));
    return `Telat ${mins} menit`;
  }
  if (totalHours < 24) {
    return `Telat ${totalHours} jam`;
  }
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  return remHours > 0 ? `Telat ${days} hari ${remHours} jam` : `Telat ${days} hari`;
}

export function buildExpandedWorkSchedules(
  companies: ServerB2bCompany[],
  nowMs: number = Date.now()
): ServerWorkScheduleItem[] {
  const staffTemplates: Record<
    string,
    {
      fullName: string;
      items: Array<{
        companyIdx: number;
        offsetDays: number;
        dueTime: string;
        activityTitle: string;
        notes: string;
        done: boolean;
      }>;
    }
  > = {
    A: {
      fullName: 'Karyawan A',
      items: [
        {
          companyIdx: 0,
          offsetDays: -4,
          dueTime: '14:00',
          activityTitle: 'Presentasi Valuasi & Konsep Kantor',
          notes: 'Paparan hasil efisiensi lantai dan timeline fit-out gedung 6 lantai Alam Sutera.',
          done: false,
        },
        {
          companyIdx: 4,
          offsetDays: -1,
          dueTime: '16:30',
          activityTitle: 'Kirim Revisi Proposal Advisory',
          notes: 'Kirim ulang penawaran konsultansi ekspansi ruang kerja lantai 19.',
          done: false,
        },
        {
          companyIdx: 1,
          offsetDays: 0,
          dueTime: '17:00',
          activityTitle: 'Review Kontrak Retainer Aset',
          notes: 'Finalisasi kesepakatan retainer okupansi area komersial Tower B.',
          done: false,
        },
        {
          companyIdx: 9,
          offsetDays: -6,
          dueTime: '15:00',
          activityTitle: 'Survey Tapak Kawasan Logistik',
          notes: 'Pengukuran ulang sirkulasi truk dan tata massa gedung MM2100.',
          done: true,
        },
      ],
    },
    S: {
      fullName: 'Karyawan S',
      items: [
        {
          companyIdx: 5,
          offsetDays: -3,
          dueTime: '11:30',
          activityTitle: 'Konfirmasi Moodboard Material VIP',
          notes: 'Pastikan sampel travertine, oak, dan kain akustik diterima direksi RS.',
          done: false,
        },
        {
          companyIdx: 6,
          offsetDays: 0,
          dueTime: '16:00',
          activityTitle: 'Evaluasi Lokasi Flagship Baru',
          notes: 'Pertemuan koordinasi kelayakan properti dan trafik area Senopati.',
          done: false,
        },
        {
          companyIdx: 15,
          offsetDays: -5,
          dueTime: '15:30',
          activityTitle: 'Kick-Off Survey Kawasan Bandung',
          notes: 'Koordinasi izin survei gedung riset & kantor administrasi Pasteur.',
          done: true,
        },
        {
          companyIdx: 19,
          offsetDays: 2,
          dueTime: '17:00',
          activityTitle: 'Paparan Portofolio Galeri UMKM',
          notes: 'Presentasi konsep desain ruang pamer dan aula pelatihan Yogyakarta.',
          done: false,
        },
      ],
    },
    C: {
      fullName: 'Karyawan C',
      items: [
        {
          companyIdx: 7,
          offsetDays: -2,
          dueTime: '13:00',
          activityTitle: 'Follow-up Persetujuan Tenant Mix',
          notes: 'Follow-up tanda tangan adendum retainer leasing lantai 1-3 Thamrin.',
          done: false,
        },
        {
          companyIdx: 8,
          offsetDays: 0,
          dueTime: '15:30',
          activityTitle: 'Presentasi Desain Cabang Prioritas',
          notes: 'Ajukan konsep lounge nasabah prioritas bernuansa cream & oak.',
          done: false,
        },
        {
          companyIdx: 12,
          offsetDays: -4,
          dueTime: '17:00',
          activityTitle: 'Valuasi Properti Blok M',
          notes: 'Penyerahan laporan hasil studi kelayakan akuisisi gedung baru.',
          done: true,
        },
        {
          companyIdx: 16,
          offsetDays: 1,
          dueTime: '16:00',
          activityTitle: 'Review Jadwal Paviliun BSD',
          notes: 'Sinkronisasi jadwal utilisasi marketing gallery kuartal berjalan.',
          done: false,
        },
      ],
    },
    G: {
      fullName: 'Karyawan G',
      items: [
        {
          companyIdx: 2,
          offsetDays: -5,
          dueTime: '16:00',
          activityTitle: 'Koordinasi Finishing Lobby Hotel',
          notes: 'Finalisasi detail batu travertine lobby & pencahayaan lounge Senayan.',
          done: false,
        },
        {
          companyIdx: 3,
          offsetDays: -1,
          dueTime: '12:00',
          activityTitle: 'Klarifikasi Scope Masterplan Kampus',
          notes: 'Meeting teknis cakupan zoning KDB/KLB bersama tim Surabaya.',
          done: false,
        },
        {
          companyIdx: 17,
          offsetDays: 0,
          dueTime: '18:00',
          activityTitle: 'Inspeksi Show Unit Vila Uluwatu',
          notes: 'Pengecekan kesesuaian material moodboard dengan unit fisik vila.',
          done: false,
        },
        {
          companyIdx: 11,
          offsetDays: -3,
          dueTime: '14:00',
          activityTitle: 'Serah Terima Gambar Kerja Fit-Out',
          notes: 'Serahkan paket gambar final tata letak compound studio Kemang.',
          done: true,
        },
      ],
    },
    F: {
      fullName: 'Karyawan F',
      items: [
        {
          companyIdx: 10,
          offsetDays: -3,
          dueTime: '10:30',
          activityTitle: 'Verifikasi Kelengkapan SLF Pabrik',
          notes: 'Inspeksi dokumen audit struktur dan proteksi kebakaran KIIC Karawang.',
          done: false,
        },
        {
          companyIdx: 13,
          offsetDays: 0,
          dueTime: '17:00',
          activityTitle: 'Audit Efisiensi Energi SCBD',
          notes: 'Presentasi awal temuan penghematan energi HVAC dan pencahayaan.',
          done: false,
        },
        {
          companyIdx: 14,
          offsetDays: -2,
          dueTime: '15:00',
          activityTitle: 'Laporan Due Diligence MEP NOC',
          notes: 'Serahkan laporan hasil inspeksi daya cadangan & beban lantai data.',
          done: true,
        },
        {
          companyIdx: 18,
          offsetDays: 3,
          dueTime: '16:00',
          activityTitle: 'Kajian Kelayakan Tapak Bogor',
          notes: 'Jadwalkan survei awal kondisi lahan pusat distribusi agribisnis.',
          done: false,
        },
      ],
    },
  };

  const schedules: ServerWorkScheduleItem[] = [];
  let seq = 1;
  const safeCompanies = companies.length > 0 ? companies : [];

  for (const [picUsername, cfg] of Object.entries(staffTemplates)) {
    for (const item of cfg.items) {
      const comp = safeCompanies[item.companyIdx % Math.max(1, safeCompanies.length)];
      if (!comp) continue;
      const schedIso = isoDateFromOffset(nowMs, item.offsetDays);
      const deadlineMs = computeDeadlineMsFromIso(schedIso, item.dueTime);
      const createdAtMs = nowMs + (item.offsetDays - 1) * 86400000;
      const isDone = item.done;

      schedules.push({
        id: seq,
        scheduleCode: `JDW-2026-${String(seq).padStart(4, '0')}`,
        companyId: comp.id,
        ptName: comp.ptName,
        brandName: comp.brandName,
        industry: comp.industry,
        city: comp.city,
        companyPicName: comp.pics[0]?.fullName || '-',
        companyPicPhone: comp.pics[0]?.whatsappPhone || '-',
        picUsername,
        picFullName: cfg.fullName,
        activityTitle: item.activityTitle,
        notes: item.notes,
        scheduledDate: schedIso,
        dueDate: schedIso,
        dueTime: item.dueTime,
        deadlineMs,
        status: isDone ? 'Selesai' : 'Terjadwal',
        completedAt: isDone ? fmtIdDate(deadlineMs - 3600000, true) : undefined,
        completedAtMs: isDone ? deadlineMs - 3600000 : null,
        createdBy: picUsername,
        createdAt: fmtIdDate(createdAtMs, true),
        createdAtMs,
      });
      seq += 1;
    }
  }

  return schedules.sort((a, b) => a.deadlineMs - b.deadlineMs);
}

export function syncOverdueWorkNotifications(
  schedules: ServerWorkScheduleItem[],
  existing: ServerWorkOverdueNotification[],
  nowMs: number = Date.now()
): ServerWorkOverdueNotification[] {
  const byScheduleId = new Map<number, ServerWorkOverdueNotification>();
  for (const n of existing) {
    byScheduleId.set(n.scheduleId, { ...n });
  }
  let nextId = existing.reduce((m, n) => Math.max(m, n.id), 0) + 1;

  for (const sched of schedules) {
    const existingNotif = byScheduleId.get(sched.id);
    const isOverdue = sched.status !== 'Selesai' && nowMs > sched.deadlineMs;

    if (isOverdue) {
      const lateLabel = formatLateDurationLabel(sched.deadlineMs, nowMs);
      if (existingNotif) {
        existingNotif.lateDurationLabel = lateLabel;
        existingNotif.isResolved = false;
        existingNotif.title = `Jadwal Terlambat • Tim ${sched.picUsername}`;
        existingNotif.message = `${sched.picFullName} (${sched.picUsername}) melewati batas waktu "${sched.activityTitle}" untuk ${sched.ptName} (${lateLabel}).`;
      } else {
        byScheduleId.set(sched.id, {
          id: nextId++,
          scheduleId: sched.id,
          scheduleCode: sched.scheduleCode,
          companyId: sched.companyId,
          ptName: sched.ptName,
          picUsername: sched.picUsername,
          picFullName: sched.picFullName,
          activityTitle: sched.activityTitle,
          notes: sched.notes,
          dueDate: sched.dueDate,
          dueTime: sched.dueTime,
          deadlineMs: sched.deadlineMs,
          lateDurationLabel: lateLabel,
          title: `Jadwal Terlambat • Tim ${sched.picUsername}`,
          message: `${sched.picFullName} (${sched.picUsername}) melewati batas waktu "${sched.activityTitle}" untuk ${sched.ptName} (${lateLabel}).`,
          targetAudience: 'admin',
          isRead: false,
          isResolved: false,
          createdAt: fmtIdDate(sched.deadlineMs, true),
          createdAtMs: sched.deadlineMs,
        });
      }
    } else if (existingNotif && sched.status === 'Selesai') {
      existingNotif.isResolved = true;
    }
  }

  return Array.from(byScheduleId.values()).sort(
    (a, b) => Number(a.isResolved) - Number(b.isResolved) || b.deadlineMs - a.deadlineMs
  );
}
