import {
  B2bCompany,
  B2cCustomer,
  B2cSegment,
  IkeaCrmDatabase,
  LoyaltyTier,
  StoreOrder,
  StoreProduct,
  WorkOverdueNotification,
  WorkScheduleItem,
} from '../types/crm';

export function randomStock10To20(): number {
  return 10 + Math.floor(Math.random() * 11);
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
        existingNotif.title = `Jadwal Terlambat • PIC ${sched.picUsername}`;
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
          title: `Jadwal Terlambat • PIC ${sched.picUsername}`,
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

const STORAGE_KEY = 'ikea_indonesia_simplecrm_db_v1';
const CART_KEY = 'ikea_indonesia_cart_v1';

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

export const DEFAULT_COMPLAINT_CATEGORIES: string[] = [
  'Pengiriman & Perakitan Furnitur',
  'Kualitas Produk / Komponen',
  'Pembayaran & Tagihan',
  'Promo & Badge IKEA Family',
  'Lainnya',
];

export const getEffectivePrice = (p: StoreProduct): number =>
  p.promoDiscount > 0 ? Math.round(p.price * (1 - p.promoDiscount / 100)) : p.price;

export function computeAutoLoyaltyTier(paidOrdersCount: number): LoyaltyTier {
  if (paidOrdersCount >= 31) return 'Gold';
  if (paidOrdersCount >= 11) return 'Silver';
  if (paidOrdersCount >= 1) return 'Bronze';
  return 'Member Baru';
}

export function getEffectiveLoyaltyTier(
  customer: B2cCustomer,
  paidOrdersCount: number
): LoyaltyTier {
  const autoTier = computeAutoLoyaltyTier(paidOrdersCount);
  return customer.manualLoyaltyTier || autoTier;
}

export function getNextTierInfo(tier: LoyaltyTier, paidCount: number): {
  nextLabel: LoyaltyTier | null;
  needed: number;
  progress: number;
} {
  switch (tier) {
    case 'Member Baru':
      return {
        nextLabel: 'Bronze',
        needed: Math.max(1 - paidCount, 0),
        progress: Math.min(paidCount / 1, 1),
      };
    case 'Bronze':
      return {
        nextLabel: 'Silver',
        needed: Math.max(11 - paidCount, 0),
        progress: Math.min(Math.max(paidCount - 1, 0) / 10, 1),
      };
    case 'Silver':
      return {
        nextLabel: 'Gold',
        needed: Math.max(31 - paidCount, 0),
        progress: Math.min(Math.max(paidCount - 11, 0) / 20, 1),
      };
    case 'Gold':
      return {
        nextLabel: null,
        needed: 0,
        progress: 1,
      };
  }
}

function normalizeDigits(val?: string): string {
  return (val || '').replace(/\D/g, '');
}

export function computeB2cMetricsForCustomer(
  customer: B2cCustomer,
  orders: StoreOrder[]
) {
  const custEmail = customer.email?.trim().toLowerCase() || '';
  const custPhoneDigits = normalizeDigits(customer.phone);
  const customerOrders = orders
    .filter((o) => {
      if (o.customerId && o.customerId === customer.id) return true;
      if (custEmail && o.customerEmail?.trim().toLowerCase() === custEmail) return true;
      const ordPhoneDigits = normalizeDigits(o.customerPhone);
      if (custPhoneDigits && ordPhoneDigits && ordPhoneDigits === custPhoneDigits) return true;
      return false;
    })
    .slice()
    .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

  const paidOrders = customerOrders.filter((o) => o.paymentStatus === 'Lunas');
  const pendingOrders = customerOrders.filter((o) => o.paymentStatus === 'Menunggu Pembayaran');
  const paidOrderCount = paidOrders.length;
  const pendingOrderCount = pendingOrders.length;
  const totalOrderCount = customerOrders.length;
  const totalSpendIdr = paidOrders.reduce((s, o) => s + o.totalAmount, 0);
  const pendingSpendIdr = pendingOrders.reduce((s, o) => s + o.totalAmount, 0);
  const aovIdr = paidOrderCount > 0 ? totalSpendIdr / paidOrderCount : 0;
  const totalItemsPurchased = paidOrders.reduce(
    (s, o) => s + o.items.reduce((isum, i) => isum + i.qty, 0),
    0
  );

  // Favorite product
  const productCounts: Record<string, number> = {};
  (paidOrders.length > 0 ? paidOrders : customerOrders).forEach((o) => {
    o.items.forEach((i) => {
      productCounts[i.name] = (productCounts[i.name] || 0) + i.qty;
    });
  });
  const favoriteProduct =
    Object.entries(productCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || '-';

  const loyaltyTier = getEffectiveLoyaltyTier(customer, paidOrderCount);

  let segment: B2cSegment = 'New';
  if (customer.crmStatus === 'Inactive') segment = 'Inactive';
  else if (totalSpendIdr >= 3500000) segment = 'High Value';
  else if (paidOrderCount >= 5) segment = 'Loyal';
  else if (paidOrderCount >= 2) segment = 'Regular';

  return {
    customerOrders,
    paidOrderCount,
    pendingOrderCount,
    totalOrderCount,
    totalSpendIdr,
    pendingSpendIdr,
    aovIdr,
    totalItemsPurchased,
    favoriteProduct,
    loyaltyTier,
    segment,
  };
}

export const INITIAL_DB: IkeaCrmDatabase = {
  products: [
    {
      id: 1,
      sku: '595.452.97',
      modelName: 'BILLY',
      officialTitle: 'BILLY Rak buku dgn laci, putih, 80x30x106 cm',
      officialUrl:
        'https://www.ikea.co.id/in/produk/penyimpanan/lemari-buku/billy-spr-59545297',
      name: 'Rak Buku (BILLY)',
      category: 'Penyimpanan',
      flavor: 'Putih dengan laci beroda • 80x30x106 cm',
      description:
        'Rak buku BILLY adalah ikon tercinta yang, berkat keserbagunaannya, dapat digunakan dengan berbagai cara di rumah. Laci beroda mengubah bagian bawah menjadi penyimpanan tertutup untuk segala hal mulai dari kabel hingga matras yoga.',
      price: 1104150,
      stock: randomStock10To20(),
      isFeatured: true,
      totalSold: 142,
      promoDiscount: 0,
      image: '/assets/ikea/billy.jpg',
    },
    {
      id: 2,
      sku: '704.499.06',
      modelName: 'LACK',
      officialTitle: 'LACK Meja tamu, putih, 90x55 cm',
      officialUrl:
        'https://www.ikea.co.id/in/produk/meja-sofa/meja-tamu/lack-art-70449906',
      name: 'Meja Kopi (LACK)',
      category: 'Ruang Tamu',
      flavor: 'Putih minimalis • 90x55 cm',
      description:
        'Meja LACK berwarna putih ini mudah dikoordinasikan dengan perabotan lainnya. Berkat konstruksinya yang unik, mudah untuk dirakit, diangkat, dan dipindahkan dengan desain ringkas yang fungsional.',
      price: 799000,
      stock: randomStock10To20(),
      isFeatured: true,
      totalSold: 198,
      promoDiscount: 0,
      image: '/assets/ikea/lack.jpg',
    },
    {
      id: 3,
      sku: '890.307.20',
      modelName: 'MALM',
      officialTitle: 'MALM Rangka tempat tidur, tinggi, putih/luröy, 160x200 cm',
      officialUrl:
        'https://www.ikea.co.id/in/produk/tempat-tidur/rangka-tempat-tidur-dan-tempat-tidur-dengan-sandaran-kepala-tanpa-pelapis/malm-spr-89030720',
      name: 'Tempat Tidur (MALM)',
      category: 'Kamar Tidur',
      flavor: 'Putih/Luröy • 160x200 cm (Queen)',
      description:
        'Desain yang rapi dan cantik dari segala sisinya — tempatkan tempat tidur berdiri sendiri atau dengan kepala tempat tidur menempel pada dinding. Dapat dipadukan dengan kotak penyimpanan beroda MALM untuk ruang ekstra seprai.',
      price: 3999000,
      stock: randomStock10To20(),
      isFeatured: true,
      totalSold: 87,
      promoDiscount: 0,
      image: '/assets/ikea/malm.jpg',
    },
    {
      id: 4,
      sku: '096.177.29',
      modelName: 'POÄNG',
      officialTitle:
        'POÄNG Kursi berlengan dan bangku kaki, veneer kayu birch/kelinge kuning tua',
      officialUrl:
        'https://www.ikea.co.id/in/produk/kursi-santai-bangku-kaki-dan-pouffe/kursi-santai/poang-spr-09617729',
      name: 'Kursi Santai (POÄNG)',
      category: 'Kursi Santai',
      flavor: 'Veneer Kayu Birch / Kelinge Kuning Tua',
      description:
        'Kursi berlengan POÄNG memiliki garis lengkung bergaya dari kayu bentwood berlapis yang lentur dan tahan lama, memberikan penyangga yang nyaman untuk leher lengkap dengan bangku kaki berbalut kain corduroy lembut.',
      price: 3590000,
      stock: randomStock10To20(),
      isFeatured: true,
      totalSold: 165,
      promoDiscount: 0,
      image: '/assets/ikea/poang.jpg',
    },
    {
      id: 5,
      sku: '803.542.76',
      modelName: 'MICKE',
      officialTitle: 'MICKE Meja, putih, 105x50 cm',
      officialUrl: 'https://www.ikea.co.id/in/catalog/products/80354276',
      name: 'Meja Kerja (MICKE)',
      category: 'Ruang Kerja',
      flavor: 'Putih dengan manajemen kabel • 105x50 cm',
      description:
        'Tampilan sederhana dan modern yang cocok diletakkan di mana saja. Dapat dipadukan dengan unit laci dalam seri MICKE atau ALEX untuk memperpanjang ruang kerja, serta dilengkapi lubang kabel belakang yang rapi.',
      price: 1799000,
      stock: randomStock10To20(),
      isFeatured: true,
      totalSold: 134,
      promoDiscount: 0,
      image: '/assets/ikea/micke.jpg',
    },
    {
      id: 6,
      sku: '304.854.25',
      modelName: 'ALEX',
      officialTitle: 'ALEX Unit laci beroda, putih, 67x66 cm',
      officialUrl:
        'https://www.ikea.co.id/in/produk/ruang-kerja-di-rumah/rak-penyimpanan-meja-kerja/alex-art-30485425',
      name: 'Lemari Laci (ALEX)',
      category: 'Ruang Kerja',
      flavor: 'Putih beroda 6 laci • 67x66 cm',
      description:
        'Tampilan rapi yang mudah dipadukan dengan meja kerja maupun diletakkan terpisah. Bagian belakang turut dilapisi sehingga tampil menarik dari segala sisi, lengkap dengan roda dan penahan laci.',
      price: 1999000,
      stock: randomStock10To20(),
      isFeatured: false,
      totalSold: 96,
      promoDiscount: 0,
      image: '/assets/ikea/alex.jpg',
    },
    {
      id: 7,
      sku: '302.313.15',
      modelName: 'RANARP',
      officialTitle: 'RANARP Lampu kerja, putih pudar',
      officialUrl:
        'https://www.ikea.co.id/in/produk/lampu/lampu-meja-dan-lampu-jepit/ranarp-art-30231315',
      name: 'Lampu Meja (RANARP)',
      category: 'Pencahayaan',
      flavor: 'Putih Pudar • Sambungan Baja & Kabel Tekstil',
      description:
        'Lampu kerja RANARP terinspirasi kerajinan klasik dengan detail sambungan baja dan kabel tekstil bergaris. Alasnya berat dan stabil namun kepala dan lengan lampu mudah diarahkan untuk membaca atau bekerja.',
      price: 499000,
      stock: randomStock10To20(),
      isFeatured: true,
      totalSold: 118,
      promoDiscount: 0,
      image: '/assets/ikea/ranarp.jpg',
    },
  ],
  orders: buildClientExpandedOrders(Date.now()),
  b2bCompanies: buildClientExpandedB2bCompanies(Date.now()),
  b2cCustomers: buildClientExpandedB2cCustomers(Date.now()),
  tickets: [
    {
      id: 1,
      ticketNumber: 'TKT-2026-0001',
      senderName: 'Budi Santoso',
      senderEmail: 'pelanggan@gmail.com',
      category: 'Pengiriman & Perakitan Furnitur',
      orderNumber: 'ORD-2026-1001',
      description: 'Kapan armada IKEA tiba untuk pengiriman Meja Kerja MICKE beserta jasa perakitan?',
      status: 'Resolved',
      resolutionNotes:
        'Armada pengantaran & teknisi perakitan IKEA terkonfirmasi hadir sesuai slot siang.',
      createdAt: '25 Nov 2026, 14:00',
    },
  ],
  complaints: [
    {
      id: 1,
      complaintNumber: 'PNG-2026-0001',
      customerId: 1,
      customerName: 'Budi Santoso',
      customerEmail: 'pelanggan@gmail.com',
      customerPhone: '081234567890',
      category: 'Pengiriman & Perakitan Furnitur',
      title: 'Konfirmasi jadwal perakitan Meja Kerja MICKE ORD-2026-1001',
      description:
        'Saya ingin memastikan teknisi perakitan membawa perlengkapan untuk Meja Kerja (MICKE) dan Lampu Meja (RANARP) saat paket tiba.',
      orderNumber: 'ORD-2026-1001',
      status: 'Selesai',
      priority: 'Sedang',
      assignedTo: 'S',
      solution:
        'Tim ekspedisi dan perakitan IKEA Alam Sutera sudah menjadwalkan instalasi Meja Kerja MICKE di apartemen Anda dan pemasangan selesai dengan rapi.',
      messages: [
        {
          id: 1,
          senderRole: 'staff',
          senderName: 'Karyawan S (IKEA Care)',
          message:
            'Halo Pak Budi, tim perakitan kami sudah dijadwalkan bersama pengiriman ORD-2026-1001 agar Meja Kerja MICKE langsung terpasang.',
          createdAt: '25 Nov 2026, 14:20',
        },
        {
          id: 2,
          senderRole: 'customer',
          senderName: 'Budi Santoso',
          message: 'Terima kasih, meja kerja dan lampu sudah terpasang dengan baik dan kokoh.',
          createdAt: '25 Nov 2026, 16:45',
        },
      ],
      internalNotes: [
        {
          id: 1,
          authorName: 'Karyawan S',
          authorRole: 'staff',
          note: 'Sudah cek kelengkapan sekrup cam-lock seri MICKE di gudang sebelum muat truk.',
          createdAt: '25 Nov 2026, 14:15',
        },
      ],
      createdAt: '25 Nov 2026, 14:00',
      createdAtMs: Date.now() - 1000 * 60 * 60 * 76,
      updatedAtMs: Date.now() - 1000 * 60 * 60 * 73,
      resolvedAtMs: Date.now() - 1000 * 60 * 60 * 73,
    },
    {
      id: 2,
      complaintNumber: 'PNG-2026-0002',
      customerId: 1,
      customerName: 'Budi Santoso',
      customerEmail: 'pelanggan@gmail.com',
      customerPhone: '081234567890',
      category: 'Promo & Badge IKEA Family',
      title: 'Klaim benefit IKEA Family Bronze untuk pembelian Lemari Laci ALEX',
      description:
        'Apakah badge Bronze saya sudah bisa digunakan untuk potongan biaya pengiriman flat-pack minggu ini?',
      orderNumber: 'ORD-2026-1001',
      status: 'Menunggu Balasan Customer',
      priority: 'Rendah',
      assignedTo: 'S',
      solution: '',
      messages: [
        {
          id: 1,
          senderRole: 'staff',
          senderName: 'Karyawan S (IKEA Care)',
          message:
            'Halo Pak Budi, badge Bronze IKEA Family Anda sudah aktif! Apakah Anda ingin kami kirimkan voucher potongan antar untuk pembelian Lemari Laci (ALEX) berikutnya?',
          createdAt: '28 Nov 2026, 09:30',
        },
      ],
      internalNotes: [
        {
          id: 1,
          authorName: 'Karyawan S',
          authorRole: 'staff',
          note: 'Cek riwayat order pelanggan@gmail.com: valid Bronze, berhak kode IKEACARE-ANTAR.',
          createdAt: '28 Nov 2026, 09:20',
        },
      ],
      createdAt: '28 Nov 2026, 09:00',
      createdAtMs: Date.now() - 1000 * 60 * 60 * 9,
      updatedAtMs: Date.now() - 1000 * 60 * 60 * 8,
      resolvedAtMs: null,
    },
    {
      id: 3,
      complaintNumber: 'PNG-2026-0003',
      customerId: 2,
      customerName: 'Dewi Lestari',
      customerEmail: 'dewi.lestari@yahoo.com',
      customerPhone: '08176543210',
      category: 'Kualitas Produk / Komponen',
      title: 'Dus sudut Rak Buku BILLY sedikit tergores saat pengiriman',
      description:
        'Kemasan luar kotak datar (flat-pack) bagian pojok agak tertekan, mohon dipastikan panel di dalamnya aman atau perlu dicek saat bongkar.',
      orderNumber: 'ORD-2026-1002',
      status: 'Baru',
      priority: 'Tinggi',
      assignedTo: 'F',
      solution: '',
      messages: [],
      internalNotes: [
        {
          id: 1,
          authorName: 'Karyawan F',
          authorRole: 'staff',
          note: 'Segera konfirmasi ke kurir area Kemang dan siapkan penggantian panel Rak Buku BILLY bila ditemukan cacat.',
          createdAt: '28 Nov 2026, 15:10',
        },
      ],
      createdAt: '28 Nov 2026, 15:00',
      createdAtMs: Date.now() - 1000 * 60 * 60 * 3,
      updatedAtMs: Date.now() - 1000 * 60 * 60 * 3,
      resolvedAtMs: null,
    },
  ],
  complaintCategories: DEFAULT_COMPLAINT_CATEGORIES,
  complaintNotifications: [
    {
      id: 1,
      complaintId: 2,
      complaintNumber: 'PNG-2026-0002',
      targetAudience: 'customer',
      targetCustomerEmail: 'pelanggan@gmail.com',
      title: 'Balasan Tim IKEA Care',
      message: 'Tim internal membalas pengaduan PNG-2026-0002 (Menunggu Balasan Customer).',
      isRead: false,
      createdAt: '28 Nov 2026, 09:30',
    },
    {
      id: 2,
      complaintId: 3,
      complaintNumber: 'PNG-2026-0003',
      targetAudience: 'internal',
      title: 'Pengaduan Baru (Prioritas Tinggi)',
      message: 'Dewi Lestari membuat pengaduan PNG-2026-0003: Dus sudut Rak Buku BILLY sedikit tergores saat pengiriman.',
      isRead: false,
      createdAt: '28 Nov 2026, 15:00',
    },
  ],
  workSchedules: buildClientExpandedWorkSchedules(Date.now()),
  workNotifications: [],
  users: [
    {
      id: 1,
      employeeCode: 'ADM-001',
      identifier: '@admin',
      fullName: 'Administrator IKEA',
      email: 'admin@ikea-crm.id',
      phone: '081199001122',
      role: 'admin',
      department: 'Executive Management',
      position: 'System Administrator',
      monthlyTaskTarget: 10,
      status: 'Active',
    },
    {
      id: 2,
      employeeCode: 'EMP-A',
      identifier: 'A',
      fullName: 'Karyawan A',
      email: 'a.team@ikea-crm.id',
      phone: '081288990001',
      role: 'staff',
      department: 'Sales B2B',
      position: 'B2B Account Executive',
      monthlyTaskTarget: 8,
      status: 'Active',
    },
    {
      id: 3,
      employeeCode: 'EMP-S',
      identifier: 'S',
      fullName: 'Karyawan S',
      email: 's.team@ikea-crm.id',
      phone: '081288990002',
      role: 'staff',
      department: 'IKEA Care',
      position: 'Customer Care Specialist',
      monthlyTaskTarget: 8,
      status: 'Active',
    },
    {
      id: 4,
      employeeCode: 'EMP-C',
      identifier: 'C',
      fullName: 'Karyawan C',
      email: 'c.team@ikea-crm.id',
      phone: '081288990003',
      role: 'staff',
      department: 'CRM Retail',
      position: 'B2C Relationship Officer',
      monthlyTaskTarget: 8,
      status: 'Active',
    },
    {
      id: 5,
      employeeCode: 'EMP-G',
      identifier: 'G',
      fullName: 'Karyawan G',
      email: 'g.team@ikea-crm.id',
      phone: '081288990004',
      role: 'staff',
      department: 'Operasional',
      position: 'Interior Order Coordinator',
      monthlyTaskTarget: 8,
      status: 'Active',
    },
    {
      id: 6,
      employeeCode: 'EMP-F',
      identifier: 'F',
      fullName: 'Karyawan F',
      email: 'f.team@ikea-crm.id',
      phone: '081288990005',
      role: 'staff',
      department: 'IKEA Care',
      position: 'Quality & Assembly Support',
      monthlyTaskTarget: 8,
      status: 'Active',
    },
    {
      id: 7,
      identifier: 'budisantoso',
      fullName: 'Budi Santoso',
      email: 'pelanggan@gmail.com',
      phone: '081234567890',
      role: 'customer',
      status: 'Active',
    },
  ],
  settings: {
    companyName: 'IKEA Indonesia',
    email: 'care@ikea-crm.id',
    whatsapp: '+62 812-9988-7766',
    address: 'IKEA Alam Sutera, Jl. Jalur Sutera Boulevard No. 45, Tangerang 15320',
    announcement:
      'Temukan furnitur rumah Skandinavia resmi IKEA Indonesia dengan katalog terintegrasi CRM & rekomendasi ruangan.',
  },
  b2bDiscounts: [
    {
      id: 1,
      code: 'IKEA-CORP-12',
      title: 'Diskon Korporat Pengadaan Kantor 12%',
      discountType: 'percent',
      discountValue: 12,
      minOrderIdr: 50000000,
      minQty: 15,
      targetScope: 'all',
      validUntil: '2026-12-31',
      notes: 'Berlaku untuk pengadaan paket workstation MICKE, ALEX, BILLY & RANARP.',
      isActive: true,
      createdBy: 'A',
      createdAt: '15 Nov 2026',
    },
    {
      id: 2,
      code: 'IKEA-HOTEL-15',
      title: 'Paket Hospitality & Lounge 15%',
      discountType: 'percent',
      discountValue: 15,
      minOrderIdr: 100000000,
      minQty: 20,
      targetScope: 'product',
      targetProductId: 4,
      targetProductName: 'Kursi Santai (POÄNG)',
      validUntil: '2026-12-31',
      notes: 'Khusus hotel, apartemen co-living, dan ruang lounge korporat.',
      isActive: true,
      createdBy: 'G',
      createdAt: '20 Nov 2026',
    },
  ],
  b2bDraft: null,
};

export function loadCrmDb(): IkeaCrmDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(INITIAL_DB);
    const parsed = JSON.parse(raw) as Partial<IkeaCrmDatabase>;
    return {
      ...structuredClone(INITIAL_DB),
      ...parsed,
      products: parsed.products?.length ? parsed.products : structuredClone(INITIAL_DB.products),
      orders: parsed.orders ?? structuredClone(INITIAL_DB.orders),
      b2bCompanies: parsed.b2bCompanies ?? structuredClone(INITIAL_DB.b2bCompanies),
      b2bDiscounts: Array.isArray(parsed.b2bDiscounts)
        ? parsed.b2bDiscounts
        : structuredClone(INITIAL_DB.b2bDiscounts),
      b2cCustomers: parsed.b2cCustomers ?? structuredClone(INITIAL_DB.b2cCustomers),
      tickets: parsed.tickets ?? structuredClone(INITIAL_DB.tickets),
      complaints: parsed.complaints ?? structuredClone(INITIAL_DB.complaints),
      complaintCategories: parsed.complaintCategories?.length
        ? parsed.complaintCategories
        : structuredClone(INITIAL_DB.complaintCategories),
      complaintNotifications:
        parsed.complaintNotifications ?? structuredClone(INITIAL_DB.complaintNotifications),
      users: parsed.users?.length ? parsed.users : structuredClone(INITIAL_DB.users),
      settings: parsed.settings ?? structuredClone(INITIAL_DB.settings),
      b2bDraft: parsed.b2bDraft ?? null,
    };
  } catch {
    return structuredClone(INITIAL_DB);
  }
}

export function saveCrmDb(db: IkeaCrmDatabase): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetCrmDb(): IkeaCrmDatabase {
  const fresh = structuredClone(INITIAL_DB);
  saveCrmDb(fresh);
  return fresh;
}

export function loadCart(): { productId: number; qty: number }[] {
  try {
    const raw = localStorage.getItem(CART_KEY);
    if (!raw) return [{ productId: 2, qty: 1 }];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [{ productId: 2, qty: 1 }];
  } catch {
    return [{ productId: 2, qty: 1 }];
  }
}

export function saveCart(cart: { productId: number; qty: number }[]): void {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  } catch {
    // Ignore storage errors
  }
}

function fmtClientDate(ms: number, withTime = false): string {
  const d = new Date(ms);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const base = `${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`;
  if (!withTime) return base;
  return `${base}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function buildClientExpandedOrders(nowMs: number): StoreOrder[] {
  const dayMs = 86400000;
  return [
    {
      orderNumber: 'ORD-2026-1001',
      customerId: 1,
      customerName: 'Budi Santoso',
      customerEmail: 'pelanggan@gmail.com',
      customerPhone: '081234567890',
      address: 'Apartemen Sudirman Tower A No. 1502, Jakarta Selatan 12190',
      city: 'Jakarta Selatan',
      notes: 'Mohon jadwalkan pengiriman sekaligus jasa perakitan apartemen.',
      paymentMethod: 'QRIS Instant',
      paymentStatus: 'Lunas',
      orderStatus: 'Dalam Pengiriman',
      totalAmount: 2298000,
      items: [
        { productId: 5, name: 'Meja Kerja (MICKE)', qty: 1, unitPrice: 1799000 },
        { productId: 7, name: 'Lampu Meja (RANARP)', qty: 1, unitPrice: 499000 },
      ],
      createdAt: fmtClientDate(nowMs - 4 * dayMs, true),
      createdAtMs: nowMs - 4 * dayMs,
    },
    {
      orderNumber: 'ORD-2026-1002',
      customerId: 2,
      customerName: 'Dewi Lestari',
      customerEmail: 'dewi.lestari@yahoo.com',
      customerPhone: '08176543210',
      address: 'Jl. Kemang Raya No. 88, Jakarta Selatan 12730',
      city: 'Jakarta Selatan',
      notes: 'Pengiriman sore hari via armada reguler IKEA.',
      paymentMethod: 'Bank Transfer BCA',
      paymentStatus: 'Lunas',
      orderStatus: 'Dikemas Gudang IKEA',
      totalAmount: 1903150,
      items: [
        { productId: 1, name: 'Rak Buku (BILLY)', qty: 1, unitPrice: 1104150 },
        { productId: 2, name: 'Meja Kopi (LACK)', qty: 1, unitPrice: 799000 },
      ],
      createdAt: fmtClientDate(nowMs - 2 * dayMs, true),
      createdAtMs: nowMs - 2 * dayMs,
    },
    {
      orderNumber: 'ORD-2026-0981',
      customerId: 1,
      customerName: 'Budi Santoso',
      customerEmail: 'pelanggan@gmail.com',
      customerPhone: '081234567890',
      address: 'Apartemen Sudirman Tower A No. 1502, Jakarta Selatan 12190',
      city: 'Jakarta Selatan',
      notes: 'Pembelian lemari laci pendamping ruang kerja.',
      paymentMethod: 'Bank Transfer BCA',
      paymentStatus: 'Lunas',
      orderStatus: 'Terkirim',
      totalAmount: 1999000,
      items: [{ productId: 6, name: 'Lemari Laci (ALEX)', qty: 1, unitPrice: 1999000 }],
      createdAt: fmtClientDate(nowMs - 34 * dayMs, true),
      createdAtMs: nowMs - 34 * dayMs,
    },
    {
      orderNumber: 'ORD-2026-0942',
      customerId: 1,
      customerName: 'Budi Santoso',
      customerEmail: 'pelanggan@gmail.com',
      customerPhone: '081234567890',
      address: 'Apartemen Sudirman Tower A No. 1502, Jakarta Selatan 12190',
      city: 'Jakarta Selatan',
      notes: 'Meja tamu dan rak buku untuk ruang keluarga apartemen.',
      paymentMethod: 'Kartu Kredit',
      paymentStatus: 'Lunas',
      orderStatus: 'Terkirim',
      totalAmount: 3007300,
      items: [
        { productId: 1, name: 'Rak Buku (BILLY)', qty: 2, unitPrice: 1104150 },
        { productId: 2, name: 'Meja Kopi (LACK)', qty: 1, unitPrice: 799000 },
      ],
      createdAt: fmtClientDate(nowMs - 68 * dayMs, true),
      createdAtMs: nowMs - 68 * dayMs,
    },
    {
      orderNumber: 'ORD-2026-0965',
      customerId: 2,
      customerName: 'Dewi Lestari',
      customerEmail: 'dewi.lestari@yahoo.com',
      customerPhone: '08176543210',
      address: 'Jl. Kemang Raya No. 88, Jakarta Selatan 12730',
      city: 'Jakarta Selatan',
      notes: 'Kursi santai POÄNG untuk sudut baca.',
      paymentMethod: 'QRIS Instant',
      paymentStatus: 'Lunas',
      orderStatus: 'Terkirim',
      totalAmount: 3590000,
      items: [{ productId: 4, name: 'Kursi Santai (POÄNG)', qty: 1, unitPrice: 3590000 }],
      createdAt: fmtClientDate(nowMs - 45 * dayMs, true),
      createdAtMs: nowMs - 45 * dayMs,
    },
    {
      orderNumber: 'ORD-2026-0930',
      customerId: 3,
      customerName: 'Nadia Kartika',
      customerEmail: 'nadia.kartika@gmail.com',
      customerPhone: '081398765432',
      address: 'Jl. Dago Pakar Barat No. 14, Bandung',
      city: 'Bandung',
      notes: 'Pengiriman reguler ke Bandung.',
      paymentMethod: 'Virtual Account Mandiri',
      paymentStatus: 'Lunas',
      orderStatus: 'Terkirim',
      totalAmount: 4498000,
      items: [
        { productId: 3, name: 'Tempat Tidur (MALM)', qty: 1, unitPrice: 3999000 },
        { productId: 7, name: 'Lampu Meja (RANARP)', qty: 1, unitPrice: 499000 },
      ],
      createdAt: fmtClientDate(nowMs - 82 * dayMs, true),
      createdAtMs: nowMs - 82 * dayMs,
    },
    {
      orderNumber: 'ORD-2026-0991',
      customerId: 3,
      customerName: 'Nadia Kartika',
      customerEmail: 'nadia.kartika@gmail.com',
      customerPhone: '081398765432',
      address: 'Jl. Dago Pakar Barat No. 14, Bandung',
      city: 'Bandung',
      notes: 'Tambahan kursi santai & meja kopi.',
      paymentMethod: 'QRIS Instant',
      paymentStatus: 'Lunas',
      orderStatus: 'Terkirim',
      totalAmount: 4389000,
      items: [
        { productId: 4, name: 'Kursi Santai (POÄNG)', qty: 1, unitPrice: 3590000 },
        { productId: 2, name: 'Meja Kopi (LACK)', qty: 1, unitPrice: 799000 },
      ],
      createdAt: fmtClientDate(nowMs - 14 * dayMs, true),
      createdAtMs: nowMs - 14 * dayMs,
    },
    {
      orderNumber: 'ORD-2026-0920',
      customerId: 4,
      customerName: 'Andi Wijaya',
      customerEmail: 'andi.wijaya@gmail.com',
      customerPhone: '081287651234',
      address: 'Perumahan Puri Indah Blok C4 No. 9, Jakarta Barat',
      city: 'Jakarta Barat',
      notes: 'Setup home office baru.',
      paymentMethod: 'Bank Transfer BCA',
      paymentStatus: 'Lunas',
      orderStatus: 'Terkirim',
      totalAmount: 3798000,
      items: [
        { productId: 5, name: 'Meja Kerja (MICKE)', qty: 1, unitPrice: 1799000 },
        { productId: 6, name: 'Lemari Laci (ALEX)', qty: 1, unitPrice: 1999000 },
      ],
      createdAt: fmtClientDate(nowMs - 96 * dayMs, true),
      createdAtMs: nowMs - 96 * dayMs,
    },
    {
      orderNumber: 'ORD-2026-0996',
      customerId: 4,
      customerName: 'Andi Wijaya',
      customerEmail: 'andi.wijaya@gmail.com',
      customerPhone: '081287651234',
      address: 'Perumahan Puri Indah Blok C4 No. 9, Jakarta Barat',
      city: 'Jakarta Barat',
      notes: 'Tambah rak buku dan lampu meja.',
      paymentMethod: 'QRIS Instant',
      paymentStatus: 'Lunas',
      orderStatus: 'Terkirim',
      totalAmount: 1603150,
      items: [
        { productId: 1, name: 'Rak Buku (BILLY)', qty: 1, unitPrice: 1104150 },
        { productId: 7, name: 'Lampu Meja (RANARP)', qty: 1, unitPrice: 499000 },
      ],
      createdAt: fmtClientDate(nowMs - 9 * dayMs, true),
      createdAtMs: nowMs - 9 * dayMs,
    },
    {
      orderNumber: 'ORD-2026-0954',
      customerId: 5,
      customerName: 'Siti Rahmawati',
      customerEmail: 'siti.rahmawati@gmail.com',
      customerPhone: '081355667788',
      address: 'Jl. Dharmahusada Indah Timur No. 21, Surabaya',
      city: 'Surabaya',
      notes: 'Pengiriman antar kota Surabaya.',
      paymentMethod: 'Virtual Account BRI',
      paymentStatus: 'Lunas',
      orderStatus: 'Terkirim',
      totalAmount: 3999000,
      items: [{ productId: 3, name: 'Tempat Tidur (MALM)', qty: 1, unitPrice: 3999000 }],
      createdAt: fmtClientDate(nowMs - 54 * dayMs, true),
      createdAtMs: nowMs - 54 * dayMs,
    },
    {
      orderNumber: 'ORD-2026-1003',
      customerId: 5,
      customerName: 'Siti Rahmawati',
      customerEmail: 'siti.rahmawati@gmail.com',
      customerPhone: '081355667788',
      address: 'Jl. Dharmahusada Indah Timur No. 21, Surabaya',
      city: 'Surabaya',
      notes: 'Order kedua ruang tamu keluarga.',
      paymentMethod: 'QRIS Instant',
      paymentStatus: 'Lunas',
      orderStatus: 'Dikemas Gudang IKEA',
      totalAmount: 2208300,
      items: [{ productId: 1, name: 'Rak Buku (BILLY)', qty: 2, unitPrice: 1104150 }],
      createdAt: fmtClientDate(nowMs - 6 * dayMs, true),
      createdAtMs: nowMs - 6 * dayMs,
    },
    {
      orderNumber: 'ORD-2026-0972',
      customerId: 6,
      customerName: 'Raka Pratama',
      customerEmail: 'raka.pratama@gmail.com',
      customerPhone: '081599001122',
      address: 'Cluster The Zora BSD City Blok G No. 7, Tangerang',
      city: 'Tangerang',
      notes: 'Pick-up & delivery area BSD.',
      paymentMethod: 'Bank Transfer BCA',
      paymentStatus: 'Lunas',
      orderStatus: 'Terkirim',
      totalAmount: 2598000,
      items: [
        { productId: 5, name: 'Meja Kerja (MICKE)', qty: 1, unitPrice: 1799000 },
        { productId: 2, name: 'Meja Kopi (LACK)', qty: 1, unitPrice: 799000 },
      ],
      createdAt: fmtClientDate(nowMs - 21 * dayMs, true),
      createdAtMs: nowMs - 21 * dayMs,
    },
    {
      orderNumber: 'ORD-2026-1004',
      customerId: 6,
      customerName: 'Raka Pratama',
      customerEmail: 'raka.pratama@gmail.com',
      customerPhone: '081599001122',
      address: 'Cluster The Zora BSD City Blok G No. 7, Tangerang',
      city: 'Tangerang',
      notes: 'Menunggu konfirmasi transfer untuk unit tambahan.',
      paymentMethod: 'Virtual Account Mandiri',
      paymentStatus: 'Menunggu Pembayaran',
      orderStatus: 'Diproses',
      totalAmount: 3590000,
      items: [{ productId: 4, name: 'Kursi Santai (POÄNG)', qty: 1, unitPrice: 3590000 }],
      createdAt: fmtClientDate(nowMs - 1 * dayMs, true),
      createdAtMs: nowMs - 1 * dayMs,
    },
    {
      orderNumber: 'ORD-2026-0912',
      customerId: 7,
      customerName: 'Maya Puspitasari',
      customerEmail: 'maya.puspitasari@gmail.com',
      customerPhone: '081788994411',
      address: 'Jl. Pandanaran No. 52, Semarang',
      city: 'Semarang',
      notes: 'Pengiriman reguler ke Semarang.',
      paymentMethod: 'Kartu Kredit',
      paymentStatus: 'Lunas',
      orderStatus: 'Terkirim',
      totalAmount: 5597000,
      items: [
        { productId: 3, name: 'Tempat Tidur (MALM)', qty: 1, unitPrice: 3999000 },
        { productId: 2, name: 'Meja Kopi (LACK)', qty: 2, unitPrice: 799000 },
      ],
      createdAt: fmtClientDate(nowMs - 115 * dayMs, true),
      createdAtMs: nowMs - 115 * dayMs,
    },
    {
      orderNumber: 'ORD-2026-0988',
      customerId: 7,
      customerName: 'Maya Puspitasari',
      customerEmail: 'maya.puspitasari@gmail.com',
      customerPhone: '081788994411',
      address: 'Jl. Pandanaran No. 52, Semarang',
      city: 'Semarang',
      notes: 'Repeat order lampu dan lemari kerja.',
      paymentMethod: 'QRIS Instant',
      paymentStatus: 'Lunas',
      orderStatus: 'Terkirim',
      totalAmount: 2997000,
      items: [
        { productId: 6, name: 'Lemari Laci (ALEX)', qty: 1, unitPrice: 1999000 },
        { productId: 7, name: 'Lampu Meja (RANARP)', qty: 2, unitPrice: 499000 },
      ],
      createdAt: fmtClientDate(nowMs - 31 * dayMs, true),
      createdAtMs: nowMs - 31 * dayMs,
    },
  ];
}

function buildClientExpandedB2cCustomers(nowMs: number): B2cCustomer[] {
  const dayMs = 86400000;
  return [
    {
      id: 1,
      customerCode: 'CUST-B2C-0001',
      fullName: 'Budi Santoso',
      email: 'pelanggan@gmail.com',
      phone: '081234567890',
      whatsapp: '081234567890',
      address: 'Apartemen Sudirman Tower A No. 1502, Jakarta Selatan 12190',
      city: 'Jakarta Selatan',
      category: 'Ruang Kerja & Home Office',
      crmStatus: 'Active',
      manualLoyaltyTier: 'Bronze',
      loyaltyHistory: [
        {
          from: 'Member Baru',
          to: 'Bronze',
          reason: 'Transaksi ORD-2026-0942 berstatus Lunas',
          changedBy: 'Sistem Checkout',
          changedAt: fmtClientDate(nowMs - 68 * dayMs),
        },
      ],
      internalNotes: 'Pelanggan fokus menata ruang kerja minimalis warna putih (seri MICKE, ALEX & RANARP).',
      activities: [
        {
          id: 1,
          type: 'Follow-up',
          channel: 'WhatsApp',
          title: 'Konfirmasi kelengkapan komponen Meja Kerja MICKE ORD-2026-1001',
          description: 'Rekomendasikan pelengkap Kursi Santai (POÄNG) untuk sudut baca.',
          followUpDate: '2026-12-03',
          isFollowUpDone: false,
          createdBy: 'C',
          createdAt: fmtClientDate(nowMs - 3 * dayMs),
        },
      ],
      createdAt: fmtClientDate(nowMs - 75 * dayMs),
      createdAtMs: nowMs - 75 * dayMs,
    },
    {
      id: 2,
      customerCode: 'CUST-B2C-0002',
      fullName: 'Dewi Lestari',
      email: 'dewi.lestari@yahoo.com',
      phone: '08176543210',
      whatsapp: '08176543210',
      address: 'Jl. Kemang Raya No. 88, Jakarta Selatan 12730',
      city: 'Jakarta Selatan',
      category: 'Ruang Tamu & Penyimpanan',
      crmStatus: 'Active',
      manualLoyaltyTier: 'Bronze',
      loyaltyHistory: [
        {
          from: 'Member Baru',
          to: 'Bronze',
          reason: 'Transaksi ORD-2026-0965 berstatus Lunas',
          changedBy: 'Sistem Checkout',
          changedAt: fmtClientDate(nowMs - 45 * dayMs),
        },
      ],
      internalNotes: 'Menyukai furnitur Skandinavia berwarna putih cerah untuk ruang tamu keluarga.',
      activities: [
        {
          id: 2,
          type: 'Follow-up',
          channel: 'WhatsApp',
          title: 'Konfirmasi pengiriman BILLY & LACK Bu Dewi',
          description: 'Melengkapi ruang tamu modern Kemang.',
          followUpDate: '2026-12-05',
          isFollowUpDone: false,
          createdBy: 'C',
          createdAt: fmtClientDate(nowMs - 2 * dayMs),
        },
      ],
      createdAt: fmtClientDate(nowMs - 52 * dayMs),
      createdAtMs: nowMs - 52 * dayMs,
    },
    {
      id: 3,
      customerCode: 'CUST-B2C-0003',
      fullName: 'Nadia Kartika',
      email: 'nadia.kartika@gmail.com',
      phone: '081398765432',
      whatsapp: '081398765432',
      address: 'Jl. Dago Pakar Barat No. 14, Bandung',
      city: 'Bandung',
      category: 'IKEA Family Loyal',
      crmStatus: 'Active',
      manualLoyaltyTier: 'Silver',
      loyaltyHistory: [
        {
          from: 'Bronze',
          to: 'Silver',
          reason: 'Pemberian badge Silver (pelanggan dekorasi rumah rutin)',
          changedBy: 'C',
          changedAt: fmtClientDate(nowMs - 14 * dayMs),
        },
      ],
      internalNotes: 'Sering menata kamar tidur & sudut baca dengan seri MALM, POÄNG, dan RANARP.',
      activities: [],
      createdAt: fmtClientDate(nowMs - 88 * dayMs),
      createdAtMs: nowMs - 88 * dayMs,
    },
    {
      id: 4,
      customerCode: 'CUST-B2C-0004',
      fullName: 'Andi Wijaya',
      email: 'andi.wijaya@gmail.com',
      phone: '081287651234',
      whatsapp: '081287651234',
      address: 'Perumahan Puri Indah Blok C4 No. 9, Jakarta Barat',
      city: 'Jakarta Barat',
      category: 'Ruang Kerja & Home Office',
      crmStatus: 'Active',
      manualLoyaltyTier: 'Bronze',
      loyaltyHistory: [],
      internalNotes: 'Desainer produk yang membeli perlengkapan studio rumah seri MICKE & ALEX.',
      activities: [],
      createdAt: fmtClientDate(nowMs - 102 * dayMs),
      createdAtMs: nowMs - 102 * dayMs,
    },
    {
      id: 5,
      customerCode: 'CUST-B2C-0005',
      fullName: 'Siti Rahmawati',
      email: 'siti.rahmawati@gmail.com',
      phone: '081355667788',
      whatsapp: '081355667788',
      address: 'Jl. Dharmahusada Indah Timur No. 21, Surabaya',
      city: 'Surabaya',
      category: 'Kamar Tidur & Keluarga',
      crmStatus: 'Active',
      manualLoyaltyTier: 'Bronze',
      loyaltyHistory: [],
      internalNotes: 'Pelanggan loyal area Surabaya Timur.',
      activities: [],
      createdAt: fmtClientDate(nowMs - 60 * dayMs),
      createdAtMs: nowMs - 60 * dayMs,
    },
    {
      id: 6,
      customerCode: 'CUST-B2C-0006',
      fullName: 'Raka Pratama',
      email: 'raka.pratama@gmail.com',
      phone: '081599001122',
      whatsapp: '081599001122',
      address: 'Cluster The Zora BSD City Blok G No. 7, Tangerang',
      city: 'Tangerang',
      category: 'Hunian Minimalis BSD',
      crmStatus: 'Active',
      manualLoyaltyTier: 'Bronze',
      loyaltyHistory: [],
      internalNotes: 'Menghuni rumah baru di BSD.',
      activities: [],
      createdAt: fmtClientDate(nowMs - 26 * dayMs),
      createdAtMs: nowMs - 26 * dayMs,
    },
    {
      id: 7,
      customerCode: 'CUST-B2C-0007',
      fullName: 'Maya Puspitasari',
      email: 'maya.puspitasari@gmail.com',
      phone: '081788994411',
      whatsapp: '081788994411',
      address: 'Jl. Pandanaran No. 52, Semarang',
      city: 'Semarang',
      category: 'IKEA Family Loyal',
      crmStatus: 'Active',
      manualLoyaltyTier: 'Silver',
      loyaltyHistory: [],
      internalNotes: 'Pelanggan Semarang yang rutin berbelanja furnitur kamar & ruang kerja.',
      activities: [],
      createdAt: fmtClientDate(nowMs - 122 * dayMs),
      createdAtMs: nowMs - 122 * dayMs,
    },
  ];
}

function buildClientExpandedB2bCompanies(nowMs: number): B2bCompany[] {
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
    paymentStatus: 'Lunas' | 'Termin B2B' | 'Menunggu Pembayaran',
    createdBy: string,
    notes: string
  ) => {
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
    orders?: ReturnType<typeof makeOrder>[];
  }> = [
    {
      id: 1,
      ptName: 'PT Arsitektur Ruang Nusantara',
      brandName: 'Nusantara Co-Working & Studio',
      industry: 'Korporasi & Perkantoran',
      city: 'Tangerang',
      assignedStaff: 'A',
      isCustomer: false,
      prospectStatus: 'Negotiation',
      estimatedValueIdr: 85000000,
      createdDaysAgo: 19,
      picName: 'Irwan Wijaya',
      picEmail: 'irwan@ruangnusantara.co.id',
    },
    {
      id: 2,
      ptName: 'CV Graha Hunian Modern',
      brandName: 'Graha Residence & Co-Living',
      industry: 'Properti & Desain Interior',
      city: 'Jakarta Utara',
      assignedStaff: 'A',
      isCustomer: true,
      prospectStatus: 'Approved',
      estimatedValueIdr: 145000000,
      createdDaysAgo: 90,
      approvedDaysAgo: 75,
      picName: 'Rina Marlina',
      picEmail: 'rina@grahahunian.id',
      orders: [
        makeOrder(1, 'B2B-2026-0001', 3, 'Tempat Tidur (MALM)', 15, 3999000, 10, 62, 'Lunas', 'A', 'Batch 1 apartemen studio Kelapa Gading.'),
        makeOrder(2, 'B2B-2026-0002', 1, 'Rak Buku (BILLY)', 20, 1104150, 10, 28, 'Lunas', 'A', 'Batch 2 rak penyimpanan.'),
        makeOrder(3, 'B2B-2026-0006', 2, 'Meja Kopi (LACK)', 24, 799000, 10, 4, 'Termin B2B', 'A', 'Batch 3 meja tamu tower B.'),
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
      estimatedValueIdr: 120000000,
      createdDaysAgo: 100,
      approvedDaysAgo: 85,
      picName: 'Hendra Kusuma',
      picEmail: 'hendra@indotama.com',
      orders: [
        makeOrder(1, 'B2B-2026-0003', 4, 'Kursi Santai (POÄNG)', 12, 3590000, 15, 70, 'Lunas', 'G', 'Batch lounge hotel Senayan Jakarta.'),
        makeOrder(2, 'B2B-2026-0004', 4, 'Kursi Santai (POÄNG)', 10, 3590000, 15, 36, 'Lunas', 'G', 'Pengiriman properti Seminyak Bali.'),
        makeOrder(3, 'B2B-2026-0005', 7, 'Lampu Meja (RANARP)', 25, 499000, 10, 5, 'Lunas', 'G', 'Lampu baca kamar hotel.'),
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
      estimatedValueIdr: 68000000,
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
      estimatedValueIdr: 135000000,
      createdDaysAgo: 135,
      approvedDaysAgo: 125,
      picName: 'Dimas Prasetyo',
      picEmail: 'dimas@awandigital.id',
      orders: [
        makeOrder(1, 'B2B-2026-0007', 5, 'Meja Kerja (MICKE)', 20, 1799000, 12, 118, 'Lunas', 'A', 'Setup floor 18 tim produk.'),
        makeOrder(2, 'B2B-2026-0008', 6, 'Lemari Laci (ALEX)', 18, 1999000, 12, 58, 'Lunas', 'A', 'Unit penyimpanan workstation.'),
        makeOrder(3, 'B2B-2026-0009', 5, 'Meja Kerja (MICKE)', 15, 1799000, 12, 12, 'Lunas', 'A', 'Ekspansi tim AI & Data.'),
      ],
    },
    {
      id: 6,
      ptName: 'RS Mitra Sehat Sentosa',
      brandName: 'Mitra Sehat Care Center',
      industry: 'Kesehatan & Rumah Sakit',
      city: 'Bekasi',
      assignedStaff: 'G',
      isCustomer: true,
      prospectStatus: 'Approved',
      estimatedValueIdr: 92000000,
      createdDaysAgo: 110,
      approvedDaysAgo: 95,
      picName: 'dr. Ratna Sari',
      picEmail: 'ratna@mitrasehat.co.id',
      orders: [
        makeOrder(1, 'B2B-2026-0010', 4, 'Kursi Santai (POÄNG)', 14, 3590000, 15, 78, 'Lunas', 'G', 'Lounge tunggu VIP lantai 3.'),
        makeOrder(2, 'B2B-2026-0011', 1, 'Rak Buku (BILLY)', 16, 1104150, 10, 21, 'Lunas', 'G', 'Arsip rekam medis.'),
      ],
    },
    {
      id: 7,
      ptName: 'PT Kopi Senja Sejahtera',
      brandName: 'Kopi Senja Roastery & Cafe',
      industry: 'Kuliner & F&B',
      city: 'Jakarta Selatan',
      assignedStaff: 'A',
      isCustomer: true,
      prospectStatus: 'Approved',
      estimatedValueIdr: 110000000,
      createdDaysAgo: 115,
      approvedDaysAgo: 105,
      picName: 'Kevin Tanoto',
      picEmail: 'kevin@kopisenja.id',
      orders: [
        makeOrder(1, 'B2B-2026-0012', 2, 'Meja Kopi (LACK)', 30, 799000, 10, 92, 'Lunas', 'A', 'Outlet Senopati & Kemang.'),
        makeOrder(2, 'B2B-2026-0013', 7, 'Lampu Meja (RANARP)', 35, 499000, 10, 48, 'Lunas', 'A', 'Pencahayaan meja bar.'),
        makeOrder(3, 'B2B-2026-0014', 4, 'Kursi Santai (POÄNG)', 8, 3590000, 10, 7, 'Lunas', 'A', 'Cabang baru PIK Avenue.'),
      ],
    },
    {
      id: 8,
      ptName: 'PT Mega Ritel Mandiri',
      brandName: 'Mega Lifestyle Store',
      industry: 'Ritel & Pusat Perbelanjaan',
      city: 'Jakarta Pusat',
      assignedStaff: 'A',
      isCustomer: true,
      prospectStatus: 'Approved',
      estimatedValueIdr: 78000000,
      createdDaysAgo: 80,
      approvedDaysAgo: 65,
      picName: 'Tania Wijaya',
      picEmail: 'tania@megaritel.co.id',
      orders: [
        makeOrder(1, 'B2B-2026-0015', 1, 'Rak Buku (BILLY)', 25, 1104150, 10, 52, 'Lunas', 'A', 'Display flagship Thamrin.'),
        makeOrder(2, 'B2B-2026-0016', 2, 'Meja Kopi (LACK)', 20, 799000, 10, 16, 'Termin B2B', 'A', 'Display meja promo musiman.'),
      ],
    },
    {
      id: 9,
      ptName: 'PT Bank Dana Cakra',
      brandName: 'Bank Cakra Priority Lounge',
      industry: 'Perbankan & Keuangan',
      city: 'Jakarta Selatan',
      assignedStaff: 'G',
      isCustomer: true,
      prospectStatus: 'Approved',
      estimatedValueIdr: 160000000,
      createdDaysAgo: 112,
      approvedDaysAgo: 98,
      picName: 'Budianto Halim',
      picEmail: 'budianto@bankcakra.co.id',
      orders: [
        makeOrder(1, 'B2B-2026-0017', 4, 'Kursi Santai (POÄNG)', 16, 3590000, 15, 84, 'Lunas', 'G', 'Priority Lounge Sudirman.'),
        makeOrder(2, 'B2B-2026-0018', 6, 'Lemari Laci (ALEX)', 22, 1999000, 12, 24, 'Lunas', 'G', 'Laci arsip nasabah cabang utama.'),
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
      estimatedValueIdr: 74000000,
      createdDaysAgo: 70,
      approvedDaysAgo: 55,
      picName: 'Teguh Santosa',
      picEmail: 'teguh@lintaslog.id',
      orders: [
        makeOrder(1, 'B2B-2026-0019', 5, 'Meja Kerja (MICKE)', 18, 1799000, 10, 42, 'Lunas', 'A', 'Meja operator shift control tower.'),
        makeOrder(2, 'B2B-2026-0020', 1, 'Rak Buku (BILLY)', 14, 1104150, 10, 10, 'Lunas', 'A', 'Rak dokumen manifest.'),
      ],
    },
    {
      id: 11,
      ptName: 'PT Karya Baja Presisi',
      brandName: 'Karya Auto Components',
      industry: 'Manufaktur & Otomotif',
      city: 'Karawang',
      assignedStaff: 'G',
      isCustomer: true,
      prospectStatus: 'Approved',
      estimatedValueIdr: 82000000,
      createdDaysAgo: 85,
      approvedDaysAgo: 72,
      picName: 'Wahyu Nugroho',
      picEmail: 'wahyu@karyabaja.co.id',
      orders: [
        makeOrder(1, 'B2B-2026-0021', 5, 'Meja Kerja (MICKE)', 22, 1799000, 12, 60, 'Lunas', 'G', 'Ruang tim QC & CAD Engineering.'),
        makeOrder(2, 'B2B-2026-0022', 7, 'Lampu Meja (RANARP)', 30, 499000, 10, 18, 'Lunas', 'G', 'Lampu inspeksi meja kerja.'),
      ],
    },
    {
      id: 12,
      ptName: 'PT Visual Kreasi Studio',
      brandName: 'VisiKrea Agency',
      industry: 'Agensi Kreatif & Media',
      city: 'Jakarta Selatan',
      assignedStaff: 'A',
      isCustomer: true,
      prospectStatus: 'Approved',
      estimatedValueIdr: 64000000,
      createdDaysAgo: 98,
      approvedDaysAgo: 90,
      picName: 'Fajar Ramadhan',
      picEmail: 'fajar@visikrea.studio',
      orders: [
        makeOrder(1, 'B2B-2026-0023', 6, 'Lemari Laci (ALEX)', 12, 1999000, 10, 80, 'Lunas', 'A', 'Meja penyimpanan peralatan kamera.'),
        makeOrder(2, 'B2B-2026-0024', 4, 'Kursi Santai (POÄNG)', 8, 3590000, 10, 29, 'Lunas', 'A', 'Pojok brainstorming tim kreatif.'),
      ],
    },
    {
      id: 13,
      ptName: 'PT Ruang Kolaborasi Jakarta',
      brandName: 'KolabSpace Hub',
      industry: 'Coworking & Komunitas',
      city: 'Jakarta Pusat',
      assignedStaff: 'A',
      isCustomer: true,
      prospectStatus: 'Approved',
      estimatedValueIdr: 155000000,
      createdDaysAgo: 140,
      approvedDaysAgo: 130,
      picName: 'Nadia Putri',
      picEmail: 'nadia@kolabspace.id',
      orders: [
        makeOrder(1, 'B2B-2026-0025', 5, 'Meja Kerja (MICKE)', 25, 1799000, 12, 120, 'Lunas', 'A', 'Lokasi Menteng Raya.'),
        makeOrder(2, 'B2B-2026-0026', 1, 'Rak Buku (BILLY)', 30, 1104150, 12, 66, 'Lunas', 'A', 'Perpustakaan member Blok M.'),
        makeOrder(3, 'B2B-2026-0027', 2, 'Meja Kopi (LACK)', 25, 799000, 12, 8, 'Lunas', 'A', 'Lounge area Tebet.'),
      ],
    },
    {
      id: 14,
      ptName: 'PT Energi Surya Khatulistiwa',
      brandName: 'SuryaGreen Power',
      industry: 'Energi & Pertambangan',
      city: 'Jakarta Selatan',
      assignedStaff: 'G',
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
      brandName: 'PrimaTel Indonesia',
      industry: 'Telekomunikasi',
      city: 'Jakarta Selatan',
      assignedStaff: 'A',
      isCustomer: true,
      prospectStatus: 'Approved',
      estimatedValueIdr: 88000000,
      createdDaysAgo: 65,
      approvedDaysAgo: 50,
      picName: 'Aditya Mahendra',
      picEmail: 'aditya@primatel.id',
      orders: [
        makeOrder(1, 'B2B-2026-0028', 5, 'Meja Kerja (MICKE)', 20, 1799000, 12, 40, 'Lunas', 'A', 'Workstation NOC shift malam.'),
        makeOrder(2, 'B2B-2026-0029', 7, 'Lampu Meja (RANARP)', 24, 499000, 10, 11, 'Lunas', 'A', 'Lampu fokus operator NOC.'),
      ],
    },
    {
      id: 16,
      ptName: 'PT Biofarma Medika Utama',
      brandName: 'BioMed Lab Nusantara',
      industry: 'Farmasi & Laboratorium',
      city: 'Bandung',
      assignedStaff: 'G',
      isCustomer: false,
      prospectStatus: 'Contacted',
      estimatedValueIdr: 58000000,
      createdDaysAgo: 15,
      picName: 'Lestari Dewi',
      picEmail: 'lestari@biomedlab.id',
    },
    {
      id: 17,
      ptName: 'CV Panggung Karya Indonesia',
      brandName: 'KaryaEvent & MICE',
      industry: 'Event Organizer & MICE',
      city: 'Tangerang',
      assignedStaff: 'A',
      isCustomer: true,
      prospectStatus: 'Approved',
      estimatedValueIdr: 72000000,
      createdDaysAgo: 80,
      approvedDaysAgo: 68,
      picName: 'Yoga Pratama',
      picEmail: 'yoga@karyaevent.id',
      orders: [
        makeOrder(1, 'B2B-2026-0030', 4, 'Kursi Santai (POÄNG)', 10, 3590000, 10, 56, 'Lunas', 'A', 'Lounge VIP pameran ICE BSD.'),
        makeOrder(2, 'B2B-2026-0031', 2, 'Meja Kopi (LACK)', 25, 799000, 10, 13, 'Lunas', 'A', 'Meja registrasi JCC.'),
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
      estimatedValueIdr: 185000000,
      createdDaysAgo: 125,
      approvedDaysAgo: 110,
      picName: 'Made Wirawan',
      picEmail: 'made@pesonabahari.com',
      orders: [
        makeOrder(1, 'B2B-2026-0032', 3, 'Tempat Tidur (MALM)', 16, 3999000, 12, 95, 'Lunas', 'G', 'Villa Canggu tahap 1.'),
        makeOrder(2, 'B2B-2026-0033', 4, 'Kursi Santai (POÄNG)', 14, 3590000, 15, 44, 'Lunas', 'G', 'Veranda & reading nook villa.'),
        makeOrder(3, 'B2B-2026-0034', 7, 'Lampu Meja (RANARP)', 32, 499000, 10, 6, 'Termin B2B', 'G', 'Lampu kamar tidur blok Uluwatu.'),
      ],
    },
    {
      id: 19,
      ptName: 'PT Agro Makmur Sejati',
      brandName: 'AgroMart Indonesia',
      industry: 'Agribisnis & Pangan',
      city: 'Bogor',
      assignedStaff: 'A',
      isCustomer: false,
      prospectStatus: 'New Lead',
      estimatedValueIdr: 48000000,
      createdDaysAgo: 5,
      picName: 'Haryanto Kusumo',
      picEmail: 'haryanto@agromakmur.co.id',
    },
    {
      id: 20,
      ptName: 'Lembaga Inkubasi Bisnis Daerah',
      brandName: 'UMKM Creative Center',
      industry: 'Pemerintahan & Layanan Publik',
      city: 'Yogyakarta',
      assignedStaff: 'G',
      isCustomer: false,
      prospectStatus: 'Follow-up',
      estimatedValueIdr: 105000000,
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
    address: `Kawasan Bisnis ${s.city}`,
    city: s.city,
    country: 'Indonesia',
    website: '',
    companyPhone: '021-5550-0100',
    companyEmail: s.picEmail,
    npwp: '',
    companySize: '51 - 200 Karyawan',
    leadSource: 'IKEA for Business Website',
    interestedProduct: 'Furnitur Kantor & Interior IKEA',
    businessNeeds: `Pengadaan paket furnitur sektor ${s.industry}.`,
    estimatedValueIdr: s.estimatedValueIdr,
    cooperationNotes: `Penanggung jawab internal: Karyawan ${s.assignedStaff}.`,
    assignedStaff: s.assignedStaff,
    prospectStatus: s.prospectStatus,
    initialCommunicationNote: `Kontak awal dengan ${s.picName}.`,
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
        id: s.id,
        fullName: s.picName,
        jobTitle: 'Head of Procurement',
        department: 'Procurement',
        whatsappPhone: '081299887700',
        email: s.picEmail,
        relationshipNotes: 'PIC utama pengadaan',
        isPrimary: true,
      },
    ],
    activities: [],
    orders: s.orders,
  }));
}

function buildClientExpandedWorkSchedules(nowMs: number): WorkScheduleItem[] {
  const companies = buildClientExpandedB2bCompanies(nowMs);
  const templates: Array<{
    picUsername: string;
    picFullName: string;
    companyIdx: number;
    offsetDays: number;
    dueTime: string;
    activityTitle: string;
    notes: string;
    done: boolean;
  }> = [
    { picUsername: 'A', picFullName: 'Karyawan A', companyIdx: 0, offsetDays: -4, dueTime: '14:00', activityTitle: 'Pengajuan Pertemuan', notes: 'Konfirmasi pertemuan presentasi layout ruang direksi lantai 4.', done: false },
    { picUsername: 'A', picFullName: 'Karyawan A', companyIdx: 4, offsetDays: -1, dueTime: '16:30', activityTitle: 'Kirim Revisi Penawaran', notes: 'Kirim ulang quotation paket 40 unit meja MICKE + laci ALEX.', done: false },
    { picUsername: 'A', picFullName: 'Karyawan A', companyIdx: 1, offsetDays: 0, dueTime: '17:00', activityTitle: 'Pengajuan Pertemuan', notes: 'Meeting persetujuan akhir katalog apartemen Tower B hari ini.', done: false },
    { picUsername: 'S', picFullName: 'Karyawan S', companyIdx: 5, offsetDays: -3, dueTime: '11:30', activityTitle: 'Konfirmasi Sampel Material', notes: 'Pastikan sampel kain & veneer kursi POÄNG diterima tim klinik.', done: false },
    { picUsername: 'S', picFullName: 'Karyawan S', companyIdx: 6, offsetDays: 0, dueTime: '16:00', activityTitle: 'Pengajuan Pertemuan', notes: 'Pertemuan koordinasi penataan area duduk cafe cabang baru.', done: false },
    { picUsername: 'C', picFullName: 'Karyawan C', companyIdx: 9, offsetDays: -2, dueTime: '13:00', activityTitle: 'Follow-up Persetujuan PO', notes: 'Follow-up tanda tangan PO rak penyimpanan & loker gudang.', done: false },
    { picUsername: 'C', picFullName: 'Karyawan C', companyIdx: 10, offsetDays: 0, dueTime: '15:30', activityTitle: 'Presentasi Katalog Showroom', notes: 'Ajukan paket furnitur ruang meeting proyek baru.', done: false },
    { picUsername: 'G', picFullName: 'Karyawan G', companyIdx: 13, offsetDays: -5, dueTime: '16:00', activityTitle: 'Koordinasi Slot Pengiriman', notes: 'Sinkronisasi izin loading dock gerai retail bersama tim mall.', done: false },
    { picUsername: 'G', picFullName: 'Karyawan G', companyIdx: 15, offsetDays: 0, dueTime: '18:00', activityTitle: 'Audit Kebutuhan Furnitur', notes: 'Hitung ulang kebutuhan 30 meja kerja MICKE & lampu RANARP.', done: false },
    { picUsername: 'F', picFullName: 'Karyawan F', companyIdx: 17, offsetDays: -3, dueTime: '10:30', activityTitle: 'Cek Kualitas Perakitan', notes: 'Inspeksi kualitas hasil pasang tempat tidur MALM & kursi POÄNG.', done: false },
    { picUsername: 'F', picFullName: 'Karyawan F', companyIdx: 2, offsetDays: 0, dueTime: '17:00', activityTitle: 'Pengajuan Pertemuan', notes: 'Pertemuan pra-instalasi 25 workstation tim IT & finance.', done: false },
  ];

  return templates
    .map((item, idx) => {
      const comp = companies[item.companyIdx % Math.max(1, companies.length)];
      if (!comp) return null;
      const schedIso = new Date(nowMs + item.offsetDays * 86400000).toISOString().slice(0, 10);
      const deadlineMs = computeDeadlineMsFromIso(schedIso, item.dueTime);
      const createdAtMs = nowMs + (item.offsetDays - 1) * 86400000;
      return {
        id: idx + 1,
        scheduleCode: `JDW-2026-${String(idx + 1).padStart(4, '0')}`,
        companyId: comp.id,
        ptName: comp.ptName,
        brandName: comp.brandName,
        industry: comp.industry,
        city: comp.city,
        companyPicName: comp.pics[0]?.fullName || '-',
        companyPicPhone: comp.pics[0]?.whatsappPhone || '-',
        picUsername: item.picUsername,
        picFullName: item.picFullName,
        activityTitle: item.activityTitle,
        notes: item.notes,
        scheduledDate: schedIso,
        dueDate: schedIso,
        dueTime: item.dueTime,
        deadlineMs,
        status: item.done ? ('Selesai' as const) : ('Terjadwal' as const),
        createdBy: item.picUsername,
        createdAt: fmtClientDate(createdAtMs, true),
        createdAtMs,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
}

