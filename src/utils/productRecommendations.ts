import { B2cCustomer, StoreOrder, StoreProduct } from '../types/crm';

export interface ProductRecommendation {
  product: StoreProduct;
  reason: string;
  score: number;
}

/**
 * Rule + collaborative room pairing between IKEA model identities so recommendations
 * are always practical, domain-accurate, and tied strictly to real catalog entries.
 */
const MODEL_COMPLEMENTS: Record<string, { targetModel: string; reason: string }[]> = {
  MICKE: [
    { targetModel: 'ALEX', reason: 'Pasangan ideal penambah ruang penyimpanan Meja Kerja MICKE' },
    { targetModel: 'RANARP', reason: 'Pencahayaan fokus untuk area kerja Meja MICKE' },
    { targetModel: 'POÄNG', reason: 'Sudut santai ergonomis di sebelah ruang kerja' },
  ],
  ALEX: [
    { targetModel: 'MICKE', reason: 'Lengkapi unit laci ALEX dengan Meja Kerja seri senada' },
    { targetModel: 'RANARP', reason: 'Lampu kerja meja yang serasi untuk sudut produktif' },
    { targetModel: 'BILLY', reason: 'Tambahan rak arsip & buku di area kerja' },
  ],
  RANARP: [
    { targetModel: 'POÄNG', reason: 'Teman membaca terbaik bersama Lampu Kerja RANARP' },
    { targetModel: 'MICKE', reason: 'Pasangan alami untuk meja belajar & kerja' },
    { targetModel: 'MALM', reason: 'Tambahkan kenyamanan pencahayaan hangat di kamar tidur' },
  ],
  LACK: [
    { targetModel: 'POÄNG', reason: 'Sempurnakan ruang tamu Anda dengan Kursi Santai POÄNG' },
    { targetModel: 'BILLY', reason: 'Padukan Meja Kopi LACK dengan penyimpanan vertikal BILLY' },
    { targetModel: 'RANARP', reason: 'Berikan aksen pencahayaan hangat di ruang tamu' },
  ],
  BILLY: [
    { targetModel: 'LACK', reason: 'Pasangan ruang tamu serba putih bersama Rak Buku BILLY' },
    { targetModel: 'POÄNG', reason: 'Ciptakan sudut baca nyaman di dekat koleksi buku BILLY' },
    { targetModel: 'RANARP', reason: 'Lampu sorot baca ideal untuk area rak buku' },
  ],
  MALM: [
    { targetModel: 'RANARP', reason: 'Lampu meja samping tempat tidur yang stabil & klasik' },
    { targetModel: 'BILLY', reason: 'Simpan perlengkapan kamar dengan rak serbaguna putih senada' },
    { targetModel: 'POÄNG', reason: 'Tambahkan kursi sudut santai di kamar tidur utama' },
  ],
  POÄNG: [
    { targetModel: 'LACK', reason: 'Meja kopi putih ringkas yang pas di samping Kursi POÄNG' },
    { targetModel: 'RANARP', reason: 'Pencahayaan baca terarah untuk Kursi Santai POÄNG' },
    { targetModel: 'BILLY', reason: 'Lengkapi sudut baca dengan Rak Buku ikonik BILLY' },
  ],
};

function getProductModelKey(product: StoreProduct): string {
  if (product.modelName) return product.modelName.trim().toUpperCase();
  const match = product.name.match(/\(([^)]+)\)/);
  return (match?.[1] || product.name).trim().toUpperCase();
}

/**
 * Menghasilkan rekomendasi produk IKEA berdasarkan:
 * 1. Riwayat pembelian pelanggan (orders berstatus non-batal),
 * 2. Kategori & catatan preferensi profil pelanggan (category, internalNotes),
 * 3. Popularitas & status unggulan jika pelanggan belum memiliki riwayat.
 */
export function getRecommendedProductsForCustomer(
  customer: B2cCustomer | null | undefined,
  orders: StoreOrder[],
  products: StoreProduct[],
  limit = 3
): ProductRecommendation[] {
  const available = products.filter((p) => p.stock > 0);
  if (available.length === 0) return [];

  const custOrders = customer
    ? orders.filter(
        (o) =>
          o.paymentStatus !== 'Dibatalkan' &&
          (o.customerId === customer.id ||
            (customer.email && o.customerEmail.toLowerCase() === customer.email.toLowerCase()) ||
            (customer.phone && o.customerPhone === customer.phone))
      )
    : [];

  const purchasedProductIds = new Set<number>();
  const purchasedCategories = new Set<string>();
  const purchasedModels: string[] = [];

  custOrders.forEach((o) => {
    o.items.forEach((line) => {
      purchasedProductIds.add(line.productId);
      const prod = products.find((p) => p.id === line.productId);
      if (prod) {
        purchasedCategories.add(prod.category);
        purchasedModels.push(getProductModelKey(prod));
      }
    });
  });

  const prefText = `${customer?.category || ''} ${customer?.internalNotes || ''}`.toLowerCase();

  const scored: ProductRecommendation[] = available.map((product) => {
    let score = 0;
    let reason = `Produk unggulan kategori ${product.category}`;
    const modelKey = getProductModelKey(product);

    // Avoid immediately duplicating already-owned items unless catalog is tiny
    const alreadyBought = purchasedProductIds.has(product.id);
    if (alreadyBought) {
      score -= 18;
    }

    // Check complementary room pairing from purchased IKEA models
    for (const boughtModel of purchasedModels) {
      const rules = MODEL_COMPLEMENTS[boughtModel] || [];
      const match = rules.find((r) => r.targetModel === modelKey);
      if (match) {
        score += 45;
        reason = match.reason;
        break;
      }
    }

    // Same category affinity
    if (purchasedCategories.has(product.category) && !alreadyBought) {
      score += 24;
      if (score < 45) {
        reason = `Sesuai minat kategori ${product.category} Anda`;
      }
    }

    // Preference & customer category hints
    if (
      prefText.includes(product.category.toLowerCase()) ||
      prefText.includes(modelKey.toLowerCase()) ||
      (prefText.includes('kerja') && product.category === 'Ruang Kerja') ||
      (prefText.includes('tamu') && product.category === 'Ruang Tamu') ||
      (prefText.includes('tidur') && product.category === 'Kamar Tidur') ||
      (prefText.includes('baca') && (modelKey === 'BILLY' || modelKey === 'RANARP' || modelKey === 'POÄNG'))
    ) {
      score += 26;
      if (score < 45) {
        reason = `Cocok dengan preferensi profil ${customer?.category || 'pelanggan'}`;
      }
    }

    // Featured & popularity boost
    if (product.isFeatured) score += 8;
    score += Math.min(12, Math.round(product.totalSold / 20));

    return { product, reason, score };
  });

  return scored
    .sort((a, b) => b.score - a.score || b.product.totalSold - a.product.totalSold)
    .slice(0, limit);
}

/**
 * Rekomendasi pelengkap saat pengguna melihat detail produk tertentu di Storefront.
 */
export function getComplementaryProducts(
  targetProduct: StoreProduct,
  products: StoreProduct[],
  limit = 3
): ProductRecommendation[] {
  const modelKey = getProductModelKey(targetProduct);
  const rules = MODEL_COMPLEMENTS[modelKey] || [];
  const candidates = products.filter((p) => p.id !== targetProduct.id && p.stock > 0);

  return candidates
    .map((p) => {
      const pModel = getProductModelKey(p);
      const match = rules.find((r) => r.targetModel === pModel);
      const sameCategory = p.category === targetProduct.category;
      const score = match ? 60 : sameCategory ? 30 : p.isFeatured ? 15 : 5;
      const reason =
        match?.reason ||
        (sameCategory
          ? `Satu koleksi ${p.category} yang serasi`
          : `Pelengkap ruangan favorit IKEA Indonesia`);
      return { product: p, reason, score };
    })
    .sort((a, b) => b.score - a.score || b.product.totalSold - a.product.totalSold)
    .slice(0, limit);
}
