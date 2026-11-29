import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  KeyRound,
  MessageSquareText,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  X,
} from 'lucide-react';
import {
  ANONYMOUS_FEEDBACK_CATEGORIES,
  ANONYMOUS_FEEDBACK_STATUSES,
  AdminEmployeePerformanceResponse,
  AdminSalesAnalyticsResponse,
  AnonymousFeedbackItem,
  AnonymousFeedbackStatus,
  InternalEmployeeAccount,
  SalesPeriodFilter,
  ThemeTokens,
} from '../types/crm';
import { formatIdr } from '../data/seedData';
import { toInputDateValue } from '../utils/analyticsEngine';
import { apiClient } from '../utils/apiClient';
import {
  ChartEmptyState,
  TremorBarChart,
  TremorDonutChart,
  TremorLineChart,
} from './TremorCharts';
import { GlassIndicatorContainer } from './LiquidGlass';

export type AdminSectionKey = 'sales' | 'employees' | 'performance' | 'feedback';

interface AdminDashboardProps {
  t: ThemeTokens;
  adminIdentifier: string;
  onShowToast: (msg: string) => void;
}

function getFeedbackStatusStyle(status: AnonymousFeedbackStatus): string {
  switch (status) {
    case 'Baru':
      return 'bg-sky-500/20 text-sky-400 border-sky-500/40';
    case 'Diproses':
      return 'bg-amber-500/20 text-amber-400 border-amber-500/40';
    case 'Selesai':
      return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40';
  }
}

export default function AdminDashboard({
  t,
  adminIdentifier,
  onShowToast,
}: AdminDashboardProps) {
  const [activeSection, setActiveSection] = useState<AdminSectionKey>('sales');

  // -------------------------------------------------------------------------
  // 1. DATA PENJUALAN STATE
  // -------------------------------------------------------------------------
  const [salesPeriod, setSalesPeriod] = useState<SalesPeriodFilter>('monthly');
  const [salesCustomStart, setSalesCustomStart] = useState(() =>
    toInputDateValue(Date.now() - 29 * 86400000)
  );
  const [salesCustomEnd, setSalesCustomEnd] = useState(() => toInputDateValue(Date.now()));
  const [salesData, setSalesData] = useState<AdminSalesAnalyticsResponse | null>(null);
  const [salesLoading, setSalesLoading] = useState(false);
  const [salesSelectedPoint, setSalesSelectedPoint] = useState<number | null>(null);
  const [salesSelectedSlice, setSalesSelectedSlice] = useState<string | null>(null);

  const loadSales = useCallback(async () => {
    setSalesLoading(true);
    try {
      const data = await apiClient.getAdminSales({
        period: salesPeriod,
        start: salesPeriod === 'custom' ? salesCustomStart : undefined,
        end: salesPeriod === 'custom' ? salesCustomEnd : undefined,
      });
      setSalesData(data);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal memuat data penjualan.');
    } finally {
      setSalesLoading(false);
    }
  }, [salesPeriod, salesCustomStart, salesCustomEnd, onShowToast]);

  // -------------------------------------------------------------------------
  // 2. AKUN TIM INTERNAL STATE
  // -------------------------------------------------------------------------
  const [employees, setEmployees] = useState<InternalEmployeeAccount[]>([]);
  const [employeesLoading, setEmployeesLoading] = useState(false);
  const [empSearch, setEmpSearch] = useState('');
  const [empStatusFilter, setEmpStatusFilter] = useState<'ALL' | 'Active' | 'Inactive'>('ALL');
  const [showEmpForm, setShowEmpForm] = useState(false);
  const [editingEmp, setEditingEmp] = useState<InternalEmployeeAccount | null>(null);
  const [empUsername, setEmpUsername] = useState('');
  const [empFullName, setEmpFullName] = useState('');
  const [empEmail, setEmpEmail] = useState('');
  const [empPhone, setEmpPhone] = useState('');
  const [empDepartment, setEmpDepartment] = useState('Operasional CRM');
  const [empPosition, setEmpPosition] = useState('Staff Tim Internal');
  const [empTarget, setEmpTarget] = useState('8');
  const [empPassword, setEmpPassword] = useState('');

  // Reset Password Modal
  const [resetTargetEmp, setResetTargetEmp] = useState<InternalEmployeeAccount | null>(null);
  const [resetNewPass, setResetNewPass] = useState('');

  const loadEmployees = useCallback(async () => {
    setEmployeesLoading(true);
    try {
      const res = await apiClient.getAdminEmployees();
      setEmployees(res.employees);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal memuat daftar tim internal.');
    } finally {
      setEmployeesLoading(false);
    }
  }, [onShowToast]);

  // -------------------------------------------------------------------------
  // 3. PERFORMA TIM INTERNAL STATE
  // -------------------------------------------------------------------------
  const [perfPeriod, setPerfPeriod] = useState<'7d' | '30d' | '1y' | 'custom'>('30d');
  const [perfCustomStart, setPerfCustomStart] = useState(() =>
    toInputDateValue(Date.now() - 29 * 86400000)
  );
  const [perfCustomEnd, setPerfCustomEnd] = useState(() => toInputDateValue(Date.now()));
  const [perfEmployeeFilter, setPerfEmployeeFilter] = useState<string>('ALL');
  const [perfData, setPerfData] = useState<AdminEmployeePerformanceResponse | null>(null);
  const [perfLoading, setPerfLoading] = useState(false);
  const [perfSelectedIdx, setPerfSelectedIdx] = useState<number | null>(null);
  const [perfExpandedUsername, setPerfExpandedUsername] = useState<string | null>(null);

  const loadPerformance = useCallback(async () => {
    setPerfLoading(true);
    try {
      const data = await apiClient.getAdminPerformance({
        period: perfPeriod,
        start: perfPeriod === 'custom' ? perfCustomStart : undefined,
        end: perfPeriod === 'custom' ? perfCustomEnd : undefined,
        employee: perfEmployeeFilter,
      });
      setPerfData(data);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal memuat performa tim.');
    } finally {
      setPerfLoading(false);
    }
  }, [perfPeriod, perfCustomStart, perfCustomEnd, perfEmployeeFilter, onShowToast]);

  // -------------------------------------------------------------------------
  // 4. MASUKAN ANONIM STATE
  // -------------------------------------------------------------------------
  const [feedbackList, setFeedbackList] = useState<AnonymousFeedbackItem[]>([]);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [fbStatusFilter, setFbStatusFilter] = useState<string>('ALL');
  const [fbCategoryFilter, setFbCategoryFilter] = useState<string>('ALL');
  const [fbSearch, setFbSearch] = useState('');
  const [selectedFeedbackId, setSelectedFeedbackId] = useState<string | null>(null);
  const [editFbStatus, setEditFbStatus] = useState<AnonymousFeedbackStatus>('Diproses');
  const [editFbNote, setEditFbNote] = useState('');
  const [savingFeedback, setSavingFeedback] = useState(false);

  const loadFeedback = useCallback(async () => {
    setFeedbackLoading(true);
    try {
      const res = await apiClient.getAdminFeedback({
        status: fbStatusFilter,
        category: fbCategoryFilter,
        q: fbSearch,
      });
      setFeedbackList(res.items);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal memuat masukan anonim.');
    } finally {
      setFeedbackLoading(false);
    }
  }, [fbStatusFilter, fbCategoryFilter, fbSearch, onShowToast]);

  // Load active section on tab switch or filter changes
  useEffect(() => {
    if (activeSection === 'sales') void loadSales();
  }, [activeSection, loadSales]);

  useEffect(() => {
    if (activeSection === 'employees') void loadEmployees();
  }, [activeSection, loadEmployees]);

  useEffect(() => {
    if (activeSection === 'performance') void loadPerformance();
  }, [activeSection, loadPerformance]);

  useEffect(() => {
    if (activeSection === 'feedback') void loadFeedback();
  }, [activeSection, loadFeedback]);

  // Derived filtered employees
  const filteredEmployees = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    return employees.filter((e) => {
      if (empStatusFilter !== 'ALL' && e.status !== empStatusFilter) return false;
      if (!q) return true;
      return (
        e.username.toLowerCase().includes(q) ||
        e.fullName.toLowerCase().includes(q) ||
        e.employeeCode.toLowerCase().includes(q) ||
        e.department.toLowerCase().includes(q) ||
        e.position.toLowerCase().includes(q)
      );
    });
  }, [employees, empSearch, empStatusFilter]);

  const selectedFeedback = useMemo(
    () => feedbackList.find((f) => f.id === selectedFeedbackId) || null,
    [feedbackList, selectedFeedbackId]
  );

  // Employee Form Handlers
  const openCreateEmployee = () => {
    setEditingEmp(null);
    setEmpUsername('');
    setEmpFullName('');
    setEmpEmail('');
    setEmpPhone('');
    setEmpDepartment('Operasional CRM');
    setEmpPosition('Staff Tim Internal');
    setEmpTarget('8');
    setEmpPassword('');
    setShowEmpForm(true);
  };

  const openEditEmployee = (emp: InternalEmployeeAccount) => {
    setEditingEmp(emp);
    setEmpUsername(emp.username);
    setEmpFullName(emp.fullName);
    setEmpEmail(emp.email);
    setEmpPhone(emp.phone);
    setEmpDepartment(emp.department);
    setEmpPosition(emp.position);
    setEmpTarget(String(emp.monthlyTaskTarget));
    setEmpPassword('');
    setShowEmpForm(true);
  };

  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingEmp) {
        await apiClient.updateAdminEmployee(editingEmp.id, {
          username: empUsername.trim(),
          fullName: empFullName.trim(),
          email: empEmail.trim(),
          phone: empPhone.trim(),
          department: empDepartment.trim(),
          position: empPosition.trim(),
          monthlyTaskTarget: Math.max(1, Number(empTarget) || 8),
        });
        onShowToast(`Profil akun "${empUsername.trim()}" diperbarui.`);
      } else {
        await apiClient.createAdminEmployee({
          username: empUsername.trim(),
          fullName: empFullName.trim(),
          email: empEmail.trim() || undefined,
          phone: empPhone.trim() || undefined,
          department: empDepartment.trim(),
          position: empPosition.trim(),
          monthlyTaskTarget: Math.max(1, Number(empTarget) || 8),
          password: empPassword.trim(),
        });
        onShowToast(`Akun tim internal "${empUsername.trim()}" berhasil dibuat.`);
      }
      setShowEmpForm(false);
      await loadEmployees();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal menyimpan akun karyawan.');
    }
  };

  const handleToggleEmployeeStatus = async (emp: InternalEmployeeAccount) => {
    const nextStatus = emp.status === 'Active' ? 'Inactive' : 'Active';
    try {
      await apiClient.updateAdminEmployee(emp.id, { status: nextStatus });
      onShowToast(
        `Akun ${emp.username} (${emp.fullName}) diubah menjadi ${
          nextStatus === 'Active' ? 'Aktif' : 'Nonaktif'
        }.`
      );
      await loadEmployees();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal mengubah status akun.');
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTargetEmp) return;
    if (resetNewPass.trim().length < 6) {
      onShowToast('Kata sandi baru minimal 6 karakter.');
      return;
    }
    try {
      await apiClient.resetAdminEmployeePassword(resetTargetEmp.id, resetNewPass.trim());
      onShowToast(`Kata sandi untuk ${resetTargetEmp.username} berhasil diatur ulang.`);
      setResetTargetEmp(null);
      setResetNewPass('');
      await loadEmployees();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal mengatur ulang kata sandi.');
    }
  };

  const handleOpenFeedbackDetail = (item: AnonymousFeedbackItem) => {
    setSelectedFeedbackId(item.id);
    setEditFbStatus(item.status);
    setEditFbNote(item.followUpNote || '');
  };

  const handleSaveFeedbackFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFeedback) return;
    setSavingFeedback(true);
    try {
      const res = await apiClient.updateAdminFeedback(selectedFeedback.id, {
        status: editFbStatus,
        followUpNote: editFbNote,
      });
      setFeedbackList((prev) =>
        prev.map((item) => (item.id === res.item.id ? res.item : item))
      );
      onShowToast(`Status masukan ${res.item.id} diperbarui menjadi ${res.item.status}.`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal memperbarui masukan.');
    } finally {
      setSavingFeedback(false);
    }
  };

  const navItems: {
    key: AdminSectionKey;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { key: 'sales', label: 'Data Penjualan', Icon: TrendingUp },
    { key: 'employees', label: 'Akun Karyawan', Icon: Users },
    { key: 'performance', label: 'Performa Tim', Icon: BarChart3 },
    { key: 'feedback', label: 'Masukan Anonim', Icon: MessageSquareText },
  ];

  const visiblePerfEmployees = useMemo(() => {
    if (!perfData) return [];
    if (perfEmployeeFilter === 'ALL') return perfData.employees;
    return perfData.employees.filter(
      (e) => e.username.toUpperCase() === perfEmployeeFilter.toUpperCase()
    );
  }, [perfData, perfEmployeeFilter]);

  return (
    <div className="space-y-4">
      {/* Admin Identity Header + Exclusive 4-Function Switcher */}
      <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className={`text-[10px] font-bold uppercase tracking-wider ${t.primary}`}>
              Admin Control Center · {adminIdentifier}
            </p>
            <h2 className="text-base font-extrabold tracking-tight">
              Admin Dashboard IKEA Indonesia
            </h2>
          </div>
          <span className={`text-[11px] font-mono tabular-nums ${t.textSec}`}>
            4 Modul Eksklusif Admin
          </span>
        </div>

        <GlassIndicatorContainer
          activeKey={activeSection}
          onSelectKey={(k) => setActiveSection(k as AdminSectionKey)}
          role="tablist"
          ariaLabel="Menu Utama Admin Dashboard"
          className="glass-segmented grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-xl"
        >
          {navItems.map(({ key, label, Icon }) => {
            const active = activeSection === key;
            return (
              <button
                key={key}
                type="button"
                data-glass-key={key}
                role="tab"
                aria-selected={active}
                onClick={() => setActiveSection(key)}
                className={`glass-segmented__option py-2 px-2 rounded-lg text-[11px] flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                  active ? `font-extrabold ${t.primary}` : `font-semibold ${t.textSec}`
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </GlassIndicatorContainer>
      </div>

      {/* ===================================================================== */}
      {/* FUNCTION 1: DATA PENJUALAN                                            */}
      {/* ===================================================================== */}
      {activeSection === 'sales' && (
        <div className="space-y-3.5">
          {/* Date & Period Filter */}
          <div className={`glass-surface p-3 rounded-2xl border ${t.border} space-y-2.5`}>
            <div className="flex items-center justify-between gap-2">
              <span
                className={`text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${t.textSec}`}
              >
                <Calendar className={`w-3.5 h-3.5 ${t.primary}`} />
                Filter Periode Penjualan
              </span>
              <div className="flex items-center gap-2">
                <span className={`text-[10px] font-mono tabular-nums ${t.primary}`}>
                  {salesData?.rangeLabel || 'Memuat...'}
                </span>
                <button
                  type="button"
                  onClick={() => void loadSales()}
                  className={`p-1 rounded-lg border ${t.border} hover:bg-white/10`}
                  title="Muat ulang data penjualan"
                >
                  <RefreshCw className={`w-3 h-3 ${salesLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-5 gap-1">
              {(
                [
                  { id: 'daily', label: 'Harian' },
                  { id: 'weekly', label: 'Mingguan' },
                  { id: 'monthly', label: 'Bulanan' },
                  { id: 'yearly', label: 'Tahunan' },
                  { id: 'custom', label: 'Custom' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSalesPeriod(item.id);
                    setSalesSelectedPoint(null);
                  }}
                  className={`py-1.5 px-1 rounded-lg text-[10px] font-bold border whitespace-nowrap transition-colors ${
                    salesPeriod === item.id
                      ? 'bg-[#0058A3] text-white border-[#FFDB00]'
                      : `${t.border} ${t.surfaceVar} ${t.textSec}`
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {salesPeriod === 'custom' && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <label className="space-y-1">
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>Dari Tanggal</span>
                  <input
                    type="date"
                    value={salesCustomStart}
                    max={salesCustomEnd}
                    onChange={(e) => setSalesCustomStart(e.target.value)}
                    className={`w-full px-2.5 py-1.5 rounded-xl border ${t.border} ${t.inputBg} text-[11px] font-mono`}
                  />
                </label>
                <label className="space-y-1">
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>Sampai Tanggal</span>
                  <input
                    type="date"
                    value={salesCustomEnd}
                    min={salesCustomStart}
                    onChange={(e) => setSalesCustomEnd(e.target.value)}
                    className={`w-full px-2.5 py-1.5 rounded-xl border ${t.border} ${t.inputBg} text-[11px] font-mono`}
                  />
                </label>
              </div>
            )}
          </div>

          {/* Primary KPI Summary Cards */}
          {salesData && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <div className={`glass-card p-3 rounded-2xl border ${t.border}`}>
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>
                    Total Pendapatan Perusahaan
                  </span>
                  <p className={`text-sm sm:text-base font-extrabold font-mono tabular-nums mt-1 ${t.primary}`}>
                    {formatIdr(salesData.summary.totalRevenue)}
                  </p>
                  <p className={`text-[10px] font-mono tabular-nums ${t.textSec}`}>
                    {salesData.summary.revenueDeltaPct !== null
                      ? `${salesData.summary.revenueDeltaPct >= 0 ? '+' : ''}${
                          salesData.summary.revenueDeltaPct
                        }% vs periode lalu`
                      : 'Belum ada pembanding lalu'}
                  </p>
                </div>

                <div className={`glass-card p-3 rounded-2xl border ${t.border}`}>
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>
                    Total Penjualan (Unit Terjual)
                  </span>
                  <p className="text-base font-extrabold font-mono tabular-nums mt-1">
                    {salesData.summary.totalUnitsSold} unit
                  </p>
                  <p className={`text-[10px] font-mono tabular-nums ${t.textSec}`}>
                    {salesData.summary.paidOrders} pesanan lunas
                  </p>
                </div>

                <div className={`glass-card p-3 rounded-2xl border ${t.border}`}>
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>Jumlah Pesanan</span>
                  <p className="text-base font-extrabold font-mono tabular-nums mt-1">
                    {salesData.summary.totalOrders}
                  </p>
                  <p className={`text-[10px] font-mono tabular-nums ${t.textSec}`}>
                    {salesData.summary.pendingOrders} pending · {salesData.summary.canceledOrders}{' '}
                    batal
                  </p>
                </div>

                <div className={`glass-card p-3 rounded-2xl border ${t.border} col-span-2 sm:col-span-3`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className={`text-[10px] font-semibold ${t.textSec}`}>
                        Produk Terlaris ({salesData.rangeLabel})
                      </span>
                      <p className="text-sm font-extrabold mt-0.5">
                        {salesData.summary.bestSellingProductName}
                      </p>
                    </div>
                    <span className={`text-xs font-mono tabular-nums font-bold ${t.primary}`}>
                      {salesData.summary.bestSellingUnits} unit terjual
                    </span>
                  </div>
                </div>
              </div>

              {/* Rolling Cadence Breakdown: Harian, Mingguan, Bulanan, Tahunan */}
              <div className={`glass-card p-3 rounded-2xl border ${t.border} space-y-2`}>
                <p className={`text-[10px] font-bold uppercase tracking-wider ${t.textSec}`}>
                  Ringkasan Penjualan Harian · Mingguan · Bulanan · Tahunan
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    {
                      title: 'Harian (Hari Ini)',
                      rev: salesData.summary.dailySalesRevenue,
                      cnt: salesData.summary.dailyOrdersCount,
                    },
                    {
                      title: 'Mingguan (7 Hari)',
                      rev: salesData.summary.weeklySalesRevenue,
                      cnt: salesData.summary.weeklyOrdersCount,
                    },
                    {
                      title: 'Bulanan (30 Hari)',
                      rev: salesData.summary.monthlySalesRevenue,
                      cnt: salesData.summary.monthlyOrdersCount,
                    },
                    {
                      title: 'Tahunan (365 Hari)',
                      rev: salesData.summary.yearlySalesRevenue,
                      cnt: salesData.summary.yearlyOrdersCount,
                    },
                  ].map((win) => (
                    <div
                      key={win.title}
                      className={`p-2.5 rounded-xl border ${t.border} ${t.surfaceVar}`}
                    >
                      <p className={`text-[10px] ${t.textSec}`}>{win.title}</p>
                      <p className={`text-xs font-extrabold font-mono tabular-nums mt-0.5 ${t.primary}`}>
                        {formatIdr(win.rev)}
                      </p>
                      <p className={`text-[10px] font-mono tabular-nums ${t.textSec}`}>
                        {win.cnt} pesanan
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Line Chart: Sales Trend + Period Comparison */}
              <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold">
                      Tren Penjualan & Perbandingan Antarperiode (Line Chart)
                    </h3>
                    <p className={`text-[10px] ${t.textSec}`}>
                      Ketuk titik grafik untuk melihat detail angka pada rentang waktu terkait
                    </p>
                  </div>
                  <span className={`text-xs font-mono tabular-nums font-bold ${t.primary}`}>
                    {formatIdr(salesData.summary.totalRevenue)}
                  </span>
                </div>
                <TremorLineChart
                  t={t}
                  data={salesData.trendSeries.map((pt) => ({
                    label: pt.label,
                    value: pt.revenue,
                    secondaryValue: pt.prevRevenue,
                  }))}
                  selectedIndex={salesSelectedPoint}
                  onSelectPoint={(idx) => setSalesSelectedPoint((p) => (p === idx ? null : idx))}
                  primaryLabel="Periode Berjalan"
                  secondaryLabel="Periode Sebelumnya"
                  primaryColor="#FFDB00"
                  secondaryColor="#38BDF8"
                  secondaryDashed
                  valueFormatter={formatIdr}
                />
                {salesSelectedPoint !== null && salesData.trendSeries[salesSelectedPoint] && (
                  <div className={`p-2.5 rounded-xl border ${t.border} ${t.surfaceVar} text-[11px] flex flex-wrap items-center justify-between gap-2`}>
                    <span className={`font-bold ${t.primary}`}>
                      {salesData.trendSeries[salesSelectedPoint].label}
                    </span>
                    <span className="font-mono tabular-nums">
                      Pendapatan: <strong>{formatIdr(salesData.trendSeries[salesSelectedPoint].revenue)}</strong> ·{' '}
                      Sebelumnya: <strong>{formatIdr(salesData.trendSeries[salesSelectedPoint].prevRevenue)}</strong> ·{' '}
                      {salesData.trendSeries[salesSelectedPoint].ordersCount} order (
                      {salesData.trendSeries[salesSelectedPoint].unitsSold} unit)
                    </span>
                  </div>
                )}
              </div>

              {/* Bar Chart: Orders & Units Comparison */}
              <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
                <h3 className="text-xs font-bold">
                  Perbandingan Pesanan & Unit Terjual (Bar Chart)
                </h3>
                <TremorBarChart
                  t={t}
                  data={salesData.trendSeries.map((pt) => ({
                    label: pt.label,
                    value: pt.ordersCount,
                    secondaryValue: pt.unitsSold,
                  }))}
                  selectedIndex={salesSelectedPoint}
                  onSelectBar={(idx) => setSalesSelectedPoint((p) => (p === idx ? null : idx))}
                  primaryLabel="Jumlah Pesanan"
                  secondaryLabel="Unit Terjual"
                  primaryColor="#0058A3"
                  secondaryColor="#FFDB00"
                />
              </div>

              {/* Donut Charts: Komposisi Produk & Status Pembayaran */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
                  <h3 className="text-xs font-bold">Komposisi Penjualan Produk (Donut Chart)</h3>
                  <TremorDonutChart
                    t={t}
                    slices={salesData.productCompositionSlices.map((s) => ({
                      key: s.key,
                      label: s.label,
                      value: s.value,
                      color: s.color,
                    }))}
                    centerLabel="Unit"
                    centerValue={String(salesData.summary.totalUnitsSold)}
                    selectedKey={salesSelectedSlice}
                    onSelectSlice={(k) => setSalesSelectedSlice((p) => (p === k ? null : k))}
                  />
                </div>

                <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
                  <h3 className="text-xs font-bold">Komposisi Status Pesanan (Donut Chart)</h3>
                  <TremorDonutChart
                    t={t}
                    slices={salesData.paymentCompositionSlices.map((s) => ({
                      key: s.key,
                      label: s.label,
                      value: s.value,
                      color: s.color,
                    }))}
                    centerLabel="Pesanan"
                    centerValue={String(salesData.summary.totalOrders)}
                    selectedKey={salesSelectedSlice}
                    onSelectSlice={(k) => setSalesSelectedSlice((p) => (p === k ? null : k))}
                  />
                </div>
              </div>

              {/* Best Selling Products & Real Orders Table */}
              <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
                <h3 className="text-xs font-bold">Daftar Produk Terlaris & Pesanan Tercatat</h3>
                {salesData.bestSellingProducts.length === 0 ? (
                  <ChartEmptyState
                    t={t}
                    message="Belum ada penjualan produk tercatat pada periode ini."
                  />
                ) : (
                  <div className="space-y-1.5">
                    {salesData.bestSellingProducts.map((prod, idx) => (
                      <div
                        key={prod.productId}
                        className={`px-3 py-2 rounded-xl border ${t.border} ${t.surfaceVar} flex items-center justify-between gap-2 text-xs`}
                      >
                        <div className="min-w-0">
                          <p className="font-bold truncate">
                            #{idx + 1} · {prod.name}
                          </p>
                          <p className={`text-[10px] ${t.textSec}`}>
                            {prod.category} · Stok tersisa {prod.currentStock} unit
                          </p>
                        </div>
                        <div className="text-right font-mono tabular-nums shrink-0">
                          <p className={`font-extrabold ${t.primary}`}>{formatIdr(prod.revenue)}</p>
                          <p className={`text-[10px] ${t.textSec}`}>{prod.unitsSold} terjual</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* FUNCTION 2: PENGELOLAAN AKUN TIM INTERNAL (A, S, C, G, F & BARU)      */}
      {/* ===================================================================== */}
      {activeSection === 'employees' && (
        <div className="space-y-3.5">
          <div className={`glass-surface p-3 rounded-2xl border ${t.border} space-y-2.5`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold">Daftar Akun Tim Internal ({employees.length})</h3>
                <p className={`text-[10px] ${t.textSec}`}>
                  Setiap anggota tim memiliki ID, kredensial login, profil, dan data performa terpisah
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateEmployee}
                className="px-3 py-1.5 rounded-xl bg-[#FFDB00] text-[#111111] text-[11px] font-extrabold flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Tambah Karyawan
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <label className="glass-search flex-1">
                <Search className="w-3.5 h-3.5 opacity-75 shrink-0" />
                <input
                  value={empSearch}
                  onChange={(e) => setEmpSearch(e.target.value)}
                  placeholder="Cari username (A, S, C, G, F), nama, departemen..."
                  className="glass-search__input"
                />
              </label>
              <div className="flex gap-1 shrink-0">
                {(['ALL', 'Active', 'Inactive'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setEmpStatusFilter(st)}
                    className={`px-2.5 py-1.5 rounded-xl text-[10px] font-bold border whitespace-nowrap ${
                      empStatusFilter === st
                        ? 'bg-[#0058A3] text-white border-[#0058A3]'
                        : `${t.border} ${t.surfaceVar} ${t.textSec}`
                    }`}
                  >
                    {st === 'ALL' ? 'Semua' : st === 'Active' ? 'Aktif' : 'Nonaktif'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Create / Edit Employee Modal Card */}
          {showEmpForm && (
            <form
              onSubmit={handleSaveEmployee}
              className={`glass-card p-4 rounded-2xl border border-[#0058A3] space-y-3 text-xs`}
            >
              <div className="flex items-center justify-between">
                <h4 className={`text-sm font-extrabold ${t.primary}`}>
                  {editingEmp ? `Edit Akun Karyawan (${editingEmp.username})` : 'Buat Akun Tim Internal Baru'}
                </h4>
                <button
                  type="button"
                  onClick={() => setShowEmpForm(false)}
                  className="p-1 rounded-lg hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>Username Login *</span>
                  <input
                    required
                    value={empUsername}
                    onChange={(e) => setEmpUsername(e.target.value)}
                    placeholder="Contoh: A, S, atau nama singkat"
                    className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                  />
                </label>
                <label className="space-y-1">
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>Nama Lengkap *</span>
                  <input
                    required
                    value={empFullName}
                    onChange={(e) => setEmpFullName(e.target.value)}
                    placeholder="Nama lengkap karyawan"
                    className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                  />
                </label>
                <label className="space-y-1">
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>Email</span>
                  <input
                    type="email"
                    value={empEmail}
                    onChange={(e) => setEmpEmail(e.target.value)}
                    placeholder="nama@ikea-crm.id"
                    className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                  />
                </label>
                <label className="space-y-1">
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>No. Telepon / WA</span>
                  <input
                    value={empPhone}
                    onChange={(e) => setEmpPhone(e.target.value)}
                    placeholder="08..."
                    className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                  />
                </label>
                <label className="space-y-1">
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>Departemen</span>
                  <input
                    value={empDepartment}
                    onChange={(e) => setEmpDepartment(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                  />
                </label>
                <label className="space-y-1">
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>Jabatan / Posisi</span>
                  <input
                    value={empPosition}
                    onChange={(e) => setEmpPosition(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                  />
                </label>
                <label className="space-y-1">
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>
                    Target Tugas Bulanan
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={empTarget}
                    onChange={(e) => setEmpTarget(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} font-mono`}
                  />
                </label>
                {!editingEmp && (
                  <label className="space-y-1">
                    <span className={`text-[10px] font-semibold ${t.textSec}`}>
                      Kata Sandi Awal (min. 6 karakter) *
                    </span>
                    <input
                      required
                      type="password"
                      minLength={6}
                      value={empPassword}
                      onChange={(e) => setEmpPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                    />
                  </label>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowEmpForm(false)}
                  className={`px-3.5 py-2 rounded-xl border ${t.border} text-xs font-semibold`}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#0058A3] text-white text-xs font-extrabold"
                >
                  {editingEmp ? 'Simpan Perubahan' : 'Buat Akun Karyawan'}
                </button>
              </div>
            </form>
          )}

          {/* Reset Password Modal Card */}
          {resetTargetEmp && (
            <form
              onSubmit={handleResetPasswordSubmit}
              className={`glass-card p-4 rounded-2xl border border-[#FFDB00] space-y-2.5 text-xs`}
            >
              <div className="flex items-center justify-between">
                <h4 className={`font-extrabold ${t.primary}`}>
                  Atur Ulang Kata Sandi: {resetTargetEmp.username} ({resetTargetEmp.fullName})
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    setResetTargetEmp(null);
                    setResetNewPass('');
                  }}
                  className="p-1 rounded-lg hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className={`text-[11px] ${t.textSec}`}>
                Menetapkan kata sandi baru akan membatalkan sesi login lama karyawan ini secara otomatis.
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="password"
                  required
                  minLength={6}
                  value={resetNewPass}
                  onChange={(e) => setResetNewPass(e.target.value)}
                  placeholder="Kata sandi baru (min. 6 karakter)..."
                  className={`flex-1 px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#FFDB00] text-[#111111] font-extrabold whitespace-nowrap"
                >
                  Simpan Password Baru
                </button>
              </div>
            </form>
          )}

          {/* Employee List */}
          {employeesLoading ? (
            <div className={`p-6 rounded-2xl border ${t.border} text-center text-xs ${t.textSec}`}>
              Memuat daftar akun tim internal...
            </div>
          ) : filteredEmployees.length === 0 ? (
            <ChartEmptyState
              t={t}
              message="Tidak ada akun tim internal yang cocok dengan filter."
            />
          ) : (
            <div className="space-y-2">
              {filteredEmployees.map((emp) => (
                <div
                  key={emp.id}
                  className={`glass-card p-3.5 rounded-2xl border ${t.border} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#0058A3] text-[#FFDB00] font-mono font-extrabold text-sm flex items-center justify-center shrink-0">
                      {emp.username.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold">{emp.fullName}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold border ${
                            emp.status === 'Active'
                              ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35'
                              : 'bg-red-500/15 text-red-400 border-red-500/35'
                          }`}
                        >
                          {emp.status === 'Active' ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </div>
                      <p className={`text-[11px] font-mono tabular-nums ${t.primary}`}>
                        ID #{emp.id} · {emp.employeeCode} · Username: {emp.username}
                      </p>
                      <p className={`text-[10.5px] ${t.textSec}`}>
                        {emp.position} · {emp.department} · {emp.email} · Target:{' '}
                        <span className="font-mono tabular-nums">{emp.monthlyTaskTarget}</span> tugas/bln ·{' '}
                        {emp.hasPassword ? 'Password Terpasang' : 'Belum Set Password'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditEmployee(emp)}
                      className={`px-2.5 py-1.5 rounded-xl border ${t.border} ${t.surfaceVar} text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap`}
                    >
                      <Edit3 className="w-3 h-3" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setResetTargetEmp(emp);
                        setResetNewPass('');
                      }}
                      className={`px-2.5 py-1.5 rounded-xl border ${t.border} ${t.surfaceVar} ${t.primary} text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap`}
                    >
                      <KeyRound className="w-3 h-3" />
                      Reset Password
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleEmployeeStatus(emp)}
                      className={`px-2.5 py-1.5 rounded-xl border text-[10px] font-bold flex items-center gap-1 whitespace-nowrap ${
                        emp.status === 'Active'
                          ? 'border-red-500/35 text-red-400 hover:bg-red-500/10'
                          : 'border-emerald-500/35 text-emerald-400 hover:bg-emerald-500/10'
                      }`}
                    >
                      {emp.status === 'Active' ? (
                        <>
                          <UserX className="w-3 h-3" />
                          Nonaktifkan
                        </>
                      ) : (
                        <>
                          <UserCheck className="w-3 h-3" />
                          Aktifkan
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* FUNCTION 3: PERFORMA TIM INTERNAL (A, S, C, G, F & ANGGOTA LAIN)      */}
      {/* ===================================================================== */}
      {activeSection === 'performance' && (
        <div className="space-y-3.5">
          {/* Period & Employee Filter */}
          <div className={`glass-surface p-3 rounded-2xl border ${t.border} space-y-2.5`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${t.textSec}`}
              >
                <Activity className={`w-3.5 h-3.5 ${t.primary}`} />
                Filter Performa Karyawan
              </span>
              <div className="flex items-center gap-2">
                <span className={`text-[10px] font-mono tabular-nums ${t.primary}`}>
                  {perfData?.rangeLabel || 'Memuat...'}
                </span>
                <button
                  type="button"
                  onClick={() => void loadPerformance()}
                  className={`p-1 rounded-lg border ${t.border} hover:bg-white/10`}
                  title="Muat ulang performa"
                >
                  <RefreshCw className={`w-3 h-3 ${perfLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1">
              {(
                [
                  { id: '7d', label: '7 Hari' },
                  { id: '30d', label: '30 Hari' },
                  { id: '1y', label: '1 Tahun' },
                  { id: 'custom', label: 'Custom' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setPerfPeriod(item.id);
                    setPerfSelectedIdx(null);
                  }}
                  className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border whitespace-nowrap ${
                    perfPeriod === item.id
                      ? 'bg-[#0058A3] text-white border-[#FFDB00]'
                      : `${t.border} ${t.surfaceVar} ${t.textSec}`
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {perfPeriod === 'custom' && (
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={perfCustomStart}
                  max={perfCustomEnd}
                  onChange={(e) => setPerfCustomStart(e.target.value)}
                  className={`px-2.5 py-1.5 rounded-xl border ${t.border} ${t.inputBg} text-[11px] font-mono`}
                />
                <input
                  type="date"
                  value={perfCustomEnd}
                  min={perfCustomStart}
                  onChange={(e) => setPerfCustomEnd(e.target.value)}
                  className={`px-2.5 py-1.5 rounded-xl border ${t.border} ${t.inputBg} text-[11px] font-mono`}
                />
              </div>
            )}

            {/* Employee Selector */}
            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setPerfEmployeeFilter('ALL')}
                className={`px-3 py-1 rounded-lg text-[10px] font-bold border whitespace-nowrap shrink-0 ${
                  perfEmployeeFilter === 'ALL'
                    ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
                    : `${t.border} ${t.surfaceVar} ${t.textSec}`
                }`}
              >
                Semua Tim ({perfData?.employees.length || 5})
              </button>
              {(perfData?.employees || []).map((emp) => (
                <button
                  key={emp.employeeId}
                  type="button"
                  onClick={() => setPerfEmployeeFilter(emp.username)}
                  className={`px-3 py-1 rounded-lg text-[10px] font-bold border whitespace-nowrap shrink-0 ${
                    perfEmployeeFilter.toUpperCase() === emp.username.toUpperCase()
                      ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
                      : `${t.border} ${t.surfaceVar} ${t.textSec}`
                  }`}
                >
                  {emp.username} · {emp.fullName}
                </button>
              ))}
            </div>
          </div>

          {perfData && (
            <>
              {/* Team Summary Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className={`glass-card p-3 rounded-2xl border ${t.border}`}>
                  <span className={`text-[10px] ${t.textSec}`}>Tugas Diselesaikan</span>
                  <p className="text-base font-extrabold font-mono tabular-nums text-emerald-400 mt-1">
                    {perfData.summary.totalCompletedTasks}
                  </p>
                  <p className={`text-[10px] font-mono tabular-nums ${t.textSec}`}>
                    Periode lalu: {perfData.summary.prevTotalCompletedTasks}
                  </p>
                </div>

                <div className={`glass-card p-3 rounded-2xl border ${t.border}`}>
                  <span className={`text-[10px] ${t.textSec}`}>Masih Berjalan</span>
                  <p className="text-base font-extrabold font-mono tabular-nums text-amber-400 mt-1">
                    {perfData.summary.totalInProgressTasks}
                  </p>
                  <p className={`text-[10px] ${t.textSec}`}>Follow-up / Aduan aktif</p>
                </div>

                <div className={`glass-card p-3 rounded-2xl border ${t.border}`}>
                  <span className={`text-[10px] ${t.textSec}`}>Belum Diselesaikan</span>
                  <p className="text-base font-extrabold font-mono tabular-nums text-red-400 mt-1">
                    {perfData.summary.totalUnfinishedTasks}
                  </p>
                  <p className={`text-[10px] ${t.textSec}`}>Total pekerjaan terbuka</p>
                </div>

                <div className={`glass-card p-3 rounded-2xl border ${t.border}`}>
                  <span className={`text-[10px] ${t.textSec}`}>Penyelesaian & Target</span>
                  <p className={`text-base font-extrabold font-mono tabular-nums mt-1 ${t.primary}`}>
                    {perfData.summary.avgCompletionRatePct}%
                  </p>
                  <p className={`text-[10px] font-mono tabular-nums ${t.textSec}`}>
                    Target rata-rata: {perfData.summary.avgTargetAchievementPct}%
                  </p>
                </div>
              </div>

              {/* Overall Team Comparison Bar Chart */}
              <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
                <h3 className="text-xs font-bold">
                  Perbandingan Performa Antaranggota Tim (Bar Chart)
                </h3>
                <TremorBarChart
                  t={t}
                  data={visiblePerfEmployees.map((emp) => ({
                    label: emp.username,
                    value: emp.completedTasks,
                    secondaryValue: emp.unfinishedTasks,
                  }))}
                  selectedIndex={perfSelectedIdx}
                  onSelectBar={(idx) => setPerfSelectedIdx((p) => (p === idx ? null : idx))}
                  primaryLabel="Tugas Diselesaikan"
                  secondaryLabel="Belum Diselesaikan"
                  primaryColor="#16A34A"
                  secondaryColor="#D97706"
                />
              </div>

              {/* Period Comparison Line Chart */}
              <div className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}>
                <h3 className="text-xs font-bold">
                  Tren Penyelesaian Tugas vs Periode Sebelumnya (Line Chart)
                </h3>
                <TremorLineChart
                  t={t}
                  data={perfData.trendSeries.map((pt) => ({
                    label: pt.label,
                    value: pt.completed,
                    secondaryValue: pt.prevCompleted,
                  }))}
                  selectedIndex={perfSelectedIdx}
                  onSelectPoint={(idx) => setPerfSelectedIdx((p) => (p === idx ? null : idx))}
                  primaryLabel="Selesai Periode Ini"
                  secondaryLabel="Selesai Periode Lalu"
                  primaryColor="#FFDB00"
                  secondaryColor="#38BDF8"
                  secondaryDashed
                />
              </div>

              {/* Individual Employee Performance Cards & Activity Drilldown */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold">
                  Rincian Performa & Aktivitas Masing-Masing Karyawan
                </h3>
                {visiblePerfEmployees.map((emp) => {
                  const isExpanded = perfExpandedUsername === emp.username;
                  return (
                    <div
                      key={emp.employeeId}
                      className={`glass-card p-3.5 rounded-2xl border ${t.border} space-y-2.5`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-[#0058A3] text-[#FFDB00] font-mono font-extrabold text-xs flex items-center justify-center shrink-0">
                            {emp.username}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold truncate">
                              {emp.fullName} · {emp.employeeCode}
                            </p>
                            <p className={`text-[10px] ${t.textSec}`}>
                              {emp.position} · {emp.department} ·{' '}
                              {emp.status === 'Active' ? 'Aktif' : 'Nonaktif'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 font-mono tabular-nums text-xs shrink-0">
                          <div className="text-right">
                            <p className={`font-extrabold ${t.primary}`}>
                              {emp.completionRatePct}% selesai
                            </p>
                            <p className={`text-[10px] ${t.textSec}`}>
                              Target: {emp.targetAchievementPct}% ({emp.completedTasks}/
                              {emp.monthlyTaskTarget})
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setPerfExpandedUsername((curr) =>
                                curr === emp.username ? null : emp.username
                              )
                            }
                            className={`px-2.5 py-1 rounded-lg border ${t.border} ${t.surfaceVar} text-[10px] font-semibold whitespace-nowrap`}
                          >
                            {isExpanded ? 'Tutup Log' : `Aktivitas (${emp.activities.length})`}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5 text-center font-mono tabular-nums text-[11px]">
                        <div className={`p-2 rounded-xl border ${t.border} ${t.surfaceVar}`}>
                          <span className={`block text-[9px] font-sans ${t.textSec}`}>
                            Selesai
                          </span>
                          <strong className="text-emerald-400">{emp.completedTasks}</strong>
                        </div>
                        <div className={`p-2 rounded-xl border ${t.border} ${t.surfaceVar}`}>
                          <span className={`block text-[9px] font-sans ${t.textSec}`}>
                            Berjalan
                          </span>
                          <strong className="text-amber-400">{emp.inProgressTasks}</strong>
                        </div>
                        <div className={`p-2 rounded-xl border ${t.border} ${t.surfaceVar}`}>
                          <span className={`block text-[9px] font-sans ${t.textSec}`}>
                            Belum Selesai
                          </span>
                          <strong className="text-red-400">{emp.unfinishedTasks}</strong>
                        </div>
                        <div className={`p-2 rounded-xl border ${t.border} ${t.surfaceVar}`}>
                          <span className={`block text-[9px] font-sans ${t.textSec}`}>
                            Produktivitas
                          </span>
                          <strong>{emp.productivityPerWeek}/mgg</strong>
                        </div>
                      </div>

                      {/* Target Progress Bar */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] font-mono tabular-nums">
                          <span className={t.textSec}>
                            Pencapaian Target Kerja ({emp.completedTasks} / {emp.monthlyTaskTarget})
                          </span>
                          <span className={t.primary}>
                            Delta vs lalu: {emp.completedDelta >= 0 ? '+' : ''}
                            {emp.completedDelta}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full bg-[#FFDB00] transition-all duration-300"
                            style={{ width: `${Math.min(100, emp.targetAchievementPct)}%` }}
                          />
                        </div>
                      </div>

                      {isExpanded && (
                        <div className={`pt-2 border-t border-white/10 space-y-1.5`}>
                          {emp.activities.length === 0 ? (
                            <p className={`text-[11px] py-2 text-center ${t.textSec}`}>
                              Belum ada aktivitas pekerjaan tercatat di CRM untuk karyawan ini pada
                              periode yang dipilih.
                            </p>
                          ) : (
                            emp.activities.map((act) => (
                              <div
                                key={act.id}
                                className={`px-2.5 py-2 rounded-xl border ${t.border} ${t.surfaceVar} flex items-center justify-between gap-2 text-[11px]`}
                              >
                                <div className="min-w-0">
                                  <p className="font-semibold truncate">{act.title}</p>
                                  <p className={`text-[10px] truncate ${t.textSec}`}>
                                    {act.source} · {act.dateLabel} · {act.detail}
                                  </p>
                                </div>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[9px] font-bold shrink-0 ${
                                    act.isCompleted
                                      ? 'bg-emerald-500/20 text-emerald-400'
                                      : act.isInProgress
                                      ? 'bg-amber-500/20 text-amber-400'
                                      : 'bg-red-500/20 text-red-400'
                                  }`}
                                >
                                  {act.statusLabel}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* FUNCTION 4: MASUKAN ANONIM UNTUK PERUSAHAAN                           */}
      {/* ===================================================================== */}
      {activeSection === 'feedback' && (
        <div className="space-y-3.5">
          <div
            className={`p-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 flex items-start gap-2.5 text-xs`}
          >
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-emerald-400">
                Kotak Masuk Masukan Anonim Perusahaan
              </p>
              <p className={`text-[11px] ${t.textSec}`}>
                Identitas pengirim tidak pernah disimpan atau ditampilkan. Anda dapat meninjau isi
                pesan, mengubah status penanganan (Baru, Diproses, Selesai), dan mencatat tindak
                lanjut.
              </p>
            </div>
          </div>

          <div className={`glass-surface p-3 rounded-2xl border ${t.border} space-y-2.5`}>
            <div className="flex flex-col sm:flex-row gap-2">
              <label className="glass-search flex-1">
                <Search className="w-3.5 h-3.5 opacity-75 shrink-0" />
                <input
                  value={fbSearch}
                  onChange={(e) => setFbSearch(e.target.value)}
                  placeholder="Cari judul, kategori, atau isi pesan..."
                  className="glass-search__input"
                />
              </label>
              <select
                value={fbCategoryFilter}
                onChange={(e) => setFbCategoryFilter(e.target.value)}
                className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs`}
              >
                <option value="ALL">Semua Kategori</option>
                {ANONYMOUS_FEEDBACK_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex gap-1 overflow-x-auto">
                {(['ALL', ...ANONYMOUS_FEEDBACK_STATUSES] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setFbStatusFilter(st)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border whitespace-nowrap ${
                      fbStatusFilter === st
                        ? 'bg-[#0058A3] text-white border-[#0058A3]'
                        : `${t.border} ${t.surfaceVar} ${t.textSec}`
                    }`}
                  >
                    {st === 'ALL' ? 'Semua Status' : st}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void loadFeedback()}
                className={`p-1.5 rounded-lg border ${t.border} hover:bg-white/10 shrink-0`}
                title="Muat ulang masukan"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${feedbackLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {selectedFeedback && (
            <form
              onSubmit={handleSaveFeedbackFollowUp}
              className={`glass-card p-4 rounded-2xl border border-[#0058A3] space-y-3 text-xs`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className={`text-[10px] font-mono tabular-nums ${t.primary}`}>
                    {selectedFeedback.id} · {selectedFeedback.category} ·{' '}
                    {selectedFeedback.createdAt}
                  </p>
                  <h4 className="text-sm font-extrabold mt-0.5">{selectedFeedback.title}</h4>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedFeedbackId(null)}
                  className="p-1 rounded-lg hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} leading-relaxed`}>
                {selectedFeedback.message}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="space-y-1">
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>Ubah Status</span>
                  <select
                    value={editFbStatus}
                    onChange={(e) => setEditFbStatus(e.target.value as AnonymousFeedbackStatus)}
                    className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                  >
                    {ANONYMOUS_FEEDBACK_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 sm:col-span-2">
                  <span className={`text-[10px] font-semibold ${t.textSec}`}>
                    Catatan Tindak Lanjut Perusahaan
                  </span>
                  <input
                    value={editFbNote}
                    onChange={(e) => setEditFbNote(e.target.value)}
                    placeholder="Tulis rencana / hasil tindak lanjut..."
                    className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                  />
                </label>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingFeedback}
                  className="px-4 py-2 rounded-xl bg-[#FFDB00] text-[#111111] font-extrabold text-xs whitespace-nowrap disabled:opacity-50"
                >
                  {savingFeedback ? 'Menyimpan...' : 'Simpan Status & Tindak Lanjut'}
                </button>
              </div>

              {selectedFeedback.history.length > 0 && (
                <div className="pt-2 border-t border-white/10 space-y-1">
                  <p className={`text-[10px] font-bold uppercase tracking-wider ${t.textSec}`}>
                    Riwayat Penanganan ({selectedFeedback.history.length})
                  </p>
                  {selectedFeedback.history.map((h, i) => (
                    <div
                      key={`${h.updatedAtMs}-${i}`}
                      className={`text-[10.5px] flex items-center justify-between gap-2 ${t.textSec}`}
                    >
                      <span className="truncate">
                        <strong className="text-white">{h.status}</strong> · {h.note}
                      </span>
                      <span className="font-mono tabular-nums shrink-0">{h.updatedAt}</span>
                    </div>
                  ))}
                </div>
              )}
            </form>
          )}

          {feedbackLoading ? (
            <div className={`p-6 rounded-2xl border ${t.border} text-center text-xs ${t.textSec}`}>
              Memuat daftar masukan anonim...
            </div>
          ) : feedbackList.length === 0 ? (
            <ChartEmptyState
              t={t}
              message="Belum ada masukan anonim dari tim internal pada filter ini."
            />
          ) : (
            <div className="space-y-2">
              {feedbackList.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleOpenFeedbackDetail(item)}
                  className={`w-full text-left glass-card p-3.5 rounded-2xl border transition-colors ${
                    selectedFeedbackId === item.id ? 'border-[#FFDB00]' : t.border
                  } space-y-1.5`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[10px] font-mono tabular-nums ${t.primary}`}>
                      {item.id} · {item.category} · {item.createdAt}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold border shrink-0 ${getFeedbackStatusStyle(
                        item.status
                      )}`}
                    >
                      {item.status}
                    </span>
                  </div>
                  <p className="text-xs font-extrabold">{item.title}</p>
                  <p className={`text-[11px] line-clamp-2 ${t.textSec}`}>{item.message}</p>
                  {item.followUpNote && (
                    <p className="text-[10px] text-emerald-400">
                      Tindak lanjut: {item.followUpNote}
                    </p>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
