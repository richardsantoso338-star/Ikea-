import React, { useMemo, useState } from 'react';
import {
  Award,
  BadgePercent,
  CheckCircle2,
  Gift,
  History,
  Lock,
  Search,
  Settings2,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  LoyaltyConfig,
  LoyaltyTier,
  MagnumCrmDatabase,
  ThemeTokens,
} from '../types/crm';
import { DEFAULT_LOYALTY_CONFIG, formatIdr } from '../data/seedData';
import { apiClient } from '../utils/apiClient';
import {
  computeCustomerLoyaltyProfiles,
  CustomerLoyaltyProfile,
} from '../utils/crmKpiEngine';
import { GlinCard } from './GlinUiPrimitives';
import { TremorDonutChart } from './TremorCharts';

interface CrmLoyaltyModuleProps {
  t: ThemeTokens;
  db: MagnumCrmDatabase;
  isAdmin: boolean;
  onDbUpdated: (nextDb: MagnumCrmDatabase) => void;
  onShowToast: (msg: string) => void;
}

const TIER_COLORS: Record<LoyaltyTier, string> = {
  Platinum: '#24211D',
  Gold: '#9A6B3F',
  Silver: '#8E887E',
  Bronze: '#C59B6D',
};

const PAGE_SIZE = 10;

export default function CrmLoyaltyModule({
  t,
  db,
  isAdmin,
  onDbUpdated,
  onShowToast,
}: CrmLoyaltyModuleProps) {
  const profiles = useMemo(() => computeCustomerLoyaltyProfiles(db), [db]);
  const config: LoyaltyConfig = db.loyaltyConfig || DEFAULT_LOYALTY_CONFIG;

  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<'ALL' | LoyaltyTier | 'INACTIVE'>('ALL');
  const [selectedSlice, setSelectedSlice] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const [showConfigPanel, setShowConfigPanel] = useState(false);
  const [draftConfig, setDraftConfig] = useState<LoyaltyConfig>(config);
  const [configSaving, setConfigSaving] = useState(false);

  const [historyProfile, setHistoryProfile] = useState<CustomerLoyaltyProfile | null>(null);

  // Coupon / Reward Issue Form (Admin)
  const [showCouponForm, setShowCouponForm] = useState(false);
  const [couponCompanyId, setCouponCompanyId] = useState<number>(profiles[0]?.companyId || 0);
  const [couponCode, setCouponCode] = useState('');
  const [couponTitle, setCouponTitle] = useState('');
  const [couponKind, setCouponKind] = useState<'discount' | 'reward'>('discount');
  const [couponDiscountPct, setCouponDiscountPct] = useState<number>(15);
  const [couponBusy, setCouponBusy] = useState(false);

  // Inline redeem order input state
  const [redeemingCouponId, setRedeemingCouponId] = useState<number | null>(null);
  const [redeemOrderNum, setRedeemOrderNum] = useState('');

  const summary = useMemo(() => {
    const counts: Record<LoyaltyTier, number> = {
      Platinum: 0,
      Gold: 0,
      Silver: 0,
      Bronze: 0,
    };
    let scoreSum = 0;
    let inactiveCount = 0;
    let eligibleCount = 0;
    let buyersCount = 0;
    let clvSum = 0;

    for (const p of profiles) {
      counts[p.tier] += 1;
      scoreSum += p.loyaltyScore;
      if (p.potentiallyInactive) inactiveCount += 1;
      if (p.eligibleForPromoRecommendation) eligibleCount += 1;
      if (p.ordersCount > 0) {
        buyersCount += 1;
        clvSum += p.historicalClvIdr;
      }
    }

    const coupons = db.couponRedemptions || [];
    const discCoupons = coupons.filter((c) => c.kind === 'discount');
    const rewCoupons = coupons.filter((c) => c.kind === 'reward');
    const discRedempPct =
      discCoupons.length > 0
        ? (discCoupons.filter((c) => c.status === 'Digunakan').length / discCoupons.length) * 100
        : null;
    const rewRedempPct =
      rewCoupons.length > 0
        ? (rewCoupons.filter((c) => c.status === 'Digunakan').length / rewCoupons.length) * 100
        : null;

    return {
      counts,
      avgScore: profiles.length > 0 ? scoreSum / profiles.length : null,
      avgClv: buyersCount > 0 ? clvSum / buyersCount : null,
      inactiveCount,
      eligibleCount,
      discRedempPct,
      rewRedempPct,
    };
  }, [profiles, db.couponRedemptions]);

  const filteredProfiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return profiles
      .filter((p) => {
        if (tierFilter === 'INACTIVE' && !p.potentiallyInactive) return false;
        if (
          tierFilter !== 'ALL' &&
          tierFilter !== 'INACTIVE' &&
          p.tier !== tierFilter
        ) {
          return false;
        }
        if (selectedSlice && p.tier !== selectedSlice) return false;
        if (!q) return true;
        return (
          p.ptName.toLowerCase().includes(q) ||
          p.brandName.toLowerCase().includes(q) ||
          p.city.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.loyaltyScore - a.loyaltyScore || b.totalNetSpendIdr - a.totalNetSpendIdr);
  }, [profiles, search, tierFilter, selectedSlice]);

  const totalPages = Math.max(1, Math.ceil(filteredProfiles.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedProfiles = useMemo(
    () => filteredProfiles.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredProfiles, safePage]
  );

  const donutSlices = useMemo(
    () =>
      (['Platinum', 'Gold', 'Silver', 'Bronze'] as LoyaltyTier[]).map((tier) => ({
        key: tier,
        label: tier,
        value: summary.counts[tier],
        color: TIER_COLORS[tier],
      })),
    [summary.counts]
  );

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const sumW =
      Number(draftConfig.recencyWeight) +
      Number(draftConfig.frequencyWeight) +
      Number(draftConfig.monetaryWeight);
    if (sumW !== 100) {
      onShowToast('Total bobot Recency + Frequency + Monetary harus tepat 100%.');
      return;
    }
    setConfigSaving(true);
    try {
      const res = await apiClient.updateLoyaltyConfig(draftConfig);
      onDbUpdated(res.db);
      setShowConfigPanel(false);
      onShowToast('Aturan loyalitas, bobot RFM, & kebijakan diskon Gold diperbarui.');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal menyimpan konfigurasi loyalitas.');
    } finally {
      setConfigSaving(false);
    }
  };

  const handleToggleGold15Approval = async (profile: CustomerLoyaltyProfile) => {
    const nextApprove = !profile.approvedGoldDiscount15;
    try {
      const res = await apiClient.approveGoldDiscount(profile.companyId, nextApprove);
      onDbUpdated(res.db);
      onShowToast(
        nextApprove
          ? `Diskon khusus 15% Gold disetujui untuk ${profile.ptName}.`
          : `Persetujuan diskon 15% Gold untuk ${profile.ptName} dicabut.`
      );
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal memproses persetujuan diskon Gold.');
    }
  };

  const handleIssueCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCompanyId || !couponCode.trim() || !couponTitle.trim()) {
      onShowToast('Pilih pelanggan, isi kode kupon, dan judul reward/diskon.');
      return;
    }
    const targetProfile = profiles.find((p) => p.companyId === couponCompanyId);
    setCouponBusy(true);
    try {
      const res = await apiClient.issueCoupon({
        code: couponCode.trim().toUpperCase(),
        title: couponTitle.trim(),
        kind: couponKind,
        targetTier: targetProfile?.tier || 'ALL',
        companyId: couponCompanyId,
        discountPercent: couponKind === 'discount' ? couponDiscountPct : 0,
      });
      onDbUpdated(res.db);
      setCouponCode('');
      setCouponTitle('');
      setShowCouponForm(false);
      onShowToast('Kupon/reward berhasil diterbitkan ke akun pelanggan.');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal menerbitkan kupon.');
    } finally {
      setCouponBusy(false);
    }
  };

  const handleRedeemCoupon = async (couponId: number) => {
    try {
      const res = await apiClient.redeemCoupon(couponId, redeemOrderNum.trim() || undefined);
      onDbUpdated(res.db);
      setRedeemingCouponId(null);
      setRedeemOrderNum('');
      onShowToast('Penggunaan kupon / reward berhasil dicatat.');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal mencatat penggunaan kupon.');
    }
  };

  return (
    <div className="space-y-4">
      {/* KPI Header */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <GlinCard variant="matte" t={t} className="p-3.5">
          <p className={`text-[10.5px] font-semibold ${t.textSec}`}>Customer Loyalty Score</p>
          <p className="text-lg font-extrabold font-mono tabular-nums mt-1">
            {summary.avgScore === null ? 'Belum ada data' : `${summary.avgScore.toFixed(1)} / 100`}
          </p>
          <p className={`text-[10px] mt-0.5 ${t.textSec}`}>
            RFM ({config.recencyWeight}/{config.frequencyWeight}/{config.monetaryWeight})
          </p>
        </GlinCard>

        <GlinCard variant="matte" t={t} className="p-3.5">
          <p className={`text-[10.5px] font-semibold ${t.textSec}`}>Estimasi CLV Historis</p>
          <p className={`text-base font-extrabold font-mono tabular-nums mt-1 ${t.primary}`}>
            {summary.avgClv === null ? 'Belum ada data' : formatIdr(Math.round(summary.avgClv))}
          </p>
          <p className={`text-[10px] mt-0.5 ${t.textSec}`}>Terpisah dari kas terealisasi</p>
        </GlinCard>

        <GlinCard variant="matte" t={t} className="p-3.5">
          <p className={`text-[10.5px] font-semibold ${t.textSec}`}>Berpotensi Tidak Aktif</p>
          <p className="text-lg font-extrabold font-mono tabular-nums mt-1 text-amber-700 dark:text-amber-400">
            {summary.inactiveCount}
          </p>
          <p className={`text-[10px] mt-0.5 ${t.textSec}`}>
            Siklus furnitur {config.furnitureInactivityCycleDays} hari
          </p>
        </GlinCard>

        <GlinCard variant="matte" t={t} className="p-3.5">
          <p className={`text-[10.5px] font-semibold ${t.textSec}`}>Discount Redemption</p>
          <p className="text-lg font-extrabold font-mono tabular-nums mt-1">
            {summary.discRedempPct === null
              ? 'Belum ada data'
              : `${summary.discRedempPct.toFixed(1)}%`}
          </p>
          <p className={`text-[10px] mt-0.5 ${t.textSec}`}>Kupon diskon digunakan</p>
        </GlinCard>

        <GlinCard variant="matte" t={t} className="p-3.5 col-span-2 lg:col-span-1">
          <p className={`text-[10.5px] font-semibold ${t.textSec}`}>Reward Redemption</p>
          <p className="text-lg font-extrabold font-mono tabular-nums mt-1">
            {summary.rewRedempPct === null
              ? 'Belum ada data'
              : `${summary.rewRedempPct.toFixed(1)}%`}
          </p>
          <p className={`text-[10px] mt-0.5 ${t.textSec}`}>Reward loyalti diklaim</p>
        </GlinCard>
      </div>

      {/* Distribution + Business Rules / Admin Config */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <GlinCard variant="matte" t={t} className="lg:col-span-5 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold flex items-center gap-1.5">
              <Award className={`w-4 h-4 ${t.primary}`} />
              Distribusi Tier Loyalitas
            </h3>
            {selectedSlice && (
              <button
                type="button"
                onClick={() => setSelectedSlice(null)}
                className={`text-[10.5px] font-bold ${t.primary}`}
              >
                Reset Pilihan
              </button>
            )}
          </div>
          <TremorDonutChart
            t={t}
            slices={donutSlices}
            centerLabel="Total Entitas"
            centerValue={String(profiles.length)}
            selectedKey={selectedSlice}
            onSelectSlice={(key) => {
              setSelectedSlice((prev) => (prev === key ? null : key));
              setPage(1);
            }}
          />
        </GlinCard>

        <GlinCard variant="matte" t={t} className="lg:col-span-7 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-extrabold flex items-center gap-1.5">
                <ShieldCheck className={`w-4 h-4 ${t.primary}`} />
                Aturan Benefit Tier &amp; Diskon Khusus Gold 15%
              </h3>
              <p className={`text-[10.5px] ${t.textSec}`}>
                Diskon tidak pernah diterapkan otomatis tanpa aturan bisnis aktif dan persetujuan Admin.
              </p>
            </div>
            {isAdmin ? (
              <button
                type="button"
                onClick={() => {
                  setDraftConfig(config);
                  setShowConfigPanel((v) => !v);
                }}
                className="px-3 py-1.5 rounded-xl bg-[#9A6B3F] text-[#FAF8F4] text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Settings2 className="w-3.5 h-3.5" />
                {showConfigPanel ? 'Tutup Pengaturan' : 'Atur Aturan & Benefit'}
              </button>
            ) : (
              <span className={`inline-flex items-center gap-1 text-[10.5px] ${t.textSec}`}>
                <Lock className="w-3.5 h-3.5" />
                Khusus Admin untuk ubah aturan
              </span>
            )}
          </div>

          <div
            className={`p-2.5 rounded-xl border text-[11px] flex items-center justify-between gap-2 ${
              config.gold15DiscountEnabledByAdmin
                ? 'border-emerald-600/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                : `${t.border} ${t.surfaceVar} ${t.textSec}`
            }`}
          >
            <span>
              Aturan Diskon 15% Pelanggan Gold:{' '}
              <strong>
                {config.gold15DiscountEnabledByAdmin
                  ? 'Aktif (Menunggu Persetujuan Admin per Pelanggan)'
                  : 'Nonaktif'}
              </strong>
            </span>
            <span className="font-mono text-[10px]">
              Siklus: {config.furnitureInactivityCycleDays} hari
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {config.tierRules.map((rule) => (
              <div key={rule.tier} className={`p-2.5 rounded-xl border ${t.border} ${t.surfaceVar} space-y-1`}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold">{rule.tier}</span>
                  <span className={`text-[10px] font-mono ${t.primary}`}>
                    Skor &ge; {rule.minScore} · Maks {rule.defaultDiscountPercent}%
                  </span>
                </div>
                <p className={`text-[10.5px] ${t.textSec}`}>{rule.benefitSummary}</p>
              </div>
            ))}
          </div>

          {isAdmin && showConfigPanel && (
            <form onSubmit={handleSaveConfig} className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} space-y-3 text-xs`}>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <label className="space-y-1">
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>Bobot Recency (%)</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={draftConfig.recencyWeight}
                    onChange={(e) =>
                      setDraftConfig((c) => ({ ...c, recencyWeight: Number(e.target.value) || 0 }))
                    }
                    className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                  />
                </label>
                <label className="space-y-1">
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>Bobot Frequency (%)</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={draftConfig.frequencyWeight}
                    onChange={(e) =>
                      setDraftConfig((c) => ({ ...c, frequencyWeight: Number(e.target.value) || 0 }))
                    }
                    className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                  />
                </label>
                <label className="space-y-1">
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>Bobot Monetary (%)</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={draftConfig.monetaryWeight}
                    onChange={(e) =>
                      setDraftConfig((c) => ({ ...c, monetaryWeight: Number(e.target.value) || 0 }))
                    }
                    className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                  />
                </label>
                <label className="space-y-1">
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>Siklus Furnitur (hari)</span>
                  <input
                    type="number"
                    min={60}
                    max={730}
                    value={draftConfig.furnitureInactivityCycleDays}
                    onChange={(e) =>
                      setDraftConfig((c) => ({
                        ...c,
                        furnitureInactivityCycleDays: Math.max(60, Number(e.target.value) || 180),
                      }))
                    }
                    className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                  />
                </label>
              </div>

              <label className="flex items-center gap-2 cursor-pointer font-semibold">
                <input
                  type="checkbox"
                  checked={draftConfig.gold15DiscountEnabledByAdmin}
                  onChange={(e) =>
                    setDraftConfig((c) => ({
                      ...c,
                      gold15DiscountEnabledByAdmin: e.target.checked,
                    }))
                  }
                  className="accent-[#9A6B3F]"
                />
                <span>
                  Izinkan diskon khusus 15% untuk pelanggan Gold (tetap memerlukan klik persetujuan Admin per pelanggan)
                </span>
              </label>

              <div className="space-y-2">
                {draftConfig.tierRules.map((rule, idx) => (
                  <div key={rule.tier} className="grid grid-cols-12 gap-1.5 items-center">
                    <span className="col-span-2 font-bold">{rule.tier}</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={rule.minScore}
                      onChange={(e) =>
                        setDraftConfig((c) => ({
                          ...c,
                          tierRules: c.tierRules.map((r, i) =>
                            i === idx ? { ...r, minScore: Number(e.target.value) || 0 } : r
                          ),
                        }))
                      }
                      aria-label={`Min skor ${rule.tier}`}
                      className={`col-span-2 px-2 py-1 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                    />
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={rule.defaultDiscountPercent}
                      onChange={(e) =>
                        setDraftConfig((c) => ({
                          ...c,
                          tierRules: c.tierRules.map((r, i) =>
                            i === idx
                              ? { ...r, defaultDiscountPercent: Number(e.target.value) || 0 }
                              : r
                          ),
                        }))
                      }
                      aria-label={`Diskon standar ${rule.tier}`}
                      className={`col-span-2 px-2 py-1 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                    />
                    <input
                      value={rule.benefitSummary}
                      onChange={(e) =>
                        setDraftConfig((c) => ({
                          ...c,
                          tierRules: c.tierRules.map((r, i) =>
                            i === idx ? { ...r, benefitSummary: e.target.value } : r
                          ),
                        }))
                      }
                      aria-label={`Benefit ${rule.tier}`}
                      className={`col-span-6 px-2 py-1 rounded-lg border ${t.border} ${t.inputBg}`}
                    />
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={configSaving}
                className="px-4 py-2 rounded-xl bg-[#9A6B3F] text-[#FAF8F4] font-extrabold disabled:opacity-50"
              >
                {configSaving ? 'Menyimpan...' : 'Simpan Konfigurasi Loyalitas'}
              </button>
            </form>
          )}
        </GlinCard>
      </div>

      {/* Customer Loyalty Table */}
      <GlinCard variant="matte" t={t} className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-extrabold">Pemeringkatan Pelanggan RFM &amp; Persetujuan Diskon</h3>
            <p className={`text-[10.5px] ${t.textSec}`}>
              {summary.eligibleCount} pelanggan memenuhi rekomendasi promo · Klik riwayat untuk melihat seluruh transaksi.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="relative">
              <Search className={`w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 ${t.textSec}`} />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari PT atau kota..."
                className={`pl-8 pr-3 py-1.5 rounded-xl border ${t.border} ${t.inputBg} text-xs`}
              />
            </div>
            {(
              [
                { k: 'ALL', l: 'Semua' },
                { k: 'Platinum', l: 'Platinum' },
                { k: 'Gold', l: 'Gold' },
                { k: 'Silver', l: 'Silver' },
                { k: 'Bronze', l: 'Bronze' },
                { k: 'INACTIVE', l: 'Berpotensi Pasif' },
              ] as const
            ).map((btn) => (
              <button
                key={btn.k}
                type="button"
                onClick={() => {
                  setTierFilter(btn.k);
                  setPage(1);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border whitespace-nowrap ${
                  tierFilter === btn.k
                    ? 'bg-[#9A6B3F] text-[#FAF8F4] border-[#9A6B3F]'
                    : `${t.border} ${t.surfaceVar}`
                }`}
              >
                {btn.l}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className={`border-b ${t.border} text-[10.5px] ${t.textSec}`}>
                <th className="py-2 pr-3 font-bold">Pelanggan</th>
                <th className="py-2 px-2 font-bold">Tier &amp; Skor RFM</th>
                <th className="py-2 px-2 font-bold text-right">Order</th>
                <th className="py-2 px-2 font-bold text-right">Total Belanja</th>
                <th className="py-2 px-2 font-bold text-right">Jarak Terakhir</th>
                <th className="py-2 px-2 font-bold">Rekomendasi Promo</th>
                <th className="py-2 pl-2 font-bold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5 dark:divide-white/5">
              {pagedProfiles.map((p) => (
                <tr key={p.companyId} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                  <td className="py-2.5 pr-3">
                    <p className="font-bold">{p.ptName}</p>
                    <p className={`text-[10px] ${t.textSec}`}>
                      {p.city} · {p.customerSource}
                    </p>
                  </td>
                  <td className="py-2.5 px-2">
                    <span className="font-extrabold">{p.tier}</span>
                    <span className={`block text-[10px] font-mono tabular-nums ${t.textSec}`}>
                      Skor {p.loyaltyScore} (R:{p.recencyScore} F:{p.frequencyScore} M:{p.monetaryScore})
                    </span>
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums font-bold">
                    {p.ordersCount}x
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                    <span className="font-bold">{formatIdr(p.totalNetSpendIdr)}</span>
                    <span className={`block text-[10px] ${t.textSec}`}>
                      CLV est: {formatIdr(p.historicalClvIdr)}
                    </span>
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                    {p.daysSinceLastOrder === null ? 'Belum ada data' : `${p.daysSinceLastOrder} hari`}
                    {p.potentiallyInactive && (
                      <span className="block text-[10px] font-bold text-amber-700 dark:text-amber-400">
                        Perlu reaktivasi
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-2 max-w-[230px]">
                    <p className={`text-[10.5px] leading-snug ${t.textSec}`}>
                      {p.recommendationReason}
                    </p>
                    {p.approvedGoldDiscount15 && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
                        <CheckCircle2 className="w-3 h-3" />
                        Diskon Gold 15% Disetujui ({p.approvedGoldDiscountBy || '@admin'})
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 pl-2 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setHistoryProfile(p)}
                        className={`px-2.5 py-1 rounded-lg border ${t.border} ${t.surfaceVar} text-[10.5px] font-semibold inline-flex items-center gap-1 whitespace-nowrap`}
                      >
                        <History className="w-3 h-3" />
                        Riwayat
                      </button>
                      {isAdmin && p.tier === 'Gold' && (
                        <button
                          type="button"
                          onClick={() => handleToggleGold15Approval(p)}
                          className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold inline-flex items-center gap-1 whitespace-nowrap ${
                            p.approvedGoldDiscount15
                              ? 'border border-red-500/40 text-red-700 dark:text-red-400'
                              : 'bg-[#9A6B3F] text-[#FAF8F4]'
                          }`}
                        >
                          <BadgePercent className="w-3 h-3" />
                          {p.approvedGoldDiscount15 ? 'Cabut 15%' : 'Setujui 15%'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-2 text-[11px]">
            <span className={`font-mono tabular-nums ${t.textSec}`}>
              Halaman {safePage} dari {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className={`px-3 py-1 rounded-lg border ${t.border} ${t.surfaceVar} disabled:opacity-40 font-semibold`}
              >
                Sebelumnya
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className={`px-3 py-1 rounded-lg border ${t.border} ${t.surfaceVar} disabled:opacity-40 font-semibold`}
              >
                Berikutnya
              </button>
            </div>
          </div>
        )}
      </GlinCard>

      {/* Coupon & Reward Tracking */}
      <GlinCard variant="matte" t={t} className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-extrabold flex items-center gap-1.5">
              <Gift className={`w-4 h-4 ${t.primary}`} />
              Catatan Penerbitan &amp; Penukaran Reward / Kupon Diskon
            </h3>
            <p className={`text-[10.5px] ${t.textSec}`}>
              Pantau tingkat penukaran diskon dan reward nyata yang diterbitkan Admin.
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowCouponForm((v) => !v)}
              className="px-3 py-1.5 rounded-xl bg-[#9A6B3F] text-[#FAF8F4] text-[11px] font-bold whitespace-nowrap shrink-0"
            >
              {showCouponForm ? 'Tutup Form' : '+ Terbitkan Kupon / Reward'}
            </button>
          )}
        </div>

        {isAdmin && showCouponForm && (
          <form onSubmit={handleIssueCoupon} className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} grid grid-cols-1 sm:grid-cols-5 gap-2 text-xs`}>
            <select
              value={couponCompanyId}
              onChange={(e) => setCouponCompanyId(Number(e.target.value))}
              className={`sm:col-span-2 px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
            >
              {profiles.map((p) => (
                <option key={p.companyId} value={p.companyId}>
                  {p.ptName} ({p.tier})
                </option>
              ))}
            </select>
            <input
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              placeholder="Kode (cth: GOLD15-Q4)"
              className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
            />
            <input
              value={couponTitle}
              onChange={(e) => setCouponTitle(e.target.value)}
              placeholder="Judul diskon / reward"
              className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
            />
            <div className="flex gap-1.5">
              <select
                value={couponKind}
                onChange={(e) => setCouponKind(e.target.value as 'discount' | 'reward')}
                className={`px-2 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
              >
                <option value="discount">Diskon</option>
                <option value="reward">Reward</option>
              </select>
              {couponKind === 'discount' && (
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={couponDiscountPct}
                  onChange={(e) => setCouponDiscountPct(Number(e.target.value) || 0)}
                  className={`w-16 px-2 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                />
              )}
              <button
                type="submit"
                disabled={couponBusy}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold shrink-0"
              >
                Terbitkan
              </button>
            </div>
          </form>
        )}

        {(db.couponRedemptions || []).length === 0 ? (
          <p className={`text-xs ${t.textSec}`}>
            Belum ada data kupon atau reward yang diterbitkan.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {(db.couponRedemptions || []).map((c) => (
              <div
                key={c.id}
                className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} flex items-center justify-between gap-2 text-xs`}
              >
                <div className="min-w-0">
                  <p className="font-bold truncate">
                    <span className={`font-mono ${t.primary}`}>{c.code}</span> · {c.title}
                  </p>
                  <p className={`text-[10.5px] ${t.textSec}`}>
                    {c.ptName} · Tier {c.targetTier} · {c.status}
                    {c.orderNumber ? ` (${c.orderNumber})` : ''}
                  </p>
                </div>
                {c.status === 'Diterbitkan' && (
                  <div className="shrink-0">
                    {redeemingCouponId === c.id ? (
                      <div className="flex items-center gap-1">
                        <input
                          value={redeemOrderNum}
                          onChange={(e) => setRedeemOrderNum(e.target.value)}
                          placeholder="No. Order (opsional)"
                          className={`w-28 px-2 py-1 rounded-lg border ${t.border} ${t.inputBg} text-[10px] font-mono`}
                        />
                        <button
                          type="button"
                          onClick={() => handleRedeemCoupon(c.id)}
                          className="px-2 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold"
                        >
                          OK
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setRedeemingCouponId(c.id)}
                        className="px-2.5 py-1 rounded-lg bg-[#9A6B3F] text-[#FAF8F4] text-[10.5px] font-bold whitespace-nowrap"
                      >
                        Catat Pakai
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </GlinCard>

      {/* Purchase History Modal */}
      {historyProfile && (
        <div className="fixed inset-0 z-[95] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`w-full max-w-lg max-h-[84dvh] rounded-2xl border ${t.border} ${t.surface} flex flex-col overflow-hidden shadow-2xl`}>
            <div className={`px-4 py-3 border-b ${t.border} flex items-center justify-between gap-2`}>
              <div>
                <h3 className="text-sm font-extrabold">{historyProfile.ptName}</h3>
                <p className={`text-[11px] ${t.textSec}`}>
                  Tier {historyProfile.tier} · Skor {historyProfile.loyaltyScore} · Total {historyProfile.ordersCount} transaksi
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryProfile(null)}
                className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
                aria-label="Tutup Riwayat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2 text-xs">
              {historyProfile.orders.length === 0 ? (
                <p className={t.textSec}>Belum ada riwayat pembelian tercatat untuk pelanggan ini.</p>
              ) : (
                historyProfile.orders.map((ord) => (
                  <div key={ord.id} className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} space-y-1`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className={`font-mono font-bold ${t.primary}`}>{ord.orderNumber}</span>
                      <span className="text-[10.5px] font-bold">{ord.paymentStatus}</span>
                    </div>
                    <p className="font-semibold">
                      {ord.qty}x {ord.productName}
                    </p>
                    <div className={`flex justify-between text-[10.5px] ${t.textSec}`}>
                      <span>{ord.orderDate}</span>
                      <span className="font-mono font-bold">{formatIdr(ord.netAmountIdr)}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
