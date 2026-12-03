import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Heart,
  LifeBuoy,
  MessageSquareHeart,
  Package,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Star,
  Tag,
  X,
} from 'lucide-react';
import {
  CustomerPortalResponse,
  StoreProduct,
  ThemeTokens,
  UtmParams,
} from '../types/crm';
import { formatIdr, getEffectivePrice } from '../data/seedData';
import { apiClient } from '../utils/apiClient';
import { GlinCard } from './GlinUiPrimitives';

export type CustomerSectionKey = 'catalog' | 'promos' | 'surveys' | 'complaints';

interface CustomerPortalModuleProps {
  t: ThemeTokens;
  activeSection: CustomerSectionKey;
  capturedUtm: UtmParams | null;
  onShowToast: (msg: string) => void;
}

export default function CustomerPortalModule({
  t,
  activeSection,
  capturedUtm,
  onShowToast,
}: CustomerPortalModuleProps) {
  const [portal, setPortal] = useState<CustomerPortalResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Catalog filters & modal
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [viewedProduct, setViewedProduct] = useState<StoreProduct | null>(null);
  const [copiedPromoCode, setCopiedPromoCode] = useState<string | null>(null);

  // Survey state
  const [csatScore, setCsatScore] = useState(5);
  const [npsScore, setNpsScore] = useState(9);
  const [cesScore, setCesScore] = useState(5);
  const [surveyComment, setSurveyComment] = useState('');
  const [submittingSurvey, setSubmittingSurvey] = useState(false);

  // Complaint state
  const [complaintCategory, setComplaintCategory] = useState('Layanan & Produk');
  const [complaintDescription, setComplaintDescription] = useState('');
  const [submittingComplaint, setSubmittingComplaint] = useState(false);

  const loadPortal = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await apiClient.getCustomerPortal();
      setPortal(data);
      setWishlistIds(data.myWishlistProductIds || []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat menu pelanggan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPortal();
  }, [loadPortal]);

  const categories = useMemo(() => {
    const products = portal?.products || [];
    const set = new Set(products.map((p) => p.category).filter(Boolean));
    return ['ALL', ...Array.from(set)];
  }, [portal?.products]);

  const filteredProducts = useMemo(() => {
    const products = portal?.products || [];
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategory !== 'ALL' && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });
  }, [portal?.products, searchQuery, selectedCategory]);

  const handleViewProduct = async (product: StoreProduct) => {
    setViewedProduct(product);
    try {
      await apiClient.recordCustomerEvent({
        eventType: 'product_view',
        productId: product.id,
        utm_source: capturedUtm?.utm_source,
        utm_medium: capturedUtm?.utm_medium,
        utm_campaign: capturedUtm?.utm_campaign,
      });
    } catch {
      // Non-blocking analytics capture
    }
  };

  const handleToggleWishlist = async (product: StoreProduct) => {
    const alreadySaved = wishlistIds.includes(product.id);
    if (alreadySaved) {
      setWishlistIds((prev) => prev.filter((id) => id !== product.id));
      onShowToast(`${product.name} dihapus dari daftar simpan.`);
      return;
    }
    setWishlistIds((prev) => [...prev, product.id]);
    onShowToast(`${product.name} disimpan ke wishlist Anda.`);
    try {
      await apiClient.recordCustomerEvent({
        eventType: 'wishlist_add',
        productId: product.id,
        utm_source: capturedUtm?.utm_source,
        utm_medium: capturedUtm?.utm_medium,
        utm_campaign: capturedUtm?.utm_campaign,
      });
    } catch {
      // Non-blocking
    }
  };

  const handlePromoClick = async (promoId: number, code: string) => {
    setCopiedPromoCode(code);
    onShowToast(`Kode promo ${code} siap digunakan.`);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
      }
    } catch {
      // Clipboard fallback ignored
    }
    try {
      await apiClient.recordCustomerEvent({
        eventType: 'promo_click',
        promoId,
        utm_source: capturedUtm?.utm_source,
        utm_medium: capturedUtm?.utm_medium,
        utm_campaign: capturedUtm?.utm_campaign,
      });
    } catch {
      // Non-blocking
    }
  };

  const handleSubmitSurvey = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingSurvey(true);
    try {
      const res = await apiClient.submitCustomerSurvey({
        csatScore,
        npsScore,
        cesScore,
        comment: surveyComment.trim(),
      });
      setPortal((prev) =>
        prev ? { ...prev, mySurveys: [res.record, ...prev.mySurveys] } : prev
      );
      setSurveyComment('');
      onShowToast('Terima kasih! Penilaian kepuasan Anda telah tersimpan.');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal mengirim survei.');
    } finally {
      setSubmittingSurvey(false);
    }
  };

  const handleSubmitComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (complaintDescription.trim().length < 5) {
      onShowToast('Tuliskan detail pertanyaan atau keluhan minimal 5 karakter.');
      return;
    }
    setSubmittingComplaint(true);
    try {
      const res = await apiClient.submitCustomerComplaint({
        category: complaintCategory,
        description: complaintDescription.trim(),
      });
      setPortal((prev) =>
        prev ? { ...prev, myComplaints: [res.record, ...prev.myComplaints] } : prev
      );
      setComplaintDescription('');
      onShowToast(`Tiket layanan ${res.record.ticketCode} berhasil dikirim.`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal mengirim tiket keluhan.');
    } finally {
      setSubmittingComplaint(false);
    }
  };

  if (loading && !portal) {
    return (
      <div className="py-12 flex items-center justify-center gap-2 text-xs">
        <RefreshCw className="w-4 h-4 animate-spin text-[#9A6B3F]" />
        <span className={t.textSec}>Memuat menu pelanggan...</span>
      </div>
    );
  }

  if (errorMsg && !portal) {
    return (
      <GlinCard variant="matte" t={t} className="p-6 text-center space-y-3">
        <p className="text-sm font-bold text-red-700 dark:text-red-300">{errorMsg}</p>
        <button
          type="button"
          onClick={loadPortal}
          className="px-4 py-2 rounded-xl bg-[#9A6B3F] text-[#FAF8F4] text-xs font-bold"
        >
          Coba Lagi
        </button>
      </GlinCard>
    );
  }

  return (
    <div className="space-y-4">
      {/* 1. CATALOG */}
      {activeSection === 'catalog' && (
        <div className="space-y-4">
          <div
            className={`rounded-2xl border ${t.border} ${t.surface} p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
          >
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${t.textSec}`} />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari produk atau layanan..."
                  className={`w-full pl-9 pr-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#9A6B3F]`}
                />
              </div>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#9A6B3F]`}
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'ALL' ? 'Semua Kategori' : cat}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span
                className={`px-3 py-1.5 rounded-xl border ${t.border} ${t.surfaceVar} font-semibold flex items-center gap-1.5`}
              >
                <Heart className="w-3.5 h-3.5 text-[#9A6B3F]" />
                <span className="font-mono tabular-nums">{wishlistIds.length}</span> Disimpan
              </span>
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <GlinCard variant="matte" t={t} className="p-8 text-center">
              <Package className={`w-8 h-8 mx-auto mb-2 ${t.textSec}`} />
              <p className="text-xs font-bold">Belum ada data produk yang sesuai filter.</p>
            </GlinCard>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredProducts.map((product) => {
                const effectivePrice = getEffectivePrice(product);
                const isWishlisted = wishlistIds.includes(product.id);
                return (
                  <GlinCard
                    key={product.id}
                    variant="matte"
                    t={t}
                    className="p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-lg border ${t.border} ${t.surfaceVar} text-[10px] font-mono font-bold ${t.primary}`}
                        >
                          {product.sku}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-lg border ${t.border} ${t.surfaceVar} text-[10px] font-semibold ${t.textSec}`}
                        >
                          {product.category}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-sm font-extrabold leading-snug">{product.name}</h3>
                        <p className={`text-[11px] font-medium mt-0.5 ${t.primary}`}>
                          {product.flavor}
                        </p>
                      </div>

                      <p className={`text-xs leading-relaxed ${t.textSec}`}>
                        {product.description}
                      </p>
                    </div>

                    <div className={`pt-3 border-t ${t.border} space-y-2.5`}>
                      <div className="flex items-end justify-between gap-2">
                        <div>
                          <p className={`text-[10px] ${t.textSec}`}>Estimasi Biaya</p>
                          <p className="text-sm font-extrabold font-mono tabular-nums">
                            {formatIdr(effectivePrice)}
                          </p>
                          {product.promoDiscount > 0 && (
                            <p className={`text-[10px] line-through font-mono ${t.textSec}`}>
                              {formatIdr(product.price)}
                            </p>
                          )}
                        </div>
                        <span className={`text-[11px] font-semibold ${t.textSec}`}>
                          Tersedia: <span className="font-mono tabular-nums">{product.stock}</span>
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleViewProduct(product)}
                          className="flex-1 py-2 px-3 rounded-xl bg-[#9A6B3F] hover:bg-[#825730] text-[#FAF8F4] text-xs font-bold flex items-center justify-center gap-1.5"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Lihat Detail
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleWishlist(product)}
                          aria-label="Simpan ke Wishlist"
                          className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center transition-colors ${
                            isWishlisted
                              ? 'border-[#9A6B3F] bg-[#9A6B3F]/15 text-[#9A6B3F]'
                              : `${t.border} ${t.surfaceVar} ${t.textSec} hover:border-[#9A6B3F]`
                          }`}
                        >
                          <Heart className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    </div>
                  </GlinCard>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 2. PROMOS */}
      {activeSection === 'promos' && (
        <div className="space-y-4">
          {!portal?.promos || portal.promos.length === 0 ? (
            <GlinCard variant="matte" t={t} className="p-8 text-center space-y-2">
              <Tag className={`w-8 h-8 mx-auto ${t.textSec}`} />
              <p className="text-sm font-bold">Belum ada promo aktif saat ini</p>
              <p className={`text-xs ${t.textSec}`}>
                Penawaran khusus dan kupon diskon akan tampil di halaman ini ketika diterbitkan oleh tim kami.
              </p>
            </GlinCard>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {portal.promos.map((promo) => (
                <GlinCard key={promo.id} variant="matte" t={t} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border ${t.border} ${t.surfaceVar} text-[10px] font-mono font-bold ${t.primary}`}
                      >
                        <Sparkles className="w-3 h-3" />
                        {promo.code}
                      </span>
                      <h3 className="text-sm font-extrabold mt-2">{promo.title}</h3>
                    </div>
                    <span className="px-2.5 py-1 rounded-xl bg-emerald-500/15 border border-emerald-600/35 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold font-mono tabular-nums">
                      -{promo.discountPercent}%
                    </span>
                  </div>
                  <p className={`text-xs ${t.textSec}`}>
                    {promo.description || 'Promo khusus pelanggan Ruangrupa Properti.'}
                  </p>
                  <div className={`pt-2.5 border-t ${t.border} flex items-center justify-between gap-2`}>
                    <span className={`text-[11px] ${t.textSec}`}>
                      Segmen: <strong className={t.text}>{promo.targetTier}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => handlePromoClick(promo.id, promo.code)}
                      className="px-3 py-1.5 rounded-xl bg-[#9A6B3F] hover:bg-[#825730] text-[#FAF8F4] text-xs font-bold"
                    >
                      {copiedPromoCode === promo.code ? 'Kode Disalin' : 'Gunakan Kode'}
                    </button>
                  </div>
                </GlinCard>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. SATISFACTION SURVEY */}
      {activeSection === 'surveys' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <GlinCard variant="matte" t={t} className="lg:col-span-6 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <MessageSquareHeart className="w-4 h-4 text-[#9A6B3F]" />
              <div>
                <h2 className="text-sm font-extrabold">Penilaian Kepuasan Pelanggan</h2>
                <p className={`text-xs ${t.textSec}`}>
                  Masukan Anda membantu kami meningkatkan kualitas layanan dan desain.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmitSurvey} className="space-y-4 text-xs">
              <div className="space-y-1.5">
                <label className={`block text-[11px] font-semibold ${t.textSec}`}>
                  Kepuasan Layanan (CSAT 1–5): <strong className={t.text}>{csatScore}/5</strong>
                </label>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setCsatScore(val)}
                      className={`flex-1 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 transition-colors ${
                        csatScore === val
                          ? 'bg-[#9A6B3F] text-[#FAF8F4] border-[#9A6B3F]'
                          : `${t.border} ${t.surfaceVar} ${t.textSec}`
                      }`}
                    >
                      <Star className="w-3.5 h-3.5" />
                      {val}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className={`block text-[11px] font-semibold ${t.textSec}`}>
                  Kesediaan Merekomendasikan (NPS 0–10):{' '}
                  <strong className={t.text}>{npsScore}/10</strong>
                </label>
                <div className="grid grid-cols-6 sm:grid-cols-11 gap-1">
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setNpsScore(val)}
                      className={`py-1.5 rounded-lg border text-[11px] font-mono font-bold transition-colors ${
                        npsScore === val
                          ? 'bg-[#9A6B3F] text-[#FAF8F4] border-[#9A6B3F]'
                          : `${t.border} ${t.surfaceVar} ${t.textSec}`
                      }`}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className={`block text-[11px] font-semibold ${t.textSec}`}>
                  Kemudahan Proses (CES 1–5): <strong className={t.text}>{cesScore}/5</strong>
                </label>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setCesScore(val)}
                      className={`flex-1 py-2 rounded-xl border text-xs font-bold transition-colors ${
                        cesScore === val
                          ? 'bg-[#9A6B3F] text-[#FAF8F4] border-[#9A6B3F]'
                          : `${t.border} ${t.surfaceVar} ${t.textSec}`
                      }`}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label className={`block text-[11px] font-semibold ${t.textSec}`}>
                  Komentar &amp; Saran (Opsional)
                </label>
                <textarea
                  rows={3}
                  value={surveyComment}
                  onChange={(e) => setSurveyComment(e.target.value)}
                  placeholder="Bagikan pengalaman Anda bersama Ruangrupa Properti..."
                  className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#9A6B3F]`}
                />
              </div>

              <button
                type="submit"
                disabled={submittingSurvey}
                className="w-full py-2.5 px-4 rounded-xl bg-[#9A6B3F] hover:bg-[#825730] text-[#FAF8F4] text-xs font-extrabold flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                {submittingSurvey ? 'Mengirim...' : 'Kirim Penilaian'}
              </button>
            </form>
          </GlinCard>

          <GlinCard variant="matte" t={t} className="lg:col-span-6 p-5 space-y-3">
            <h3 className="text-sm font-extrabold">Riwayat Penilaian Anda</h3>
            {!portal?.mySurveys || portal.mySurveys.length === 0 ? (
              <p className={`text-xs ${t.textSec} py-6 text-center`}>
                Belum ada riwayat penilaian yang dikirim.
              </p>
            ) : (
              <div className="space-y-2.5">
                {portal.mySurveys.map((srv) => (
                  <div
                    key={srv.id}
                    className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} space-y-1`}
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold font-mono">
                        CSAT {srv.csatScore}/5 · NPS {srv.npsScore}/10 · CES {srv.cesScore}/5
                      </span>
                      <span className={t.textSec}>{srv.surveyDate}</span>
                    </div>
                    {srv.comment && <p className={`text-xs ${t.textSec}`}>{srv.comment}</p>}
                  </div>
                ))}
              </div>
            )}
          </GlinCard>
        </div>
      )}

      {/* 4. COMPLAINTS & SUPPORT */}
      {activeSection === 'complaints' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <GlinCard variant="matte" t={t} className="lg:col-span-5 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <LifeBuoy className="w-4 h-4 text-[#9A6B3F]" />
              <div>
                <h2 className="text-sm font-extrabold">Bantuan &amp; Pengajuan Keluhan</h2>
                <p className={`text-xs ${t.textSec}`}>
                  Kirim kendala atau permintaan tindak lanjut kepada tim kami.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmitComplaint} className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className={`block text-[11px] font-semibold ${t.textSec}`}>Kategori</label>
                <select
                  value={complaintCategory}
                  onChange={(e) => setComplaintCategory(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#9A6B3F]`}
                >
                  <option value="Layanan & Produk">Layanan &amp; Produk</option>
                  <option value="Jadwal & Pengiriman">Jadwal &amp; Pengiriman</option>
                  <option value="Pembayaran & Promo">Pembayaran &amp; Promo</option>
                  <option value="Kualitas Material">Kualitas Material</option>
                  <option value="Lainnya">Lainnya</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className={`block text-[11px] font-semibold ${t.textSec}`}>
                  Deskripsi Keluhan / Permintaan *
                </label>
                <textarea
                  rows={4}
                  value={complaintDescription}
                  onChange={(e) => setComplaintDescription(e.target.value)}
                  placeholder="Jelaskan kendala atau pertanyaan Anda secara singkat..."
                  className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#9A6B3F]`}
                />
              </div>
              <button
                type="submit"
                disabled={submittingComplaint}
                className="w-full py-2.5 px-4 rounded-xl bg-[#9A6B3F] hover:bg-[#825730] text-[#FAF8F4] text-xs font-extrabold flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                {submittingComplaint ? 'Mengirim...' : 'Kirim Tiket Bantuan'}
              </button>
            </form>
          </GlinCard>

          <GlinCard variant="matte" t={t} className="lg:col-span-7 p-5 space-y-3">
            <h3 className="text-sm font-extrabold">Tiket Bantuan Anda</h3>
            {!portal?.myComplaints || portal.myComplaints.length === 0 ? (
              <p className={`text-xs ${t.textSec} py-6 text-center`}>
                Belum ada tiket bantuan atau keluhan yang dikirim.
              </p>
            ) : (
              <div className="space-y-2.5">
                {portal.myComplaints.map((ticket) => (
                  <div
                    key={ticket.id}
                    className={`p-3.5 rounded-xl border ${t.border} ${t.surfaceVar} space-y-1.5`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-bold">{ticket.ticketCode}</span>
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                          ticket.status === 'Selesai'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : ticket.status === 'Diproses'
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            : 'bg-red-500/15 text-red-700 dark:text-red-300'
                        }`}
                      >
                        {ticket.status}
                      </span>
                    </div>
                    <p className="text-xs font-semibold">{ticket.category}</p>
                    <p className={`text-xs ${t.textSec}`}>{ticket.description}</p>
                    <p className={`text-[10px] ${t.textSec}`}>Dibuka: {ticket.openedAt}</p>
                  </div>
                ))}
              </div>
            )}
          </GlinCard>
        </div>
      )}

      {/* Product Detail Modal */}
      {viewedProduct && (
        <div
          className="fixed inset-0 z-[85] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            className={`w-full max-w-md rounded-2xl border ${t.border} ${t.surface} ${t.text} shadow-2xl overflow-hidden`}
          >
            <div className="px-4 py-3 bg-[#2B2620] text-[#FAF8F4] flex items-center justify-between">
              <h3 className="text-sm font-extrabold truncate">{viewedProduct.name}</h3>
              <button
                type="button"
                onClick={() => setViewedProduct(null)}
                className="p-1 rounded-lg hover:bg-white/15"
                aria-label="Tutup Detail"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className={`font-mono font-bold ${t.primary}`}>{viewedProduct.sku}</span>
                <span className={t.textSec}>{viewedProduct.category}</span>
              </div>
              <p className="font-semibold">{viewedProduct.flavor}</p>
              <p className={`leading-relaxed ${t.textSec}`}>{viewedProduct.description}</p>
              <div className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} space-y-1`}>
                <p className={`text-[11px] ${t.textSec}`}>Estimasi Biaya</p>
                <p className="text-base font-extrabold font-mono tabular-nums">
                  {formatIdr(getEffectivePrice(viewedProduct))}
                </p>
                {portal?.settings?.whatsapp && (
                  <p className={`text-[11px] pt-1 ${t.textSec}`}>
                    Hubungi layanan pelanggan: <strong className={t.text}>{portal.settings.whatsapp}</strong>
                  </p>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleToggleWishlist(viewedProduct)}
                  className={`px-3.5 py-2 rounded-xl border ${t.border} font-bold flex items-center gap-1.5`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#9A6B3F]" />
                  {wishlistIds.includes(viewedProduct.id) ? 'Tersimpan' : 'Simpan'}
                </button>
                <button
                  type="button"
                  onClick={() => setViewedProduct(null)}
                  className="px-4 py-2 rounded-xl bg-[#9A6B3F] text-[#FAF8F4] font-bold"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
