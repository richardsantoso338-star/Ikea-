import React, { useMemo, useState } from 'react';
import { Calendar, Download, Lock } from 'lucide-react';
import { MagnumCrmDatabase, ThemeTokens } from '../types/crm';
import { formatIdr } from '../data/seedData';
import {
  AnalyticsCategory,
  AnalyticsPeriod,
  computeCrmAnalytics,
  computeCustomerPersonalAnalytics,
  toInputDateValue,
} from '../utils/analyticsEngine';
import {
  CrmActivityIcon,
  CrmAnalyticsIcon,
  CrmComplaintsIcon,
  CrmCustomersIcon,
  CrmProductsIcon,
  CrmReportsIcon,
  CrmSalesIcon,
  CrmServiceIcon,
  CrmTransactionsIcon,
} from './InternalIcons';
import {
  ChartEmptyState,
  TremorAreaChart,
  TremorBarChart,
  TremorDonutChart,
  TremorLineChart,
} from './TremorCharts';
import { GlassIndicatorContainer } from './LiquidGlass';

interface InternalAnalyticsDashboardProps {
  t: ThemeTokens;
  userRole: 'staff' | 'admin';
  currentStaffId: string;
  db: MagnumCrmDatabase;
  onShowToast: (msg: string) => void;
}

const InternalAnalyticsDashboard = React.memo(function InternalAnalyticsDashboard({
  t,
  userRole,
  currentStaffId,
  db,
  onShowToast,
}: InternalAnalyticsDashboardProps) {
  const isAdmin = userRole === 'admin';
  const [period, setPeriod] = useState<AnalyticsPeriod>('all');
  const [customStart, setCustomStart] = useState<string>(() =>
    toInputDateValue(Date.now() - 29 * 86400000)
  );
  const [customEnd, setCustomEnd] = useState<string>(() => toInputDateValue(Date.now()));
  const [category, setCategory] = useState<AnalyticsCategory>('sales');

  // Interactive selection state inside charts
  const [selectedPointIdx, setSelectedPointIdx] = useState<number | null>(null);
  const [selectedSliceKey, setSelectedSliceKey] = useState<string | null>(null);
  const [selectedB2cCustomerId, setSelectedB2cCustomerId] = useState<number | null>(null);

  const analytics = useMemo(
    () => computeCrmAnalytics(db, period, customStart, customEnd),
    [db, period, customStart, customEnd]
  );

  const b2cCustomerSummaries = useMemo(() => {
    return db.b2cCustomers.map((c) => {
      const emailLower = (c.email || '').trim().toLowerCase();
      const phoneDigits = (c.phone || '').replace(/\D/g, '');
      const orders = db.orders.filter((o) => {
        if (o.customerId && o.customerId === c.id) return true;
        if (emailLower && (o.customerEmail || '').trim().toLowerCase() === emailLower) return true;
        const ordDigits = (o.customerPhone || '').replace(/\D/g, '');
        return Boolean(phoneDigits && ordDigits && ordDigits === phoneDigits);
      });
      return {
        customer: c,
        orderCount: orders.length,
        paidSpend: orders
          .filter((o) => o.paymentStatus === 'Lunas')
          .reduce((s, o) => s + o.totalAmount, 0),
      };
    });
  }, [db.b2cCustomers, db.orders]);

  const selectedB2cPersonal = useMemo(() => {
    if (selectedB2cCustomerId === null) return null;
    return computeCustomerPersonalAnalytics(
      db,
      selectedB2cCustomerId,
      period,
      customStart,
      customEnd
    );
  }, [db, selectedB2cCustomerId, period, customStart, customEnd]);

  const handleChangePeriod = (next: AnalyticsPeriod) => {
    setPeriod(next);
    setSelectedPointIdx(null);
    setSelectedSliceKey(null);
  };

  const handleChangeCategory = (next: AnalyticsCategory) => {
    setCategory(next);
    setSelectedPointIdx(null);
    setSelectedSliceKey(null);
  };

  const categories: {
    id: AnalyticsCategory;
    label: string;
    adminOnly?: boolean;
    Icon: React.ComponentType<{ className?: string; active?: boolean; variant?: 'staff' | 'admin' }>;
  }[] = [
    { id: 'sales', label: 'Penjualan', Icon: CrmSalesIcon },
    { id: 'customers', label: 'Pelanggan', Icon: CrmCustomersIcon },
    { id: 'complaints', label: 'Pengaduan', Icon: CrmComplaintsIcon },
    { id: 'products', label: 'Produk', Icon: CrmProductsIcon },
    { id: 'transactions', label: 'Transaksi', Icon: CrmTransactionsIcon },
    { id: 'activity', label: 'Aktivitas', Icon: CrmActivityIcon },
    { id: 'service', label: 'Layanan Tim', adminOnly: true, Icon: CrmServiceIcon },
  ];

  const accentBadge = isAdmin
    ? 'border-[#FFDB00]/60 bg-[#FFDB00]/18 text-[#0058A3] dark:text-[#FFDB00]'
    : 'border-sky-400/50 bg-[#0058A3]/20 text-[#0058A3] dark:text-sky-300';

  const primaryChartColor = isAdmin ? '#FFDB00' : '#0058A3';

  const handleExportAdminCsv = () => {
    if (!isAdmin) return;
    const rows = [
      ['Metrik CRM IKEA Indonesia', 'Nilai', 'Periode'],
      ['Total Pelanggan (B2C + B2B)', String(analytics.totalCustomersAll), analytics.rangeLabel],
      ['Pelanggan Baru', String(analytics.newCustomersInPeriod), analytics.rangeLabel],
      ['Total Penjualan (Unit)', String(analytics.totalUnitsSoldInPeriod), analytics.rangeLabel],
      ['Total Transaksi', String(analytics.totalOrdersInPeriod), analytics.rangeLabel],
      ['Total Pendapatan (IDR)', String(analytics.totalRevenueInPeriod), analytics.rangeLabel],
      ['Total Pengaduan', String(analytics.totalComplaintsInPeriod), analytics.rangeLabel],
      ['Pengaduan Belum Selesai', String(analytics.unresolvedComplaintsInPeriod), analytics.rangeLabel],
      ['Pengaduan Selesai', String(analytics.resolvedComplaintsInPeriod), analytics.rangeLabel],
      ['Pipeline B2B Aktif (IDR)', String(analytics.b2bPipelineValueIdr), analytics.rangeLabel],
    ];
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `IKEA_CRM_Analytics_${period}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onShowToast('Laporan analitik CRM (.csv) berhasil diunduh!');
  };

  return (
    <div className="space-y-3.5">
      {/* Header Banner Differentiating Internal Team vs Admin Identity */}
      <div
        className={`glass-card glass-sheen p-3.5 rounded-2xl border ${
          isAdmin ? 'border-[#FFDB00]/55' : 'border-[#0058A3]/55'
        } flex flex-col sm:flex-row sm:items-center justify-between gap-2.5`}
      >
        <div className="flex items-start gap-2.5">
          <div
            className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${accentBadge}`}
          >
            <CrmAnalyticsIcon className="w-5 h-5" active variant={userRole} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-extrabold">Internal Analytics Dashboard</h2>
              <span
                className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${accentBadge}`}
              >
                {isAdmin ? 'Administrator Full Access' : 'Internal Team Access'}
              </span>
            </div>
            <p className={`text-[11px] mt-0.5 ${t.textSec}`}>
              {currentStaffId} · Data real-time database CRM · Periode {analytics.rangeLabel}
            </p>
          </div>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={handleExportAdminCsv}
            className="glass-btn glass-btn--prominent px-3 py-1.5 rounded-xl text-[11px] shrink-0 self-start sm:self-center"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh Laporan CSV
          </button>
        )}
      </div>

      {/* Period Filter Bar */}
      <div className={`glass-surface p-2.5 rounded-2xl border ${t.border} space-y-2.5`}>
        <div className="flex items-center justify-between gap-2">
          <span className={`text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${t.textSec}`}>
            <Calendar className={`w-3.5 h-3.5 ${t.primary}`} />
            Filter Periode Waktu
          </span>
          <span className={`text-[10px] font-mono ${t.primary}`}>{analytics.rangeLabel}</span>
        </div>

        <GlassIndicatorContainer
          activeKey={period}
          onSelectKey={(k) => handleChangePeriod(k as AnalyticsPeriod)}
          role="tablist"
          ariaLabel="Filter Periode Analitik"
          className="glass-segmented grid grid-cols-5 gap-1 p-1 rounded-xl"
        >
          {(
            [
              { id: 'all', label: 'Semua' },
              { id: '7d', label: '1 Minggu' },
              { id: '30d', label: '1 Bulan' },
              { id: '1y', label: '1 Tahun' },
              { id: 'custom', label: 'Custom' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              data-glass-key={item.id}
              role="tab"
              aria-selected={period === item.id}
              onClick={() => handleChangePeriod(item.id)}
              className={`glass-segmented__option py-1.5 px-1 rounded-lg text-[10px] whitespace-nowrap ${
                period === item.id ? `font-extrabold ${t.primary}` : `font-semibold ${t.textSec}`
              }`}
            >
              {item.label}
            </button>
          ))}
        </GlassIndicatorContainer>

        {period === 'custom' && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            <label className="space-y-1">
              <span className={`text-[10px] font-semibold ${t.textSec}`}>Dari Tanggal</span>
              <input
                type="date"
                value={customStart}
                max={customEnd}
                onChange={(e) => {
                  setCustomStart(e.target.value);
                  setSelectedPointIdx(null);
                }}
                className={`w-full px-2.5 py-1.5 rounded-xl border ${t.border} ${t.inputBg} text-[11px] font-mono`}
              />
            </label>
            <label className="space-y-1">
              <span className={`text-[10px] font-semibold ${t.textSec}`}>Sampai Tanggal</span>
              <input
                type="date"
                value={customEnd}
                min={customStart}
                onChange={(e) => {
                  setCustomEnd(e.target.value);
                  setSelectedPointIdx(null);
                }}
                className={`w-full px-2.5 py-1.5 rounded-xl border ${t.border} ${t.inputBg} text-[11px] font-mono`}
              />
            </label>
          </div>
        )}
      </div>

      {/* Main Dashboard KPI Summary Grid (Real DB Totals) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <div className={`glass-card glass-sheen p-3 rounded-2xl border ${t.border}`}>
          <div className="flex items-center justify-between">
            <span className={`text-[10px] font-semibold ${t.textSec}`}>
              {isAdmin ? 'Total Pelanggan' : 'Total Pelanggan B2C'}
            </span>
            <CrmCustomersIcon className={`w-4 h-4 ${t.primary}`} variant={userRole} />
          </div>
          <p className="text-base font-extrabold font-mono tabular-nums mt-1">
            {isAdmin ? analytics.totalCustomersAll : analytics.totalB2cCustomers}
          </p>
          <p className={`text-[10px] ${t.textSec}`}>
            {isAdmin
              ? `B2C ${analytics.totalB2cCustomers} · B2B ${analytics.totalB2bCustomers}`
              : 'Data Pelanggan Retail (B2C)'}
          </p>
        </div>

        <div className={`glass-card glass-sheen p-3 rounded-2xl border ${t.border}`}>
          <div className="flex items-center justify-between">
            <span className={`text-[10px] font-semibold ${t.textSec}`}>
              {isAdmin ? 'Pelanggan Baru' : 'Pelanggan B2C Baru'}
            </span>
            <CrmCustomersIcon className="w-4 h-4 text-emerald-400" active variant={userRole} />
          </div>
          <p className="text-base font-extrabold font-mono tabular-nums mt-1 text-emerald-400">
            +{isAdmin ? analytics.newCustomersInPeriod : analytics.newB2cInPeriodCount}
          </p>
          <p className={`text-[10px] ${t.textSec}`}>Periode {analytics.rangeLabel}</p>
        </div>

        <div className={`glass-card glass-sheen p-3 rounded-2xl border ${t.border}`}>
          <div className="flex items-center justify-between">
            <span className={`text-[10px] font-semibold ${t.textSec}`}>Total Penjualan</span>
            <CrmProductsIcon className={`w-4 h-4 ${t.primary}`} variant={userRole} />
          </div>
          <p className="text-base font-extrabold font-mono tabular-nums mt-1">
            {analytics.totalUnitsSoldInPeriod} pcs
          </p>
          <p className={`text-[10px] ${t.textSec}`}>Dari order lunas periode</p>
        </div>

        <div className={`glass-card glass-sheen p-3 rounded-2xl border ${t.border}`}>
          <div className="flex items-center justify-between">
            <span className={`text-[10px] font-semibold ${t.textSec}`}>Total Transaksi</span>
            <CrmTransactionsIcon className="w-4 h-4 text-sky-400" variant={userRole} />
          </div>
          <p className="text-base font-extrabold font-mono tabular-nums mt-1">
            {analytics.totalOrdersInPeriod}
          </p>
          <p className={`text-[10px] ${t.textSec}`}>{analytics.paidOrdersInPeriod} Lunas</p>
        </div>

        <div className={`glass-card glass-sheen p-3 rounded-2xl border ${t.border}`}>
          <div className="flex items-center justify-between">
            <span className={`text-[10px] font-semibold ${t.textSec}`}>Total Pendapatan</span>
            <CrmSalesIcon className={`w-4 h-4 ${t.primary}`} active variant={userRole} />
          </div>
          <p className={`text-sm font-extrabold font-mono tabular-nums mt-1 ${t.primary}`}>
            {formatIdr(analytics.totalRevenueInPeriod)}
          </p>
          <p className={`text-[10px] ${t.textSec}`}>
            {analytics.revenueDeltaPct !== null
              ? `${analytics.revenueDeltaPct >= 0 ? '+' : ''}${analytics.revenueDeltaPct}% vs periode lalu`
              : 'Belum ada pembanding lalu'}
          </p>
        </div>

        <div className={`glass-card glass-sheen p-3 rounded-2xl border ${t.border}`}>
          <div className="flex items-center justify-between">
            <span className={`text-[10px] font-semibold ${t.textSec}`}>Pengaduan Pelanggan</span>
            <CrmComplaintsIcon className="w-4 h-4 text-amber-400" variant={userRole} />
          </div>
          <p className="text-base font-extrabold font-mono tabular-nums mt-1">
            {analytics.totalComplaintsInPeriod}
          </p>
          <p className={`text-[10px] ${t.textSec}`}>
            {analytics.unresolvedComplaintsInPeriod} belum · {analytics.resolvedComplaintsInPeriod} selesai
          </p>
        </div>
      </div>

      {/* Satisfaction Card (Honest Empty State if No Real Ratings Recorded) */}
      <div className={`glass-surface px-3.5 py-2.5 rounded-2xl border ${t.border} flex items-center justify-between gap-2`}>
        <div className="flex items-center gap-2 min-w-0">
          <CrmReportsIcon className={`w-4 h-4 ${t.primary} shrink-0`} variant={userRole} />
          <div className="min-w-0">
            <p className="text-xs font-bold">Tingkat Kepuasan Pelanggan</p>
            <p className={`text-[10px] truncate ${t.textSec}`}>
              {analytics.satisfactionAvg !== null
                ? `Rata-rata ${analytics.satisfactionAvg} / 5.0 dari ${analytics.satisfactionSampleCount} ulasan nyata`
                : 'Belum tersedia data survei kepuasan pelanggan pada periode ini'}
            </p>
          </div>
        </div>
        <span className={`text-xs font-mono font-bold ${t.primary} shrink-0`}>
          {analytics.satisfactionAvg !== null ? `${analytics.satisfactionAvg}/5` : '—'}
        </span>
      </div>

      {/* Category Switcher (7 Categories) */}
      <div className="space-y-1.5">
        <span className={`text-[10px] font-bold uppercase tracking-wider ${t.textSec}`}>
          Kategori Analisis Grafik
        </span>
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {categories.map((cat) => {
            const Icon = cat.Icon;
            const active = category === cat.id;
            const locked = Boolean(cat.adminOnly && !isAdmin);
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleChangeCategory(cat.id)}
                className={`glass-btn px-3 py-1.5 rounded-xl text-[11px] shrink-0 border whitespace-nowrap ${
                  active
                    ? 'glass-btn--prominent border-[#FFDB00]'
                    : `${t.border} ${locked ? 'opacity-70' : ''}`
                }`}
              >
                <Icon className="w-3.5 h-3.5" active={active} variant={userRole} />
                <span>{cat.label}</span>
                {locked && <Lock className="w-3 h-3 opacity-80" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* ================================================================= */}
      {/* CATEGORY 1: PENJUALAN                                             */}
      {/* ================================================================= */}
      {category === 'sales' && (
        <div className="space-y-3">
          {/* Registered B2C Customer Selector (Visible to Internal Team & Admin) */}
          <div className={`glass-surface p-3 rounded-2xl border ${t.border} space-y-2`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className={`text-[10px] font-bold uppercase tracking-wider ${t.primary}`}>
                  Grafik Personal Pelanggan B2C Terdaftar ({b2cCustomerSummaries.length} Akun)
                </p>
                <p className={`text-[10px] ${t.textSec}`}>
                  Pilih nama pelanggan terdaftar (misal: Budi Santoso) untuk melihat grafik belanja mandirinya
                </p>
              </div>
              {selectedB2cPersonal && (
                <button
                  type="button"
                  onClick={() => setSelectedB2cCustomerId(null)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${t.border} ${t.surfaceVar}`}
                >
                  Tampilkan Semua
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setSelectedB2cCustomerId(null);
                  setSelectedPointIdx(null);
                }}
                className={`px-2.5 py-1.5 rounded-xl text-[10px] font-bold border whitespace-nowrap transition-colors ${
                  selectedB2cCustomerId === null
                    ? 'bg-[#0058A3] text-white border-[#FFDB00]'
                    : `${t.border} ${t.surfaceVar} ${t.textSec}`
                }`}
              >
                Semua Pelanggan B2C
              </button>
              {b2cCustomerSummaries.map(({ customer, orderCount }) => {
                const active = selectedB2cCustomerId === customer.id;
                return (
                  <button
                    key={customer.id}
                    type="button"
                    onClick={() => {
                      setSelectedB2cCustomerId(active ? null : customer.id);
                      setSelectedPointIdx(null);
                    }}
                    className={`px-2.5 py-1.5 rounded-xl text-[10px] font-bold border whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
                        : `${t.border} ${t.surfaceVar} ${t.textSec}`
                    }`}
                  >
                    {customer.fullName} ({orderCount}x)
                  </button>
                );
              })}
            </div>
          </div>

          {selectedB2cPersonal ? (
            <>
              <div className={`glass-card p-3.5 rounded-2xl border border-[#FFDB00]/65 space-y-2.5`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-extrabold">
                      Grafik Belanja Personal: {selectedB2cPersonal.customer.fullName}
                    </h3>
                    <p className={`text-[10px] ${t.textSec}`}>
                      {selectedB2cPersonal.customer.customerCode} · {selectedB2cPersonal.customer.city} ·{' '}
                      {selectedB2cPersonal.rangeLabel}
                    </p>
                  </div>
                  <span className={`text-xs font-mono tabular-nums font-extrabold ${t.primary}`}>
                    {formatIdr(selectedB2cPersonal.totalPaidSpendIdr)}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className={`p-2 rounded-xl border ${t.border} ${t.surfaceVar}`}>
                    <p className={`text-[10px] ${t.textSec}`}>Total Order</p>
                    <p className="font-mono font-extrabold tabular-nums">
                      {selectedB2cPersonal.totalOrders}x ({selectedB2cPersonal.totalUnits} pcs)
                    </p>
                  </div>
                  <div className={`p-2 rounded-xl border ${t.border} ${t.surfaceVar}`}>
                    <p className={`text-[10px] ${t.textSec}`}>Order Lunas</p>
                    <p className="font-mono font-extrabold tabular-nums text-emerald-400">
                      {selectedB2cPersonal.paidOrders}
                    </p>
                  </div>
                  <div className={`p-2 rounded-xl border ${t.border} ${t.surfaceVar}`}>
                    <p className={`text-[10px] ${t.textSec}`}>Belanja Lunas</p>
                    <p className={`font-mono font-extrabold tabular-nums ${t.primary}`}>
                      {formatIdr(selectedB2cPersonal.totalPaidSpendIdr)}
                    </p>
                  </div>
                  <div className={`p-2 rounded-xl border ${t.border} ${t.surfaceVar}`}>
                    <p className={`text-[10px] ${t.textSec}`}>Pending</p>
                    <p className="font-mono font-extrabold tabular-nums text-amber-400">
                      {formatIdr(selectedB2cPersonal.pendingSpendIdr)}
                    </p>
                  </div>
                </div>

                <TremorAreaChart
                  t={t}
                  data={selectedB2cPersonal.trendSeries.map((pt) => ({
                    label: pt.label,
                    value: pt.revenue,
                  }))}
                  selectedIndex={selectedPointIdx}
                  onSelectPoint={(idx) => setSelectedPointIdx((p) => (p === idx ? null : idx))}
                  valueFormatter={formatIdr}
                  primaryColor={primaryChartColor}
                />

                <TremorBarChart
                  t={t}
                  data={selectedB2cPersonal.trendSeries.map((pt) => ({
                    label: pt.label,
                    value: pt.ordersCount,
                    secondaryValue: pt.unitsSold,
                  }))}
                  selectedIndex={selectedPointIdx}
                  onSelectBar={(idx) => setSelectedPointIdx((p) => (p === idx ? null : idx))}
                  primaryLabel="Jumlah Transaksi"
                  secondaryLabel="Unit Dibeli"
                  primaryColor="#0058A3"
                  secondaryColor="#FFDB00"
                />

                {selectedB2cPersonal.orders.length > 0 && (
                  <div className="space-y-1.5 pt-1 border-t border-white/10">
                    {selectedB2cPersonal.orders.map((ord) => (
                      <div
                        key={ord.orderNumber}
                        className={`p-2 rounded-xl border ${t.border} ${t.surfaceVar} flex items-center justify-between gap-2 text-[11px]`}
                      >
                        <div className="min-w-0">
                          <span className={`font-mono font-bold ${t.primary}`}>
                            {ord.orderNumber}
                          </span>
                          <p className="truncate font-semibold">
                            {ord.items.map((i) => `${i.qty}x ${i.name}`).join(', ')}
                          </p>
                          <p className={`text-[10px] ${t.textSec}`}>
                            {ord.createdAt} · {ord.paymentStatus}
                          </p>
                        </div>
                        <span className="font-mono font-bold tabular-nums shrink-0 text-emerald-400">
                          {formatIdr(ord.totalAmount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-bold">Perkembangan Pendapatan (Area Chart)</h3>
                    <p className={`text-[10px] ${t.textSec}`}>
                      Ketuk titik grafik untuk melihat detail transaksi periode tersebut
                    </p>
                  </div>
                  <span className={`text-xs font-mono font-bold ${t.primary}`}>
                    {formatIdr(analytics.totalRevenueInPeriod)}
                  </span>
                </div>
                <TremorAreaChart
                  t={t}
                  data={analytics.salesSeries.map((s) => ({ label: s.label, value: s.revenue }))}
                  selectedIndex={selectedPointIdx}
                  onSelectPoint={(idx) => setSelectedPointIdx((p) => (p === idx ? null : idx))}
                  valueFormatter={formatIdr}
                  primaryColor={primaryChartColor}
                />
              </div>

              <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
                <h3 className="text-xs font-bold">Perbandingan Antarperiode & Volume Transaksi</h3>
                <TremorLineChart
                  t={t}
                  data={analytics.salesSeries.map((s) => ({
                    label: s.label,
                    value: s.revenue,
                    secondaryValue: s.prevRevenue,
                  }))}
                  selectedIndex={selectedPointIdx}
                  onSelectPoint={(idx) => setSelectedPointIdx((p) => (p === idx ? null : idx))}
                  primaryLabel="Pendapatan Periode Ini"
                  secondaryLabel="Periode Sebelumnya"
                  primaryColor={primaryChartColor}
                  secondaryColor="#94A3B8"
                  secondaryDashed
                  valueFormatter={formatIdr}
                />
                <TremorBarChart
                  t={t}
                  data={analytics.salesSeries.map((s) => ({
                    label: s.label,
                    value: s.transactions,
                    secondaryValue: s.itemsSold,
                  }))}
                  selectedIndex={selectedPointIdx}
                  onSelectBar={(idx) => setSelectedPointIdx((p) => (p === idx ? null : idx))}
                  primaryLabel="Jumlah Transaksi"
                  secondaryLabel="Unit Terjual"
                  primaryColor={primaryChartColor}
                  secondaryColor="#60A5FA"
                />
              </div>

              {selectedPointIdx !== null && analytics.salesSeries[selectedPointIdx] && (
                <div className={`glass-surface p-3.5 rounded-2xl border border-[#0058A3]/55 space-y-2`}>
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-extrabold ${t.primary}`}>
                      Detail Titik: {analytics.salesSeries[selectedPointIdx].label}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedPointIdx(null)}
                      className={`text-[10px] ${t.textSec} hover:underline`}
                    >
                      Tutup
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[11px] font-mono tabular-nums">
                    <div>
                      <span className={`block text-[9px] font-sans ${t.textSec}`}>Pendapatan</span>
                      <strong>{formatIdr(analytics.salesSeries[selectedPointIdx].revenue)}</strong>
                    </div>
                    <div>
                      <span className={`block text-[9px] font-sans ${t.textSec}`}>Transaksi</span>
                      <strong>{analytics.salesSeries[selectedPointIdx].transactions}</strong>
                    </div>
                    <div>
                      <span className={`block text-[9px] font-sans ${t.textSec}`}>Periode Lalu</span>
                      <strong>{formatIdr(analytics.salesSeries[selectedPointIdx].prevRevenue)}</strong>
                    </div>
                  </div>
                  {analytics.salesSeries[selectedPointIdx].orders.length > 0 && (
                    <div className="space-y-1 pt-1 border-t border-white/10">
                      {analytics.salesSeries[selectedPointIdx].orders.map((ord) => (
                        <div
                          key={ord.orderNumber}
                          className="flex items-center justify-between text-[11px]"
                        >
                          <span className={`font-mono ${t.primary}`}>{ord.orderNumber}</span>
                          <span className="truncate px-2">{ord.customerName}</span>
                          <span className="font-mono font-bold">{formatIdr(ord.totalAmount)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* CATEGORY 2: PELANGGAN                                             */}
      {/* ================================================================= */}
      {category === 'customers' && (
        <div className="space-y-3">
          {/* Registered B2C Customer Directory & Personal Chart Picker */}
          <div className={`glass-surface p-3 rounded-2xl border ${t.border} space-y-2`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className={`text-[10px] font-bold uppercase tracking-wider ${t.primary}`}>
                  Daftar Pelanggan B2C Terdaftar ({b2cCustomerSummaries.length} Akun)
                </p>
                <p className={`text-[10px] ${t.textSec}`}>
                  Klik nama pelanggan untuk melihat tren pembelian personalnya
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedB2cCustomerId(null)}
                className={`px-2.5 py-1.5 rounded-xl text-[10px] font-bold border whitespace-nowrap ${
                  selectedB2cCustomerId === null
                    ? 'bg-[#0058A3] text-white border-[#FFDB00]'
                    : `${t.border} ${t.surfaceVar} ${t.textSec}`
                }`}
              >
                Semua Pelanggan
              </button>
              {b2cCustomerSummaries.map(({ customer, orderCount }) => {
                const active = selectedB2cCustomerId === customer.id;
                return (
                  <button
                    key={customer.id}
                    type="button"
                    onClick={() => setSelectedB2cCustomerId(active ? null : customer.id)}
                    className={`px-2.5 py-1.5 rounded-xl text-[10px] font-bold border whitespace-nowrap ${
                      active
                        ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
                        : `${t.border} ${t.surfaceVar} ${t.textSec}`
                    }`}
                  >
                    {customer.fullName} · {customer.city} ({orderCount}x)
                  </button>
                );
              })}
            </div>
          </div>

          {selectedB2cPersonal && (
            <div className={`glass-card p-3.5 rounded-2xl border border-[#FFDB00]/65 space-y-2.5`}>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-extrabold">
                    Grafik Personal: {selectedB2cPersonal.customer.fullName}
                  </h3>
                  <p className={`text-[10px] ${t.textSec}`}>
                    {selectedB2cPersonal.totalOrders} pesanan · Total Lunas{' '}
                    {formatIdr(selectedB2cPersonal.totalPaidSpendIdr)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedB2cCustomerId(null)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold border ${t.border} ${t.surfaceVar}`}
                >
                  Reset
                </button>
              </div>
              <TremorLineChart
                t={t}
                data={selectedB2cPersonal.trendSeries.map((pt) => ({
                  label: pt.label,
                  value: pt.revenue,
                  secondaryValue: pt.ordersCount,
                }))}
                selectedIndex={selectedPointIdx}
                onSelectPoint={(idx) => setSelectedPointIdx((p) => (p === idx ? null : idx))}
                primaryLabel="Belanja Lunas (IDR)"
                secondaryLabel="Order"
                primaryColor="#FFDB00"
                secondaryColor="#38BDF8"
                valueFormatter={formatIdr}
              />
            </div>
          )}

          <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold">
                {isAdmin
                  ? 'Pertumbuhan Pelanggan (Line Chart)'
                  : 'Pertumbuhan Pelanggan B2C (Line Chart)'}
              </h3>
              <span className="text-[11px] font-mono text-emerald-400">
                +{isAdmin ? analytics.newCustomersInPeriod : analytics.newB2cInPeriodCount} baru
              </span>
            </div>
            <TremorLineChart
              t={t}
              data={analytics.customerSeries.map((c) => ({
                label: c.label,
                value: isAdmin ? c.cumulativeCustomers : c.cumulativeB2c,
                secondaryValue: isAdmin ? c.newCustomers : c.newB2c,
              }))}
              selectedIndex={selectedPointIdx}
              onSelectPoint={(idx) => setSelectedPointIdx((p) => (p === idx ? null : idx))}
              primaryLabel="Total Terdaftar"
              secondaryLabel={isAdmin ? 'Pelanggan Baru' : 'Pelanggan B2C Baru'}
              primaryColor={primaryChartColor}
              secondaryColor="#34D399"
            />
          </div>

          <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
            <h3 className="text-xs font-bold">
              {isAdmin
                ? 'Status Pelanggan Aktif vs Tidak Aktif'
                : 'Status Pelanggan B2C Aktif vs Tidak Aktif'}
            </h3>
            <TremorDonutChart
              t={t}
              slices={(isAdmin
                ? [
                    {
                      key: 'active',
                      label: 'Pelanggan Aktif (B2C + B2B Resmi)',
                      value: analytics.activeCustomersCount,
                      color: '#34D399',
                    },
                    {
                      key: 'inactive',
                      label: 'Pelanggan Tidak Aktif / Blocked',
                      value: analytics.inactiveCustomersCount,
                      color: '#F87171',
                    },
                    {
                      key: 'prospects',
                      label: 'Prospek B2B Berjalan',
                      value: analytics.b2bProspectsCount,
                      color: '#FFDB00',
                    },
                  ]
                : [
                    {
                      key: 'active',
                      label: 'Pelanggan B2C Aktif',
                      value: analytics.activeB2cCustomersCount,
                      color: '#34D399',
                    },
                    {
                      key: 'inactive',
                      label: 'Pelanggan B2C Tidak Aktif / Blocked',
                      value: analytics.inactiveCustomersCount,
                      color: '#F87171',
                    },
                  ]
              ).filter((s) => s.value > 0)}
              centerLabel={isAdmin ? 'Total' : 'B2C'}
              centerValue={String(
                isAdmin ? analytics.totalCustomersAll : analytics.totalB2cCustomers
              )}
              selectedKey={selectedSliceKey}
              onSelectSlice={(k) => setSelectedSliceKey((p) => (p === k ? null : k))}
            />
          </div>

          {selectedPointIdx !== null && analytics.customerSeries[selectedPointIdx] && (
            <div className={`glass-surface p-3 rounded-2xl border border-[#0058A3]/55 text-xs flex items-center justify-between`}>
              <div>
                <p className={`font-bold ${t.primary}`}>
                  {analytics.customerSeries[selectedPointIdx].label}
                </p>
                <p className={`text-[11px] ${t.textSec}`}>
                  {isAdmin
                    ? `B2C Baru: ${analytics.customerSeries[selectedPointIdx].newB2c} · B2B Baru: ${analytics.customerSeries[selectedPointIdx].newB2b}`
                    : `Pelanggan B2C Baru: ${analytics.customerSeries[selectedPointIdx].newB2c}`}
                </p>
              </div>
              <span className="font-mono font-bold">
                Kumulatif:{' '}
                {isAdmin
                  ? analytics.customerSeries[selectedPointIdx].cumulativeCustomers
                  : analytics.customerSeries[selectedPointIdx].cumulativeB2c}
              </span>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* CATEGORY 3: PENGADUAN                                             */}
      {/* ================================================================= */}
      {category === 'complaints' && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <div className={`glass-surface p-2.5 rounded-xl border ${t.border}`}>
              <p className={`text-[10px] ${t.textSec}`}>Belum Selesai</p>
              <p className="text-base font-extrabold font-mono text-amber-400">
                {analytics.unresolvedComplaintsInPeriod}
              </p>
            </div>
            <div className={`glass-surface p-2.5 rounded-xl border ${t.border}`}>
              <p className={`text-[10px] ${t.textSec}`}>Sudah Selesai</p>
              <p className="text-base font-extrabold font-mono text-emerald-400">
                {analytics.resolvedComplaintsInPeriod}
              </p>
            </div>
            <div className={`glass-surface p-2.5 rounded-xl border ${t.border}`}>
              <p className={`text-[10px] ${t.textSec}`}>Rata2 Selesai</p>
              <p className="text-sm font-extrabold font-mono">
                {analytics.avgResolutionHours !== null
                  ? `${analytics.avgResolutionHours} jam`
                  : '—'}
              </p>
            </div>
          </div>

          <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
            <h3 className="text-xs font-bold">Jenis / Kategori Pengaduan (Donut Chart)</h3>
            <TremorDonutChart
              t={t}
              slices={analytics.complaintCategorySlices}
              centerLabel="Aduan"
              centerValue={String(analytics.totalComplaintsInPeriod)}
              selectedKey={selectedSliceKey}
              onSelectSlice={(k) => setSelectedSliceKey((p) => (p === k ? null : k))}
            />
          </div>

          <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
            <h3 className="text-xs font-bold">Status Aduan & Tren Penyelesaian</h3>
            <TremorDonutChart
              t={t}
              slices={analytics.complaintStatusSlices}
              centerLabel="Status"
              centerValue={String(analytics.totalComplaintsInPeriod)}
              selectedKey={selectedSliceKey}
              onSelectSlice={(k) => setSelectedSliceKey((p) => (p === k ? null : k))}
            />
            <TremorBarChart
              t={t}
              data={analytics.complaintSeries.map((c) => ({
                label: c.label,
                value: c.total,
                secondaryValue: c.resolved,
              }))}
              selectedIndex={selectedPointIdx}
              onSelectBar={(idx) => setSelectedPointIdx((p) => (p === idx ? null : idx))}
              primaryLabel="Aduan Masuk"
              secondaryLabel="Aduan Selesai"
              primaryColor="#0058A3"
              secondaryColor="#34D399"
            />
          </div>

          {(selectedSliceKey || selectedPointIdx !== null) && (
            <div className={`glass-surface p-3 rounded-2xl border border-[#0058A3]/55 space-y-1.5 text-xs`}>
              <p className={`font-bold ${t.primary}`}>
                Detail Pilihan:{' '}
                {selectedSliceKey ||
                  analytics.complaintSeries[selectedPointIdx ?? 0]?.label}
              </p>
              {db.complaints
                .filter((c) =>
                  selectedSliceKey
                    ? c.category === selectedSliceKey || c.status === selectedSliceKey
                    : analytics.complaintSeries[selectedPointIdx ?? 0]?.complaints.some(
                        (item) => item.id === c.id
                      )
                )
                .map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-2 text-[11px] py-1 border-t border-white/10"
                  >
                    <span className={`font-mono ${t.primary} shrink-0`}>
                      {c.complaintNumber}
                    </span>
                    <span className="truncate flex-1">{c.title}</span>
                    <span className={`text-[10px] shrink-0 ${t.textSec}`}>{c.status}</span>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* CATEGORY 4: PRODUK                                                */}
      {/* ================================================================= */}
      {category === 'products' && (
        <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-3`}>
          <div>
            <h3 className="text-xs font-bold">Produk Terlaris & Penjualan Tertinggi</h3>
            <p className={`text-[10px] ${t.textSec}`}>
              Dihitung dari order Lunas pada periode {analytics.rangeLabel}
            </p>
          </div>
          {analytics.topProducts.length === 0 ? (
            <ChartEmptyState
              t={t}
              message="Belum ada penjualan produk Lunas pada rentang tanggal ini."
            />
          ) : (
            <>
              <TremorBarChart
                t={t}
                data={analytics.topProducts.slice(0, 6).map((p) => ({
                  label: p.name.slice(0, 12),
                  value: p.unitsSold,
                }))}
                selectedIndex={selectedPointIdx}
                onSelectBar={(idx) => setSelectedPointIdx((p) => (p === idx ? null : idx))}
                primaryLabel="Unit Terjual (pcs)"
                primaryColor={primaryChartColor}
              />
              <div className="space-y-1.5 pt-1">
                {analytics.topProducts.map((p, idx) => (
                  <button
                    key={p.productId}
                    type="button"
                    onClick={() => setSelectedPointIdx(idx)}
                    className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors ${
                      selectedPointIdx === idx
                        ? 'border-[#0058A3] bg-[#0058A3]/15'
                        : `${t.border} ${t.surfaceVar}`
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">{p.name}</p>
                      <p className={`text-[10px] ${t.textSec}`}>
                        {p.category} · Stok tersisa {p.currentStock} pcs
                      </p>
                    </div>
                    <div className="text-right font-mono tabular-nums shrink-0">
                      <p className={`text-xs font-extrabold ${t.primary}`}>
                        {formatIdr(p.revenue)}
                      </p>
                      <p className={`text-[10px] ${t.textSec}`}>{p.unitsSold} pcs</p>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* CATEGORY 5: TRANSAKSI                                             */}
      {/* ================================================================= */}
      {category === 'transactions' && (
        <div className="space-y-3">
          <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
            <h3 className="text-xs font-bold">Status Transaksi (Donut Chart)</h3>
            <TremorDonutChart
              t={t}
              slices={analytics.transactionStatusSlices}
              centerLabel="Order"
              centerValue={String(analytics.totalOrdersInPeriod)}
              selectedKey={selectedSliceKey}
              onSelectSlice={(k) => setSelectedSliceKey((p) => (p === k ? null : k))}
            />
          </div>

          <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
            <h3 className="text-xs font-bold">Distribusi Metode Pembayaran</h3>
            <TremorDonutChart
              t={t}
              slices={analytics.paymentMethodSlices}
              centerLabel="Metode"
              centerValue={String(analytics.paymentMethodSlices.length)}
              selectedKey={selectedSliceKey}
              onSelectSlice={(k) => setSelectedSliceKey((p) => (p === k ? null : k))}
            />
          </div>

          {selectedSliceKey && (
            <div className={`glass-surface p-3 rounded-2xl border border-[#0058A3]/55 text-xs space-y-1`}>
              <p className={`font-bold ${t.primary}`}>Detail Segmen: {selectedSliceKey}</p>
              {(
                [...analytics.transactionStatusSlices, ...analytics.paymentMethodSlices].find(
                  (s) => s.key === selectedSliceKey
                ) || null
              ) && (
                <p className={`text-[11px] ${t.textSec}`}>
                  {
                    [...analytics.transactionStatusSlices, ...analytics.paymentMethodSlices].find(
                      (s) => s.key === selectedSliceKey
                    )?.description
                  }{' '}
                  · Nilai:{' '}
                  <strong className="font-mono">
                    {formatIdr(
                      [...analytics.transactionStatusSlices, ...analytics.paymentMethodSlices].find(
                        (s) => s.key === selectedSliceKey
                      )?.secondaryValue || 0
                    )}
                  </strong>
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* CATEGORY 6: AKTIVITAS PELANGGAN                                   */}
      {/* ================================================================= */}
      {category === 'activity' && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <div className={`glass-surface p-2.5 rounded-xl border ${t.border}`}>
              <p className={`text-[10px] ${t.textSec}`}>Total Log CRM</p>
              <p className="text-base font-extrabold font-mono">
                {analytics.activityMetrics.totalActivities}
              </p>
            </div>
            <div className={`glass-surface p-2.5 rounded-xl border ${t.border}`}>
              <p className={`text-[10px] ${t.textSec}`}>Follow-up Selesai</p>
              <p className="text-base font-extrabold font-mono text-emerald-400">
                {analytics.activityMetrics.completedFollowUps}
              </p>
            </div>
            <div className={`glass-surface p-2.5 rounded-xl border ${t.border}`}>
              <p className={`text-[10px] ${t.textSec}`}>Repeat Buyer</p>
              <p className={`text-base font-extrabold font-mono ${t.primary}`}>
                {analytics.activityMetrics.repeatCustomersCount}
              </p>
            </div>
          </div>

          <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
            <h3 className="text-xs font-bold">Frekuensi Pembelian Pelanggan B2C</h3>
            <TremorBarChart
              t={t}
              data={analytics.purchaseFrequencyBuckets.map((b) => ({
                label: b.label.replace('Pembelian ', '').replace('Belum ', ''),
                value: b.count,
              }))}
              selectedIndex={selectedPointIdx}
              onSelectBar={(idx) => setSelectedPointIdx((p) => (p === idx ? null : idx))}
              primaryLabel="Jumlah Pelanggan"
              primaryColor={primaryChartColor}
            />
            {selectedPointIdx !== null && analytics.purchaseFrequencyBuckets[selectedPointIdx] && (
              <p className={`text-[11px] pt-1 ${t.primary}`}>
                {analytics.purchaseFrequencyBuckets[selectedPointIdx].detail}
              </p>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* CATEGORY 7: LAYANAN PELANGGAN (STRICT RBAC — ADMIN ONLY)          */}
      {/* ================================================================= */}
      {category === 'service' && (
        <>
          {!isAdmin ? (
            <div className={`glass-card p-6 rounded-2xl border border-red-500/35 text-center space-y-2`}>
              <div className="w-11 h-11 rounded-2xl bg-red-500/15 text-red-400 flex items-center justify-center mx-auto border border-red-500/30">
                <Lock className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold">Akses Terbatas (Administrator Only)</h3>
              <p className={`text-xs max-w-md mx-auto ${t.textSec}`}>
                Grafik &amp; data B2C dapat diakses oleh tim internal, sedangkan data pembelian perusahaan B2B (jumlah pesanan perusahaan, nilai kontrak), performa antar staf, dan laporan gabungan hanya dapat diakses oleh <strong>Admin (@admin)</strong>.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div className={`glass-card p-3 rounded-2xl border ${t.border}`}>
                  <p className={`text-[10px] ${t.textSec}`}>Pipeline B2B Berjalan</p>
                  <p className={`text-sm font-extrabold font-mono ${t.primary} mt-0.5`}>
                    {formatIdr(analytics.b2bPipelineValueIdr)}
                  </p>
                  <p className={`text-[10px] ${t.textSec}`}>
                    {analytics.b2bProspectsCount} prospek · {analytics.b2bConvertedCount} resmi
                  </p>
                </div>
                <div className={`glass-card p-3 rounded-2xl border ${t.border}`}>
                  <p className={`text-[10px] ${t.textSec}`}>SLA Penyelesaian Aduan</p>
                  <p className="text-sm font-extrabold font-mono text-emerald-400 mt-0.5">
                    {analytics.avgResolutionHours !== null
                      ? `${analytics.avgResolutionHours} jam`
                      : 'Belum ada selesai'}
                  </p>
                  <p className={`text-[10px] ${t.textSec}`}>
                    {analytics.resolvedComplaintsInPeriod} dari {analytics.totalComplaintsInPeriod} aduan
                  </p>
                </div>
              </div>

              <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
                <h3 className="text-xs font-bold">Performa Penanganan Aduan Tim Internal</h3>
                {analytics.staffPerformance.every((s) => s.assignedCount === 0) ? (
                  <ChartEmptyState
                    t={t}
                    message="Belum ada pengaduan yang ditugaskan ke staf pada periode ini."
                  />
                ) : (
                  <>
                    <TremorBarChart
                      t={t}
                      data={analytics.staffPerformance.map((s) => ({
                        label: s.staffId,
                        value: s.assignedCount,
                        secondaryValue: s.resolvedCount,
                      }))}
                      selectedIndex={selectedPointIdx}
                      onSelectBar={(idx) => setSelectedPointIdx((p) => (p === idx ? null : idx))}
                      primaryLabel="Ditugaskan"
                      secondaryLabel="Diselesaikan"
                      primaryColor="#0058A3"
                      secondaryColor="#34D399"
                    />
                    <div className="space-y-1.5">
                      {analytics.staffPerformance.map((s) => (
                        <div
                          key={s.staffId}
                          className={`p-2.5 rounded-xl border ${t.border} ${t.surfaceVar} flex items-center justify-between text-[11px]`}
                        >
                          <div>
                            <p className={`font-mono font-bold ${t.primary}`}>{s.staffId}</p>
                            <p className={`text-[10px] ${t.textSec}`}>
                              Terbuka: {s.openCount} · Selesai: {s.resolvedCount}
                            </p>
                          </div>
                          <div className="text-right font-mono tabular-nums">
                            <p className="font-bold">{s.assignedCount} tiket</p>
                            <p className={`text-[10px] ${t.textSec}`}>
                              {s.avgResolutionHours !== null ? `${s.avgResolutionHours} jam` : '—'}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
});

export default InternalAnalyticsDashboard;
