import {
  B2bCompany,
  B2bCompanyOrder,
  CUSTOMER_SOURCES,
  CustomerSource,
  EarlyWarningThresholdConfig,
  LoyaltyConfig,
  MagnumCrmDatabase,
  StoreProduct,
  WorkOverdueNotification,
  WorkScheduleItem,
} from '../types/crm';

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

export function inferCustomerSourceFromLeadSource(leadSource?: string): CustomerSource {
  const s = (leadSource || '').trim().toLowerCase();
  if (!s) return 'Belum Diketahui';
  const exact = CUSTOMER_SOURCES.find((src) => src.toLowerCase() === s);
  if (exact) return exact;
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

export const DEFAULT_LOYALTY_CONFIG: LoyaltyConfig = {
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
      benefitSummary: 'Dedicated Senior Advisor, review desain prioritas & negosiasi retainer tahunan.',
      defaultDiscountPercent: 20,
      requiresAdminApproval: true,
    },
  ],
};

export const DEFAULT_EARLY_WARNING_THRESHOLDS: EarlyWarningThresholdConfig = {
  furnitureInactivityDays: 180,
  loyalInactivityDays: 120,
  frequencyDropPct: 30,
  retentionDropPct: 10,
  emailOpenDropPct: 25,
  complaintSpikePct: 25,
};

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

export function computeDeadlineMsFromIso(dateIso: string, timeStr: string): number {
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

function fmtClientDate(ms: number, withTime = false): string {
  const d = new Date(ms);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const base = `${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`;
  if (!withTime) return base;
  return `${base}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function syncClientWorkNotifications(
  schedules: WorkScheduleItem[],
  existing: WorkOverdueNotification[],
  nowMs: number = Date.now()
): WorkOverdueNotification[] {
  const byScheduleId = new Map<number, WorkOverdueNotification>();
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
          createdAt: fmtClientDate(sched.deadlineMs, true),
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

const STORAGE_KEY = 'ruangrupa_b2b_crm_v1';

export const formatIdr = (amount: number): string =>
  'Rp ' + Math.round(amount).toLocaleString('id-ID');

export function formatResolutionDuration(startMs: number, endMs?: number | null): string {
  const diffMs = Math.max(0, (endMs ?? Date.now()) - startMs);
  const totalMinutes = Math.floor(diffMs / 60000);
  if (totalMinutes < 1) return 'Baru saja (< 1 mnt)';
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  if (days > 0) return `${days} hr ${remHours} jam`;
  if (hours > 0) return `${hours} jam ${mins} mnt`;
  return `${mins} menit`;
}

export const getEffectivePrice = (p: StoreProduct): number =>
  p.promoDiscount > 0 ? Math.round(p.price * (1 - p.promoDiscount / 100)) : p.price;

export function makeArchitecturalThumbSvg(code: string, subtitle: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120" fill="none"><rect width="160" height="120" rx="12" fill="#F6F3EC"/><rect x="8" y="8" width="144" height="104" rx="8" stroke="#DDD4C4" stroke-width="1.5" fill="#FAF8F4"/><path d="M26 76L62 42L98 76" stroke="#9A6B3F" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M74 76L104 48L134 76" stroke="#6E685F" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><rect x="44" y="58" width="36" height="24" rx="2" stroke="#24211D" stroke-width="1.75" fill="#EFEAE0"/><line x1="20" y1="88" x2="140" y2="88" stroke="#C59B6D" stroke-width="2"/><text x="20" y="28" fill="#9A6B3F" font-family="sans-serif" font-size="10" font-weight="700" letter-spacing="1">${code}</text><text x="20" y="103" fill="#6E685F" font-family="sans-serif" font-size="8.5" font-weight="600">${subtitle}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const INITIAL_RUANGRUPA_PACKAGES: StoreProduct[] = [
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

function buildClientExpandedB2bCompanies(nowMs: number = Date.now()): B2bCompany[] {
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
  ): B2bCompanyOrder => {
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
      createdAt: fmtClientDate(nowMs - daysAgo * dayMs),
    };
  };

  const specs: Array<{
    id: number;
    ptName: string;
    brandName: string;
    industry: string;
    city: string;
    assignedStaff: string;
    isCustomer: boolean;
    prospectStatus: B2bCompany['prospectStatus'];
    estimatedValueIdr: number;
    createdDaysAgo: number;
    approvedDaysAgo?: number;
    picName: string;
    picEmail: string;
    orders?: B2bCompanyOrder[];
  }> = [
    {
      id: 1,
      ptName: 'PT Arsitektur Ruang Nusantara',
      brandName: 'Nusantara Commercial Hub',
      industry: 'Korporasi & Perkantoran',
      city: 'Tangerang',
      assignedStaff: 'A',
      isCustomer: false,
      prospectStatus: 'Negotiation',
      estimatedValueIdr: 120000000,
      createdDaysAgo: 19,
      picName: 'Irwan Wijaya',
      picEmail: 'irwan@ruangnusantara.co.id',
    },
    {
      id: 2,
      ptName: 'CV Graha Hunian Modern',
      brandName: 'Graha Residence & Co-Living',
      industry: 'Properti & Pengembang Residensial',
      city: 'Jakarta Utara',
      assignedStaff: 'A',
      isCustomer: true,
      prospectStatus: 'Approved',
      estimatedValueIdr: 195000000,
      createdDaysAgo: 90,
      approvedDaysAgo: 75,
      picName: 'Rina Marlina',
      picEmail: 'rina@grahahunian.id',
      orders: [
        makeOrder(1, 'B2B-2026-0001', 1, 'Studi Kelayakan & Valuasi Komersial', 2, 45000000, 10, 62, 'Lunas', 'A', 'Kajian kelayakan & proyeksi yield tower A-B.'),
        makeOrder(2, 'B2B-2026-0002', 7, 'Desain Show Unit & Marketing Gallery', 2, 42000000, 10, 28, 'Lunas', 'A', 'Desain show unit tipe studio & 2BR.'),
        makeOrder(3, 'B2B-2026-0006', 5, 'Retainer Manajemen Aset & Okupansi', 1, 28000000, 10, 4, 'Termin B2B', 'A', 'Retainer optimasi sewa area ritel podium.'),
      ],
    },
    {
      id: 3,
      ptName: 'PT Indotama Hospitality Persada',
      brandName: 'Indotama Boutique Hotel',
      industry: 'Hotel & Hospitality',
      city: 'Jakarta Selatan',
      assignedStaff: 'G',
      isCustomer: true,
      prospectStatus: 'Approved',
      estimatedValueIdr: 210000000,
      createdDaysAgo: 100,
      approvedDaysAgo: 85,
      picName: 'Hendra Kusuma',
      picEmail: 'hendra@indotama.com',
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
      city: 'Surabaya',
      assignedStaff: 'G',
      isCustomer: false,
      prospectStatus: 'Quotation Sent',
      estimatedValueIdr: 95000000,
      createdDaysAgo: 9,
      picName: 'Bagas Prakoso',
      picEmail: 'bagas@kreasihub.id',
    },
    {
      id: 5,
      ptName: 'PT Awan Digital Nusantara',
      brandName: 'AwanCloud HQ',
      industry: 'Teknologi & SaaS',
      city: 'Jakarta Selatan',
      assignedStaff: 'A',
      isCustomer: true,
      prospectStatus: 'Approved',
      estimatedValueIdr: 155000000,
      createdDaysAgo: 135,
      approvedDaysAgo: 125,
      picName: 'Dimas Prasetyo',
      picEmail: 'dimas@awandigital.id',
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
      city: 'Bekasi',
      assignedStaff: 'S',
      isCustomer: true,
      prospectStatus: 'Approved',
      estimatedValueIdr: 140000000,
      createdDaysAgo: 110,
      approvedDaysAgo: 95,
      picName: 'dr. Ratna Sari',
      picEmail: 'ratna@mitrasehat.co.id',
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
      city: 'Jakarta Selatan',
      assignedStaff: 'S',
      isCustomer: true,
      prospectStatus: 'Approved',
      estimatedValueIdr: 115000000,
      createdDaysAgo: 115,
      approvedDaysAgo: 105,
      picName: 'Kevin Tanoto',
      picEmail: 'kevin@kopisenja.id',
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
      city: 'Jakarta Pusat',
      assignedStaff: 'C',
      isCustomer: true,
      prospectStatus: 'Approved',
      estimatedValueIdr: 98000000,
      createdDaysAgo: 80,
      approvedDaysAgo: 65,
      picName: 'Tania Wijaya',
      picEmail: 'tania@megaritel.co.id',
      orders: [
        makeOrder(1, 'B2B-2026-0015', 5, 'Retainer Manajemen Aset & Okupansi', 2, 28000000, 10, 52, 'Lunas', 'C', 'Re-zoning tenant mix Q3.'),
        makeOrder(2, 'B2B-2026-0016', 5, 'Retainer Manajemen Aset & Okupansi', 1, 28000000, 10, 16, 'Termin B2B', 'C', 'Advisory negosiasi anchor tenant baru.'),
      ],
    },
    {
      id: 9,
      ptName: 'PT Bank Dana Cakra',
      brandName: 'Bank Cakra Priority Lounge',
      industry: 'Perbankan & Keuangan',
      city: 'Jakarta Selatan',
      assignedStaff: 'C',
      isCustomer: true,
      prospectStatus: 'Approved',
      estimatedValueIdr: 180000000,
      createdDaysAgo: 112,
      approvedDaysAgo: 98,
      picName: 'Budianto Halim',
      picEmail: 'budianto@bankcakra.co.id',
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
      city: 'Bekasi',
      assignedStaff: 'A',
      isCustomer: true,
      prospectStatus: 'Approved',
      estimatedValueIdr: 130000000,
      createdDaysAgo: 70,
      approvedDaysAgo: 55,
      picName: 'Teguh Santosa',
      picEmail: 'teguh@lintaslog.id',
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
      city: 'Karawang',
      assignedStaff: 'F',
      isCustomer: true,
      prospectStatus: 'Approved',
      estimatedValueIdr: 110000000,
      createdDaysAgo: 85,
      approvedDaysAgo: 72,
      picName: 'Wahyu Nugroho',
      picEmail: 'wahyu@karyabaja.co.id',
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
      city: 'Jakarta Selatan',
      assignedStaff: 'G',
      isCustomer: true,
      prospectStatus: 'Approved',
      estimatedValueIdr: 72000000,
      createdDaysAgo: 98,
      approvedDaysAgo: 90,
      picName: 'Fajar Ramadhan',
      picEmail: 'fajar@visikrea.studio',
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
      city: 'Jakarta Pusat',
      assignedStaff: 'C',
      isCustomer: true,
      prospectStatus: 'Approved',
      estimatedValueIdr: 175000000,
      createdDaysAgo: 140,
      approvedDaysAgo: 130,
      picName: 'Nadia Putri',
      picEmail: 'nadia@kolabspace.id',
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
      city: 'Jakarta Selatan',
      assignedStaff: 'F',
      isCustomer: false,
      prospectStatus: 'Interested',
      estimatedValueIdr: 95000000,
      createdDaysAgo: 18,
      picName: 'Rizal Hakim',
      picEmail: 'rizal@suryagreen.co.id',
    },
    {
      id: 15,
      ptName: 'PT Jaringan Prima Telekom',
      brandName: 'PrimaTel Data Campus',
      industry: 'Telekomunikasi & Infrastruktur',
      city: 'Jakarta Selatan',
      assignedStaff: 'F',
      isCustomer: true,
      prospectStatus: 'Approved',
      estimatedValueIdr: 112000000,
      createdDaysAgo: 65,
      approvedDaysAgo: 50,
      picName: 'Aditya Mahendra',
      picEmail: 'aditya@primatel.id',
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
      city: 'Bandung',
      assignedStaff: 'S',
      isCustomer: false,
      prospectStatus: 'Contacted',
      estimatedValueIdr: 82000000,
      createdDaysAgo: 15,
      picName: 'Lestari Dewi',
      picEmail: 'lestari@biomedlab.id',
    },
    {
      id: 17,
      ptName: 'CV Panggung Karya Indonesia',
      brandName: 'KaryaEvent & MICE Venue',
      industry: 'Konvensi & Properti Venue',
      city: 'Tangerang',
      assignedStaff: 'C',
      isCustomer: true,
      prospectStatus: 'Approved',
      estimatedValueIdr: 84000000,
      createdDaysAgo: 80,
      approvedDaysAgo: 68,
      picName: 'Yoga Pratama',
      picEmail: 'yoga@karyaevent.id',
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
      city: 'Badung',
      assignedStaff: 'G',
      isCustomer: true,
      prospectStatus: 'Approved',
      estimatedValueIdr: 235000000,
      createdDaysAgo: 125,
      approvedDaysAgo: 110,
      picName: 'Made Wirawan',
      picEmail: 'made@pesonabahari.com',
      orders: [
        makeOrder(1, 'B2B-2026-0032', 2, 'Masterplan Kawasan & Zoning Komersial', 1, 65000000, 12, 95, 'Lunas', 'G', 'Masterplan klaster vila Canggu.'),
        makeOrder(2, 'B2B-2026-0033', 4, 'Konsep Interior & Lobby Hotel / Resort', 2, 52000000, 15, 44, 'Lunas', 'G', 'Konsep interior lobby & beach club.'),
        makeOrder(3, 'B2B-2026-0034', 7, 'Desain Show Unit & Marketing Gallery', 1, 42000000, 10, 6, 'Termin B2B', 'G', 'Villa show unit Uluwatu.'),
      ],
    },
    {
      id: 19,
      ptName: 'PT Agro Makmur Sejati',
      brandName: 'AgroMart Logistics Park',
      industry: 'Agribisnis & Kawasan Distribusi',
      city: 'Bogor',
      assignedStaff: 'A',
      isCustomer: false,
      prospectStatus: 'New Lead',
      estimatedValueIdr: 55000000,
      createdDaysAgo: 5,
      picName: 'Haryanto Kusumo',
      picEmail: 'haryanto@agromakmur.co.id',
    },
    {
      id: 20,
      ptName: 'Lembaga Inkubasi Bisnis Daerah',
      brandName: 'UMKM Creative Hub Yogyakarta',
      industry: 'Pemerintahan & Layanan Publik',
      city: 'Yogyakarta',
      assignedStaff: 'S',
      isCustomer: false,
      prospectStatus: 'Follow-up',
      estimatedValueIdr: 98000000,
      createdDaysAgo: 12,
      picName: 'Sri Mulyaniati',
      picEmail: 'sri@umkmcenter-yogya.go.id',
    },
  ];

  return specs.map((s) => ({
    id: s.id,
    ptName: s.ptName,
    brandName: s.brandName,
    industry: s.industry,
    address: `Kawasan Komersial Utama, ${s.city}`,
    city: s.city,
    country: 'Indonesia',
    website: `https://${s.picEmail.split('@')[1] || 'ruangrupaproperti.id'}`,
    companyPhone: `021-555-${String(1000 + s.id)}`,
    companyEmail: s.picEmail,
    npwp: `0${(s.id % 9) + 1}.456.789.0-0${String(s.id + 10)}.000`,
    companySize: s.estimatedValueIdr >= 150000000 ? '> 200 Karyawan' : '51 - 200 Karyawan',
    leadSource: 'Portal Ruangrupa Properti',
    interestedProduct: 'Konsultansi & Fit-Out Kantor Korporat, Studi Kelayakan & Valuasi Komersial',
    businessNeeds: `Pendampingan advisory & tata ruang properti untuk ${s.brandName} di ${s.city}.`,
    estimatedValueIdr: s.estimatedValueIdr,
    cooperationNotes: 'Prioritaskan survei teknis dan paparan portofolio material Ruangrupa Properti.',
    assignedStaff: s.assignedStaff,
    prospectStatus: s.prospectStatus,
    initialCommunicationNote: s.isCustomer
      ? 'Resmi menjadi Klien Ruangrupa Properti.'
      : `Tahap pipeline aktif: ${s.prospectStatus}.`,
    isCustomer: s.isCustomer,
    isArchived: false,
    approvedAt: s.approvedDaysAgo ? isoAt(s.approvedDaysAgo) : undefined,
    approvedAtMs: s.approvedDaysAgo ? nowMs - s.approvedDaysAgo * dayMs : undefined,
    convertedAt: s.approvedDaysAgo ? fmtClientDate(nowMs - s.approvedDaysAgo * dayMs) : undefined,
    convertedBy: s.approvedDaysAgo ? s.assignedStaff : undefined,
    createdAt: fmtClientDate(nowMs - s.createdDaysAgo * dayMs),
    createdAtMs: nowMs - s.createdDaysAgo * dayMs,
    pics: [
      {
        id: s.id * 10 + 1,
        fullName: s.picName,
        jobTitle: 'Head of Real Estate & Procurement',
        department: 'Property & Corporate Ops',
        whatsappPhone: `08128899${String(1000 + s.id)}`,
        email: s.picEmail,
        relationshipNotes: 'Decision maker utama proyek properti',
        isPrimary: true,
      },
    ],
    activities: [
      {
        id: s.id * 100 + 1,
        activityType: 'Follow-up',
        channel: s.id % 2 === 0 ? 'Meeting' : 'WhatsApp',
        summary: `Konsultasi & review ruang lingkup ${s.brandName}`,
        detail: `Koordinasi lanjutan dengan ${s.picName} terkait proposal & timeline proyek.`,
        nextFollowUpDate: new Date(nowMs + ((s.id % 5) + 1) * dayMs).toISOString().slice(0, 10),
        isFollowUpDone: s.isCustomer && s.id % 2 === 0,
        createdBy: s.assignedStaff,
        createdAt: fmtClientDate(nowMs - Math.max(1, s.createdDaysAgo - 4) * dayMs),
      },
    ],
    orders: s.orders,
  }));
}

function buildClientExpandedWorkSchedules(
  companies: B2bCompany[],
  nowMs: number = Date.now()
): WorkScheduleItem[] {
  const isoAt = (offsetDays: number) =>
    new Date(nowMs + offsetDays * 86400000).toISOString().slice(0, 10);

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
          offsetDays: -2,
          dueTime: '14:00',
          activityTitle: 'Paparan Konsep Fit-Out Alam Sutera',
          notes: 'Presentasi studi kelayakan lantai 1-6 dan timeline supervisi proyek.',
          done: false,
        },
        {
          companyIdx: 1,
          offsetDays: 0,
          dueTime: '17:00',
          activityTitle: 'Review Retainer Podium Kelapa Gading',
          notes: 'Evaluasi laporan tenant mix bulanan & jadwal termin proyek.',
          done: false,
        },
        {
          companyIdx: 4,
          offsetDays: -5,
          dueTime: '16:00',
          activityTitle: 'Finalisasi Layout Lantai 19 Kuningan',
          notes: 'Penyerahan gambar kerja tata ruang ergonomis divisi produk.',
          done: true,
        },
        {
          companyIdx: 9,
          offsetDays: 2,
          dueTime: '11:00',
          activityTitle: 'Survey Masterplan MM2100 Cikarang',
          notes: 'Koordinasi sirkulasi armada logistik dan zona kantor hub.',
          done: false,
        },
      ],
    },
    S: {
      fullName: 'Karyawan S',
      items: [
        {
          companyIdx: 5,
          offsetDays: -1,
          dueTime: '11:00',
          activityTitle: 'Koordinasi Desain Sayap VIP Medis',
          notes: 'Verifikasi alur sirkulasi pasien & standar ruang tunggu rumah sakit.',
          done: false,
        },
        {
          companyIdx: 6,
          offsetDays: 0,
          dueTime: '16:30',
          activityTitle: 'Valuasi Lokasi Flagship Baru PIK',
          notes: 'Paparan hasil riset trafik pejalan kaki dan proyeksi sewa komersial.',
          done: false,
        },
        {
          companyIdx: 15,
          offsetDays: -4,
          dueTime: '15:00',
          activityTitle: 'Survey Tapak Kawasan Riset Bandung',
          notes: 'Kirim ringkasan kajian zoning kawasan Pasteur ke manajemen.',
          done: false,
        },
        {
          companyIdx: 19,
          offsetDays: 1,
          dueTime: '14:00',
          activityTitle: 'Paparan Portofolio Inkubator Jogja',
          notes: 'Siapkan presentasi moodboard galeri kurasi & ruang pelatihan.',
          done: false,
        },
      ],
    },
    C: {
      fullName: 'Karyawan C',
      items: [
        {
          companyIdx: 7,
          offsetDays: -3,
          dueTime: '13:00',
          activityTitle: 'Negosiasi Anchor Tenant Lantai 2',
          notes: 'Review draft perjanjian sewa komersial bersama tim leasing.',
          done: false,
        },
        {
          companyIdx: 8,
          offsetDays: 1,
          dueTime: '10:00',
          activityTitle: 'Standardisasi Lounge Nasabah Prioritas',
          notes: 'Review spesifikasi material oak dan travertine cabang Pondok Indah.',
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

  const schedules: WorkScheduleItem[] = [];
  let seq = 1;
  for (const [picUsername, cfg] of Object.entries(staffTemplates)) {
    for (const item of cfg.items) {
      const comp = companies[item.companyIdx % Math.max(1, companies.length)];
      if (!comp) continue;
      const schedIso = isoAt(item.offsetDays);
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
        completedAt: isDone ? fmtClientDate(deadlineMs - 3600000, true) : undefined,
        completedAtMs: isDone ? deadlineMs - 3600000 : null,
        createdBy: picUsername,
        createdAt: fmtClientDate(createdAtMs, true),
        createdAtMs,
      });
      seq += 1;
    }
  }
  return schedules.sort((a, b) => a.deadlineMs - b.deadlineMs);
}

const initialCompanies = buildClientExpandedB2bCompanies(Date.now());
const initialSchedules = buildClientExpandedWorkSchedules(initialCompanies, Date.now());
const initialWorkNotifications = syncClientWorkNotifications(initialSchedules, [], Date.now());

export const INITIAL_DB: MagnumCrmDatabase = {
  products: INITIAL_RUANGRUPA_PACKAGES,
  orders: [],
  b2bCompanies: initialCompanies,
  b2bDiscounts: [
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
  ],
  workSchedules: initialSchedules,
  workNotifications: initialWorkNotifications,
  marketingCosts: [],
  loyaltyConfig: structuredClone(DEFAULT_LOYALTY_CONFIG),
  couponRedemptions: [],
  emailCampaigns: [],
  websitePromos: [],
  websiteEngagementEvents: [],
  customerSurveys: [],
  customerComplaints: [],
  earlyWarningThresholds: structuredClone(DEFAULT_EARLY_WARNING_THRESHOLDS),
  earlyWarningCases: [],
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
    },
  ],
  settings: {
    companyName: 'Ruangrupa Properti',
    email: 'consultancy@ruangrupaproperti.id',
    whatsapp: '+62 811-9008-7766',
    address: 'Jl. Kemang Raya No. 48, Jakarta Selatan 12730',
    announcement:
      'Platform CRM terpadu untuk konsultansi properti komersial, studi kelayakan lahan, masterplan kawasan, dan advisory interior korporat.',
  },
  b2bDraft: null,
};

export function loadCrmDb(): MagnumCrmDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const base = structuredClone(INITIAL_DB);
    if (!raw) {
      return {
        ...base,
        b2bCompanies: base.b2bCompanies.map((c) => {
          const inferred = inferCustomerSourceFromLeadSource(c.leadSource);
          return {
            ...c,
            province: c.province || inferProvinceFromCity(c.city),
            customerSource: c.customerSource || inferred,
            firstTouchAttribution: c.firstTouchAttribution || inferred,
            lastTouchAttribution: c.lastTouchAttribution || inferred,
            sourceHistory: c.sourceHistory || [],
          };
        }),
      };
    }
    const parsed = JSON.parse(raw) as Partial<MagnumCrmDatabase>;
    const rawCompanies = parsed.b2bCompanies ?? base.b2bCompanies;
    return {
      ...base,
      ...parsed,
      products: parsed.products?.length ? parsed.products : base.products,
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      b2bCompanies: rawCompanies.map((c) => {
        const inferred = inferCustomerSourceFromLeadSource(c.leadSource);
        return {
          ...c,
          province: c.province || inferProvinceFromCity(c.city),
          customerSource: c.customerSource || inferred,
          firstTouchAttribution: c.firstTouchAttribution || inferred,
          lastTouchAttribution: c.lastTouchAttribution || inferred,
          sourceHistory: c.sourceHistory || [],
        };
      }),
      b2bDiscounts: Array.isArray(parsed.b2bDiscounts) ? parsed.b2bDiscounts : base.b2bDiscounts,
      workSchedules: parsed.workSchedules?.length ? parsed.workSchedules : base.workSchedules,
      workNotifications: Array.isArray(parsed.workNotifications)
        ? parsed.workNotifications
        : base.workNotifications,
      marketingCosts: Array.isArray(parsed.marketingCosts) ? parsed.marketingCosts : [],
      loyaltyConfig: parsed.loyaltyConfig ?? structuredClone(DEFAULT_LOYALTY_CONFIG),
      couponRedemptions: Array.isArray(parsed.couponRedemptions) ? parsed.couponRedemptions : [],
      emailCampaigns: Array.isArray(parsed.emailCampaigns) ? parsed.emailCampaigns : [],
      websitePromos: Array.isArray(parsed.websitePromos) ? parsed.websitePromos : [],
      websiteEngagementEvents: Array.isArray(parsed.websiteEngagementEvents)
        ? parsed.websiteEngagementEvents
        : [],
      customerSurveys: Array.isArray(parsed.customerSurveys) ? parsed.customerSurveys : [],
      customerComplaints: Array.isArray(parsed.customerComplaints) ? parsed.customerComplaints : [],
      earlyWarningThresholds:
        parsed.earlyWarningThresholds ?? structuredClone(DEFAULT_EARLY_WARNING_THRESHOLDS),
      earlyWarningCases: Array.isArray(parsed.earlyWarningCases) ? parsed.earlyWarningCases : [],
      users: parsed.users?.length ? parsed.users : base.users,
      settings: parsed.settings ?? base.settings,
      b2bDraft: parsed.b2bDraft ?? null,
    };
  } catch {
    return structuredClone(INITIAL_DB);
  }
}

export function saveCrmDb(db: MagnumCrmDatabase): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetCrmDb(): MagnumCrmDatabase {
  const fresh = structuredClone(INITIAL_DB);
  saveCrmDb(fresh);
  return fresh;
}
