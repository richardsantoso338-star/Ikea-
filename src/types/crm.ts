export type UserRole = 'guest' | 'customer' | 'staff' | 'admin';

export type LoyaltyTier = 'Member Baru' | 'Bronze' | 'Silver' | 'Gold';

export type B2cSegment =
  | 'High Value'
  | 'Loyal'
  | 'Regular'
  | 'New'
  | 'Inactive';

export type B2bProspectStatus =
  | 'New Lead'
  | 'Contacted'
  | 'Interested'
  | 'Negotiation'
  | 'Quotation Sent'
  | 'Follow-up'
  | 'Approved'
  | 'Rejected';

export const B2B_PROSPECT_STATUSES: B2bProspectStatus[] = [
  'New Lead',
  'Contacted',
  'Interested',
  'Negotiation',
  'Quotation Sent',
  'Follow-up',
  'Approved',
  'Rejected',
];

export const LOYALTY_TIERS: LoyaltyTier[] = [
  'Member Baru',
  'Bronze',
  'Silver',
  'Gold',
];

export const B2C_SEGMENTS: B2cSegment[] = [
  'High Value',
  'Loyal',
  'Regular',
  'New',
  'Inactive',
];

export interface StoreProduct {
  id: number;
  sku: string;
  modelName?: string;
  officialTitle?: string;
  officialUrl?: string;
  name: string;
  category: string;
  flavor: string;
  description: string;
  price: number;
  stock: number;
  isFeatured: boolean;
  totalSold: number;
  promoDiscount: number;
  promoLabel?: string;
  image: string;
}

export interface CartItem {
  productId: number;
  qty: number;
}

export interface OrderItemLine {
  productId: number;
  name: string;
  qty: number;
  unitPrice: number;
}

export interface StoreOrder {
  orderNumber: string;
  customerId?: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  address: string;
  city: string;
  notes: string;
  paymentMethod: string;
  paymentStatus: 'Menunggu Pembayaran' | 'Lunas' | 'Dibatalkan';
  orderStatus: 'Diproses' | 'Dikemas Gudang IKEA' | 'Dalam Pengiriman' | 'Terkirim' | 'Dibatalkan';
  totalAmount: number;
  items: OrderItemLine[];
  createdAt: string;
  createdAtMs?: number;
}

export interface B2bPic {
  id: number;
  fullName: string;
  jobTitle: string;
  department: string;
  whatsappPhone: string;
  email: string;
  relationshipNotes: string;
  isPrimary: boolean;
}

export interface B2bActivity {
  id: number;
  activityType: 'Communication' | 'Follow-up' | 'Note' | 'Audit';
  channel: string;
  summary: string;
  detail: string;
  nextFollowUpDate?: string;
  isFollowUpDone: boolean;
  createdBy: string;
  createdAt: string;
}

export interface B2bCompanyOrder {
  id: number;
  orderNumber: string;
  productId?: number;
  productName: string;
  qty: number;
  grossAmountIdr: number;
  discountPercent: number;
  discountFixedIdr: number;
  netAmountIdr: number;
  paymentStatus: 'Lunas' | 'Termin B2B' | 'Menunggu Pembayaran';
  orderDate: string; // YYYY-MM-DD
  orderDateMs: number;
  notes: string;
  createdBy: string;
  createdAt: string;
}

export interface B2bCompany {
  id: number;
  ptName: string;
  brandName: string;
  industry: string;
  address: string;
  city: string;
  country: string;
  website: string;
  companyPhone: string;
  companyEmail: string;
  npwp: string;
  companySize: string;
  leadSource: string;
  interestedProduct: string;
  businessNeeds: string;
  estimatedValueIdr: number;
  discountPercent?: number;
  discountFixedIdr?: number;
  discountCode?: string;
  discountNote?: string;
  discountedValueIdr?: number;
  cooperationNotes: string;
  assignedStaff: string;
  prospectStatus: B2bProspectStatus;
  initialCommunicationNote: string;
  isCustomer: boolean;
  isArchived: boolean;
  approvedAt?: string;
  approvedAtMs?: number;
  convertedAt?: string;
  convertedBy?: string;
  createdAt: string;
  createdAtMs?: number;
  pics: B2bPic[];
  activities: B2bActivity[];
  orders?: B2bCompanyOrder[];
}

export interface B2bDiscountOffer {
  id: number;
  code: string;
  title: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  minOrderIdr: number;
  minQty: number;
  maxDiscountIdr?: number;
  targetScope: 'all' | 'company' | 'product';
  targetCompanyId?: number;
  targetCompanyName?: string;
  targetProductId?: number;
  targetProductName?: string;
  validUntil: string;
  notes?: string;
  isActive: boolean;
  createdBy: string;
  createdAt: string;
}

export interface B2bCompanyDraft {
  ptName: string;
  brandName: string;
  industry: string;
  address: string;
  city: string;
  country: string;
  website: string;
  companyPhone: string;
  companyEmail: string;
  npwp: string;
  companySize: string;
  leadSource: string;
  interestedProduct: string;
  businessNeeds: string;
  estimatedValueText: string;
  discountPercent?: number;
  discountFixedText?: string;
  discountCode?: string;
  discountNote?: string;
  cooperationNotes: string;
  assignedStaff: string;
  prospectStatus: B2bProspectStatus;
  initialCommunicationNote: string;
  pics: Omit<B2bPic, 'id'>[];
}

export interface LoyaltyHistoryEntry {
  from: string;
  to: LoyaltyTier;
  reason: string;
  changedBy: string;
  changedAt: string;
}

export interface B2cActivity {
  id: number;
  type: 'Follow-up' | 'Communication' | 'Note';
  channel: string;
  title: string;
  description: string;
  followUpDate?: string;
  isFollowUpDone: boolean;
  createdBy: string;
  createdAt: string;
}

export interface B2cCustomer {
  id: number;
  customerCode: string;
  fullName: string;
  email: string;
  phone: string;
  whatsapp: string;
  address: string;
  city: string;
  category: string;
  crmStatus: 'Active' | 'Inactive' | 'Blocked';
  manualLoyaltyTier?: LoyaltyTier | null;
  loyaltyHistory: LoyaltyHistoryEntry[];
  internalNotes: string;
  activities: B2cActivity[];
  createdAt: string;
  createdAtMs?: number;
}

export type ComplaintStatus =
  | 'Baru'
  | 'Sedang Diproses'
  | 'Menunggu Balasan Customer'
  | 'Selesai'
  | 'Ditolak';

export type ComplaintPriority = 'Rendah' | 'Sedang' | 'Tinggi' | 'Urgen';

export const COMPLAINT_STATUSES: ComplaintStatus[] = [
  'Baru',
  'Sedang Diproses',
  'Menunggu Balasan Customer',
  'Selesai',
  'Ditolak',
];

export const COMPLAINT_PRIORITIES: ComplaintPriority[] = [
  'Rendah',
  'Sedang',
  'Tinggi',
  'Urgen',
];

export interface ComplaintMessage {
  id: number;
  senderRole: 'customer' | 'staff' | 'admin';
  senderName: string;
  message: string;
  attachmentDataUrl?: string;
  createdAt: string;
}

export interface ComplaintInternalNote {
  id: number;
  authorName: string;
  authorRole: 'staff' | 'admin';
  note: string;
  createdAt: string;
}

export interface Complaint {
  id: number;
  complaintNumber: string;
  customerId?: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  category: string;
  title: string;
  description: string;
  orderNumber?: string;
  attachmentDataUrl?: string;
  attachmentName?: string;
  status: ComplaintStatus;
  priority: ComplaintPriority;
  assignedTo: string;
  solution: string;
  messages: ComplaintMessage[];
  internalNotes: ComplaintInternalNote[];
  createdAt: string;
  createdAtMs: number;
  updatedAtMs: number;
  resolvedAtMs?: number | null;
  satisfactionRating?: number;
}

export interface ComplaintNotification {
  id: number;
  complaintId: number;
  complaintNumber: string;
  targetAudience: 'internal' | 'customer';
  targetCustomerEmail?: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface SupportTicket {
  id: number;
  ticketNumber: string;
  senderName: string;
  senderEmail: string;
  category: string;
  orderNumber: string;
  description: string;
  status: 'Open' | 'In Progress' | 'Waiting for Customer' | 'Resolved' | 'Closed';
  resolutionNotes: string;
  createdAt: string;
}

export interface RegisteredUser {
  id: number;
  employeeCode?: string;
  identifier: string;
  fullName: string;
  email: string;
  phone: string;
  password?: string;
  hasPassword?: boolean;
  role: 'customer' | 'staff' | 'admin';
  department?: string;
  position?: string;
  monthlyTaskTarget?: number;
  status: 'Active' | 'Inactive';
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthSessionUser {
  id: number;
  employeeCode?: string;
  identifier: string;
  fullName: string;
  email: string;
  phone: string;
  role: 'customer' | 'staff' | 'admin';
  department?: string;
  position?: string;
  monthlyTaskTarget?: number;
  status: 'Active' | 'Inactive';
}

export interface AuthBootstrapStatus {
  adminConfigured: boolean;
  employeesNeedPassword: string[];
  customerNeedsPassword: boolean;
}

export interface InternalEmployeeAccount {
  id: number;
  employeeCode: string;
  username: string;
  fullName: string;
  email: string;
  phone: string;
  department: string;
  position: string;
  monthlyTaskTarget: number;
  status: 'Active' | 'Inactive';
  hasPassword: boolean;
  createdAt: string;
  updatedAt: string;
}

export type SalesPeriodFilter = 'all' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';

export interface AdminSalesTrendPoint {
  label: string;
  revenue: number;
  prevRevenue: number;
  ordersCount: number;
  paidOrdersCount: number;
  unitsSold: number;
}

export interface AdminBestSellingProduct {
  productId: number;
  name: string;
  modelName?: string;
  category: string;
  unitsSold: number;
  revenue: number;
  currentStock: number;
}

export interface AdminSalesCompositionSlice {
  key: string;
  label: string;
  value: number;
  revenue: number;
  color: string;
}

export interface AdminSalesAnalyticsResponse {
  period: SalesPeriodFilter;
  rangeLabel: string;
  startMs: number;
  endMs: number;
  summary: {
    totalUnitsSold: number;
    totalRevenue: number;
    prevRevenue: number;
    revenueDeltaPct: number | null;
    totalOrders: number;
    paidOrders: number;
    pendingOrders: number;
    canceledOrders: number;
    bestSellingProductName: string;
    bestSellingUnits: number;
    dailySalesRevenue: number;
    dailyOrdersCount: number;
    weeklySalesRevenue: number;
    weeklyOrdersCount: number;
    monthlySalesRevenue: number;
    monthlyOrdersCount: number;
    yearlySalesRevenue: number;
    yearlyOrdersCount: number;
  };
  trendSeries: AdminSalesTrendPoint[];
  bestSellingProducts: AdminBestSellingProduct[];
  productCompositionSlices: AdminSalesCompositionSlice[];
  paymentCompositionSlices: AdminSalesCompositionSlice[];
  recentOrders: StoreOrder[];
}

export interface AdminB2cCustomerInsight {
  customerId: number;
  customerCode: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  loyaltyTier: LoyaltyTier;
  totalOrders: number;
  paidOrders: number;
  pendingOrders: number;
  canceledOrders: number;
  totalUnits: number;
  totalPaidSpendIdr: number;
  pendingSpendIdr: number;
  lastOrderAt: string;
  orders: StoreOrder[];
  trendSeries?: {
    label: string;
    revenue: number;
    ordersCount: number;
    unitsSold: number;
  }[];
}

export interface AdminB2bCompanyInsight {
  companyId: number;
  ptName: string;
  brandName: string;
  industry: string;
  city: string;
  assignedStaff: string;
  isCustomer: boolean;
  prospectStatus: string;
  approvedAt?: string;
  convertedAt?: string;
  convertedBy?: string;
  estimatedValueIdr: number;
  orderCount: number;
  totalUnits: number;
  totalGrossIdr: number;
  totalNetIdr: number;
  totalDiscountSavedIdr: number;
  lastOrderDate: string;
  orders: B2bCompanyOrder[];
  trendSeries?: {
    label: string;
    netRevenue: number;
    ordersCount: number;
    unitsSold: number;
  }[];
}

export interface AdminPurchaseInsightsResponse {
  period: SalesPeriodFilter;
  rangeLabel: string;
  startMs: number;
  endMs: number;
  b2c: {
    summary: {
      totalCustomers: number;
      activeBuyersCount: number;
      totalOrders: number;
      paidOrders: number;
      pendingOrders: number;
      totalUnits: number;
      totalPaidSpendIdr: number;
      totalPendingSpendIdr: number;
    };
    trendSeries: {
      label: string;
      revenue: number;
      ordersCount: number;
      unitsSold: number;
    }[];
    customers: AdminB2cCustomerInsight[];
  };
  b2b: {
    summary: {
      totalApprovedClients: number;
      totalProspects: number;
      totalB2bOrders: number;
      paidOrTerminOrders: number;
      totalUnits: number;
      totalGrossIdr: number;
      totalNetIdr: number;
      totalDiscountSavedIdr: number;
    };
    trendSeries: {
      label: string;
      netRevenue: number;
      ordersCount: number;
      unitsSold: number;
    }[];
    companies: AdminB2bCompanyInsight[];
  };
}

export interface EmployeeActivityLogEntry {
  id: string;
  source: 'B2B' | 'B2C' | 'Pengaduan';
  title: string;
  detail: string;
  statusLabel: string;
  isCompleted: boolean;
  isInProgress: boolean;
  dateLabel: string;
  timestampMs: number;
}

export interface EmployeePerformanceMetric {
  employeeId: number;
  employeeCode: string;
  username: string;
  fullName: string;
  department: string;
  position: string;
  status: 'Active' | 'Inactive';
  monthlyTaskTarget: number;
  completedTasks: number;
  inProgressTasks: number;
  unfinishedTasks: number;
  overdueOrNewTasks: number;
  totalTasks: number;
  completionRatePct: number;
  targetAchievementPct: number;
  productivityPerWeek: number;
  activityTouchpoints: number;
  prevCompletedTasks: number;
  completedDelta: number;
  activities: EmployeeActivityLogEntry[];
}

export interface EmployeePerformanceTrendPoint {
  label: string;
  completed: number;
  inProgress: number;
  unfinished: number;
  prevCompleted: number;
}

export interface AdminEmployeePerformanceResponse {
  period: '7d' | '30d' | '1y' | 'custom';
  rangeLabel: string;
  startMs: number;
  endMs: number;
  selectedEmployee: string;
  summary: {
    totalEmployees: number;
    activeEmployees: number;
    totalCompletedTasks: number;
    totalInProgressTasks: number;
    totalUnfinishedTasks: number;
    avgCompletionRatePct: number;
    avgTargetAchievementPct: number;
    totalActivities: number;
    prevTotalCompletedTasks: number;
  };
  employees: EmployeePerformanceMetric[];
  trendSeries: EmployeePerformanceTrendPoint[];
}

export const ANONYMOUS_FEEDBACK_CATEGORIES = [
  'Kritik',
  'Saran',
  'Ide dan inovasi',
  'Fasilitas kerja',
  'Lingkungan kerja',
  'Pelayanan',
  'Lainnya',
] as const;

export type AnonymousFeedbackCategory = (typeof ANONYMOUS_FEEDBACK_CATEGORIES)[number];

export const ANONYMOUS_FEEDBACK_STATUSES = ['Baru', 'Diproses', 'Selesai'] as const;

export type AnonymousFeedbackStatus = (typeof ANONYMOUS_FEEDBACK_STATUSES)[number];

export interface AnonymousFeedbackHistoryEntry {
  status: AnonymousFeedbackStatus;
  note: string;
  updatedAt: string;
  updatedAtMs: number;
}

export interface AnonymousFeedbackItem {
  id: string;
  title: string;
  category: AnonymousFeedbackCategory;
  message: string;
  status: AnonymousFeedbackStatus;
  followUpNote: string;
  createdAt: string;
  createdAtMs: number;
  updatedAtMs: number;
  history: AnonymousFeedbackHistoryEntry[];
}

export interface WorkScheduleItem {
  id: number;
  scheduleCode: string;
  companyId: number;
  ptName: string;
  brandName?: string;
  industry: string;
  city: string;
  companyPicName?: string;
  companyPicPhone?: string;
  picUsername: string;
  picFullName: string;
  activityTitle: string;
  notes: string;
  scheduledDate: string;
  dueDate: string;
  dueTime: string;
  deadlineMs: number;
  status: 'Terjadwal' | 'Selesai';
  completedAt?: string;
  completedAtMs?: number | null;
  createdBy: string;
  createdAt: string;
  createdAtMs: number;
}

export interface WorkOverdueNotification {
  id: number;
  scheduleId: number;
  scheduleCode: string;
  companyId: number;
  ptName: string;
  picUsername: string;
  picFullName: string;
  activityTitle: string;
  notes: string;
  dueDate: string;
  dueTime: string;
  deadlineMs: number;
  lateDurationLabel: string;
  title: string;
  message: string;
  targetAudience: 'admin';
  isRead: boolean;
  isResolved: boolean;
  createdAt: string;
  createdAtMs: number;
}

export interface CompanySettings {
  companyName: string;
  email: string;
  whatsapp: string;
  address: string;
  announcement: string;
}

export interface MagnumCrmDatabase {
  products: StoreProduct[];
  orders: StoreOrder[];
  b2bCompanies: B2bCompany[];
  b2bDiscounts: B2bDiscountOffer[];
  b2cCustomers: B2cCustomer[];
  tickets: SupportTicket[];
  complaints: Complaint[];
  complaintCategories: string[];
  complaintNotifications: ComplaintNotification[];
  workSchedules: WorkScheduleItem[];
  workNotifications: WorkOverdueNotification[];
  users: RegisteredUser[];
  settings: CompanySettings;
  b2bDraft: B2bCompanyDraft | null;
}

export type IkeaCrmDatabase = MagnumCrmDatabase;

export interface ThemeTokens {
  bg: string;
  surface: string;
  surfaceVar: string;
  border: string;
  text: string;
  textSec: string;
  primary: string;
  primaryBg: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  inputBg: string;
}
