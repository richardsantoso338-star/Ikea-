import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  ClipboardList,
  DollarSign,
  Info,
  Lock,
  MessageSquareWarning,
  Smile,
  Trash2,
} from 'lucide-react';
import {
  CUSTOMER_SOURCES,
  CustomerSource,
  LoyaltyTier,
  MagnumCrmDatabase,
  ThemeTokens,
} from '../types/crm';
import { formatIdr } from '../data/seedData';
import { apiClient } from '../utils/apiClient';
import {
  computeFullCrmKpiSuite,
  KpiMetricResult,
  KpiPeriodPreset,
} from '../utils/crmKpiEngine';
import { GlinCard } from './GlinUiPrimitives';
import { BreakdownProgressBars, TremorBarChart, TremorLineChart } from './TremorCharts';

interface CrmKpiDashboardModuleProps {
  t: ThemeTokens;
  db: MagnumCrmDatabase;
  isAdmin: boolean;
  onDbUpdated: (nextDb: MagnumCrmDatabase) => void;
  onShowToast: (msg: string) => void;
}

type PillarKey = 'acquisition' | 'retention' | 'loyalty' | 'engagement' | 'satisfaction';

export default function CrmKpiDashboardModule({
  t,
  db,
  isAdmin,
  onDbUpdated,
  onShowToast,
}: CrmKpiDashboardModuleProps) {
  const [period, setPeriod] = useState<KpiPeriodPreset>('all');
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 89);
    return d.toISOString().slice(0, 10);
  });
  const [customEnd, setCustomEnd] = useState(() => new Date().toISOString().slice(0, 10));
  const [segment, setSegment] = useState<'ALL' | LoyaltyTier | CustomerSource>('ALL');
  const [activePillar, setActivePillar] = useState<PillarKey>('acquisition');
  const [selectedMetricKey, setSelectedMetricKey] = useState<string | null>(null);
  const [selectedChartIdx, setSelectedChartIdx] = useState<number | null>(null);

  // Operational data input drawers (CAC, Surveys, Complaints)
  const [activeEntryDrawer, setActiveEntryDrawer] = useState<
    null | 'cac' | 'survey' | 'complaint'
  >(null);

  // CAC Form (Admin)
  const [cacChannel, setCacChannel] = useState<CustomerSource>('Instagram');
  const [cacCampaign, setCacCampaign] = useState('');
  const [cacDate, setCacDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [cacAmountText, setCacAmountText] = useState('');
  const [cacNotes, setCacNotes] = useState('');

  // Survey Form
  const activeCompanies = useMemo(
    () => db.b2bCompanies.filter((c) => !c.isArchived),
    [db.b2bCompanies]
  );
  const [survCompanyId, setSurvCompanyId] = useState<number>(activeCompanies[0]?.id || 0);
  const [survCsat, setSurvCsat] = useState(5);
  const [survNps, setSurvNps] = useState(9);
  const [survCes, setSurvCes] = useState(5);
  const [survComment, setSurvComment] = useState('');

  // Complaint Form
  const [compCompanyId, setCompCompanyId] = useState<number>(activeCompanies[0]?.id || 0);
  const [compCategory, setCompCategory] = useState('Keterlambatan Pengiriman');
  const [compDesc, setCompDesc] = useState('');

  const suite = useMemo(
    () =>
      computeFullCrmKpiSuite(db, {
        period,
        customStart,
        customEnd,
        segment,
      }),
    [db, period, customStart, customEnd, segment]
  );

  const inspectedMetric = useMemo(() => {
    const all: KpiMetricResult[] = [
      ...suite.priorityKpis,
      ...suite.pillars.acquisition,
      ...suite.pillars.retention,
      ...suite.pillars.loyalty,
      ...suite.pillars.engagement,
      ...suite.pillars.satisfaction,
    ];
    return all.find((m) => m.key === selectedMetricKey) || suite.priorityKpis[0] || null;
  }, [suite, selectedMetricKey]);

  const trendLineData = useMemo(
    () =>
      suite.trendSeries.map((pt) => ({
        label: pt.label,
        value: pt.ordersCount,
        secondaryValue: pt.newCustomers,
      })),
    [suite.trendSeries]
  );

  const revenueBarData = useMemo(
    () =>
      suite.trendSeries.map((pt) => ({
        label: pt.label,
        value: pt.revenueIdr,
      })),
    [suite.trendSeries]
  );

  const sourceBars = useMemo(
    () =>
      suite.sourceDistribution.map((s, idx) => ({
        key: s.source,
        label: s.source,
        sublabel: s.revenueIdr > 0 ? formatIdr(s.revenueIdr) : 'Belum ada nilai transaksi',
        value: s.count,
        formattedValue: `${s.count} PT`,
        color: idx === 0 ? '#9A6B3F' : idx === 1 ? '#C59B6D' : '#6E685F',
      })),
    [suite.sourceDistribution]
  );

  const handleAddMarketingCost = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountIdr = Number(cacAmountText.replace(/\D/g, '')) || 0;
    if (amountIdr <= 0) {
      onShowToast('Masukkan nominal biaya pemasaran/akuisisi yang valid.');
      return;
    }
    try {
      const res = await apiClient.addMarketingCost({
        channel: cacChannel,
        campaignName: cacCampaign.trim(),
        periodDate: cacDate,
        amountIdr,
        notes: cacNotes.trim(),
      });
      onDbUpdated(res.db);
      setCacAmountText('');
      setCacCampaign('');
      setCacNotes('');
      onShowToast('Biaya akuisisi (CAC) tersimpan.');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal menyimpan biaya akuisisi.');
    }
  };

  const handleDeleteCost = async (id: number) => {
    try {
      const res = await apiClient.deleteMarketingCost(id);
      onDbUpdated(res.db);
      onShowToast('Catatan biaya akuisisi dihapus.');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal menghapus catatan biaya.');
    }
  };

  const handleSubmitSurvey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!survCompanyId) {
      onShowToast('Pilih pelanggan pengisi survei terlebih dahulu.');
      return;
    }
    try {
      const res = await apiClient.recordCustomerSurvey({
        companyId: survCompanyId,
        csatScore: survCsat,
        npsScore: survNps,
        cesScore: survCes,
        comment: survComment.trim(),
      });
      onDbUpdated(res.db);
      setSurvComment('');
      onShowToast('Hasil survei kepuasan (CSAT/NPS/CES) berhasil disimpan.');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal menyimpan survei.');
    }
  };

  const handleCreateComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!compCompanyId || !compDesc.trim()) {
      onShowToast('Pilih pelanggan dan isi detail keluhan.');
      return;
    }
    try {
      const res = await apiClient.createCustomerComplaint({
        companyId: compCompanyId,
        category: compCategory,
        description: compDesc.trim(),
      });
      onDbUpdated(res.db);
      setCompDesc('');
      onShowToast('Tiket keluhan pelanggan dicatat.');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal mencatat keluhan.');
    }
  };

  const handleUpdateComplaint = async (
    id: number,
    nextStatus: 'Terbuka' | 'Diproses' | 'Selesai'
  ) => {
    try {
      const res = await apiClient.updateCustomerComplaintStatus(id, nextStatus);
      onDbUpdated(res.db);
      onShowToast(`Status keluhan diperbarui ke ${nextStatus}.`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal memperbarui status keluhan.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Filters & Real Data Loggers */}
      <GlinCard variant="matte" t={t} className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold">Dashboard KPI Customer Relationship Management</h2>
            <p className={`text-[11px] ${t.textSec}`}>
              Periode: <strong>{suite.periodLabel}</strong> · Segmen:{' '}
              <strong>{suite.segmentLabel}</strong> · Pendapatan Terealisasi:{' '}
              <strong className="font-mono">{formatIdr(suite.realizedRevenueIdr)}</strong>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { k: 'all', l: 'Semua Periode' },
                { k: '30d', l: '30 Hari' },
                { k: '90d', l: '90 Hari' },
                { k: '1y', l: '1 Tahun' },
                { k: 'custom', l: 'Kustom' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.k}
                type="button"
                onClick={() => setPeriod(opt.k)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border whitespace-nowrap ${
                  period === opt.k
                    ? 'bg-[#9A6B3F] text-[#FAF8F4] border-[#9A6B3F]'
                    : `${t.border} ${t.surfaceVar}`
                }`}
              >
                {opt.l}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={segment}
              onChange={(e) =>
                setSegment(e.target.value as 'ALL' | LoyaltyTier | CustomerSource)
              }
              aria-label="Filter Segmen KPI"
              className={`px-3 py-1.5 rounded-xl border ${t.border} ${t.inputBg}`}
            >
              <option value="ALL">Semua Segmen &amp; Sumber</option>
              <optgroup label="Tingkat Loyalitas">
                <option value="Platinum">Tier Platinum</option>
                <option value="Gold">Tier Gold</option>
                <option value="Silver">Tier Silver</option>
                <option value="Bronze">Tier Bronze</option>
              </optgroup>
              <optgroup label="Sumber Customer">
                {CUSTOMER_SOURCES.map((src) => (
                  <option key={src} value={src}>
                    Sumber: {src}
                  </option>
                ))}
              </optgroup>
            </select>

            {period === 'custom' && (
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                />
                <span className={t.textSec}>s/d</span>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {isAdmin && (
              <button
                type="button"
                onClick={() =>
                  setActiveEntryDrawer((v) => (v === 'cac' ? null : 'cac'))
                }
                className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1 ${
                  activeEntryDrawer === 'cac'
                    ? 'bg-[#9A6B3F] text-[#FAF8F4] border-[#9A6B3F]'
                    : `${t.border} ${t.surfaceVar}`
                }`}
              >
                <DollarSign className="w-3.5 h-3.5" />
                Input Biaya CAC
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                setActiveEntryDrawer((v) => (v === 'survey' ? null : 'survey'))
              }
              className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1 ${
                activeEntryDrawer === 'survey'
                  ? 'bg-[#9A6B3F] text-[#FAF8F4] border-[#9A6B3F]'
                  : `${t.border} ${t.surfaceVar}`
              }`}
            >
              <Smile className="w-3.5 h-3.5" />
              Input Survei CSAT/NPS
            </button>
            <button
              type="button"
              onClick={() =>
                setActiveEntryDrawer((v) => (v === 'complaint' ? null : 'complaint'))
              }
              className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1 ${
                activeEntryDrawer === 'complaint'
                  ? 'bg-[#9A6B3F] text-[#FAF8F4] border-[#9A6B3F]'
                  : `${t.border} ${t.surfaceVar}`
              }`}
            >
              <MessageSquareWarning className="w-3.5 h-3.5" />
              Keluhan ({(db.customerComplaints || []).length})
            </button>
          </div>
        </div>

        {/* Operational Input Drawers */}
        {activeEntryDrawer === 'cac' && isAdmin && (
          <div className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} space-y-2.5 text-xs`}>
            <p className="font-extrabold">Catat Biaya Pemasaran &amp; Akuisisi (Untuk Perhitungan CAC Riil)</p>
            <form onSubmit={handleAddMarketingCost} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
              <select
                value={cacChannel}
                onChange={(e) => setCacChannel(e.target.value as CustomerSource)}
                className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
              >
                {CUSTOMER_SOURCES.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
              <input
                value={cacCampaign}
                onChange={(e) => setCacCampaign(e.target.value)}
                placeholder="Nama Kampanye"
                className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
              />
              <input
                type="date"
                value={cacDate}
                onChange={(e) => setCacDate(e.target.value)}
                className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
              />
              <input
                value={cacAmountText}
                onChange={(e) => setCacAmountText(e.target.value.replace(/\D/g, ''))}
                placeholder="Nominal (IDR)"
                className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
              />
              <button type="submit" className="py-1.5 px-3 rounded-lg bg-[#9A6B3F] text-[#FAF8F4] font-bold">
                Simpan Biaya
              </button>
            </form>
            {(db.marketingCosts || []).length > 0 && (
              <div className="space-y-1 max-h-36 overflow-y-auto">
                {(db.marketingCosts || []).map((mc) => (
                  <div key={mc.id} className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg ${t.surface} text-[11px]`}>
                    <span>
                      <strong>{mc.channel}</strong> {mc.campaignName ? `· ${mc.campaignName}` : ''} ·{' '}
                      <span className="font-mono">{mc.periodDate}</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold">{formatIdr(mc.amountIdr)}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteCost(mc.id)}
                        className="text-red-600 hover:opacity-80"
                        aria-label="Hapus Biaya"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeEntryDrawer === 'survey' && (
          <form onSubmit={handleSubmitSurvey} className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} space-y-2.5 text-xs`}>
            <p className="font-extrabold">Input Respons Survei Kepuasan Pelanggan (CSAT · NPS · CES)</p>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <select
                value={survCompanyId}
                onChange={(e) => setSurvCompanyId(Number(e.target.value))}
                className={`sm:col-span-2 px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
              >
                {activeCompanies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.ptName}
                  </option>
                ))}
              </select>
              <label className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg border border-black/10 dark:border-white/10">
                <span>CSAT (1-5)</span>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={survCsat}
                  onChange={(e) => setSurvCsat(Math.min(5, Math.max(1, Number(e.target.value) || 1)))}
                  className={`w-14 px-2 py-1 rounded border ${t.border} ${t.inputBg} font-mono text-center`}
                />
              </label>
              <label className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg border border-black/10 dark:border-white/10">
                <span>NPS (0-10)</span>
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={survNps}
                  onChange={(e) => setSurvNps(Math.min(10, Math.max(0, Number(e.target.value) || 0)))}
                  className={`w-14 px-2 py-1 rounded border ${t.border} ${t.inputBg} font-mono text-center`}
                />
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <label className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg border border-black/10 dark:border-white/10">
                <span>CES (1-5)</span>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={survCes}
                  onChange={(e) => setSurvCes(Math.min(5, Math.max(1, Number(e.target.value) || 1)))}
                  className={`w-14 px-2 py-1 rounded border ${t.border} ${t.inputBg} font-mono text-center`}
                />
              </label>
              <input
                value={survComment}
                onChange={(e) => setSurvComment(e.target.value)}
                placeholder="Masukan / komentar pelanggan"
                className={`sm:col-span-2 px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
              />
              <button type="submit" className="py-1.5 px-3 rounded-lg bg-[#9A6B3F] text-[#FAF8F4] font-bold">
                Simpan Survei
              </button>
            </div>
          </form>
        )}

        {activeEntryDrawer === 'complaint' && (
          <div className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} space-y-2.5 text-xs`}>
            <p className="font-extrabold">Tiket Keluhan Pelanggan &amp; Pelacakan Waktu Penyelesaian</p>
            <form onSubmit={handleCreateComplaint} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <select
                value={compCompanyId}
                onChange={(e) => setCompCompanyId(Number(e.target.value))}
                className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
              >
                {activeCompanies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.ptName}
                  </option>
                ))}
              </select>
              <select
                value={compCategory}
                onChange={(e) => setCompCategory(e.target.value)}
                className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
              >
                <option value="Keterlambatan Pengiriman">Keterlambatan Pengiriman</option>
                <option value="Kualitas Material / Furnitur">Kualitas Material / Furnitur</option>
                <option value="Pemasangan & Finishing">Pemasangan &amp; Finishing</option>
                <option value="Administrasi & Penagihan">Administrasi &amp; Penagihan</option>
              </select>
              <input
                value={compDesc}
                onChange={(e) => setCompDesc(e.target.value)}
                placeholder="Detail keluhan pelanggan..."
                className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
              />
              <button type="submit" className="py-1.5 px-3 rounded-lg bg-[#9A6B3F] text-[#FAF8F4] font-bold">
                Catat Keluhan
              </button>
            </form>
            {(db.customerComplaints || []).length > 0 && (
              <div className="space-y-1.5 max-h-44 overflow-y-auto">
                {(db.customerComplaints || []).map((c) => (
                  <div key={c.id} className={`p-2 rounded-lg ${t.surface} flex flex-wrap items-center justify-between gap-2 text-[11px]`}>
                    <div>
                      <span className={`font-mono font-bold ${t.primary}`}>{c.ticketCode}</span> ·{' '}
                      <strong>{c.ptName}</strong> · {c.category}
                      <p className={`text-[10.5px] ${t.textSec}`}>{c.description}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      {(['Terbuka', 'Diproses', 'Selesai'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleUpdateComplaint(c.id, st)}
                          className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${
                            c.status === st
                              ? 'bg-[#9A6B3F] text-[#FAF8F4] border-[#9A6B3F]'
                              : `${t.border} ${t.surfaceVar}`
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </GlinCard>

      {/* 8 Priority CRM KPIs */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-extrabold uppercase tracking-wider">
            8 KPI Prioritas CRM (Klik Kartu untuk Rumus &amp; Sumber Data)
          </h3>
          <span className={`text-[10.5px] ${t.textSec}`}>
            Tidak ada angka buatan — tampil &ldquo;Belum ada data&rdquo; jika belum tersedia
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {suite.priorityKpis.map((kpi) => {
            const isSel = inspectedMetric?.key === kpi.key;
            return (
              <button
                key={kpi.key}
                type="button"
                onClick={() => setSelectedMetricKey(kpi.key)}
                className={`text-left p-3.5 rounded-2xl border transition-all ${
                  isSel
                    ? 'border-[#9A6B3F] bg-[#9A6B3F]/8'
                    : `${t.border} ${t.surface} hover:border-[#9A6B3F]/60`
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className={`text-[10.5px] font-semibold ${t.textSec}`}>{kpi.label}</span>
                  <Info className={`w-3.5 h-3.5 shrink-0 ${t.textSec}`} />
                </div>
                <p className="text-base font-extrabold font-mono tabular-nums mt-1.5">
                  {kpi.displayValue}
                </p>
                <div className="flex items-center justify-between gap-1 mt-1 text-[10px]">
                  <span className={t.textSec}>n = {kpi.sampleSize}</span>
                  <span className="font-mono truncate">{kpi.deltaLabel}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Transparency Inspector Card */}
      {inspectedMetric && (
        <GlinCard variant="matte" t={t} className="p-4 space-y-1.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-extrabold">
              Detail Metodologi: {inspectedMetric.label} ({inspectedMetric.displayValue})
            </span>
            <span className={`font-mono text-[10.5px] ${t.primary}`}>
              Pilar {inspectedMetric.pillar} · Sampel n = {inspectedMetric.sampleSize}
            </span>
          </div>
          <p className={`text-[11px] ${t.textSec}`}>
            <strong>Rumus:</strong> {inspectedMetric.formula}
          </p>
          <p className={`text-[11px] ${t.textSec}`}>
            <strong>Sumber Data &amp; Periode:</strong> {inspectedMetric.dataSource} ·{' '}
            {inspectedMetric.periodLabel}
          </p>
          <p className={`text-[11px] ${t.textSec}`}>
            <strong>Definisi Pelanggan Aktif:</strong> {inspectedMetric.activeDefinition}
          </p>
          {inspectedMetric.limitationNote && (
            <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
              Catatan Transparansi: {inspectedMetric.limitationNote}
            </p>
          )}
        </GlinCard>
      )}

      {/* Charts + Source Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <GlinCard variant="matte" t={t} className="lg:col-span-6 p-4 space-y-3">
          <h3 className="text-xs font-extrabold flex items-center gap-1.5">
            <BarChart3 className={`w-4 h-4 ${t.primary}`} />
            Tren Transaksi &amp; Akuisisi Pelanggan Baru
          </h3>
          <TremorLineChart
            t={t}
            data={trendLineData}
            selectedIndex={selectedChartIdx}
            onSelectPoint={(idx) => setSelectedChartIdx((prev) => (prev === idx ? null : idx))}
            primaryLabel="Transaksi Berhasil"
            secondaryLabel="Pelanggan Baru"
            secondaryDashed
          />
        </GlinCard>

        <GlinCard variant="matte" t={t} className="lg:col-span-6 p-4 space-y-3">
          <h3 className="text-xs font-extrabold">Pendapatan Terealisasi per Sub-Periode</h3>
          <TremorBarChart
            t={t}
            data={revenueBarData}
            selectedIndex={selectedChartIdx}
            onSelectBar={(idx) => setSelectedChartIdx((prev) => (prev === idx ? null : idx))}
            primaryLabel="Pendapatan Net (IDR)"
          />
        </GlinCard>
      </div>

      {/* 5 Pillars Tabbed Breakdown + Source Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <GlinCard variant="matte" t={t} className="lg:col-span-8 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold flex items-center gap-1.5">
              <ClipboardList className={`w-4 h-4 ${t.primary}`} />
              5 Pilar KPI CRM
            </h3>
            <div className="flex flex-wrap gap-1">
              {(
                [
                  { k: 'acquisition', l: 'Acquisition' },
                  { k: 'retention', l: 'Retention' },
                  { k: 'loyalty', l: 'Loyalty' },
                  { k: 'engagement', l: 'Engagement' },
                  { k: 'satisfaction', l: 'Satisfaction' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.k}
                  type="button"
                  onClick={() => setActivePillar(tab.k)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                    activePillar === tab.k
                      ? 'bg-[#9A6B3F] text-[#FAF8F4] border-[#9A6B3F]'
                      : `${t.border} ${t.surfaceVar}`
                  }`}
                >
                  {tab.l}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            {suite.pillars[activePillar].map((m) => (
              <div
                key={m.key}
                onClick={() => setSelectedMetricKey(m.key)}
                className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} cursor-pointer hover:border-[#9A6B3F]/60 flex flex-wrap items-center justify-between gap-2 text-xs`}
              >
                <div className="space-y-0.5 max-w-xl">
                  <p className="font-bold">{m.label}</p>
                  <p className={`text-[10.5px] ${t.textSec}`}>
                    Rumus: {m.formula} · Sumber: {m.dataSource}
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <p className="text-sm font-extrabold">{m.displayValue}</p>
                  <p className={`text-[10px] ${t.textSec}`}>
                    Periode lalu: {m.prevDisplayValue} · n={m.sampleSize}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </GlinCard>

        <GlinCard variant="matte" t={t} className="lg:col-span-4 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold">Pelanggan per Sumber</h3>
            {!isAdmin && (
              <span className={`text-[10px] inline-flex items-center gap-1 ${t.textSec}`}>
                <Lock className="w-3 h-3" />
                CAC hanya Admin
              </span>
            )}
          </div>
          <BreakdownProgressBars
            t={t}
            items={sourceBars}
            emptyMessage="Belum ada sumber customer yang tercatat."
          />
        </GlinCard>
      </div>
    </div>
  );
}
