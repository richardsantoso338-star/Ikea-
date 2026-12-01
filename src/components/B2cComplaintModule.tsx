import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  CheckCheck,
  CheckCircle2,
  Clock,
  FolderCog,
  ImagePlus,
  Lock,
  MessageSquare,
  Plus,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  Complaint,
  ComplaintNotification,
  ComplaintPriority,
  ComplaintStatus,
  RegisteredUser,
  StoreOrder,
  ThemeTokens,
} from '../types/crm';
import { formatResolutionDuration } from '../data/seedData';

interface B2cComplaintModuleProps {
  t: ThemeTokens;
  userRole: 'customer' | 'staff' | 'admin';
  currentActorName: string;
  currentActorIdentifier: string;
  currentCustomerId?: number;
  currentCustomerEmail?: string;
  currentCustomerPhone?: string;
  complaints: Complaint[];
  categories: string[];
  notifications: ComplaintNotification[];
  customerOrders: StoreOrder[];
  staffUsers: RegisteredUser[];
  onCreateComplaint: (payload: {
    category: string;
    title: string;
    description: string;
    orderNumber?: string;
    attachmentDataUrl?: string;
    attachmentName?: string;
  }) => void;
  onReplyComplaint: (
    complaintId: number,
    message: string,
    attachmentDataUrl?: string
  ) => void;
  onUpdateStatus: (complaintId: number, status: ComplaintStatus) => void;
  onUpdatePriority: (complaintId: number, priority: ComplaintPriority) => void;
  onAssignStaff: (complaintId: number, staffIdentifier: string) => void;
  onSaveSolution: (complaintId: number, solution: string) => void;
  onAddInternalNote: (complaintId: number, note: string) => void;
  onAddCategory: (category: string) => void;
  onDeleteCategory: (category: string) => void;
  onMarkNotificationRead: (notifId: number) => void;
  onMarkAllNotificationsRead: () => void;
}

function getStatusBadgeStyle(status: ComplaintStatus): string {
  switch (status) {
    case 'Baru':
      return 'bg-sky-500/20 text-sky-400 border-sky-500/40';
    case 'Sedang Diproses':
      return 'bg-amber-500/20 text-amber-400 border-amber-500/40';
    case 'Menunggu Balasan Customer':
      return 'bg-purple-500/20 text-purple-300 border-purple-500/40';
    case 'Selesai':
      return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40';
    case 'Ditolak':
      return 'bg-red-500/20 text-red-400 border-red-500/40';
  }
}

function getPriorityBadgeStyle(priority: ComplaintPriority): string {
  switch (priority) {
    case 'Urgen':
      return 'bg-red-500/20 text-red-400 border-red-500/50';
    case 'Tinggi':
      return 'bg-orange-500/20 text-orange-300 border-orange-500/40';
    case 'Sedang':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    case 'Rendah':
      return 'bg-neutral-500/20 text-neutral-300 border-neutral-500/40';
  }
}

function readImageFileAsDataUrl(
  file: File,
  onReady: (dataUrl: string, fileName: string) => void,
  onError: (err: string) => void
) {
  if (!file.type.startsWith('image/')) {
    onError('Mohon unggah file gambar (JPG, PNG, WEBP).');
    return;
  }
  if (file.size > 4 * 1024 * 1024) {
    onError('Ukuran gambar maksimal 4 MB.');
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    const rawUrl = String(reader.result || '');
    const img = new Image();
    img.onload = () => {
      const maxDim = 900;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, width, height);
        onReady(canvas.toDataURL('image/jpeg', 0.78), file.name);
      } else {
        onReady(rawUrl, file.name);
      }
    };
    img.onerror = () => onReady(rawUrl, file.name);
    img.src = rawUrl;
  };
  reader.onerror = () => onError('Gagal membaca file foto.');
  reader.readAsDataURL(file);
}

export default function B2cComplaintModule({
  t,
  userRole,
  currentActorName,
  currentActorIdentifier,
  currentCustomerId,
  currentCustomerEmail = '',
  currentCustomerPhone = '',
  complaints,
  categories,
  notifications,
  customerOrders,
  staffUsers,
  onCreateComplaint,
  onReplyComplaint,
  onUpdateStatus,
  onUpdatePriority,
  onAssignStaff,
  onSaveSolution,
  onAddInternalNote,
  onAddCategory,
  onDeleteCategory,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
}: B2cComplaintModuleProps) {
  const isCustomer = userRole === 'customer';
  const isInternal = userRole === 'staff' || userRole === 'admin';
  const isAdmin = userRole === 'admin';

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showCategoryManager, setShowCategoryManager] = useState(false);
  const [showAdminReport, setShowAdminReport] = useState(isAdmin);

  const [statusFilter, setStatusFilter] = useState<ComplaintStatus | null>(null);
  const [priorityFilter, setPriorityFilter] = useState<ComplaintPriority | null>(null);
  const [onlyMyTasks, setOnlyMyTasks] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeComplaintId, setActiveComplaintId] = useState<number | null>(null);

  // Create form state (Customer)
  const [formCategory, setFormCategory] = useState(categories[0] || 'Lainnya');
  const [formOrderNo, setFormOrderNo] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formAttachmentUrl, setFormAttachmentUrl] = useState<string | undefined>(undefined);
  const [formAttachmentName, setFormAttachmentName] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);

  // Admin category input
  const [newCategoryName, setNewCategoryName] = useState('');

  // Customer ONLY sees their own complaints; Staff/Admin see all
  const visibleComplaints = useMemo(() => {
    if (isCustomer) {
      const emailLower = currentCustomerEmail.trim().toLowerCase();
      return complaints.filter((c) => {
        const matchEmail =
          emailLower !== '' && c.customerEmail.toLowerCase() === emailLower;
        const matchId =
          currentCustomerId !== undefined && c.customerId === currentCustomerId;
        return matchEmail || matchId;
      });
    }
    return complaints;
  }, [complaints, isCustomer, currentCustomerEmail, currentCustomerId]);

  const visibleNotifications = useMemo(() => {
    if (isCustomer) {
      const emailLower = currentCustomerEmail.trim().toLowerCase();
      return notifications.filter(
        (n) =>
          n.targetAudience === 'customer' &&
          (!n.targetCustomerEmail ||
            n.targetCustomerEmail.toLowerCase() === emailLower)
      );
    }
    return notifications.filter((n) => n.targetAudience === 'internal');
  }, [notifications, isCustomer, currentCustomerEmail]);

  const unreadNotifCount = visibleNotifications.filter((n) => !n.isRead).length;

  const filteredComplaints = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleComplaints.filter((c) => {
      const matchStatus = !statusFilter || c.status === statusFilter;
      const matchPriority = !priorityFilter || c.priority === priorityFilter;
      const matchAssigned =
        !onlyMyTasks || c.assignedTo === currentActorIdentifier;
      const matchQ =
        !q ||
        c.complaintNumber.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.customerName.toLowerCase().includes(q) ||
        (c.orderNumber || '').toLowerCase().includes(q);
      return matchStatus && matchPriority && matchAssigned && matchQ;
    });
  }, [
    visibleComplaints,
    statusFilter,
    priorityFilter,
    onlyMyTasks,
    currentActorIdentifier,
    searchQuery,
  ]);

  // Admin statistics
  const reportStats = useMemo(() => {
    const byStatus: Record<ComplaintStatus, number> = {
      Baru: 0,
      'Sedang Diproses': 0,
      'Menunggu Balasan Customer': 0,
      Selesai: 0,
      Ditolak: 0,
    };
    let urgentHighCount = 0;
    let totalResolvedMs = 0;
    let resolvedCount = 0;

    complaints.forEach((c) => {
      byStatus[c.status] += 1;
      if (
        (c.priority === 'Urgen' || c.priority === 'Tinggi') &&
        c.status !== 'Selesai' &&
        c.status !== 'Ditolak'
      ) {
        urgentHighCount += 1;
      }
      if (c.status === 'Selesai' && c.resolvedAtMs) {
        totalResolvedMs += Math.max(0, c.resolvedAtMs - c.createdAtMs);
        resolvedCount += 1;
      }
    });

    const avgResolutionLabel =
      resolvedCount > 0
        ? formatResolutionDuration(0, Math.round(totalResolvedMs / resolvedCount))
        : '-';

    return {
      total: complaints.length,
      byStatus,
      urgentHighCount,
      avgResolutionLabel,
    };
  }, [complaints]);

  const activeComplaint = useMemo(
    () => visibleComplaints.find((c) => c.id === activeComplaintId) || null,
    [visibleComplaints, activeComplaintId]
  );

  const handleCreateSubmit = () => {
    if (!formTitle.trim() || !formDesc.trim()) {
      setFormError('Judul pengaduan dan penjelasan masalah wajib diisi.');
      return;
    }
    setFormError(null);
    onCreateComplaint({
      category: formCategory || categories[0] || 'Lainnya',
      title: formTitle.trim(),
      description: formDesc.trim(),
      orderNumber: formOrderNo.trim() || undefined,
      attachmentDataUrl: formAttachmentUrl,
      attachmentName: formAttachmentName,
    });
    setFormTitle('');
    setFormDesc('');
    setFormOrderNo('');
    setFormAttachmentUrl(undefined);
    setFormAttachmentName(undefined);
    setShowCreateForm(false);
  };

  return (
    <div className="space-y-3 text-xs">
      {/* Header + Notification & Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold">
            {isCustomer
              ? `Pengaduan Saya (${visibleComplaints.length})`
              : isAdmin
              ? `Menu Pengaduan Admin (${complaints.length})`
              : `Pengaduan Pelanggan (${complaints.length})`}
          </h3>
          <p className={`text-[10px] ${t.textSec}`}>
            {isCustomer
              ? 'Buat keluhan, unggah foto bukti, dan pantau balasan tim IKEA Care.'
              : isAdmin
              ? 'Kelola kategori, prioritas, penugasan karyawan, dan laporan penyelesaian.'
              : 'Tindak lanjuti keluhan pelanggan, beri solusi, dan catat note internal.'}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowNotifications((v) => !v)}
            className={`relative px-2.5 py-1.5 rounded-xl border ${t.border} ${t.surface} font-semibold flex items-center gap-1`}
          >
            <Bell className={`w-3.5 h-3.5 ${t.primary}`} />
            <span>Notifikasi</span>
            {unreadNotifCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-red-500 text-white text-[9px] font-extrabold">
                {unreadNotifCount}
              </span>
            )}
          </button>

          {isCustomer && (
            <button
              type="button"
              onClick={() => {
                setShowCreateForm((v) => {
                  const next = !v;
                  if (next && !formOrderNo && customerOrders.length > 0) {
                    setFormOrderNo(customerOrders[0].orderNumber);
                  }
                  return next;
                });
              }}
              className="px-3 py-1.5 rounded-xl bg-[#FFDB00] text-[#111111] font-extrabold flex items-center gap-1 shadow-md"
            >
              <Plus className="w-3.5 h-3.5" />
              Buat Pengaduan
            </button>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowCategoryManager((v) => !v)}
              className={`px-2.5 py-1.5 rounded-xl border ${t.border} ${t.surface} font-semibold flex items-center gap-1`}
            >
              <FolderCog className={`w-3.5 h-3.5 ${t.primary}`} />
              Kategori
            </button>
          )}
        </div>
      </div>

      {/* Notifications Panel */}
      {showNotifications && (
        <div className={`p-3 rounded-2xl border border-[#0058A3]/50 ${t.surface} space-y-2`}>
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-bold ${t.primary}`}>
              Notifikasi Pengaduan ({unreadNotifCount} belum dibaca)
            </span>
            {unreadNotifCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllNotificationsRead}
                className={`text-[10px] font-semibold flex items-center gap-1 ${t.primary}`}
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Tandai semua dibaca
              </button>
            )}
          </div>

          {visibleNotifications.length === 0 ? (
            <p className={`text-[11px] ${t.textSec}`}>Belum ada notifikasi pengaduan.</p>
          ) : (
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {visibleNotifications.slice(0, 8).map((n) => (
                <button
                  type="button"
                  key={n.id}
                  onClick={() => {
                    onMarkNotificationRead(n.id);
                    const targetExists = visibleComplaints.some(
                      (c) => c.id === n.complaintId
                    );
                    if (targetExists) {
                      setActiveComplaintId(n.complaintId);
                    }
                    setShowNotifications(false);
                  }}
                  className={`w-full text-left p-2 rounded-xl border transition-all ${
                    n.isRead
                      ? `${t.border} ${t.surfaceVar} opacity-75`
                      : 'border-[#0058A3]/55 bg-[#0058A3]/15'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[11px]">{n.title}</span>
                    <span className={`text-[9px] ${t.textSec}`}>{n.createdAt}</span>
                  </div>
                  <p className={`text-[10px] ${t.textSec}`}>{n.message}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Admin: Laporan & Ringkasan Pengaduan */}
      {isAdmin && (
        <div className={`p-3 rounded-2xl border ${t.border} ${t.surface} space-y-2.5`}>
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-bold ${t.primary}`}>
              Laporan Pengaduan & Waktu Penyelesaian
            </span>
            <button
              type="button"
              onClick={() => setShowAdminReport((v) => !v)}
              className={`text-[10px] font-bold ${t.primary}`}
            >
              {showAdminReport ? 'Sembunyikan' : 'Tampilkan'}
            </button>
          </div>
          {showAdminReport && (
            <>
              <div className="grid grid-cols-3 gap-1.5">
                <div className={`p-2 rounded-xl ${t.surfaceVar}`}>
                  <p className={`text-[9px] ${t.textSec}`}>Total Pengaduan</p>
                  <p className="text-sm font-bold">{reportStats.total}</p>
                </div>
                <div className={`p-2 rounded-xl ${t.surfaceVar}`}>
                  <p className={`text-[9px] ${t.textSec}`}>Prioritas Tinggi</p>
                  <p className="text-sm font-bold text-orange-400">
                    {reportStats.urgentHighCount}
                  </p>
                </div>
                <div className={`p-2 rounded-xl ${t.surfaceVar}`}>
                  <p className={`text-[9px] ${t.textSec}`}>Rata-rata Selesai</p>
                  <p className="text-xs font-bold text-emerald-400 mt-0.5">
                    {reportStats.avgResolutionLabel}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {COMPLAINT_STATUSES.map((st) => (
                  <span
                    key={st}
                    className={`px-2 py-0.5 rounded-full text-[9px] font-semibold border ${getStatusBadgeStyle(st)}`}
                  >
                    {st}: {reportStats.byStatus[st]}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Admin: Category Manager */}
      {isAdmin && showCategoryManager && (
        <div className={`p-3 rounded-2xl border ${t.border} ${t.surface} space-y-2.5`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowCategoryManager(false)}
                className="p-1 rounded-lg hover:bg-white/10"
                title="Kembali"
                aria-label="Kembali"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <p className="font-bold">Kelola Kategori Pengaduan</p>
            </div>
            <button
              type="button"
              onClick={() => setShowCategoryManager(false)}
              className="p-1 rounded hover:bg-white/10"
              title="Kembali / Tutup"
              aria-label="Kembali / Tutup"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex gap-1.5">
            <input
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="Nama kategori baru..."
              className={`flex-1 px-2.5 py-1.5 rounded-xl border ${t.border} ${t.inputBg}`}
            />
            <button
              type="button"
              onClick={() => {
                if (!newCategoryName.trim()) return;
                onAddCategory(newCategoryName.trim());
                setNewCategoryName('');
              }}
              className="px-3 py-1.5 rounded-xl bg-[#FFDB00] text-[#111111] font-extrabold"
            >
              Tambah
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <span
                key={cat}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border ${t.border} ${t.surfaceVar} text-[10px]`}
              >
                {cat}
                {categories.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteCategory(cat)}
                    className="text-red-400 hover:text-red-300"
                    title="Hapus kategori"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Customer: Create Complaint Form */}
      {isCustomer && showCreateForm && (
        <div className={`p-3.5 rounded-2xl border border-[#0058A3]/50 ${t.surface} space-y-2.5`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="p-1 rounded-lg hover:bg-white/10"
                title="Kembali"
                aria-label="Kembali"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <h4 className="font-bold text-sm">Buat Pengaduan / Keluhan Baru</h4>
            </div>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="p-1 rounded hover:bg-white/10"
              title="Kembali / Tutup"
              aria-label="Kembali / Tutup"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className={`p-2.5 rounded-xl border border-[#0058A3]/40 ${t.surfaceVar} space-y-0.5 text-[10px]`}>
            <p className={`font-bold ${t.primary}`}>Data Pelanggan Terisi Otomatis</p>
            <p>
              {currentActorName} • {currentCustomerEmail || currentActorIdentifier}
              {currentCustomerPhone ? ` • ${currentCustomerPhone}` : ''}
            </p>
          </div>

          {formError && (
            <div className="p-2 rounded-xl bg-red-500/15 border border-red-500/40 text-red-400 text-[11px]">
              {formError}
            </div>
          )}

          <div className="space-y-1">
            <label className={`text-[10px] font-semibold ${t.textSec}`}>
              Kategori Pengaduan
            </label>
            <select
              value={formCategory}
              onChange={(e) => setFormCategory(e.target.value)}
              className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className={`text-[10px] font-semibold ${t.textSec}`}>
              Pesanan Terkait (Opsional)
            </label>
            {customerOrders.length > 0 ? (
              <select
                value={formOrderNo}
                onChange={(e) => setFormOrderNo(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
              >
                <option value="">-- Tidak terkait pesanan tertentu --</option>
                {customerOrders.map((o) => (
                  <option key={o.orderNumber} value={o.orderNumber}>
                    {o.orderNumber} ({o.orderStatus})
                  </option>
                ))}
              </select>
            ) : (
              <input
                value={formOrderNo}
                onChange={(e) => setFormOrderNo(e.target.value)}
                placeholder="Nomor Order (Opsional)"
                className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
              />
            )}
          </div>

          <input
            value={formTitle}
            onChange={(e) => setFormTitle(e.target.value)}
            placeholder="Judul Pengaduan (misal: Komponen engsel kurang 2 pcs) *"
            className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
          />

          <textarea
            rows={3}
            value={formDesc}
            onChange={(e) => setFormDesc(e.target.value)}
            placeholder="Jelaskan detail kendala atau masalah yang Anda alami *"
            className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
          />

          <div className="space-y-1.5">
            <label className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border ${t.border} ${t.surfaceVar} cursor-pointer font-semibold`}>
              <ImagePlus className={`w-3.5 h-3.5 ${t.primary}`} />
              <span>Unggah Foto / Bukti Pendukung</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  readImageFileAsDataUrl(
                    file,
                    (url, name) => {
                      setFormAttachmentUrl(url);
                      setFormAttachmentName(name);
                      setFormError(null);
                    },
                    (err) => setFormError(err)
                  );
                }}
              />
            </label>

            {formAttachmentUrl && (
              <div className={`p-2 rounded-xl border ${t.border} flex items-center gap-2`}>
                <img
                  src={formAttachmentUrl}
                  alt="Bukti Pengaduan"
                  className="w-12 h-12 rounded-lg object-cover"
                />
                <span className={`flex-1 truncate text-[10px] ${t.textSec}`}>
                  {formAttachmentName || 'Foto bukti terlampir'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setFormAttachmentUrl(undefined);
                    setFormAttachmentName(undefined);
                  }}
                  className="text-red-400 p-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className={`px-3.5 py-2.5 rounded-xl border ${t.border} text-xs font-semibold flex items-center gap-1`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Kembali
            </button>
            <button
              type="button"
              onClick={handleCreateSubmit}
              className="flex-1 py-2.5 rounded-xl bg-[#FFDB00] text-[#111111] font-extrabold"
            >
              Kirim Pengaduan
            </button>
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <div className="relative">
        <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${t.textSec}`} />
        <input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Cari nomor pengaduan, judul, kategori..."
          className={`w-full pl-8 pr-3 py-2 rounded-xl border ${t.border} ${t.inputBg} focus:outline-none focus:border-[#0058A3]`}
        />
      </div>

      {/* Status Filter Chips */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setStatusFilter(null)}
          className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border shrink-0 ${
            !statusFilter
              ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
              : `${t.border} ${t.surface}`
          }`}
        >
          Semua Status
        </button>
        {COMPLAINT_STATUSES.map((st) => (
          <button
            type="button"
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

      {/* Priority & Assignment Filter for Internal Team & Admin */}
      {isInternal && (
        <div className="flex gap-1.5 overflow-x-auto pb-1 items-center">
          <button
            type="button"
            onClick={() => setOnlyMyTasks((v) => !v)}
            className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border shrink-0 ${
              onlyMyTasks
                ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
                : `${t.border} ${t.surface}`
            }`}
          >
            Ditugaskan ke Saya
          </button>
          {COMPLAINT_PRIORITIES.map((pr) => (
            <button
              type="button"
              key={pr}
              onClick={() => setPriorityFilter(priorityFilter === pr ? null : pr)}
              className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border shrink-0 ${
                priorityFilter === pr
                  ? 'bg-[#0058A3]/25 text-[#0058A3] dark:text-[#FFDB00] border-[#0058A3]'
                  : `${t.border} ${t.surface}`
              }`}
            >
              Prioritas {pr}
            </button>
          ))}
        </div>
      )}

      {/* Complaints List */}
      {filteredComplaints.length === 0 ? (
        <div className={`p-4 rounded-2xl border ${t.border} ${t.surface} text-center ${t.textSec}`}>
          {isCustomer
            ? 'Belum ada riwayat pengaduan Anda yang sesuai filter.'
            : 'Tidak ada pengaduan yang sesuai filter.'}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredComplaints.map((c) => (
            <button
              type="button"
              key={c.id}
              onClick={() => setActiveComplaintId(c.id)}
              className={`w-full text-left p-3 rounded-2xl border ${t.border} ${t.surface} space-y-2 hover:border-[#0058A3]/60 transition-all`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`font-mono font-bold ${t.primary}`}>
                      {c.complaintNumber}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${getStatusBadgeStyle(c.status)}`}
                    >
                      {c.status}
                    </span>
                    {isInternal && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${getPriorityBadgeStyle(c.priority)}`}
                      >
                        {c.priority}
                      </span>
                    )}
                  </div>
                  <p className="font-bold mt-1 line-clamp-1">{c.title}</p>
                  <p className={`text-[10px] ${t.textSec}`}>
                    {c.category} • {c.createdAt}
                    {isInternal ? ` • ${c.customerName}` : ''}
                  </p>
                </div>
                {c.attachmentDataUrl && (
                  <img
                    src={c.attachmentDataUrl}
                    alt="Lampiran"
                    className="w-11 h-11 rounded-lg object-cover shrink-0 border border-white/10"
                  />
                )}
              </div>

              <div className={`flex items-center justify-between text-[10px] ${t.textSec} pt-1 border-t border-neutral-700/30`}>
                <span className="flex items-center gap-1">
                  <MessageSquare className={`w-3 h-3 ${t.primary}`} />
                  {c.messages.length} balasan
                </span>
                {isInternal ? (
                  <span className="flex items-center gap-2">
                    <span>PIC: {c.assignedTo || 'Belum ditugaskan'}</span>
                    {isAdmin && (
                      <span className="flex items-center gap-0.5 text-emerald-400">
                        <Clock className="w-3 h-3" />
                        {formatResolutionDuration(c.createdAtMs, c.resolvedAtMs)}
                      </span>
                    )}
                  </span>
                ) : (
                  <span className={t.primary}>Lihat Detail & Balas →</span>
                )}
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Complaint Detail Modal */}
      {activeComplaint && (
        <ComplaintDetailModal
          key={activeComplaint.id}
          t={t}
          complaint={activeComplaint}
          userRole={userRole}
          staffUsers={staffUsers}
          onClose={() => setActiveComplaintId(null)}
          onReply={(msg, att) => onReplyComplaint(activeComplaint.id, msg, att)}
          onUpdateStatus={(st) => onUpdateStatus(activeComplaint.id, st)}
          onUpdatePriority={(pr) => onUpdatePriority(activeComplaint.id, pr)}
          onAssignStaff={(staffId) => onAssignStaff(activeComplaint.id, staffId)}
          onSaveSolution={(sol) => onSaveSolution(activeComplaint.id, sol)}
          onAddInternalNote={(note) => onAddInternalNote(activeComplaint.id, note)}
        />
      )}
    </div>
  );
}

function ComplaintDetailModal({
  t,
  complaint,
  userRole,
  staffUsers,
  onClose,
  onReply,
  onUpdateStatus,
  onUpdatePriority,
  onAssignStaff,
  onSaveSolution,
  onAddInternalNote,
}: {
  t: ThemeTokens;
  complaint: Complaint;
  userRole: 'customer' | 'staff' | 'admin';
  staffUsers: RegisteredUser[];
  onClose: () => void;
  onReply: (message: string, attachmentDataUrl?: string) => void;
  onUpdateStatus: (status: ComplaintStatus) => void;
  onUpdatePriority: (priority: ComplaintPriority) => void;
  onAssignStaff: (staffIdentifier: string) => void;
  onSaveSolution: (solution: string) => void;
  onAddInternalNote: (note: string) => void;
}) {
  const isCustomer = userRole === 'customer';
  const isInternal = userRole === 'staff' || userRole === 'admin';
  const isAdmin = userRole === 'admin';

  const [replyText, setReplyText] = useState('');
  const [replyPhotoUrl, setReplyPhotoUrl] = useState<string | undefined>(undefined);
  const [solutionInput, setSolutionInput] = useState(complaint.solution || '');
  const [internalNoteInput, setInternalNoteInput] = useState('');
  const [photoZoom, setPhotoZoom] = useState<string | null>(null);

  return (
    <div className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3">
      <div
        className={`w-full max-w-lg max-h-[86dvh] rounded-2xl border ${t.border} ${t.surface} flex flex-col overflow-hidden shadow-2xl`}
      >
        {/* Modal Header */}
        <div className={`px-4 py-3 border-b ${t.border} flex items-start justify-between gap-2 shrink-0`}>
          <div className="flex items-start gap-2 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 shrink-0 mt-0.5"
              title="Kembali"
              aria-label="Kembali"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className={`font-mono font-bold ${t.primary}`}>
                  {complaint.complaintNumber}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${getStatusBadgeStyle(complaint.status)}`}
                >
                  {complaint.status}
                </span>
                {isInternal && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${getPriorityBadgeStyle(complaint.priority)}`}
                  >
                    {complaint.priority}
                  </span>
                )}
              </div>
              <h4 className="text-sm font-bold mt-1">{complaint.title}</h4>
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

        {/* Modal Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-3 text-xs">
          {/* Info & Description */}
          <div className={`p-3 rounded-xl ${t.surfaceVar} space-y-1.5`}>
            <div className="flex flex-wrap justify-between gap-1 text-[10px]">
              <span className={t.primary}>{complaint.category}</span>
              <span className={t.textSec}>{complaint.createdAt}</span>
            </div>
            {isInternal && (
              <p className={`text-[11px] ${t.textSec}`}>
                Pelanggan: <strong className={t.text}>{complaint.customerName}</strong> (
                {complaint.customerPhone} • {complaint.customerEmail})
              </p>
            )}
            {complaint.orderNumber && (
              <p className={`text-[10px] font-mono ${t.primary}`}>
                Order: {complaint.orderNumber}
              </p>
            )}
            <p className="leading-relaxed pt-1">{complaint.description}</p>

            {complaint.attachmentDataUrl && (
              <div className="pt-1.5">
                <p className={`text-[10px] font-semibold mb-1 ${t.textSec}`}>
                  Foto / Bukti Pendukung:
                </p>
                <img
                  src={complaint.attachmentDataUrl}
                  alt="Bukti Pengaduan"
                  onClick={() => setPhotoZoom(complaint.attachmentDataUrl || null)}
                  className="max-h-40 rounded-xl border border-white/10 object-cover cursor-pointer"
                />
              </div>
            )}
          </div>

          {/* Official Solution Display (visible to Customer & Internal) */}
          {complaint.solution && (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 space-y-1">
              <div className="flex items-center gap-1.5 text-emerald-400 font-bold text-[11px]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Solusi Resmi Tim IKEA Care</span>
              </div>
              <p className="leading-relaxed">{complaint.solution}</p>
            </div>
          )}

          {/* INTERNAL TEAM & ADMIN CONTROLS */}
          {isInternal && (
            <div className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} space-y-3`}>
              {/* Status Selector */}
              <div className="space-y-1.5">
                <p className="font-bold text-[11px]">Ubah Status Pengaduan:</p>
                <div className="flex flex-wrap gap-1.5">
                  {COMPLAINT_STATUSES.map((st) => (
                    <button
                      type="button"
                      key={st}
                      onClick={() => onUpdateStatus(st)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border ${
                        complaint.status === st
                          ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
                          : `${t.border} ${t.inputBg}`
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {/* Priority Selector (Staff + Admin) */}
              <div className="space-y-1.5">
                <p className="font-bold text-[11px] flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-orange-400" />
                  Prioritas Pengaduan:
                </p>
                <div className="grid grid-cols-4 gap-1.5">
                  {COMPLAINT_PRIORITIES.map((pr) => (
                    <button
                      type="button"
                      key={pr}
                      onClick={() => onUpdatePriority(pr)}
                      className={`py-1 rounded-lg text-[10px] font-bold border ${
                        complaint.priority === pr
                          ? 'bg-[#FFDB00] text-[#111111] border-[#FFDB00]'
                          : `${t.border} ${t.inputBg}`
                      }`}
                    >
                      {pr}
                    </button>
                  ))}
                </div>
              </div>

              {/* Admin Only: Assign Staff & Resolution Time Monitor */}
              {isAdmin && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-neutral-700/40">
                  <div className="space-y-1">
                    <label className="font-bold text-[10px] flex items-center gap-1">
                      <UserCheck className={`w-3.5 h-3.5 ${t.primary}`} />
                      Tugaskan Karyawan:
                    </label>
                    <select
                      value={complaint.assignedTo}
                      onChange={(e) => onAssignStaff(e.target.value)}
                      className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
                    >
                      <option value="">-- Belum Ditugaskan --</option>
                      {staffUsers.map((u) => (
                        <option key={u.id} value={u.identifier}>
                          {u.fullName} ({u.identifier})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <span className="font-bold text-[10px] flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-emerald-400" />
                      Pemantauan Waktu:
                    </span>
                    <div className={`px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg} text-[11px]`}>
                      {complaint.status === 'Selesai'
                        ? `Selesai dalam ${formatResolutionDuration(
                            complaint.createdAtMs,
                            complaint.resolvedAtMs
                          )}`
                        : `Berjalan: ${formatResolutionDuration(complaint.createdAtMs)}`}
                    </div>
                  </div>
                </div>
              )}

              {/* Provide Official Solution */}
              <div className="space-y-1.5 pt-1 border-t border-neutral-700/40">
                <p className="font-bold text-[11px]">Berikan / Perbarui Solusi (Terlihat Pelanggan):</p>
                <textarea
                  rows={2}
                  value={solutionInput}
                  onChange={(e) => setSolutionInput(e.target.value)}
                  placeholder="Tulis solusi penyelesaian masalah..."
                  className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
                />
                <button
                  type="button"
                  onClick={() => onSaveSolution(solutionInput)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold"
                >
                  Simpan Solusi
                </button>
              </div>
            </div>
          )}

          {/* Public Conversation Thread (Customer <-> Internal Team) */}
          <div className="space-y-2">
            <p className="font-bold flex items-center gap-1.5">
              <MessageSquare className={`w-3.5 h-3.5 ${t.primary}`} />
              Percakapan & Balasan ({complaint.messages.length})
            </p>

            {complaint.messages.length === 0 ? (
              <p className={`text-[11px] ${t.textSec}`}>
                Belum ada balasan pesan pada pengaduan ini.
              </p>
            ) : (
              <div className="space-y-2">
                {complaint.messages.map((m) => {
                  const fromCust = m.senderRole === 'customer';
                  return (
                    <div
                      key={m.id}
                      className={`p-2.5 rounded-xl border ${
                        fromCust
                          ? `${t.border} ${t.surfaceVar}`
                          : 'border-[#0058A3]/45 bg-[#0058A3]/12'
                      }`}
                    >
                      <div className="flex justify-between items-center text-[10px] mb-1">
                        <span className="font-bold">
                          {m.senderName}
                          {!fromCust ? ' • Tim Internal' : ''}
                        </span>
                        <span className={t.textSec}>{m.createdAt}</span>
                      </div>
                      <p className="leading-relaxed">{m.message}</p>
                      {m.attachmentDataUrl && (
                        <img
                          src={m.attachmentDataUrl}
                          alt="Lampiran balasan"
                          onClick={() => setPhotoZoom(m.attachmentDataUrl || null)}
                          className="mt-1.5 max-h-32 rounded-lg object-cover cursor-pointer"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Reply Form */}
            <div className={`p-2.5 rounded-xl border ${t.border} ${t.surfaceVar} space-y-2`}>
              <textarea
                rows={2}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={
                  isCustomer
                    ? 'Tulis balasan Anda untuk tim internal...'
                    : 'Tulis balasan untuk pelanggan...'
                }
                className={`w-full px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
              />
              <div className="flex items-center justify-between gap-2">
                <label className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border ${t.border} ${t.inputBg} cursor-pointer text-[10px]`}>
                  <ImagePlus className={`w-3 h-3 ${t.primary}`} />
                  <span>{replyPhotoUrl ? 'Foto Siap' : 'Lampirkan Foto'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      readImageFileAsDataUrl(
                        file,
                        (url) => setReplyPhotoUrl(url),
                        () => undefined
                      );
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    if (!replyText.trim() && !replyPhotoUrl) return;
                    onReply(replyText.trim() || '(Mengirim foto lampiran)', replyPhotoUrl);
                    setReplyText('');
                    setReplyPhotoUrl(undefined);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#FFDB00] text-[#111111] font-extrabold text-[11px] flex items-center gap-1"
                >
                  <Send className="w-3 h-3" />
                  Kirim Balasan
                </button>
              </div>
            </div>
          </div>

          {/* STRICTLY INTERNAL NOTES: NEVER RENDERED FOR CUSTOMER */}
          {isInternal && !isCustomer && (
            <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/10 space-y-2">
              <div className="flex items-center gap-1.5 text-amber-300 font-bold text-[11px]">
                <Lock className="w-3.5 h-3.5" />
                <span>Catatan Internal (Khusus Karyawan & Admin — Tersembunyi dari Pelanggan)</span>
              </div>

              {complaint.internalNotes.length === 0 ? (
                <p className="text-[10px] text-amber-200/70">Belum ada catatan internal.</p>
              ) : (
                <div className="space-y-1.5">
                  {complaint.internalNotes.map((n) => (
                    <div
                      key={n.id}
                      className="p-2 rounded-lg bg-black/25 border border-amber-500/20 text-[11px]"
                    >
                      <div className="flex justify-between text-[9px] text-amber-200/80 mb-0.5">
                        <span className="font-bold">{n.authorName}</span>
                        <span>{n.createdAt}</span>
                      </div>
                      <p>{n.note}</p>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-1.5">
                <input
                  value={internalNoteInput}
                  onChange={(e) => setInternalNoteInput(e.target.value)}
                  placeholder="Tambah catatan internal..."
                  className={`flex-1 px-2.5 py-1.5 rounded-lg border ${t.border} ${t.inputBg}`}
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!internalNoteInput.trim()) return;
                    onAddInternalNote(internalNoteInput.trim());
                    setInternalNoteInput('');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 text-[#0F0D0B] font-extrabold text-[11px] flex items-center gap-1"
                >
                  <ShieldAlert className="w-3 h-3" />
                  Simpan
                </button>
              </div>
            </div>
          )}
        </div>
        <div className={`p-3 border-t ${t.border} shrink-0`}>
          <button
            type="button"
            onClick={onClose}
            className={`w-full py-2 rounded-xl border ${t.border} text-xs font-semibold flex items-center justify-center gap-1.5`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke Daftar Pengaduan
          </button>
        </div>
      </div>

      {/* Lightbox for attached photo */}
      {photoZoom && (
        <div
          onClick={() => setPhotoZoom(null)}
          className="fixed inset-0 z-[100] bg-black/90 flex items-center justify-center p-4 cursor-pointer"
        >
          <img
            src={photoZoom}
            alt="Perbesar Bukti"
            className="max-w-full max-h-full rounded-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
