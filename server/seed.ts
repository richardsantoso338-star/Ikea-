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
  paymentStatus: 'Menunggu Pembayaran' | 'Lunas' | 'Dibatalkan';
  orderStatus: 'Diproses' | 'Dikemas Gudang IKEA' | 'Dalam Pengiriman' | 'Terkirim' | 'Dibatalkan';
  totalAmount: number;
  items: ServerOrderItemLine[];
  createdAt: string;
  createdAtMs?: number;
}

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
  paymentStatus: 'Lunas' | 'Termin B2B' | 'Menunggu Pembayaran';
  orderDate: string;
  orderDateMs: number;
  notes: string;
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
  country: string;
  website: string;
  companyPhone: string;
  companyEmail: string;
  npwp: string;
  companySize: string;
  leadSource: string;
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

export interface ServerB2cActivity {
  id: number;
  type: 'Follow-up' | 'Communication' | 'Note';
  channel: string;
  title: string;
  description: string;
  followUpDate?: string;
  isFollowUpDone: boolean;
  createdBy: string;
  createdAt: string;
  createdAtMs?: number;
}

export interface ServerB2cCustomer {
  id: number;
  customerCode: string;
  fullName: string;
  email: string;
  phone: string;
  whatsapp: string;
  address: string;
  city: string;
  category: string;
  crmStatus: 'Active' | 'Inactive' | 'Blocked';
  manualLoyaltyTier?: 'Member Baru' | 'Bronze' | 'Silver' | 'Gold' | null;
  loyaltyHistory: {
    from: string;
    to: 'Member Baru' | 'Bronze' | 'Silver' | 'Gold';
    reason: string;
    changedBy: string;
    changedAt: string;
  }[];
  internalNotes: string;
  activities: ServerB2cActivity[];
  createdAt: string;
  createdAtMs?: number;
}

export interface ServerComplaint {
  id: number;
  complaintNumber: string;
  customerId?: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  category: string;
  title: string;
  description: string;
  orderNumber?: string;
  attachmentDataUrl?: string;
  attachmentName?: string;
  status: 'Baru' | 'Sedang Diproses' | 'Menunggu Balasan Customer' | 'Selesai' | 'Ditolak';
  priority: 'Rendah' | 'Sedang' | 'Tinggi' | 'Urgen';
  assignedTo: string;
  solution: string;
  messages: {
    id: number;
    senderRole: 'customer' | 'staff' | 'admin';
    senderName: string;
    message: string;
    attachmentDataUrl?: string;
    createdAt: string;
  }[];
  internalNotes: {
    id: number;
    authorName: string;
    authorRole: 'staff' | 'admin';
    note: string;
    createdAt: string;
  }[];
  createdAt: string;
  createdAtMs: number;
  updatedAtMs: number;
  resolvedAtMs?: number | null;
  satisfactionRating?: number;
}

export interface ServerComplaintNotification {
  id: number;
  complaintId: number;
  complaintNumber: string;
  targetAudience: 'internal' | 'customer';
  targetCustomerEmail?: string;
  title: string;
  message: string;
  isRead: boolean;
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

export interface ServerCrmDatabase {
  products: ServerStoreProduct[];
  orders: ServerStoreOrder[];
  b2bCompanies: ServerB2bCompany[];
  b2bDiscounts: ServerB2bDiscountOffer[];
  b2cCustomers: ServerB2cCustomer[];
  tickets: unknown[];
  complaints: ServerComplaint[];
  complaintCategories: string[];
  complaintNotifications: ServerComplaintNotification[];
  workSchedules: ServerWorkScheduleItem[];
  workNotifications: ServerWorkOverdueNotification[];
  stockRandomized1020Applied?: boolean;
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

export function randomStock10To20(): number {
  return 10 + Math.floor(Math.random() * 11);
}

export function buildInitialServerDb(nowMs: number = Date.now()): ServerCrmDatabase {
  const isoToday = new Date(nowMs).toISOString().slice(0, 10);
  const dayMs = 86400000;
  const seededCompanies = buildExpandedB2bCompanies(nowMs);
  const seededSchedules = buildExpandedWorkSchedules(seededCompanies, nowMs);
  const seededWorkNotifs = syncOverdueWorkNotifications(seededSchedules, [], nowMs);

  return {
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
    orders: buildExpandedDemoOrders(nowMs),
    b2bCompanies: seededCompanies,
    b2cCustomers: buildExpandedB2cCustomers(nowMs),
    tickets: [],
    workSchedules: seededSchedules,
    workNotifications: seededWorkNotifs,
    stockRandomized1020Applied: true,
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
        createdAtMs: nowMs - 1000 * 60 * 60 * 76,
        updatedAtMs: nowMs - 1000 * 60 * 60 * 73,
        resolvedAtMs: nowMs - 1000 * 60 * 60 * 73,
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
        createdAtMs: nowMs - 1000 * 60 * 60 * 9,
        updatedAtMs: nowMs - 1000 * 60 * 60 * 8,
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
        createdAtMs: nowMs - 1000 * 60 * 60 * 3,
        updatedAtMs: nowMs - 1000 * 60 * 60 * 3,
        resolvedAtMs: null,
      },
    ],
    complaintCategories: [
      'Pengiriman & Perakitan Furnitur',
      'Kualitas Produk / Komponen',
      'Pembayaran & Tagihan',
      'Promo & Badge IKEA Family',
      'Lainnya',
    ],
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
        message:
          'Dewi Lestari membuat pengaduan PNG-2026-0003: Dus sudut Rak Buku BILLY sedikit tergores saat pengiriman.',
        isRead: false,
        createdAt: '28 Nov 2026, 15:00',
      },
    ],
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
        email: 'a.team@ikea-crm.id',
        phone: '081288990001',
        role: 'staff',
        department: 'Sales B2B',
        position: 'B2B Account Executive',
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
        email: 's.team@ikea-crm.id',
        phone: '081288990002',
        role: 'staff',
        department: 'IKEA Care',
        position: 'Customer Care Specialist',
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
        email: 'c.team@ikea-crm.id',
        phone: '081288990003',
        role: 'staff',
        department: 'CRM Retail',
        position: 'B2C Relationship Officer',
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
        email: 'g.team@ikea-crm.id',
        phone: '081288990004',
        role: 'staff',
        department: 'Operasional',
        position: 'Interior Order Coordinator',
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
        email: 'f.team@ikea-crm.id',
        phone: '081288990005',
        role: 'staff',
        department: 'IKEA Care',
        position: 'Quality & Assembly Support',
        monthlyTaskTarget: 8,
        status: 'Active',
        passwordHash: '',
        passwordSalt: '',
        tokenVersion: 1,
        createdAt: isoToday,
        updatedAt: isoToday,
      },
      {
        id: 7,
        employeeCode: 'CUST-001',
        identifier: 'budisantoso',
        fullName: 'Budi Santoso',
        email: 'pelanggan@gmail.com',
        phone: '081234567890',
        role: 'customer',
        department: 'Customer',
        position: 'IKEA Family Member',
        monthlyTaskTarget: 0,
        status: 'Active',
        passwordHash: '',
        passwordSalt: '',
        tokenVersion: 1,
        createdAt: isoToday,
        updatedAt: isoToday,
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
}

function fmtIdDate(ms: number, withTime = false): string {
  const d = new Date(ms);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const base = `${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`;
  if (!withTime) return base;
  return `${base}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function buildExpandedDemoOrders(nowMs: number = Date.now()): ServerStoreOrder[] {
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
      createdAt: fmtIdDate(nowMs - 4 * dayMs, true),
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
      createdAt: fmtIdDate(nowMs - 2 * dayMs, true),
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
      createdAt: fmtIdDate(nowMs - 34 * dayMs, true),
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
      createdAt: fmtIdDate(nowMs - 68 * dayMs, true),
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
      createdAt: fmtIdDate(nowMs - 45 * dayMs, true),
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
      createdAt: fmtIdDate(nowMs - 82 * dayMs, true),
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
      createdAt: fmtIdDate(nowMs - 14 * dayMs, true),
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
      createdAt: fmtIdDate(nowMs - 96 * dayMs, true),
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
      createdAt: fmtIdDate(nowMs - 9 * dayMs, true),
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
      createdAt: fmtIdDate(nowMs - 54 * dayMs, true),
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
      createdAt: fmtIdDate(nowMs - 6 * dayMs, true),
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
      createdAt: fmtIdDate(nowMs - 21 * dayMs, true),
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
      createdAt: fmtIdDate(nowMs - 1 * dayMs, true),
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
      createdAt: fmtIdDate(nowMs - 115 * dayMs, true),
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
      createdAt: fmtIdDate(nowMs - 31 * dayMs, true),
      createdAtMs: nowMs - 31 * dayMs,
    },
  ];
}

export function buildExpandedB2cCustomers(nowMs: number = Date.now()): ServerB2cCustomer[] {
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
          changedAt: fmtIdDate(nowMs - 68 * dayMs),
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
          createdAt: fmtIdDate(nowMs - 3 * dayMs),
          createdAtMs: nowMs - 3 * dayMs,
        },
        {
          id: 3,
          type: 'Communication',
          channel: 'WhatsApp',
          title: 'Ucapan selamat datang IKEA Family Bronze',
          description: 'Konfirmasi benefit pengiriman apartemen Jakarta Selatan.',
          followUpDate: '2026-11-25',
          isFollowUpDone: true,
          createdBy: 'C',
          createdAt: fmtIdDate(nowMs - 4 * dayMs),
          createdAtMs: nowMs - 4 * dayMs,
        },
      ],
      createdAt: fmtIdDate(nowMs - 75 * dayMs),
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
          changedAt: fmtIdDate(nowMs - 45 * dayMs),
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
          createdAt: fmtIdDate(nowMs - 2 * dayMs),
          createdAtMs: nowMs - 2 * dayMs,
        },
      ],
      createdAt: fmtIdDate(nowMs - 52 * dayMs),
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
          changedAt: fmtIdDate(nowMs - 14 * dayMs),
        },
      ],
      internalNotes: 'Sering menata kamar tidur & sudut baca dengan seri MALM, POÄNG, dan RANARP.',
      activities: [
        {
          id: 4,
          type: 'Note',
          channel: 'Telepon',
          title: 'Verifikasi preferensi kamar tidur MALM Putih',
          description: 'Sudah dikirim penawaran kasur dan laci pendamping.',
          followUpDate: '2026-11-28',
          isFollowUpDone: true,
          createdBy: 'C',
          createdAt: fmtIdDate(nowMs - 1 * dayMs),
          createdAtMs: nowMs - 1 * dayMs,
        },
      ],
      createdAt: fmtIdDate(nowMs - 88 * dayMs),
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
      loyaltyHistory: [
        {
          from: 'Member Baru',
          to: 'Bronze',
          reason: 'Transaksi ORD-2026-0920 berstatus Lunas',
          changedBy: 'Sistem Checkout',
          changedAt: fmtIdDate(nowMs - 96 * dayMs),
        },
      ],
      internalNotes: 'Desainer produk yang membeli perlengkapan studio rumah seri MICKE & ALEX.',
      activities: [],
      createdAt: fmtIdDate(nowMs - 102 * dayMs),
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
      loyaltyHistory: [
        {
          from: 'Member Baru',
          to: 'Bronze',
          reason: 'Transaksi ORD-2026-0954 berstatus Lunas',
          changedBy: 'Sistem Checkout',
          changedAt: fmtIdDate(nowMs - 54 * dayMs),
        },
      ],
      internalNotes: 'Pelanggan loyal area Surabaya Timur, repeat order untuk ruang baca keluarga.',
      activities: [],
      createdAt: fmtIdDate(nowMs - 60 * dayMs),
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
      loyaltyHistory: [
        {
          from: 'Member Baru',
          to: 'Bronze',
          reason: 'Transaksi ORD-2026-0972 berstatus Lunas',
          changedBy: 'Sistem Checkout',
          changedAt: fmtIdDate(nowMs - 21 * dayMs),
        },
      ],
      internalNotes: 'Menghuni rumah baru di BSD, berpotensi upgrade ke Silver setelah pelunasan POÄNG.',
      activities: [],
      createdAt: fmtIdDate(nowMs - 26 * dayMs),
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
      loyaltyHistory: [
        {
          from: 'Bronze',
          to: 'Silver',
          reason: 'Repeat buyer Semarang dengan nilai belanja di atas Rp 8 juta',
          changedBy: 'C',
          changedAt: fmtIdDate(nowMs - 31 * dayMs),
        },
      ],
      internalNotes: 'Pelanggan Semarang yang rutin berbelanja furnitur kamar & ruang kerja.',
      activities: [],
      createdAt: fmtIdDate(nowMs - 122 * dayMs),
      createdAtMs: nowMs - 122 * dayMs,
    },
  ];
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
      createdAt: fmtIdDate(nowMs - daysAgo * dayMs),
    };
  };

  return [
    {
      id: 1,
      ptName: 'PT Arsitektur Ruang Nusantara',
      brandName: 'Nusantara Co-Working & Studio',
      industry: 'Korporasi & Perkantoran',
      address: 'Kawasan CBD Alam Sutera Kav. 14, Tangerang Selatan',
      city: 'Tangerang',
      country: 'Indonesia',
      website: 'https://ruangnusantara.co.id',
      companyPhone: '021-8998-7766',
      companyEmail: 'procurement@ruangnusantara.co.id',
      npwp: '01.234.567.8-012.000',
      companySize: '51 - 200 Karyawan',
      leadSource: 'IKEA for Business Website',
      interestedProduct: 'Meja Kerja (MICKE), Lemari Laci (ALEX) & Lampu Meja (RANARP)',
      businessNeeds: 'Pengadaan 40 workstation ergonomis lengkap untuk hub co-working baru di Alam Sutera.',
      estimatedValueIdr: 85000000,
      cooperationNotes: 'Membutuhkan jadwal pengiriman bertahap dan tim perakitan IKEA for Business.',
      assignedStaff: 'A',
      prospectStatus: 'Negotiation',
      initialCommunicationNote: 'PIC merespons positif penawaran paket workstation MICKE + ALEX.',
      isCustomer: false,
      isArchived: false,
      createdAt: fmtIdDate(nowMs - 19 * dayMs),
      createdAtMs: nowMs - 19 * dayMs,
      pics: [
        {
          id: 1,
          fullName: 'Irwan Wijaya',
          jobTitle: 'Head of Purchasing',
          department: 'Procurement',
          whatsappPhone: '081299887766',
          email: 'irwan@ruangnusantara.co.id',
          relationshipNotes: 'Decision Maker utama persetujuan vendor interior',
          isPrimary: true,
        },
      ],
      activities: [
        {
          id: 1,
          activityType: 'Follow-up',
          channel: 'WhatsApp',
          summary: 'Follow-up quotation 40 unit MICKE & ALEX untuk Alam Sutera',
          detail: 'Kirim katalog spesifikasi ukuran dan jadwal perakitan teknisi IKEA.',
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
      industry: 'Properti & Desain Interior',
      address: 'Jl. Boulevard Kelapa Gading Blok LA No. 12',
      city: 'Jakarta Utara',
      country: 'Indonesia',
      website: 'https://grahahunian.id',
      companyPhone: '021-4584-9900',
      companyEmail: 'rina@grahahunian.id',
      npwp: '02.345.678.9-034.000',
      companySize: '201 - 500 Karyawan',
      leadSource: 'Referensi / Referral',
      interestedProduct: 'Tempat Tidur (MALM), Rak Buku (BILLY) & Meja Kopi (LACK)',
      businessNeeds: 'Furnishing 25 unit apartemen studio & 1BR siap huni di Jakarta Utara.',
      estimatedValueIdr: 145000000,
      cooperationNotes: 'Kontrak pengadaan furnitur unit aktif dengan termin pembayaran 30 hari.',
      assignedStaff: 'A',
      prospectStatus: 'Approved',
      initialCommunicationNote: 'Sudah disetujui dan resmi berstatus Customer B2B IKEA for Business.',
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
          jobTitle: 'Direktur Utama',
          department: 'Executive',
          whatsappPhone: '081388776655',
          email: 'rina@grahahunian.id',
          relationshipNotes: 'Penandatangan kontrak pengadaan utama',
          isPrimary: true,
        },
      ],
      activities: [
        {
          id: 2,
          activityType: 'Follow-up',
          channel: 'Telepon',
          summary: 'Evaluasi instalasi batch 1 Tempat Tidur MALM & BILLY',
          detail: 'Pastikan kelengkapan slat Luröy dan cek kebutuhan batch ke-3.',
          nextFollowUpDate: '2026-12-10',
          isFollowUpDone: false,
          createdBy: 'A',
          createdAt: fmtIdDate(nowMs - 4 * dayMs),
          createdAtMs: nowMs - 4 * dayMs,
        },
      ],
      orders: [
        makeOrder(1, 'B2B-2026-0001', 3, 'Tempat Tidur (MALM)', 15, 3999000, 10, 62, 'Lunas', 'A', 'Batch 1 apartemen studio Kelapa Gading.'),
        makeOrder(2, 'B2B-2026-0002', 1, 'Rak Buku (BILLY)', 20, 1104150, 10, 28, 'Lunas', 'A', 'Batch 2 rak penyimpanan dan meja pendamping.'),
        makeOrder(3, 'B2B-2026-0006', 2, 'Meja Kopi (LACK)', 24, 799000, 10, 4, 'Termin B2B', 'A', 'Batch 3 meja tamu tower B.'),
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
      leadSource: 'Pameran Interior & Properti',
      interestedProduct: 'Kursi Santai (POÄNG) & Lampu Meja (RANARP)',
      businessNeeds: 'Pengisian lounge kamar tamu dan reading corner di 5 properti hotel Jakarta & Bali.',
      estimatedValueIdr: 120000000,
      cooperationNotes: 'Pengiriman bertahap ke warehouse Jakarta dan Bali.',
      assignedStaff: 'G',
      prospectStatus: 'Approved',
      initialCommunicationNote: 'Uji sampel rangka bentwood POÄNG dinyatakan sangat nyaman.',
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
          jobTitle: 'Project & Interior Head',
          department: 'Design & Procurement',
          whatsappPhone: '081122334455',
          email: 'hendra@indotama.com',
          relationshipNotes: 'Penentu spesifikasi material & garansi rangka POÄNG',
          isPrimary: true,
        },
      ],
      activities: [
        {
          id: 4,
          activityType: 'Follow-up',
          channel: 'Meeting',
          summary: 'Konfirmasi jadwal pengiriman batch hotel POÄNG & RANARP',
          detail: 'Jadwal armada Jakarta & Bali terkonfirmasi sesuai SLA.',
          nextFollowUpDate: '2026-11-26',
          isFollowUpDone: true,
          createdBy: 'G',
          createdAt: fmtIdDate(nowMs - 3 * dayMs),
          createdAtMs: nowMs - 3 * dayMs,
        },
      ],
      orders: [
        makeOrder(1, 'B2B-2026-0003', 4, 'Kursi Santai (POÄNG)', 12, 3590000, 15, 70, 'Lunas', 'G', 'Batch lounge hotel Senayan Jakarta.'),
        makeOrder(2, 'B2B-2026-0004', 4, 'Kursi Santai (POÄNG)', 10, 3590000, 15, 36, 'Lunas', 'G', 'Pengiriman properti Seminyak Bali.'),
        makeOrder(3, 'B2B-2026-0005', 7, 'Lampu Meja (RANARP)', 25, 499000, 10, 5, 'Lunas', 'G', 'Lampu baca kamar hotel Jakarta & Bali.'),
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
      leadSource: 'Cold Outreach Sales',
      interestedProduct: 'Rak Buku (BILLY) & Meja Kerja (MICKE)',
      businessNeeds: 'Penataan ruang perpustakaan dan ruang baca mahasiswa di Surabaya.',
      estimatedValueIdr: 68000000,
      cooperationNotes: 'Menunggu persetujuan penawaran pengiriman Surabaya.',
      assignedStaff: 'G',
      prospectStatus: 'Quotation Sent',
      initialCommunicationNote: 'Penawaran resmi IKEA for Business sudah dikirim ke Direktur Operasional.',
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
          relationshipNotes: 'PIC negosiasi pengadaan furnitur perpustakaan',
          isPrimary: true,
        },
      ],
      activities: [
        {
          id: 3,
          activityType: 'Follow-up',
          channel: 'Meeting',
          summary: 'Review penawaran QUO-IKEA-2026-041 dengan Pak Bagas',
          detail: 'Konfirmasi ketersediaan stok 35 unit BILLY putih.',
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
      leadSource: 'IKEA for Business Website',
      interestedProduct: 'Meja Kerja (MICKE) & Lemari Laci (ALEX)',
      businessNeeds: 'Pengadaan meja kerja tim engineering dan ruang fokus.',
      estimatedValueIdr: 135000000,
      cooperationNotes: 'Kontrak tahunan ekspansi workstation HQ Jakarta.',
      assignedStaff: 'A',
      prospectStatus: 'Approved',
      initialCommunicationNote: 'Order rutin tiap ekspansi divisi engineering.',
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
          jobTitle: 'VP Workplace Ops',
          department: 'Operations',
          whatsappPhone: '081233445566',
          email: 'dimas@awandigital.id',
          relationshipNotes: 'PIC pengadaan kantor Kuningan',
          isPrimary: true,
        },
      ],
      activities: [],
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
      address: 'Jl. Jenderal Ahmad Yani No. 45',
      city: 'Bekasi',
      country: 'Indonesia',
      website: 'https://mitrasehat.co.id',
      companyPhone: '021-8890-4455',
      companyEmail: 'logistik@mitrasehat.co.id',
      npwp: '06.332.445.2-407.000',
      companySize: '> 500 Karyawan',
      leadSource: 'Referensi / Referral',
      interestedProduct: 'Kursi Santai (POÄNG) & Rak Buku (BILLY)',
      businessNeeds: 'Ruang tunggu VIP keluarga pasien & ruang administrasi klinik.',
      estimatedValueIdr: 92000000,
      cooperationNotes: 'Prioritas pengiriman pagi hari dan perakitan penuh.',
      assignedStaff: 'G',
      prospectStatus: 'Approved',
      initialCommunicationNote: 'Disetujui manajemen rumah sakit untuk sayap rawat inap baru.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(95),
      approvedAtMs: nowMs - 95 * dayMs,
      convertedAt: fmtIdDate(nowMs - 95 * dayMs),
      convertedBy: 'G',
      createdAt: fmtIdDate(nowMs - 110 * dayMs),
      createdAtMs: nowMs - 110 * dayMs,
      pics: [
        {
          id: 7,
          fullName: 'dr. Ratna Sari',
          jobTitle: 'Kepala Pengadaan Sarpras',
          department: 'General Affairs',
          whatsappPhone: '081377665544',
          email: 'ratna@mitrasehat.co.id',
          relationshipNotes: 'Penanggung jawab fasilitas ruang tunggu',
          isPrimary: true,
        },
      ],
      activities: [],
      orders: [
        makeOrder(1, 'B2B-2026-0010', 4, 'Kursi Santai (POÄNG)', 14, 3590000, 15, 78, 'Lunas', 'G', 'Lounge tunggu VIP lantai 3.'),
        makeOrder(2, 'B2B-2026-0011', 1, 'Rak Buku (BILLY)', 16, 1104150, 10, 21, 'Lunas', 'G', 'Arsip rekam medis & ruang administrasi.'),
      ],
    },
    {
      id: 7,
      ptName: 'PT Kopi Senja Sejahtera',
      brandName: 'Kopi Senja Roastery & Cafe',
      industry: 'Kuliner & F&B',
      address: 'Jl. Senopati No. 64, Kebayoran Baru',
      city: 'Jakarta Selatan',
      country: 'Indonesia',
      website: 'https://kopisenja.id',
      companyPhone: '021-7220-8811',
      companyEmail: 'expansion@kopisenja.id',
      npwp: '07.441.556.3-013.000',
      companySize: '51 - 200 Karyawan',
      leadSource: 'Pameran Interior & Properti',
      interestedProduct: 'Meja Kopi (LACK), Kursi Santai (POÄNG) & Lampu Meja (RANARP)',
      businessNeeds: 'Furnishing 8 outlet kafe konsep Scandinavian cozy di Jabodetabek.',
      estimatedValueIdr: 110000000,
      cooperationNotes: 'Repeat order tiap pembukaan cabang baru.',
      assignedStaff: 'A',
      prospectStatus: 'Approved',
      initialCommunicationNote: 'Desain kafe cocok dengan seri LACK & RANARP.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(105),
      approvedAtMs: nowMs - 105 * dayMs,
      convertedAt: fmtIdDate(nowMs - 105 * dayMs),
      convertedBy: 'A',
      createdAt: fmtIdDate(nowMs - 115 * dayMs),
      createdAtMs: nowMs - 115 * dayMs,
      pics: [
        {
          id: 8,
          fullName: 'Kevin Tanoto',
          jobTitle: 'Founder & Ops Director',
          department: 'Operations',
          whatsappPhone: '081199882233',
          email: 'kevin@kopisenja.id',
          relationshipNotes: 'Pengambil keputusan desain interior cabang',
          isPrimary: true,
        },
      ],
      activities: [],
      orders: [
        makeOrder(1, 'B2B-2026-0012', 2, 'Meja Kopi (LACK)', 30, 799000, 10, 92, 'Lunas', 'A', 'Outlet Senopati & Kemang.'),
        makeOrder(2, 'B2B-2026-0013', 7, 'Lampu Meja (RANARP)', 35, 499000, 10, 48, 'Lunas', 'A', 'Pencahayaan meja bar & sudut baca.'),
        makeOrder(3, 'B2B-2026-0014', 4, 'Kursi Santai (POÄNG)', 8, 3590000, 10, 7, 'Lunas', 'A', 'Cabang baru PIK Avenue.'),
      ],
    },
    {
      id: 8,
      ptName: 'PT Mega Ritel Mandiri',
      brandName: 'Mega Lifestyle Store',
      industry: 'Ritel & Pusat Perbelanjaan',
      address: 'Jl. Thamrin Boulevard No. 10',
      city: 'Jakarta Pusat',
      country: 'Indonesia',
      website: 'https://megaritel.co.id',
      companyPhone: '021-3190-5500',
      companyEmail: 'storeops@megaritel.co.id',
      npwp: '08.552.667.4-022.000',
      companySize: '> 500 Karyawan',
      leadSource: 'IKEA for Business Website',
      interestedProduct: 'Rak Buku (BILLY) & Meja Kopi (LACK)',
      businessNeeds: 'Display rak produk dan area istirahat pengunjung butik ritel.',
      estimatedValueIdr: 78000000,
      cooperationNotes: 'Pembayaran termin B2B 14 hari.',
      assignedStaff: 'A',
      prospectStatus: 'Approved',
      initialCommunicationNote: 'Pengiriman malam hari di luar jam operasional mall.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(65),
      approvedAtMs: nowMs - 65 * dayMs,
      convertedAt: fmtIdDate(nowMs - 65 * dayMs),
      convertedBy: 'A',
      createdAt: fmtIdDate(nowMs - 80 * dayMs),
      createdAtMs: nowMs - 80 * dayMs,
      pics: [
        {
          id: 9,
          fullName: 'Tania Wijaya',
          jobTitle: 'Visual Merchandising Lead',
          department: 'Store Design',
          whatsappPhone: '081244556677',
          email: 'tania@megaritel.co.id',
          relationshipNotes: 'Koordinator display seluruh gerai',
          isPrimary: true,
        },
      ],
      activities: [],
      orders: [
        makeOrder(1, 'B2B-2026-0015', 1, 'Rak Buku (BILLY)', 25, 1104150, 10, 52, 'Lunas', 'A', 'Display aksesoris flagship Thamrin.'),
        makeOrder(2, 'B2B-2026-0016', 2, 'Meja Kopi (LACK)', 20, 799000, 10, 16, 'Termin B2B', 'A', 'Display meja promo musiman.'),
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
      interestedProduct: 'Kursi Santai (POÄNG) & Lemari Laci (ALEX)',
      businessNeeds: 'Penataan ruang konsultasi nasabah prioritas & ruang back-office.',
      estimatedValueIdr: 160000000,
      cooperationNotes: 'Vendor resmi pengadaan interior cabang utama.',
      assignedStaff: 'G',
      prospectStatus: 'Approved',
      initialCommunicationNote: 'Lolos audit vendor perbankan.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(98),
      approvedAtMs: nowMs - 98 * dayMs,
      convertedAt: fmtIdDate(nowMs - 98 * dayMs),
      convertedBy: 'G',
      createdAt: fmtIdDate(nowMs - 112 * dayMs),
      createdAtMs: nowMs - 112 * dayMs,
      pics: [
        {
          id: 10,
          fullName: 'Budianto Halim',
          jobTitle: 'Head of General Services',
          department: 'Procurement',
          whatsappPhone: '081188776611',
          email: 'budianto@bankcakra.co.id',
          relationshipNotes: 'PIC pengadaan cabang prioritas',
          isPrimary: true,
        },
      ],
      activities: [],
      orders: [
        makeOrder(1, 'B2B-2026-0017', 4, 'Kursi Santai (POÄNG)', 16, 3590000, 15, 84, 'Lunas', 'G', 'Priority Lounge Sudirman & Pondok Indah.'),
        makeOrder(2, 'B2B-2026-0018', 6, 'Lemari Laci (ALEX)', 22, 1999000, 12, 24, 'Lunas', 'G', 'Laci arsip nasabah cabang utama.'),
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
      leadSource: 'Cold Outreach Sales',
      interestedProduct: 'Meja Kerja (MICKE) & Rak Buku (BILLY)',
      businessNeeds: 'Ruang kontrol logistik dan kantor operasional hub Cikarang.',
      estimatedValueIdr: 74000000,
      cooperationNotes: 'Pengiriman langsung ke area perkantoran hub Cikarang.',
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
          jobTitle: 'Facility Supervisor',
          department: 'Facility',
          whatsappPhone: '081322114455',
          email: 'teguh@lintaslog.id',
          relationshipNotes: 'PIC pengiriman barang di hub Cikarang',
          isPrimary: true,
        },
      ],
      activities: [],
      orders: [
        makeOrder(1, 'B2B-2026-0019', 5, 'Meja Kerja (MICKE)', 18, 1799000, 10, 42, 'Lunas', 'A', 'Meja operator shift control tower.'),
        makeOrder(2, 'B2B-2026-0020', 1, 'Rak Buku (BILLY)', 14, 1104150, 10, 10, 'Lunas', 'A', 'Rak dokumen manifest pengiriman.'),
      ],
    },
    {
      id: 11,
      ptName: 'PT Karya Baja Presisi',
      brandName: 'Karya Auto Components',
      industry: 'Manufaktur & Otomotif',
      address: 'Kawasan Industri KIIC Lot K-8, Karawang',
      city: 'Karawang',
      country: 'Indonesia',
      website: 'https://karyabaja.co.id',
      companyPhone: '0267-845-2200',
      companyEmail: 'purchasing@karyabaja.co.id',
      npwp: '11.885.990.7-408.000',
      companySize: '> 500 Karyawan',
      leadSource: 'IKEA for Business Website',
      interestedProduct: 'Meja Kerja (MICKE) & Lampu Meja (RANARP)',
      businessNeeds: 'Renovasi ruang engineering CAD & ruang meeting pabrik Karawang.',
      estimatedValueIdr: 82000000,
      cooperationNotes: 'PO resmi per kuartal.',
      assignedStaff: 'G',
      prospectStatus: 'Approved',
      initialCommunicationNote: 'Fokus meja tahan lama dan pencahayaan kerja.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(72),
      approvedAtMs: nowMs - 72 * dayMs,
      convertedAt: fmtIdDate(nowMs - 72 * dayMs),
      convertedBy: 'G',
      createdAt: fmtIdDate(nowMs - 85 * dayMs),
      createdAtMs: nowMs - 85 * dayMs,
      pics: [
        {
          id: 12,
          fullName: 'Wahyu Nugroho',
          jobTitle: 'Purchasing Manager',
          department: 'Procurement',
          whatsappPhone: '081566778899',
          email: 'wahyu@karyabaja.co.id',
          relationshipNotes: 'PIC pengadaan barang non-produksi',
          isPrimary: true,
        },
      ],
      activities: [],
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
      address: 'Jl. Kemang Timur No. 32',
      city: 'Jakarta Selatan',
      country: 'Indonesia',
      website: 'https://visikrea.studio',
      companyPhone: '021-7190-6677',
      companyEmail: 'studio@visikrea.studio',
      npwp: '12.996.101.8-014.000',
      companySize: '11 - 50 Karyawan',
      leadSource: 'Instagram IKEA Indonesia',
      interestedProduct: 'Kursi Santai (POÄNG), Meja Kopi (LACK) & Lemari Laci (ALEX)',
      businessNeeds: 'Area brainstorming kreatif dan ruang editing video.',
      estimatedValueIdr: 64000000,
      cooperationNotes: 'Studio membutuhkan furnitur putih & kayu birch.',
      assignedStaff: 'A',
      prospectStatus: 'Approved',
      initialCommunicationNote: 'Order cepat via konsultasi online.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(90),
      approvedAtMs: nowMs - 90 * dayMs,
      convertedAt: fmtIdDate(nowMs - 90 * dayMs),
      convertedBy: 'A',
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
          relationshipNotes: 'Memilih konsep desain studio',
          isPrimary: true,
        },
      ],
      activities: [],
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
      address: 'Jl. Menteng Raya No. 29',
      city: 'Jakarta Pusat',
      country: 'Indonesia',
      website: 'https://kolabspace.id',
      companyPhone: '021-3908-7744',
      companyEmail: 'hello@kolabspace.id',
      npwp: '13.107.212.9-071.000',
      companySize: '51 - 200 Karyawan',
      leadSource: 'Pameran Interior & Properti',
      interestedProduct: 'Meja Kerja (MICKE), Rak Buku (BILLY) & Meja Kopi (LACK)',
      businessNeeds: 'Pembukaan 3 lokasi coworking baru di Menteng, Blok M, dan Tebet.',
      estimatedValueIdr: 155000000,
      cooperationNotes: 'Diskon korporat 12% aktif.',
      assignedStaff: 'A',
      prospectStatus: 'Approved',
      initialCommunicationNote: 'Mitra strategis coworking Jakarta.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(130),
      approvedAtMs: nowMs - 130 * dayMs,
      convertedAt: fmtIdDate(nowMs - 130 * dayMs),
      convertedBy: 'A',
      createdAt: fmtIdDate(nowMs - 140 * dayMs),
      createdAtMs: nowMs - 140 * dayMs,
      pics: [
        {
          id: 14,
          fullName: 'Nadia Putri',
          jobTitle: 'Head of Community & Space',
          department: 'Operations',
          whatsappPhone: '081388991100',
          email: 'nadia@kolabspace.id',
          relationshipNotes: 'PIC pembukaan lokasi baru',
          isPrimary: true,
        },
      ],
      activities: [],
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
      address: 'Gedung Energy Lt. 15, SCBD',
      city: 'Jakarta Selatan',
      country: 'Indonesia',
      website: 'https://suryagreen.co.id',
      companyPhone: '021-5140-8899',
      companyEmail: 'procurement@suryagreen.co.id',
      npwp: '14.218.323.0-054.000',
      companySize: '201 - 500 Karyawan',
      leadSource: 'Cold Outreach Sales',
      interestedProduct: 'Meja Kerja (MICKE) & Lemari Laci (ALEX)',
      businessNeeds: 'Furnishing kantor proyek energi terbarukan di Jakarta & Balikpapan.',
      estimatedValueIdr: 95000000,
      cooperationNotes: 'Menunggu persetujuan anggaran Q1.',
      assignedStaff: 'G',
      prospectStatus: 'Interested',
      initialCommunicationNote: 'Tertarik dengan produk bersertifikasi kayu berkelanjutan IKEA.',
      isCustomer: false,
      isArchived: false,
      createdAt: fmtIdDate(nowMs - 18 * dayMs),
      createdAtMs: nowMs - 18 * dayMs,
      pics: [
        {
          id: 15,
          fullName: 'Rizal Hakim',
          jobTitle: 'Corporate Affairs Lead',
          department: 'Corporate',
          whatsappPhone: '081266554433',
          email: 'rizal@suryagreen.co.id',
          relationshipNotes: 'Menekankan standar keberlanjutan furnitur',
          isPrimary: true,
        },
      ],
      activities: [],
    },
    {
      id: 15,
      ptName: 'PT Jaringan Prima Telekom',
      brandName: 'PrimaTel Indonesia',
      industry: 'Telekomunikasi',
      address: 'Jl. Gatot Subroto Kav. 38',
      city: 'Jakarta Selatan',
      country: 'Indonesia',
      website: 'https://primatel.id',
      companyPhone: '021-5200-4400',
      companyEmail: 'workspace@primatel.id',
      npwp: '15.329.434.1-063.000',
      companySize: '> 500 Karyawan',
      leadSource: 'IKEA for Business Website',
      interestedProduct: 'Meja Kerja (MICKE) & Lampu Meja (RANARP)',
      businessNeeds: 'Pengadaan area NOC (Network Operations Center) 24/7.',
      estimatedValueIdr: 88000000,
      cooperationNotes: 'Garansi perangkat kerja & pengiriman tepat waktu.',
      assignedStaff: 'A',
      prospectStatus: 'Approved',
      initialCommunicationNote: 'Sudah melakukan 2 batch pengadaan NOC.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(50),
      approvedAtMs: nowMs - 50 * dayMs,
      convertedAt: fmtIdDate(nowMs - 50 * dayMs),
      convertedBy: 'A',
      createdAt: fmtIdDate(nowMs - 65 * dayMs),
      createdAtMs: nowMs - 65 * dayMs,
      pics: [
        {
          id: 16,
          fullName: 'Aditya Mahendra',
          jobTitle: 'NOC Infrastructure Mgr',
          department: 'Engineering',
          whatsappPhone: '081155443322',
          email: 'aditya@primatel.id',
          relationshipNotes: 'PIC pengadaan fasilitas NOC',
          isPrimary: true,
        },
      ],
      activities: [],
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
      address: 'Jl. Pasteur No. 41',
      city: 'Bandung',
      country: 'Indonesia',
      website: 'https://biomedlab.id',
      companyPhone: '022-2034-5566',
      companyEmail: 'ga@biomedlab.id',
      npwp: '16.430.545.2-423.000',
      companySize: '201 - 500 Karyawan',
      leadSource: 'Referensi / Referral',
      interestedProduct: 'Lemari Laci (ALEX) & Rak Buku (BILLY)',
      businessNeeds: 'Penyimpanan arsip dokumen uji klinis dan ruang administrasi lab.',
      estimatedValueIdr: 58000000,
      cooperationNotes: 'Sedang tahap verifikasi dokumen vendor.',
      assignedStaff: 'G',
      prospectStatus: 'Contacted',
      initialCommunicationNote: 'Sudah dijadwalkan survei ruang arsip Bandung.',
      isCustomer: false,
      isArchived: false,
      createdAt: fmtIdDate(nowMs - 15 * dayMs),
      createdAtMs: nowMs - 15 * dayMs,
      pics: [
        {
          id: 17,
          fullName: 'Lestari Dewi',
          jobTitle: 'Lab Admin Lead',
          department: 'Administration',
          whatsappPhone: '081344556622',
          email: 'lestari@biomedlab.id',
          relationshipNotes: 'PIC penataan arsip dokumen klinis',
          isPrimary: true,
        },
      ],
      activities: [],
    },
    {
      id: 17,
      ptName: 'CV Panggung Karya Indonesia',
      brandName: 'KaryaEvent & MICE',
      industry: 'Event Organizer & MICE',
      address: 'Jl. BSD Boulevard Barat No. 8',
      city: 'Tangerang',
      country: 'Indonesia',
      website: 'https://karyaevent.id',
      companyPhone: '021-5316-7788',
      companyEmail: 'prod@karyaevent.id',
      npwp: '17.541.656.3-451.000',
      companySize: '11 - 50 Karyawan',
      leadSource: 'IKEA for Business Website',
      interestedProduct: 'Kursi Santai (POÄNG) & Meja Kopi (LACK)',
      businessNeeds: 'Properti VIP lounge booth pameran ICE BSD & JCC Senayan.',
      estimatedValueIdr: 72000000,
      cooperationNotes: 'Sering memesan paket meja dan kursi lounge pameran.',
      assignedStaff: 'A',
      prospectStatus: 'Approved',
      initialCommunicationNote: 'Pelanggan tetap sektor pameran dan MICE.',
      isCustomer: true,
      isArchived: false,
      approvedAt: isoAt(68),
      approvedAtMs: nowMs - 68 * dayMs,
      convertedAt: fmtIdDate(nowMs - 68 * dayMs),
      convertedBy: 'A',
      createdAt: fmtIdDate(nowMs - 80 * dayMs),
      createdAtMs: nowMs - 80 * dayMs,
      pics: [
        {
          id: 18,
          fullName: 'Yoga Pratama',
          jobTitle: 'Production Director',
          department: 'Production',
          whatsappPhone: '081211998877',
          email: 'yoga@karyaevent.id',
          relationshipNotes: 'Koordinator logistik pameran ICE BSD',
          isPrimary: true,
        },
      ],
      activities: [],
      orders: [
        makeOrder(1, 'B2B-2026-0030', 4, 'Kursi Santai (POÄNG)', 10, 3590000, 10, 56, 'Lunas', 'A', 'Lounge VIP pameran teknologi ICE BSD.'),
        makeOrder(2, 'B2B-2026-0031', 2, 'Meja Kopi (LACK)', 25, 799000, 10, 13, 'Lunas', 'A', 'Meja registrasi & lounge speaker JCC.'),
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
      leadSource: 'Pameran Interior & Properti',
      interestedProduct: 'Tempat Tidur (MALM), Kursi Santai (POÄNG) & Lampu Meja (RANARP)',
      businessNeeds: 'Furnishing 16 villa baru kawasan Canggu dan Uluwatu.',
      estimatedValueIdr: 185000000,
      cooperationNotes: 'Pengiriman terkoordinasi via IKEA Bali distribution center.',
      assignedStaff: 'G',
      prospectStatus: 'Approved',
      initialCommunicationNote: 'Order bertahap sesuai penyelesaian blok villa.',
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
          jobTitle: 'Resort General Manager',
          department: 'Management',
          whatsappPhone: '081899007766',
          email: 'made@pesonabahari.com',
          relationshipNotes: 'PIC kontrak pengadaan villa Bali',
          isPrimary: true,
        },
      ],
      activities: [],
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
      address: 'Jl. Pajajaran No. 77',
      city: 'Bogor',
      country: 'Indonesia',
      website: 'https://agromakmur.co.id',
      companyPhone: '0251-832-4411',
      companyEmail: 'kantor@agromakmur.co.id',
      npwp: '19.763.878.5-404.000',
      companySize: '51 - 200 Karyawan',
      leadSource: 'Cold Outreach Sales',
      interestedProduct: 'Meja Kerja (MICKE) & Rak Buku (BILLY)',
      businessNeeds: 'Penataan kantor pusat distribusi agribisnis di Bogor.',
      estimatedValueIdr: 48000000,
      cooperationNotes: 'Prospek awal butuh penawaran harga paket 15 meja.',
      assignedStaff: 'A',
      prospectStatus: 'New Lead',
      initialCommunicationNote: 'Lead masuk dari formulir IKEA for Business.',
      isCustomer: false,
      isArchived: false,
      createdAt: fmtIdDate(nowMs - 5 * dayMs),
      createdAtMs: nowMs - 5 * dayMs,
      pics: [
        {
          id: 20,
          fullName: 'Haryanto Kusumo',
          jobTitle: 'Head of Admin',
          department: 'General Affairs',
          whatsappPhone: '081522334466',
          email: 'haryanto@agromakmur.co.id',
          relationshipNotes: 'Kontak awal pengadaan kantor Bogor',
          isPrimary: true,
        },
      ],
      activities: [],
    },
    {
      id: 20,
      ptName: 'Lembaga Inkubasi Bisnis Daerah',
      brandName: 'UMKM Creative Center',
      industry: 'Pemerintahan & Layanan Publik',
      address: 'Jl. Merdeka Selatan No. 19',
      city: 'Yogyakarta',
      country: 'Indonesia',
      website: 'https://umkmcenter-yogya.go.id',
      companyPhone: '0274-512-900',
      companyEmail: 'layanan@umkmcenter-yogya.go.id',
      npwp: '20.874.989.6-541.000',
      companySize: '51 - 200 Karyawan',
      leadSource: 'Pameran Interior & Properti',
      interestedProduct: 'Rak Buku (BILLY), Meja Kerja (MICKE) & Meja Kopi (LACK)',
      businessNeeds: 'Ruang pelatihan UMKM dan galeri produk lokal Yogyakarta.',
      estimatedValueIdr: 105000000,
      cooperationNotes: 'Follow-up jadwal presentasi katalog e-procurement.',
      assignedStaff: 'G',
      prospectStatus: 'Follow-up',
      initialCommunicationNote: 'Menunggu konfirmasi jadwal presentasi tim IKEA Yogyakarta.',
      isCustomer: false,
      isArchived: false,
      createdAt: fmtIdDate(nowMs - 12 * dayMs),
      createdAtMs: nowMs - 12 * dayMs,
      pics: [
        {
          id: 21,
          fullName: 'Sri Mulyaniati',
          jobTitle: 'Koordinator Program UMKM',
          department: 'Program Publik',
          whatsappPhone: '081399112244',
          email: 'sri@umkmcenter-yogya.go.id',
          relationshipNotes: 'PIC pengadaan fasilitas inkubator',
          isPrimary: true,
        },
      ],
      activities: [],
    },
  ];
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
          activityTitle: 'Pengajuan Pertemuan',
          notes: 'Konfirmasi pertemuan presentasi layout ruang direksi lantai 4.',
          done: false,
        },
        {
          companyIdx: 4,
          offsetDays: -1,
          dueTime: '16:30',
          activityTitle: 'Kirim Revisi Penawaran',
          notes: 'Kirim ulang quotation paket 40 unit meja MICKE + laci ALEX.',
          done: false,
        },
        {
          companyIdx: 1,
          offsetDays: 0,
          dueTime: '17:00',
          activityTitle: 'Pengajuan Pertemuan',
          notes: 'Meeting persetujuan akhir katalog apartemen Tower B hari ini.',
          done: false,
        },
        {
          companyIdx: 3,
          offsetDays: -6,
          dueTime: '15:00',
          activityTitle: 'Survey Lokasi Kantor',
          notes: 'Pengukuran ulang area coworking & ruang rapat.',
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
          activityTitle: 'Konfirmasi Sampel Material',
          notes: 'Pastikan sampel kain & veneer kursi POÄNG diterima tim klinik.',
          done: false,
        },
        {
          companyIdx: 6,
          offsetDays: 0,
          dueTime: '16:00',
          activityTitle: 'Pengajuan Pertemuan',
          notes: 'Pertemuan koordinasi penataan area duduk cafe cabang baru.',
          done: false,
        },
        {
          companyIdx: 7,
          offsetDays: -5,
          dueTime: '15:30',
          activityTitle: 'Follow-up Perakitan',
          notes: 'Cek jadwal teknisi perakitan gelombang 2 dengan pengelola gedung.',
          done: true,
        },
        {
          companyIdx: 8,
          offsetDays: 2,
          dueTime: '17:00',
          activityTitle: 'Review Garansi Furnitur',
          notes: 'Jadwal pengecekan purna jual ruang kelas & perpustakaan.',
          done: false,
        },
      ],
    },
    C: {
      fullName: 'Karyawan C',
      items: [
        {
          companyIdx: 9,
          offsetDays: -2,
          dueTime: '13:00',
          activityTitle: 'Follow-up Persetujuan PO',
          notes: 'Follow-up tanda tangan PO rak penyimpanan & loker gudang logistik.',
          done: false,
        },
        {
          companyIdx: 10,
          offsetDays: 0,
          dueTime: '15:30',
          activityTitle: 'Presentasi Katalog Showroom',
          notes: 'Ajukan paket furnitur ruang meeting & resepsionis proyek baru.',
          done: false,
        },
        {
          companyIdx: 11,
          offsetDays: -4,
          dueTime: '17:00',
          activityTitle: 'Kunjungan Awal Klien',
          notes: 'Diskusi kebutuhan meja arsitek dan lampu kerja RANARP.',
          done: true,
        },
        {
          companyIdx: 12,
          offsetDays: 1,
          dueTime: '16:00',
          activityTitle: 'Pengajuan Pertemuan',
          notes: 'Jadwalkan pertemuan tim procurement farmasi terkait termin B2B.',
          done: false,
        },
      ],
    },
    G: {
      fullName: 'Karyawan G',
      items: [
        {
          companyIdx: 13,
          offsetDays: -5,
          dueTime: '16:00',
          activityTitle: 'Koordinasi Slot Pengiriman',
          notes: 'Sinkronisasi izin loading dock gerai retail bersama tim mall.',
          done: false,
        },
        {
          companyIdx: 14,
          offsetDays: -1,
          dueTime: '12:00',
          activityTitle: 'Pengajuan Pertemuan',
          notes: 'Meeting teknis instalasi 50 unit rak arsip kantor pabrik.',
          done: false,
        },
        {
          companyIdx: 15,
          offsetDays: 0,
          dueTime: '18:00',
          activityTitle: 'Audit Kebutuhan Furnitur',
          notes: 'Hitung ulang kebutuhan 30 meja kerja MICKE & lampu RANARP.',
          done: false,
        },
        {
          companyIdx: 16,
          offsetDays: -3,
          dueTime: '14:00',
          activityTitle: 'Serah Terima Layout',
          notes: 'Serahkan gambar final tata letak ruang kantor & pantry.',
          done: true,
        },
      ],
    },
    F: {
      fullName: 'Karyawan F',
      items: [
        {
          companyIdx: 17,
          offsetDays: -3,
          dueTime: '10:30',
          activityTitle: 'Cek Kualitas Perakitan',
          notes: 'Inspeksi kualitas hasil pasang tempat tidur MALM & kursi POÄNG.',
          done: false,
        },
        {
          companyIdx: 2,
          offsetDays: 0,
          dueTime: '17:00',
          activityTitle: 'Pengajuan Pertemuan',
          notes: 'Pertemuan pra-instalasi 25 workstation tim IT & finance.',
          done: false,
        },
        {
          companyIdx: 18,
          offsetDays: -2,
          dueTime: '15:00',
          activityTitle: 'Kirim Proposal Awal',
          notes: 'Kirim katalog harga grosir meja kerja untuk kantor Bogor.',
          done: true,
        },
        {
          companyIdx: 19,
          offsetDays: 3,
          dueTime: '16:00',
          activityTitle: 'Presentasi E-Procurement',
          notes: 'Presentasi kebutuhan ruang pelatihan UMKM Yogyakarta.',
          done: false,
        },
      ],
    },
  };

  const schedules: ServerWorkScheduleItem[] = [];
  let seq = 1;
  const safeCompanies = companies.length > 0 ? companies : [];

  for (const [picUsername, cfg] of Object.entries(staffTemplates)) {
    // Shuffle slight day jitter per staff while preserving distinct past/today/upcoming slots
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


