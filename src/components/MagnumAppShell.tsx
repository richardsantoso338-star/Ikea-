import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Armchair,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Building2,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Headphones,
  Home,
  KeyRound,
  LogOut,
  Mail,
  MapPin,
  MessageSquarePlus,
  Minus,
  Package,
  Phone,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Store,
  Trash2,
  Truck,
  User,
  X,
} from 'lucide-react';
import {
  AuthBootstrapStatus,
  AuthSessionUser,
  B2bCompany,
  B2cCustomer,
  Complaint,
  ComplaintPriority,
  ComplaintStatus,
  IkeaCrmDatabase,
  LoyaltyTier,
  StoreOrder,
  StoreProduct,
  ThemeTokens,
  UserRole,
  WorkScheduleItem,
} from '../types/crm';
import {
  INITIAL_DB,
  computeAutoLoyaltyTier,
  computeB2cMetricsForCustomer,
  computeDeadlineMsFromIso,
  formatIdr,
  getEffectivePrice,
  getNextTierInfo,
  loadCart,
  randomStock10To20,
  saveCart,
  syncClientWorkNotifications,
} from '../data/seedData';
import {
  apiClient,
  getMemoryAuthToken,
  setMemoryAuthToken,
} from '../utils/apiClient';
import {
  getComplementaryProducts,
  getRecommendedProductsForCustomer,
} from '../utils/productRecommendations';
import AdminDashboard from './AdminDashboard';
import AnonymousFeedbackModal from './AnonymousFeedbackModal';
import B2cComplaintModule from './B2cComplaintModule';
import CrmB2bModule from './CrmB2bModule';
import CrmB2cModule, { LoyaltyBadgePill } from './CrmB2cModule';
import InternalAnalyticsDashboard from './InternalAnalyticsDashboard';
import {
  CrmAnalyticsIcon,
  CrmB2bIcon,
  CrmComplaintsIcon,
  CrmCustomersIcon,
  CrmProductsIcon,
  CrmReportsIcon,
  CrmSalesIcon,
  CrmScheduleIcon,
  CrmSettingsIcon,
  CrmTransactionsIcon,
  InternalIconProps,
} from './InternalIcons';
import {
  GlassIndicatorContainer,
  GlassSlider,
  GlassToggle,
  GoldFleckBackdrop,
  useHorizontalSwipeTabs,
  useLiquidGlassConfig,
  useLiquidRefractRef,
} from './LiquidGlass';

export type StoreRoute =
  | 'home'
  | 'products'
  | 'detail'
  | 'cart'
  | 'checkout'
  | 'payment'
  | 'orders'
  | 'contact';

export type PortalRoute =
  | 'portal_home'
  | 'portal_profile'
  | 'portal_transactions'
  | 'portal_help';

export type AuthSubScreen = 'login' | 'register' | 'forgot' | 'setup_admin' | 'claim';

interface MagnumAppShellProps {
  darkTheme: boolean;
  isWideLayout: boolean;
  role: UserRole;
  inCrmArea: boolean;
  storeRoute: StoreRoute;
  portalRoute: PortalRoute;
  crmMode: 'B2C' | 'B2B';
  loginPreset?: { identifier: string; nonce: number } | null;
  onAuthUserChange?: (user: AuthSessionUser | null) => void;
  onChangeRole: (role: UserRole) => void;
  onChangeInCrmArea: (inCrm: boolean) => void;
  onChangeStoreRoute: (route: StoreRoute) => void;
  onChangePortalRoute: (route: PortalRoute) => void;
  onChangeCrmMode: (mode: 'B2C' | 'B2B') => void;
}

const CUSTOMER_AUTOFILL_KEY = 'ikea_customer_autofill_v1';
const SAVED_CUSTOMERS_KEY = 'ikea_saved_customers_v1';

interface CustomerAutofillProfile {
  enabled: boolean;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  address: string;
  notes: string;
}

interface SavedCustomerQuickEntry {
  fullName: string;
  email: string;
  phone: string;
  city: string;
  address: string;
}

function getPresetPasswordForIdentifier(identifier: string): string {
  const clean = identifier.trim();
  if (!clean) return '';
  if (clean.toLowerCase() === '@admin') return '@admin';
  if (['A', 'S', 'C', 'G', 'F'].includes(clean.toUpperCase())) return 'internal';
  if (clean.toLowerCase() === 'pelanggan@gmail.com') return 'pelanggan123';
  return '';
}

function loadCustomerAutofill(): CustomerAutofillProfile {
  try {
    const raw = window.localStorage.getItem(CUSTOMER_AUTOFILL_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<CustomerAutofillProfile>;
      return {
        enabled: p.enabled !== false,
        fullName: typeof p.fullName === 'string' ? p.fullName : '',
        email: typeof p.email === 'string' ? p.email : '',
        phone: typeof p.phone === 'string' ? p.phone : '',
        city: typeof p.city === 'string' ? p.city : '',
        address: typeof p.address === 'string' ? p.address : '',
        notes: typeof p.notes === 'string' ? p.notes : '',
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    enabled: true,
    fullName: '',
    email: '',
    phone: '',
    city: '',
    address: '',
    notes: '',
  };
}

function saveCustomerAutofill(data: CustomerAutofillProfile) {
  try {
    window.localStorage.setItem(CUSTOMER_AUTOFILL_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

function loadSavedCustomerEntries(): SavedCustomerQuickEntry[] {
  try {
    const raw = window.localStorage.getItem(SAVED_CUSTOMERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedCustomerQuickEntry =>
        Boolean(item) && typeof item.email === 'string' && item.email.trim().length > 0
    );
  } catch {
    return [];
  }
}

function upsertSavedCustomerEntry(entry: SavedCustomerQuickEntry): SavedCustomerQuickEntry[] {
  const emailLower = entry.email.trim().toLowerCase();
  if (!emailLower) return loadSavedCustomerEntries();
  const prev = loadSavedCustomerEntries();
  const existing = prev.find((item) => item.email.toLowerCase() === emailLower);
  const merged: SavedCustomerQuickEntry = {
    fullName: entry.fullName.trim() || existing?.fullName || emailLower,
    email: entry.email.trim(),
    phone: entry.phone.trim() || existing?.phone || '',
    city: entry.city.trim() || existing?.city || '',
    address: entry.address.trim() || existing?.address || '',
  };
  const next = [merged, ...prev.filter((item) => item.email.toLowerCase() !== emailLower)].slice(0, 5);
  try {
    window.localStorage.setItem(SAVED_CUSTOMERS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function getThemeTokens(darkTheme: boolean): ThemeTokens {
  return darkTheme
    ? {
        bg: 'bg-[#07111E]',
        surface: 'bg-[#0D1B2E]',
        surfaceVar: 'bg-[#152842]',
        border: 'border-[#1E3A5F]',
        text: 'text-[#F5F8FC]',
        textSec: 'text-[#9CB3D1]',
        primary: 'text-[#FFDB00]',
        primaryBg: 'bg-[#0058A3]',
        primaryContainer: 'bg-[#003E75]',
        onPrimaryContainer: 'text-[#FFDB00]',
        inputBg: 'bg-[#091526]',
      }
    : {
        bg: 'bg-[#F5F7FA]',
        surface: 'bg-[#FFFFFF]',
        surfaceVar: 'bg-[#EBF2FA]',
        border: 'border-[#CFDCEB]',
        text: 'text-[#111827]',
        textSec: 'text-[#4B5E78]',
        primary: 'text-[#0058A3]',
        primaryBg: 'bg-[#0058A3]',
        primaryContainer: 'bg-[#E5F0FA]',
        onPrimaryContainer: 'text-[#003B73]',
        inputBg: 'bg-white',
      };
}

export default function MagnumAppShell({
  darkTheme,
  isWideLayout,
  role,
  inCrmArea,
  storeRoute,
  portalRoute,
  crmMode,
  loginPreset,
  onAuthUserChange,
  onChangeRole,
  onChangeInCrmArea,
  onChangeStoreRoute,
  onChangePortalRoute,
  onChangeCrmMode,
}: MagnumAppShellProps) {
  const t = useMemo(() => getThemeTokens(darkTheme), [darkTheme]);

  const [db, setDb] = useState<IkeaCrmDatabase>(() => INITIAL_DB);
  const [cart, setCart] = useState<{ productId: number; qty: number }[]>(() => loadCart());
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Authenticated session state (token lives strictly in JS memory)
  const [authUser, setAuthUser] = useState<AuthSessionUser | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthBootstrapStatus | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [staffDbHydrated, setStaffDbHydrated] = useState(false);
  const skipNextStaffSyncRef = React.useRef(false);
  const [showAnonymousFeedbackModal, setShowAnonymousFeedbackModal] = useState(false);

  const effectiveRole: UserRole =
    authUser && getMemoryAuthToken() && role === authUser.role ? authUser.role : 'guest';

  useEffect(() => {
    saveCart(cart);
  }, [cart]);

  // Storefront view state
  const [selectedProductId, setSelectedProductId] = useState<number>(1);
  const [detailQty, setDetailQty] = useState<number>(1);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'popular' | 'low' | 'high'>('popular');
  const [activeOrderNumber, setActiveOrderNumber] = useState<string>('ORD-2026-1001');
  const [trackingSearch, setTrackingSearch] = useState<string>('ORD-2026-1001');
  const [serverTrackedOrder, setServerTrackedOrder] = useState<Partial<StoreOrder> | null>(null);

  // Customer Auto-Fill (non-secret customer identity & shipping fields)
  const initialAutofill = useMemo(() => loadCustomerAutofill(), []);
  const [autofillEnabled, setAutofillEnabled] = useState<boolean>(initialAutofill.enabled);
  const [savedCustomers, setSavedCustomers] = useState<SavedCustomerQuickEntry[]>(() =>
    loadSavedCustomerEntries()
  );

  // Checkout state (auto-filled when customer has previously filled data)
  const [checkoutName, setCheckoutName] = useState(
    initialAutofill.enabled ? initialAutofill.fullName : ''
  );
  const [checkoutEmail, setCheckoutEmail] = useState(
    initialAutofill.enabled ? initialAutofill.email : ''
  );
  const [checkoutPhone, setCheckoutPhone] = useState(
    initialAutofill.enabled ? initialAutofill.phone : ''
  );
  const [checkoutCity, setCheckoutCity] = useState(
    initialAutofill.enabled ? initialAutofill.city : ''
  );
  const [checkoutAddress, setCheckoutAddress] = useState(
    initialAutofill.enabled ? initialAutofill.address : ''
  );
  const [checkoutNotes, setCheckoutNotes] = useState(
    initialAutofill.enabled ? initialAutofill.notes : ''
  );
  const [paymentMethod, setPaymentMethod] = useState('QRIS Instant');

  // Auth state
  const [authSub, setAuthSub] = useState<AuthSubScreen>('login');
  const [loggedCustomerEmail, setLoggedCustomerEmail] = useState(
    initialAutofill.email || 'pelanggan@gmail.com'
  );
  const [loginId, setLoginId] = useState(
    initialAutofill.enabled && initialAutofill.email ? initialAutofill.email : 'pelanggan@gmail.com'
  );
  const [loginPass, setLoginPass] = useState(() =>
    getPresetPasswordForIdentifier(
      initialAutofill.enabled && initialAutofill.email ? initialAutofill.email : 'pelanggan@gmail.com'
    )
  );
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [setupAdminPass, setSetupAdminPass] = useState('');
  const [setupEmpPass, setSetupEmpPass] = useState('');
  const [claimPass, setClaimPass] = useState('');

  // Customer exclusive profile editor state
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileCity, setProfileCity] = useState('');
  const [profileAddress, setProfileAddress] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);

  // Register state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPass, setRegPass] = useState('');

  // Forgot password state
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetSentToken, setResetSentToken] = useState<string | null>(null);

  const persistCustomerAutofill = useCallback(
    (partial: Partial<CustomerAutofillProfile>, forceEnable?: boolean) => {
      const current = loadCustomerAutofill();
      const nextEnabled = forceEnable !== undefined ? forceEnable : current.enabled;
      const merged: CustomerAutofillProfile = {
        enabled: nextEnabled,
        fullName: partial.fullName ?? current.fullName,
        email: partial.email ?? current.email,
        phone: partial.phone ?? current.phone,
        city: partial.city ?? current.city,
        address: partial.address ?? current.address,
        notes: partial.notes ?? current.notes,
      };
      saveCustomerAutofill(merged);
      setAutofillEnabled(nextEnabled);
      if (merged.email.trim()) {
        const list = upsertSavedCustomerEntry({
          fullName: merged.fullName,
          email: merged.email,
          phone: merged.phone,
          city: merged.city,
          address: merged.address,
        });
        setSavedCustomers(list);
      }
      if (nextEnabled) {
        if (merged.fullName) setCheckoutName(merged.fullName);
        if (merged.email) setCheckoutEmail(merged.email);
        if (merged.phone) setCheckoutPhone(merged.phone);
        if (merged.city) setCheckoutCity(merged.city);
        if (merged.address) setCheckoutAddress(merged.address);
        if (merged.notes) setCheckoutNotes(merged.notes);
      }
    },
    []
  );

  // Staff CRM tabs (Admin uses dedicated 4-function AdminDashboard)
  const [b2bTab, setB2bTab] = useState<
    'dashboard' | 'analytics' | 'prospects' | 'customers' | 'followups'
  >('dashboard');
  const [b2cTab, setB2cTab] = useState<
    'dashboard' | 'analytics' | 'orders' | 'tickets' | 'catalog' | 'settings'
  >('dashboard');

  const currentStaffId =
    authUser && (authUser.role === 'staff' || authUser.role === 'admin')
      ? authUser.identifier
      : 'A';
  const isStaff = effectiveRole === 'staff';
  const isAdmin = effectiveRole === 'admin';
  const isStaffOrAdmin = isStaff || isAdmin;
  const crmIconVariant: 'staff' | 'admin' = isAdmin ? 'admin' : 'staff';
  const crmTopbarRef = useLiquidRefractRef<HTMLDivElement>({ bezel: 16, strength: 34 });
  const portalTopbarRef = useLiquidRefractRef<HTMLDivElement>({ bezel: 16, strength: 34 });
  const storeTopbarRef = useLiquidRefractRef<HTMLDivElement>({ bezel: 16, strength: 34 });
  const glassPopoverRef = useLiquidRefractRef<HTMLDivElement>({ bezel: 18, strength: 36 });

  useEffect(() => {
    if (loginPreset?.identifier) {
      setLoginId(loginPreset.identifier);
      setLoginPass(getPresetPasswordForIdentifier(loginPreset.identifier));
      setLoginError(null);
      setAuthSub('login');
    }
  }, [loginPreset]);

  // Restore active HttpOnly cookie session across page refreshes
  useEffect(() => {
    let active = true;
    apiClient
      .getMe()
      .then((res) => {
        if (!active || !res?.user || !res?.token) return;
        setMemoryAuthToken(res.token);
        setAuthUser(res.user);
        onAuthUserChange?.(res.user);
        onChangeRole(res.user.role);
        if (res.user.role === 'customer') {
          setLoggedCustomerEmail(res.user.email);
        } else if (res.user.role === 'staff' || res.user.role === 'admin') {
          onChangeInCrmArea(true);
        }
      })
      .catch(() => {
        // not signed in yet — keep guest state
      });
    return () => {
      active = false;
    };
  }, [onAuthUserChange, onChangeInCrmArea, onChangeRole]);

  // Clear local auth state only when parent explicitly switched to guest & cleared token
  useEffect(() => {
    if (role === 'guest' && authUser && !getMemoryAuthToken()) {
      setAuthUser(null);
      setStaffDbHydrated(false);
      onAuthUserChange?.(null);
    }
  }, [role, authUser, onAuthUserChange]);

  const refreshAuthStatus = useCallback(async () => {
    try {
      const st = await apiClient.getAuthStatus();
      setAuthStatus(st);
    } catch {
      // ignore transient errors
    }
  }, []);

  useEffect(() => {
    void refreshAuthStatus();
  }, [refreshAuthStatus]);

  useEffect(() => {
    if (inCrmArea && !authUser) {
      void refreshAuthStatus();
    }
  }, [inCrmArea, authUser, refreshAuthStatus]);

  // Hydrate Storefront catalog & settings from server
  useEffect(() => {
    if (effectiveRole !== 'guest') return;
    let active = true;
    apiClient
      .getStoreBootstrap()
      .then((res) => {
        if (!active) return;
        setDb((prev) => ({
          ...prev,
          products: res.products,
          settings: res.settings,
        }));
      })
      .catch(() => {
        // fallback cleanly to initial catalog
      });
    return () => {
      active = false;
    };
  }, [effectiveRole, inCrmArea]);

  // Hydrate Customer Portal from scoped server endpoint
  useEffect(() => {
    if (effectiveRole !== 'customer') return;
    let active = true;
    apiClient
      .getCustomerPortal()
      .then((res) => {
        if (!active) return;
        if (res.customer) {
          setLoggedCustomerEmail(res.customer.email);
          setProfileName(res.customer.fullName || '');
          setProfilePhone(res.customer.phone || '');
          setProfileCity(res.customer.city || '');
          setProfileAddress(res.customer.address || '');
          persistCustomerAutofill({
            fullName: res.customer.fullName,
            email: res.customer.email,
            phone: res.customer.phone,
            city: res.customer.city,
            address: res.customer.address,
          });
        }
        setDb((prev) => ({
          ...prev,
          products: res.products,
          settings: res.settings,
          orders: res.orders,
          complaints: res.complaints,
          complaintCategories: res.complaintCategories,
          complaintNotifications: res.notifications,
          b2cCustomers: res.customer ? [res.customer] : prev.b2cCustomers,
        }));
      })
      .catch(() => {
        // ignore transient error
      });
    return () => {
      active = false;
    };
  }, [effectiveRole, portalRoute, persistCustomerAutofill]);

  // Hydrate Staff CRM from protected server endpoint
  useEffect(() => {
    if (effectiveRole !== 'staff') {
      setStaffDbHydrated(false);
      return;
    }
    let active = true;
    apiClient
      .getInternalCrmDb()
      .then((res) => {
        if (!active) return;
        skipNextStaffSyncRef.current = true;
        setDb(res.db);
        setStaffDbHydrated(true);
      })
      .catch((err) => {
        if (!active) return;
        setToastMsg(err instanceof Error ? err.message : 'Gagal memuat data CRM tim internal.');
      });
    return () => {
      active = false;
    };
  }, [effectiveRole]);

  // Debounced persist Staff operational mutations back to server
  useEffect(() => {
    if (effectiveRole !== 'staff' || !staffDbHydrated) return;
    if (skipNextStaffSyncRef.current) {
      skipNextStaffSyncRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      apiClient.syncInternalCrmDb(db).catch(() => {
        // ignore background sync error until next mutation
      });
    }, 300);
    return () => {
      window.clearTimeout(timer);
    };
  }, [db, effectiveRole, staffDbHydrated]);

  const [isScrolled, setIsScrolled] = useState(false);
  const [showGlassPanel, setShowGlassPanel] = useState(false);
  const [swapIconsMode, setSwapIconsMode] = useState(false);
  const { config: glassFx, updateConfig: updateGlassFx, resetConfig: resetGlassFx } =
    useLiquidGlassConfig();

  type TabOrdersState = {
    store: ('home' | 'products' | 'orders' | 'contact')[];
    portal: PortalRoute[];
    b2b: ('dashboard' | 'analytics' | 'prospects' | 'customers' | 'followups')[];
    b2c: ('dashboard' | 'analytics' | 'orders' | 'tickets' | 'catalog' | 'settings')[];
  };

  const DEFAULT_TAB_ORDERS: TabOrdersState = {
    store: ['home', 'products', 'orders', 'contact'],
    portal: ['portal_home', 'portal_profile', 'portal_transactions', 'portal_help'],
    b2b: ['dashboard', 'analytics', 'prospects', 'customers', 'followups'],
    b2c: ['dashboard', 'analytics', 'orders', 'tickets', 'catalog', 'settings'],
  };

  const mergeTabOrder = <T extends string>(saved: unknown, defaults: readonly T[]): T[] => {
    if (!Array.isArray(saved)) return [...defaults];
    const valid = saved.filter(
      (item, idx): item is T =>
        typeof item === 'string' &&
        (defaults as readonly string[]).includes(item) &&
        saved.indexOf(item) === idx
    );
    const merged = [...valid];
    defaults.forEach((defKey, defIdx) => {
      if (!merged.includes(defKey)) {
        const insertAt = Math.min(defIdx, merged.length);
        merged.splice(insertAt, 0, defKey);
      }
    });
    return merged.length === defaults.length ? merged : [...defaults];
  };

  const [tabOrders, setTabOrders] = useState<TabOrdersState>(() => {
    try {
      const raw = window.localStorage.getItem('ikea_tab_orders_v1');
      if (!raw) return DEFAULT_TAB_ORDERS;
      const parsed = JSON.parse(raw) as Partial<TabOrdersState>;
      return {
        store: mergeTabOrder(parsed.store, DEFAULT_TAB_ORDERS.store),
        portal: mergeTabOrder(parsed.portal, DEFAULT_TAB_ORDERS.portal),
        b2b: mergeTabOrder(parsed.b2b, DEFAULT_TAB_ORDERS.b2b),
        b2c: mergeTabOrder(parsed.b2c, DEFAULT_TAB_ORDERS.b2c),
      };
    } catch {
      return DEFAULT_TAB_ORDERS;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem('ikea_tab_orders_v1', JSON.stringify(tabOrders));
    } catch {
      // ignore storage errors
    }
  }, [tabOrders]);

  useEffect(() => {
    setIsScrolled(false);
    setShowGlassPanel(false);
  }, [role, inCrmArea, crmMode]);

  const swapTabOrder = <K extends keyof TabOrdersState>(
    group: K,
    index: number,
    delta: -1 | 1
  ) => {
    setTabOrders((prev) => {
      const arr = [...prev[group]] as TabOrdersState[K];
      const targetIdx = index + delta;
      if (targetIdx < 0 || targetIdx >= arr.length) return prev;
      const temp = arr[index];
      arr[index] = arr[targetIdx];
      arr[targetIdx] = temp;
      return { ...prev, [group]: arr };
    });
  };

  const swapTabIndices = <K extends keyof TabOrdersState>(
    group: K,
    fromIndex: number,
    toIndex: number
  ) => {
    if (fromIndex === toIndex) return;
    setTabOrders((prev) => {
      const arr = [...prev[group]] as TabOrdersState[K];
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= arr.length ||
        toIndex >= arr.length
      ) {
        return prev;
      }
      const temp = arr[fromIndex];
      arr[fromIndex] = arr[toIndex];
      arr[toIndex] = temp;
      return { ...prev, [group]: arr };
    });
  };

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 2600);
  }, []);

  const handleContainerScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const next = e.currentTarget.scrollTop > 6;
    setIsScrolled((prev) => (prev === next ? prev : next));
  }, []);

  const storeSwipe = useHorizontalSwipeTabs(
    tabOrders.store,
    storeRoute === 'detail' ? 'products' : storeRoute,
    (next) => onChangeStoreRoute(next as StoreRoute)
  );
  const portalSwipe = useHorizontalSwipeTabs(
    tabOrders.portal,
    portalRoute,
    (next) => onChangePortalRoute(next as PortalRoute)
  );
  const b2bSwipe = useHorizontalSwipeTabs(
    tabOrders.b2b,
    b2bTab,
    (next) => setB2bTab(next as typeof b2bTab)
  );
  const b2cSwipe = useHorizontalSwipeTabs(
    tabOrders.b2c,
    b2cTab,
    (next) => setB2cTab(next as typeof b2cTab)
  );

  const activeOrderGroup: keyof TabOrdersState =
    role === 'staff' || role === 'admin'
      ? crmMode === 'B2B'
        ? 'b2b'
        : 'b2c'
      : inCrmArea
      ? 'portal'
      : 'store';

  const customerTabMetaMap: Record<
    string,
    { label: string; icon: React.ComponentType<{ className?: string }> }
  > = {
    home: { label: 'Beranda', icon: Home },
    products: { label: 'Produk', icon: Armchair },
    orders: { label: 'Pesanan', icon: Truck },
    contact: { label: 'Kontak', icon: Headphones },
    portal_home: { label: 'Beranda', icon: Home },
    portal_profile: { label: 'Profil', icon: User },
    portal_transactions: { label: 'Transaksi', icon: Receipt },
    portal_help: { label: 'Pengaduan', icon: Headphones },
  };

  const crmTabMetaMap: Record<
    string,
    { label: string; icon: React.ComponentType<InternalIconProps> }
  > = {
    dashboard: {
      label: crmMode === 'B2B' ? 'Dashboard' : 'B2C',
      icon: crmMode === 'B2B' ? CrmB2bIcon : CrmCustomersIcon,
    },
    analytics: { label: 'Analitik', icon: CrmAnalyticsIcon },
    prospects: { label: 'Prospek', icon: CrmCustomersIcon },
    customers: { label: 'Klien B2B', icon: CrmSalesIcon },
    followups: { label: 'Jadwal', icon: CrmScheduleIcon },
    orders: { label: 'Order', icon: CrmTransactionsIcon },
    tickets: { label: 'Aduan', icon: CrmComplaintsIcon },
    catalog: { label: 'Katalog', icon: CrmProductsIcon },
    settings: { label: 'Sistem', icon: CrmSettingsIcon },
  };

  const tabMetaMap = isStaffOrAdmin ? crmTabMetaMap : customerTabMetaMap;

  // Cart Calculations
  const cartDetailed = useMemo(() => {
    return cart
      .map((item) => {
        const product = db.products.find((p) => p.id === item.productId);
        return product ? { product, qty: item.qty } : null;
      })
      .filter((x): x is { product: StoreProduct; qty: number } => x !== null);
  }, [cart, db.products]);

  const cartQty = cartDetailed.reduce((sum, i) => sum + i.qty, 0);
  const cartSubtotal = cartDetailed.reduce(
    (sum, i) => sum + getEffectivePrice(i.product) * i.qty,
    0
  );
  const shippingCost = cartDetailed.length > 0 ? 15000 : 0;

  const productCategories = useMemo(
    () => Array.from(new Set(db.products.map((p) => p.category).filter(Boolean))),
    [db.products]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return db.products
      .filter((p) => {
        const matchCat = !selectedCategory || p.category === selectedCategory;
        const matchQ =
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.flavor.toLowerCase().includes(q) ||
          (p.modelName || '').toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q);
        return matchCat && matchQ;
      })
      .sort((a, b) => {
        if (sortBy === 'low') return getEffectivePrice(a) - getEffectivePrice(b);
        if (sortBy === 'high') return getEffectivePrice(b) - getEffectivePrice(a);
        return b.totalSold - a.totalSold;
      });
  }, [db.products, selectedCategory, searchQuery, sortBy]);

  const activeProduct =
    db.products.find((p) => p.id === selectedProductId) || db.products[0];
  const activeOrder =
    db.orders.find((o) => o.orderNumber === activeOrderNumber) || db.orders[0];
  const trackedOrder =
    db.orders.find(
      (o) => o.orderNumber.toLowerCase() === trackingSearch.trim().toLowerCase()
    ) ||
    (serverTrackedOrder &&
    serverTrackedOrder.orderNumber?.toLowerCase() === trackingSearch.trim().toLowerCase()
      ? (serverTrackedOrder as StoreOrder)
      : undefined) ||
    db.orders[0];

  useEffect(() => {
    if (storeRoute !== 'orders') return;
    const query = trackingSearch.trim();
    if (!query || query.length < 6) return;
    const timer = window.setTimeout(() => {
      apiClient
        .lookupStoreOrder(query)
        .then((res) => {
          if (res) setServerTrackedOrder(res);
        })
        .catch(() => {
          // keep local fallback silently if not found
        });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [storeRoute, trackingSearch]);

  // Logged-in customer record
  const currentCustomerProfile = useMemo(() => {
    const found =
      db.b2cCustomers.find(
        (c) => c.email.toLowerCase() === loggedCustomerEmail.toLowerCase()
      ) ||
      db.b2cCustomers[0] ||
      INITIAL_DB.b2cCustomers[0];
    return {
      customer: found,
      metrics: computeB2cMetricsForCustomer(found, db.orders),
    };
  }, [db.b2cCustomers, db.orders, loggedCustomerEmail]);

  const storefrontRecommendations = useMemo(
    () =>
      getRecommendedProductsForCustomer(
        effectiveRole === 'customer' ? currentCustomerProfile.customer : null,
        db.orders,
        db.products,
        4
      ),
    [effectiveRole, currentCustomerProfile.customer, db.orders, db.products]
  );

  const portalRecommendations = useMemo(
    () =>
      getRecommendedProductsForCustomer(
        currentCustomerProfile.customer,
        db.orders,
        db.products,
        3
      ),
    [currentCustomerProfile.customer, db.orders, db.products]
  );

  const complementaryRecommendations = useMemo(
    () =>
      activeProduct ? getComplementaryProducts(activeProduct, db.products, 3) : [],
    [activeProduct, db.products]
  );

  // Product Management state for CRM B2C Katalog tab
  const [catalogSearch, setCatalogSearch] = useState('');
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [prodName, setProdName] = useState('');
  const [prodModelName, setProdModelName] = useState('');
  const [prodCategory, setProdCategory] = useState('Ruang Tamu');
  const [prodFlavor, setProdFlavor] = useState('');
  const [prodSku, setProdSku] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodPromoDiscount, setProdPromoDiscount] = useState('0');
  const [prodPromoLabel, setProdPromoLabel] = useState('');
  const [prodStock, setProdStock] = useState(() => String(randomStock10To20()));
  const [prodIsFeatured, setProdIsFeatured] = useState(true);
  const [prodDescription, setProdDescription] = useState('');
  const [prodImage, setProdImage] = useState('/assets/ikea/lack.jpg');

  const openAddProductModal = () => {
    setEditingProductId(null);
    setProdName('');
    setProdModelName('');
    setProdCategory('Ruang Tamu');
    setProdFlavor('');
    setProdSku('');
    setProdPrice('');
    setProdPromoDiscount('0');
    setProdPromoLabel('');
    setProdStock(String(randomStock10To20()));
    setProdIsFeatured(true);
    setProdDescription('');
    setProdImage('/assets/ikea/lack.jpg');
    setShowProductForm(true);
  };

  const openEditProductModal = (product: StoreProduct) => {
    setEditingProductId(product.id);
    setProdName(product.name);
    setProdModelName(product.modelName || '');
    setProdCategory(product.category);
    setProdFlavor(product.flavor);
    setProdSku(product.sku);
    setProdPrice(String(product.price));
    setProdPromoDiscount(String(product.promoDiscount || 0));
    setProdPromoLabel(product.promoLabel || '');
    setProdStock(String(product.stock));
    setProdIsFeatured(product.isFeatured);
    setProdDescription(product.description);
    setProdImage(product.image);
    setShowProductForm(true);
  };

  const handleSaveProduct = () => {
    const cleanName = prodName.trim();
    const numericPrice = Math.max(0, Number(prodPrice) || 0);
    const numericStock = Math.max(0, Math.round(Number(prodStock) || 0));
    const numericPromo = Math.min(90, Math.max(0, Math.round(Number(prodPromoDiscount) || 0)));
    if (!cleanName || numericPrice <= 0) {
      showToast('Lengkapi nama produk & harga IKEA yang valid!');
      return;
    }

    if (editingProductId !== null) {
      setDb((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id === editingProductId
            ? {
                ...p,
                name: cleanName,
                modelName: prodModelName.trim() || undefined,
                category: prodCategory.trim() || 'Furnitur IKEA',
                flavor: prodFlavor.trim() || '-',
                sku: prodSku.trim() || p.sku,
                price: numericPrice,
                promoDiscount: numericPromo,
                promoLabel: prodPromoLabel.trim() || undefined,
                stock: numericStock,
                isFeatured: prodIsFeatured,
                description: prodDescription.trim() || p.description,
                image: prodImage.trim() || p.image,
              }
            : p
        ),
      }));
      showToast(`Produk "${cleanName}" berhasil diperbarui!`);
    } else {
      setDb((prev) => {
        const nextId = prev.products.reduce((m, p) => Math.max(m, p.id), 0) + 1;
        const created: StoreProduct = {
          id: nextId,
          sku: prodSku.trim() || `IKEA-${String(nextId).padStart(4, '0')}`,
          modelName: prodModelName.trim() || undefined,
          name: cleanName,
          category: prodCategory.trim() || 'Furnitur IKEA',
          flavor: prodFlavor.trim() || '-',
          description:
            prodDescription.trim() || `${cleanName} koleksi resmi IKEA Indonesia.`,
          price: numericPrice,
          stock: numericStock,
          isFeatured: prodIsFeatured,
          totalSold: 0,
          promoDiscount: numericPromo,
          promoLabel: prodPromoLabel.trim() || undefined,
          image: prodImage.trim() || '/assets/ikea/billy.jpg',
        };
        return {
          ...prev,
          products: [created, ...prev.products],
        };
      });
      showToast(`Produk baru "${cleanName}" ditambahkan ke katalog!`);
    }
    setShowProductForm(false);
  };

  const handleDeleteProduct = (productId: number, productName: string) => {
    if (db.products.length <= 1) {
      showToast('Minimal harus ada 1 produk aktif di katalog.');
      return;
    }
    setDb((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.id !== productId),
    }));
    showToast(`Produk "${productName}" dihapus dari katalog.`);
  };

  const addToCart = (product: StoreProduct, qty = 1) => {
    const existingQty = cart.find((c) => c.productId === product.id)?.qty || 0;
    if (product.stock < existingQty + qty) {
      showToast(`Stok produk tersisa ${product.stock} pcs!`);
      return;
    }
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.productId === product.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + qty };
        return next;
      }
      return [...prev, { productId: product.id, qty }];
    });
    showToast(`${qty}x ${product.name} ditambahkan ke keranjang`);
  };

  const updateCartQty = (productId: number, delta: number) => {
    const product = db.products.find((p) => p.id === productId);
    setCart((prev) =>
      prev
        .map((i) => {
          if (i.productId !== productId) return i;
          const nextQty = i.qty + delta;
          if (delta > 0 && product && nextQty > product.stock) {
            showToast(`Maksimal stok tersedia ${product.stock} pcs`);
            return i;
          }
          return { ...i, qty: nextQty };
        })
        .filter((i) => i.qty > 0)
    );
  };

  // Sync B2C customer & auto-upgrade Bronze / Silver / Gold badge when an order becomes Lunas
  const syncCustomerAndBadgeForOrder = (
    draftDb: IkeaCrmDatabase,
    order: StoreOrder,
    actor: string
  ): IkeaCrmDatabase => {
    const cleanDigits = (v: string | undefined) => (v || '').replace(/\D/g, '');
    const orderPhoneDigits = cleanDigits(order.customerPhone);
    let customers = [...draftDb.b2cCustomers];
    let existingIdx = customers.findIndex(
      (c) =>
        (order.customerId && c.id === order.customerId) ||
        (order.customerEmail &&
          c.email &&
          c.email.toLowerCase() === order.customerEmail.toLowerCase()) ||
        (orderPhoneDigits && cleanDigits(c.phone) === orderPhoneDigits)
    );

    if (existingIdx === -1) {
      const nextId = customers.reduce((m, c) => Math.max(m, c.id), 0) + 1;
      const newCustomer: B2cCustomer = {
        id: order.customerId || nextId,
        customerCode: `CUST-B2C-${String(order.customerId || nextId).padStart(4, '0')}`,
        fullName: order.customerName,
        email: order.customerEmail,
        phone: order.customerPhone,
        whatsapp: order.customerPhone,
        address: order.address,
        city: order.city,
        category: 'Retail',
        crmStatus: 'Active',
        manualLoyaltyTier: 'Member Baru',
        loyaltyHistory: [],
        internalNotes: `Terdaftar otomatis saat pembelian ${order.orderNumber}`,
        activities: [],
        createdAt: 'Hari ini',
        createdAtMs: Date.now(),
      };
      customers.push(newCustomer);
      existingIdx = customers.length - 1;
    } else {
      const curr = customers[existingIdx];
      customers[existingIdx] = {
        ...curr,
        email: curr.email && curr.email !== '-' ? curr.email : order.customerEmail || curr.email,
        phone: curr.phone && curr.phone !== '-' ? curr.phone : order.customerPhone || curr.phone,
        address:
          curr.address && curr.address !== '-' ? curr.address : order.address || curr.address,
        city: curr.city && curr.city !== '-' ? curr.city : order.city || curr.city,
      };
    }

    const cust = customers[existingIdx];
    const custPhoneDigits = cleanDigits(cust.phone);
    const paidCount = draftDb.orders.filter(
      (o) =>
        o.paymentStatus === 'Lunas' &&
        (o.customerId === cust.id ||
          (cust.email && o.customerEmail.toLowerCase() === cust.email.toLowerCase()) ||
          (custPhoneDigits && cleanDigits(o.customerPhone) === custPhoneDigits))
    ).length;

    const autoTier = computeAutoLoyaltyTier(paidCount);
    const tierOrder: Record<LoyaltyTier, number> = {
      'Member Baru': 0,
      Bronze: 1,
      Silver: 2,
      Gold: 3,
    };
    const currTier = cust.manualLoyaltyTier || 'Member Baru';
    if (tierOrder[autoTier] > tierOrder[currTier]) {
      customers[existingIdx] = {
        ...cust,
        manualLoyaltyTier: autoTier,
        loyaltyHistory: [
          {
            from: currTier,
            to: autoTier,
            reason: `Transaksi ${order.orderNumber} berstatus Lunas (${paidCount} trx)`,
            changedBy: actor,
            changedAt: 'Baru saja',
          },
          ...cust.loyaltyHistory,
        ],
      };
    }

    return { ...draftDb, b2cCustomers: customers };
  };

  const mergeServerCustomerIntoList = (
    list: B2cCustomer[],
    serverCust?: B2cCustomer | null
  ): B2cCustomer[] => {
    if (!serverCust) return list;
    const idx = list.findIndex((c) => c.id === serverCust.id);
    if (idx >= 0) {
      const next = [...list];
      next[idx] = serverCust;
      return next;
    }
    return [serverCust, ...list];
  };

  const handlePlaceOrder = async () => {
    if (cartDetailed.length === 0) return;
    if (!checkoutName.trim() || !checkoutPhone.trim() || !checkoutAddress.trim()) {
      showToast('Lengkapi nama, no. HP, dan alamat pengiriman!');
      return;
    }
    try {
      const payload = {
        customerName: checkoutName.trim(),
        customerEmail: checkoutEmail.trim(),
        customerPhone: checkoutPhone.trim(),
        address: checkoutAddress.trim(),
        city: checkoutCity.trim() || 'Jakarta',
        notes: checkoutNotes.trim(),
        paymentMethod,
        items: cartDetailed.map((c) => ({ productId: c.product.id, qty: c.qty })),
      };
      const res = await apiClient.placeStoreOrder(payload);
      if (autofillEnabled) {
        persistCustomerAutofill({
          fullName: payload.customerName,
          email: payload.customerEmail,
          phone: payload.customerPhone,
          city: payload.city,
          address: payload.address,
          notes: payload.notes,
        });
      }
      setDb((prev) => {
        const nextDb: IkeaCrmDatabase = {
          ...prev,
          products: res.products,
          orders: [res.order, ...prev.orders.filter((o) => o.orderNumber !== res.order.orderNumber)],
          b2cCustomers: mergeServerCustomerIntoList(prev.b2cCustomers, res.customer),
        };
        return syncCustomerAndBadgeForOrder(nextDb, res.order, 'Pembelian Langsung');
      });
      setCart([]);
      setActiveOrderNumber(res.order.orderNumber);
      setTrackingSearch(res.order.orderNumber);
      onChangeStoreRoute('payment');
      showToast(`Pesanan ${res.order.orderNumber} berhasil dibuat & masuk ke profil pembeli!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuat pesanan.');
    }
  };

  const handleVerifyPayment = async (orderNumber: string) => {
    try {
      const res = await apiClient.verifyStoreOrderPayment(orderNumber);
      setDb((prev) => {
        const hasOrder = prev.orders.some((o) => o.orderNumber === orderNumber);
        const updatedOrders = hasOrder
          ? prev.orders.map((o) => (o.orderNumber === orderNumber ? res.order : o))
          : [res.order, ...prev.orders];
        const nextDb: IkeaCrmDatabase = {
          ...prev,
          orders: updatedOrders,
          b2cCustomers: mergeServerCustomerIntoList(prev.b2cCustomers, res.customer),
        };
        return syncCustomerAndBadgeForOrder(nextDb, res.order, 'Verifikasi Pembayaran');
      });
      showToast(`Pembayaran ${orderNumber} Lunas & Loyalty Badge diperbarui!`);
      if (effectiveRole === 'guest' || effectiveRole === 'customer') {
        onChangeStoreRoute('orders');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memverifikasi pembayaran.');
    }
  };

  const completeAuthenticatedLogin = (token: string, user: AuthSessionUser) => {
    setMemoryAuthToken(token);
    setAuthUser(user);
    onAuthUserChange?.(user);
    setLoginError(null);
    setLoginPass('');
    setShowLoginPass(false);
    setSetupAdminPass('');
    setSetupEmpPass('');
    setClaimPass('');
    setStaffDbHydrated(false);
    if (user.role === 'admin') {
      onChangeRole('admin');
      onChangeInCrmArea(true);
      showToast(`Login berhasil sebagai Administrator (${user.identifier})`);
    } else if (user.role === 'staff') {
      onChangeRole('staff');
      onChangeInCrmArea(true);
      showToast(`Login berhasil sebagai Tim Internal (${user.identifier})`);
    } else {
      setLoggedCustomerEmail(user.email);
      persistCustomerAutofill({
        fullName: user.fullName,
        email: user.email,
      });
      onChangeRole('customer');
      onChangeInCrmArea(true);
      onChangePortalRoute('portal_home');
      showToast(`Selamat datang, ${user.fullName}!`);
    }
  };

  const handleSaveCustomerProfile = async () => {
    if (!profileName.trim() || !profilePhone.trim() || !profileAddress.trim()) {
      showToast('Lengkapi nama lengkap, no. WhatsApp, dan alamat default.');
      return;
    }
    setProfileSaving(true);
    try {
      const res = await apiClient.updateCustomerProfile({
        fullName: profileName.trim(),
        phone: profilePhone.trim(),
        city: profileCity.trim() || 'Jakarta',
        address: profileAddress.trim(),
      });
      setDb((prev) => ({
        ...prev,
        b2cCustomers: prev.b2cCustomers.map((c) =>
          c.id === res.customer.id || c.email.toLowerCase() === res.customer.email.toLowerCase()
            ? res.customer
            : c
        ),
      }));
      setAuthUser(res.user);
      onAuthUserChange?.(res.user);
      persistCustomerAutofill({
        fullName: res.customer.fullName,
        email: res.customer.email,
        phone: res.customer.phone,
        city: res.customer.city,
        address: res.customer.address,
      });
      showToast('Profil & auto-fill pelanggan berhasil disimpan!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan profil pelanggan.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleLogout = () => {
    void apiClient.logout().catch(() => {
      // ignore cookie clear failure
    });
    setMemoryAuthToken(null);
    setAuthUser(null);
    setStaffDbHydrated(false);
    setShowAnonymousFeedbackModal(false);
    onAuthUserChange?.(null);
    onChangeRole('guest');
    onChangeInCrmArea(false);
    onChangeStoreRoute('home');
    showToast('Anda telah keluar dari sesi.');
  };

  const handleLoginSubmit = async () => {
    if (!loginId.trim() || !loginPass) {
      setLoginError('Masukkan username/email dan kata sandi.');
      return;
    }
    setAuthLoading(true);
    setLoginError(null);
    try {
      const res = await apiClient.login({
        identifier: loginId.trim(),
        password: loginPass,
      });
      completeAuthenticatedLogin(res.token, res.user);
    } catch (err) {
      const apiErr = err as Error & { code?: string };
      if (apiErr.code === 'ADMIN_SETUP_REQUIRED') {
        setAuthSub('setup_admin');
        setLoginError(apiErr.message);
      } else if (apiErr.code === 'PASSWORD_SETUP_REQUIRED') {
        setAuthSub('claim');
        setLoginError(apiErr.message);
      } else {
        setLoginError(apiErr.message || 'Username / email atau kata sandi salah.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAdminSetupSubmit = async () => {
    if (setupAdminPass.trim().length < 6) {
      setLoginError('Kata sandi Admin minimal 6 karakter.');
      return;
    }
    if (setupEmpPass.trim() && setupEmpPass.trim().length < 6) {
      setLoginError('Kata sandi awal karyawan (jika diisi) minimal 6 karakter.');
      return;
    }
    setAuthLoading(true);
    setLoginError(null);
    try {
      const res = await apiClient.setupAdmin({
        adminPassword: setupAdminPass.trim(),
        initialEmployeePassword: setupEmpPass.trim() || undefined,
      });
      await refreshAuthStatus();
      completeAuthenticatedLogin(res.token, res.user);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Gagal menyelesaikan konfigurasi Admin.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleClaimAccountSubmit = async () => {
    if (!loginId.trim() || claimPass.trim().length < 6) {
      setLoginError('Masukkan username/email dan kata sandi baru minimal 6 karakter.');
      return;
    }
    setAuthLoading(true);
    setLoginError(null);
    try {
      const res = await apiClient.claimAccount({
        identifier: loginId.trim(),
        password: claimPass.trim(),
      });
      await refreshAuthStatus();
      completeAuthenticatedLogin(res.token, res.user);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Gagal mengaktifkan kata sandi akun.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRegisterSubmit = async () => {
    if (!regName.trim() || !regEmail.trim() || !regPhone.trim() || regPass.length < 6) {
      setLoginError('Lengkapi nama, email, no. HP, dan kata sandi min. 6 karakter.');
      return;
    }
    setAuthLoading(true);
    setLoginError(null);
    try {
      const cleanName = regName.trim();
      const cleanEmail = regEmail.trim().toLowerCase();
      const cleanPhone = regPhone.trim();
      const res = await apiClient.register({
        fullName: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        password: regPass,
      });
      persistCustomerAutofill({
        fullName: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
      });
      completeAuthenticatedLogin(res.token, res.user);
      setRegName('');
      setRegEmail('');
      setRegPhone('');
      setRegPass('');
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Registrasi gagal.');
    } finally {
      setAuthLoading(false);
    }
  };

  const formatNowLabel = () =>
    new Date().toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  const unreadInternalNotifs = useMemo(
    () =>
      db.complaintNotifications.filter(
        (n) => n.targetAudience === 'internal' && !n.isRead
      ).length,
    [db.complaintNotifications]
  );

  const unreadCustomerNotifs = useMemo(() => {
    const emailLower = currentCustomerProfile.customer.email.toLowerCase();
    return db.complaintNotifications.filter(
      (n) =>
        n.targetAudience === 'customer' &&
        !n.isRead &&
        (!n.targetCustomerEmail ||
          n.targetCustomerEmail.toLowerCase() === emailLower)
    ).length;
  }, [db.complaintNotifications, currentCustomerProfile.customer.email]);

  const staffUsers = useMemo(
    () => db.users.filter((u) => u.role === 'staff' || u.role === 'admin'),
    [db.users]
  );

  const activeInternalStaffUsers = useMemo(() => {
    const activeOnly = db.users.filter((u) => u.role === 'staff' && u.status === 'Active');
    const pool = activeOnly.length > 0 ? activeOnly : db.users.filter((u) => u.role === 'staff');
    return pool.map((u) => ({
      identifier: u.identifier,
      fullName: u.fullName,
      department: u.department,
    }));
  }, [db.users]);

  const overdueWorkScheduleCount = useMemo(() => {
    const now = Date.now();
    return (db.workSchedules || []).filter((w) => w.status !== 'Selesai' && now > w.deadlineMs).length;
  }, [db.workSchedules]);

  const openWorkScheduleCount = useMemo(
    () => (db.workSchedules || []).filter((w) => w.status !== 'Selesai').length,
    [db.workSchedules]
  );

  const handleCreateComplaint = async (payload: {
    category: string;
    title: string;
    description: string;
    orderNumber?: string;
    attachmentDataUrl?: string;
    attachmentName?: string;
  }) => {
    if (effectiveRole === 'customer') {
      try {
        const res = await apiClient.createCustomerComplaint(payload);
        setDb((prev) => ({
          ...prev,
          complaints: [res.complaint, ...prev.complaints],
        }));
        showToast('Pengaduan berhasil dikirim ke tim IKEA Care!');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gagal mengirim pengaduan.');
      }
      return;
    }

    const nowLabel = formatNowLabel();
    const nowMs = Date.now();
    const cust = currentCustomerProfile.customer;

    setDb((prev) => {
      const nextId = prev.complaints.reduce((m, c) => Math.max(m, c.id), 0) + 1;
      const complaintNumber = `PNG-2026-${String(nextId).padStart(4, '0')}`;
      const newComplaint: Complaint = {
        id: nextId,
        complaintNumber,
        customerId: cust.id,
        customerName: cust.fullName,
        customerEmail: cust.email,
        customerPhone: cust.phone,
        category: payload.category,
        title: payload.title,
        description: payload.description,
        orderNumber: payload.orderNumber,
        attachmentDataUrl: payload.attachmentDataUrl,
        attachmentName: payload.attachmentName,
        status: 'Baru',
        priority: 'Sedang',
        assignedTo: '',
        solution: '',
        messages: [],
        internalNotes: [],
        createdAt: nowLabel,
        createdAtMs: nowMs,
        updatedAtMs: nowMs,
        resolvedAtMs: null,
      };
      const nextNotifId =
        prev.complaintNotifications.reduce((m, n) => Math.max(m, n.id), 0) + 1;
      return {
        ...prev,
        complaints: [newComplaint, ...prev.complaints],
        complaintNotifications: [
          {
            id: nextNotifId,
            complaintId: nextId,
            complaintNumber,
            targetAudience: 'internal',
            title: 'Pengaduan Baru Masuk',
            message: `${cust.fullName} mengirim ${complaintNumber}: ${payload.title}`,
            isRead: false,
            createdAt: nowLabel,
          },
          ...prev.complaintNotifications,
        ],
      };
    });
    showToast('Pengaduan berhasil dikirim ke tim IKEA Care!');
  };

  const handleReplyComplaint = async (
    complaintId: number,
    message: string,
    attachmentDataUrl?: string
  ) => {
    if (effectiveRole === 'customer') {
      try {
        const res = await apiClient.replyCustomerComplaint(complaintId, {
          message,
          attachmentDataUrl,
        });
        setDb((prev) => ({
          ...prev,
          complaints: prev.complaints.map((c) => (c.id === complaintId ? res.complaint : c)),
        }));
        showToast('Balasan pesan pengaduan terkirim!');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gagal mengirim balasan.');
      }
      return;
    }

    const nowLabel = formatNowLabel();
    const nowMs = Date.now();
    const actorRole: 'customer' | 'staff' | 'admin' =
      effectiveRole === 'admin' ? 'admin' : effectiveRole === 'staff' ? 'staff' : 'customer';
    const actorName =
      actorRole === 'customer'
        ? currentCustomerProfile.customer.fullName
        : effectiveRole === 'admin'
        ? `Administrator IKEA (${currentStaffId})`
        : `${authUser?.fullName || 'Tim Staf Operasional'} (${currentStaffId})`;

    setDb((prev) => {
      const target = prev.complaints.find((c) => c.id === complaintId);
      if (!target) return prev;
      const nextMsgId = target.messages.reduce((m, msg) => Math.max(m, msg.id), 0) + 1;
      const nextNotifId =
        prev.complaintNotifications.reduce((m, n) => Math.max(m, n.id), 0) + 1;

      const updatedStatus: ComplaintStatus =
        actorRole === 'customer' && target.status === 'Menunggu Balasan Customer'
          ? 'Sedang Diproses'
          : target.status;

      return {
        ...prev,
        complaints: prev.complaints.map((c) =>
          c.id === complaintId
            ? {
                ...c,
                status: updatedStatus,
                updatedAtMs: nowMs,
                messages: [
                  ...c.messages,
                  {
                    id: nextMsgId,
                    senderRole: actorRole,
                    senderName: actorName,
                    message,
                    attachmentDataUrl,
                    createdAt: nowLabel,
                  },
                ],
              }
            : c
        ),
        complaintNotifications: [
          {
            id: nextNotifId,
            complaintId: target.id,
            complaintNumber: target.complaintNumber,
            targetAudience: actorRole === 'customer' ? 'internal' : 'customer',
            targetCustomerEmail:
              actorRole === 'customer' ? undefined : target.customerEmail,
            title:
              actorRole === 'customer'
                ? 'Balasan Pelanggan Baru'
                : 'Balasan Tim IKEA Care',
            message: `${actorName} membalas ${target.complaintNumber}: "${message.slice(0, 60)}"`,
            isRead: false,
            createdAt: nowLabel,
          },
          ...prev.complaintNotifications,
        ],
      };
    });
    showToast('Balasan pesan pengaduan terkirim!');
  };

  const handleUpdateComplaintStatus = (complaintId: number, status: ComplaintStatus) => {
    const nowLabel = formatNowLabel();
    const nowMs = Date.now();
    setDb((prev) => {
      const target = prev.complaints.find((c) => c.id === complaintId);
      if (!target) return prev;
      const nextNotifId =
        prev.complaintNotifications.reduce((m, n) => Math.max(m, n.id), 0) + 1;
      return {
        ...prev,
        complaints: prev.complaints.map((c) =>
          c.id === complaintId
            ? {
                ...c,
                status,
                updatedAtMs: nowMs,
                resolvedAtMs: status === 'Selesai' ? nowMs : c.resolvedAtMs,
              }
            : c
        ),
        complaintNotifications: [
          {
            id: nextNotifId,
            complaintId: target.id,
            complaintNumber: target.complaintNumber,
            targetAudience: 'customer',
            targetCustomerEmail: target.customerEmail,
            title: 'Perubahan Status Pengaduan',
            message: `Status ${target.complaintNumber} berubah menjadi "${status}".`,
            isRead: false,
            createdAt: nowLabel,
          },
          ...prev.complaintNotifications,
        ],
      };
    });
    showToast(`Status pengaduan diperbarui ke ${status}`);
  };

  const handleUpdateComplaintPriority = (
    complaintId: number,
    priority: ComplaintPriority
  ) => {
    setDb((prev) => ({
      ...prev,
      complaints: prev.complaints.map((c) =>
        c.id === complaintId ? { ...c, priority, updatedAtMs: Date.now() } : c
      ),
    }));
    showToast(`Prioritas pengaduan diubah ke ${priority}`);
  };

  const handleAssignComplaintStaff = (complaintId: number, staffIdentifier: string) => {
    const nowLabel = formatNowLabel();
    setDb((prev) => {
      const target = prev.complaints.find((c) => c.id === complaintId);
      if (!target) return prev;
      const nextNotifId =
        prev.complaintNotifications.reduce((m, n) => Math.max(m, n.id), 0) + 1;
      return {
        ...prev,
        complaints: prev.complaints.map((c) =>
          c.id === complaintId
            ? { ...c, assignedTo: staffIdentifier, updatedAtMs: Date.now() }
            : c
        ),
        complaintNotifications: staffIdentifier
          ? [
              {
                id: nextNotifId,
                complaintId: target.id,
                complaintNumber: target.complaintNumber,
                targetAudience: 'internal',
                title: 'Penugasan Pengaduan',
                message: `${target.complaintNumber} ditugaskan ke ${staffIdentifier}.`,
                isRead: false,
                createdAt: nowLabel,
              },
              ...prev.complaintNotifications,
            ]
          : prev.complaintNotifications,
      };
    });
    showToast(
      staffIdentifier
        ? `Pengaduan ditugaskan ke ${staffIdentifier}`
        : 'Penugasan karyawan dilepas'
    );
  };

  const handleSaveComplaintSolution = (complaintId: number, solution: string) => {
    setDb((prev) => ({
      ...prev,
      complaints: prev.complaints.map((c) =>
        c.id === complaintId
          ? { ...c, solution: solution.trim(), updatedAtMs: Date.now() }
          : c
      ),
    }));
    showToast('Solusi pengaduan berhasil disimpan!');
  };

  const handleAddComplaintInternalNote = (complaintId: number, note: string) => {
    const nowLabel = formatNowLabel();
    const authorName =
      effectiveRole === 'admin'
        ? `Administrator IKEA (${currentStaffId})`
        : `${authUser?.fullName || 'Tim Staf Operasional'} (${currentStaffId})`;
    const authorRole: 'staff' | 'admin' = effectiveRole === 'admin' ? 'admin' : 'staff';

    setDb((prev) => ({
      ...prev,
      complaints: prev.complaints.map((c) => {
        if (c.id !== complaintId) return c;
        const nextNoteId = c.internalNotes.reduce((m, n) => Math.max(m, n.id), 0) + 1;
        return {
          ...c,
          updatedAtMs: Date.now(),
          internalNotes: [
            ...c.internalNotes,
            {
              id: nextNoteId,
              authorName,
              authorRole,
              note,
              createdAt: nowLabel,
            },
          ],
        };
      }),
    }));
    showToast('Catatan internal disimpan (hanya terlihat tim & admin)');
  };

  const handleAddComplaintCategory = (category: string) => {
    if (db.complaintCategories.some((c) => c.toLowerCase() === category.toLowerCase())) {
      showToast('Kategori tersebut sudah ada.');
      return;
    }
    setDb((prev) => ({
      ...prev,
      complaintCategories: [...prev.complaintCategories, category],
    }));
    showToast(`Kategori "${category}" ditambahkan`);
  };

  const handleDeleteComplaintCategory = (category: string) => {
    setDb((prev) => ({
      ...prev,
      complaintCategories: prev.complaintCategories.filter((c) => c !== category),
    }));
    showToast(`Kategori "${category}" dihapus`);
  };

  const handleMarkNotifRead = (notifId: number) => {
    setDb((prev) => ({
      ...prev,
      complaintNotifications: prev.complaintNotifications.map((n) =>
        n.id === notifId ? { ...n, isRead: true } : n
      ),
    }));
  };

  const handleMarkAllNotifsRead = (audience: 'internal' | 'customer') => {
    if (audience === 'customer' && effectiveRole === 'customer') {
      apiClient.markAllCustomerNotifsRead().catch(() => {});
    }
    const emailLower = currentCustomerProfile.customer.email.toLowerCase();
    setDb((prev) => ({
      ...prev,
      complaintNotifications: prev.complaintNotifications.map((n) => {
        if (n.targetAudience !== audience) return n;
        if (
          audience === 'customer' &&
          n.targetCustomerEmail &&
          n.targetCustomerEmail.toLowerCase() !== emailLower
        ) {
          return n;
        }
        return { ...n, isRead: true };
      }),
    }));
  };

  // B2B metrics for B2C admin summary
  const b2bActiveProspects = db.b2bCompanies.filter((c) => !c.isCustomer && !c.isArchived);
  const b2bActiveCustomers = db.b2bCompanies.filter((c) => c.isCustomer && !c.isArchived);
  const b2bPipelineIdr = b2bActiveProspects.reduce((s, c) => s + c.estimatedValueIdr, 0);
  const b2cPaidSalesIdr = db.orders
    .filter((o) => o.paymentStatus === 'Lunas')
    .reduce((s, o) => s + o.totalAmount, 0);

  return (
    <div
      data-glass-scheme={darkTheme ? 'dark' : 'light'}
      className={`flex-1 min-h-0 flex flex-col overflow-hidden relative ${t.bg} ${t.text}`}
    >
      {/* Theme-Matched Velvet/Champagne Backdrop + 24k Gold Flecks ("Bercak Emas") */}
      <GoldFleckBackdrop darkTheme={darkTheme} />

      {/* Toast / Snackbar */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="glass-toast glass-surface--clear absolute bottom-20 left-3 right-3 z-40 max-w-md mx-auto border border-[#0058A3]/55 px-3.5 py-2.5 text-xs font-medium flex items-center justify-between"
        >
          <span className="truncate">{toastMsg}</span>
          <CheckCircle2 className="w-4 h-4 text-[#FFDB00] shrink-0 ml-2" />
        </div>
      )}

      {/* Floating Liquid Glass FX & Icon Swap Popover */}
      {showGlassPanel && (
        <div
          ref={glassPopoverRef}
          className="glass-popover absolute top-16 right-3 z-30 w-72 max-w-[calc(100%-24px)] p-3.5 space-y-3 border border-[#0058A3]/45 shadow-2xl"
        >
          <div className="flex items-center justify-between">
            <span className={`text-xs font-extrabold ${t.primary} flex items-center gap-1.5`}>
              <Sparkles className="w-3.5 h-3.5" />
              Liquid Glass & Swap Ikon
            </span>
            <button
              onClick={() => setShowGlassPanel(false)}
              className="p-1 rounded-full hover:bg-white/10"
              title="Kembali / Tutup"
              aria-label="Kembali / Tutup Panel Glass"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider opacity-75 flex items-center gap-1">
                <ArrowLeftRight className={`w-3 h-3 ${t.primary}`} />
                Tukar Posisi Ikon Tab
              </span>
              <button
                onClick={() =>
                  setTabOrders((prev) => ({
                    ...prev,
                    [activeOrderGroup]: DEFAULT_TAB_ORDERS[activeOrderGroup],
                  }))
                }
                className={`text-[10px] ${t.primary} hover:underline flex items-center gap-0.5`}
              >
                <RotateCcw className="w-2.5 h-2.5" />
                Reset
              </button>
            </div>
            <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-[#0058A3]/15 border border-[#0058A3]/35 text-[11px]">
              <span className="font-semibold">Swipe Langsung di Tab Bar</span>
              <GlassToggle
                checked={swapIconsMode}
                onChange={(next) => {
                  setSwapIconsMode(next);
                  showToast(
                    next
                      ? 'Mode Swipe Swap aktif: geser ikon langsung di bar bawah!'
                      : 'Mode Swipe Navigasi aktif: geser antar ikon untuk pindah menu.'
                  );
                }}
                label="Aktifkan Mode Swipe Tukar Ikon"
              />
            </div>
            <div className="space-y-1 max-h-40 overflow-y-auto pr-0.5">
              {tabOrders[activeOrderGroup].map((key, idx, arr) => {
                const meta = tabMetaMap[key];
                const Icon = meta?.icon || Home;
                return (
                  <div
                    key={key}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10 text-[11px]"
                  >
                    <span className="flex items-center gap-2 font-semibold truncate">
                      <Icon className={`w-3.5 h-3.5 ${t.primary} shrink-0`} />
                      {meta?.label || key}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        disabled={idx === 0}
                        onClick={() => swapTabOrder(activeOrderGroup, idx, -1)}
                        className="p-1 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-25"
                        title="Geser ke kiri"
                      >
                        <ArrowLeft className="w-3 h-3" />
                      </button>
                      <button
                        disabled={idx === arr.length - 1}
                        onClick={() => swapTabOrder(activeOrderGroup, idx, 1)}
                        className="p-1 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-25"
                        title="Geser ke kanan"
                      >
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-white/10">
            <div className="flex items-center justify-between text-[11px] font-semibold">
              <span>Lensa Refraksi SVG</span>
              <GlassToggle
                checked={glassFx.refractionEnabled}
                onChange={(next) => updateGlassFx({ refractionEnabled: next })}
                label="Aktifkan Lensa Refraksi"
              />
            </div>
            <GlassSlider
              id="shell-glass-blur"
              label="Blur Kaca"
              value={glassFx.blurPx}
              min={4}
              max={26}
              suffix="px"
              onChange={(blurPx) => updateGlassFx({ blurPx })}
            />
            <GlassSlider
              id="shell-glass-refract"
              label="Refraksi Tepi"
              value={glassFx.refractionStrength}
              min={0}
              max={72}
              onChange={(refractionStrength) => updateGlassFx({ refractionStrength })}
            />
            <div className="flex items-center justify-between pt-1">
              <span className="text-[10px] opacity-70">
                Tip: geser di tab bar bawah untuk swipe gelembung kaca
              </span>
              <button
                onClick={resetGlassFx}
                className={`text-[10px] font-semibold ${t.primary} shrink-0 ml-2`}
              >
                Default
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 1A. ADMIN DASHBOARD (REBUILT EXCLUSIVE 4-FUNCTION WORKSPACE)         */}
      {/* ==================================================================== */}
      {isAdmin && (
        <>
          <div
            ref={crmTopbarRef}
            className={`glass-nav-bar ${
              isScrolled ? 'is-scrolled' : ''
            } glass-surface glass-surface--clear glass-sheen text-white absolute top-2 left-2.5 right-2.5 z-20 rounded-2xl px-3.5 py-2 flex items-center justify-between border border-[#FFDB00]/45`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/assets/ikea/ikea_logo.svg"
                alt="IKEA Indonesia"
                className="h-7 w-auto object-contain rounded shrink-0"
              />
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold text-[#FFDB00] truncate">
                  ADMIN DASHBOARD • IKEA INDONESIA
                </p>
                <p className="text-[10px] text-white/75 truncate">
                  {currentStaffId} • {db.settings.companyName}
                </p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="glass-nav-bar__btn px-2.5 text-[10px] font-bold text-red-300 flex items-center gap-1 shrink-0"
              title="Keluar dari Admin Dashboard"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>

          <div
            onScroll={handleContainerScroll}
            className="relative flex-1 min-h-0 overflow-y-auto overscroll-contain pt-16 pb-10 px-3.5"
          >
            <div className="max-w-5xl mx-auto">
              <AdminDashboard
                t={t}
                adminIdentifier={currentStaffId}
                onShowToast={showToast}
              />
            </div>
          </div>
        </>
      )}

      {/* ==================================================================== */}
      {/* 1B. INTERNAL TEAM CRM WORKSPACE (B2B & B2C)                          */}
      {/* ==================================================================== */}
      {isStaff && (
        <>
          <AnonymousFeedbackModal
            t={t}
            isOpen={showAnonymousFeedbackModal}
            onClose={() => setShowAnonymousFeedbackModal(false)}
            onSubmitted={(receiptId) =>
              showToast(`Masukan untuk Perusahaan terkirim anonim (${receiptId})`)
            }
          />

          <div
            ref={crmTopbarRef}
            className={`glass-nav-bar ${
              isScrolled ? 'is-scrolled' : ''
            } glass-surface glass-surface--clear glass-sheen text-white absolute top-2 left-2.5 right-2.5 z-20 rounded-2xl px-3 py-2 flex items-center justify-between border border-sky-400/40`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <img
                src="/assets/ikea/ikea_logo.svg"
                alt="IKEA Indonesia"
                className="h-7 w-auto object-contain rounded shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-[11px] font-extrabold truncate text-sky-300">
                    TIM INTERNAL CRM • {crmMode}
                  </p>
                  <span className="hidden sm:inline-block px-1.5 py-0.2 rounded text-[8.5px] font-bold uppercase tracking-wider border bg-sky-500/20 text-sky-200 border-sky-400/35">
                    Operasional
                  </span>
                </div>
                <p className="text-[10px] text-white/75 truncate">
                  {authUser?.fullName} ({currentStaffId}) • {db.settings.companyName}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => setShowAnonymousFeedbackModal(true)}
                title="Masukan untuk Perusahaan (Anonim)"
                className="glass-btn px-2 py-1 rounded-full text-[10px] flex items-center gap-1 whitespace-nowrap"
              >
                <MessageSquarePlus className="w-3.5 h-3.5 text-[#FFDB00]" />
                <span className="hidden md:inline">Masukan untuk Perusahaan</span>
                <span className="sm:hidden md:hidden">Masukan</span>
              </button>
              <button
                onClick={() => {
                  onChangeCrmMode('B2B');
                  setB2bTab('followups');
                }}
                title="Buka Jadwal Tim PIC & Ambil Data"
                className={`glass-btn relative px-2 py-1 rounded-full text-[10px] flex items-center gap-1 ${
                  crmMode === 'B2B' && b2bTab === 'followups' ? 'glass-btn--prominent' : ''
                }`}
              >
                <CrmScheduleIcon
                  className="w-3.5 h-3.5"
                  variant={crmIconVariant}
                  active={crmMode === 'B2B' && b2bTab === 'followups'}
                />
                <span className="hidden sm:inline">Jadwal</span>
                {overdueWorkScheduleCount > 0 && (
                  <span className="min-w-[14px] h-3.5 px-1 rounded-full bg-red-500 text-white text-[8px] font-extrabold flex items-center justify-center">
                    {overdueWorkScheduleCount}
                  </span>
                )}
              </button>
              <button
                onClick={() =>
                  crmMode === 'B2B' ? setB2bTab('analytics') : setB2cTab('analytics')
                }
                title="Buka Internal Analytics Dashboard"
                className={`glass-btn px-2 py-1 rounded-full text-[10px] flex items-center gap-1 ${
                  (crmMode === 'B2B' && b2bTab === 'analytics') ||
                  (crmMode === 'B2C' && b2cTab === 'analytics')
                    ? 'glass-btn--prominent'
                    : ''
                }`}
              >
                <CrmAnalyticsIcon
                  className="w-3.5 h-3.5"
                  variant={crmIconVariant}
                  active={
                    (crmMode === 'B2B' && b2bTab === 'analytics') ||
                    (crmMode === 'B2C' && b2cTab === 'analytics')
                  }
                />
                <span className="hidden sm:inline">Analitik</span>
              </button>
              <button
                onClick={() => onChangeCrmMode(crmMode === 'B2B' ? 'B2C' : 'B2B')}
                className="glass-btn glass-btn--prominent px-2.5 py-1 rounded-full text-[10px] whitespace-nowrap"
              >
                Switch: {crmMode === 'B2B' ? 'Ke B2C' : 'Ke B2B'}
              </button>
              <button
                onClick={() => setShowGlassPanel((v) => !v)}
                className="glass-nav-bar__btn"
                title="Swap Ikon & Glass FX"
                aria-label="Swap Ikon & Glass FX"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#FFDB00]" />
              </button>
              <button
                onClick={handleLogout}
                className="glass-nav-bar__btn text-neutral-300"
                title="Logout ke Store"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            onScroll={handleContainerScroll}
            onTouchStart={crmMode === 'B2B' ? b2bSwipe.onTouchStart : b2cSwipe.onTouchStart}
            onTouchEnd={crmMode === 'B2B' ? b2bSwipe.onTouchEnd : b2cSwipe.onTouchEnd}
            className="relative flex-1 min-h-0 overflow-y-auto overscroll-contain pt-16 pb-28 px-3.5"
          >
            <div className="max-w-4xl mx-auto">
              {crmMode === 'B2B' ? (
                b2bTab === 'analytics' ? (
                  <InternalAnalyticsDashboard
                    t={t}
                    userRole={crmIconVariant}
                    currentStaffId={currentStaffId}
                    db={db}
                    onShowToast={showToast}
                  />
                ) : (
                <CrmB2bModule
                  t={t}
                  isAdmin={false}
                  currentStaffId={currentStaffId}
                  internalStaffUsers={activeInternalStaffUsers}
                  companies={db.b2bCompanies}
                  workSchedules={db.workSchedules || []}
                  products={db.products}
                  b2bDraft={db.b2bDraft}
                  b2cCustomersCount={db.b2cCustomers.length}
                  b2cPaidSalesIdr={b2cPaidSalesIdr}
                  activeSubTab={b2bTab}
                  onSaveDraft={(draft) => setDb((prev) => ({ ...prev, b2bDraft: draft }))}
                  onAddCompany={(newComp, initialSchedule) => {
                    setDb((prev) => {
                      const nowMs = Date.now();
                      const nowLabel = formatNowLabel();
                      const nextId =
                        prev.b2bCompanies.reduce((m, c) => Math.max(m, c.id), 0) + 1;
                      const created: B2bCompany = {
                        ...newComp,
                        id: nextId,
                        createdAt: 'Baru saja',
                        createdAtMs: nowMs,
                        activities: newComp.initialCommunicationNote
                          ? [
                              {
                                id: 1,
                                activityType: 'Note',
                                channel: 'Catatan Internal',
                                summary: newComp.initialCommunicationNote,
                                detail: '',
                                isFollowUpDone: false,
                                createdBy: currentStaffId,
                                createdAt: 'Baru saja',
                              },
                            ]
                          : [],
                      };

                      let nextSchedules = prev.workSchedules || [];
                      if (initialSchedule) {
                        const picUser = prev.users.find(
                          (u) =>
                            u.role === 'staff' &&
                            u.identifier.toUpperCase() ===
                              initialSchedule.picUsername.toUpperCase()
                        );
                        const nextSchedId =
                          nextSchedules.reduce((m, w) => Math.max(m, w.id), 0) + 1;
                        const newSched: WorkScheduleItem = {
                          id: nextSchedId,
                          scheduleCode: `JDW-2026-${String(nextSchedId).padStart(4, '0')}`,
                          companyId: nextId,
                          ptName: created.ptName,
                          industry: created.industry,
                          city: created.city,
                          picUsername: picUser?.identifier || created.assignedStaff,
                          picFullName:
                            picUser?.fullName || `Tim ${picUser?.identifier || created.assignedStaff}`,
                          activityTitle: initialSchedule.activityTitle,
                          notes: initialSchedule.notes,
                          scheduledDate: initialSchedule.scheduledDate,
                          dueDate: initialSchedule.dueDate,
                          dueTime: initialSchedule.dueTime || '17:00',
                          deadlineMs: computeDeadlineMsFromIso(
                            initialSchedule.dueDate,
                            initialSchedule.dueTime || '17:00'
                          ),
                          status: 'Terjadwal',
                          completedAtMs: null,
                          createdBy: currentStaffId,
                          createdAt: nowLabel,
                          createdAtMs: nowMs,
                        };
                        nextSchedules = [newSched, ...nextSchedules];
                      }

                      return {
                        ...prev,
                        b2bCompanies: [created, ...prev.b2bCompanies],
                        workSchedules: nextSchedules,
                        workNotifications: syncClientWorkNotifications(
                          nextSchedules,
                          prev.workNotifications || [],
                          nowMs
                        ),
                      };
                    });
                  }}
                  onAddWorkSchedule={(payload) => {
                    setDb((prev) => {
                      const nowMs = Date.now();
                      const nowLabel = formatNowLabel();
                      const comp = prev.b2bCompanies.find((c) => c.id === payload.companyId);
                      const picUser = prev.users.find(
                        (u) =>
                          u.role === 'staff' &&
                          u.identifier.toUpperCase() === payload.picUsername.toUpperCase()
                      );
                      const existingSchedules = prev.workSchedules || [];
                      const nextSchedId =
                        existingSchedules.reduce((m, w) => Math.max(m, w.id), 0) + 1;
                      const createdSched: WorkScheduleItem = {
                        id: nextSchedId,
                        scheduleCode: `JDW-2026-${String(nextSchedId).padStart(4, '0')}`,
                        companyId: payload.companyId,
                        ptName: comp?.ptName || `Perusahaan #${payload.companyId}`,
                        industry: comp?.industry || 'B2B Korporasi',
                        city: comp?.city || 'Indonesia',
                        picUsername: picUser?.identifier || payload.picUsername,
                        picFullName:
                          picUser?.fullName || `Tim ${picUser?.identifier || payload.picUsername}`,
                        activityTitle: payload.activityTitle,
                        notes: payload.notes,
                        scheduledDate: payload.scheduledDate,
                        dueDate: payload.dueDate,
                        dueTime: payload.dueTime || '17:00',
                        deadlineMs: computeDeadlineMsFromIso(
                          payload.dueDate,
                          payload.dueTime || '17:00'
                        ),
                        status: 'Terjadwal',
                        completedAtMs: null,
                        createdBy: currentStaffId,
                        createdAt: nowLabel,
                        createdAtMs: nowMs,
                      };
                      const nextSchedules = [createdSched, ...existingSchedules];
                      return {
                        ...prev,
                        workSchedules: nextSchedules,
                        workNotifications: syncClientWorkNotifications(
                          nextSchedules,
                          prev.workNotifications || [],
                          nowMs
                        ),
                      };
                    });
                  }}
                  onToggleWorkSchedule={(scheduleId, done) => {
                    setDb((prev) => {
                      const nowMs = Date.now();
                      const nowLabel = formatNowLabel();
                      const nextSchedules: WorkScheduleItem[] = (prev.workSchedules || []).map(
                        (w) =>
                          w.id === scheduleId
                            ? {
                                ...w,
                                status: done ? 'Selesai' : 'Terjadwal',
                                completedAt: done ? nowLabel : undefined,
                                completedAtMs: done ? nowMs : null,
                              }
                            : w
                      );
                      return {
                        ...prev,
                        workSchedules: nextSchedules,
                        workNotifications: syncClientWorkNotifications(
                          nextSchedules,
                          prev.workNotifications || [],
                          nowMs
                        ),
                      };
                    });
                  }}
                  onUpdateCompany={(id, patch) => {
                    setDb((prev) => ({
                      ...prev,
                      b2bCompanies: prev.b2bCompanies.map((c) =>
                        c.id === id ? { ...c, ...patch } : c
                      ),
                    }));
                  }}
                  onConvertToCustomer={(id, approvedAtIso) => {
                    const isoClean =
                      approvedAtIso && /^\d{4}-\d{2}-\d{2}$/.test(approvedAtIso.trim())
                        ? approvedAtIso.trim()
                        : new Date().toISOString().slice(0, 10);
                    const [yy, mm, dd] = isoClean.split('-').map(Number);
                    const ts = Date.parse(`${isoClean}T10:00:00+07:00`);
                    const formattedDate = new Date(yy, (mm || 1) - 1, dd || 1).toLocaleDateString(
                      'id-ID',
                      {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      }
                    );
                    setDb((prev) => ({
                      ...prev,
                      b2bCompanies: prev.b2bCompanies.map((c) => {
                        if (c.id !== id) return c;
                        const nextActId =
                          c.activities.reduce((m, a) => Math.max(m, a.id), 0) + 1;
                        return {
                          ...c,
                          isCustomer: true,
                          prospectStatus: 'Approved',
                          approvedAt: formattedDate,
                          approvedAtMs: Number.isFinite(ts) ? ts : Date.now(),
                          convertedAt: formattedDate,
                          convertedBy: currentStaffId,
                          activities: [
                            {
                              id: nextActId,
                              activityType: 'Audit',
                              channel: 'Persetujuan Klien B2B',
                              summary: `Disetujui menjadi Customer B2B Resmi (Tgl Persetujuan: ${formattedDate})`,
                              detail: `Dikonversi oleh ${currentStaffId}`,
                              isFollowUpDone: true,
                              createdBy: currentStaffId,
                              createdAt: 'Baru saja',
                            },
                            ...c.activities,
                          ],
                        };
                      }),
                    }));
                  }}
                  onAddB2bOrder={(companyId, orderPayload) => {
                    setDb((prev) => ({
                      ...prev,
                      b2bCompanies: prev.b2bCompanies.map((c) => {
                        if (c.id !== companyId || !c.isCustomer) return c;
                        const existingOrders = c.orders || [];
                        const totalExistingAcrossB2b = prev.b2bCompanies.reduce(
                          (sum, comp) => sum + (comp.orders?.length || 0),
                          0
                        );
                        const nextOrderId =
                          existingOrders.reduce((m, o) => Math.max(m, o.id), 0) + 1;
                        const orderNumber = `B2B-2026-${String(
                          totalExistingAcrossB2b + 1
                        ).padStart(4, '0')}`;
                        const nextActId =
                          c.activities.reduce((m, a) => Math.max(m, a.id), 0) + 1;
                        return {
                          ...c,
                          orders: [
                            {
                              ...orderPayload,
                              id: nextOrderId,
                              orderNumber,
                              orderDateMs:
                                Date.parse(`${orderPayload.orderDate}T10:00:00+07:00`) ||
                                Date.now(),
                              createdAt: 'Baru saja',
                            },
                            ...existingOrders,
                          ],
                          activities: [
                            {
                              id: nextActId,
                              activityType: 'Audit',
                              channel: 'Pembelian B2B',
                              summary: `Pembelian ${orderNumber}: ${orderPayload.qty}x ${orderPayload.productName}`,
                              detail: `Dicatat oleh ${orderPayload.createdBy} (${orderPayload.paymentStatus})`,
                              isFollowUpDone: true,
                              createdBy: currentStaffId,
                              createdAt: 'Baru saja',
                            },
                            ...c.activities,
                          ],
                        };
                      }),
                    }));
                  }}
                  onAddActivity={(companyId, act) => {
                    setDb((prev) => ({
                      ...prev,
                      b2bCompanies: prev.b2bCompanies.map((c) => {
                        if (c.id !== companyId) return c;
                        const nextActId =
                          c.activities.reduce((m, a) => Math.max(m, a.id), 0) + 1;
                        return {
                          ...c,
                          activities: [
                            { ...act, id: nextActId, createdAt: 'Baru saja' },
                            ...c.activities,
                          ],
                        };
                      }),
                    }));
                  }}
                  onToggleFollowUp={(companyId, actId, done) => {
                    setDb((prev) => ({
                      ...prev,
                      b2bCompanies: prev.b2bCompanies.map((c) =>
                        c.id === companyId
                          ? {
                              ...c,
                              activities: c.activities.map((a) =>
                                a.id === actId ? { ...a, isFollowUpDone: done } : a
                              ),
                            }
                          : c
                      ),
                    }));
                  }}
                  onApplyCompanyDiscount={(companyId, payload) => {
                    setDb((prev) => ({
                      ...prev,
                      b2bCompanies: prev.b2bCompanies.map((c) => {
                        if (c.id !== companyId) return c;
                        const nextActId =
                          c.activities.reduce((m, a) => Math.max(m, a.id), 0) + 1;
                        return {
                          ...c,
                          discountPercent: payload.discountPercent,
                          discountFixedIdr: payload.discountFixedIdr,
                          discountCode: payload.discountCode,
                          discountNote: payload.discountNote,
                          discountedValueIdr: payload.discountedValueIdr,
                          activities: [
                            {
                              id: nextActId,
                              activityType: 'Audit',
                              channel: 'Diskon B2B',
                              summary: `Diskon ${payload.discountCode} (${
                                payload.discountPercent ? `${payload.discountPercent}%` : ''
                              }${
                                payload.discountFixedIdr
                                  ? ` + ${formatIdr(payload.discountFixedIdr)}`
                                  : ''
                              }) diterapkan`,
                              detail: `Nilai Net penawaran menjadi ${formatIdr(
                                payload.discountedValueIdr
                              )}. ${payload.discountNote}`,
                              isFollowUpDone: true,
                              createdBy: currentStaffId,
                              createdAt: 'Baru saja',
                            },
                            ...c.activities,
                          ],
                        };
                      }),
                    }));
                  }}
                  onClearCompanyDiscount={(companyId) => {
                    setDb((prev) => ({
                      ...prev,
                      b2bCompanies: prev.b2bCompanies.map((c) =>
                        c.id === companyId
                          ? {
                              ...c,
                              discountPercent: 0,
                              discountFixedIdr: 0,
                              discountCode: undefined,
                              discountNote: undefined,
                              discountedValueIdr: undefined,
                            }
                          : c
                      ),
                    }));
                  }}
                  onShowToast={showToast}
                />
                )
              ) : (
                <>
                  {b2cTab === 'analytics' && (
                    <InternalAnalyticsDashboard
                      t={t}
                      userRole={crmIconVariant}
                      currentStaffId={currentStaffId}
                      db={db}
                      onShowToast={showToast}
                    />
                  )}

                  {b2cTab === 'dashboard' && (
                    <CrmB2cModule
                      t={t}
                      isAdmin={false}
                      currentStaffId={currentStaffId}
                      customers={db.b2cCustomers}
                      orders={db.orders}
                      products={db.products}
                      b2bProspectsCount={b2bActiveProspects.length}
                      b2bCustomersCount={b2bActiveCustomers.length}
                      b2bPipelineIdr={b2bPipelineIdr}
                      onAddCustomer={(data) => {
                        setDb((prev) => {
                          const nextId =
                            prev.b2cCustomers.reduce((m, c) => Math.max(m, c.id), 0) + 1;
                          const badge = data.initialBadge || 'Member Baru';
                          const newCust: B2cCustomer = {
                            id: nextId,
                            customerCode: `CUST-B2C-${String(nextId).padStart(4, '0')}`,
                            fullName: data.fullName,
                            email: data.email,
                            phone: data.phone,
                            whatsapp: data.whatsapp,
                            address: data.address,
                            city: data.city,
                            category: data.category,
                            crmStatus: data.crmStatus,
                            manualLoyaltyTier: badge,
                            loyaltyHistory: [
                              {
                                from: 'Baru',
                                to: badge,
                                reason: `Badge awal ditetapkan oleh ${currentStaffId}`,
                                changedBy: currentStaffId,
                                changedAt: 'Baru saja',
                              },
                            ],
                            internalNotes: data.internalNotes,
                            activities: [],
                            createdAt: 'Baru saja',
                            createdAtMs: Date.now(),
                          };
                          return {
                            ...prev,
                            b2cCustomers: [newCust, ...prev.b2cCustomers],
                          };
                        });
                      }}
                      onUpdateCustomer={(id, patch) => {
                        setDb((prev) => ({
                          ...prev,
                          b2cCustomers: prev.b2cCustomers.map((c) =>
                            c.id === id ? { ...c, ...patch } : c
                          ),
                        }));
                      }}
                      onAssignLoyaltyBadge={(id, badge, reason) => {
                        setDb((prev) => ({
                          ...prev,
                          b2cCustomers: prev.b2cCustomers.map((c) => {
                            if (c.id !== id) return c;
                            const metrics = computeB2cMetricsForCustomer(c, prev.orders);
                            return {
                              ...c,
                              manualLoyaltyTier: badge,
                              loyaltyHistory: [
                                {
                                  from: metrics.loyaltyTier,
                                  to: badge,
                                  reason: reason.trim() || `Diberikan oleh ${currentStaffId}`,
                                  changedBy: currentStaffId,
                                  changedAt: 'Baru saja',
                                },
                                ...c.loyaltyHistory,
                              ],
                            };
                          }),
                        }));
                      }}
                      onAddActivity={(custId, act) => {
                        setDb((prev) => ({
                          ...prev,
                          b2cCustomers: prev.b2cCustomers.map((c) => {
                            if (c.id !== custId) return c;
                            const nextId =
                              c.activities.reduce((m, a) => Math.max(m, a.id), 0) + 1;
                            return {
                              ...c,
                              activities: [
                                { ...act, id: nextId, createdAt: 'Baru saja' },
                                ...c.activities,
                              ],
                            };
                          }),
                        }));
                      }}
                      onToggleFollowUp={(custId, actId, done) => {
                        setDb((prev) => ({
                          ...prev,
                          b2cCustomers: prev.b2cCustomers.map((c) =>
                            c.id === custId
                              ? {
                                  ...c,
                                  activities: c.activities.map((a) =>
                                    a.id === actId ? { ...a, isFollowUpDone: done } : a
                                  ),
                                }
                              : c
                          ),
                        }));
                      }}
                      onShowToast={showToast}
                    />
                  )}

                  {b2cTab === 'orders' && (
                    <div className="space-y-2.5">
                      <h3 className="text-sm font-bold">
                        Manajemen Pesanan B2C ({db.orders.length})
                      </h3>
                      {db.orders.map((ord) => (
                        <div
                          key={ord.orderNumber}
                          className={`p-3 rounded-2xl border ${t.border} ${t.surface} space-y-2`}
                        >
                          <div className="flex items-center justify-between">
                            <span className={`text-xs font-mono font-bold ${t.primary}`}>
                              {ord.orderNumber}
                            </span>
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                ord.paymentStatus === 'Lunas'
                                  ? 'bg-emerald-500/20 text-emerald-400'
                                  : 'bg-amber-500/20 text-amber-400'
                              }`}
                            >
                              {ord.paymentStatus}
                            </span>
                          </div>
                          <p className="text-xs font-bold">{ord.customerName}</p>
                          <p className={`text-[11px] ${t.textSec}`}>
                            {ord.items.map((i) => `${i.qty}x ${i.name}`).join(', ')} •{' '}
                            <strong className="font-mono">{formatIdr(ord.totalAmount)}</strong>
                          </p>
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {ord.paymentStatus === 'Menunggu Pembayaran' && (
                              <button
                                onClick={() => handleVerifyPayment(ord.orderNumber)}
                                className="px-3 py-1 rounded-lg bg-[#FFDB00] text-[#111111] text-[10px] font-extrabold"
                              >
                                Konfirmasi Lunas (+Badge)
                              </button>
                            )}
                            {(['Diproses', 'Dikemas Gudang IKEA', 'Dalam Pengiriman', 'Terkirim'] as const).map(
                              (st) => (
                                <button
                                  key={st}
                                  onClick={() => {
                                    setDb((prev) => ({
                                      ...prev,
                                      orders: prev.orders.map((o) =>
                                        o.orderNumber === ord.orderNumber
                                          ? { ...o, orderStatus: st }
                                          : o
                                      ),
                                    }));
                                    showToast(`Order ${ord.orderNumber} -> ${st}`);
                                  }}
                                  className={`px-2 py-0.5 rounded-full text-[9px] font-semibold border ${
                                    ord.orderStatus === st
                                      ? 'bg-[#0058A3] text-white border-[#0058A3]'
                                      : `${t.border} ${t.surfaceVar}`
                                  }`}
                                >
                                  {st}
                                </button>
                              )
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {b2cTab === 'tickets' && (
                    <B2cComplaintModule
                      t={t}
                      userRole="staff"
                      currentActorName={authUser?.fullName || 'Tim Staf Operasional'}
                      currentActorIdentifier={currentStaffId}
                      complaints={db.complaints}
                      categories={db.complaintCategories}
                      notifications={db.complaintNotifications}
                      customerOrders={db.orders}
                      staffUsers={staffUsers}
                      onCreateComplaint={handleCreateComplaint}
                      onReplyComplaint={handleReplyComplaint}
                      onUpdateStatus={handleUpdateComplaintStatus}
                      onUpdatePriority={handleUpdateComplaintPriority}
                      onAssignStaff={handleAssignComplaintStaff}
                      onSaveSolution={handleSaveComplaintSolution}
                      onAddInternalNote={handleAddComplaintInternalNote}
                      onAddCategory={handleAddComplaintCategory}
                      onDeleteCategory={handleDeleteComplaintCategory}
                      onMarkNotificationRead={handleMarkNotifRead}
                      onMarkAllNotificationsRead={() => handleMarkAllNotifsRead('internal')}
                    />
                  )}

                  {b2cTab === 'catalog' && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold">
                            Manajemen Produk & Stok IKEA ({db.products.length})
                          </h3>
                          <p className={`text-[10px] ${t.textSec}`}>
                            Stok otomatis acak 10–20 pcs • Terhubung real-time dengan Storefront &amp; CRM
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setDb((prev) => ({
                                ...prev,
                                products: prev.products.map((item) => ({
                                  ...item,
                                  stock: randomStock10To20(),
                                })),
                              }));
                              showToast('Stok semua produk IKEA diacak ulang (10–20 pcs)!');
                            }}
                            className={`px-2.5 py-1.5 rounded-xl border border-[#0058A3]/55 ${t.surface} ${t.primary} text-[11px] font-bold flex items-center gap-1`}
                          >
                            <Shuffle className="w-3.5 h-3.5" />
                            Acak Stok Semua (10–20)
                          </button>
                          <button
                            onClick={openAddProductModal}
                            className="px-3 py-1.5 rounded-xl bg-[#FFDB00] text-[#111111] text-[11px] font-extrabold flex items-center gap-1 shadow-sm"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Tambah Produk
                          </button>
                        </div>
                      </div>

                      <label className="glass-search">
                        <Search className="w-3.5 h-3.5 opacity-75 shrink-0" />
                        <input
                          value={catalogSearch}
                          onChange={(e) => setCatalogSearch(e.target.value)}
                          placeholder="Cari nama produk, seri (BILLY, LACK), kategori, atau SKU..."
                          className="glass-search__input"
                        />
                      </label>

                      {showProductForm && (
                        <div className={`p-3.5 rounded-2xl border ${t.border} ${t.surface} space-y-2.5 text-xs`}>
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setShowProductForm(false)}
                                className="p-1 rounded-lg hover:bg-white/10"
                                title="Kembali"
                                aria-label="Kembali"
                              >
                                <ArrowLeft className="w-4 h-4" />
                              </button>
                              <p className={`font-bold ${t.primary}`}>
                                {editingProductId !== null ? 'Edit Produk IKEA' : 'Tambah Produk Baru'}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setShowProductForm(false)}
                              className="p-1 rounded-lg hover:bg-white/10"
                              title="Kembali / Tutup"
                              aria-label="Kembali / Tutup"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              value={prodName}
                              onChange={(e) => setProdName(e.target.value)}
                              placeholder="Nama Produk (mis: Rak Buku (BILLY)) *"
                              className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                            />
                            <input
                              value={prodModelName}
                              onChange={(e) => setProdModelName(e.target.value)}
                              placeholder="Model Asli (mis: BILLY)"
                              className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                            />
                            <input
                              value={prodCategory}
                              onChange={(e) => setProdCategory(e.target.value)}
                              placeholder="Kategori (Penyimpanan, Ruang Tamu, ...)"
                              className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                            />
                            <input
                              value={prodSku}
                              onChange={(e) => setProdSku(e.target.value)}
                              placeholder="SKU / Nomor Artikel"
                              className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                            />
                            <input
                              value={prodFlavor}
                              onChange={(e) => setProdFlavor(e.target.value)}
                              placeholder="Warna / Ukuran (mis: Putih • 80x30x106 cm)"
                              className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                            />
                            <input
                              type="number"
                              value={prodPrice}
                              onChange={(e) => setProdPrice(e.target.value)}
                              placeholder="Harga (IDR) *"
                              className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                            />
                            <div className="flex gap-1.5">
                              <input
                                type="number"
                                value={prodStock}
                                onChange={(e) => setProdStock(e.target.value)}
                                placeholder="Stok (10-20)"
                                className={`flex-1 px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                              />
                              <button
                                type="button"
                                onClick={() => setProdStock(String(randomStock10To20()))}
                                className="px-2.5 py-2 rounded-xl border border-[#0058A3]/50 bg-[#0058A3]/15 text-[10px] font-bold flex items-center gap-1 shrink-0"
                                title="Acak Stok 10-20"
                              >
                                <Shuffle className="w-3 h-3" />
                                Acak 10-20
                              </button>
                            </div>
                              <div className="grid grid-cols-2 gap-1.5">
                              <input
                                type="number"
                                min={0}
                                max={90}
                                value={prodPromoDiscount}
                                onChange={(e) => setProdPromoDiscount(e.target.value)}
                                placeholder="Diskon %"
                                className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                              />
                              <input
                                value={prodPromoLabel}
                                onChange={(e) => setProdPromoLabel(e.target.value)}
                                placeholder="Label Promo"
                                className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                              />
                            </div>
                          </div>
                          {(() => {
                            const rawPrice = Math.max(0, Number(prodPrice) || 0);
                            const pct = Math.min(90, Math.max(0, Math.round(Number(prodPromoDiscount) || 0)));
                            const cutAmount = Math.round((rawPrice * pct) / 100);
                            const netPrice = Math.max(0, rawPrice - cutAmount);
                            return (
                              <div className={`p-3 rounded-xl border ${t.border} ${t.surfaceVar} space-y-1`}>
                                <div className="flex items-center justify-between text-[11px]">
                                  <span className={t.textSec}>Harga Normal Barang</span>
                                  <span className="font-mono">{formatIdr(rawPrice)}</span>
                                </div>
                                <div className="flex items-center justify-between text-[11px] text-amber-400">
                                  <span>Potongan Diskon ({pct}%)</span>
                                  <span className="font-mono">- {formatIdr(cutAmount)}</span>
                                </div>
                                <div className="flex items-center justify-between text-xs font-extrabold pt-1 border-t border-white/10">
                                  <span>Harga Jual Otomatis</span>
                                  <span className="font-mono text-emerald-400">
                                    {formatIdr(netPrice)}
                                  </span>
                                </div>
                              </div>
                            );
                          })()}
                          <input
                            value={prodImage}
                            onChange={(e) => setProdImage(e.target.value)}
                            placeholder="URL Foto Produk (/assets/ikea/...)"
                            className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                          />
                          <textarea
                            rows={2}
                            value={prodDescription}
                            onChange={(e) => setProdDescription(e.target.value)}
                            placeholder="Deskripsi singkat produk..."
                            className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                          />
                          <label className="flex items-center gap-2 text-[11px] font-semibold">
                            <input
                              type="checkbox"
                              checked={prodIsFeatured}
                              onChange={(e) => setProdIsFeatured(e.target.checked)}
                            />
                            Tampilkan di Produk Pilihan Storefront
                          </label>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setShowProductForm(false)}
                              className={`px-3 py-1.5 rounded-xl border ${t.border} text-xs flex items-center gap-1`}
                            >
                              <ArrowLeft className="w-3.5 h-3.5" />
                              Kembali
                            </button>
                            <button
                              type="button"
                              onClick={handleSaveProduct}
                              className="px-4 py-1.5 rounded-xl bg-[#0058A3] text-white text-xs font-bold"
                            >
                              Simpan Produk
                            </button>
                          </div>
                        </div>
                      )}

                      {db.products
                        .filter((p) => {
                          const q = catalogSearch.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            p.name.toLowerCase().includes(q) ||
                            (p.modelName || '').toLowerCase().includes(q) ||
                            p.category.toLowerCase().includes(q) ||
                            p.sku.toLowerCase().includes(q)
                          );
                        })
                        .map((p) => (
                          <div
                            key={p.id}
                            className={`p-3 rounded-2xl border ${t.border} ${t.surface} flex items-center gap-3`}
                          >
                            <img
                              src={p.image}
                              alt={p.name}
                              className="w-14 h-14 rounded-xl object-contain bg-white p-1 shrink-0 border border-black/10"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {p.modelName && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#0058A3] text-white text-[9px] font-extrabold">
                                    {p.modelName}
                                  </span>
                                )}
                                <p className="text-xs font-bold truncate">{p.name}</p>
                              </div>
                              <p className={`text-[10px] ${t.textSec} truncate`}>
                                {p.category} • {p.sku} •{' '}
                                {p.promoDiscount > 0 ? (
                                  <>
                                    <span className="line-through opacity-60 mr-1">
                                      {formatIdr(p.price)}
                                    </span>
                                    <span className="text-emerald-400 font-bold">
                                      {formatIdr(getEffectivePrice(p))} (-{p.promoDiscount}%)
                                    </span>
                                  </>
                                ) : (
                                  formatIdr(p.price)
                                )}{' '}
                                • Terjual {p.totalSold}
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                                <button
                                  onClick={() =>
                                    setDb((prev) => ({
                                      ...prev,
                                      products: prev.products.map((item) =>
                                        item.id === p.id
                                          ? { ...item, stock: Math.max(0, item.stock - 5) }
                                          : item
                                      ),
                                    }))
                                  }
                                  className={`px-2 py-0.5 rounded border ${t.border} text-[10px]`}
                                >
                                  -5 Stok
                                </button>
                                <span className="text-xs font-mono font-bold">
                                  Stok: {p.stock}
                                </span>
                                <button
                                  onClick={() =>
                                    setDb((prev) => ({
                                      ...prev,
                                      products: prev.products.map((item) =>
                                        item.id === p.id
                                          ? { ...item, stock: item.stock + 10 }
                                          : item
                                      ),
                                    }))
                                  }
                                  className={`px-2 py-0.5 rounded border ${t.border} text-[10px]`}
                                >
                                  +10 Stok
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextStock = randomStock10To20();
                                    setDb((prev) => ({
                                      ...prev,
                                      products: prev.products.map((item) =>
                                        item.id === p.id ? { ...item, stock: nextStock } : item
                                      ),
                                    }));
                                    showToast(`Stok ${p.name} diacak -> ${nextStock} pcs`);
                                  }}
                                  className={`px-2 py-0.5 rounded border border-[#0058A3]/45 text-[10px] font-semibold flex items-center gap-1 ${t.primary}`}
                                >
                                  <Shuffle className="w-2.5 h-2.5" />
                                  Acak 10-20
                                </button>
                                <button
                                  onClick={() => openEditProductModal(p)}
                                  className={`px-2 py-0.5 rounded border ${t.border} ${t.primary} text-[10px] font-semibold flex items-center gap-1`}
                                >
                                  <Edit3 className="w-2.5 h-2.5" />
                                  Edit
                                </button>
                                <button
                                  onClick={() => handleDeleteProduct(p.id, p.name)}
                                  className="px-2 py-0.5 rounded border border-red-500/30 text-red-400 text-[10px] font-semibold flex items-center gap-1"
                                >
                                  <Trash2 className="w-2.5 h-2.5" />
                                  Hapus
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                    </div>
                  )}

                  {b2cTab === 'settings' && (
                    <div className="space-y-3">
                      <div className={`p-4 rounded-2xl border border-emerald-500/35 ${t.surface} space-y-2.5`}>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-bold flex items-center gap-1.5">
                              <MessageSquarePlus className="w-4 h-4 text-[#FFDB00]" />
                              Masukan untuk Perusahaan
                            </h3>
                            <p className={`text-xs mt-0.5 ${t.textSec}`}>
                              Kirim kritik, saran, ide inovasi, atau evaluasi lingkungan kerja secara
                              100% anonim tanpa mencatat identitas Anda.
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => setShowAnonymousFeedbackModal(true)}
                          className="w-full py-2.5 rounded-xl bg-[#FFDB00] text-[#111111] text-xs font-extrabold flex items-center justify-center gap-1.5"
                        >
                          <MessageSquarePlus className="w-4 h-4" />
                          Buka Form Masukan untuk Perusahaan
                        </button>
                      </div>

                      <div className={`p-4 rounded-2xl border ${t.border} ${t.surface} space-y-3`}>
                        <h3 className="text-sm font-bold">Pengaturan Sistem & Data CRM</h3>
                        <p className={`text-xs ${t.textSec}`}>
                          Perusahaan: {db.settings.companyName} • {db.settings.email}
                        </p>
                        <button
                          onClick={async () => {
                            try {
                              const res = await apiClient.resetInternalCrmDb();
                              skipNextStaffSyncRef.current = true;
                              setDb(res.db);
                              showToast('Data operasional CRM di-reset ke kondisi awal!');
                            } catch (err) {
                              showToast(
                                err instanceof Error ? err.message : 'Gagal me-reset data CRM.'
                              );
                            }
                          }}
                          className={`w-full py-2 rounded-xl border border-[#0058A3]/50 ${t.primary} text-xs font-bold flex items-center justify-center gap-1.5`}
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Reset Data Operasional CRM (Server DB)
                        </button>
                        <button
                          onClick={handleLogout}
                          className="w-full py-2 rounded-xl bg-red-600/20 text-red-400 border border-red-500/30 text-xs font-bold"
                        >
                          Keluar ke Katalog IKEA Indonesia
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Floating CRM Bottom Navigation (swipeable & swappable custom Internal/Admin icons) */}
          <div className="pointer-events-none absolute bottom-2.5 left-2.5 right-2.5 z-20 flex items-center justify-center gap-1.5">
            {crmMode === 'B2B' ? (
              <GlassIndicatorContainer
                key="crm-b2b"
                activeKey={b2bTab}
                orderSignature={tabOrders.b2b.join(',')}
                swapMode={swapIconsMode}
                onSwapIndices={(from, to) => swapTabIndices('b2b', from, to)}
                onSelectKey={(k) => setB2bTab(k as typeof b2bTab)}
                role="tablist"
                ariaLabel="Navigasi CRM B2B"
                refract
                className="pointer-events-auto glass-tabs grid grid-cols-5 flex-1 max-w-xl p-1 rounded-full"
              >
                {tabOrders.b2b.map((navId) => {
                  const meta = crmTabMetaMap[navId];
                  const Icon = meta.icon;
                  const active = b2bTab === navId;
                  const activeTone =
                    role === 'admin' ? `font-bold ${t.primary}` : 'font-bold text-sky-400';
                  return (
                    <button
                      key={navId}
                      data-glass-key={navId}
                      role="tab"
                      aria-selected={active}
                      onClick={() => setB2bTab(navId)}
                      className={`glass-tabs__tab relative flex flex-col items-center py-1 px-0.5 rounded-full text-[9.5px] whitespace-nowrap ${
                        active ? activeTone : `font-medium ${t.textSec}`
                      }`}
                    >
                      <Icon className="w-4 h-4 mb-0.5" active={active} variant={crmIconVariant} />
                      {navId === 'followups' &&
                        (overdueWorkScheduleCount > 0 || openWorkScheduleCount > 0) && (
                          <span
                            className={`absolute top-0.5 right-1.5 min-w-[13px] h-3.5 px-1 rounded-full text-white text-[8px] font-extrabold flex items-center justify-center ${
                              overdueWorkScheduleCount > 0 ? 'bg-red-500' : 'bg-[#0058A3]'
                            }`}
                          >
                            {overdueWorkScheduleCount > 0
                              ? overdueWorkScheduleCount
                              : openWorkScheduleCount}
                          </span>
                        )}
                      {meta.label}
                    </button>
                  );
                })}
              </GlassIndicatorContainer>
            ) : (
              <GlassIndicatorContainer
                key="crm-b2c"
                activeKey={b2cTab}
                orderSignature={tabOrders.b2c.join(',')}
                swapMode={swapIconsMode}
                onSwapIndices={(from, to) => swapTabIndices('b2c', from, to)}
                onSelectKey={(k) => setB2cTab(k as typeof b2cTab)}
                role="tablist"
                ariaLabel="Navigasi CRM B2C"
                refract
                className="pointer-events-auto glass-tabs grid grid-cols-6 flex-1 max-w-xl p-1 rounded-full"
              >
                {tabOrders.b2c.map((navId) => {
                  const meta = crmTabMetaMap[navId];
                  const Icon = meta.icon;
                  const active = b2cTab === navId;
                  const activeTone =
                    role === 'admin' ? `font-bold ${t.primary}` : 'font-bold text-sky-400';
                  return (
                    <button
                      key={navId}
                      data-glass-key={navId}
                      role="tab"
                      aria-selected={active}
                      onClick={() => setB2cTab(navId)}
                      className={`glass-tabs__tab relative flex flex-col items-center py-1 px-0.5 rounded-full text-[9px] whitespace-nowrap ${
                        active ? activeTone : `font-medium ${t.textSec}`
                      }`}
                    >
                      <Icon className="w-4 h-4 mb-0.5" active={active} variant={crmIconVariant} />
                      {navId === 'tickets' && unreadInternalNotifs > 0 && (
                        <span className="absolute top-0.5 right-1.5 min-w-[13px] h-3.5 px-1 rounded-full bg-red-500 text-white text-[8px] font-extrabold flex items-center justify-center">
                          {unreadInternalNotifs}
                        </span>
                      )}
                      {meta.label}
                    </button>
                  );
                })}
              </GlassIndicatorContainer>
            )}
            <button
              type="button"
              onClick={() => {
                setSwapIconsMode((v) => {
                  const next = !v;
                  showToast(
                    next
                      ? 'Swipe Swap aktif: geser ikon kiri/kanan untuk tukar posisi!'
                      : 'Mode Swipe Navigasi aktif'
                  );
                  return next;
                });
              }}
              title={swapIconsMode ? 'Selesai Tukar Ikon' : 'Aktifkan Swipe Tukar Posisi Ikon'}
              aria-label="Mode Swipe Tukar Posisi Ikon"
              className={`pointer-events-auto glass-btn w-10 h-10 rounded-full shrink-0 ${
                swapIconsMode ? 'glass-btn--prominent' : ''
              }`}
            >
              <ArrowLeftRight className="w-4 h-4" />
            </button>
          </div>
        </>
      )}

      {/* ==================================================================== */}
      {/* 2. AUTH & CUSTOMER PORTAL                                            */}
      {/* ==================================================================== */}
      {inCrmArea && (effectiveRole === 'guest' || effectiveRole === 'customer') && (
        <>
          {effectiveRole === 'guest' ? (
            <div className="relative flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 pb-10">
              <div className="max-w-md mx-auto space-y-4">
                <button
                  onClick={() => onChangeInCrmArea(false)}
                  className={`flex items-center gap-1.5 text-xs font-semibold ${t.primary}`}
                >
                  <ArrowLeft className="w-4 h-4" />
                  Kembali ke Katalog IKEA
                </button>

                <div className="flex items-center gap-3">
                  <img
                    src="/assets/ikea/ikea_logo.svg"
                    alt="IKEA Indonesia"
                    className="h-9 w-auto object-contain rounded border border-[#0058A3]/40"
                  />
                  <div>
                    <p className="text-sm font-bold">{db.settings.companyName}</p>
                    <p className={`text-xs ${t.primary}`}>IKEA Indonesia • Portal Autentikasi</p>
                  </div>
                </div>

                {authStatus && !authStatus.adminConfigured && authSub !== 'setup_admin' && (
                  <div className="p-3 rounded-2xl border border-[#FFDB00]/45 bg-[#0058A3]/20 space-y-2 text-xs">
                    <div className="flex items-center gap-2 font-bold text-[#FFDB00]">
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      Konfigurasi Awal Diperlukan (@admin)
                    </div>
                    <p className={`text-[11px] ${t.textSec}`}>
                      Kata sandi Administrator belum diatur pada server. Siapkan kata sandi Admin
                      (dan sandi awal akun tim internal A, S, C, G, F) untuk pertama kali.
                    </p>
                    <button
                      onClick={() => {
                        setLoginError(null);
                        setAuthSub('setup_admin');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#FFDB00] text-[#111111] text-[11px] font-extrabold"
                    >
                      Atur Kata Sandi Awal Sekarang
                    </button>
                  </div>
                )}

                {authSub === 'login' && (
                  <div className={`glass-card glass-sheen p-4 rounded-2xl border ${t.border} space-y-3`}>
                    <div>
                      <h3 className="text-base font-bold">Masuk ke Portal</h3>
                      <p className={`text-xs ${t.textSec}`}>
                        Login Pelanggan, Tim Internal (A, S, C, G, F), atau Admin (@admin).
                      </p>
                    </div>

                    {loginError && (
                      <div className="p-2.5 rounded-xl bg-red-500/15 border border-red-500/30 text-red-400 text-[11px]">
                        {loginError}
                      </div>
                    )}

                    <div className="space-y-1">
                      <label className={`text-[11px] font-semibold ${t.textSec}`}>
                        Email atau Username Akun
                      </label>
                      <input
                        value={loginId}
                        onChange={(e) => setLoginId(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') void handleLoginSubmit();
                        }}
                        placeholder="pelanggan@gmail.com, A..F, atau @admin"
                        className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#0058A3]`}
                      />
                    </div>

                    <div className="space-y-1">
                      <label className={`text-[11px] font-semibold ${t.textSec}`}>
                        Kata Sandi
                      </label>
                      <div className="relative">
                        <input
                          type={showLoginPass ? 'text' : 'password'}
                          value={loginPass}
                          onChange={(e) => setLoginPass(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void handleLoginSubmit();
                          }}
                          placeholder="Masukkan kata sandi..."
                          className={`w-full pl-3 pr-9 py-2 rounded-xl border ${t.border} ${t.inputBg} text-xs focus:outline-none focus:border-[#0058A3]`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowLoginPass((v) => !v)}
                          aria-label={showLoginPass ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                          className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded ${t.textSec} hover:text-white`}
                        >
                          {showLoginPass ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    <button
                      onClick={() => void handleLoginSubmit()}
                      disabled={authLoading}
                      className="glass-btn glass-btn--prominent w-full py-2.5 rounded-xl text-xs disabled:opacity-50"
                    >
                      {authLoading ? 'Memverifikasi...' : 'Masuk Sekarang'}
                    </button>

                    <div className="flex flex-wrap justify-between gap-2 text-[11px]">
                      <button
                        onClick={() => {
                          setLoginError(null);
                          if (!regName && checkoutName) setRegName(checkoutName);
                          if (!regEmail && checkoutEmail) setRegEmail(checkoutEmail);
                          if (!regPhone && checkoutPhone) setRegPhone(checkoutPhone);
                          setAuthSub('register');
                        }}
                        className={`font-semibold ${t.primary}`}
                      >
                        Daftar Pelanggan Baru
                      </button>
                      {authStatus &&
                        (authStatus.employeesNeedPassword.length > 0 ||
                          authStatus.customerNeedsPassword) && (
                          <button
                            onClick={() => {
                              setLoginError(null);
                              setAuthSub('claim');
                            }}
                            className="font-semibold text-emerald-400"
                          >
                            Aktivasi Sandi Awal Akun
                          </button>
                        )}
                      <button
                        onClick={() => {
                          setLoginError(null);
                          setAuthSub('forgot');
                        }}
                        className={t.textSec}
                      >
                        Lupa Kata Sandi?
                      </button>
                    </div>

                    <div className="pt-2 border-t border-neutral-700/40 space-y-2">
                      <div>
                        <p className={`text-[10px] font-semibold mb-1.5 ${t.textSec}`}>
                          Pilih Cepat Akun (Username + Sandi Otomatis Terisi):
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setLoginId('pelanggan@gmail.com');
                              setLoginPass('pelanggan123');
                              setLoginError(null);
                            }}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold border transition-all ${
                              loginId.trim().toLowerCase() === 'pelanggan@gmail.com'
                                ? 'border-[#FFDB00] bg-[#0058A3] text-white'
                                : `${t.border} ${t.surfaceVar}`
                            }`}
                          >
                            Pelanggan
                          </button>
                          {(['A', 'S', 'C', 'G', 'F'] as const).map((empCode) => (
                            <button
                              key={empCode}
                              type="button"
                              onClick={() => {
                                setLoginId(empCode);
                                setLoginPass('internal');
                                setLoginError(null);
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold border transition-all ${
                                loginId.trim().toUpperCase() === empCode
                                  ? 'border-[#FFDB00] bg-[#0058A3] text-[#FFDB00]'
                                  : `${t.border} ${t.surfaceVar}`
                              }`}
                            >
                              Tim {empCode}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => {
                              setLoginId('@admin');
                              setLoginPass('@admin');
                              setLoginError(null);
                            }}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold border transition-all ${
                              loginId.trim().toLowerCase() === '@admin'
                                ? 'border-[#FFDB00] bg-[#FFDB00] text-[#111111]'
                                : `border-[#FFDB00]/40 ${t.surfaceVar} ${t.primary}`
                            }`}
                          >
                            @admin
                          </button>
                        </div>
                      </div>

                      {savedCustomers.length > 0 && (
                        <div>
                          <p className={`text-[10px] font-semibold mb-1 ${t.textSec}`}>
                            Pelanggan Pernah Mengisi (Auto-Fill):
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {savedCustomers.map((entry) => (
                              <button
                                key={entry.email}
                                type="button"
                                onClick={() => {
                                  setLoginId(entry.email);
                                  setLoginPass(getPresetPasswordForIdentifier(entry.email));
                                  setLoginError(null);
                                }}
                                className={`px-2.5 py-1 rounded-lg text-[10px] border transition-all ${
                                  loginId.trim().toLowerCase() === entry.email.toLowerCase()
                                    ? 'border-[#FFDB00] bg-[#0058A3]/40 font-bold'
                                    : `${t.border} ${t.surfaceVar}`
                                }`}
                              >
                                {entry.fullName || entry.email}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {authSub === 'setup_admin' && (
                  <div className={`p-4 rounded-2xl border ${t.border} ${t.surface} space-y-2.5 text-xs`}>
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#FFDB00]" />
                      <h3 className="text-base font-bold">Konfigurasi Awal Administrator</h3>
                    </div>
                    <p className={`text-[11px] ${t.textSec}`}>
                      Tetapkan kata sandi akun <span className="font-mono font-bold">@admin</span>.
                      Opsional: tetapkan juga kata sandi awal untuk akun tim internal A, S, C, G,
                      dan F (masing-masing karyawan tetap dapat diganti atau di-reset Admin kapan
                      saja).
                    </p>
                    {loginError && (
                      <div className="p-2 rounded-xl bg-red-500/15 border border-red-500/30 text-red-400 text-[11px]">
                        {loginError}
                      </div>
                    )}
                    <input
                      type="password"
                      value={setupAdminPass}
                      onChange={(e) => setSetupAdminPass(e.target.value)}
                      placeholder="Kata Sandi Baru @admin (min. 6 karakter) *"
                      className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                    />
                    <input
                      type="password"
                      value={setupEmpPass}
                      onChange={(e) => setSetupEmpPass(e.target.value)}
                      placeholder="Sandi Awal Tim A–F (opsional, min. 6 karakter)"
                      className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                    />
                    <button
                      onClick={() => void handleAdminSetupSubmit()}
                      disabled={authLoading}
                      className="w-full py-2.5 rounded-xl bg-[#FFDB00] text-[#111111] font-extrabold disabled:opacity-50"
                    >
                      {authLoading ? 'Menyimpan...' : 'Simpan & Masuk Sebagai Admin'}
                    </button>
                    <button
                      onClick={() => {
                        setLoginError(null);
                        setAuthSub('login');
                      }}
                      className={`w-full py-1.5 text-center ${t.primary} font-semibold`}
                    >
                      Kembali ke Login
                    </button>
                  </div>
                )}

                {authSub === 'claim' && (
                  <div className={`p-4 rounded-2xl border ${t.border} ${t.surface} space-y-2.5 text-xs`}>
                    <div className="flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-emerald-400" />
                      <h3 className="text-base font-bold">Aktivasi Kata Sandi Akun</h3>
                    </div>
                    <p className={`text-[11px] ${t.textSec}`}>
                      Khusus akun karyawan awal (A, S, C, G, F) atau pelanggan yang belum memiliki
                      kata sandi.
                    </p>
                    {loginError && (
                      <div className="p-2 rounded-xl bg-red-500/15 border border-red-500/30 text-red-400 text-[11px]">
                        {loginError}
                      </div>
                    )}
                    <input
                      value={loginId}
                      onChange={(e) => setLoginId(e.target.value)}
                      placeholder="Username (A, S, C, G, F) atau Email *"
                      className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                    />
                    <input
                      type="password"
                      value={claimPass}
                      onChange={(e) => setClaimPass(e.target.value)}
                      placeholder="Buat Kata Sandi Baru (min. 6 karakter) *"
                      className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                    />
                    <button
                      onClick={() => void handleClaimAccountSubmit()}
                      disabled={authLoading}
                      className="w-full py-2.5 rounded-xl bg-[#FFDB00] text-[#111111] font-extrabold disabled:opacity-50"
                    >
                      {authLoading ? 'Mengaktifkan...' : 'Aktifkan & Masuk'}
                    </button>
                    <button
                      onClick={() => {
                        setLoginError(null);
                        setAuthSub('login');
                      }}
                      className={`w-full py-1.5 text-center ${t.primary} font-semibold`}
                    >
                      Kembali ke Login
                    </button>
                  </div>
                )}

                {authSub === 'register' && (
                  <div className={`p-4 rounded-2xl border ${t.border} ${t.surface} space-y-2.5 text-xs`}>
                    <h3 className="text-base font-bold">Daftar Pelanggan Baru</h3>
                    {loginError && (
                      <div className="p-2 rounded-xl bg-red-500/15 border border-red-500/30 text-red-400 text-[11px]">
                        {loginError}
                      </div>
                    )}
                    <input
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Nama Lengkap *"
                      className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                    />
                    <input
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="Email *"
                      className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                    />
                    <input
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="No. WhatsApp / HP *"
                      className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                    />
                    <input
                      type="password"
                      value={regPass}
                      onChange={(e) => setRegPass(e.target.value)}
                      placeholder="Kata Sandi (min. 6 karakter) *"
                      className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                    />
                    <button
                      onClick={() => void handleRegisterSubmit()}
                      disabled={authLoading}
                      className="w-full py-2.5 rounded-xl bg-[#FFDB00] text-[#111111] font-extrabold disabled:opacity-50"
                    >
                      {authLoading ? 'Mendaftar...' : 'Daftar & Masuk'}
                    </button>
                    <button
                      onClick={() => setAuthSub('login')}
                      className={`w-full py-1.5 text-center ${t.primary} font-semibold`}
                    >
                      Sudah punya akun? Masuk
                    </button>
                  </div>
                )}

                {authSub === 'forgot' && (
                  <div className={`p-4 rounded-2xl border ${t.border} ${t.surface} space-y-2.5 text-xs`}>
                    <h3 className="text-base font-bold">Reset Kata Sandi</h3>
                    <input
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="Masukkan email terdaftar"
                      className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                    />
                    <button
                      onClick={() => {
                        setResetSentToken('IKEA-' + Math.floor(100000 + Math.random() * 900000));
                        showToast('Permintaan reset dikirim! Karyawan internal dapat meminta reset langsung ke Admin.');
                      }}
                      className="w-full py-2.5 rounded-xl bg-[#FFDB00] text-[#111111] font-extrabold"
                    >
                      Kirim Permintaan Reset
                    </button>
                    {resetSentToken && (
                      <div className={`p-2.5 rounded-xl ${t.surfaceVar} text-[11px]`}>
                        Simulasi Inbox: Kode referensi{' '}
                        <strong className={`font-mono ${t.primary}`}>{resetSentToken}</strong>.
                        Untuk tim internal A–F, Admin dapat mengatur ulang kata sandi melalui panel
                        Akun Karyawan.
                      </div>
                    )}
                    <button
                      onClick={() => setAuthSub('login')}
                      className={`w-full py-1.5 text-center ${t.primary} font-semibold`}
                    >
                      Kembali ke Login
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Authenticated Customer Portal */
            <>
              <div
                ref={portalTopbarRef}
                className={`glass-nav-bar ${
                  isScrolled ? 'is-scrolled' : ''
                } glass-surface glass-sheen absolute top-2 left-2.5 right-2.5 z-20 rounded-2xl border ${t.border} px-3.5 py-2 flex items-center justify-between`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <img
                    src="/assets/ikea/ikea_logo.svg"
                    alt="IKEA Indonesia"
                    className="h-7 w-auto object-contain rounded shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">{db.settings.companyName}</p>
                    <p className={`text-[10px] font-semibold ${t.primary}`}>Portal Pelanggan</p>
                  </div>
                </div>
                <div className="glass-nav-bar__group">
                  <button
                    onClick={() => onChangeInCrmArea(false)}
                    className={`glass-nav-bar__btn px-2.5 text-[10px] font-bold ${t.primary} flex items-center gap-1`}
                  >
                    <Store className="w-3.5 h-3.5" />
                    Toko
                  </button>
                  <button
                    onClick={() => setShowGlassPanel((v) => !v)}
                    className="glass-nav-bar__btn"
                    title="Swap Ikon & Glass FX"
                    aria-label="Swap Ikon & Glass FX"
                  >
                    <Sparkles className={`w-3.5 h-3.5 ${t.primary}`} />
                  </button>
                  <button
                    onClick={handleLogout}
                    className="glass-nav-bar__btn text-red-400"
                    title="Logout"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div
                onScroll={handleContainerScroll}
                onTouchStart={portalSwipe.onTouchStart}
                onTouchEnd={portalSwipe.onTouchEnd}
                className="relative flex-1 min-h-0 overflow-y-auto overscroll-contain pt-16 pb-28 px-3.5"
              >
                <div className="max-w-3xl mx-auto space-y-3">
                  {portalRoute === 'portal_home' && (
                    <>
                      <div className="glass-card glass-sheen holo-foil p-4 rounded-2xl bg-gradient-to-br from-[#0058A3] to-[#002952] border border-[#FFDB00]/45 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono text-[#FFDB00]">
                            {currentCustomerProfile.customer.customerCode}
                          </span>
                          <LoyaltyBadgePill tier={currentCustomerProfile.metrics.loyaltyTier} />
                        </div>
                        <h3 className="text-base font-bold text-white">
                          Halo, {currentCustomerProfile.customer.fullName}
                        </h3>
                        {(() => {
                          const info = getNextTierInfo(
                            currentCustomerProfile.metrics.loyaltyTier,
                            currentCustomerProfile.metrics.paidOrderCount
                          );
                          return (
                            <div className="space-y-1">
                              <div className="w-full h-1.5 rounded-full bg-black/40 overflow-hidden">
                                <div
                                  className="h-full bg-[#FFDB00]"
                                  style={{ width: `${Math.round(info.progress * 100)}%` }}
                                />
                              </div>
                              <p className="text-[10px] text-white/85">
                                {info.nextLabel
                                  ? `Butuh ${info.needed} transaksi lagi untuk naik ke level ${info.nextLabel}`
                                  : 'Anda berada di level tertinggi Gold!'}
                              </p>
                            </div>
                          );
                        })()}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className={`glass-card glass-sheen p-3 rounded-xl border ${t.border}`}>
                          <p className={`text-[10px] ${t.textSec}`}>Transaksi Lunas</p>
                          <p className="text-base font-bold mt-0.5">
                            {currentCustomerProfile.metrics.paidOrderCount}
                          </p>
                        </div>
                        <div className={`glass-card glass-sheen p-3 rounded-xl border ${t.border}`}>
                          <p className={`text-[10px] ${t.textSec}`}>Total Belanja</p>
                          <p className={`text-sm font-mono font-bold mt-0.5 ${t.primary}`}>
                            {formatIdr(currentCustomerProfile.metrics.totalSpendIdr)}
                          </p>
                        </div>
                      </div>

                      <button
                        onClick={() => onChangeInCrmArea(false)}
                        className="glass-btn glass-btn--prominent w-full py-2.5 rounded-xl text-xs"
                      >
                        Belanja Furnitur IKEA Sekarang
                      </button>

                      <button
                        onClick={() => onChangePortalRoute('portal_help')}
                        className={`glass-btn w-full py-2 rounded-xl border ${t.border} text-xs flex items-center justify-center gap-1.5`}
                      >
                        <Headphones className={`w-3.5 h-3.5 ${t.primary}`} />
                        <span>Menu Pengaduan & Keluhan</span>
                        {unreadCustomerNotifs > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-red-500 text-white text-[9px] font-extrabold">
                            {unreadCustomerNotifs} baru
                          </span>
                        )}
                      </button>

                      {portalRecommendations.length > 0 && (
                        <div className={`p-3.5 rounded-2xl border ${t.border} ${t.surface} space-y-2.5`}>
                          <div className="flex items-center justify-between">
                            <p className={`text-xs font-bold flex items-center gap-1.5 ${t.primary}`}>
                              <Sparkles className="w-3.5 h-3.5" />
                              Rekomendasi Produk IKEA Khusus Anda
                            </p>
                            <span className={`text-[9px] ${t.textSec}`}>Riwayat & Kategori</span>
                          </div>
                          <div className="space-y-2">
                            {portalRecommendations.map(({ product, reason }) => (
                              <div
                                key={product.id}
                                className={`p-2.5 rounded-xl border ${t.border} ${t.surfaceVar} flex items-center gap-2.5`}
                              >
                                <img
                                  src={product.image}
                                  alt={product.name}
                                  onClick={() => {
                                    setSelectedProductId(product.id);
                                    setDetailQty(1);
                                    onChangeInCrmArea(false);
                                    onChangeStoreRoute('detail');
                                  }}
                                  className="w-11 h-11 rounded-lg object-contain bg-white p-0.5 shrink-0 cursor-pointer"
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
                                  onClick={() => {
                                    addToCart(product, 1);
                                    onChangeInCrmArea(false);
                                    onChangeStoreRoute('cart');
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#FFDB00] text-[#111111] text-[10px] font-extrabold shrink-0"
                                >
                                  + Beli
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {portalRoute === 'portal_transactions' && (
                    <div className="space-y-2.5">
                      <h3 className="text-sm font-bold">Riwayat Transaksi Saya</h3>
                      {currentCustomerProfile.metrics.customerOrders.map((ord) => (
                        <div
                          key={ord.orderNumber}
                          className={`p-3 rounded-2xl border ${t.border} ${t.surface} space-y-1.5`}
                        >
                          <div className="flex justify-between">
                            <span className={`text-xs font-mono font-bold ${t.primary}`}>
                              {ord.orderNumber}
                            </span>
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                ord.paymentStatus === 'Lunas'
                                  ? 'bg-emerald-500/20 text-emerald-400'
                                  : 'bg-amber-500/20 text-amber-400'
                              }`}
                            >
                              {ord.paymentStatus}
                            </span>
                          </div>
                          <p className="text-xs font-semibold">
                            {ord.items.map((i) => `${i.qty}x ${i.name}`).join(', ')}
                          </p>
                          <p className={`text-[11px] ${t.textSec}`}>
                            {ord.orderStatus} • {formatIdr(ord.totalAmount)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {portalRoute === 'portal_profile' && (
                    <div className="space-y-3 text-xs">
                      <div className={`glass-card glass-sheen p-4 rounded-2xl border ${t.border} space-y-3`}>
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-bold">Profil & Auto-Fill Pelanggan</h3>
                            <p className={`text-[10px] ${t.textSec}`}>
                              Data di bawah otomatis mengisi Checkout & Pengaduan Anda.
                            </p>
                          </div>
                          <LoyaltyBadgePill tier={currentCustomerProfile.metrics.loyaltyTier} />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div className="space-y-1">
                            <label className={`text-[10px] font-semibold ${t.textSec}`}>
                              Nama Lengkap *
                            </label>
                            <input
                              value={profileName}
                              onChange={(e) => setProfileName(e.target.value)}
                              placeholder="Nama Lengkap Pelanggan"
                              className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                            />
                          </div>
                          <div className="space-y-1">
                            <label className={`text-[10px] font-semibold ${t.textSec}`}>
                              Email Akun (Identitas)
                            </label>
                            <input
                              value={currentCustomerProfile.customer.email}
                              readOnly
                              className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.surfaceVar} opacity-80`}
                            />
                          </div>
                          <div className="space-y-1">
                            <label className={`text-[10px] font-semibold ${t.textSec}`}>
                              Nomor WhatsApp / HP *
                            </label>
                            <input
                              value={profilePhone}
                              onChange={(e) => setProfilePhone(e.target.value)}
                              placeholder="08xxxxxxxxxx"
                              className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                            />
                          </div>
                          <div className="space-y-1">
                            <label className={`text-[10px] font-semibold ${t.textSec}`}>
                              Kota Pengiriman
                            </label>
                            <input
                              value={profileCity}
                              onChange={(e) => setProfileCity(e.target.value)}
                              placeholder="Jakarta Selatan"
                              className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                            />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className={`text-[10px] font-semibold ${t.textSec}`}>
                            Alamat Pengiriman Default *
                          </label>
                          <textarea
                            rows={2}
                            value={profileAddress}
                            onChange={(e) => setProfileAddress(e.target.value)}
                            placeholder="Alamat lengkap untuk pengiriman furnitur IKEA..."
                            className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => void handleSaveCustomerProfile()}
                          disabled={profileSaving}
                          className="glass-btn glass-btn--prominent w-full py-2.5 rounded-xl text-xs disabled:opacity-50"
                        >
                          {profileSaving
                            ? 'Menyimpan Profil...'
                            : 'Simpan Profil & Perbarui Auto-Fill'}
                        </button>
                      </div>

                      <div className={`p-3.5 rounded-2xl border ${t.border} ${t.surface} space-y-2.5`}>
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="font-bold text-xs">Pengisian Otomatis (Auto-Fill)</p>
                            <p className={`text-[10px] ${t.textSec}`}>
                              Ingat detail pelanggan non-sensitif saat checkout & login ulang di
                              perangkat ini.
                            </p>
                          </div>
                          <GlassToggle
                            checked={autofillEnabled}
                            onChange={(next) => {
                              persistCustomerAutofill({}, next);
                              showToast(
                                next
                                  ? 'Auto-Fill pelanggan diaktifkan.'
                                  : 'Auto-Fill pelanggan dimatikan.'
                              );
                            }}
                            label="Aktifkan Auto-Fill Pelanggan"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            try {
                              window.localStorage.removeItem(CUSTOMER_AUTOFILL_KEY);
                              window.localStorage.removeItem(SAVED_CUSTOMERS_KEY);
                            } catch {
                              // ignore
                            }
                            setSavedCustomers([]);
                            showToast('Data Auto-Fill lokal pada browser ini dibersihkan.');
                          }}
                          className={`px-3 py-1.5 rounded-xl border ${t.border} ${t.surfaceVar} text-[11px] font-semibold text-red-400`}
                        >
                          Hapus Data Auto-Fill Lokal
                        </button>
                      </div>

                      <div className={`p-3.5 rounded-2xl border ${t.border} ${t.surface} space-y-2.5`}>
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-xs font-extrabold">
                            Data Pembelian di Profil Saya (
                            {currentCustomerProfile.metrics.customerOrders.length})
                          </h4>
                          <span className={`text-[11px] font-mono font-bold ${t.primary}`}>
                            {formatIdr(currentCustomerProfile.metrics.totalSpendIdr)}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5 text-[10.5px]">
                          <div className={`p-2 rounded-xl border ${t.border} ${t.surfaceVar}`}>
                            <p className={t.textSec}>Lunas</p>
                            <p className="font-mono font-bold text-emerald-400">
                              {currentCustomerProfile.metrics.paidOrderCount} order
                            </p>
                          </div>
                          <div className={`p-2 rounded-xl border ${t.border} ${t.surfaceVar}`}>
                            <p className={t.textSec}>Menunggu</p>
                            <p className="font-mono font-bold text-amber-400">
                              {currentCustomerProfile.metrics.pendingOrderCount} order
                            </p>
                          </div>
                          <div className={`p-2 rounded-xl border ${t.border} ${t.surfaceVar}`}>
                            <p className={t.textSec}>Terakhir</p>
                            <p className="font-bold truncate">
                              {currentCustomerProfile.metrics.customerOrders[0]?.createdAt || '-'}
                            </p>
                          </div>
                        </div>
                        {currentCustomerProfile.metrics.customerOrders.length === 0 ? (
                          <p className={`text-[11px] ${t.textSec}`}>
                            Belum ada pembelian di profil ini. Gunakan tombol &ldquo;Beli
                            Langsung&rdquo; di Storefront untuk langsung tercatat di profil Anda.
                          </p>
                        ) : (
                          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                            {currentCustomerProfile.metrics.customerOrders.map((ord) => (
                              <div
                                key={ord.orderNumber}
                                className={`p-2.5 rounded-xl border ${t.border} ${t.surfaceVar} space-y-1`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className={`font-mono font-bold ${t.primary}`}>
                                    {ord.orderNumber}
                                  </span>
                                  <span
                                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                      ord.paymentStatus === 'Lunas'
                                        ? 'bg-emerald-500/20 text-emerald-400'
                                        : 'bg-amber-500/20 text-amber-400'
                                    }`}
                                  >
                                    {ord.paymentStatus}
                                  </span>
                                </div>
                                <p className="text-[11px] font-semibold">
                                  {ord.items.map((i) => `${i.qty}x ${i.name}`).join(', ')}
                                </p>
                                <div className={`flex justify-between text-[10px] ${t.textSec}`}>
                                  <span>
                                    {ord.createdAt} • {ord.orderStatus}
                                  </span>
                                  <span className="font-mono font-bold text-emerald-400">
                                    {formatIdr(ord.totalAmount)}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {portalRoute === 'portal_help' && (
                    <B2cComplaintModule
                      t={t}
                      userRole="customer"
                      currentActorName={currentCustomerProfile.customer.fullName}
                      currentActorIdentifier={currentCustomerProfile.customer.email}
                      currentCustomerId={currentCustomerProfile.customer.id}
                      currentCustomerEmail={currentCustomerProfile.customer.email}
                      currentCustomerPhone={currentCustomerProfile.customer.phone}
                      complaints={db.complaints}
                      categories={db.complaintCategories}
                      notifications={db.complaintNotifications}
                      customerOrders={currentCustomerProfile.metrics.customerOrders}
                      staffUsers={[]}
                      onCreateComplaint={handleCreateComplaint}
                      onReplyComplaint={handleReplyComplaint}
                      onUpdateStatus={handleUpdateComplaintStatus}
                      onUpdatePriority={handleUpdateComplaintPriority}
                      onAssignStaff={handleAssignComplaintStaff}
                      onSaveSolution={handleSaveComplaintSolution}
                      onAddInternalNote={handleAddComplaintInternalNote}
                      onAddCategory={handleAddComplaintCategory}
                      onDeleteCategory={handleDeleteComplaintCategory}
                      onMarkNotificationRead={handleMarkNotifRead}
                      onMarkAllNotificationsRead={() => handleMarkAllNotifsRead('customer')}
                    />
                  )}
                </div>
              </div>

              <div className="pointer-events-none absolute bottom-2.5 left-3 right-3 z-20 flex items-center justify-center gap-2">
                <GlassIndicatorContainer
                  key="portal-tabs"
                  activeKey={portalRoute}
                  orderSignature={tabOrders.portal.join(',')}
                  swapMode={swapIconsMode}
                  onSwapIndices={(from, to) => swapTabIndices('portal', from, to)}
                  onSelectKey={(k) => onChangePortalRoute(k as PortalRoute)}
                  role="tablist"
                  ariaLabel="Navigasi Portal Pelanggan"
                  refract
                  className="pointer-events-auto glass-tabs grid grid-cols-4 flex-1 max-w-xl p-1 rounded-full"
                >
                  {tabOrders.portal.map((navId) => {
                    const meta = tabMetaMap[navId];
                    const Icon = meta.icon;
                    const active = portalRoute === navId;
                    return (
                      <button
                        key={navId}
                        data-glass-key={navId}
                        role="tab"
                        aria-selected={active}
                        onClick={() => onChangePortalRoute(navId)}
                        className={`glass-tabs__tab relative flex flex-col items-center py-1 rounded-full text-[10px] ${
                          active ? `font-bold ${t.primary}` : `font-medium ${t.textSec}`
                        }`}
                      >
                        <Icon className="w-4 h-4 mb-0.5" />
                        {navId === 'portal_help' && unreadCustomerNotifs > 0 && (
                          <span className="absolute top-0.5 right-4 min-w-[14px] h-3.5 px-1 rounded-full bg-red-500 text-white text-[8px] font-extrabold flex items-center justify-center">
                            {unreadCustomerNotifs}
                          </span>
                        )}
                        {meta.label}
                      </button>
                    );
                  })}
                </GlassIndicatorContainer>
                <button
                  type="button"
                  onClick={() => {
                    setSwapIconsMode((v) => {
                      const next = !v;
                      showToast(
                        next
                          ? 'Swipe Swap aktif: geser ikon kiri/kanan untuk tukar posisi!'
                          : 'Mode Swipe Navigasi aktif'
                      );
                      return next;
                    });
                  }}
                  title={swapIconsMode ? 'Selesai Tukar Ikon' : 'Aktifkan Swipe Tukar Posisi Ikon'}
                  aria-label="Mode Swipe Tukar Posisi Ikon"
                  className={`pointer-events-auto glass-btn w-10 h-10 rounded-full shrink-0 ${
                    swapIconsMode ? 'glass-btn--prominent' : ''
                  }`}
                >
                  <ArrowLeftRight className="w-4 h-4" />
                </button>
              </div>
            </>
          )}
        </>
      )}

      {/* ==================================================================== */}
      {/* 3. IKEA INDONESIA STOREFRONT SHELL (DEFAULT VIEW)                    */}
      {/* ==================================================================== */}
      {!inCrmArea && (effectiveRole === 'guest' || effectiveRole === 'customer') && (
        <>
          <div
            ref={storeTopbarRef}
            className={`glass-nav-bar ${
              isScrolled ? 'is-scrolled' : ''
            } glass-surface glass-surface--clear glass-sheen text-white absolute top-2 left-2.5 right-2.5 z-20 rounded-2xl px-3.5 py-2 flex items-center justify-between border border-white/15`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/assets/ikea/ikea_logo.svg"
                alt="IKEA Indonesia"
                className="h-7 w-auto object-contain rounded shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-extrabold tracking-wide text-[#FFDB00] truncate">
                  IKEA INDONESIA
                </p>
                <p className="text-[10px] text-white/80 truncate">{db.settings.companyName}</p>
              </div>
            </div>

            <div className="glass-nav-bar__group">
              <button
                onClick={() => onChangeStoreRoute('cart')}
                className="glass-nav-bar__btn relative"
                title="Keranjang Belanja"
                aria-label="Keranjang Belanja"
              >
                <ShoppingCart className="w-4 h-4 text-white" />
                {cartQty > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-3.5 px-1 rounded-full bg-[#FFDB00] text-[#111111] text-[9px] font-extrabold flex items-center justify-center">
                    {cartQty}
                  </span>
                )}
              </button>
              <button
                onClick={() => setShowGlassPanel((v) => !v)}
                className="glass-nav-bar__btn"
                title="Swap Ikon & Glass FX"
                aria-label="Swap Ikon & Glass FX"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#FFDB00]" />
              </button>
              <button
                onClick={() => onChangeInCrmArea(true)}
                className="glass-nav-bar__btn px-2.5 text-[10px] font-bold text-[#FFDB00] flex items-center gap-1"
              >
                <User className="w-3.5 h-3.5" />
                {effectiveRole === 'customer' ? 'Portal' : 'Masuk'}
              </button>
            </div>
          </div>

          <div
            onScroll={handleContainerScroll}
            onTouchStart={storeSwipe.onTouchStart}
            onTouchEnd={storeSwipe.onTouchEnd}
            className="relative flex-1 min-h-0 overflow-y-auto overscroll-contain pt-14 pb-28"
          >
            <div className="max-w-4xl mx-auto">
              {/* HOME */}
              {storeRoute === 'home' && (
                <div className="p-3.5 space-y-4">
                  <div className="relative rounded-2xl overflow-hidden bg-[#002952] h-48 sm:h-56 border border-[#0058A3]/50">
                    <img
                      src="/assets/ikea/ikea_hero.webp"
                      alt="IKEA Indonesia Hero"
                      className="absolute inset-0 w-full h-full object-cover opacity-85"
                    />
                    <div className="absolute inset-0 bg-gradient-to-r from-[#002952]/95 via-[#003E75]/75 to-transparent" />
                    <div className="relative h-full p-4 sm:p-6 flex flex-col justify-between">
                      <span className="self-start px-2.5 py-0.5 rounded-full bg-[#FFDB00] text-[#111111] text-[9px] font-extrabold tracking-wider uppercase">
                        {db.settings.companyName}
                      </span>
                      <div className="space-y-1 max-w-[85%]">
                        <h2 className="text-base sm:text-xl font-extrabold text-white leading-tight">
                          Hadirkan Kehangatan Skandinavia di Rumah Anda
                        </h2>
                        <p className="text-[11px] sm:text-xs text-white/85 line-clamp-2">
                          {db.settings.announcement}
                        </p>
                      </div>
                      <button
                        onClick={() => onChangeStoreRoute('products')}
                        className="glass-btn glass-btn--prominent self-start px-4 py-2 rounded-xl text-xs flex items-center gap-1.5"
                      >
                        Belanja Sekarang
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className={`px-3 py-2 rounded-xl border ${t.border} ${t.surface} flex items-center gap-2`}>
                    <Sparkles className={`w-4 h-4 shrink-0 ${t.primary}`} />
                    <p className={`text-[10px] sm:text-xs ${t.textSec}`}>
                      Katalog resmi IKEA Indonesia terhubung dengan CRM • Stok & rekomendasi real-time.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-bold">Kategori Produk</p>
                    <div className="flex gap-1.5 overflow-x-auto pb-1">
                      {productCategories.map((cat) => (
                        <button
                          key={cat}
                          onClick={() => {
                            setSelectedCategory(cat);
                            onChangeStoreRoute('products');
                          }}
                          className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border shrink-0 ${t.border} ${t.surface}`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold">Produk Pilihan IKEA</p>
                      <button
                        onClick={() => onChangeStoreRoute('products')}
                        className={`text-[11px] font-semibold ${t.primary}`}
                      >
                        Lihat Semua
                      </button>
                    </div>
                    <div className={`grid gap-2.5 ${isWideLayout ? 'grid-cols-3' : 'grid-cols-2'}`}>
                      {db.products
                        .filter((p) => p.isFeatured)
                        .map((product) => (
                          <div
                            key={product.id}
                            className={`rounded-2xl border ${t.border} ${t.surface} overflow-hidden flex flex-col`}
                          >
                            <div
                              onClick={() => {
                                setSelectedProductId(product.id);
                                setDetailQty(1);
                                onChangeStoreRoute('detail');
                              }}
                              className="relative h-28 sm:h-36 bg-white cursor-pointer p-1.5"
                            >
                              <img
                                src={product.image}
                                alt={product.name}
                                className="w-full h-full object-contain"
                              />
                              {product.modelName && (
                                <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-[#0058A3] text-white text-[8px] font-extrabold">
                                  {product.modelName}
                                </span>
                              )}
                              {product.promoDiscount > 0 && (
                                <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-red-600 text-white text-[9px] font-bold">
                                  -{product.promoDiscount}%
                                </span>
                              )}
                            </div>
                            <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                              <div>
                                <p className="text-[11px] font-bold leading-snug line-clamp-2">
                                  {product.name}
                                </p>
                                <p className={`text-xs font-mono font-extrabold mt-1 ${t.primary}`}>
                                  {formatIdr(getEffectivePrice(product))}
                                </p>
                              </div>
                              <button
                                onClick={() => addToCart(product, 1)}
                                className="w-full py-1.5 rounded-lg bg-[#FFDB00] text-[#111111] text-[10px] font-extrabold flex items-center justify-center gap-1"
                              >
                                <Plus className="w-3 h-3" />
                                Keranjang
                              </button>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>

                  {storefrontRecommendations.length > 0 && (
                    <div className={`p-3 rounded-2xl border ${t.border} ${t.surface} space-y-2.5`}>
                      <div className="flex items-center justify-between">
                        <p className={`text-xs font-bold flex items-center gap-1.5 ${t.primary}`}>
                          <Sparkles className="w-3.5 h-3.5" />
                          Rekomendasi Untuk Ruangan Anda
                        </p>
                        <span className={`text-[9px] ${t.textSec}`}>
                          {effectiveRole === 'customer' ? 'Sesuai Riwayat & Preferensi' : 'Favorit Pelanggan'}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {storefrontRecommendations.map(({ product, reason }) => (
                          <div
                            key={product.id}
                            className={`p-2 rounded-xl border ${t.border} ${t.surfaceVar} flex items-center gap-2.5`}
                          >
                            <img
                              src={product.image}
                              alt={product.name}
                              onClick={() => {
                                setSelectedProductId(product.id);
                                setDetailQty(1);
                                onChangeStoreRoute('detail');
                              }}
                              className="w-12 h-12 rounded-lg object-contain bg-white p-1 shrink-0 cursor-pointer"
                            />
                            <div className="min-w-0 flex-1">
                              <p
                                onClick={() => {
                                  setSelectedProductId(product.id);
                                  setDetailQty(1);
                                  onChangeStoreRoute('detail');
                                }}
                                className="text-[11px] font-bold truncate cursor-pointer"
                              >
                                {product.name}
                              </p>
                              <p className={`text-[9px] line-clamp-1 ${t.textSec}`}>{reason}</p>
                              <p className={`text-[10px] font-mono font-extrabold ${t.primary}`}>
                                {formatIdr(getEffectivePrice(product))}
                              </p>
                            </div>
                            <button
                              onClick={() => addToCart(product, 1)}
                              className="px-2 py-1.5 rounded-lg bg-[#0058A3] text-white text-[10px] font-bold shrink-0"
                            >
                              +
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* PRODUCTS */}
              {storeRoute === 'products' && (
                <div className="p-3.5 space-y-3">
                  <div>
                    <h2 className="text-base font-bold">Katalog Furnitur IKEA</h2>
                    <p className={`text-[11px] ${t.textSec}`}>
                      Menampilkan {filteredProducts.length} produk resmi IKEA Indonesia
                    </p>
                  </div>

                  <label className="glass-search">
                    <Search className="w-3.5 h-3.5 opacity-75 shrink-0" />
                    <input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari nama produk, model (BILLY, LACK), atau SKU..."
                      className="glass-search__input"
                    />
                  </label>

                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    <button
                      onClick={() => setSelectedCategory(null)}
                      className={`px-3 py-1 rounded-full text-[11px] font-semibold border shrink-0 ${
                        selectedCategory === null
                          ? 'bg-[#0058A3] text-white border-[#0058A3]'
                          : `${t.border} ${t.surface}`
                      }`}
                    >
                      Semua
                    </button>
                    {productCategories.map((cat) => (
                      <button
                        key={cat}
                        onClick={() => setSelectedCategory(selectedCategory === cat ? null : cat)}
                        className={`px-3 py-1 rounded-full text-[11px] font-semibold border shrink-0 ${
                          selectedCategory === cat
                            ? 'bg-[#0058A3] text-white border-[#0058A3]'
                            : `${t.border} ${t.surface}`
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  <div className="flex justify-end">
                    <button
                      onClick={() =>
                        setSortBy((s) => (s === 'popular' ? 'low' : s === 'low' ? 'high' : 'popular'))
                      }
                      className={`px-2.5 py-1 rounded-lg border ${t.border} ${t.surface} text-[10px] font-semibold flex items-center gap-1`}
                    >
                      <SlidersHorizontal className="w-3 h-3" />
                      Urutkan:{' '}
                      {sortBy === 'popular' ? 'Terpopuler' : sortBy === 'low' ? 'Termurah' : 'Termahal'}
                    </button>
                  </div>

                  <div className={`grid gap-2.5 ${isWideLayout ? 'grid-cols-3' : 'grid-cols-2'}`}>
                    {filteredProducts.map((product) => (
                      <div
                        key={product.id}
                        className={`rounded-2xl border ${t.border} ${t.surface} overflow-hidden flex flex-col`}
                      >
                        <div
                          onClick={() => {
                            setSelectedProductId(product.id);
                            setDetailQty(1);
                            onChangeStoreRoute('detail');
                          }}
                          className="relative h-28 sm:h-36 bg-white p-1.5 cursor-pointer"
                        >
                          <img
                            src={product.image}
                            alt={product.name}
                            className="w-full h-full object-contain"
                          />
                          {product.modelName && (
                            <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-[#0058A3] text-white text-[8px] font-extrabold">
                              {product.modelName}
                            </span>
                          )}
                        </div>
                        <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                          <div>
                            <span className={`text-[9px] font-bold uppercase ${t.primary}`}>
                              {product.category} • Stok {product.stock}
                            </span>
                            <p className="text-[11px] font-bold leading-snug line-clamp-2">
                              {product.name}
                            </p>
                            <p className={`text-xs font-mono font-extrabold ${t.primary} mt-1`}>
                              {formatIdr(getEffectivePrice(product))}
                            </p>
                          </div>
                          <button
                            onClick={() => addToCart(product, 1)}
                            className="w-full py-1.5 rounded-lg bg-[#FFDB00] text-[#111111] text-[10px] font-extrabold"
                          >
                            + Keranjang
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* DETAIL */}
              {storeRoute === 'detail' && (
                <div className="p-3.5 space-y-3">
                  <button
                    onClick={() => onChangeStoreRoute('products')}
                    className={`flex items-center gap-1 text-xs font-semibold ${t.primary}`}
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Kembali ke Katalog
                  </button>

                  <div className="w-full h-52 sm:h-64 rounded-2xl bg-white p-3 border border-[#0058A3]/35 flex items-center justify-center">
                    <img
                      src={activeProduct.image}
                      alt={activeProduct.name}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        {activeProduct.modelName && (
                          <span className="px-2 py-0.5 rounded bg-[#0058A3] text-white text-[10px] font-extrabold">
                            Model {activeProduct.modelName}
                          </span>
                        )}
                        <span className={`px-2 py-0.5 rounded-full ${t.primaryContainer} ${t.onPrimaryContainer} text-[10px] font-bold`}>
                          {activeProduct.category} • {activeProduct.sku}
                        </span>
                      </div>
                      <span className={`text-[11px] ${t.textSec}`}>Stok: {activeProduct.stock}</span>
                    </div>
                    <h2 className="text-base font-extrabold">{activeProduct.name}</h2>
                    {activeProduct.officialTitle && (
                      <p className={`text-[11px] font-medium ${t.textSec}`}>
                        Spesifikasi resmi: {activeProduct.officialTitle}
                      </p>
                    )}
                    <p className={`text-lg font-mono font-extrabold ${t.primary}`}>
                      {formatIdr(getEffectivePrice(activeProduct))}
                    </p>
                    <p className={`text-xs leading-relaxed ${t.textSec}`}>
                      {activeProduct.description}
                    </p>
                    {activeProduct.officialUrl && (
                      <a
                        href={activeProduct.officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold ${t.primary} hover:underline`}
                      >
                        Halaman resmi IKEA.co.id
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  <div
                    className={`p-3 rounded-xl border ${t.border} ${t.surface} flex items-center justify-between`}
                  >
                    <span className="text-xs font-semibold">Jumlah Pesanan</span>
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                        className={`w-7 h-7 rounded-lg border ${t.border} flex items-center justify-center`}
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-sm font-mono font-bold">{detailQty}</span>
                      <button
                        onClick={() =>
                          setDetailQty((q) => Math.min(Math.max(activeProduct.stock, 1), q + 1))
                        }
                        className={`w-7 h-7 rounded-lg border ${t.border} flex items-center justify-center`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => addToCart(activeProduct, detailQty)}
                      className={`glass-btn py-2.5 rounded-xl border border-[#0058A3] ${t.primary} text-xs`}
                    >
                      + Keranjang
                    </button>
                    <button
                      onClick={() => {
                        addToCart(activeProduct, detailQty);
                        if (effectiveRole === 'customer') {
                          const cust = currentCustomerProfile.customer;
                          if (!checkoutName.trim() && cust.fullName) setCheckoutName(cust.fullName);
                          if (!checkoutEmail.trim() && cust.email) setCheckoutEmail(cust.email);
                          if (!checkoutPhone.trim() && cust.phone && cust.phone !== '-')
                            setCheckoutPhone(cust.phone);
                          if (!checkoutCity.trim() && cust.city && cust.city !== '-')
                            setCheckoutCity(cust.city);
                          if (!checkoutAddress.trim() && cust.address && cust.address !== '-')
                            setCheckoutAddress(cust.address);
                        }
                        onChangeStoreRoute('checkout');
                      }}
                      className="glass-btn glass-btn--prominent py-2.5 rounded-xl text-xs"
                    >
                      Beli Langsung
                    </button>
                  </div>

                  {complementaryRecommendations.length > 0 && (
                    <div className={`p-3 rounded-2xl border ${t.border} ${t.surface} space-y-2`}>
                      <p className={`text-xs font-bold flex items-center gap-1.5 ${t.primary}`}>
                        <Sparkles className="w-3.5 h-3.5" />
                        Pasangan Produk IKEA yang Cocok
                      </p>
                      <div className="space-y-1.5">
                        {complementaryRecommendations.map(({ product, reason }) => (
                          <div
                            key={product.id}
                            className={`p-2 rounded-xl border ${t.border} ${t.surfaceVar} flex items-center gap-2.5`}
                          >
                            <img
                              src={product.image}
                              alt={product.name}
                              onClick={() => {
                                setSelectedProductId(product.id);
                                setDetailQty(1);
                              }}
                              className="w-10 h-10 rounded-lg object-contain bg-white p-0.5 shrink-0 cursor-pointer"
                            />
                            <div
                              onClick={() => {
                                setSelectedProductId(product.id);
                                setDetailQty(1);
                              }}
                              className="min-w-0 flex-1 cursor-pointer"
                            >
                              <p className="text-[11px] font-bold truncate">{product.name}</p>
                              <p className={`text-[9px] truncate ${t.textSec}`}>{reason}</p>
                              <p className={`text-[10px] font-mono font-bold ${t.primary}`}>
                                {formatIdr(getEffectivePrice(product))}
                              </p>
                            </div>
                            <button
                              onClick={() => addToCart(product, 1)}
                              className="px-2 py-1 rounded-lg bg-[#FFDB00] text-[#111111] text-[10px] font-extrabold shrink-0"
                            >
                              +
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* CART */}
              {storeRoute === 'cart' && (
                <div className="p-3.5 space-y-3">
                  <button
                    onClick={() => onChangeStoreRoute('products')}
                    className={`flex items-center gap-1 text-xs font-semibold ${t.primary}`}
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Kembali ke Katalog
                  </button>
                  <h2 className="text-base font-bold">Keranjang Belanja ({cartQty})</h2>
                  {cartDetailed.length === 0 ? (
                    <div
                      className={`p-6 rounded-2xl border ${t.border} ${t.surface} text-center space-y-2.5`}
                    >
                      <ShoppingBag className={`w-8 h-8 mx-auto ${t.textSec}`} />
                      <p className="text-xs font-semibold">Keranjang masih kosong</p>
                      <button
                        onClick={() => onChangeStoreRoute('products')}
                        className="px-4 py-2 rounded-xl bg-[#FFDB00] text-[#111111] text-xs font-bold"
                      >
                        Jelajahi Katalog
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="space-y-2">
                        {cartDetailed.map(({ product, qty }) => (
                          <div
                            key={product.id}
                            className={`p-3 rounded-2xl border ${t.border} ${t.surface} flex items-center gap-3`}
                          >
                            <img
                              src={product.image}
                              alt={product.name}
                              className="w-12 h-12 rounded-xl object-contain bg-white p-1 shrink-0"
                            />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-bold truncate">{product.name}</p>
                              <p className={`text-xs font-mono ${t.primary} font-bold`}>
                                {formatIdr(getEffectivePrice(product))}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => updateCartQty(product.id, -1)}
                                className={`w-6 h-6 rounded-lg border ${t.border} flex items-center justify-center`}
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="text-xs font-mono font-bold w-4 text-center">
                                {qty}
                              </span>
                              <button
                                onClick={() => updateCartQty(product.id, 1)}
                                className={`w-6 h-6 rounded-lg border ${t.border} flex items-center justify-center`}
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className={`p-3.5 rounded-2xl border ${t.border} ${t.surface} space-y-1.5`}>
                        <div className="flex justify-between text-xs">
                          <span className={t.textSec}>Subtotal</span>
                          <span className="font-mono">{formatIdr(cartSubtotal)}</span>
                        </div>
                        <div className="flex justify-between text-xs">
                          <span className={t.textSec}>Ongkir & Penanganan IKEA</span>
                          <span className="font-mono">{formatIdr(shippingCost)}</span>
                        </div>
                        <div className="flex justify-between text-sm font-bold pt-1 border-t border-neutral-700/40">
                          <span>Total</span>
                          <span className={`font-mono ${t.primary}`}>
                            {formatIdr(cartSubtotal + shippingCost)}
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={() => onChangeStoreRoute('checkout')}
                        className="glass-btn glass-btn--prominent w-full py-2.5 rounded-xl text-xs"
                      >
                        Lanjut ke Checkout
                      </button>
                    </>
                  )}
                </div>
              )}

              {/* CHECKOUT */}
              {storeRoute === 'checkout' && (
                <div className="p-3.5 space-y-3">
                  <button
                    onClick={() => onChangeStoreRoute('cart')}
                    className={`flex items-center gap-1 text-xs font-semibold ${t.primary}`}
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Kembali ke Keranjang
                  </button>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-bold">Checkout Pesanan</h2>
                    <button
                      type="button"
                      onClick={() => {
                        setCheckoutName('');
                        setCheckoutPhone('');
                        setCheckoutEmail('');
                        setCheckoutCity('');
                        setCheckoutAddress('');
                        setCheckoutNotes('');
                      }}
                      className={`px-2.5 py-1 rounded-lg border ${t.border} ${t.surfaceVar} text-[10px] font-semibold`}
                    >
                      Bersihkan Form
                    </button>
                  </div>

                  {savedCustomers.length > 0 && (
                    <div className={`p-2.5 rounded-2xl border border-[#0058A3]/45 ${t.surface} space-y-1.5 text-[10px]`}>
                      <div className="flex items-center justify-between">
                        <span className={`font-bold ${t.primary}`}>
                          Auto-Fill Pelanggan Pernah Mengisi:
                        </span>
                        <span className={t.textSec}>1-Tap Isi Otomatis</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {savedCustomers.map((entry) => (
                          <button
                            key={entry.email}
                            type="button"
                            onClick={() => {
                              setCheckoutName(entry.fullName);
                              setCheckoutEmail(entry.email);
                              setCheckoutPhone(entry.phone);
                              setCheckoutCity(entry.city);
                              setCheckoutAddress(entry.address);
                              showToast(`Data ${entry.fullName || entry.email} diisi otomatis.`);
                            }}
                            className={`px-2.5 py-1 rounded-lg border transition-all ${
                              checkoutEmail.trim().toLowerCase() === entry.email.toLowerCase()
                                ? 'border-[#FFDB00] bg-[#0058A3] text-white font-bold'
                                : `${t.border} ${t.surfaceVar}`
                            }`}
                          >
                            {entry.fullName || entry.email}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className={`p-3.5 rounded-2xl border ${t.border} ${t.surface} space-y-2.5 text-xs`}>
                    <input
                      value={checkoutName}
                      onChange={(e) => setCheckoutName(e.target.value)}
                      placeholder="Nama Penerima *"
                      className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        value={checkoutPhone}
                        onChange={(e) => setCheckoutPhone(e.target.value)}
                        placeholder="Nomor WhatsApp *"
                        className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                      />
                      <input
                        value={checkoutEmail}
                        onChange={(e) => setCheckoutEmail(e.target.value)}
                        placeholder="Email"
                        className={`px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                      />
                    </div>
                    <input
                      value={checkoutCity}
                      onChange={(e) => setCheckoutCity(e.target.value)}
                      placeholder="Kota Pengiriman"
                      className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                    />
                    <textarea
                      rows={2}
                      value={checkoutAddress}
                      onChange={(e) => setCheckoutAddress(e.target.value)}
                      placeholder="Alamat Lengkap *"
                      className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                    />
                    <input
                      value={checkoutNotes}
                      onChange={(e) => setCheckoutNotes(e.target.value)}
                      placeholder="Catatan Pengiriman"
                      className={`w-full px-3 py-2 rounded-xl border ${t.border} ${t.inputBg}`}
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      {['QRIS Instant', 'Bank Transfer BCA'].map((m) => (
                        <button
                          key={m}
                          onClick={() => setPaymentMethod(m)}
                          className={`py-2 px-2 rounded-xl border text-[11px] font-semibold ${
                            paymentMethod === m
                              ? 'bg-[#0058A3] border-[#0058A3] text-white'
                              : `${t.border} ${t.surfaceVar}`
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    onClick={handlePlaceOrder}
                    className="glass-btn glass-btn--prominent w-full py-2.5 rounded-xl text-xs"
                  >
                    Buat Pesanan ({formatIdr(cartSubtotal + shippingCost)})
                  </button>
                </div>
              )}

              {/* PAYMENT */}
              {storeRoute === 'payment' && activeOrder && (
                <div className="p-3.5 space-y-3">
                  <button
                    onClick={() => onChangeStoreRoute('orders')}
                    className={`flex items-center gap-1 text-xs font-semibold ${t.primary}`}
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Kembali ke Daftar Pesanan
                  </button>
                  <h2 className="text-base font-bold">Pembayaran Pesanan</h2>
                  <div className={`glass-card glass-sheen p-4 rounded-2xl border ${t.border} space-y-2.5`}>
                    <div className="flex justify-between items-center">
                      <span className={`text-xs font-mono font-bold ${t.primary}`}>
                        {activeOrder.orderNumber}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 text-[10px] font-bold">
                        {activeOrder.paymentStatus}
                      </span>
                    </div>
                    <p className="text-lg font-mono font-extrabold">
                      {formatIdr(activeOrder.totalAmount)}
                    </p>
                    <p className={`text-[11px] ${t.textSec}`}>
                      Metode: {activeOrder.paymentMethod}
                    </p>
                    <button
                      onClick={() => handleVerifyPayment(activeOrder.orderNumber)}
                      className="glass-btn glass-btn--prominent w-full py-2.5 rounded-xl text-xs"
                    >
                      Verifikasi Pembayaran Sekarang
                    </button>
                  </div>
                </div>
              )}

              {/* ORDER TRACKING */}
              {storeRoute === 'orders' && (
                <div className="p-3.5 space-y-3">
                  <h2 className="text-base font-bold">Lacak Pesanan</h2>
                  <label className="glass-search">
                    <Search className="w-3.5 h-3.5 opacity-75 shrink-0" />
                    <input
                      value={trackingSearch}
                      onChange={(e) => setTrackingSearch(e.target.value)}
                      placeholder="Masukkan nomor order (ORD-2026-1001)..."
                      className="glass-search__input font-mono"
                    />
                  </label>

                  {trackedOrder && (
                    <div className={`p-4 rounded-2xl border ${t.border} ${t.surface} space-y-3`}>
                      <div className="flex items-center justify-between">
                        <span className={`text-xs font-mono font-bold ${t.primary}`}>
                          {trackedOrder.orderNumber}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            trackedOrder.paymentStatus === 'Lunas'
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : 'bg-amber-500/20 text-amber-400'
                          }`}
                        >
                          {trackedOrder.paymentStatus}
                        </span>
                      </div>
                      <div>
                        <p className="text-xs font-bold">{trackedOrder.customerName}</p>
                        <p className={`text-[11px] ${t.textSec}`}>{trackedOrder.address}</p>
                      </div>
                      <div className="space-y-1.5 pt-2 border-t border-neutral-700/40">
                        {['Diproses', 'Dikemas Gudang IKEA', 'Dalam Pengiriman', 'Terkirim'].map(
                          (step, idx) => {
                            const steps = [
                              'Diproses',
                              'Dikemas Gudang IKEA',
                              'Dalam Pengiriman',
                              'Terkirim',
                            ];
                            const currentIdx = steps.indexOf(trackedOrder.orderStatus);
                            const done = idx <= currentIdx;
                            return (
                              <div key={step} className="flex items-center gap-2 text-xs">
                                <CheckCircle2
                                  className={`w-3.5 h-3.5 ${done ? t.primary : 'text-neutral-600'}`}
                                />
                                <span className={done ? 'font-semibold' : t.textSec}>{step}</span>
                              </div>
                            );
                          }
                        )}
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <p className={`text-[11px] font-semibold ${t.textSec}`}>
                      Daftar Order Tersimpan ({db.orders.length}):
                    </p>
                    {db.orders.map((o) => (
                      <button
                        key={o.orderNumber}
                        onClick={() => setTrackingSearch(o.orderNumber)}
                        className={`w-full p-2.5 rounded-xl border ${t.border} ${t.surface} flex justify-between items-center text-left`}
                      >
                        <span className="text-xs font-mono font-bold">{o.orderNumber}</span>
                        <span className={`text-[10px] ${t.primary}`}>{o.orderStatus}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* CONTACT */}
              {storeRoute === 'contact' && (
                <div className="p-3.5 space-y-3">
                  <h2 className="text-base font-bold">Hubungi IKEA Indonesia</h2>
                  <div className={`p-4 rounded-2xl border ${t.border} ${t.surface} space-y-2.5`}>
                    <p className="text-xs font-bold">{db.settings.companyName}</p>
                    <div className={`flex items-center gap-2 text-xs ${t.textSec}`}>
                      <Phone className={`w-3.5 h-3.5 ${t.primary}`} />
                      <span>{db.settings.whatsapp} (WhatsApp IKEA Care)</span>
                    </div>
                    <div className={`flex items-center gap-2 text-xs ${t.textSec}`}>
                      <Mail className={`w-3.5 h-3.5 ${t.primary}`} />
                      <span>{db.settings.email}</span>
                    </div>
                    <div className={`flex items-start gap-2 text-xs ${t.textSec}`}>
                      <MapPin className={`w-3.5 h-3.5 ${t.primary} shrink-0 mt-0.5`} />
                      <span>{db.settings.address}</span>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      onChangeInCrmArea(true);
                      onChangePortalRoute('portal_help');
                    }}
                    className="glass-btn glass-btn--prominent w-full py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5"
                  >
                    <Headphones className="w-4 h-4" />
                    Buka Menu Pengaduan Pelanggan
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="pointer-events-none absolute bottom-2.5 left-3 right-3 z-20 flex items-center justify-center gap-2">
            <GlassIndicatorContainer
              key="storefront-tabs"
              activeKey={
                storeRoute === 'detail'
                  ? 'products'
                  : ['home', 'products', 'orders', 'contact'].includes(storeRoute)
                  ? storeRoute
                  : ''
              }
              orderSignature={tabOrders.store.join(',')}
              swapMode={swapIconsMode}
              onSwapIndices={(from, to) => swapTabIndices('store', from, to)}
              onSelectKey={(k) => onChangeStoreRoute(k as StoreRoute)}
              role="tablist"
              ariaLabel="Navigasi IKEA Indonesia"
              refract
              className="pointer-events-auto glass-tabs grid grid-cols-4 flex-1 max-w-xl p-1 rounded-full"
            >
              {tabOrders.store.map((navId) => {
                const meta = tabMetaMap[navId];
                const Icon = meta.icon;
                const active =
                  storeRoute === navId || (navId === 'products' && storeRoute === 'detail');
                return (
                  <button
                    key={navId}
                    data-glass-key={navId}
                    role="tab"
                    aria-selected={active}
                    onClick={() => onChangeStoreRoute(navId)}
                    className={`glass-tabs__tab flex flex-col items-center py-1 rounded-full text-[10px] ${
                      active ? `font-bold ${t.primary}` : `font-medium ${t.textSec}`
                    }`}
                  >
                    <Icon className="w-4 h-4 mb-0.5" />
                    <span>{meta.label}</span>
                  </button>
                );
              })}
            </GlassIndicatorContainer>
            <button
              type="button"
              onClick={() => {
                setSwapIconsMode((v) => {
                  const next = !v;
                  showToast(
                    next
                      ? 'Swipe Swap aktif: geser ikon kiri/kanan untuk tukar posisi!'
                      : 'Mode Swipe Navigasi aktif'
                  );
                  return next;
                });
              }}
              title={swapIconsMode ? 'Selesai Tukar Ikon' : 'Aktifkan Swipe Tukar Posisi Ikon'}
              aria-label="Mode Swipe Tukar Posisi Ikon"
              className={`pointer-events-auto glass-btn w-10 h-10 rounded-full shrink-0 ${
                swapIconsMode ? 'glass-btn--prominent' : ''
              }`}
            >
              <ArrowLeftRight className="w-4 h-4" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
