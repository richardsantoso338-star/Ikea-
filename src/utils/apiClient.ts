import {
  AdminEmployeePerformanceResponse,
  AdminPurchaseInsightsResponse,
  AdminSalesAnalyticsResponse,
  AnonymousFeedbackCategory,
  AnonymousFeedbackItem,
  AnonymousFeedbackStatus,
  AuthBootstrapStatus,
  AuthSessionUser,
  IkeaCrmDatabase,
  InternalEmployeeAccount,
  SalesPeriodFilter,
  StoreOrder,
  StoreProduct,
  WorkOverdueNotification,
  WorkScheduleItem,
} from '../types/crm';

// Session Bearer token lives ONLY in JS memory — never persisted to localStorage/sessionStorage
let memoryAuthToken: string | null = null;

export function setMemoryAuthToken(token: string | null): void {
  memoryAuthToken = token;
}

export function getMemoryAuthToken(): string | null {
  return memoryAuthToken;
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  requireAuthToken = false
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryAuthToken) {
    headers.set('Authorization', `Bearer ${memoryAuthToken}`);
  } else if (requireAuthToken) {
    throw new Error('Sesi autentikasi belum aktif.');
  }

  const res = await fetch(path, { credentials: 'same-origin', ...options, headers });
  const text = await res.text();
  let data: unknown = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }
  if (!res.ok) {
    const errPayload = data as { error?: string; code?: string };
    const err = new Error(errPayload?.error || `HTTP ${res.status}`) as Error & {
      status?: number;
      code?: string;
    };
    err.status = res.status;
    err.code = errPayload?.code;
    throw err;
  }
  return data as T;
}

export const apiClient = {
  getAuthStatus(): Promise<AuthBootstrapStatus> {
    return apiRequest<AuthBootstrapStatus>('/api/auth/status');
  },

  setupAdmin(payload: {
    adminPassword: string;
    initialEmployeePassword?: string;
  }): Promise<{ token: string; user: AuthSessionUser }> {
    return apiRequest('/api/auth/admin-setup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  claimAccount(payload: {
    identifier: string;
    password: string;
  }): Promise<{ token: string; user: AuthSessionUser }> {
    return apiRequest('/api/auth/claim-account', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: {
    identifier: string;
    password: string;
  }): Promise<{ token: string; user: AuthSessionUser }> {
    return apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  register(payload: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
  }): Promise<{ token: string; user: AuthSessionUser }> {
    return apiRequest('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getMe(): Promise<{ token: string; user: AuthSessionUser }> {
    return apiRequest('/api/auth/me');
  },

  logout(): Promise<{ ok: boolean }> {
    return apiRequest('/api/auth/logout', { method: 'POST' });
  },

  getStoreBootstrap(): Promise<{
    products: StoreProduct[];
    settings: IkeaCrmDatabase['settings'];
  }> {
    return apiRequest('/api/store/bootstrap');
  },

  lookupStoreOrder(orderNumber: string): Promise<Partial<StoreOrder> | null> {
    return apiRequest(`/api/store/orders/${encodeURIComponent(orderNumber)}`);
  },

  placeStoreOrder(payload: {
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    address: string;
    city: string;
    notes: string;
    paymentMethod: string;
    items: { productId: number; qty: number }[];
  }): Promise<{
    order: StoreOrder;
    products: StoreProduct[];
    customer?: IkeaCrmDatabase['b2cCustomers'][number] | null;
  }> {
    return apiRequest('/api/store/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  verifyStoreOrderPayment(
    orderNumber: string
  ): Promise<{ order: StoreOrder; customer?: IkeaCrmDatabase['b2cCustomers'][number] | null }> {
    return apiRequest(`/api/store/orders/${encodeURIComponent(orderNumber)}/verify-payment`, {
      method: 'POST',
    });
  },

  getCustomerPortal(): Promise<{
    customer: IkeaCrmDatabase['b2cCustomers'][number] | null;
    orders: StoreOrder[];
    complaints: IkeaCrmDatabase['complaints'];
    complaintCategories: string[];
    notifications: IkeaCrmDatabase['complaintNotifications'];
    products: StoreProduct[];
    settings: IkeaCrmDatabase['settings'];
  }> {
    return apiRequest('/api/customer/portal', {}, true);
  },

  createCustomerComplaint(payload: {
    category: string;
    title: string;
    description: string;
    orderNumber?: string;
    attachmentDataUrl?: string;
    attachmentName?: string;
  }): Promise<{ complaint: IkeaCrmDatabase['complaints'][number] }> {
    return apiRequest(
      '/api/customer/complaints',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    );
  },

  replyCustomerComplaint(
    complaintId: number,
    payload: { message: string; attachmentDataUrl?: string }
  ): Promise<{ complaint: IkeaCrmDatabase['complaints'][number] }> {
    return apiRequest(
      `/api/customer/complaints/${complaintId}/reply`,
      { method: 'POST', body: JSON.stringify(payload) },
      true
    );
  },

  markAllCustomerNotifsRead(): Promise<{ ok: boolean }> {
    return apiRequest('/api/customer/notifications/read-all', { method: 'POST' }, true);
  },

  updateCustomerProfile(payload: {
    fullName: string;
    phone: string;
    city: string;
    address: string;
  }): Promise<{ user: AuthSessionUser; customer: IkeaCrmDatabase['b2cCustomers'][number] }> {
    return apiRequest(
      '/api/customer/profile',
      { method: 'PATCH', body: JSON.stringify(payload) },
      true
    );
  },

  // Staff CRM
  getInternalCrmDb(): Promise<{ db: IkeaCrmDatabase }> {
    return apiRequest('/api/internal/crm', {}, true);
  },

  syncInternalCrmDb(db: IkeaCrmDatabase): Promise<{ db: IkeaCrmDatabase }> {
    return apiRequest(
      '/api/internal/crm',
      { method: 'PUT', body: JSON.stringify({ db }) },
      true
    );
  },

  resetInternalCrmDb(): Promise<{ db: IkeaCrmDatabase }> {
    return apiRequest('/api/internal/reset', { method: 'POST' }, true);
  },

  submitAnonymousFeedback(payload: {
    title: string;
    category: AnonymousFeedbackCategory;
    message: string;
  }): Promise<{ ok: boolean; id: string; createdAt: string; status: string }> {
    return apiRequest(
      '/api/internal/feedback',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    );
  },

  // Admin 4-Function APIs
  getAdminSales(params: {
    period: SalesPeriodFilter;
    start?: string;
    end?: string;
  }): Promise<AdminSalesAnalyticsResponse> {
    const qs = new URLSearchParams({ period: params.period });
    if (params.start) qs.set('start', params.start);
    if (params.end) qs.set('end', params.end);
    return apiRequest(`/api/admin/sales?${qs.toString()}`, {}, true);
  },

  getAdminPurchaseInsights(params: {
    period: SalesPeriodFilter;
    start?: string;
    end?: string;
  }): Promise<AdminPurchaseInsightsResponse> {
    const qs = new URLSearchParams({ period: params.period });
    if (params.start) qs.set('start', params.start);
    if (params.end) qs.set('end', params.end);
    return apiRequest(`/api/admin/purchase-insights?${qs.toString()}`, {}, true);
  },

  getAdminEmployees(): Promise<{ employees: InternalEmployeeAccount[] }> {
    return apiRequest('/api/admin/employees', {}, true);
  },

  createAdminEmployee(payload: {
    username: string;
    fullName: string;
    email?: string;
    phone?: string;
    department?: string;
    position?: string;
    monthlyTaskTarget?: number;
    password: string;
  }): Promise<{ employee: InternalEmployeeAccount }> {
    return apiRequest(
      '/api/admin/employees',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    );
  },

  updateAdminEmployee(
    id: number,
    patch: Partial<{
      username: string;
      fullName: string;
      email: string;
      phone: string;
      department: string;
      position: string;
      monthlyTaskTarget: number;
      status: 'Active' | 'Inactive';
    }>
  ): Promise<{ employee: InternalEmployeeAccount }> {
    return apiRequest(
      `/api/admin/employees/${id}`,
      { method: 'PATCH', body: JSON.stringify(patch) },
      true
    );
  },

  resetAdminEmployeePassword(
    id: number,
    newPassword: string
  ): Promise<{ ok: boolean; username: string }> {
    return apiRequest(
      `/api/admin/employees/${id}/reset-password`,
      { method: 'POST', body: JSON.stringify({ newPassword }) },
      true
    );
  },

  getAdminPerformance(params: {
    period: '7d' | '30d' | '1y' | 'custom';
    start?: string;
    end?: string;
    employee?: string;
  }): Promise<AdminEmployeePerformanceResponse> {
    const qs = new URLSearchParams({ period: params.period });
    if (params.start) qs.set('start', params.start);
    if (params.end) qs.set('end', params.end);
    if (params.employee) qs.set('employee', params.employee);
    return apiRequest(`/api/admin/performance?${qs.toString()}`, {}, true);
  },

  getAdminFeedback(params?: {
    status?: string;
    category?: string;
    q?: string;
  }): Promise<{ items: AnonymousFeedbackItem[] }> {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.category) qs.set('category', params.category);
    if (params?.q) qs.set('q', params.q);
    return apiRequest(`/api/admin/feedback?${qs.toString()}`, {}, true);
  },

  updateAdminFeedback(
    id: string,
    payload: { status: AnonymousFeedbackStatus; followUpNote?: string }
  ): Promise<{ item: AnonymousFeedbackItem }> {
    return apiRequest(
      `/api/admin/feedback/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      true
    );
  },

  getAdminWorkNotifications(): Promise<{
    notifications: WorkOverdueNotification[];
    overdueCount: number;
    unreadCount: number;
    summaryByPic: Array<{
      picUsername: string;
      picFullName: string;
      overdueCount: number;
      unreadCount: number;
    }>;
  }> {
    return apiRequest('/api/admin/work-notifications', {}, true);
  },

  markWorkNotificationRead(id: number): Promise<{ notification: WorkOverdueNotification }> {
    return apiRequest(`/api/admin/work-notifications/${id}/read`, { method: 'POST' }, true);
  },

  markAllWorkNotificationsRead(): Promise<{ ok: boolean }> {
    return apiRequest('/api/admin/work-notifications/read-all', { method: 'POST' }, true);
  },

  resolveWorkScheduleFromAdmin(scheduleId: number): Promise<{
    schedule: WorkScheduleItem;
    notifications: WorkOverdueNotification[];
  }> {
    return apiRequest(`/api/admin/work-schedules/${scheduleId}/resolve`, { method: 'POST' }, true);
  },

  // GitHub Repo Sync & Updated Bundle Export
  getGithubStatus(): Promise<{
    configured: boolean;
    owner: string;
    repo: string;
    defaultBranch: string;
    localFileCount: number;
  }> {
    return apiRequest('/api/github/status');
  },

  pushWorkspaceToGithub(payload: {
    branch: string;
    commitMessage: string;
  }): Promise<{
    ok: true;
    owner: string;
    repo: string;
    branch: string;
    commitSha: string;
    commitUrl: string;
    changedFilesCount: number;
    totalFilesScanned: number;
    changedPaths: string[];
  }> {
    return apiRequest('/api/github/push', {
      method: 'POST',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify(payload),
    });
  },

  async downloadWorkspaceZip(): Promise<void> {
    const res = await fetch('/api/github/bundle', { credentials: 'same-origin' });
    if (!res.ok) {
      const text = await res.text();
      let msg = `HTTP ${res.status}`;
      try {
        const parsed = JSON.parse(text) as { error?: string };
        if (parsed.error) msg = parsed.error;
      } catch {
        // ignore parse error
      }
      const err = new Error(msg) as Error & { status?: number };
      err.status = res.status;
      throw err;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Crm-ikea-updated.zip';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },
};
