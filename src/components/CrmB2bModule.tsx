import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  BadgePercent,
  Building2,
  Calculator,
  CheckCircle2,
  Edit3,
  Plus,
  RotateCcw,
  Search,
  Tag,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  B2B_PROSPECT_STATUSES,
  B2bActivity,
  B2bCompany,
  B2bCompanyDraft,
  B2bDiscountOffer,
  B2bPic,
  B2bProspectStatus,
  StoreProduct,
  ThemeTokens,
} from '../types/crm';
import { formatIdr, getEffectivePrice } from '../data/seedData';

interface CompanyDiscountPayload {
  discountPercent: number;
  discountFixedIdr: number;
  discountCode: string;
  discountNote: string;
  discountedValueIdr: number;
}

interface CrmB2bModuleProps {
  t: ThemeTokens;
  isAdmin: boolean;
  currentStaffId: string;
  companies: B2bCompany[];
  products: StoreProduct[];
  b2bDiscounts: B2bDiscountOffer[];
  b2bDraft: B2bCompanyDraft | null;
  b2cCustomersCount: number;
  b2cPaidSalesIdr: number;
  activeSubTab: 'dashboard' | 'prospects' | 'customers' | 'discounts' | 'followups';
  onSaveDraft: (draft: B2bCompanyDraft | null) => void;
  onAddCompany: (company: Omit<B2bCompany, 'id' | 'createdAt' | 'activities'>) => void;
  onUpdateCompany: (id: number, updated: Partial<B2bCompany>) => void;
  onConvertToCustomer: (id: number) => void;
  onAddActivity: (companyId: number, activity: Omit<B2bActivity, 'id' | 'createdAt'>) => void;
  onToggleFollowUp: (companyId: number, activityId: number, done: boolean) => void;
  onAddDiscount: (offer: Omit<B2bDiscountOffer, 'id' | 'createdAt' | 'createdBy'>) => void;
  onUpdateDiscount: (id: number, patch: Partial<B2bDiscountOffer>) => void;
  onDeleteDiscount: (id: number) => void;
  onApplyCompanyDiscount: (companyId: number, payload: CompanyDiscountPayload) => void;
  onClearCompanyDiscount: (companyId: number) => void;
  onShowToast: (msg: string) => void;
}

const EMPTY_PIC = (isPrimary = false): Omit<B2bPic, 'id'> => ({
  fullName: '',
  jobTitle: '',
  department: '',
  whatsappPhone: '',
  email: '',
  relationshipNotes: '',
  isPrimary,
});

function hasCompanyDiscount(comp: B2bCompany): boolean {
  return (comp.discountPercent || 0) > 0 || (comp.discountFixedIdr || 0) > 0;
}

function getCompanyNetValue(comp: B2bCompany): number {
  const gross = Math.max(0, comp.estimatedValueIdr || 0);
  if (!hasCompanyDiscount(comp)) return gross;
  if (typeof comp.discountedValueIdr === 'number' && comp.discountedValueIdr >= 0) {
    return comp.discountedValueIdr;
  }
  const pctOff = Math.round((gross * (comp.discountPercent || 0)) / 100);
  return Math.max(0, gross - pctOff - (comp.discountFixedIdr || 0));
}

function computeDiscountBreakdown(
  grossIdr: number,
  percent: number,
  fixedIdr: number
): { gross: number; pctAmount: number; fixedAmount: number; totalCut: number; net: number } {
  const gross = Math.max(0, Math.round(grossIdr));
  const cleanPct = Math.max(0, Math.min(90, percent));
  const cleanFixed = Math.max(0, Math.round(fixedIdr));
  const pctAmount = Math.round((gross * cleanPct) / 100);
  const totalCut = Math.min(gross, pctAmount + cleanFixed);
  const net = Math.max(0, gross - totalCut);
  return {
    gross,
    pctAmount,
    fixedAmount: Math.min(Math.max(0, gross - pctAmount), cleanFixed),
    totalCut,
    net,
  };
}

export default function CrmB2bModule({
  t,
  isAdmin,
  currentStaffId,
  companies,
  products,
  b2bDiscounts,
  b2bDraft,
  b2cCustomersCount,
  b2cPaidSalesIdr,
  activeSubTab,
  onSaveDraft,
  onAddCompany,
  onUpdateCompany,
  onConvertToCustomer,
  onAddActivity,
  onToggleFollowUp,
  onAddDiscount,
  onUpdateDiscount,
  onDeleteDiscount,
  onApplyCompanyDiscount,
  onClearCompanyDiscount,
  onShowToast,
}: CrmB2bModuleProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [industryFilter, setIndustryFilter] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  const [showAddEditModal, setShowAddEditModal] = useState(false);
  const [editingCompany, setEditingCompany] = useState<B2bCompany | null>(null);
  const [detailCompanyId, setDetailCompanyId] = useState<number | null>(null);

  // B2B Discount Menu state
  const [showCreateDiscountModal, setShowCreateDiscountModal] = useState(false);
  const [calcCompanyId, setCalcCompanyId] = useState<number>(() => {
    const first = companies.find((c) => !c.isArchived);
    return first ? first.id : 0;
  });
  const [calcBasis, setCalcBasis] = useState<'company' | 'product'>('company');
  const [calcProductId, setCalcProductId] = useState<number>(() => products[0]?.id || 1);
  const [calcProductQty, setCalcProductQty] = useState<number>(20);
  const [calcPercent, setCalcPercent] = useState<number>(12);
  const [calcFixedText, setCalcFixedText] = useState<string>('');
  const [calcCode, setCalcCode] = useState<string>('IKEA-CORP-12');
  const [calcNote, setCalcNote] = useState<string>('Diskon penawaran khusus korporat IKEA for Business');
  const [syncProductBaseToDeal, setSyncProductBaseToDeal] = useState<boolean>(false);

  const nonArchivedCompanies = useMemo(
    () => companies.filter((c) => !c.isArchived),
    [companies]
  );

  useEffect(() => {
    if (
      nonArchivedCompanies.length > 0 &&
      !nonArchivedCompanies.some((c) => c.id === calcCompanyId)
    ) {
      setCalcCompanyId(nonArchivedCompanies[0].id);
    }
  }, [nonArchivedCompanies, calcCompanyId]);

  const activeProspects = companies.filter((c) => !c.isCustomer && !c.isArchived);
  const activeCustomers = companies.filter((c) => c.isCustomer && !c.isArchived);
  const pipelineValue = activeProspects.reduce((s, c) => s + c.estimatedValueIdr, 0);
  const pendingFollowUps = companies
    .filter((c) => !c.isArchived)
    .flatMap((c) =>
      c.activities.filter(
        (a) => !a.isFollowUpDone && (a.activityType === 'Follow-up' || a.nextFollowUpDate)
      )
    );

  const discountedCompanies = useMemo(
    () => nonArchivedCompanies.filter((c) => hasCompanyDiscount(c)),
    [nonArchivedCompanies]
  );
  const activeDiscountOffers = useMemo(
    () => b2bDiscounts.filter((d) => d.isActive),
    [b2bDiscounts]
  );
  const totalB2bDiscountSavings = useMemo(
    () =>
      discountedCompanies.reduce(
        (sum, c) => sum + Math.max(0, (c.estimatedValueIdr || 0) - getCompanyNetValue(c)),
        0
      ),
    [discountedCompanies]
  );
  const totalNetB2bPortfolio = useMemo(
    () => nonArchivedCompanies.reduce((sum, c) => sum + getCompanyNetValue(c), 0),
    [nonArchivedCompanies]
  );

  const selectedCalcCompany = useMemo(
    () => nonArchivedCompanies.find((c) => c.id === calcCompanyId) || null,
    [nonArchivedCompanies, calcCompanyId]
  );

  const selectedCalcProduct = useMemo(
    () => products.find((p) => p.id === calcProductId) || products[0] || null,
    [products, calcProductId]
  );

  const calcGrossBase = useMemo(() => {
    if (calcBasis === 'product' && selectedCalcProduct) {
      return Math.max(1, calcProductQty) * getEffectivePrice(selectedCalcProduct);
    }
    return selectedCalcCompany?.estimatedValueIdr || 0;
  }, [calcBasis, selectedCalcProduct, calcProductQty, selectedCalcCompany]);

  const calcFixedIdr = Number(calcFixedText.replace(/\D/g, '')) || 0;
  const calcBreakdown = useMemo(
    () => computeDiscountBreakdown(calcGrossBase, calcPercent, calcFixedIdr),
    [calcGrossBase, calcPercent, calcFixedIdr]
  );

  const detailCompany = useMemo(
    () => companies.find((c) => c.id === detailCompanyId) || null,
    [companies, detailCompanyId]
  );

  const openCreateDialog = () => {
    setEditingCompany(null);
    setShowAddEditModal(true);
  };

  const openEditDialog = (comp: B2bCompany) => {
    setEditingCompany(comp);
    setShowAddEditModal(true);
  };

  const isCustomersView = activeSubTab === 'customers';

  const baseList = useMemo(
    () =>
      companies.filter((c) => {
        const matchStage = isCustomersView ? c.isCustomer : !c.isCustomer;
        const matchArchive = showArchived ? true : !c.isArchived;
        return matchStage && matchArchive;
      }),
    [companies, isCustomersView, showArchived]
  );

  const industries = useMemo(
    () => Array.from(new Set(baseList.map((c) => c.industry).filter(Boolean))),
    [baseList]
  );

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return baseList.filter((c) => {
      const matchQ =
        !q ||
        c.ptName.toLowerCase().includes(q) ||
        c.brandName.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.pics.some((p) => p.fullName.toLowerCase().includes(q));
      const matchStatus = isCustomersView || !statusFilter || c.prospectStatus === statusFilter;
      const matchInd = !industryFilter || c.industry === industryFilter;
      return matchQ && matchStatus && matchInd;
    });
  }, [baseList, searchQuery, statusFilter, industryFilter, isCustomersView]);

  const handleLoadOfferToCalculator = (offer: B2bDiscountOffer) => {
    if (offer.targetScope === 'company' && offer.targetCompanyId) {
      setCalcCompanyId(offer.targetCompanyId);
    }
    if (offer.targetScope === 'product' && offer.targetProductId) {
      setCalcBasis('product');
      setCalcProductId(offer.targetProductId);
      setCalcProductQty(Math.max(1, offer.minQty || 10));
    }
    if (offer.discountType === 'percent') {
      setCalcPercent(offer.discountValue);
      setCalcFixedText('');
    } else {
      setCalcPercent(0);
      setCalcFixedText(String(offer.discountValue));
    }
    setCalcCode(offer.code);
    setCalcNote(offer.title);
    onShowToast(`Promo ${offer.code} dimuat ke kalkulator diskon B2B.`);
  };

  const handleApplyCalculatorToCompany = () => {
    if (!selectedCalcCompany) {
      onShowToast('Pilih perusahaan B2B terlebih dahulu.');
      return;
    }
    if (calcPercent <= 0 && calcFixedIdr <= 0) {
      onShowToast('Masukkan persentase (%) atau nominal potongan (IDR) lebih dari 0.');
      return;
    }

    const baseGross =
      calcBasis === 'product' && syncProductBaseToDeal
        ? calcGrossBase
        : selectedCalcCompany.estimatedValueIdr;

    if (calcBasis === 'product' && syncProductBaseToDeal && calcGrossBase > 0) {
      onUpdateCompany(selectedCalcCompany.id, {
        estimatedValueIdr: calcGrossBase,
        interestedProduct: selectedCalcProduct
          ? `${calcProductQty}x ${selectedCalcProduct.name}`
          : selectedCalcCompany.interestedProduct,
      });
    }

    const finalBreakdown = computeDiscountBreakdown(baseGross, calcPercent, calcFixedIdr);
    onApplyCompanyDiscount(selectedCalcCompany.id, {
      discountPercent: calcPercent,
      discountFixedIdr: calcFixedIdr,
      discountCode: calcCode.trim() || 'IKEA-B2B-CUSTOM',
      discountNote: calcNote.trim() || 'Diskon negosiasi B2B IKEA for Business',
      discountedValueIdr: finalBreakdown.net,
    });
    onShowToast(
      `Diskon berhasil diterapkan ke ${selectedCalcCompany.ptName} (Net: ${formatIdr(finalBreakdown.net)}).`
    );
  };

  return (
    <div className="space-y-3">
      {/* Saved Draft Banner */}
      {b2bDraft && (
        <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-500/40 space-y-2">
          <p className="text-xs font-bold text-amber-300">
            Draft &apos;Tambah Klien B2B&apos; tersimpan otomatis
          </p>
          <p className="text-[11px] text-amber-200/80">
            Perusahaan: {b2bDraft.ptName || b2bDraft.pics?.[0]?.fullName || 'Belum bernama'}{' '}
            {b2bDraft.city ? `• ${b2bDraft.city}` : ''}
          </p>
          <div className="flex gap-2">
            <button
              onClick={openCreateDialog}
              className="px-3 py-1 rounded-lg bg-[#FFDB00] text-[#111111] text-[11px] font-bold"
            >
              Lanjutkan Draft
            </button>
            <button
              onClick={() => onSaveDraft(null)}
              className="px-3 py-1 rounded-lg border border-amber-500/40 text-amber-200 text-[11px] font-semibold"
            >
              Hapus Draft
            </button>
          </div>
        </div>
      )}

      {/* TAB 1: DASHBOARD */}
      {activeSubTab === 'dashboard' && (
        <>
          {isAdmin && (
            <div className={`p-3.5 rounded-2xl border ${t.border} ${t.surface} space-y-1`}>
              <p className={`text-xs font-bold ${t.primary}`}>
                Ringkasan Gabungan Admin (B2B + B2C)
              </p>
              <p className={`text-[11px] ${t.textSec}`}>
                Pelanggan B2C: {b2cCustomersCount} (Omzet {formatIdr(b2cPaidSalesIdr)}) • Customer Resmi B2B:{' '}
                {activeCustomers.length} • Pipeline Prospek: {formatIdr(pipelineValue)}
              </p>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold">B2B Business Dashboard</h3>
            <button
              onClick={openCreateDialog}
              className="px-3 py-1.5 rounded-xl bg-[#FFDB00] text-[#111111] text-xs font-extrabold flex items-center gap-1 shadow-md"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Klien
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className={`p-3 rounded-xl border ${t.border} ${t.surface}`}>
              <p className={`text-[10px] ${t.textSec}`}>Total Prospects</p>
              <p className="text-base font-bold mt-0.5">{activeProspects.length}</p>
            </div>
            <div className={`p-3 rounded-xl border ${t.border} ${t.surface}`}>
              <p className={`text-[10px] ${t.textSec}`}>B2B Customers</p>
              <p className="text-base font-bold mt-0.5 text-emerald-400">{activeCustomers.length}</p>
            </div>
            <div className={`p-3 rounded-xl border ${t.border} ${t.surface}`}>
              <p className={`text-[10px] ${t.textSec}`}>Pipeline Estimasi</p>
              <p className={`text-sm font-mono font-bold mt-0.5 ${t.primary}`}>
                {formatIdr(pipelineValue)}
              </p>
              {totalB2bDiscountSavings > 0 && (
                <p className="text-[9px] text-emerald-400 mt-0.5">
                  Hemat Diskon: {formatIdr(totalB2bDiscountSavings)}
                </p>
              )}
            </div>
            <div className={`p-3 rounded-xl border ${t.border} ${t.surface}`}>
              <p className={`text-[10px] ${t.textSec}`}>Follow-up Terbuka</p>
              <p className="text-base font-bold mt-0.5">{pendingFollowUps.length}</p>
            </div>
          </div>

          <div className={`p-3 rounded-2xl border ${t.border} ${t.surface} space-y-2`}>
            <p className="text-xs font-bold">Distribusi Status Prospek</p>
            <div className="flex flex-wrap gap-1.5">
              {B2B_PROSPECT_STATUSES.map((st) => {
                const count = activeProspects.filter((c) => c.prospectStatus === st).length;
                return (
                  <span
                    key={st}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${t.surfaceVar} ${t.textSec}`}
                  >
                    {st}: {count}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold">Perusahaan B2B Terbaru</p>
            {companies
              .filter((c) => !c.isArchived)
              .slice(0, 5)
              .map((comp) => {
                const discounted = hasCompanyDiscount(comp);
                const netVal = getCompanyNetValue(comp);
                return (
                  <button
                    key={comp.id}
                    onClick={() => setDetailCompanyId(comp.id)}
                    className={`w-full text-left p-3 rounded-2xl border ${t.border} ${t.surface} flex items-center justify-between gap-2 hover:border-[#0058A3]/60 transition-all`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-xs font-bold truncate">{comp.ptName}</p>
                        {discounted && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-[9px] font-extrabold">
                            {comp.discountPercent ? `-${comp.discountPercent}%` : 'Diskon'}
                          </span>
                        )}
                      </div>
                      <p className={`text-[10px] truncate ${t.textSec}`}>
                        {comp.industry} • {comp.city} • PIC: {comp.pics[0]?.fullName || '-'}
                      </p>
                      <p className={`text-[10px] font-mono font-bold mt-0.5 ${t.primary}`}>
                        {discounted ? (
                          <>
                            <span className="line-through opacity-50 mr-1.5 font-normal">
                              {formatIdr(comp.estimatedValueIdr)}
                            </span>
                            {formatIdr(netVal)}
                          </>
                        ) : (
                          formatIdr(comp.estimatedValueIdr)
                        )}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9px] font-bold shrink-0 ${
                        comp.isCustomer
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : 'bg-amber-500/20 text-amber-400'
                      }`}
                    >
                      {comp.isCustomer ? 'Customer' : comp.prospectStatus}
                    </span>
                  </button>
                );
              })}
          </div>
        </>
      )}

      {/* TAB 2 & 3: PROSPECTS OR CUSTOMERS LIST */}
      {(activeSubTab === 'prospects' || activeSubTab === 'customers') && (
        <>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold">
              {isCustomersView
                ? `B2B Customers (${filteredList.length})`
                : `B2B Prospects (${filteredList.length})`}
            </h3>
            {!isCustomersView && (
              <button
                onClick={openCreateDialog}
                className="px-3 py-1.5 rounded-xl bg-[#FFDB00] text-[#111111] text-xs font-extrabold flex items-center gap-1 shadow-md"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Company
              </button>
            )}
          </div>

          <div className="relative">
            <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${t.textSec}`} />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama PT, brand, kota, atau nama PIC..."
              className={`w-full pl-8 pr-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#0058A3]`}
            />
          </div>

          <div className="flex items-center justify-between text-[11px]">
            <span className={t.textSec}>Tampilkan Arsip</span>
            <button
              onClick={() => setShowArchived((v) => !v)}
              className={`px-2.5 py-0.5 rounded-full font-semibold border ${
                showArchived
                  ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
                  : `${t.border} ${t.surface}`
              }`}
            >
              {showArchived ? 'Aktif' : 'Nonaktif'}
            </button>
          </div>

          {!isCustomersView && (
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              <button
                onClick={() => setStatusFilter(null)}
                className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border shrink-0 ${
                  !statusFilter
                    ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
                    : `${t.border} ${t.surface}`
                }`}
              >
                Semua Status
              </button>
              {B2B_PROSPECT_STATUSES.map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(statusFilter === st ? null : st)}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border shrink-0 ${
                    statusFilter === st
                      ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
                      : `${t.border} ${t.surface}`
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          )}

          {industries.length > 1 && (
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              <button
                onClick={() => setIndustryFilter(null)}
                className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border shrink-0 ${
                  !industryFilter
                    ? 'bg-[#0058A3]/25 text-[#0058A3] dark:text-[#FFDB00] border-[#0058A3]'
                    : `${t.border} ${t.surface}`
                }`}
              >
                Semua Industri
              </button>
              {industries.map((ind) => (
                <button
                  key={ind}
                  onClick={() => setIndustryFilter(industryFilter === ind ? null : ind)}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border shrink-0 ${
                    industryFilter === ind
                      ? 'bg-[#0058A3]/25 text-[#0058A3] dark:text-[#FFDB00] border-[#0058A3]'
                      : `${t.border} ${t.surface}`
                  }`}
                >
                  {ind}
                </button>
              ))}
            </div>
          )}

          {filteredList.length === 0 ? (
            <div className={`p-4 rounded-2xl border ${t.border} ${t.surface} text-xs ${t.textSec}`}>
              {isCustomersView
                ? 'Belum ada B2B Customer resmi. Konversikan prospek dari tab Prospects melalui tombol "Jadikan Customer".'
                : 'Belum ada perusahaan B2B Prospects yang sesuai filter. Tekan "Add Company" untuk menambahkan calon klien.'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredList.map((comp) => {
                const discounted = hasCompanyDiscount(comp);
                const netVal = getCompanyNetValue(comp);
                return (
                  <div
                    key={comp.id}
                    className={`p-3 rounded-2xl border ${t.border} ${t.surface} space-y-2`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-xs font-bold">{comp.ptName}</p>
                          {discounted && (
                            <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[9px] font-extrabold">
                              {comp.discountCode ? `${comp.discountCode} • ` : ''}
                              {comp.discountPercent ? `-${comp.discountPercent}%` : ''}
                              {comp.discountFixedIdr ? ` -${formatIdr(comp.discountFixedIdr)}` : ''}
                            </span>
                          )}
                        </div>
                        {comp.brandName && (
                          <p className={`text-[10px] font-semibold ${t.primary}`}>
                            Brand: {comp.brandName}
                          </p>
                        )}
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9px] font-bold shrink-0 ${
                          comp.isCustomer
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : 'bg-amber-500/20 text-amber-400'
                        }`}
                      >
                        {comp.isCustomer ? 'Customer Resmi' : comp.prospectStatus}
                      </span>
                    </div>

                    <p className={`text-[10px] ${t.textSec}`}>
                      {comp.industry} • {comp.city}, {comp.country}
                    </p>
                    <p className="text-[11px]">
                      PIC ({comp.pics.length}): {comp.pics[0]?.fullName || '-'} (
                      {comp.pics[0]?.whatsappPhone || '-'})
                    </p>
                    <div className="flex items-center justify-between pt-1">
                      <div>
                        {discounted ? (
                          <div className="flex flex-col">
                            <span className={`text-[10px] font-mono line-through ${t.textSec}`}>
                              {formatIdr(comp.estimatedValueIdr)}
                            </span>
                            <span className="text-xs font-mono font-bold text-emerald-400">
                              Net: {formatIdr(netVal)}
                            </span>
                          </div>
                        ) : (
                          <span className={`text-xs font-mono font-bold ${t.primary}`}>
                            {formatIdr(comp.estimatedValueIdr)}
                          </span>
                        )}
                      </div>
                      <button
                        onClick={() => setDetailCompanyId(comp.id)}
                        className={`px-3 py-1 rounded-xl border ${t.border} text-[11px] font-semibold flex items-center gap-1 hover:border-[#0058A3]`}
                      >
                        <Building2 className="w-3 h-3" />
                        Buka Profil
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* TAB 4: B2B DISCOUNTS & QUOTATION PROMOS */}
      {activeSubTab === 'discounts' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <BadgePercent className={`w-4 h-4 ${t.primary}`} />
                Diskon & Penawaran B2B
              </h3>
              <p className={`text-[10px] ${t.textSec}`}>
                Kelola program promo korporat & berikan diskon langsung ke klien B2B
              </p>
            </div>
            <button
              onClick={() => setShowCreateDiscountModal(true)}
              className="px-3 py-1.5 rounded-xl bg-[#FFDB00] text-[#111111] text-xs font-extrabold flex items-center gap-1 shadow-md shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Buat Diskon
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className={`p-3 rounded-xl border ${t.border} ${t.surface}`}>
              <p className={`text-[10px] ${t.textSec}`}>Program Promo Aktif</p>
              <p className="text-base font-bold mt-0.5">
                {activeDiscountOffers.length}
                <span className={`text-[10px] font-normal ${t.textSec}`}>
                  {' '}
                  / {b2bDiscounts.length}
                </span>
              </p>
            </div>
            <div className={`p-3 rounded-xl border ${t.border} ${t.surface}`}>
              <p className={`text-[10px] ${t.textSec}`}>Klien Dapat Diskon</p>
              <p className="text-base font-bold mt-0.5 text-emerald-400">
                {discountedCompanies.length}
              </p>
            </div>
            <div className={`p-3 rounded-xl border ${t.border} ${t.surface}`}>
              <p className={`text-[10px] ${t.textSec}`}>Total Potongan B2B</p>
              <p className="text-sm font-mono font-bold mt-0.5 text-amber-400">
                {formatIdr(totalB2bDiscountSavings)}
              </p>
            </div>
            <div className={`p-3 rounded-xl border ${t.border} ${t.surface}`}>
              <p className={`text-[10px] ${t.textSec}`}>Pipeline Net B2B</p>
              <p className={`text-sm font-mono font-bold mt-0.5 ${t.primary}`}>
                {formatIdr(totalNetB2bPortfolio)}
              </p>
            </div>
          </div>

          {/* Interactive B2B Discount Calculator & Client Assignment */}
          <div className={`p-3.5 rounded-2xl border ${t.border} ${t.surface} space-y-2.5 text-xs`}>
            <div className="flex items-center justify-between gap-2">
              <p className="font-bold flex items-center gap-1.5">
                <Calculator className={`w-3.5 h-3.5 ${t.primary}`} />
                Kalkulator & Terapkan Diskon ke Klien
              </p>
              {selectedCalcCompany && hasCompanyDiscount(selectedCalcCompany) && (
                <button
                  type="button"
                  onClick={() => {
                    onClearCompanyDiscount(selectedCalcCompany.id);
                    onShowToast(`Diskon pada ${selectedCalcCompany.ptName} direset.`);
                  }}
                  className="text-[10px] font-semibold text-red-400 flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset Diskon Klien
                </button>
              )}
            </div>

            <div className="space-y-1">
              <label className={`text-[10px] font-semibold ${t.textSec}`}>
                Pilih Perusahaan B2B (Prospek / Customer)
              </label>
              <select
                value={calcCompanyId}
                onChange={(e) => setCalcCompanyId(Number(e.target.value))}
                className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs`}
              >
                {nonArchivedCompanies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.ptName} ({c.isCustomer ? 'Customer' : c.prospectStatus}) —{' '}
                    {formatIdr(c.estimatedValueIdr)}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setCalcBasis('company')}
                className={`flex-1 py-1.5 rounded-xl text-[11px] font-bold border ${
                  calcBasis === 'company'
                    ? 'bg-[#0058A3] text-white border-[#0058A3]'
                    : `${t.border} ${t.surfaceVar}`
                }`}
              >
                Dari Nilai Deal Klien
              </button>
              <button
                type="button"
                onClick={() => setCalcBasis('product')}
                className={`flex-1 py-1.5 rounded-xl text-[11px] font-bold border ${
                  calcBasis === 'product'
                    ? 'bg-[#0058A3] text-white border-[#0058A3]'
                    : `${t.border} ${t.surfaceVar}`
                }`}
              >
                Simulasi Produk IKEA
              </button>
            </div>

            {calcBasis === 'product' && selectedCalcProduct && (
              <div className={`p-2.5 rounded-xl border ${t.border} ${t.surfaceVar} space-y-2`}>
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={calcProductId}
                    onChange={(e) => setCalcProductId(Number(e.target.value))}
                    className={`col-span-2 px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} text-[11px]`}
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({formatIdr(getEffectivePrice(p))})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    value={calcProductQty}
                    onChange={(e) => setCalcProductQty(Math.max(1, Number(e.target.value) || 1))}
                    placeholder="Qty"
                    className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} text-[11px] font-mono`}
                  />
                </div>
                <label className="flex items-center gap-2 text-[10px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncProductBaseToDeal}
                    onChange={(e) => setSyncProductBaseToDeal(e.target.checked)}
                    className="accent-[#0058A3]"
                  />
                  <span>Perbarui Estimasi Nilai Deal klien sesuai total simulasi produk</span>
                </label>
              </div>
            )}

            {activeDiscountOffers.length > 0 && (
              <div className="space-y-1">
                <p className={`text-[10px] font-semibold ${t.textSec}`}>
                  Gunakan Kode Promo B2B Tersedia:
                </p>
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {activeDiscountOffers.map((offer) => (
                    <button
                      key={offer.id}
                      type="button"
                      onClick={() => handleLoadOfferToCalculator(offer)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold border shrink-0 ${
                        calcCode === offer.code
                          ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
                          : `${t.border} ${t.surfaceVar}`
                      }`}
                    >
                      {offer.code} (
                      {offer.discountType === 'percent'
                        ? `${offer.discountValue}%`
                        : formatIdr(offer.discountValue)}
                      )
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1">
              <p className={`text-[10px] font-semibold ${t.textSec}`}>Preset Persentase Diskon:</p>
              <div className="flex flex-wrap gap-1.5">
                {[0, 5, 10, 12, 15, 20, 25].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setCalcPercent(pct)}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                      calcPercent === pct
                        ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
                        : `${t.border} ${t.surfaceVar}`
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className={`text-[10px] ${t.textSec}`}>Diskon Persen (%)</label>
                <input
                  type="number"
                  min={0}
                  max={90}
                  value={calcPercent}
                  onChange={(e) =>
                    setCalcPercent(Math.max(0, Math.min(90, Number(e.target.value) || 0)))
                  }
                  className={`w-full px-2.5 py-1.5 rounded-xl border ${t.border} ${t.inputBg} font-mono`}
                />
              </div>
              <div className="space-y-1">
                <label className={`text-[10px] ${t.textSec}`}>Potongan Nominal (IDR)</label>
                <input
                  value={calcFixedText}
                  onChange={(e) => setCalcFixedText(e.target.value.replace(/\D/g, ''))}
                  placeholder="cth: 2500000"
                  className={`w-full px-2.5 py-1.5 rounded-xl border ${t.border} ${t.inputBg} font-mono`}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                value={calcCode}
                onChange={(e) => setCalcCode(e.target.value.toUpperCase())}
                placeholder="Kode Diskon (misal IKEA-CORP-12)"
                className={`px-2.5 py-1.5 rounded-xl border ${t.border} ${t.inputBg} text-[11px] font-mono`}
              />
              <input
                value={calcNote}
                onChange={(e) => setCalcNote(e.target.value)}
                placeholder="Catatan penawaran B2B"
                className={`px-2.5 py-1.5 rounded-xl border ${t.border} ${t.inputBg} text-[11px]`}
              />
            </div>

            <div className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} space-y-1`}>
              <div className="flex justify-between text-[11px]">
                <span className={t.textSec}>Nilai Bruto Penawaran</span>
                <span className="font-mono">{formatIdr(calcBreakdown.gross)}</span>
              </div>
              <div className="flex justify-between text-[11px] text-amber-400">
                <span>Total Potongan B2B</span>
                <span className="font-mono">- {formatIdr(calcBreakdown.totalCut)}</span>
              </div>
              <div className="flex justify-between text-xs font-extrabold pt-1 border-t border-white/10">
                <span>Nilai Net Setelah Diskon</span>
                <span className="font-mono text-emerald-400">{formatIdr(calcBreakdown.net)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleApplyCalculatorToCompany}
              className="w-full py-2.5 rounded-xl bg-[#FFDB00] text-[#111111] text-xs font-extrabold shadow-md flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              Terapkan Diskon ke Klien B2B
            </button>
          </div>

          {/* Discount Offers Catalog */}
          <div className="space-y-2">
            <p className="text-xs font-bold">Program & Kode Diskon B2B ({b2bDiscounts.length})</p>
            {b2bDiscounts.length === 0 ? (
              <div className={`p-4 rounded-2xl border ${t.border} ${t.surface} text-xs ${t.textSec}`}>
                Belum ada program diskon B2B. Tekan &quot;Buat Diskon&quot; untuk menambahkan skema
                potongan korporat.
              </div>
            ) : (
              b2bDiscounts.map((offer) => (
                <div
                  key={offer.id}
                  className={`p-3 rounded-2xl border ${t.border} ${t.surface} space-y-2`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 rounded-md bg-[#0058A3] text-white text-[10px] font-mono font-extrabold">
                          {offer.code}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#FFDB00]/20 text-[#FFDB00] text-[10px] font-extrabold">
                          {offer.discountType === 'percent'
                            ? `Diskon ${offer.discountValue}%`
                            : `Potongan ${formatIdr(offer.discountValue)}`}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                            offer.isActive
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : 'bg-neutral-500/25 text-neutral-400'
                          }`}
                        >
                          {offer.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </div>
                      <p className="text-xs font-bold mt-1">{offer.title}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteDiscount(offer.id);
                        onShowToast(`Program diskon ${offer.code} dihapus.`);
                      }}
                      className="p-1 text-red-400 hover:bg-red-500/10 rounded-lg"
                      title="Hapus Program"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <p className={`text-[10px] ${t.textSec}`}>
                    Cakupan:{' '}
                    {offer.targetScope === 'all'
                      ? 'Semua Klien & Produk IKEA'
                      : offer.targetScope === 'product'
                      ? `Produk: ${offer.targetProductName || '-'}`
                      : `Khusus: ${offer.targetCompanyName || '-'}`}{' '}
                    • Min Order {formatIdr(offer.minOrderIdr)} ({offer.minQty} unit) • s.d.{' '}
                    {offer.validUntil}
                  </p>
                  {offer.notes && <p className={`text-[10px] ${t.textSec}`}>{offer.notes}</p>}

                  <div className="flex gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => handleLoadOfferToCalculator(offer)}
                      className="flex-1 py-1.5 rounded-xl bg-[#0058A3] text-white text-[11px] font-bold"
                    >
                      Pakai di Kalkulator
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDiscount(offer.id, { isActive: !offer.isActive })
                      }
                      className={`px-3 py-1.5 rounded-xl border ${t.border} text-[11px] font-semibold`}
                    >
                      {offer.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Companies Currently Receiving Discounts */}
          <div className="space-y-2">
            <p className="text-xs font-bold">
              Klien B2B dengan Diskon Aktif ({discountedCompanies.length})
            </p>
            {discountedCompanies.length === 0 ? (
              <div className={`p-4 rounded-2xl border ${t.border} ${t.surface} text-xs ${t.textSec}`}>
                Belum ada klien B2B yang menerima potongan harga. Pilih klien di kalkulator di atas
                untuk memberikan diskon penawaran.
              </div>
            ) : (
              discountedCompanies.map((comp) => {
                const netVal = getCompanyNetValue(comp);
                const saved = Math.max(0, (comp.estimatedValueIdr || 0) - netVal);
                return (
                  <div
                    key={comp.id}
                    className={`p-3 rounded-2xl border ${t.border} ${t.surface} space-y-2`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate">{comp.ptName}</p>
                        <p className={`text-[10px] ${t.textSec}`}>
                          Kode: <span className="font-mono font-bold">{comp.discountCode || 'CUSTOM'}</span>{' '}
                          •{' '}
                          {comp.discountPercent ? `Diskon ${comp.discountPercent}% ` : ''}
                          {comp.discountFixedIdr
                            ? `+ Potongan ${formatIdr(comp.discountFixedIdr)}`
                            : ''}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[9px] font-bold shrink-0">
                        Hemat {formatIdr(saved)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <div>
                        <span className={`line-through mr-2 ${t.textSec}`}>
                          {formatIdr(comp.estimatedValueIdr)}
                        </span>
                        <span className="font-mono font-extrabold text-emerald-400">
                          {formatIdr(netVal)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setDetailCompanyId(comp.id)}
                          className={`text-[10px] font-bold ${t.primary}`}
                        >
                          Profil
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onClearCompanyDiscount(comp.id);
                            onShowToast(`Diskon ${comp.ptName} dihapus.`);
                          }}
                          className="text-[10px] font-bold text-red-400"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 5: FOLLOW-UPS */}
      {activeSubTab === 'followups' && (
        <div className="space-y-2.5">
          <h3 className="text-sm font-bold">Jadwal Follow-up & Komunikasi B2B</h3>
          {companies
            .filter((c) => !c.isArchived)
            .flatMap((c) =>
              c.activities
                .filter((a) => a.activityType === 'Follow-up' || a.nextFollowUpDate)
                .map((a) => ({ comp: c, act: a }))
            ).length === 0 ? (
            <div className={`p-4 rounded-2xl border ${t.border} ${t.surface} text-xs ${t.textSec}`}>
              Belum ada jadwal follow-up B2B. Buka profil perusahaan untuk menambahkan follow-up.
            </div>
          ) : (
            companies
              .filter((c) => !c.isArchived)
              .flatMap((c) =>
                c.activities
                  .filter((a) => a.activityType === 'Follow-up' || a.nextFollowUpDate)
                  .map((a) => ({ comp: c, act: a }))
              )
              .map(({ comp, act }) => (
                <div
                  key={`${comp.id}-${act.id}`}
                  className={`p-3 rounded-2xl border ${t.border} ${t.surface} flex items-start gap-2.5`}
                >
                  <input
                    type="checkbox"
                    checked={act.isFollowUpDone}
                    onChange={(e) => onToggleFollowUp(comp.id, act.id, e.target.checked)}
                    className="mt-1 accent-[#0058A3]"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold">{comp.ptName}</p>
                    <p
                      className={`text-[11px] ${
                        act.isFollowUpDone ? 'line-through opacity-60' : ''
                      }`}
                    >
                      [{act.channel}] {act.summary}
                    </p>
                    {act.nextFollowUpDate && (
                      <p className={`text-[10px] ${t.primary}`}>
                        Target: {act.nextFollowUpDate} • oleh {act.createdBy}
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => setDetailCompanyId(comp.id)}
                    className={`text-[10px] font-bold ${t.primary}`}
                  >
                    Profil
                  </button>
                </div>
              ))
          )}
        </div>
      )}

      {/* CREATE B2B DISCOUNT MODAL */}
      {showCreateDiscountModal && (
        <CreateB2bDiscountModal
          t={t}
          companies={nonArchivedCompanies}
          products={products}
          onClose={() => setShowCreateDiscountModal(false)}
          onSubmit={(offer) => {
            onAddDiscount(offer);
            onShowToast(`Program diskon ${offer.code} berhasil dibuat!`);
            setShowCreateDiscountModal(false);
          }}
        />
      )}

      {/* ADD / EDIT COMPANY MODAL */}
      {showAddEditModal && (
        <AddOrEditB2bModal
          key={editingCompany ? `edit-${editingCompany.id}` : 'create-new'}
          t={t}
          initialCompany={editingCompany}
          savedDraft={editingCompany ? null : b2bDraft}
          defaultStaff={currentStaffId}
          onClose={() => setShowAddEditModal(false)}
          onAutoSaveDraft={(draft) => {
            if (!editingCompany) onSaveDraft(draft);
          }}
          onSubmit={(payload) => {
            if (editingCompany) {
              onUpdateCompany(editingCompany.id, payload);
              onShowToast(`Perusahaan ${payload.ptName} berhasil diperbarui!`);
            } else {
              onAddCompany(payload);
              onSaveDraft(null);
              onShowToast(`${payload.ptName} ditambahkan ke B2B Prospects!`);
            }
            setShowAddEditModal(false);
          }}
        />
      )}

      {/* COMPANY DETAIL MODAL */}
      {detailCompany && (
        <B2bDetailModal
          key={detailCompany.id}
          t={t}
          company={detailCompany}
          b2bDiscounts={b2bDiscounts}
          currentStaffId={currentStaffId}
          onClose={() => setDetailCompanyId(null)}
          onEdit={() => {
            const target = detailCompany;
            setDetailCompanyId(null);
            openEditDialog(target);
          }}
          onUpdateStatus={(status) => {
            onUpdateCompany(detailCompany.id, { prospectStatus: status });
            onShowToast(`Status prospek diperbarui ke ${status}`);
          }}
          onConvertToCustomer={() => {
            onConvertToCustomer(detailCompany.id);
            onShowToast(`${detailCompany.ptName} resmi menjadi Customer B2B!`);
          }}
          onToggleArchive={() => {
            onUpdateCompany(detailCompany.id, { isArchived: !detailCompany.isArchived });
            onShowToast(
              detailCompany.isArchived
                ? `${detailCompany.ptName} dipulihkan dari arsip`
                : `${detailCompany.ptName} diarsipkan`
            );
          }}
          onAddPic={(pic) => {
            const nextId = detailCompany.pics.reduce((m, p) => Math.max(m, p.id), 0) + 1;
            onUpdateCompany(detailCompany.id, {
              pics: [...detailCompany.pics, { ...pic, id: nextId }],
            });
            onShowToast(`PIC ${pic.fullName} ditambahkan!`);
          }}
          onDeletePic={(picId) => {
            onUpdateCompany(detailCompany.id, {
              pics: detailCompany.pics.filter((p) => p.id !== picId),
            });
            onShowToast('PIC dihapus');
          }}
          onAddActivity={(act) => {
            onAddActivity(detailCompany.id, act);
            onShowToast('Aktivitas / Follow-up B2B tersimpan!');
          }}
          onToggleFollowUp={(actId, done) =>
            onToggleFollowUp(detailCompany.id, actId, done)
          }
          onApplyDiscount={(payload) => {
            onApplyCompanyDiscount(detailCompany.id, payload);
            onShowToast(`Diskon ${payload.discountCode} diterapkan ke ${detailCompany.ptName}!`);
          }}
          onClearDiscount={() => {
            onClearCompanyDiscount(detailCompany.id);
            onShowToast(`Diskon ${detailCompany.ptName} dihapus.`);
          }}
        />
      )}
    </div>
  );
}

function CreateB2bDiscountModal({
  t,
  companies,
  products,
  onClose,
  onSubmit,
}: {
  t: ThemeTokens;
  companies: B2bCompany[];
  products: StoreProduct[];
  onClose: () => void;
  onSubmit: (offer: Omit<B2bDiscountOffer, 'id' | 'createdAt' | 'createdBy'>) => void;
}) {
  const [code, setCode] = useState('IKEA-B2B-10');
  const [title, setTitle] = useState('');
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>('percent');
  const [discountValue, setDiscountValue] = useState('10');
  const [minOrderText, setMinOrderText] = useState('25000000');
  const [minQtyText, setMinQtyText] = useState('10');
  const [targetScope, setTargetScope] = useState<'all' | 'company' | 'product'>('all');
  const [targetCompanyId, setTargetCompanyId] = useState<number>(companies[0]?.id || 0);
  const [targetProductId, setTargetProductId] = useState<number>(products[0]?.id || 0);
  const [validUntil, setValidUntil] = useState('2026-12-31');
  const [notes, setNotes] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const handleSave = () => {
    const cleanCode = code.trim().toUpperCase();
    const numVal = Number(discountValue.replace(/\D/g, '')) || 0;
    if (!cleanCode || !title.trim()) {
      setErr('Kode diskon dan judul program wajib diisi.');
      return;
    }
    if (numVal <= 0 || (discountType === 'percent' && numVal > 90)) {
      setErr(
        discountType === 'percent'
          ? 'Persentase diskon harus antara 1% hingga 90%.'
          : 'Nominal potongan harus lebih dari Rp 0.'
      );
      return;
    }
    const targetComp =
      targetScope === 'company' ? companies.find((c) => c.id === targetCompanyId) : undefined;
    const targetProd =
      targetScope === 'product' ? products.find((p) => p.id === targetProductId) : undefined;

    onSubmit({
      code: cleanCode,
      title: title.trim(),
      discountType,
      discountValue: numVal,
      minOrderIdr: Number(minOrderText.replace(/\D/g, '')) || 0,
      minQty: Math.max(1, Number(minQtyText.replace(/\D/g, '')) || 1),
      targetScope,
      targetCompanyId: targetComp?.id,
      targetCompanyName: targetComp?.ptName,
      targetProductId: targetProd?.id,
      targetProductName: targetProd?.name,
      validUntil: validUntil || '2026-12-31',
      notes: notes.trim(),
      isActive: true,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3">
      <div
        className={`w-full max-w-md max-h-[88vh] rounded-2xl border ${t.border} ${t.surface} flex flex-col overflow-hidden shadow-2xl`}
      >
        <div className={`px-4 py-3 border-b ${t.border} flex items-center justify-between`}>
          <h3 className="text-sm font-bold flex items-center gap-1.5">
            <Tag className={`w-4 h-4 ${t.primary}`} />
            Buat Program Diskon B2B
          </h3>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-white/10">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
          {err && (
            <div className="p-2.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-400 text-[11px]">
              {err}
            </div>
          )}
          <div className="grid grid-cols-3 gap-2">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="Kode *"
              className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} font-mono`}
            />
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Nama Program Diskon *"
              className={`col-span-2 px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
            />
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setDiscountType('percent')}
              className={`flex-1 py-1.5 rounded-xl border text-[11px] font-bold ${
                discountType === 'percent'
                  ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
                  : `${t.border} ${t.surfaceVar}`
              }`}
            >
              Persentase (%)
            </button>
            <button
              type="button"
              onClick={() => setDiscountType('fixed')}
              className={`flex-1 py-1.5 rounded-xl border text-[11px] font-bold ${
                discountType === 'fixed'
                  ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
                  : `${t.border} ${t.surfaceVar}`
              }`}
            >
              Nominal (IDR)
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <label className={`text-[10px] ${t.textSec}`}>
                {discountType === 'percent' ? 'Nilai (%)' : 'Potongan (IDR)'}
              </label>
              <input
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value.replace(/\D/g, ''))}
                className={`w-full px-2.5 py-1.5 rounded-xl border ${t.border} ${t.inputBg} font-mono`}
              />
            </div>
            <div className="space-y-1">
              <label className={`text-[10px] ${t.textSec}`}>Min Order (IDR)</label>
              <input
                value={minOrderText}
                onChange={(e) => setMinOrderText(e.target.value.replace(/\D/g, ''))}
                className={`w-full px-2.5 py-1.5 rounded-xl border ${t.border} ${t.inputBg} font-mono`}
              />
            </div>
            <div className="space-y-1">
              <label className={`text-[10px] ${t.textSec}`}>Min Qty</label>
              <input
                value={minQtyText}
                onChange={(e) => setMinQtyText(e.target.value.replace(/\D/g, ''))}
                className={`w-full px-2.5 py-1.5 rounded-xl border ${t.border} ${t.inputBg} font-mono`}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className={`text-[10px] ${t.textSec}`}>Target Berlaku</label>
            <select
              value={targetScope}
              onChange={(e) => setTargetScope(e.target.value as 'all' | 'company' | 'product')}
              className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
            >
              <option value="all">Semua Klien & Produk IKEA</option>
              <option value="product">Produk IKEA Tertentu</option>
              <option value="company">Perusahaan B2B Tertentu</option>
            </select>
          </div>

          {targetScope === 'product' && (
            <select
              value={targetProductId}
              onChange={(e) => setTargetProductId(Number(e.target.value))}
              className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}

          {targetScope === 'company' && (
            <select
              value={targetCompanyId}
              onChange={(e) => setTargetCompanyId(Number(e.target.value))}
              className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
            >
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.ptName}
                </option>
              ))}
            </select>
          )}

          <div className="space-y-1">
            <label className={`text-[10px] ${t.textSec}`}>Berlaku Hingga</label>
            <input
              type="date"
              value={validUntil}
              onChange={(e) => setValidUntil(e.target.value)}
              className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
            />
          </div>

          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Syarat & ketentuan penawaran B2B (opsional)"
            className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
          />
        </div>

        <div className={`p-3 border-t ${t.border} flex gap-2`}>
          <button
            onClick={onClose}
            className={`flex-1 py-2 rounded-xl border ${t.border} text-xs font-semibold`}
          >
            Batal
          </button>
          <button
            onClick={handleSave}
            className="flex-1 py-2 rounded-xl bg-[#FFDB00] text-[#111111] text-xs font-extrabold"
          >
            Simpan Program Diskon
          </button>
        </div>
      </div>
    </div>
  );
}

function AddOrEditB2bModal({
  t,
  initialCompany,
  savedDraft,
  defaultStaff,
  onClose,
  onAutoSaveDraft,
  onSubmit,
}: {
  t: ThemeTokens;
  initialCompany: B2bCompany | null;
  savedDraft: B2bCompanyDraft | null;
  defaultStaff: string;
  onClose: () => void;
  onAutoSaveDraft: (draft: B2bCompanyDraft | null) => void;
  onSubmit: (data: Omit<B2bCompany, 'id' | 'createdAt' | 'activities'>) => void;
}) {
  const isCreate = !initialCompany;
  const seed = initialCompany || savedDraft;

  const [ptName, setPtName] = useState(seed?.ptName || '');
  const [brandName, setBrandName] = useState(seed?.brandName || '');
  const [industry, setIndustry] = useState(seed?.industry || 'Properti & Desain Interior');
  const [address, setAddress] = useState(seed?.address || '');
  const [city, setCity] = useState(seed?.city || '');
  const [country, setCountry] = useState(seed?.country || 'Indonesia');
  const [website, setWebsite] = useState(seed?.website || '');
  const [companyPhone, setCompanyPhone] = useState(seed?.companyPhone || '');
  const [companyEmail, setCompanyEmail] = useState(seed?.companyEmail || '');
  const [npwp, setNpwp] = useState(seed?.npwp || '');
  const [companySize, setCompanySize] = useState(seed?.companySize || '10 - 50 Karyawan');

  const [leadSource, setLeadSource] = useState(seed?.leadSource || 'Outbound Sales');
  const [interestedProduct, setInterestedProduct] = useState(
    seed?.interestedProduct || 'Meja Kerja MICKE & Lemari Laci ALEX'
  );
  const [businessNeeds, setBusinessNeeds] = useState(seed?.businessNeeds || '');
  const [estimatedValueText, setEstimatedValueText] = useState(
    initialCompany
      ? String(initialCompany.estimatedValueIdr || '')
      : savedDraft?.estimatedValueText || ''
  );
  const [cooperationNotes, setCooperationNotes] = useState(seed?.cooperationNotes || '');
  const [assignedStaff, setAssignedStaff] = useState(seed?.assignedStaff || defaultStaff);
  const [prospectStatus, setProspectStatus] = useState<B2bProspectStatus>(
    seed?.prospectStatus || 'New Lead'
  );
  const [initialNote, setInitialNote] = useState(seed?.initialCommunicationNote || '');

  const [pics, setPics] = useState<Omit<B2bPic, 'id'>[]>(
    initialCompany?.pics.length
      ? initialCompany.pics.map(({ id: _id, ...rest }) => rest)
      : savedDraft?.pics?.length
      ? savedDraft.pics
      : [EMPTY_PIC(true)]
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const autoSaveRef = useRef(onAutoSaveDraft);
  autoSaveRef.current = onAutoSaveDraft;

  useEffect(() => {
    if (!isCreate) return;
    const hasMeaningfulInput =
      ptName.trim() !== '' ||
      brandName.trim() !== '' ||
      city.trim() !== '' ||
      companyPhone.trim() !== '' ||
      companyEmail.trim() !== '' ||
      pics.some((p) => p.fullName.trim() !== '' || p.whatsappPhone.trim() !== '');

    if (!hasMeaningfulInput) return;

    const timer = window.setTimeout(() => {
      autoSaveRef.current({
        ptName,
        brandName,
        industry,
        address,
        city,
        country,
        website,
        companyPhone,
        companyEmail,
        npwp,
        companySize,
        leadSource,
        interestedProduct,
        businessNeeds,
        estimatedValueText,
        cooperationNotes,
        assignedStaff,
        prospectStatus,
        initialCommunicationNote: initialNote,
        pics,
      });
    }, 650);

    return () => window.clearTimeout(timer);
  }, [
    isCreate,
    ptName,
    brandName,
    industry,
    address,
    city,
    country,
    website,
    companyPhone,
    companyEmail,
    npwp,
    companySize,
    leadSource,
    interestedProduct,
    businessNeeds,
    estimatedValueText,
    cooperationNotes,
    assignedStaff,
    prospectStatus,
    initialNote,
    pics,
  ]);

  const handleSave = () => {
    if (!ptName.trim() || !industry.trim() || !city.trim()) {
      setErrorMsg('Harap lengkapi Nama PT / Perusahaan, Industri, dan Kota (*).');
      return;
    }
    const validPics = pics.filter((p) => p.fullName.trim() && p.whatsappPhone.trim());
    if (validPics.length === 0) {
      setErrorMsg('Harap isi minimal 1 PIC (Nama Lengkap & No. WhatsApp/Telepon) (*).');
      return;
    }
    const nextEstimated = Number(estimatedValueText.replace(/\D/g, '')) || 0;
    const preservedPct = initialCompany?.discountPercent || 0;
    const preservedFixed = initialCompany?.discountFixedIdr || 0;
    const nextBreakdown = computeDiscountBreakdown(nextEstimated, preservedPct, preservedFixed);

    setErrorMsg(null);
    onSubmit({
      ptName: ptName.trim(),
      brandName: brandName.trim(),
      industry: industry.trim(),
      address: address.trim() || '-',
      city: city.trim(),
      country: country.trim() || 'Indonesia',
      website: website.trim(),
      companyPhone: companyPhone.trim() || validPics[0].whatsappPhone.trim(),
      companyEmail: companyEmail.trim() || validPics[0].email.trim() || '-',
      npwp: npwp.trim(),
      companySize: companySize.trim(),
      leadSource: leadSource.trim(),
      interestedProduct: interestedProduct.trim(),
      businessNeeds: businessNeeds.trim(),
      estimatedValueIdr: nextEstimated,
      discountPercent: initialCompany?.discountPercent,
      discountFixedIdr: initialCompany?.discountFixedIdr,
      discountCode: initialCompany?.discountCode,
      discountNote: initialCompany?.discountNote,
      discountedValueIdr:
        preservedPct > 0 || preservedFixed > 0 ? nextBreakdown.net : undefined,
      cooperationNotes: cooperationNotes.trim(),
      assignedStaff: assignedStaff.trim() || defaultStaff,
      prospectStatus,
      initialCommunicationNote: initialNote.trim(),
      isCustomer: initialCompany?.isCustomer ?? false,
      isArchived: initialCompany?.isArchived ?? false,
      convertedAt: initialCompany?.convertedAt,
      convertedBy: initialCompany?.convertedBy,
      pics: validPics.map((p, idx) => ({
        ...p,
        id: initialCompany?.pics[idx]?.id || Date.now() + idx,
        isPrimary: idx === 0,
      })),
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3">
      <div
        className={`w-full max-w-md max-h-[88vh] rounded-2xl border ${t.border} ${t.surface} flex flex-col overflow-hidden shadow-2xl`}
      >
        <div className={`px-4 py-3 border-b ${t.border} flex items-center justify-between`}>
          <h3 className="text-sm font-bold">
            {isCreate ? 'Tambah Klien B2B (Add Company)' : 'Edit Perusahaan B2B'}
          </h3>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-white/10">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
          {errorMsg && (
            <div className="p-2.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-400 text-[11px]">
              {errorMsg}
            </div>
          )}

          <p className={`text-[11px] font-bold uppercase tracking-wider ${t.primary}`}>
            A. Informasi Perusahaan
          </p>
          <input
            value={ptName}
            onChange={(e) => setPtName(e.target.value)}
            placeholder="Nama PT / Perusahaan *"
            className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
          />
          <input
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
            placeholder="Nama Brand"
            className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
            >
              {[
                'Properti & Desain Interior',
                'Hotel & Hospitality',
                'Coworking & Perkantoran',
                'F&B / Cafe & Restoran',
                'Arsitektur & Kontraktor',
                'Korporasi & Pendidikan',
                'Lainnya',
              ].map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Kota *"
              className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
            />
          </div>
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Alamat Lengkap Perusahaan"
            className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              value={companyPhone}
              onChange={(e) => setCompanyPhone(e.target.value)}
              placeholder="Telepon Perusahaan"
              className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
            />
            <input
              value={companyEmail}
              onChange={(e) => setCompanyEmail(e.target.value)}
              placeholder="Email Perusahaan"
              className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              placeholder="Negara"
              className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
            />
            <input
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="Website (opsional)"
              className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              value={npwp}
              onChange={(e) => setNpwp(e.target.value)}
              placeholder="NPWP (opsional)"
              className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
            />
            <input
              value={companySize}
              onChange={(e) => setCompanySize(e.target.value)}
              placeholder="Skala Perusahaan"
              className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
            />
          </div>

          <div className="pt-2 border-t border-neutral-700/40 flex items-center justify-between">
            <p className={`text-[11px] font-bold uppercase tracking-wider ${t.primary}`}>
              B. Informasi PIC ({pics.length})
            </p>
            <button
              onClick={() => setPics((prev) => [...prev, EMPTY_PIC(false)])}
              className={`text-[11px] font-bold flex items-center gap-1 ${t.primary}`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              Tambah PIC
            </button>
          </div>

          {pics.map((pic, idx) => (
            <div key={idx} className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} space-y-2`}>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold">PIC #{idx + 1}</span>
                {pics.length > 1 && (
                  <button
                    onClick={() => setPics((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-red-400 p-0.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <input
                value={pic.fullName}
                onChange={(e) =>
                  setPics((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, fullName: e.target.value } : item))
                  )
                }
                placeholder="Nama Lengkap PIC *"
                className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={pic.jobTitle}
                  onChange={(e) =>
                    setPics((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, jobTitle: e.target.value } : item))
                    )
                  }
                  placeholder="Jabatan"
                  className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
                />
                <input
                  value={pic.whatsappPhone}
                  onChange={(e) =>
                    setPics((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, whatsappPhone: e.target.value } : item
                      )
                    )
                  }
                  placeholder="No. WhatsApp *"
                  className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
                />
              </div>
              <input
                value={pic.email}
                onChange={(e) =>
                  setPics((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, email: e.target.value } : item))
                  )
                }
                placeholder="Email PIC"
                className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
              />
            </div>
          ))}

          <p className={`text-[11px] font-bold uppercase tracking-wider pt-2 ${t.primary}`}>
            C. Nilai Kerja Sama & Status Prospek
          </p>
          <div className="grid grid-cols-2 gap-2">
            <input
              value={leadSource}
              onChange={(e) => setLeadSource(e.target.value)}
              placeholder="Sumber Lead"
              className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
            />
            <input
              value={assignedStaff}
              onChange={(e) => setAssignedStaff(e.target.value)}
              placeholder="Staff PIC Internal"
              className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
            />
          </div>
          <input
            value={interestedProduct}
            onChange={(e) => setInterestedProduct(e.target.value)}
            placeholder="Produk IKEA yang Diminati"
            className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
          />
          <input
            value={estimatedValueText}
            onChange={(e) => setEstimatedValueText(e.target.value.replace(/\D/g, ''))}
            placeholder="Estimasi Nilai Kerja Sama (IDR), misal: 35000000"
            className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} font-mono`}
          />
          <textarea
            rows={2}
            value={businessNeeds}
            onChange={(e) => setBusinessNeeds(e.target.value)}
            placeholder="Kebutuhan Perusahaan (misal: pengadaan 20 workstation MICKE & ALEX)"
            className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
          />
          <input
            value={cooperationNotes}
            onChange={(e) => setCooperationNotes(e.target.value)}
            placeholder="Catatan Kerja Sama / Pengiriman"
            className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
          />

          <div className="space-y-1.5">
            <span className={`text-[11px] font-semibold ${t.textSec}`}>Status Prospek:</span>
            <div className="flex flex-wrap gap-1.5">
              {B2B_PROSPECT_STATUSES.map((st) => (
                <button
                  key={st}
                  onClick={() => setProspectStatus(st)}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border ${
                    prospectStatus === st
                      ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
                      : `${t.border} ${t.surfaceVar}`
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <input
            value={initialNote}
            onChange={(e) => setInitialNote(e.target.value)}
            placeholder="Catatan komunikasi awal"
            className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
          />
        </div>

        <div className={`p-3 border-t ${t.border} flex gap-2`}>
          <button
            onClick={onClose}
            className={`flex-1 py-2 rounded-xl border ${t.border} text-xs font-semibold`}
          >
            Batal
          </button>
          <button
            onClick={handleSave}
            className="flex-1 py-2 rounded-xl bg-[#FFDB00] text-[#111111] text-xs font-extrabold"
          >
            {isCreate ? 'Simpan Klien B2B' : 'Simpan Perubahan'}
          </button>
        </div>
      </div>
    </div>
  );
}

function B2bDetailModal({
  t,
  company,
  b2bDiscounts,
  currentStaffId,
  onClose,
  onEdit,
  onUpdateStatus,
  onConvertToCustomer,
  onToggleArchive,
  onAddPic,
  onDeletePic,
  onAddActivity,
  onToggleFollowUp,
  onApplyDiscount,
  onClearDiscount,
}: {
  t: ThemeTokens;
  company: B2bCompany;
  b2bDiscounts: B2bDiscountOffer[];
  currentStaffId: string;
  onClose: () => void;
  onEdit: () => void;
  onUpdateStatus: (status: B2bProspectStatus) => void;
  onConvertToCustomer: () => void;
  onToggleArchive: () => void;
  onAddPic: (pic: Omit<B2bPic, 'id'>) => void;
  onDeletePic: (picId: number) => void;
  onAddActivity: (act: Omit<B2bActivity, 'id' | 'createdAt'>) => void;
  onToggleFollowUp: (actId: number, done: boolean) => void;
  onApplyDiscount: (payload: CompanyDiscountPayload) => void;
  onClearDiscount: () => void;
}) {
  const [showPicForm, setShowPicForm] = useState(false);
  const [picName, setPicName] = useState('');
  const [picTitle, setPicTitle] = useState('');
  const [picPhone, setPicPhone] = useState('');
  const [picEmail, setPicEmail] = useState('');

  const [showActForm, setShowActForm] = useState(false);
  const [actChannel, setActChannel] = useState('WhatsApp');
  const [actSummary, setActSummary] = useState('');
  const [actDate, setActDate] = useState('2026-12-10');

  const [showDiscountForm, setShowDiscountForm] = useState(false);
  const [discPct, setDiscPct] = useState<number>(company.discountPercent || 10);
  const [discFixedText, setDiscFixedText] = useState<string>(
    company.discountFixedIdr ? String(company.discountFixedIdr) : ''
  );
  const [discCode, setDiscCode] = useState<string>(company.discountCode || 'IKEA-CORP-12');
  const [discNote, setDiscNote] = useState<string>(
    company.discountNote || 'Penawaran diskon korporat B2B'
  );

  const discounted = hasCompanyDiscount(company);
  const netValue = getCompanyNetValue(company);
  const preview = computeDiscountBreakdown(
    company.estimatedValueIdr,
    discPct,
    Number(discFixedText.replace(/\D/g, '')) || 0
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3">
      <div
        className={`w-full max-w-md max-h-[88vh] rounded-2xl border ${t.border} ${t.surface} flex flex-col overflow-hidden shadow-2xl`}
      >
        <div className={`px-4 py-3 border-b ${t.border} flex items-center justify-between`}>
          <div className="min-w-0 pr-2">
            <h3 className="text-sm font-bold truncate">{company.ptName}</h3>
            <p className={`text-[10px] ${t.primary}`}>
              {company.isCustomer ? 'B2B Customer Resmi' : `Prospect • ${company.prospectStatus}`}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={onEdit} className="p-1.5 rounded-lg hover:bg-white/10" title="Edit">
              <Edit3 className="w-4 h-4" />
            </button>
            <button
              onClick={onToggleArchive}
              className="p-1.5 rounded-lg hover:bg-white/10"
              title={company.isArchived ? 'Pulihkan' : 'Arsipkan'}
            >
              <Archive className="w-4 h-4" />
            </button>
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
          <div className={`p-3 rounded-xl ${t.surfaceVar} space-y-1`}>
            <p>
              <strong>Industri:</strong> {company.industry}
            </p>
            <p>
              <strong>Kota:</strong> {company.city}, {company.country}
            </p>
            <p>
              <strong>Telepon / Email:</strong> {company.companyPhone} • {company.companyEmail}
            </p>
            <p>
              <strong>Estimasi Nilai:</strong>{' '}
              {discounted ? (
                <span>
                  <span className={`font-mono line-through mr-1.5 ${t.textSec}`}>
                    {formatIdr(company.estimatedValueIdr)}
                  </span>
                  <span className="font-mono font-bold text-emerald-400">
                    Net {formatIdr(netValue)}
                  </span>
                </span>
              ) : (
                <span className={`font-mono font-bold ${t.primary}`}>
                  {formatIdr(company.estimatedValueIdr)}
                </span>
              )}
            </p>
            {discounted && (
              <p className="text-[11px] text-emerald-400 font-semibold">
                Diskon Aktif: {company.discountCode || 'CUSTOM'} (
                {company.discountPercent ? `${company.discountPercent}%` : ''}
                {company.discountFixedIdr ? ` + ${formatIdr(company.discountFixedIdr)}` : ''})
                {company.discountNote ? ` — ${company.discountNote}` : ''}
              </p>
            )}
            {company.businessNeeds && (
              <p className={t.textSec}>
                <strong>Kebutuhan:</strong> {company.businessNeeds}
              </p>
            )}
          </div>

          {/* Inline B2B Discount Control */}
          <div className="pt-2 border-t border-neutral-700/40 space-y-2">
            <div className="flex items-center justify-between">
              <p className="font-bold flex items-center gap-1">
                <BadgePercent className={`w-3.5 h-3.5 ${t.primary}`} />
                Diskon B2B Klien
              </p>
              <div className="flex items-center gap-2">
                {discounted && (
                  <button
                    type="button"
                    onClick={onClearDiscount}
                    className="text-[10px] font-bold text-red-400"
                  >
                    Hapus Diskon
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowDiscountForm((v) => !v)}
                  className={`text-[11px] font-bold ${t.primary}`}
                >
                  {showDiscountForm ? 'Tutup' : discounted ? 'Ubah Diskon' : '+ Beri Diskon'}
                </button>
              </div>
            </div>

            {showDiscountForm && (
              <div className={`p-2.5 rounded-xl border ${t.border} ${t.surfaceVar} space-y-2`}>
                <div className="flex gap-1 overflow-x-auto pb-1">
                  {b2bDiscounts
                    .filter((d) => d.isActive)
                    .map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          setDiscCode(d.code);
                          setDiscNote(d.title);
                          if (d.discountType === 'percent') {
                            setDiscPct(d.discountValue);
                            setDiscFixedText('');
                          } else {
                            setDiscPct(0);
                            setDiscFixedText(String(d.discountValue));
                          }
                        }}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                          discCode === d.code
                            ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
                            : `${t.border} ${t.inputBg}`
                        }`}
                      >
                        {d.code}
                      </button>
                    ))}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="number"
                    min={0}
                    max={90}
                    value={discPct}
                    onChange={(e) =>
                      setDiscPct(Math.max(0, Math.min(90, Number(e.target.value) || 0)))
                    }
                    placeholder="Diskon %"
                    className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                  />
                  <input
                    value={discFixedText}
                    onChange={(e) => setDiscFixedText(e.target.value.replace(/\D/g, ''))}
                    placeholder="Potongan IDR"
                    className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                  />
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    value={discCode}
                    onChange={(e) => setDiscCode(e.target.value.toUpperCase())}
                    placeholder="Kode Penawaran"
                    className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                  />
                  <input
                    value={discNote}
                    onChange={(e) => setDiscNote(e.target.value)}
                    placeholder="Catatan diskon"
                    className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
                  />
                </div>
                <p className="text-[11px] font-mono text-emerald-400 font-bold">
                  Preview Net: {formatIdr(preview.net)} (Hemat {formatIdr(preview.totalCut)})
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const fixedNum = Number(discFixedText.replace(/\D/g, '')) || 0;
                    if (discPct <= 0 && fixedNum <= 0) return;
                    onApplyDiscount({
                      discountPercent: discPct,
                      discountFixedIdr: fixedNum,
                      discountCode: discCode.trim() || 'IKEA-B2B-CUSTOM',
                      discountNote: discNote.trim(),
                      discountedValueIdr: preview.net,
                    });
                    setShowDiscountForm(false);
                  }}
                  className="w-full py-1.5 rounded-lg bg-[#FFDB00] text-[#111111] font-extrabold"
                >
                  Simpan Diskon B2B
                </button>
              </div>
            )}
          </div>

          {!company.isCustomer && (
            <div className="space-y-2">
              <p className="font-bold">Ubah Status Prospek:</p>
              <div className="flex flex-wrap gap-1.5">
                {B2B_PROSPECT_STATUSES.map((st) => (
                  <button
                    key={st}
                    onClick={() => onUpdateStatus(st)}
                    className={`px-2 py-1 rounded-full text-[10px] font-semibold border ${
                      company.prospectStatus === st
                        ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
                        : `${t.border} ${t.surfaceVar}`
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
              <button
                onClick={onConvertToCustomer}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-md"
              >
                <CheckCircle2 className="w-4 h-4" />
                Jadikan Customer B2B Resmi
              </button>
            </div>
          )}

          {/* PIC Section */}
          <div className="pt-2 border-t border-neutral-700/40 space-y-2">
            <div className="flex items-center justify-between">
              <p className="font-bold">Daftar PIC ({company.pics.length})</p>
              <button
                onClick={() => setShowPicForm((v) => !v)}
                className={`text-[11px] font-bold ${t.primary}`}
              >
                + Tambah PIC
              </button>
            </div>

            {showPicForm && (
              <div className={`p-2.5 rounded-xl border ${t.border} ${t.surfaceVar} space-y-2`}>
                <input
                  value={picName}
                  onChange={(e) => setPicName(e.target.value)}
                  placeholder="Nama Lengkap PIC *"
                  className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
                />
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    value={picTitle}
                    onChange={(e) => setPicTitle(e.target.value)}
                    placeholder="Jabatan"
                    className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
                  />
                  <input
                    value={picPhone}
                    onChange={(e) => setPicPhone(e.target.value)}
                    placeholder="No. WhatsApp *"
                    className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
                  />
                </div>
                <input
                  value={picEmail}
                  onChange={(e) => setPicEmail(e.target.value)}
                  placeholder="Email PIC"
                  className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
                />
                <button
                  onClick={() => {
                    if (!picName.trim() || !picPhone.trim()) return;
                    onAddPic({
                      fullName: picName.trim(),
                      jobTitle: picTitle.trim(),
                      department: '',
                      whatsappPhone: picPhone.trim(),
                      email: picEmail.trim(),
                      relationshipNotes: '',
                      isPrimary: false,
                    });
                    setPicName('');
                    setPicTitle('');
                    setPicPhone('');
                    setPicEmail('');
                    setShowPicForm(false);
                  }}
                  className="w-full py-1.5 rounded-lg bg-[#FFDB00] text-[#111111] font-bold"
                >
                  Simpan PIC
                </button>
              </div>
            )}

            {company.pics.map((pic) => (
              <div
                key={pic.id}
                className={`p-2.5 rounded-xl border ${t.border} flex items-center justify-between`}
              >
                <div>
                  <p className="font-bold">
                    {pic.fullName} {pic.jobTitle ? `(${pic.jobTitle})` : ''}
                  </p>
                  <p className={`text-[10px] ${t.textSec}`}>
                    {pic.whatsappPhone} {pic.email ? `• ${pic.email}` : ''}
                  </p>
                </div>
                {company.pics.length > 1 && (
                  <button onClick={() => onDeletePic(pic.id)} className="text-red-400 p-1">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Activities & Follow-ups */}
          <div className="pt-2 border-t border-neutral-700/40 space-y-2">
            <div className="flex items-center justify-between">
              <p className="font-bold">Aktivitas & Follow-up ({company.activities.length})</p>
              <button
                onClick={() => setShowActForm((v) => !v)}
                className={`text-[11px] font-bold ${t.primary}`}
              >
                + Tambah Aktivitas
              </button>
            </div>

            {showActForm && (
              <div className={`p-2.5 rounded-xl border ${t.border} ${t.surfaceVar} space-y-2`}>
                <div className="flex gap-1.5">
                  {['WhatsApp', 'Meeting', 'Telepon', 'Email'].map((ch) => (
                    <button
                      key={ch}
                      onClick={() => setActChannel(ch)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-semibold border ${
                        actChannel === ch
                          ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
                          : `${t.border} ${t.inputBg}`
                      }`}
                    >
                      {ch}
                    </button>
                  ))}
                </div>
                <input
                  value={actSummary}
                  onChange={(e) => setActSummary(e.target.value)}
                  placeholder="Ringkasan follow-up / komunikasi *"
                  className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
                />
                <input
                  type="date"
                  value={actDate}
                  onChange={(e) => setActDate(e.target.value)}
                  className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
                />
                <button
                  onClick={() => {
                    if (!actSummary.trim()) return;
                    onAddActivity({
                      activityType: 'Follow-up',
                      channel: actChannel,
                      summary: actSummary.trim(),
                      detail: '',
                      nextFollowUpDate: actDate,
                      isFollowUpDone: false,
                      createdBy: currentStaffId,
                    });
                    setActSummary('');
                    setShowActForm(false);
                  }}
                  className="w-full py-1.5 rounded-lg bg-[#FFDB00] text-[#111111] font-bold"
                >
                  Simpan Follow-up
                </button>
              </div>
            )}

            {company.activities.map((act) => (
              <div key={act.id} className={`p-2 rounded-xl border ${t.border} flex items-start gap-2`}>
                <input
                  type="checkbox"
                  checked={act.isFollowUpDone}
                  onChange={(e) => onToggleFollowUp(act.id, e.target.checked)}
                  className="mt-0.5 accent-[#0058A3]"
                />
                <div className="min-w-0 flex-1">
                  <p className={`font-semibold ${act.isFollowUpDone ? 'line-through opacity-60' : ''}`}>
                    [{act.channel}] {act.summary}
                  </p>
                  <p className={`text-[10px] ${t.textSec}`}>
                    {act.nextFollowUpDate ? `Target: ${act.nextFollowUpDate} • ` : ''}
                    {act.createdAt}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
