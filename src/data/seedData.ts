import {
  B2cCustomer,
  B2cSegment,
  IkeaCrmDatabase,
  LoyaltyTier,
  StoreOrder,
  StoreProduct,
} from '../types/crm';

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

export function computeB2cMetricsForCustomer(
  customer: B2cCustomer,
  orders: StoreOrder[]
) {
  const customerOrders = orders.filter(
    (o) =>
      o.customerId === customer.id ||
      (customer.email && o.customerEmail.toLowerCase() === customer.email.toLowerCase()) ||
      (customer.phone && o.customerPhone === customer.phone)
  );
  const paidOrders = customerOrders.filter((o) => o.paymentStatus === 'Lunas');
  const paidOrderCount = paidOrders.length;
  const totalSpendIdr = paidOrders.reduce((s, o) => s + o.totalAmount, 0);
  const aovIdr = paidOrderCount > 0 ? totalSpendIdr / paidOrderCount : 0;
  const totalItemsPurchased = paidOrders.reduce(
    (s, o) => s + o.items.reduce((isum, i) => isum + i.qty, 0),
    0
  );

  // Favorite product
  const productCounts: Record<string, number> = {};
  paidOrders.forEach((o) => {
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
    totalSpendIdr,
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
      stock: 28,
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
      stock: 42,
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
      stock: 15,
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
      stock: 19,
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
      stock: 24,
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
      stock: 21,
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
      stock: 36,
      isFeatured: true,
      totalSold: 118,
      promoDiscount: 0,
      image: '/assets/ikea/ranarp.jpg',
    },
  ],
  orders: [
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
        {
          productId: 5,
          name: 'Meja Kerja (MICKE)',
          qty: 1,
          unitPrice: 1799000,
        },
        {
          productId: 7,
          name: 'Lampu Meja (RANARP)',
          qty: 1,
          unitPrice: 499000,
        },
      ],
      createdAt: '25 Nov 2026, 10:15',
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
        {
          productId: 1,
          name: 'Rak Buku (BILLY)',
          qty: 1,
          unitPrice: 1104150,
        },
        {
          productId: 2,
          name: 'Meja Kopi (LACK)',
          qty: 1,
          unitPrice: 799000,
        },
      ],
      createdAt: '27 Nov 2026, 09:00',
    },
  ],
  b2bCompanies: [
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
      businessNeeds:
        'Pengadaan 40 workstation ergonomis lengkap untuk hub co-working baru di Alam Sutera dan BSD.',
      estimatedValueIdr: 85000000,
      cooperationNotes: 'Membutuhkan jadwal pengiriman bertahap dan tim perakitan IKEA for Business.',
      assignedStaff: 'A',
      prospectStatus: 'Negotiation',
      initialCommunicationNote: 'PIC merespons positif penawaran paket workstation MICKE + ALEX.',
      isCustomer: false,
      isArchived: false,
      createdAt: '10 Nov 2026',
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
        {
          id: 2,
          fullName: 'Sari Yuliani',
          jobTitle: 'Facility Manager',
          department: 'Operations',
          whatsappPhone: '081211223344',
          email: 'sari@ruangnusantara.co.id',
          relationshipNotes: 'Koordinator penerimaan armada dan perakitan unit',
          isPrimary: false,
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
          createdAt: '20 Nov 2026',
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
      assignedStaff: '@admin',
      prospectStatus: 'Approved',
      initialCommunicationNote: 'Sudah disetujui dan resmi berstatus Customer B2B IKEA for Business.',
      isCustomer: true,
      isArchived: false,
      convertedAt: '25 Okt 2026',
      convertedBy: '@admin',
      createdAt: '12 Okt 2026',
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
          detail: 'Pastikan kelengkapan slat Luröy dan cek kebutuhan batch ke-2.',
          nextFollowUpDate: '2026-12-10',
          isFollowUpDone: false,
          createdBy: '@admin',
          createdAt: '25 Nov 2026',
        },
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
      convertedAt: '01 Nov 2026',
      convertedBy: '@admin',
      createdAt: '15 Okt 2026',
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
          detail: 'Jadwal armada Jakarta & Bali terkonfirmasi sesuai SLAs.',
          nextFollowUpDate: '2026-11-26',
          isFollowUpDone: true,
          createdBy: 'G',
          createdAt: '26 Nov 2026',
        },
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
      assignedStaff: '@admin',
      prospectStatus: 'Quotation Sent',
      initialCommunicationNote: 'Penawaran resmi IKEA for Business sudah dikirim ke Direktur Operasional.',
      isCustomer: false,
      isArchived: false,
      createdAt: '20 Nov 2026',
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
          detail: 'Konfirmasi ketersediaan stok 35 unit BILLY putih dan estimasi ekspedisi.',
          nextFollowUpDate: '2026-12-02',
          isFollowUpDone: false,
          createdBy: '@admin',
          createdAt: '22 Nov 2026',
        },
      ],
    },
  ],
  b2cCustomers: [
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
          reason: 'Transaksi ORD-2026-1001 berstatus Lunas',
          changedBy: 'Sistem Checkout',
          changedAt: '25 Nov 2026',
        },
      ],
      internalNotes: 'Pelanggan fokus menata ruang kerja minimalis warna putih (seri MICKE & RANARP).',
      activities: [
        {
          id: 1,
          type: 'Follow-up',
          channel: 'WhatsApp',
          title: 'Konfirmasi kelengkapan komponen Meja Kerja MICKE ORD-2026-1001',
          description: 'Rekomendasikan pelengkap Lemari Laci (ALEX) untuk ekspansi meja kerja.',
          followUpDate: '2026-12-03',
          isFollowUpDone: false,
          createdBy: 'C',
          createdAt: '26 Nov 2026',
        },
      ],
      createdAt: '01 Nov 2026',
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
          reason: 'Transaksi ORD-2026-1002 berstatus Lunas',
          changedBy: 'Sistem Checkout',
          changedAt: '27 Nov 2026',
        },
      ],
      internalNotes: 'Menyukai furnitur Skandinavia berwarna putih cerah untuk ruang tamu keluarga.',
      activities: [
        {
          id: 2,
          type: 'Follow-up',
          channel: 'WhatsApp',
          title: 'Tawarkan pasangan Kursi Santai (POÄNG) untuk ruang tamu Bu Dewi',
          description: 'Melengkapi Rak Buku BILLY dan Meja Kopi LACK yang sudah dibeli.',
          followUpDate: '2026-12-05',
          isFollowUpDone: false,
          createdBy: '@admin',
          createdAt: '27 Nov 2026',
        },
      ],
      createdAt: '15 Nov 2026',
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
          reason: 'Pemberian badge Silver oleh Admin (pelanggan dekorasi rumah rutin)',
          changedBy: '@admin',
          changedAt: '28 Nov 2026',
        },
      ],
      internalNotes: 'Sering menata kamar tidur & sudut baca dengan seri MALM, POÄNG, dan RANARP.',
      activities: [],
      createdAt: '10 Okt 2026',
    },
  ],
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
