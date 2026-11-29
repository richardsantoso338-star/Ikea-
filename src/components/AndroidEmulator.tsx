import React, { useMemo, useState } from 'react';
import {
  Battery,
  Building2,
  Circle,
  Code2,
  Headphones,
  Moon,
  Shield,
  Signal,
  Smartphone,
  Sparkles,
  Square,
  Store,
  Sun,
  Tablet,
  Triangle,
  User,
  Wifi,
} from 'lucide-react';
import MagnumAppShell, { PortalRoute, StoreRoute } from './MagnumAppShell';
import {
  GlassDock,
  GlassDockItem,
  GlassIndicatorContainer,
  GlassSlider,
  GlassToggle,
  GoldFleckBackdrop,
  useLiquidGlassConfig,
} from './LiquidGlass';
import { AuthSessionUser, UserRole } from '../types/crm';
import { apiClient, setMemoryAuthToken } from '../utils/apiClient';

interface AndroidEmulatorProps {
  fullWebMode?: boolean;
  darkTheme: boolean;
  onToggleDarkTheme: () => void;
  onOpenSourceFile: (path: string) => void;
}

export default function AndroidEmulator({
  fullWebMode = false,
  darkTheme,
  onToggleDarkTheme,
  onOpenSourceFile,
}: AndroidEmulatorProps) {
  const [deviceSize, setDeviceSize] = useState<'phone' | 'tablet'>('phone');
  const [role, setRole] = useState<UserRole>('guest');
  const [authUser, setAuthUser] = useState<AuthSessionUser | null>(null);
  const [loginPreset, setLoginPreset] = useState<{ identifier: string; nonce: number } | null>(
    null
  );
  const [inCrmArea, setInCrmArea] = useState<boolean>(false);
  const [storeRoute, setStoreRoute] = useState<StoreRoute>('home');
  const [portalRoute, setPortalRoute] = useState<PortalRoute>('portal_home');
  const [crmMode, setCrmMode] = useState<'B2C' | 'B2B'>('B2B');
  const { config: glassFx, updateConfig: updateGlassFx } = useLiquidGlassConfig();

  const DEFAULT_DOCK_ORDER = ['dock-store', 'dock-portal', 'dock-complaint', 'dock-b2b', 'dock-b2c'];
  const [dockOrder, setDockOrder] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem('ikea_dock_order_v1');
      if (!raw) return DEFAULT_DOCK_ORDER;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length === DEFAULT_DOCK_ORDER.length
        ? parsed
        : DEFAULT_DOCK_ORDER;
    } catch {
      return DEFAULT_DOCK_ORDER;
    }
  });

  const handleSwapDockIndices = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex) return;
    setDockOrder((prev) => {
      const next = [...prev];
      if (fromIndex < 0 || toIndex < 0 || fromIndex >= next.length || toIndex >= next.length) {
        return prev;
      }
      const temp = next[fromIndex];
      next[fromIndex] = next[toIndex];
      next[toIndex] = temp;
      try {
        window.localStorage.setItem('ikea_dock_order_v1', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const currentSourceInfo = useMemo(() => {
    if (role === 'admin' && authUser?.role === 'admin') {
      return {
        composable: 'AdminExclusiveShell -> AdminDashboardScreen (4 Fungsi)',
        file: 'src/components/AdminDashboard.tsx',
      };
    }
    if (role === 'staff' && authUser?.role === 'staff') {
      return crmMode === 'B2B'
        ? {
            composable: 'InternalTeamShell -> B2bDashboardTab',
            file: 'app/src/main/java/com/simplecrm/portal/ui/screens/StaffB2BScreens.kt',
          }
        : {
            composable: 'InternalTeamShell -> StaffB2cDashboardSection',
            file: 'app/src/main/java/com/simplecrm/portal/ui/screens/StaffB2CScreens.kt',
          };
    }
    if (inCrmArea) {
      if (role === 'guest') {
        return {
          composable: 'UnauthenticatedNavHost -> LoginScreen',
          file: 'app/src/main/java/com/simplecrm/portal/ui/screens/AuthScreens.kt',
        };
      }
      if (portalRoute === 'portal_transactions') {
        return {
          composable: 'AuthenticatedPortalShell -> TransactionsScreen',
          file: 'app/src/main/java/com/simplecrm/portal/ui/screens/TransactionsScreen.kt',
        };
      }
      if (portalRoute === 'portal_profile') {
        return {
          composable: 'AuthenticatedPortalShell -> ProfileScreen',
          file: 'app/src/main/java/com/simplecrm/portal/ui/screens/ProfileScreen.kt',
        };
      }
      if (portalRoute === 'portal_help') {
        return {
          composable: 'AuthenticatedPortalShell -> HelpContactScreen',
          file: 'app/src/main/java/com/simplecrm/portal/ui/screens/HelpContactScreen.kt',
        };
      }
      return {
        composable: 'AuthenticatedPortalShell -> HomeScreen',
        file: 'app/src/main/java/com/simplecrm/portal/ui/screens/HomeScreen.kt',
      };
    }

    switch (storeRoute) {
      case 'home':
        return {
          composable: 'IkeaStoreShell -> StoreHomeScreen',
          file: 'app/src/main/java/com/simplecrm/portal/ui/screens/StoreHomeScreen.kt',
        };
      case 'products':
      case 'detail':
        return {
          composable: storeRoute === 'detail' ? 'ProductDetailScreen' : 'StoreProductsScreen',
          file: 'app/src/main/java/com/simplecrm/portal/ui/screens/StoreCatalogScreens.kt',
        };
      case 'cart':
      case 'checkout':
        return {
          composable: storeRoute === 'cart' ? 'StoreCartScreen' : 'StoreCheckoutScreen',
          file: 'app/src/main/java/com/simplecrm/portal/ui/screens/StoreCartCheckoutScreens.kt',
        };
      case 'payment':
      case 'orders':
      case 'contact':
        return {
          composable:
            storeRoute === 'payment'
              ? 'PaymentScreen'
              : storeRoute === 'orders'
              ? 'StoreOrderTrackingScreen'
              : 'StoreContactScreen',
          file: 'app/src/main/java/com/simplecrm/portal/ui/screens/StorePaymentTrackingScreens.kt',
        };
    }
  }, [role, inCrmArea, crmMode, portalRoute, storeRoute]);

  const switchQuickRole = (nextRole: UserRole) => {
    if (nextRole === 'guest') {
      void apiClient.logout().catch(() => {});
      setMemoryAuthToken(null);
      setAuthUser(null);
      setRole('guest');
      setInCrmArea(false);
      setStoreRoute('home');
      return;
    }
    if (authUser && authUser.role === nextRole) {
      setRole(nextRole);
      setInCrmArea(true);
      if (nextRole === 'customer') setPortalRoute('portal_home');
      return;
    }
    // Require genuine login for protected roles
    setRole('guest');
    setInCrmArea(true);
    setLoginPreset({
      identifier:
        nextRole === 'admin'
          ? '@admin'
          : nextRole === 'staff'
          ? 'A'
          : 'pelanggan@gmail.com',
      nonce: Date.now(),
    });
  };

  const handleEmulatorBack = () => {
    if (role === 'staff' || role === 'admin') {
      void apiClient.logout().catch(() => {});
      setMemoryAuthToken(null);
      setAuthUser(null);
      setRole('guest');
      setInCrmArea(false);
      setStoreRoute('home');
      return;
    }
    if (inCrmArea) {
      setInCrmArea(false);
      return;
    }
    if (storeRoute === 'detail') setStoreRoute('products');
    else if (storeRoute === 'checkout') setStoreRoute('cart');
    else if (storeRoute === 'payment') setStoreRoute('orders');
    else if (storeRoute !== 'home') setStoreRoute('home');
  };

  // Full Web App mode (for Fullscreen browser access)
  if (fullWebMode) {
    return (
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <MagnumAppShell
          darkTheme={darkTheme}
          isWideLayout={true}
          role={role}
          inCrmArea={inCrmArea}
          storeRoute={storeRoute}
          portalRoute={portalRoute}
          crmMode={crmMode}
          loginPreset={loginPreset}
          onAuthUserChange={setAuthUser}
          onChangeRole={setRole}
          onChangeInCrmArea={setInCrmArea}
          onChangeStoreRoute={setStoreRoute}
          onChangePortalRoute={setPortalRoute}
          onChangeCrmMode={setCrmMode}
        />
      </div>
    );
  }

  // Android Virtual Device Emulator mode
  return (
    <div
      data-glass-scheme="dark"
      className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden bg-[#050C17]"
    >
      <aside className="w-full lg:w-80 bg-[#0A1526] border-b lg:border-b-0 lg:border-r border-[#1A2F4C] p-5 flex flex-col gap-5 overflow-y-auto shrink-0">
        <div>
          <div className="flex items-center gap-2 text-[#FFDB00] text-xs font-bold uppercase tracking-wider">
            <Smartphone className="w-4 h-4" />
            Android Virtual Device
          </div>
          <h2 className="text-base font-bold text-white mt-1">IKEA Indonesia SimpleCRM</h2>
          <p className="text-xs text-neutral-400 mt-0.5">
            API 35 (Android 15) • Jetpack Compose Material 3 • Server API & RBAC
          </p>
        </div>

        <div className="space-y-2.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
            Form Factor & Theme (`Theme.kt`)
          </span>
          <GlassIndicatorContainer
            activeKey={deviceSize}
            onSelectKey={(k) => setDeviceSize(k as 'phone' | 'tablet')}
            role="radiogroup"
            ariaLabel="Ukuran Perangkat"
            refract
            className="glass-segmented grid grid-cols-2 gap-1 p-1 rounded-xl"
          >
            <button
              data-glass-key="phone"
              role="radio"
              aria-checked={deviceSize === 'phone'}
              onClick={() => setDeviceSize('phone')}
              className={`glass-segmented__option px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${
                deviceSize === 'phone'
                  ? 'text-[#FFDB00] font-bold'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              Pixel 9 Pro
            </button>
            <button
              data-glass-key="tablet"
              role="radio"
              aria-checked={deviceSize === 'tablet'}
              onClick={() => setDeviceSize('tablet')}
              className={`glass-segmented__option px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${
                deviceSize === 'tablet'
                  ? 'text-[#FFDB00] font-bold'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Tablet className="w-3.5 h-3.5" />
              Tablet (720dp+)
            </button>
          </GlassIndicatorContainer>
          <div className="glass-surface px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between text-neutral-200">
            <span className="flex items-center gap-2">
              {darkTheme ? (
                <Moon className="w-3.5 h-3.5 text-[#FFDB00]" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-[#FFDB00]" />
              )}
              {darkTheme ? 'DarkTheme' : 'LightTheme'}
            </span>
            <GlassToggle
              checked={darkTheme}
              onChange={onToggleDarkTheme}
              label="Toggle Dark atau Light Theme"
            />
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#FFDB00] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Liquid Glass FX
            </span>
            <GlassToggle
              checked={glassFx.refractionEnabled}
              onChange={(next) => updateGlassFx({ refractionEnabled: next })}
              label="Aktifkan Lensa Refraksi SVG"
            />
          </div>
          <GlassSlider
            id="emu-glass-blur"
            label="Blur Kaca"
            value={glassFx.blurPx}
            min={4}
            max={26}
            suffix="px"
            onChange={(blurPx) => updateGlassFx({ blurPx })}
          />
          <GlassSlider
            id="emu-glass-refract"
            label="Intensitas Refraksi"
            value={glassFx.refractionStrength}
            min={0}
            max={72}
            onChange={(refractionStrength) => updateGlassFx({ refractionStrength })}
          />
        </div>

        <div className="space-y-2.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
            Simulasi Sesi (`SessionAuthState`)
          </span>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: 'guest', label: 'Storefront (Guest)' },
                { id: 'customer', label: 'Portal Pelanggan' },
                { id: 'staff', label: 'Tim Internal (A–F)' },
                { id: 'admin', label: 'Admin (@admin)' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                onClick={() => switchQuickRole(item.id)}
                className={`px-2.5 py-2 rounded-xl text-[11px] font-semibold border text-left transition-all ${
                  role === item.id
                    ? 'glass-btn glass-btn--prominent !justify-start border-[#FFDB00]'
                    : 'bg-[#10213A] text-neutral-300 border-[#1E3A5F] hover:border-[#0058A3]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="glass-surface glass-sheen p-3.5 rounded-2xl border border-[#0058A3]/50 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#FFDB00]">
              Active @Composable
            </span>
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          </div>
          <p className="text-xs font-mono font-semibold text-white break-all">
            {currentSourceInfo.composable}
          </p>
          <p className="text-[11px] font-mono text-neutral-400 break-all">
            {currentSourceInfo.file}
          </p>
          <button
            onClick={() => onOpenSourceFile(currentSourceInfo.file)}
            className="glass-btn glass-btn--prominent w-full py-2 rounded-lg text-xs"
          >
            <Code2 className="w-3.5 h-3.5" />
            Lihat Kode Kotlin (`.kt`)
          </button>
        </div>

        <div className="space-y-1.5 text-[11px] text-neutral-400">
          <p className="font-semibold text-neutral-300">Akun Terdaftar & RBAC:</p>
          <p className="font-mono">Pelanggan: pelanggan@gmail.com</p>
          <p className="font-mono">Tim Internal: A, S, C, G, F</p>
          <p className="font-mono">Administrator: @admin</p>
          <p className="text-[10px] text-neutral-500 leading-relaxed">
            Kata sandi dikelola melalui konfigurasi awal atau oleh Admin (scrypt + Bearer token).
          </p>
        </div>
      </aside>

      <section className="relative flex-1 flex flex-col items-center justify-center gap-4 p-4 sm:p-6 overflow-auto">
        <GoldFleckBackdrop darkTheme={true} />
        <div
          className={`relative z-10 flex flex-col transition-all duration-300 shadow-[0_30px_80px_rgba(0,0,0,0.85)] border-[8px] border-[#162742] ring-1 ring-white/10 overflow-hidden ${
            deviceSize === 'phone'
              ? 'w-[390px] h-[750px] rounded-[46px]'
              : 'w-[780px] h-[700px] rounded-[32px]'
          }`}
        >
          {/* Android Status Bar */}
          <div className="bg-[#06101D] text-white px-6 py-2 flex items-center justify-between text-[11px] font-mono shrink-0 select-none">
            <span>10:42</span>
            <div className="w-24 h-4 bg-black rounded-full border border-neutral-800 flex items-center justify-end pr-2">
              <div className="w-2 h-2 rounded-full bg-neutral-700" />
            </div>
            <div className="flex items-center gap-1.5 text-neutral-200">
              <Wifi className="w-3 h-3" />
              <Signal className="w-3 h-3" />
              <Battery className="w-3.5 h-3.5" />
            </div>
          </div>

          <MagnumAppShell
            darkTheme={darkTheme}
            isWideLayout={deviceSize === 'tablet'}
            role={role}
            inCrmArea={inCrmArea}
            storeRoute={storeRoute}
            portalRoute={portalRoute}
            crmMode={crmMode}
            loginPreset={loginPreset}
            onAuthUserChange={setAuthUser}
            onChangeRole={setRole}
            onChangeInCrmArea={setInCrmArea}
            onChangeStoreRoute={setStoreRoute}
            onChangePortalRoute={setPortalRoute}
            onChangeCrmMode={setCrmMode}
          />

          {/* Android Navigation Bar */}
          <div className="bg-[#06101D] px-10 py-2.5 flex items-center justify-between border-t border-white/10 shrink-0 select-none">
            <button
              onClick={handleEmulatorBack}
              className="p-1.5 rounded-full hover:bg-white/10 text-neutral-400 hover:text-white transition-colors"
              title="Android Back"
            >
              <Triangle className="w-3.5 h-3.5 -rotate-90 fill-current" />
            </button>
            <button
              onClick={() => {
                setInCrmArea(false);
                setStoreRoute('home');
              }}
              className="p-1.5 rounded-full hover:bg-white/10 text-neutral-400 hover:text-white transition-colors"
              title="Android Home"
            >
              <Circle className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setInCrmArea((v) => !v)}
              className="p-1.5 rounded-full hover:bg-white/10 text-neutral-400 hover:text-white transition-colors"
              title="Switch Store / CRM"
            >
              <Square className="w-3 h-3" />
            </button>
          </div>
        </div>

        <div className="relative z-10 flex flex-col items-center gap-1.5">
          {(() => {
            const dockMap: Record<string, GlassDockItem> = {
              'dock-store': {
                id: 'dock-store',
                label: 'Storefront',
                icon: <Store className="w-4 h-4" />,
                gradient: 'linear-gradient(155deg, #0058A3, #003566)',
                active: !inCrmArea,
                onClick: () => {
                  setInCrmArea(false);
                  setStoreRoute('home');
                },
              },
              'dock-portal': {
                id: 'dock-portal',
                label: 'Portal Pelanggan',
                icon: <User className="w-4 h-4" />,
                gradient: 'linear-gradient(155deg, #60a5fa, #2563eb)',
                active: inCrmArea && role === 'customer',
                onClick: () => {
                  if (authUser?.role === 'customer') {
                    setRole('customer');
                    setInCrmArea(true);
                    setPortalRoute('portal_home');
                  } else {
                    setRole('guest');
                    setInCrmArea(true);
                    setLoginPreset({ identifier: 'pelanggan@gmail.com', nonce: Date.now() });
                  }
                },
              },
              'dock-complaint': {
                id: 'dock-complaint',
                label: 'Pengaduan',
                icon: <Headphones className="w-4 h-4" />,
                gradient: 'linear-gradient(155deg, #FFDB00, #CA8A04)',
                active: inCrmArea && role === 'customer' && portalRoute === 'portal_help',
                onClick: () => {
                  if (authUser?.role === 'customer') {
                    setRole('customer');
                    setInCrmArea(true);
                    setPortalRoute('portal_help');
                  } else {
                    setRole('guest');
                    setInCrmArea(true);
                    setLoginPreset({ identifier: 'pelanggan@gmail.com', nonce: Date.now() });
                  }
                },
              },
              'dock-b2b': {
                id: 'dock-b2b',
                label: 'CRM B2B',
                icon: <Building2 className="w-4 h-4" />,
                gradient: 'linear-gradient(155deg, #34d399, #059669)',
                active: (role === 'staff' || role === 'admin') && crmMode === 'B2B',
                onClick: () => {
                  if (authUser?.role === 'staff' || authUser?.role === 'admin') {
                    setRole(authUser.role);
                    setInCrmArea(true);
                    setCrmMode('B2B');
                  } else {
                    setRole('guest');
                    setInCrmArea(true);
                    setCrmMode('B2B');
                    setLoginPreset({ identifier: 'A', nonce: Date.now() });
                  }
                },
              },
              'dock-b2c': {
                id: 'dock-b2c',
                label: 'CRM B2C',
                icon: <Shield className="w-4 h-4" />,
                gradient: 'linear-gradient(155deg, #38bdf8, #0284c7)',
                active: (role === 'staff' || role === 'admin') && crmMode === 'B2C',
                onClick: () => {
                  if (authUser?.role === 'staff' || authUser?.role === 'admin') {
                    setRole(authUser.role);
                    setInCrmArea(true);
                    setCrmMode('B2C');
                  } else {
                    setRole('guest');
                    setInCrmArea(true);
                    setCrmMode('B2C');
                    setLoginPreset({ identifier: 'A', nonce: Date.now() });
                  }
                },
              },
            };
            const orderedDockItems = dockOrder
              .map((id) => dockMap[id])
              .filter((item): item is GlassDockItem => Boolean(item));
            return (
              <GlassDock
                ariaLabel="Launcher Cepat IKEA Indonesia & CRM"
                items={orderedDockItems}
                onSwapIndices={handleSwapDockIndices}
              />
            );
          })()}
          <span className="text-[10px] text-[#FFDB00]/75">
            Geser ikon di dock ke kiri/kanan untuk menukar urutan
          </span>
        </div>
      </section>
    </div>
  );
}
