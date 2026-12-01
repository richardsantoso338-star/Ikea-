import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  BadgePercent,
  Building2,
  Calculator,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  Lock,
  Plus,
  RotateCcw,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  B2B_PROSPECT_STATUSES,
  B2bActivity,
  B2bCompany,
  B2bCompanyDraft,
  B2bCompanyOrder,
  B2bPic,
  B2bProspectStatus,
  StoreProduct,
  ThemeTokens,
  WorkScheduleItem,
} from '../types/crm';
import { formatIdr, formatLateDurationLabel, getEffectivePrice } from '../data/seedData';
import { CrmScheduleIcon } from './InternalIcons';

interface CompanyDiscountPayload {
  discountPercent: number;
  discountFixedIdr: number;
  discountCode: string;
  discountNote: string;
  discountedValueIdr: number;
}

export interface InternalStaffUserOption {
  identifier: string;
  fullName: string;
  department?: string;
}

export interface NewWorkSchedulePayload {
  companyId: number;
  picUsername: string;
  activityTitle: string;
  notes: string;
  scheduledDate: string;
  dueDate: string;
  dueTime: string;
}

export interface InitialCompanyScheduleInput {
  picUsername: string;
  activityTitle: string;
  notes: string;
  scheduledDate: string;
  dueDate: string;
  dueTime: string;
}

interface CrmB2bModuleProps {
  t: ThemeTokens;
  isAdmin: boolean;
  currentStaffId: string;
  internalStaffUsers: InternalStaffUserOption[];
  companies: B2bCompany[];
  workSchedules: WorkScheduleItem[];
  products: StoreProduct[];
  b2bDraft: B2bCompanyDraft | null;
  b2cCustomersCount: number;
  b2cPaidSalesIdr: number;
  activeSubTab: 'dashboard' | 'prospects' | 'customers' | 'followups';
  onSaveDraft: (draft: B2bCompanyDraft | null) => void;
  onAddCompany: (
    company: Omit<B2bCompany, 'id' | 'createdAt' | 'activities'>,
    initialSchedule?: InitialCompanyScheduleInput
  ) => void;
  onUpdateCompany: (id: number, updated: Partial<B2bCompany>) => void;
  onConvertToCustomer: (id: number, approvedAtIso?: string) => void;
  onAddActivity: (companyId: number, activity: Omit<B2bActivity, 'id' | 'createdAt'>) => void;
  onToggleFollowUp: (companyId: number, activityId: number, done: boolean) => void;
  onAddWorkSchedule: (payload: NewWorkSchedulePayload) => void;
  onToggleWorkSchedule: (scheduleId: number, done: boolean) => void;
  onAddB2bOrder: (
    companyId: number,
    order: Omit<B2bCompanyOrder, 'id' | 'orderNumber' | 'createdAt' | 'orderDateMs'>
  ) => void;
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

function normalizeCompanyKey(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/^(pt|cv|ud|pd|tbk)\.?\s+/i, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function formatIsoDateDisplay(iso: string): string {
  const clean = iso.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean || '-';
  const [y, m, d] = clean.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

const SCHEDULE_AGENDAS = [
  'Pengajuan Pertemuan',
  'Presentasi Katalog & Sampel',
  'Kirim Penawaran Resmi (Quotation)',
  'Survey Lokasi & Tata Ruang',
  'Negosiasi Termin & Kontrak',
  'Follow-up Persetujuan PO',
];

export default function CrmB2bModule({
  t,
  isAdmin,
  currentStaffId,
  internalStaffUsers,
  companies,
  workSchedules,
  products,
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
  onAddWorkSchedule,
  onToggleWorkSchedule,
  onAddB2bOrder,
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
  const [openDiscountInProfile, setOpenDiscountInProfile] = useState(false);
  const [openOrderInProfile, setOpenOrderInProfile] = useState(false);

  // Jadwal & Ambil Data state
  const [scheduleSubMode, setScheduleSubMode] = useState<'list' | 'capture'>('list');
  const [selectedPicFilter, setSelectedPicFilter] = useState<string>('ALL');
  const [scheduleStatusFilter, setScheduleStatusFilter] = useState<'ALL' | 'OPEN' | 'LATE' | 'DONE'>('ALL');
  const [showLegacyFollowUps, setShowLegacyFollowUps] = useState(false);

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [captureCompanyQuery, setCaptureCompanyQuery] = useState('');
  const [captureCompanyId, setCaptureCompanyId] = useState<number | null>(null);
  const [capturePicUsername, setCapturePicUsername] = useState<string>(
    internalStaffUsers.find((u) => u.identifier === currentStaffId)?.identifier ||
      internalStaffUsers[0]?.identifier ||
      currentStaffId
  );
  const [captureAgenda, setCaptureAgenda] = useState<string>('Pengajuan Pertemuan');
  const [captureNotes, setCaptureNotes] = useState<string>('');
  const [captureScheduledDate, setCaptureScheduledDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [captureDueDate, setCaptureDueDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [captureDueTime, setCaptureDueTime] = useState<string>('17:00');

  const nonArchivedCompanies = useMemo(
    () => companies.filter((c) => !c.isArchived),
    [companies]
  );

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

  const openSchedules = useMemo(
    () => workSchedules.filter((w) => w.status !== 'Selesai'),
    [workSchedules]
  );
  const overdueSchedules = useMemo(() => {
    const now = Date.now();
    return workSchedules.filter((w) => w.status !== 'Selesai' && now > w.deadlineMs);
  }, [workSchedules]);

  const captureSuggestions = useMemo(() => {
    const q = captureCompanyQuery.trim().toLowerCase();
    if (!q) return nonArchivedCompanies.slice(0, 8);
    return nonArchivedCompanies
      .filter(
        (c) =>
          c.ptName.toLowerCase().includes(q) ||
          (c.brandName || '').toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q) ||
          c.industry.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [nonArchivedCompanies, captureCompanyQuery]);

  const resolvedCaptureCompany = useMemo(() => {
    if (captureCompanyId !== null) {
      const exact = nonArchivedCompanies.find((c) => c.id === captureCompanyId);
      if (exact) return exact;
    }
    const q = normalizeCompanyKey(captureCompanyQuery);
    if (q.length < 3) return null;
    return (
      nonArchivedCompanies.find((c) => {
        const ck = normalizeCompanyKey(c.ptName);
        const bk = normalizeCompanyKey(c.brandName || '');
        return ck === q || (bk && bk === q) || (q.length >= 4 && ck.includes(q));
      }) || null
    );
  }, [captureCompanyId, captureCompanyQuery, nonArchivedCompanies]);

  const selectCompanyForSchedule = (comp: B2bCompany) => {
    setCaptureCompanyId(comp.id);
    setCaptureCompanyQuery(comp.ptName);
    const matchingStaff = internalStaffUsers.find(
      (u) => u.identifier.toUpperCase() === (comp.assignedStaff || '').toUpperCase()
    );
    if (matchingStaff) {
      setCapturePicUsername(matchingStaff.identifier);
    }
  };

  const filteredWorkSchedules = useMemo(() => {
    const now = Date.now();
    return workSchedules
      .filter((w) => {
        if (selectedPicFilter !== 'ALL' && w.picUsername.toUpperCase() !== selectedPicFilter.toUpperCase()) {
          return false;
        }
        const isLate = w.status !== 'Selesai' && now > w.deadlineMs;
        if (scheduleStatusFilter === 'OPEN' && w.status === 'Selesai') return false;
        if (scheduleStatusFilter === 'LATE' && !isLate) return false;
        if (scheduleStatusFilter === 'DONE' && w.status !== 'Selesai') return false;
        return true;
      })
      .slice()
      .sort((a, b) => {
        const aDone = a.status === 'Selesai' ? 1 : 0;
        const bDone = b.status === 'Selesai' ? 1 : 0;
        if (aDone !== bDone) return aDone - bDone;
        const aLate = a.status !== 'Selesai' && now > a.deadlineMs ? 0 : 1;
        const bLate = b.status !== 'Selesai' && now > b.deadlineMs ? 0 : 1;
        if (aLate !== bLate) return aLate - bLate;
        return a.deadlineMs - b.deadlineMs;
      });
  }, [workSchedules, selectedPicFilter, scheduleStatusFilter]);

  const discountedCompanies = useMemo(
    () => nonArchivedCompanies.filter((c) => hasCompanyDiscount(c)),
    [nonArchivedCompanies]
  );
  const totalB2bDiscountSavings = useMemo(
    () =>
      discountedCompanies.reduce(
        (sum, c) => sum + Math.max(0, (c.estimatedValueIdr || 0) - getCompanyNetValue(c)),
        0
      ),
    [discountedCompanies]
  );

  const detailCompany = useMemo(
    () => companies.find((c) => c.id === detailCompanyId) || null,
    [companies, detailCompanyId]
  );

  const openProfileModal = (
    companyId: number,
    expandDiscount = false,
    expandOrder = false
  ) => {
    setOpenDiscountInProfile(expandDiscount);
    setOpenOrderInProfile(expandOrder);
    setDetailCompanyId(companyId);
  };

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
              <p className={`text-[10px] ${t.textSec}`}>Jadwal Tim PIC Aktif</p>
              <p className="text-base font-bold mt-0.5">{openSchedules.length}</p>
              {overdueSchedules.length > 0 && (
                <p className="text-[9px] font-bold text-red-400 mt-0.5">
                  {overdueSchedules.length} telat (terkirim ke Admin)
                </p>
              )}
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
                    onClick={() => openProfileModal(comp.id)}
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

                    {comp.isCustomer && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-400 text-[9px] font-semibold">
                          Disetujui: {comp.approvedAt || comp.convertedAt || '-'}
                        </span>
                        {isAdmin && (
                          <span className="px-2 py-0.5 rounded-full bg-[#FFDB00]/20 text-[#FFDB00] text-[9px] font-bold">
                            Sudah Pesan: {(comp.orders || []).length}x
                          </span>
                        )}
                      </div>
                    )}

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
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openProfileModal(comp.id, true)}
                          className="px-2.5 py-1 rounded-xl bg-[#FFDB00]/15 border border-[#FFDB00]/50 text-[#FFDB00] text-[11px] font-bold flex items-center gap-1 hover:bg-[#FFDB00]/25"
                        >
                          <BadgePercent className="w-3 h-3" />
                          {discounted ? 'Ubah Diskon' : 'Beri Diskon'}
                        </button>
                        <button
                          onClick={() => openProfileModal(comp.id, false)}
                          className={`px-3 py-1 rounded-xl border ${t.border} text-[11px] font-semibold flex items-center gap-1 hover:border-[#0058A3]`}
                        >
                          <Building2 className="w-3 h-3" />
                          Buka Profil
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* TAB 4: JADWAL TIM PIC & AMBIL DATA */}
      {activeSubTab === 'followups' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-[#0058A3]/25 border border-[#0058A3]/50 flex items-center justify-center text-sky-400">
                <CrmScheduleIcon className="w-4 h-4" active variant="staff" />
              </div>
              <div>
                <h3 className="text-sm font-bold">Jadwal Kerja Tim PIC B2B</h3>
                <p className={`text-[10px] ${t.textSec}`}>
                  {openSchedules.length} aktif · {overdueSchedules.length} melewati batas waktu
                </p>
              </div>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setScheduleSubMode('list')}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border ${
                  scheduleSubMode === 'list'
                    ? 'bg-[#0058A3] text-white border-[#FFDB00]'
                    : `${t.border} ${t.surface}`
                }`}
              >
                Jadwal Per PIC
              </button>
              <button
                type="button"
                onClick={() => setScheduleSubMode('capture')}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border flex items-center gap-1 ${
                  scheduleSubMode === 'capture'
                    ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
                    : 'bg-[#FFDB00]/15 text-[#FFDB00] border-[#FFDB00]/45'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Ambil Data &amp; Buat Jadwal
              </button>
            </div>
          </div>

          {/* MENU KHUSUS: AMBIL DATA PERUSAHAAN -> AUTO MASUK JADWAL */}
          {scheduleSubMode === 'capture' && (
            <div className={`p-3.5 rounded-2xl border border-[#FFDB00]/40 ${t.surface} space-y-3 text-xs`}>
              <div>
                <p className={`text-[11px] font-extrabold uppercase tracking-wider ${t.primary}`}>
                  Menu Ambil Data Perusahaan &amp; Buat Jadwal Otomatis
                </p>
                <p className={`text-[10.5px] ${t.textSec}`}>
                  Ketik atau pilih nama perusahaan untuk menarik data &amp; PIC otomatis, lalu isi
                  catatan serta tanggal batas waktu agar tidak lupa.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className={`text-[10.5px] font-bold ${t.textSec}`}>
                  1. Input / Cari Nama Perusahaan *
                </label>
                <div className="relative">
                  <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${t.textSec}`} />
                  <input
                    value={captureCompanyQuery}
                    onChange={(e) => {
                      setCaptureCompanyQuery(e.target.value);
                      setCaptureCompanyId(null);
                    }}
                    placeholder="Ketik nama PT / Brand perusahaan (contoh: Nusantara, Cakra, Sinar)..."
                    className={`w-full pl-8 pr-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#FFDB00]`}
                  />
                </div>
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {captureSuggestions.map((comp) => {
                    const selected = resolvedCaptureCompany?.id === comp.id;
                    return (
                      <button
                        key={comp.id}
                        type="button"
                        onClick={() => selectCompanyForSchedule(comp)}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border shrink-0 transition-colors ${
                          selected
                            ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00] font-extrabold'
                            : `${t.border} ${t.surfaceVar}`
                        }`}
                      >
                        {comp.ptName} ({comp.assignedStaff})
                      </button>
                    );
                  })}
                </div>
              </div>

              {resolvedCaptureCompany ? (
                <div className="p-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 space-y-1">
                  <p className="text-[11px] font-extrabold text-emerald-400">
                    Data Perusahaan Terambil: {resolvedCaptureCompany.ptName}
                  </p>
                  <p className={`text-[10px] ${t.textSec}`}>
                    {resolvedCaptureCompany.industry} • {resolvedCaptureCompany.city} • PIC Klien:{' '}
                    {resolvedCaptureCompany.pics[0]?.fullName || '-'} (
                    {resolvedCaptureCompany.pics[0]?.whatsappPhone || '-'}) • PIC Internal:{' '}
                    <strong className="text-white">{resolvedCaptureCompany.assignedStaff}</strong>
                  </p>
                </div>
              ) : (
                <div className={`p-2.5 rounded-xl border ${t.border} ${t.surfaceVar} text-[10.5px] ${t.textSec}`}>
                  Pilih perusahaan dari daftar cepat di atas atau ketik minimal 3 huruf nama PT yang
                  sudah terdaftar.
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className={`text-[10.5px] font-bold ${t.textSec}`}>
                    2. Tim PIC Internal (Khusus Username Tim) *
                  </span>
                  <select
                    value={capturePicUsername}
                    onChange={(e) => setCapturePicUsername(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs font-semibold`}
                  >
                    {internalStaffUsers.map((u) => (
                      <option key={u.identifier} value={u.identifier}>
                        {u.identifier} — {u.fullName}
                        {u.department ? ` (${u.department})` : ''}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className={`text-[10.5px] font-bold ${t.textSec}`}>3. Agenda Pekerjaan *</span>
                  <input
                    value={captureAgenda}
                    onChange={(e) => setCaptureAgenda(e.target.value)}
                    placeholder="cth: Pengajuan Pertemuan"
                    className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs`}
                  />
                </label>
              </div>

              <div className="flex flex-wrap gap-1">
                {SCHEDULE_AGENDAS.map((ag) => (
                  <button
                    key={ag}
                    type="button"
                    onClick={() => setCaptureAgenda(ag)}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                      captureAgenda === ag
                        ? 'bg-[#0058A3] text-white border-[#FFDB00]'
                        : `${t.border} ${t.surfaceVar} ${t.textSec}`
                    }`}
                  >
                    {ag}
                  </button>
                ))}
              </div>

              <label className="block space-y-1">
                <span className={`text-[10.5px] font-bold ${t.textSec}`}>
                  4. Catatan Pengingat Jadwal (biar tidak lupa) *
                </span>
                <textarea
                  rows={2}
                  value={captureNotes}
                  onChange={(e) => setCaptureNotes(e.target.value)}
                  placeholder="Tulis catatan penting, topik pertemuan, dokumen penawaran, atau detail follow-up..."
                  className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs`}
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <label className="space-y-1">
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>Tanggal Jadwal</span>
                  <input
                    type="date"
                    value={captureScheduledDate}
                    onChange={(e) => {
                      const v = e.target.value;
                      setCaptureScheduledDate(v);
                      if (!captureDueDate || captureDueDate < v) setCaptureDueDate(v);
                    }}
                    className={`w-full px-2.5 py-1.5 rounded-xl border ${t.border} ${t.inputBg} text-xs font-mono`}
                  />
                </label>
                <label className="space-y-1">
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>Batas Tanggal</span>
                  <input
                    type="date"
                    value={captureDueDate}
                    onChange={(e) => setCaptureDueDate(e.target.value)}
                    className={`w-full px-2.5 py-1.5 rounded-xl border ${t.border} ${t.inputBg} text-xs font-mono`}
                  />
                </label>
                <label className="space-y-1">
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>Batas Jam (WIB)</span>
                  <input
                    type="time"
                    value={captureDueTime}
                    onChange={(e) => setCaptureDueTime(e.target.value)}
                    className={`w-full px-2.5 py-1.5 rounded-xl border ${t.border} ${t.inputBg} text-xs font-mono`}
                  />
                </label>
              </div>

              <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/35 flex items-start gap-2 text-[10.5px] text-amber-300">
                <Clock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  Jika pekerjaan melewati batas tanggal &amp; jam tanpa diselesaikan, status otomatis
                  menjadi <strong>TELAT</strong> dan masuk ke menu{' '}
                  <strong>Notif Khusus Pekerjaan</strong> Admin.
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!resolvedCaptureCompany) {
                    onShowToast('Pilih atau ketik nama perusahaan B2B yang valid terlebih dahulu!');
                    return;
                  }
                  if (!captureNotes.trim()) {
                    onShowToast('Isi catatan jadwal agar tim PIC tidak lupa!');
                    return;
                  }
                  onAddWorkSchedule({
                    companyId: resolvedCaptureCompany.id,
                    picUsername: capturePicUsername,
                    activityTitle: captureAgenda.trim() || 'Pengajuan Pertemuan',
                    notes: captureNotes.trim(),
                    scheduledDate: captureScheduledDate || todayIso,
                    dueDate: captureDueDate || captureScheduledDate || todayIso,
                    dueTime: captureDueTime || '17:00',
                  });
                  setCaptureNotes('');
                  setCaptureCompanyQuery('');
                  setCaptureCompanyId(null);
                  setSelectedPicFilter(capturePicUsername);
                  setScheduleSubMode('list');
                  onShowToast(
                    `Jadwal "${captureAgenda.trim() || 'Pengajuan Pertemuan'}" masuk ke PIC ${capturePicUsername}!`
                  );
                }}
                className="w-full py-2.5 rounded-xl bg-[#FFDB00] text-[#111111] font-extrabold text-xs shadow-sm"
              >
                Ambil Data &amp; Masukkan ke Jadwal PIC
              </button>
            </div>
          )}

          {/* JADWAL PER TIM PIC INTERNAL */}
          {scheduleSubMode === 'list' && (
            <>
              <div className={`p-3 rounded-2xl border ${t.border} ${t.surface} space-y-2`}>
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 ${t.textSec}`}>
                    <Users className={`w-3.5 h-3.5 ${t.primary}`} />
                    Filter Jadwal Berdasarkan Tim PIC Internal
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedPicFilter(currentStaffId)}
                    className={`text-[10px] font-bold ${t.primary}`}
                  >
                    Jadwal Saya ({currentStaffId})
                  </button>
                </div>

                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setSelectedPicFilter('ALL')}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold border shrink-0 ${
                      selectedPicFilter === 'ALL'
                        ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
                        : `${t.border} ${t.surfaceVar}`
                    }`}
                  >
                    Semua PIC ({workSchedules.length})
                  </button>
                  {internalStaffUsers.map((staff) => {
                    const picList = workSchedules.filter(
                      (w) => w.picUsername.toUpperCase() === staff.identifier.toUpperCase()
                    );
                    const picOpen = picList.filter((w) => w.status !== 'Selesai').length;
                    const picLate = picList.filter(
                      (w) => w.status !== 'Selesai' && Date.now() > w.deadlineMs
                    ).length;
                    const active =
                      selectedPicFilter.toUpperCase() === staff.identifier.toUpperCase();
                    return (
                      <button
                        key={staff.identifier}
                        type="button"
                        onClick={() => setSelectedPicFilter(staff.identifier)}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold border shrink-0 flex items-center gap-1 ${
                          active
                            ? 'bg-[#0058A3] text-white border-[#FFDB00]'
                            : `${t.border} ${t.surfaceVar}`
                        }`}
                      >
                        <span>
                          PIC {staff.identifier} ({picOpen})
                        </span>
                        {picLate > 0 && (
                          <span className="px-1 py-0.2 rounded-full bg-red-500 text-white text-[8.5px] font-extrabold">
                            {picLate} telat
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="flex gap-1.5 overflow-x-auto">
                  {(
                    [
                      { id: 'ALL', label: 'Semua Status' },
                      { id: 'OPEN', label: 'Aktif' },
                      { id: 'LATE', label: `Telat (${overdueSchedules.length})` },
                      { id: 'DONE', label: 'Selesai' },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setScheduleStatusFilter(st.id)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border shrink-0 ${
                        scheduleStatusFilter === st.id
                          ? 'bg-[#0058A3] text-white border-[#FFDB00]'
                          : `${t.border} ${t.surfaceVar} ${t.textSec}`
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredWorkSchedules.length === 0 ? (
                <div className={`p-4 rounded-2xl border ${t.border} ${t.surface} text-xs ${t.textSec}`}>
                  Belum ada jadwal pada filter PIC ini. Klik &ldquo;Ambil Data &amp; Buat Jadwal&rdquo;
                  untuk menambahkan jadwal baru.
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredWorkSchedules.map((sched) => {
                    const isDone = sched.status === 'Selesai';
                    const isOverdue = !isDone && Date.now() > sched.deadlineMs;
                    const isToday = !isDone && !isOverdue && sched.scheduledDate === todayIso;
                    return (
                      <div
                        key={sched.id}
                        className={`p-3 rounded-2xl border ${
                          isOverdue
                            ? 'border-red-500/50 bg-red-500/5'
                            : isToday
                            ? 'border-[#FFDB00]/45 ' + t.surface
                            : `${t.border} ${t.surface}`
                        } space-y-2`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={isDone}
                              onChange={(e) => onToggleWorkSchedule(sched.id, e.target.checked)}
                              className="mt-1 accent-[#0058A3]"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="px-1.5 py-0.5 rounded bg-[#0058A3] text-[#FFDB00] font-mono text-[9.5px] font-extrabold">
                                  PIC {sched.picUsername}
                                </span>
                                <p className="text-xs font-extrabold truncate">{sched.ptName}</p>
                              </div>
                              <p
                                className={`text-[11px] font-bold mt-0.5 ${
                                  isDone ? 'line-through opacity-60' : ''
                                }`}
                              >
                                {sched.activityTitle}
                              </p>
                            </div>
                          </div>

                          <span
                            className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold shrink-0 flex items-center gap-1 ${
                              isDone
                                ? 'bg-emerald-500/20 text-emerald-400'
                                : isOverdue
                                ? 'bg-red-500/20 text-red-400 border border-red-500/40'
                                : isToday
                                ? 'bg-[#FFDB00]/20 text-[#FFDB00]'
                                : 'bg-sky-500/20 text-sky-400'
                            }`}
                          >
                            {isOverdue && <AlertTriangle className="w-2.5 h-2.5" />}
                            {isDone
                              ? 'Selesai'
                              : isOverdue
                              ? formatLateDurationLabel(sched.deadlineMs)
                              : isToday
                              ? 'Hari Ini'
                              : 'Terjadwal'}
                          </span>
                        </div>

                        <p className={`text-[11px] ${t.textSec} leading-snug`}>{sched.notes}</p>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/10 text-[10px]">
                          <div className={`space-y-0.5 ${t.textSec}`}>
                            <p>
                              Jadwal: <strong className="font-mono">{sched.scheduledDate}</strong> •
                              Batas Waktu:{' '}
                              <strong className={isOverdue ? 'text-red-400 font-mono' : 'font-mono'}>
                                {sched.dueDate} {sched.dueTime} WIB
                              </strong>
                            </p>
                            {isOverdue && (
                              <p className="text-red-400 font-semibold">
                                Terlambat — otomatis dikirim ke Notif Khusus Pekerjaan Admin
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => onToggleWorkSchedule(sched.id, !isDone)}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${
                                isDone
                                  ? `${t.border} ${t.surfaceVar}`
                                  : 'bg-emerald-600/20 text-emerald-400 border-emerald-500/40'
                              }`}
                            >
                              {isDone ? 'Buka Lagi' : 'Selesaikan'}
                            </button>
                            <button
                              type="button"
                              onClick={() => openProfileModal(sched.companyId)}
                              className={`text-[10px] font-bold ${t.primary}`}
                            >
                              Profil PT
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {pendingFollowUps.length > 0 && (
                <div className={`p-3 rounded-2xl border ${t.border} ${t.surface} space-y-2`}>
                  <button
                    type="button"
                    onClick={() => setShowLegacyFollowUps((v) => !v)}
                    className="w-full flex items-center justify-between text-xs font-bold"
                  >
                    <span>Catatan Follow-up Aktivitas PT ({pendingFollowUps.length})</span>
                    <span className={`text-[10px] ${t.primary}`}>
                      {showLegacyFollowUps ? 'Sembunyikan' : 'Tampilkan'}
                    </span>
                  </button>
                  {showLegacyFollowUps && (
                    <div className="space-y-1.5 pt-1">
                      {companies
                        .filter((c) => !c.isArchived)
                        .flatMap((c) =>
                          c.activities
                            .filter((a) => a.activityType === 'Follow-up' || a.nextFollowUpDate)
                            .map((a) => ({ comp: c, act: a }))
                        )
                        .map(({ comp, act }) => (
                          <div
                            key={`${comp.id}-${act.id}`}
                            className={`p-2.5 rounded-xl border ${t.border} ${t.surfaceVar} flex items-start gap-2`}
                          >
                            <input
                              type="checkbox"
                              checked={act.isFollowUpDone}
                              onChange={(e) => onToggleFollowUp(comp.id, act.id, e.target.checked)}
                              className="mt-1 accent-[#0058A3]"
                            />
                            <div className="flex-1 min-w-0">
                              <p className="text-[11px] font-bold">{comp.ptName}</p>
                              <p className={`text-[10px] ${act.isFollowUpDone ? 'line-through opacity-60' : ''}`}>
                                [{act.channel}] {act.summary}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => openProfileModal(comp.id)}
                              className={`text-[10px] font-bold ${t.primary}`}
                            >
                              Profil
                            </button>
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

      {/* ADD / EDIT COMPANY MODAL */}
      {showAddEditModal && (
        <AddOrEditB2bModal
          key={editingCompany ? `edit-${editingCompany.id}` : 'create-new'}
          t={t}
          products={products}
          existingCompanies={companies}
          internalStaffUsers={internalStaffUsers}
          initialCompany={editingCompany}
          savedDraft={editingCompany ? null : b2bDraft}
          defaultStaff={currentStaffId}
          onClose={() => setShowAddEditModal(false)}
          onOpenExistingCompany={(comp, openOrder) => {
            setShowAddEditModal(false);
            openProfileModal(comp.id, false, openOrder);
          }}
          onAutoSaveDraft={(draft) => {
            if (!editingCompany) onSaveDraft(draft);
          }}
          onSubmit={(payload, initialSchedule) => {
            if (editingCompany) {
              onUpdateCompany(editingCompany.id, payload);
              onShowToast(`Perusahaan ${payload.ptName} berhasil diperbarui!`);
            } else {
              onAddCompany(payload, initialSchedule);
              onSaveDraft(null);
              onShowToast(
                initialSchedule
                  ? `${payload.ptName} & jadwal PIC ${initialSchedule.picUsername} berhasil disimpan!`
                  : `${payload.ptName} ditambahkan ke B2B Prospects!`
              );
            }
            setShowAddEditModal(false);
          }}
        />
      )}

      {/* COMPANY DETAIL MODAL */}
      {detailCompany && (
        <B2bDetailModal
          key={`${detailCompany.id}-${openDiscountInProfile ? 'disc' : 'v'}-${openOrderInProfile ? 'ord' : 'v'}`}
          t={t}
          isAdmin={isAdmin}
          company={detailCompany}
          products={products}
          currentStaffId={currentStaffId}
          initialOpenDiscount={openDiscountInProfile}
          initialOpenOrder={openOrderInProfile}
          onClose={() => {
            setDetailCompanyId(null);
            setOpenDiscountInProfile(false);
            setOpenOrderInProfile(false);
          }}
          onEdit={() => {
            const target = detailCompany;
            setDetailCompanyId(null);
            setOpenDiscountInProfile(false);
            setOpenOrderInProfile(false);
            openEditDialog(target);
          }}
          onUpdateStatus={(status) => {
            onUpdateCompany(detailCompany.id, { prospectStatus: status });
            onShowToast(`Status prospek diperbarui ke ${status}`);
          }}
          onUpdateCompany={(patch) => {
            onUpdateCompany(detailCompany.id, patch);
          }}
          onConvertToCustomer={(approvedAtIso) => {
            onConvertToCustomer(detailCompany.id, approvedAtIso);
            onShowToast(
              `${detailCompany.ptName} resmi menjadi Customer B2B (Disetujui: ${formatIsoDateDisplay(
                approvedAtIso
              )})!`
            );
          }}
          onAddOrder={(orderPayload) => {
            onAddB2bOrder(detailCompany.id, orderPayload);
            onShowToast(
              `Pembelian ${orderPayload.qty}x ${orderPayload.productName} untuk ${detailCompany.ptName} berhasil disimpan!`
            );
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
            onShowToast(
              `Diskon langsung diterapkan ke ${detailCompany.ptName} (Harga Net: ${formatIdr(
                payload.discountedValueIdr
              )})!`
            );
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

function AddOrEditB2bModal({
  t,
  products,
  existingCompanies,
  internalStaffUsers,
  initialCompany,
  savedDraft,
  defaultStaff,
  onClose,
  onOpenExistingCompany,
  onAutoSaveDraft,
  onSubmit,
}: {
  t: ThemeTokens;
  products: StoreProduct[];
  existingCompanies: B2bCompany[];
  internalStaffUsers: InternalStaffUserOption[];
  initialCompany: B2bCompany | null;
  savedDraft: B2bCompanyDraft | null;
  defaultStaff: string;
  onClose: () => void;
  onOpenExistingCompany: (comp: B2bCompany, openOrder: boolean) => void;
  onAutoSaveDraft: (draft: B2bCompanyDraft | null) => void;
  onSubmit: (
    data: Omit<B2bCompany, 'id' | 'createdAt' | 'activities'>,
    initialSchedule?: InitialCompanyScheduleInput
  ) => void;
}) {
  const isCreate = !initialCompany;
  const seed = initialCompany || savedDraft;

  const resolveValidInternalPic = (candidate?: string): string => {
    const clean = (candidate || '').trim();
    const matched = internalStaffUsers.find(
      (u) => u.identifier.toUpperCase() === clean.toUpperCase()
    );
    if (matched) return matched.identifier;
    const defMatch = internalStaffUsers.find(
      (u) => u.identifier.toUpperCase() === defaultStaff.toUpperCase()
    );
    return defMatch?.identifier || internalStaffUsers[0]?.identifier || defaultStaff;
  };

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
  const [estimatedValueText, setEstimatedValueText] = useState(
    initialCompany
      ? String(initialCompany.estimatedValueIdr || '')
      : savedDraft?.estimatedValueText || ''
  );

  // Goods price helper + manual discount inside B2B form
  const [selectedProdId, setSelectedProdId] = useState<number>(products[0]?.id || 1);
  const [selectedProdQty, setSelectedProdQty] = useState<number>(10);
  const [discountPercent, setDiscountPercent] = useState<number>(
    initialCompany
      ? initialCompany.discountPercent || 0
      : savedDraft?.discountPercent || 0
  );
  const [discountFixedText, setDiscountFixedText] = useState<string>(
    initialCompany
      ? initialCompany.discountFixedIdr
        ? String(initialCompany.discountFixedIdr)
        : ''
      : savedDraft?.discountFixedText || ''
  );
  const [discountCode, setDiscountCode] = useState<string>(
    initialCompany?.discountCode || savedDraft?.discountCode || 'IKEA-B2B-MANUAL'
  );
  const [discountNote, setDiscountNote] = useState<string>(
    initialCompany?.discountNote || savedDraft?.discountNote || ''
  );

  const [cooperationNotes, setCooperationNotes] = useState(seed?.cooperationNotes || '');
  const [assignedStaff, setAssignedStaff] = useState(() =>
    resolveValidInternalPic(seed?.assignedStaff || defaultStaff)
  );
  const [prospectStatus, setProspectStatus] = useState<B2bProspectStatus>(
    seed?.prospectStatus || 'New Lead'
  );
  const [initialNote, setInitialNote] = useState(seed?.initialCommunicationNote || '');

  // Optional initial schedule when adding a new client
  const [createInitialSchedule, setCreateInitialSchedule] = useState<boolean>(isCreate);
  const [initSchedAgenda, setInitSchedAgenda] = useState<string>('Pengajuan Pertemuan');
  const [initSchedDate, setInitSchedDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [initSchedDueTime, setInitSchedDueTime] = useState<string>('17:00');
  const [initSchedNotes, setInitSchedNotes] = useState<string>('');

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

  const selectedProductObj = useMemo(
    () => products.find((p) => p.id === selectedProdId) || products[0] || null,
    [products, selectedProdId]
  );

  const grossDealValue = Number(estimatedValueText.replace(/\D/g, '')) || 0;
  const fixedDiscountValue = Number(discountFixedText.replace(/\D/g, '')) || 0;
  const liveDiscountBreakdown = useMemo(
    () => computeDiscountBreakdown(grossDealValue, discountPercent, fixedDiscountValue),
    [grossDealValue, discountPercent, fixedDiscountValue]
  );

  const handleFillFromProduct = () => {
    if (!selectedProductObj) return;
    const qty = Math.max(1, selectedProdQty);
    const total = qty * getEffectivePrice(selectedProductObj);
    setInterestedProduct(`${qty}x ${selectedProductObj.name}`);
    setEstimatedValueText(String(total));
  };

  useEffect(() => {
    if (!isCreate) return;
    const hasMeaningfulInput =
      ptName.trim() !== '' ||
      brandName.trim() !== '' ||
      city.trim() !== '' ||
      companyPhone.trim() !== '' ||
      companyEmail.trim() !== '' ||
      estimatedValueText.trim() !== '' ||
      discountPercent > 0 ||
      discountFixedText.trim() !== '' ||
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
        businessNeeds: '',
        estimatedValueText,
        discountPercent,
        discountFixedText,
        discountCode,
        discountNote,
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
    estimatedValueText,
    discountPercent,
    discountFixedText,
    discountCode,
    discountNote,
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
    const validStaff = internalStaffUsers.find(
      (u) => u.identifier.toUpperCase() === assignedStaff.trim().toUpperCase()
    );
    if (!validStaff) {
      setErrorMsg('Pilih Tim PIC Internal dari daftar username tim internal yang terdaftar (*).');
      return;
    }

    const nextEstimated = Number(estimatedValueText.replace(/\D/g, '')) || 0;
    const nextFixed = Number(discountFixedText.replace(/\D/g, '')) || 0;
    const hasManualDisc = discountPercent > 0 || nextFixed > 0;
    const nextBreakdown = computeDiscountBreakdown(nextEstimated, discountPercent, nextFixed);

    const schedulePayload: InitialCompanyScheduleInput | undefined =
      isCreate && createInitialSchedule
        ? {
            picUsername: validStaff.identifier,
            activityTitle: initSchedAgenda.trim() || 'Pengajuan Pertemuan',
            notes:
              initSchedNotes.trim() ||
              `Jadwal awal ${initSchedAgenda.trim() || 'Pengajuan Pertemuan'} bersama ${ptName.trim()}`,
            scheduledDate: initSchedDate || new Date().toISOString().slice(0, 10),
            dueDate: initSchedDate || new Date().toISOString().slice(0, 10),
            dueTime: initSchedDueTime || '17:00',
          }
        : undefined;

    setErrorMsg(null);
    onSubmit(
      {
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
        businessNeeds: initialCompany?.businessNeeds || '',
        estimatedValueIdr: nextEstimated,
        discountPercent: hasManualDisc ? discountPercent : 0,
        discountFixedIdr: hasManualDisc ? nextFixed : 0,
        discountCode: hasManualDisc ? discountCode.trim() || 'IKEA-B2B-MANUAL' : undefined,
        discountNote: hasManualDisc ? discountNote.trim() : undefined,
        discountedValueIdr: hasManualDisc ? nextBreakdown.net : undefined,
        cooperationNotes: cooperationNotes.trim(),
        assignedStaff: validStaff.identifier,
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
      },
      schedulePayload
    );
  };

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
            <h3 className="text-sm font-bold truncate">
              {isCreate ? 'Tambah Klien B2B (Add Company)' : 'Edit Perusahaan B2B'}
            </h3>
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
          {isCreate &&
            (() => {
              const qKey = normalizeCompanyKey(ptName);
              if (qKey.length < 3) return null;
              const matched = existingCompanies.find((c) => {
                const cKey = normalizeCompanyKey(c.ptName);
                const bKey = normalizeCompanyKey(c.brandName || '');
                return (
                  cKey === qKey ||
                  (bKey && bKey === qKey) ||
                  (qKey.length >= 5 && (cKey.includes(qKey) || qKey.includes(cKey)))
                );
              });
              if (!matched) return null;
              return matched.isCustomer ? (
                <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/45 space-y-1.5">
                  <p className="text-[11px] font-extrabold text-emerald-400">
                    Perusahaan Sudah Terdaftar &amp; Resmi Jadi Klien: {matched.ptName}
                  </p>
                  <p className={`text-[10px] ${t.textSec}`}>
                    Disetujui: {matched.approvedAt || matched.convertedAt || '-'} • Tim internal
                    dapat langsung menginput data pembelian ke profil perusahaan ini tanpa membuat
                    data baru.
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenExistingCompany(matched, true)}
                    className="w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold flex items-center justify-center gap-1"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    Langsung Input Pembelian ke Klien Ini
                  </button>
                </div>
              ) : (
                <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/45 space-y-1.5">
                  <p className="text-[11px] font-extrabold text-amber-300">
                    Perusahaan Sudah Ada di Prospek: {matched.ptName}
                  </p>
                  <p className={`text-[10px] ${t.textSec}`}>
                    Status saat ini masih Prospek ({matched.prospectStatus}). Pembelian tidak dapat
                    ditambahkan sebelum perusahaan disetujui menjadi Klien Resmi.
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenExistingCompany(matched, false)}
                    className="w-full py-1.5 rounded-lg bg-[#FFDB00] text-[#111111] text-[11px] font-extrabold"
                  >
                    Buka Profil Prospek
                  </button>
                </div>
              );
            })()}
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
            C. Harga Barang, Diskon Manual & Status Prospek
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className={`text-[10px] font-semibold ${t.textSec}`}>Sumber Lead</span>
              <input
                value={leadSource}
                onChange={(e) => setLeadSource(e.target.value)}
                placeholder="Sumber Lead"
                className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
              />
            </label>
            <label className="space-y-1">
              <span className={`text-[10px] font-bold ${t.primary}`}>
                Tim PIC Internal (Khusus Username Tim) *
              </span>
              <select
                value={assignedStaff}
                onChange={(e) => setAssignedStaff(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl border border-[#0058A3]/60 ${t.inputBg} font-semibold`}
              >
                {internalStaffUsers.map((u) => (
                  <option key={u.identifier} value={u.identifier}>
                    {u.identifier} — {u.fullName}
                    {u.department ? ` (${u.department})` : ''}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {isCreate && (
            <div className={`p-3 rounded-xl border border-[#0058A3]/45 ${t.surfaceVar} space-y-2`}>
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-[11px] font-extrabold flex items-center gap-1.5">
                  <Calendar className={`w-3.5 h-3.5 ${t.primary}`} />
                  Jadwal Awal Tim PIC ({assignedStaff})
                </span>
                <input
                  type="checkbox"
                  checked={createInitialSchedule}
                  onChange={(e) => setCreateInitialSchedule(e.target.checked)}
                  className="accent-[#0058A3]"
                />
              </label>
              {createInitialSchedule && (
                <div className="space-y-2 pt-1">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    <select
                      value={initSchedAgenda}
                      onChange={(e) => setInitSchedAgenda(e.target.value)}
                      className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} text-[11px]`}
                    >
                      {SCHEDULE_AGENDAS.map((ag) => (
                        <option key={ag} value={ag}>
                          {ag}
                        </option>
                      ))}
                    </select>
                    <div className="grid grid-cols-2 gap-1">
                      <input
                        type="date"
                        value={initSchedDate}
                        onChange={(e) => setInitSchedDate(e.target.value)}
                        className={`px-2 py-1.5 rounded-lg border ${t.border} ${t.inputBg} text-[10.5px] font-mono`}
                      />
                      <input
                        type="time"
                        value={initSchedDueTime}
                        onChange={(e) => setInitSchedDueTime(e.target.value)}
                        className={`px-2 py-1.5 rounded-lg border ${t.border} ${t.inputBg} text-[10.5px] font-mono`}
                      />
                    </div>
                  </div>
                  <input
                    value={initSchedNotes}
                    onChange={(e) => setInitSchedNotes(e.target.value)}
                    placeholder="Catatan jadwal awal (cth: Pengajuan pertemuan hari ini pukul 14:00)"
                    className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} text-[11px]`}
                  />
                </div>
              )}
            </div>
          )}

          {selectedProductObj && (
            <div className={`p-2.5 rounded-xl border ${t.border} ${t.surfaceVar} space-y-2`}>
              <p className="text-[10px] font-bold flex items-center gap-1">
                <Calculator className={`w-3 h-3 ${t.primary}`} />
                Hitung Harga Barang IKEA Otomatis (Opsional)
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                <select
                  value={selectedProdId}
                  onChange={(e) => setSelectedProdId(Number(e.target.value))}
                  className={`col-span-2 px-2 py-1.5 rounded-lg border ${t.border} ${t.inputBg} text-[11px]`}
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
                  value={selectedProdQty}
                  onChange={(e) => setSelectedProdQty(Math.max(1, Number(e.target.value) || 1))}
                  placeholder="Qty"
                  className={`px-2 py-1.5 rounded-lg border ${t.border} ${t.inputBg} text-[11px] font-mono`}
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className={`text-[10px] font-mono ${t.textSec}`}>
                  Subtotal: {formatIdr(Math.max(1, selectedProdQty) * getEffectivePrice(selectedProductObj))}
                </span>
                <button
                  type="button"
                  onClick={handleFillFromProduct}
                  className="px-2.5 py-1 rounded-lg bg-[#0058A3] text-white text-[10px] font-bold"
                >
                  Terapkan Harga Barang
                </button>
              </div>
            </div>
          )}

          <input
            value={interestedProduct}
            onChange={(e) => setInterestedProduct(e.target.value)}
            placeholder="Produk IKEA yang Diminati"
            className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
          />
          <input
            value={estimatedValueText}
            onChange={(e) => setEstimatedValueText(e.target.value.replace(/\D/g, ''))}
            placeholder="Harga Barang / Estimasi Nilai Kerja Sama (IDR), misal: 35000000"
            className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} font-mono`}
          />

          {/* Manual B2B Discount Section inside Add/Edit Company */}
          <div className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} space-y-2`}>
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold flex items-center gap-1">
                <BadgePercent className={`w-3.5 h-3.5 ${t.primary}`} />
                Diskon Manual B2B (Langsung Terhitung)
              </p>
              {(discountPercent > 0 || fixedDiscountValue > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    setDiscountPercent(0);
                    setDiscountFixedText('');
                  }}
                  className="text-[10px] font-semibold text-red-400 flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1">
              {[0, 5, 10, 12, 15, 20, 25].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setDiscountPercent(pct)}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                    discountPercent === pct
                      ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
                      : `${t.border} ${t.inputBg}`
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <div className="space-y-0.5">
                <label className={`text-[10px] ${t.textSec}`}>Diskon Persen (%)</label>
                <input
                  type="number"
                  min={0}
                  max={90}
                  value={discountPercent}
                  onChange={(e) =>
                    setDiscountPercent(Math.max(0, Math.min(90, Number(e.target.value) || 0)))
                  }
                  className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                />
              </div>
              <div className="space-y-0.5">
                <label className={`text-[10px] ${t.textSec}`}>Potongan Nominal (IDR)</label>
                <input
                  value={discountFixedText}
                  onChange={(e) => setDiscountFixedText(e.target.value.replace(/\D/g, ''))}
                  placeholder="cth: 1500000"
                  className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                value={discountCode}
                onChange={(e) => setDiscountCode(e.target.value.toUpperCase())}
                placeholder="Kode / Label Diskon"
                className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono text-[11px]`}
              />
              <input
                value={discountNote}
                onChange={(e) => setDiscountNote(e.target.value)}
                placeholder="Catatan diskon (opsional)"
                className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} text-[11px]`}
              />
            </div>
            <div className="pt-1.5 border-t border-white/10 space-y-0.5 text-[11px]">
              <div className="flex justify-between">
                <span className={t.textSec}>Nilai Bruto</span>
                <span className="font-mono">{formatIdr(liveDiscountBreakdown.gross)}</span>
              </div>
              <div className="flex justify-between text-amber-400">
                <span>Potongan Diskon</span>
                <span className="font-mono">- {formatIdr(liveDiscountBreakdown.totalCut)}</span>
              </div>
              <div className="flex justify-between text-xs font-extrabold">
                <span>Harga Akhir Otomatis</span>
                <span className="font-mono text-emerald-400">
                  {formatIdr(liveDiscountBreakdown.net)}
                </span>
              </div>
            </div>
          </div>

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
            className="flex-1 py-2.5 rounded-xl bg-[#FFDB00] text-[#111111] text-xs font-extrabold shadow-sm"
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
  isAdmin,
  company,
  products,
  currentStaffId,
  initialOpenDiscount = false,
  initialOpenOrder = false,
  onClose,
  onEdit,
  onUpdateStatus,
  onUpdateCompany,
  onConvertToCustomer,
  onAddOrder,
  onToggleArchive,
  onAddPic,
  onDeletePic,
  onAddActivity,
  onToggleFollowUp,
  onApplyDiscount,
  onClearDiscount,
}: {
  t: ThemeTokens;
  isAdmin: boolean;
  company: B2bCompany;
  products: StoreProduct[];
  currentStaffId: string;
  initialOpenDiscount?: boolean;
  initialOpenOrder?: boolean;
  onClose: () => void;
  onEdit: () => void;
  onUpdateStatus: (status: B2bProspectStatus) => void;
  onUpdateCompany: (patch: Partial<B2bCompany>) => void;
  onConvertToCustomer: (approvedAtIso: string) => void;
  onAddOrder: (
    order: Omit<B2bCompanyOrder, 'id' | 'orderNumber' | 'createdAt' | 'orderDateMs'>
  ) => void;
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
  const [actDate, setActDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [approveDate, setApproveDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [editingApproveDate, setEditingApproveDate] = useState(false);
  const [customApproveDateText, setCustomApproveDateText] = useState(
    () => company.approvedAt || new Date().toISOString().slice(0, 10)
  );

  // Client-only purchase input state
  const [showOrderForm, setShowOrderForm] = useState(initialOpenOrder && company.isCustomer);
  const [ordProdId, setOrdProdId] = useState<number>(products[0]?.id || 1);
  const [ordQty, setOrdQty] = useState<number>(5);
  const [ordGrossText, setOrdGrossText] = useState<string>(() => {
    const p = products[0];
    return p ? String(5 * getEffectivePrice(p)) : '';
  });
  const [ordDiscPct, setOrdDiscPct] = useState<number>(company.discountPercent || 0);
  const [ordDiscFixedText, setOrdDiscFixedText] = useState<string>(
    company.discountFixedIdr ? String(company.discountFixedIdr) : ''
  );
  const [ordDate, setOrdDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [ordPayStatus, setOrdPayStatus] = useState<
    'Lunas' | 'Termin B2B' | 'Menunggu Pembayaran'
  >('Lunas');
  const [ordNotes, setOrdNotes] = useState<string>('');

  const [showDiscountForm, setShowDiscountForm] = useState(initialOpenDiscount);
  const [baseValueText, setBaseValueText] = useState<string>(
    String(company.estimatedValueIdr || '')
  );
  const [prodIdForBase, setProdIdForBase] = useState<number>(products[0]?.id || 1);
  const [prodQtyForBase, setProdQtyForBase] = useState<number>(10);
  const [discPct, setDiscPct] = useState<number>(company.discountPercent || 10);
  const [discFixedText, setDiscFixedText] = useState<string>(
    company.discountFixedIdr ? String(company.discountFixedIdr) : ''
  );
  const [discCode, setDiscCode] = useState<string>(company.discountCode || 'IKEA-B2B-MANUAL');
  const [discNote, setDiscNote] = useState<string>(
    company.discountNote || 'Diskon manual B2B dari profil perusahaan'
  );

  const discounted = hasCompanyDiscount(company);
  const netValue = getCompanyNetValue(company);
  const baseValueNum = Number(baseValueText.replace(/\D/g, '')) || 0;
  const preview = computeDiscountBreakdown(
    baseValueNum,
    discPct,
    Number(discFixedText.replace(/\D/g, '')) || 0
  );
  const selectedBaseProd = useMemo(
    () => products.find((p) => p.id === prodIdForBase) || products[0] || null,
    [products, prodIdForBase]
  );
  const selectedOrdProd = useMemo(
    () => products.find((p) => p.id === ordProdId) || products[0] || null,
    [products, ordProdId]
  );
  const ordGrossNum = Number(ordGrossText.replace(/\D/g, '')) || 0;
  const ordBreakdown = computeDiscountBreakdown(
    ordGrossNum,
    ordDiscPct,
    Number(ordDiscFixedText.replace(/\D/g, '')) || 0
  );
  const companyOrders = useMemo(() => company.orders || [], [company.orders]);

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
            <div className="min-w-0 pr-1">
              <h3 className="text-sm font-bold truncate">{company.ptName}</h3>
              <p className={`text-[10px] ${t.primary}`}>
                {company.isCustomer ? 'B2B Customer Resmi' : `Prospect • ${company.prospectStatus}`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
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
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10"
              title="Kembali / Tutup"
              aria-label="Kembali / Tutup"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-3 text-xs">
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
              <strong>Harga / Estimasi Nilai:</strong>{' '}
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
                Diskon Aktif: {company.discountCode || 'MANUAL'} (
                {company.discountPercent ? `${company.discountPercent}%` : ''}
                {company.discountFixedIdr ? ` + ${formatIdr(company.discountFixedIdr)}` : ''})
                {company.discountNote ? ` — ${company.discountNote}` : ''}
              </p>
            )}
            {company.isCustomer && (
              <div className="pt-1.5 mt-1.5 border-t border-white/10 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px]">
                    <strong>Tanggal Persetujuan Klien:</strong>{' '}
                    <span className="text-emerald-400 font-semibold">
                      {company.approvedAt || company.convertedAt || '-'}
                    </span>
                    {company.convertedBy ? ` • oleh ${company.convertedBy}` : ''}
                  </p>
                  <button
                    type="button"
                    onClick={() => setEditingApproveDate((v) => !v)}
                    className={`text-[10px] font-bold ${t.primary}`}
                  >
                    {editingApproveDate ? 'Tutup' : 'Ubah Tgl'}
                  </button>
                </div>
                {editingApproveDate && (
                  <div className="flex items-center gap-1.5 pt-1">
                    <input
                      type="date"
                      value={customApproveDateText}
                      onChange={(e) => setCustomApproveDateText(e.target.value)}
                      className={`flex-1 px-2 py-1 rounded-lg border ${t.border} ${t.inputBg} text-[11px] font-mono`}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!customApproveDateText) return;
                        const ts = Date.parse(`${customApproveDateText}T10:00:00+07:00`);
                        onUpdateCompany({
                          approvedAt: formatIsoDateDisplay(customApproveDateText),
                          approvedAtMs: Number.isFinite(ts) ? ts : Date.now(),
                        });
                        setEditingApproveDate(false);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#FFDB00] text-[#111111] text-[10px] font-bold"
                    >
                      Simpan
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Direct Manual B2B Discount Action & Inline Calculator */}
          <div className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} space-y-2.5`}>
            <div className="flex items-center justify-between gap-2">
              <p className="font-bold flex items-center gap-1.5">
                <BadgePercent className={`w-4 h-4 ${t.primary}`} />
                Diskon Manual Perusahaan
              </p>
              <div className="flex items-center gap-1.5">
                {discounted && (
                  <button
                    type="button"
                    onClick={onClearDiscount}
                    className="px-2 py-1 rounded-lg border border-red-500/40 text-[10px] font-bold text-red-400"
                  >
                    Hapus
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowDiscountForm((v) => !v)}
                  className="px-3 py-1 rounded-lg bg-[#FFDB00] text-[#111111] text-[11px] font-extrabold shadow-sm"
                >
                  {showDiscountForm
                    ? 'Tutup'
                    : discounted
                    ? 'Ubah Diskon Manual'
                    : 'Beri Diskon Manual'}
                </button>
              </div>
            </div>

            {showDiscountForm && (
              <div className={`p-2.5 rounded-xl border ${t.border} ${t.surface} space-y-2`}>
                <div className="space-y-1">
                  <label className={`text-[10px] font-semibold ${t.textSec}`}>
                    Harga Barang / Nilai Deal Dasar (IDR)
                  </label>
                  <input
                    value={baseValueText}
                    onChange={(e) => setBaseValueText(e.target.value.replace(/\D/g, ''))}
                    placeholder="Harga dasar (IDR)"
                    className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                  />
                </div>

                {selectedBaseProd && (
                  <div className={`p-2 rounded-lg border ${t.border} ${t.surfaceVar} space-y-1.5`}>
                    <p className={`text-[10px] font-semibold ${t.textSec}`}>
                      Atau hitung cepat dari Harga Barang IKEA:
                    </p>
                    <div className="grid grid-cols-3 gap-1.5">
                      <select
                        value={prodIdForBase}
                        onChange={(e) => setProdIdForBase(Number(e.target.value))}
                        className={`col-span-2 px-2 py-1 rounded-lg border ${t.border} ${t.inputBg} text-[10px]`}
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
                        value={prodQtyForBase}
                        onChange={(e) =>
                          setProdQtyForBase(Math.max(1, Number(e.target.value) || 1))
                        }
                        className={`px-2 py-1 rounded-lg border ${t.border} ${t.inputBg} text-[10px] font-mono`}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const total =
                          Math.max(1, prodQtyForBase) * getEffectivePrice(selectedBaseProd);
                        setBaseValueText(String(total));
                      }}
                      className="w-full py-1 rounded-lg bg-[#0058A3] text-white text-[10px] font-bold"
                    >
                      Pakai Total Barang ({formatIdr(Math.max(1, prodQtyForBase) * getEffectivePrice(selectedBaseProd))})
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap gap-1">
                  {[0, 5, 10, 12, 15, 20, 25].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setDiscPct(pct)}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        discPct === pct
                          ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
                          : `${t.border} ${t.surfaceVar}`
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <div className="space-y-0.5">
                    <label className={`text-[10px] ${t.textSec}`}>Diskon (%)</label>
                    <input
                      type="number"
                      min={0}
                      max={90}
                      value={discPct}
                      onChange={(e) =>
                        setDiscPct(Math.max(0, Math.min(90, Number(e.target.value) || 0)))
                      }
                      placeholder="Diskon %"
                      className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <label className={`text-[10px] ${t.textSec}`}>Potongan (IDR)</label>
                    <input
                      value={discFixedText}
                      onChange={(e) => setDiscFixedText(e.target.value.replace(/\D/g, ''))}
                      placeholder="Potongan IDR"
                      className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    value={discCode}
                    onChange={(e) => setDiscCode(e.target.value.toUpperCase())}
                    placeholder="Kode / Label"
                    className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                  />
                  <input
                    value={discNote}
                    onChange={(e) => setDiscNote(e.target.value)}
                    placeholder="Catatan diskon"
                    className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
                  />
                </div>
                <div className={`p-2 rounded-lg border ${t.border} ${t.surfaceVar} space-y-0.5 text-[11px]`}>
                  <div className="flex justify-between">
                    <span className={t.textSec}>Nilai Bruto</span>
                    <span className="font-mono">{formatIdr(preview.gross)}</span>
                  </div>
                  <div className="flex justify-between text-amber-400">
                    <span>Potongan</span>
                    <span className="font-mono">- {formatIdr(preview.totalCut)}</span>
                  </div>
                  <div className="flex justify-between font-extrabold text-emerald-400">
                    <span>Harga Akhir Otomatis</span>
                    <span className="font-mono">{formatIdr(preview.net)}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const fixedNum = Number(discFixedText.replace(/\D/g, '')) || 0;
                    if (discPct <= 0 && fixedNum <= 0) return;
                    if (baseValueNum !== company.estimatedValueIdr) {
                      onUpdateCompany({ estimatedValueIdr: baseValueNum });
                    }
                    onApplyDiscount({
                      discountPercent: discPct,
                      discountFixedIdr: fixedNum,
                      discountCode: discCode.trim() || 'IKEA-B2B-MANUAL',
                      discountNote: discNote.trim() || 'Diskon manual B2B dari profil perusahaan',
                      discountedValueIdr: preview.net,
                    });
                    setShowDiscountForm(false);
                  }}
                  className="w-full py-2 rounded-lg bg-[#FFDB00] text-[#111111] font-extrabold shadow-sm"
                >
                  Terapkan Diskon Manual Sekarang
                </button>
              </div>
            )}
          </div>

          {!company.isCustomer && (
            <div className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} space-y-2.5`}>
              <p className="font-bold">Ubah Status Prospek:</p>
              <div className="flex flex-wrap gap-1.5">
                {B2B_PROSPECT_STATUSES.map((st) => (
                  <button
                    key={st}
                    onClick={() => onUpdateStatus(st)}
                    className={`px-2 py-1 rounded-full text-[10px] font-semibold border ${
                      company.prospectStatus === st
                        ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
                        : `${t.border} ${t.surface}`
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              <div className="pt-2 border-t border-white/10 space-y-1.5">
                <label className={`text-[10px] font-bold flex items-center gap-1 ${t.primary}`}>
                  <Calendar className="w-3.5 h-3.5" />
                  Tanggal Persetujuan Menjadi Klien Resmi *
                </label>
                <input
                  type="date"
                  value={approveDate}
                  onChange={(e) => setApproveDate(e.target.value)}
                  className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                />
                <button
                  onClick={() => onConvertToCustomer(approveDate || new Date().toISOString().slice(0, 10))}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-md"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Jadikan Customer B2B Resmi
                </button>
              </div>
            </div>
          )}

          {/* Pembelian Perusahaan (Strict Client-Only Rule + Admin-Only Analytics) */}
          <div className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} space-y-2.5`}>
            <div className="flex items-center justify-between gap-2">
              <p className="font-bold flex items-center gap-1.5">
                <ShoppingBag className={`w-4 h-4 ${t.primary}`} />
                Data Pembelian Perusahaan
              </p>
              {company.isCustomer && (
                <button
                  type="button"
                  onClick={() => setShowOrderForm((v) => !v)}
                  className="px-3 py-1 rounded-lg bg-[#0058A3] text-white text-[11px] font-extrabold shadow-sm"
                >
                  {showOrderForm ? 'Tutup Form' : '+ Input Pembelian'}
                </button>
              )}
            </div>

            {!company.isCustomer ? (
              <div className="p-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 flex items-start gap-2 text-[11px]">
                <Lock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <p className={t.textSec}>
                  Belum Menjadi Klien Resmi. Data pembelian perusahaan tidak boleh ditambahkan
                  sebelum disetujui menjadi Customer B2B Resmi dengan Tanggal Persetujuan.
                </p>
              </div>
            ) : (
              <>
                {showOrderForm && (
                  <div className={`p-2.5 rounded-xl border ${t.border} ${t.surface} space-y-2`}>
                    <p className={`text-[10px] font-bold uppercase tracking-wider ${t.primary}`}>
                      Input Pembelian ke Klien Resmi ({company.ptName})
                    </p>
                    {selectedOrdProd && (
                      <div className="grid grid-cols-3 gap-1.5">
                        <select
                          value={ordProdId}
                          onChange={(e) => {
                            const nextId = Number(e.target.value);
                            setOrdProdId(nextId);
                            const found = products.find((p) => p.id === nextId);
                            if (found) {
                              setOrdGrossText(String(Math.max(1, ordQty) * getEffectivePrice(found)));
                            }
                          }}
                          className={`col-span-2 px-2 py-1.5 rounded-lg border ${t.border} ${t.inputBg} text-[11px]`}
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
                          value={ordQty}
                          onChange={(e) => {
                            const nextQty = Math.max(1, Number(e.target.value) || 1);
                            setOrdQty(nextQty);
                            if (selectedOrdProd) {
                              setOrdGrossText(String(nextQty * getEffectivePrice(selectedOrdProd)));
                            }
                          }}
                          placeholder="Qty"
                          className={`px-2 py-1.5 rounded-lg border ${t.border} ${t.inputBg} text-[11px] font-mono`}
                        />
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-1.5">
                      <label className="space-y-0.5">
                        <span className={`text-[10px] ${t.textSec}`}>Harga Bruto (IDR)</span>
                        <input
                          value={ordGrossText}
                          onChange={(e) => setOrdGrossText(e.target.value.replace(/\D/g, ''))}
                          className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className={`text-[10px] ${t.textSec}`}>Tanggal Pesan</span>
                        <input
                          type="date"
                          value={ordDate}
                          onChange={(e) => setOrdDate(e.target.value)}
                          className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <label className="space-y-0.5">
                        <span className={`text-[10px] ${t.textSec}`}>Diskon (%)</span>
                        <input
                          type="number"
                          min={0}
                          max={90}
                          value={ordDiscPct}
                          onChange={(e) =>
                            setOrdDiscPct(Math.max(0, Math.min(90, Number(e.target.value) || 0)))
                          }
                          className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className={`text-[10px] ${t.textSec}`}>Potongan (IDR)</span>
                        <input
                          value={ordDiscFixedText}
                          onChange={(e) => setOrdDiscFixedText(e.target.value.replace(/\D/g, ''))}
                          placeholder="0"
                          className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} font-mono`}
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-3 gap-1">
                      {(['Lunas', 'Termin B2B', 'Menunggu Pembayaran'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setOrdPayStatus(st)}
                          className={`py-1 px-1.5 rounded-lg text-[10px] font-bold border ${
                            ordPayStatus === st
                              ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
                              : `${t.border} ${t.surfaceVar}`
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>

                    <input
                      value={ordNotes}
                      onChange={(e) => setOrdNotes(e.target.value)}
                      placeholder="Catatan PO / pengiriman proyek (opsional)"
                      className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
                    />

                    <div className={`p-2 rounded-lg border ${t.border} ${t.surfaceVar} text-[11px]`}>
                      <div className="flex justify-between font-extrabold text-emerald-400">
                        <span>Total Net Pembelian</span>
                        <span className="font-mono">{formatIdr(ordBreakdown.net)}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (!selectedOrdProd || ordBreakdown.gross <= 0) return;
                        onAddOrder({
                          orderDate: ordDate || new Date().toISOString().slice(0, 10),
                          productId: selectedOrdProd.id,
                          productName: selectedOrdProd.name,
                          qty: Math.max(1, ordQty),
                          grossAmountIdr: ordBreakdown.gross,
                          discountPercent: ordDiscPct,
                          discountFixedIdr: Number(ordDiscFixedText.replace(/\D/g, '')) || 0,
                          netAmountIdr: ordBreakdown.net,
                          paymentStatus: ordPayStatus,
                          notes: ordNotes.trim(),
                          createdBy: currentStaffId,
                        });
                        setOrdNotes('');
                        setShowOrderForm(false);
                      }}
                      className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold"
                    >
                      Simpan Pembelian ke Klien Ini
                    </button>
                  </div>
                )}

                {isAdmin ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className={t.textSec}>
                        Frekuensi Pesanan: <strong className={t.primary}>{companyOrders.length}x</strong>
                      </span>
                      <span className="font-mono font-bold text-emerald-400">
                        Total Net:{' '}
                        {formatIdr(companyOrders.reduce((s, o) => s + o.netAmountIdr, 0))}
                      </span>
                    </div>
                    {companyOrders.length === 0 ? (
                      <p className={`text-[11px] ${t.textSec}`}>
                        Belum ada pesanan tercatat untuk klien ini.
                      </p>
                    ) : (
                      companyOrders.map((ord) => (
                        <div
                          key={ord.id}
                          className={`p-2 rounded-lg border ${t.border} ${t.surface} text-[11px] space-y-0.5`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={`font-mono font-bold ${t.primary}`}>
                              {ord.orderNumber}
                            </span>
                            <span className="text-[10px] font-semibold text-emerald-400">
                              {ord.paymentStatus}
                            </span>
                          </div>
                          <p className="font-semibold">
                            {ord.qty}x {ord.productName}
                          </p>
                          <div className={`flex justify-between text-[10px] ${t.textSec}`}>
                            <span>
                              {formatIsoDateDisplay(ord.orderDate)} • oleh {ord.createdBy}
                            </span>
                            <span className="font-mono font-bold text-emerald-400">
                              {formatIdr(ord.netAmountIdr)}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                ) : (
                  <div className={`p-2 rounded-lg border ${t.border} ${t.surface} flex items-start gap-2 text-[10.5px]`}>
                    <Lock className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
                    <p className={t.textSec}>
                      Anda dapat menginput pembelian baru ke Klien Resmi ini. Rekap jumlah pesanan
                      (&ldquo;sudah pesan berapa kali&rdquo;), total nilai kontrak, &amp; grafik
                      pembelian perusahaan hanya dapat dilihat oleh <strong>Admin (@admin)</strong>.
                    </p>
                  </div>
                )}
              </>
            )}
          </div>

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
        <div className={`p-3 border-t ${t.border} flex gap-2 shrink-0`}>
          <button
            type="button"
            onClick={onClose}
            className={`flex-1 py-2 rounded-xl border ${t.border} text-xs font-semibold flex items-center justify-center gap-1.5`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali
          </button>
          <button
            type="button"
            onClick={onEdit}
            className="flex-1 py-2 rounded-xl bg-[#FFDB00] text-[#111111] text-xs font-extrabold flex items-center justify-center gap-1.5"
          >
            <Edit3 className="w-3.5 h-3.5" />
            Edit Perusahaan
          </button>
        </div>
      </div>
    </div>
  );
}
