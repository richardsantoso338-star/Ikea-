import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BarChart3,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  UserPlus,
  X,
} from 'lucide-react';
import {
  B2C_SEGMENTS,
  B2cActivity,
  B2cCustomer,
  B2cSegment,
  LOYALTY_TIERS,
  LoyaltyTier,
  StoreOrder,
  StoreProduct,
  ThemeTokens,
} from '../types/crm';
import {
  computeB2cMetricsForCustomer,
  formatIdr,
  getEffectivePrice,
  getNextTierInfo,
} from '../data/seedData';
import { getRecommendedProductsForCustomer } from '../utils/productRecommendations';
import { LoyaltyBadgePill } from './LoyaltyBadgePill';

export { LoyaltyBadgePill };

interface CrmB2cModuleProps {
  t: ThemeTokens;
  isAdmin: boolean;
  currentStaffId: string;
  customers: B2cCustomer[];
  orders: StoreOrder[];
  products?: StoreProduct[];
  b2bProspectsCount: number;
  b2bCustomersCount: number;
  b2bPipelineIdr: number;
  onAddCustomer: (customer: Omit<B2cCustomer, 'id' | 'customerCode' | 'createdAt' | 'activities' | 'loyaltyHistory'> & { initialBadge?: LoyaltyTier }) => void;
  onUpdateCustomer: (id: number, patch: Partial<B2cCustomer>) => void;
  onAssignLoyaltyBadge: (id: number, badge: LoyaltyTier, reason: string) => void;
  onAddActivity: (customerId: number, act: Omit<B2cActivity, 'id' | 'createdAt'>) => void;
  onToggleFollowUp: (customerId: number, actId: number, done: boolean) => void;
  onShowToast: (msg: string) => void;
}

export default function CrmB2cModule({
  t,
  isAdmin,
  currentStaffId,
  customers,
  orders,
  products = [],
  b2bProspectsCount,
  b2bCustomersCount,
  b2bPipelineIdr,
  onAddCustomer,
  onUpdateCustomer,
  onAssignLoyaltyBadge,
  onAddActivity,
  onToggleFollowUp,
  onShowToast,
}: CrmB2cModuleProps) {
  const [expandedAnalytics, setExpandedAnalytics] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [tierFilter, setTierFilter] = useState<LoyaltyTier | null>(null);
  const [segmentFilter, setSegmentFilter] = useState<B2cSegment | null>(null);
  const [activeCustomerId, setActiveCustomerId] = useState<number | null>(null);
  const [showAddCustomer, setShowAddCustomer] = useState(false);

  const enrichedCustomers = useMemo(() => {
    return customers.map((c) => ({
      customer: c,
      metrics: computeB2cMetricsForCustomer(c, orders),
    }));
  }, [customers, orders]);

  const paidOrders = useMemo(
    () => orders.filter((o) => o.paymentStatus === 'Lunas'),
    [orders]
  );
  const totalSalesIdr = paidOrders.reduce((s, o) => s + o.totalAmount, 0);
  const avgOrderValue = paidOrders.length > 0 ? totalSalesIdr / paidOrders.length : 0;

  const tierCounts = useMemo(() => {
    const counts: Record<LoyaltyTier, number> = {
      'Member Baru': 0,
      Bronze: 0,
      Silver: 0,
      Gold: 0,
    };
    enrichedCustomers.forEach((e) => {
      counts[e.metrics.loyaltyTier] += 1;
    });
    return counts;
  }, [enrichedCustomers]);

  const segmentCounts = useMemo(() => {
    const counts: Record<B2cSegment, number> = {
      'High Value': 0,
      Loyal: 0,
      Regular: 0,
      New: 0,
      Inactive: 0,
    };
    enrichedCustomers.forEach((e) => {
      counts[e.metrics.segment] += 1;
    });
    return counts;
  }, [enrichedCustomers]);

  const topProducts = useMemo(() => {
    const map: Record<string, { qty: number; spend: number }> = {};
    paidOrders.forEach((o) => {
      o.items.forEach((i) => {
        if (!map[i.name]) map[i.name] = { qty: 0, spend: 0 };
        map[i.name].qty += i.qty;
        map[i.name].spend += i.qty * i.unitPrice;
      });
    });
    return Object.entries(map)
      .sort((a, b) => b[1].spend - a[1].spend)
      .slice(0, 4);
  }, [paidOrders]);

  const topCities = useMemo(() => {
    const map: Record<string, { count: number; sales: number }> = {};
    enrichedCustomers.forEach(({ customer, metrics }) => {
      const city = customer.city || 'Lainnya';
      if (!map[city]) map[city] = { count: 0, sales: 0 };
      map[city].count += 1;
      map[city].sales += metrics.totalSpendIdr;
    });
    return Object.entries(map)
      .sort((a, b) => b[1].sales - a[1].sales)
      .slice(0, 4);
  }, [enrichedCustomers]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedCustomers.filter(({ customer, metrics }) => {
      const matchQ =
        !q ||
        customer.fullName.toLowerCase().includes(q) ||
        customer.email.toLowerCase().includes(q) ||
        customer.phone.toLowerCase().includes(q) ||
        customer.customerCode.toLowerCase().includes(q) ||
        customer.city.toLowerCase().includes(q);
      const matchTier = !tierFilter || metrics.loyaltyTier === tierFilter;
      const matchSeg = !segmentFilter || metrics.segment === segmentFilter;
      return matchQ && matchTier && matchSeg;
    });
  }, [enrichedCustomers, searchQuery, tierFilter, segmentFilter]);

  const activeEntry = useMemo(
    () => enrichedCustomers.find((e) => e.customer.id === activeCustomerId) || null,
    [enrichedCustomers, activeCustomerId]
  );

  return (
    <div className="space-y-3">
      {isAdmin && (
        <div className={`p-3.5 rounded-2xl border ${t.border} ${t.surface} space-y-1.5`}>
          <p className={`text-xs font-bold ${t.primary}`}>
            Ringkasan Gabungan Admin (B2C + B2B)
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            <div className={`p-2 rounded-xl ${t.surfaceVar}`}>
              <p className={`text-[9px] ${t.textSec}`}>Pelanggan B2C</p>
              <p className="text-sm font-bold">{customers.length}</p>
            </div>
            <div className={`p-2 rounded-xl ${t.surfaceVar}`}>
              <p className={`text-[9px] ${t.textSec}`}>Prospek B2B</p>
              <p className="text-sm font-bold">{b2bProspectsCount}</p>
            </div>
            <div className={`p-2 rounded-xl ${t.surfaceVar}`}>
              <p className={`text-[9px] ${t.textSec}`}>Customer B2B</p>
              <p className="text-sm font-bold">{b2bCustomersCount}</p>
            </div>
          </div>
          <p className={`text-[10px] ${t.textSec}`}>
            Omzet B2C Lunas: {formatIdr(totalSalesIdr)} • Pipeline B2B: {formatIdr(b2bPipelineIdr)}
          </p>
        </div>
      )}

      {/* B2C Dashboard & Loyalty Distribution */}
      <div className={`p-3.5 rounded-2xl border ${t.border} ${t.surface} space-y-3`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <BarChart3 className={`w-4 h-4 ${t.primary}`} />
            <h3 className="text-xs font-bold">B2C Dashboard & Loyalty</h3>
          </div>
          <button
            onClick={() => setExpandedAnalytics((v) => !v)}
            className={`text-[11px] font-bold ${t.primary}`}
          >
            {expandedAnalytics ? 'Tutup Analitik' : 'Analitik & Laporan'}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className={`p-2.5 rounded-xl ${t.surfaceVar}`}>
            <p className={`text-[10px] ${t.textSec}`}>Penjualan Lunas</p>
            <p className={`text-sm font-mono font-bold ${t.primary}`}>{formatIdr(totalSalesIdr)}</p>
          </div>
          <div className={`p-2.5 rounded-xl ${t.surfaceVar}`}>
            <p className={`text-[10px] ${t.textSec}`}>Rata-rata Order</p>
            <p className="text-sm font-mono font-bold">{formatIdr(avgOrderValue)}</p>
          </div>
        </div>

        <div className="pt-2 border-t border-neutral-700/40 space-y-2">
          <p className="text-[11px] font-bold">Distribusi Loyalty Badge (Bronze / Silver / Gold)</p>
          <div className="flex flex-wrap gap-1.5">
            {LOYALTY_TIERS.map((tier) => (
              <button
                key={tier}
                onClick={() => setTierFilter(tierFilter === tier ? null : tier)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border transition-all ${
                  tierFilter === tier
                    ? 'ring-2 ring-[#FFDB00]'
                    : ''
                } ${
                  tier === 'Gold'
                    ? 'bg-amber-500/15 text-amber-400 border-amber-500/40'
                    : tier === 'Silver'
                    ? 'bg-slate-400/15 text-slate-200 border-slate-400/40'
                    : tier === 'Bronze'
                    ? 'bg-orange-700/20 text-orange-300 border-orange-600/40'
                    : 'bg-neutral-500/15 text-neutral-300 border-neutral-500/40'
                }`}
              >
                <Star className="w-3 h-3 fill-current" />
                {tier}: {tierCounts[tier]}
              </button>
            ))}
          </div>
        </div>

        {expandedAnalytics && (
          <div className="pt-2 border-t border-neutral-700/40 space-y-2.5">
            <div>
              <p className="text-[11px] font-bold mb-1">Segmentasi Pelanggan B2C</p>
              <div className="flex flex-wrap gap-1.5">
                {B2C_SEGMENTS.map((seg) => (
                  <span
                    key={seg}
                    className={`px-2 py-0.5 rounded-lg text-[10px] ${t.surfaceVar} ${t.textSec}`}
                  >
                    {seg}: {segmentCounts[seg]}
                  </span>
                ))}
              </div>
            </div>
            {topProducts.length > 0 && (
              <div className="space-y-1">
                <p className="text-[11px] font-bold">Produk Terlaris B2C</p>
                {topProducts.map(([name, info]) => (
                  <div key={name} className="flex justify-between text-[10px]">
                    <span className="truncate pr-2">{name}</span>
                    <span className="font-mono shrink-0">
                      {info.qty} pcs • {formatIdr(info.spend)}
                    </span>
                  </div>
                ))}
              </div>
            )}
            {topCities.length > 0 && (
              <div className="space-y-1">
                <p className="text-[11px] font-bold">Sebaran Kota Pelanggan</p>
                {topCities.map(([city, info]) => (
                  <div key={city} className="flex justify-between text-[10px]">
                    <span>
                      {city} ({info.count})
                    </span>
                    <span className="font-mono">{formatIdr(info.sales)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Customers Directory Header */}
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold">
          Database Pelanggan B2C ({filteredCustomers.length})
        </h3>
        <button
          onClick={() => setShowAddCustomer(true)}
          className="px-3 py-1.5 rounded-xl bg-[#FFDB00] text-[#111111] text-xs font-extrabold flex items-center gap-1 shadow-md"
        >
          <UserPlus className="w-3.5 h-3.5" />
          Tambah B2C
        </button>
      </div>

      <div className="relative">
        <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${t.textSec}`} />
        <input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Cari nama, email, telepon, kota, atau CUST-B2C..."
          className={`w-full pl-8 pr-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#0058A3]`}
        />
      </div>

      {/* Loyalty Filter Chips */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        <button
          onClick={() => setTierFilter(null)}
          className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border shrink-0 ${
            !tierFilter
              ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
              : `${t.border} ${t.surface}`
          }`}
        >
          Semua Level
        </button>
        {LOYALTY_TIERS.map((tier) => (
          <button
            key={tier}
            onClick={() => setTierFilter(tierFilter === tier ? null : tier)}
            className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border shrink-0 ${
              tierFilter === tier
                ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
                : `${t.border} ${t.surface}`
            }`}
          >
            {tier}
          </button>
        ))}
      </div>

      {/* Segment Filter Chips */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        <button
          onClick={() => setSegmentFilter(null)}
          className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border shrink-0 ${
            !segmentFilter
              ? 'bg-[#0058A3]/25 text-[#0058A3] dark:text-[#FFDB00] border-[#0058A3]'
              : `${t.border} ${t.surface}`
          }`}
        >
          Semua Segmen
        </button>
        {B2C_SEGMENTS.map((seg) => (
          <button
            key={seg}
            onClick={() => setSegmentFilter(segmentFilter === seg ? null : seg)}
            className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border shrink-0 ${
              segmentFilter === seg
                ? 'bg-[#0058A3]/25 text-[#0058A3] dark:text-[#FFDB00] border-[#0058A3]'
                : `${t.border} ${t.surface}`
            }`}
          >
            {seg}
          </button>
        ))}
      </div>

      {/* Customer Cards */}
      {filteredCustomers.length === 0 ? (
        <div className={`p-4 rounded-2xl border ${t.border} ${t.surface} text-xs ${t.textSec}`}>
          Tidak ada pelanggan B2C yang sesuai filter.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredCustomers.map(({ customer, metrics }) => (
            <div
              key={customer.id}
              className={`p-3 rounded-2xl border ${t.border} ${t.surface} space-y-2`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className={`text-[10px] font-mono ${t.primary}`}>{customer.customerCode}</p>
                  <p className="text-xs font-bold">{customer.fullName}</p>
                  <p className={`text-[10px] ${t.textSec}`}>
                    {customer.email || '-'} • {customer.phone}
                  </p>
                </div>
                <LoyaltyBadgePill tier={metrics.loyaltyTier} />
              </div>

              <div className="flex items-center justify-between text-[11px] flex-wrap gap-1.5">
                <span className="flex items-center gap-1.5 flex-wrap">
                  <span>
                    Lunas: <strong>{metrics.paidOrderCount}</strong>
                  </span>
                  {metrics.pendingOrderCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-400 text-[9px] font-bold">
                      {metrics.pendingOrderCount} Pending
                    </span>
                  )}
                  <span>•</span>
                  <strong className={`font-mono ${t.primary}`}>
                    {formatIdr(metrics.totalSpendIdr)}
                  </strong>
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${t.surfaceVar}`}>
                  {metrics.segment}
                </span>
              </div>

              <button
                onClick={() => setActiveCustomerId(customer.id)}
                className={`w-full py-1.5 rounded-xl border ${t.border} text-xs font-semibold flex items-center justify-center gap-1.5 hover:border-[#0058A3]`}
              >
                <Award className={`w-3.5 h-3.5 ${t.primary}`} />
                Buka Profil, Badge & Rekomendasi
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Add B2C Customer Modal */}
      {showAddCustomer && (
        <AddB2cCustomerModal
          t={t}
          onClose={() => setShowAddCustomer(false)}
          onSubmit={(data) => {
            onAddCustomer(data);
            setShowAddCustomer(false);
            onShowToast(`Pelanggan B2C ${data.fullName} ditambahkan!`);
          }}
        />
      )}

      {/* B2C Customer Profile & Badge Award Dialog */}
      {activeEntry && (
        <B2cProfileBadgeDialog
          key={activeEntry.customer.id}
          t={t}
          customer={activeEntry.customer}
          metrics={activeEntry.metrics}
          orders={orders}
          products={products}
          currentStaffId={currentStaffId}
          onClose={() => setActiveCustomerId(null)}
          onAssignBadge={(tier, reason) => {
            onAssignLoyaltyBadge(activeEntry.customer.id, tier, reason);
            onShowToast(`Badge ${activeEntry.customer.fullName} diperbarui ke ${tier}!`);
          }}
          onSaveProfile={(patch) => {
            onUpdateCustomer(activeEntry.customer.id, patch);
            onShowToast(`Profil ${activeEntry.customer.fullName} disimpan!`);
          }}
          onAddActivity={(act) => {
            onAddActivity(activeEntry.customer.id, act);
            onShowToast('Aktivitas B2C ditambahkan!');
          }}
          onToggleFollowUp={(actId, done) =>
            onToggleFollowUp(activeEntry.customer.id, actId, done)
          }
        />
      )}
    </div>
  );
}

function AddB2cCustomerModal({
  t,
  onClose,
  onSubmit,
}: {
  t: ThemeTokens;
  onClose: () => void;
  onSubmit: (
    data: Omit<B2cCustomer, 'id' | 'customerCode' | 'createdAt' | 'activities' | 'loyaltyHistory'> & {
      initialBadge?: LoyaltyTier;
    }
  ) => void;
}) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Jakarta Selatan');
  const [address, setAddress] = useState('');
  const [initialBadge, setInitialBadge] = useState<LoyaltyTier>('Bronze');
  const [error, setError] = useState<string | null>(null);

  const handleSave = () => {
    if (!fullName.trim() || !phone.trim()) {
      setError('Nama lengkap dan nomor HP wajib diisi.');
      return;
    }
    onSubmit({
      fullName: fullName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      whatsapp: phone.trim(),
      address: address.trim() || '-',
      city: city.trim() || 'Jakarta',
      category: initialBadge === 'Gold' ? 'VIP Member' : 'Retail',
      crmStatus: 'Active',
      manualLoyaltyTier: initialBadge,
      internalNotes: '',
      initialBadge,
    });
  };

  return (
    <div className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3">
      <div className={`w-full max-w-md max-h-[86dvh] rounded-2xl border ${t.border} ${t.surface} flex flex-col overflow-hidden shadow-2xl`}>
        <div className={`px-4 py-3 border-b ${t.border} flex items-center justify-between gap-2 shrink-0`}>
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 shrink-0"
              title="Kembali"
              aria-label="Kembali"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h3 className="text-sm font-bold truncate">Tambah Pelanggan B2C</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 shrink-0"
            title="Kembali / Tutup"
            aria-label="Kembali / Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-2.5 text-xs">
          {error && (
            <div className="p-2 rounded-xl bg-red-500/15 border border-red-500/40 text-red-400">
              {error}
            </div>
          )}
          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Nama Lengkap Pelanggan *"
            className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
          />
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Nomor HP / WhatsApp *"
            className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
          />
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email (Opsional)"
            className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
          />
          <input
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Kota"
            className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
          />
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Alamat Pengiriman"
            className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
          />

          <div className="space-y-1.5 pt-1">
            <p className={`text-[11px] font-bold ${t.primary}`}>Pilih Badge Loyalty Awal:</p>
            <div className="grid grid-cols-4 gap-1.5">
              {LOYALTY_TIERS.map((tier) => (
                <button
                  key={tier}
                  onClick={() => setInitialBadge(tier)}
                  className={`py-1.5 rounded-xl text-[10px] font-bold border ${
                    initialBadge === tier
                      ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
                      : `${t.border} ${t.surfaceVar}`
                  }`}
                >
                  {tier}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className={`p-3 border-t ${t.border} flex gap-2 shrink-0`}>
          <button
            type="button"
            onClick={onClose}
            className={`flex-1 py-2.5 rounded-xl border ${t.border} text-xs font-semibold flex items-center justify-center gap-1`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 py-2.5 rounded-xl bg-[#FFDB00] text-[#111111] text-xs font-extrabold"
          >
            Simpan Pelanggan
          </button>
        </div>
      </div>
    </div>
  );
}

function B2cProfileBadgeDialog({
  t,
  customer,
  metrics,
  orders,
  products,
  currentStaffId,
  onClose,
  onAssignBadge,
  onSaveProfile,
  onAddActivity,
  onToggleFollowUp,
}: {
  t: ThemeTokens;
  customer: B2cCustomer;
  metrics: ReturnType<typeof computeB2cMetricsForCustomer>;
  orders: StoreOrder[];
  products: StoreProduct[];
  currentStaffId: string;
  onClose: () => void;
  onAssignBadge: (tier: LoyaltyTier, reason: string) => void;
  onSaveProfile: (patch: Partial<B2cCustomer>) => void;
  onAddActivity: (act: Omit<B2cActivity, 'id' | 'createdAt'>) => void;
  onToggleFollowUp: (actId: number, done: boolean) => void;
}) {
  const [selectedBadge, setSelectedBadge] = useState<LoyaltyTier>(metrics.loyaltyTier);
  const [badgeReason, setBadgeReason] = useState('Pemberian badge loyalitas oleh Staff/Admin');

  const [whatsapp, setWhatsapp] = useState(customer.whatsapp);
  const [city, setCity] = useState(customer.city);
  const [category, setCategory] = useState(customer.category);
  const [crmStatus, setCrmStatus] = useState<B2cCustomer['crmStatus']>(customer.crmStatus);
  const [notes, setNotes] = useState(customer.internalNotes);

  const [showActForm, setShowActForm] = useState(false);
  const [actTitle, setActTitle] = useState('');
  const [actChannel, setActChannel] = useState('WhatsApp');

  const nextInfo = getNextTierInfo(metrics.loyaltyTier, metrics.paidOrderCount);
  const recommendedItems = useMemo(
    () => getRecommendedProductsForCustomer(customer, orders, products, 3),
    [customer, orders, products]
  );

  return (
    <div className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3">
      <div
        className={`w-full max-w-md max-h-[86dvh] rounded-2xl border ${t.border} ${t.surface} flex flex-col overflow-hidden shadow-2xl`}
      >
        <div className={`px-4 py-3 border-b ${t.border} flex items-center justify-between gap-2 shrink-0`}>
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 shrink-0"
              title="Kembali"
              aria-label="Kembali"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className={`text-[10px] font-mono ${t.primary}`}>{customer.customerCode}</p>
              <h3 className="text-sm font-bold truncate">{customer.fullName}</h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 shrink-0"
            title="Kembali / Tutup"
            aria-label="Kembali / Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-3 text-xs">
          {/* Loyalty Progress & Badge Award Box */}
          <div className={`p-3.5 rounded-2xl border border-[#0058A3]/50 ${t.surfaceVar} space-y-2.5`}>
            <div className="flex items-center justify-between">
              <LoyaltyBadgePill tier={metrics.loyaltyTier} />
              <span className="text-[11px] font-semibold">
                {metrics.paidOrderCount} Transaksi Lunas
              </span>
            </div>

            <div className="w-full h-2 rounded-full bg-black/30 overflow-hidden">
              <div
                className="h-full bg-[#FFDB00] transition-all"
                style={{ width: `${Math.round(nextInfo.progress * 100)}%` }}
              />
            </div>

            <p className={`text-[10px] ${t.textSec}`}>
              {nextInfo.nextLabel
                ? `Butuh ${nextInfo.needed} transaksi lagi secara otomatis untuk naik ke level ${nextInfo.nextLabel}`
                : 'Sudah mencapai level loyalty tertinggi (Gold)!'}
            </p>

            {/* Pemberian Badge Bronze / Silver / Gold */}
            <div className="pt-2 border-t border-neutral-700/40 space-y-2">
              <p className={`text-[11px] font-bold ${t.primary}`}>
                Pemberian / Update Badge Loyalty (Bronze / Silver / Gold):
              </p>
              <div className="grid grid-cols-4 gap-1.5">
                {LOYALTY_TIERS.map((tier) => (
                  <button
                    key={tier}
                    onClick={() => setSelectedBadge(tier)}
                    className={`py-1.5 rounded-xl text-[10px] font-bold border transition-all ${
                      selectedBadge === tier
                        ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
                        : `${t.border} ${t.inputBg}`
                    }`}
                  >
                    {tier}
                  </button>
                ))}
              </div>
              <input
                value={badgeReason}
                onChange={(e) => setBadgeReason(e.target.value)}
                placeholder="Alasan pemberian badge..."
                className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} text-[11px]`}
              />
              <button
                onClick={() => onAssignBadge(selectedBadge, badgeReason)}
                className="w-full py-2 rounded-xl bg-[#FFDB00] text-[#111111] font-extrabold text-xs flex items-center justify-center gap-1.5"
              >
                <Award className="w-3.5 h-3.5" />
                Berikan Badge {selectedBadge}
              </button>
            </div>
          </div>

          {/* Purchase Summary */}
          <div className="grid grid-cols-2 gap-2">
            <div className={`p-2.5 rounded-xl ${t.surfaceVar}`}>
              <p className={`text-[10px] ${t.textSec}`}>Total Belanja (Lunas)</p>
              <p className={`font-mono font-bold ${t.primary}`}>{formatIdr(metrics.totalSpendIdr)}</p>
            </div>
            <div className={`p-2.5 rounded-xl ${t.surfaceVar}`}>
              <p className={`text-[10px] ${t.textSec}`}>Rata-rata (AOV)</p>
              <p className="font-mono font-bold">{formatIdr(metrics.aovIdr)}</p>
            </div>
            <div className={`p-2.5 rounded-xl ${t.surfaceVar}`}>
              <p className={`text-[10px] ${t.textSec}`}>Pesanan Lunas / Pending</p>
              <p className="font-mono font-bold">
                {metrics.paidOrderCount} Lunas{' '}
                {metrics.pendingOrderCount > 0 && (
                  <span className="text-amber-400">· {metrics.pendingOrderCount} Pending</span>
                )}
              </p>
            </div>
            <div className={`p-2.5 rounded-xl ${t.surfaceVar}`}>
              <p className={`text-[10px] ${t.textSec}`}>Nilai Pending</p>
              <p className="font-mono font-bold text-amber-400">
                {formatIdr(metrics.pendingSpendIdr)}
              </p>
            </div>
          </div>

          {/* Explicit Customer Purchase History (Includes Direct Buy & Cart Orders) */}
          <div className={`p-3 rounded-2xl border ${t.border} ${t.surfaceVar} space-y-2`}>
            <div className="flex items-center justify-between gap-2">
              <p className={`text-[11px] font-bold flex items-center gap-1.5 ${t.primary}`}>
                <ShoppingBag className="w-3.5 h-3.5" />
                Data Pembelian di Profil ({metrics.customerOrders.length})
              </p>
              <span className={`text-[9px] ${t.textSec}`}>Lunas & Pending</span>
            </div>
            {metrics.customerOrders.length === 0 ? (
              <p className={`text-[10px] ${t.textSec}`}>
                Belum ada riwayat pembelian tercatat untuk pelanggan ini.
              </p>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
                {metrics.customerOrders.map((ord) => (
                  <div
                    key={ord.orderNumber}
                    className={`p-2.5 rounded-xl border ${t.border} ${t.inputBg} space-y-1.5 text-[10px]`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`font-mono font-bold ${t.primary}`}>{ord.orderNumber}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                          ord.paymentStatus === 'Lunas'
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : ord.paymentStatus === 'Dibatalkan'
                            ? 'bg-red-500/20 text-red-400'
                            : 'bg-amber-500/20 text-amber-400'
                        }`}
                      >
                        {ord.paymentStatus}
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      {ord.items.map((item, idx) => (
                        <div key={`${ord.orderNumber}-${idx}`} className="flex justify-between gap-2">
                          <span className="truncate">
                            {item.qty}x {item.name}
                          </span>
                          <span className="font-mono shrink-0">
                            {formatIdr(item.qty * item.unitPrice)}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className={`flex items-center justify-between pt-1 border-t border-white/10 ${t.textSec}`}>
                      <span>
                        {ord.createdAt} • {ord.paymentMethod} • {ord.orderStatus}
                      </span>
                      <span className={`font-mono font-bold ${t.text}`}>
                        {formatIdr(ord.totalAmount)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* IKEA Product Recommendations Based on History, Category & Preferences */}
          {recommendedItems.length > 0 && (
            <div className={`p-3 rounded-2xl border border-[#0058A3]/45 ${t.surfaceVar} space-y-2`}>
              <div className="flex items-center justify-between">
                <p className={`text-[11px] font-bold flex items-center gap-1.5 ${t.primary}`}>
                  <Sparkles className="w-3.5 h-3.5" />
                  Rekomendasi Produk IKEA (CRM)
                </p>
                <span className={`text-[9px] ${t.textSec}`}>Riwayat & Kategori</span>
              </div>
              <div className="space-y-1.5">
                {recommendedItems.map(({ product, reason }) => (
                  <div
                    key={product.id}
                    className={`p-2 rounded-xl border ${t.border} ${t.inputBg} flex items-center gap-2.5`}
                  >
                    <img
                      src={product.image}
                      alt={product.name}
                      className="w-10 h-10 rounded-lg object-cover bg-white shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1">
                        {product.modelName && (
                          <span className="px-1.5 py-0.5 rounded bg-[#0058A3] text-white text-[8px] font-extrabold">
                            {product.modelName}
                          </span>
                        )}
                        <p className="text-[11px] font-bold truncate">{product.name}</p>
                      </div>
                      <p className={`text-[9px] truncate ${t.textSec}`}>{reason}</p>
                      <p className={`text-[10px] font-mono font-bold ${t.primary}`}>
                        {formatIdr(getEffectivePrice(product))}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onAddActivity({
                          type: 'Follow-up',
                          channel: 'WhatsApp',
                          title: `Tawarkan rekomendasi ${product.name} (${product.modelName || product.category}) — ${reason}`,
                          description: `Rekomendasi CRM untuk ${customer.fullName}`,
                          followUpDate: '2026-12-10',
                          isFollowUpDone: false,
                          createdBy: currentStaffId,
                        })
                      }
                      className="px-2 py-1 rounded-lg bg-[#FFDB00] text-[#111111] text-[9px] font-extrabold shrink-0"
                    >
                      + Follow-up
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Badge History */}
          {customer.loyaltyHistory.length > 0 && (
            <div className="space-y-1">
              <p className="font-bold">Riwayat Badge Loyalty ({customer.loyaltyHistory.length})</p>
              {customer.loyaltyHistory.slice(0, 4).map((h, idx) => (
                <div key={idx} className={`p-2 rounded-lg ${t.surfaceVar} text-[10px]`}>
                  <span className={`font-bold ${t.primary}`}>
                    {h.from} → {h.to}
                  </span>{' '}
                  • {h.reason} ({h.changedAt})
                </div>
              ))}
            </div>
          )}

          {/* Editable CRM Info */}
          <div className="pt-2 border-t border-neutral-700/40 space-y-2">
            <p className="font-bold">Kelola Informasi CRM</p>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="WhatsApp"
                className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
              />
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Kota"
                className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
              />
            </div>
            <input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Kategori Pelanggan"
              className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
            />
            <div className="flex gap-1.5">
              {(['Active', 'Inactive', 'Blocked'] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setCrmStatus(st)}
                  className={`flex-1 py-1 rounded-lg text-[10px] font-bold border ${
                    crmStatus === st
                      ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
                      : `${t.border} ${t.inputBg}`
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan Admin / Staff"
              className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
            />
            <button
              onClick={() =>
                onSaveProfile({
                  whatsapp: whatsapp.trim(),
                  city: city.trim(),
                  category: category.trim(),
                  crmStatus,
                  internalNotes: notes.trim(),
                })
              }
              className={`w-full py-2 rounded-xl border border-[#0058A3] ${t.primary} font-bold`}
            >
              Simpan Informasi Pelanggan
            </button>
          </div>

          {/* Activities */}
          <div className="pt-2 border-t border-neutral-700/40 space-y-2">
            <div className="flex items-center justify-between">
              <p className="font-bold">Aktivitas & Follow-up ({customer.activities.length})</p>
              <button
                onClick={() => setShowActForm((v) => !v)}
                className={`text-[11px] font-bold ${t.primary}`}
              >
                + Tambah
              </button>
            </div>
            {showActForm && (
              <div className={`p-2.5 rounded-xl border ${t.border} ${t.surfaceVar} space-y-2`}>
                <div className="flex gap-1.5">
                  {['WhatsApp', 'Email', 'Telepon'].map((c) => (
                    <button
                      key={c}
                      onClick={() => setActChannel(c)}
                      className={`px-2 py-0.5 rounded text-[10px] border ${
                        actChannel === c
                          ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
                          : `${t.border} ${t.inputBg}`
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <input
                  value={actTitle}
                  onChange={(e) => setActTitle(e.target.value)}
                  placeholder="Ringkasan follow-up..."
                  className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
                />
                <button
                  onClick={() => {
                    if (!actTitle.trim()) return;
                    onAddActivity({
                      type: 'Follow-up',
                      channel: actChannel,
                      title: actTitle.trim(),
                      description: '',
                      followUpDate: '2026-12-10',
                      isFollowUpDone: false,
                      createdBy: currentStaffId,
                    });
                    setActTitle('');
                    setShowActForm(false);
                  }}
                  className="w-full py-1.5 rounded-lg bg-[#FFDB00] text-[#111111] font-bold"
                >
                  Simpan Aktivitas
                </button>
              </div>
            )}
            {customer.activities.map((act) => (
              <div key={act.id} className={`p-2 rounded-xl border ${t.border} flex items-start gap-2`}>
                <input
                  type="checkbox"
                  checked={act.isFollowUpDone}
                  onChange={(e) => onToggleFollowUp(act.id, e.target.checked)}
                  className="mt-0.5 accent-[#0058A3]"
                />
                <div className="min-w-0 flex-1">
                  <p className={`font-semibold ${act.isFollowUpDone ? 'line-through opacity-60' : ''}`}>
                    [{act.channel}] {act.title}
                  </p>
                  <p className={`text-[10px] ${t.textSec}`}>{act.createdAt}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className={`p-3 border-t ${t.border} shrink-0`}>
          <button
            type="button"
            onClick={onClose}
            className={`w-full py-2 rounded-xl border ${t.border} text-xs font-semibold flex items-center justify-center gap-1.5`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke Daftar Pelanggan
          </button>
        </div>
      </div>
    </div>
  );
}
