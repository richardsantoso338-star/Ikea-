import React, { useState } from 'react';
import {
  Smartphone,
  Globe,
  Moon,
  Sun,
} from 'lucide-react';
import AndroidEmulator from './components/AndroidEmulator';
import GithubSyncFooter from './components/GithubSyncFooter';
import {
  GlassIndicatorContainer,
  useLiquidGlassPointerSheen,
  useShaderTapRipple,
} from './components/LiquidGlass';

export default function App() {
  const [activeTab, setActiveTab] = useState<'emulator' | 'web'>('emulator');
  const [darkTheme, setDarkTheme] = useState(true);

  useLiquidGlassPointerSheen();
  useShaderTapRipple();

  return (
    <div
      data-glass-scheme="dark"
      className="h-dvh bg-[#06101D] text-neutral-100 flex flex-col font-sans overflow-hidden"
    >
      {/* Top Header */}
      <header className="glass-surface glass-surface--clear glass-sheen border-b border-[#1A2F4C] px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0 z-50">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0058A3] to-[#003B73] border border-[#FFDB00]/60 flex items-center justify-center shadow-lg shadow-[#0058A3]/30 text-[#FFDB00]">
            <Smartphone className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm sm:text-base font-bold tracking-tight text-white">
                IKEA Indonesia SimpleCRM
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#0058A3]/30 text-[#FFDB00] border border-[#FFDB00]/40">
                Storefront & CRM
              </span>
            </div>
            <p className="text-[11px] text-neutral-400">
              Storefront • Customer Portal • CRM B2B & B2C
            </p>
          </div>
        </div>

        {/* Tab Navigation (Emulator & Web App Penuh only) */}
        <div className="flex items-center gap-1.5">
          <GlassIndicatorContainer
            activeKey={activeTab}
            onSelectKey={(key) => setActiveTab(key as 'emulator' | 'web')}
            role="tablist"
            ariaLabel="Navigasi Utama"
            refract
            className="glass-segmented flex items-center gap-1 p-1 rounded-xl overflow-x-auto"
          >
            <button
              data-glass-key="emulator"
              role="tab"
              aria-selected={activeTab === 'emulator'}
              onClick={() => setActiveTab('emulator')}
              className={`glass-segmented__option px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === 'emulator'
                  ? 'text-[#FFDB00] font-bold'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              Emulator Android
            </button>
            <button
              data-glass-key="web"
              role="tab"
              aria-selected={activeTab === 'web'}
              onClick={() => setActiveTab('web')}
              className={`glass-segmented__option px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === 'web'
                  ? 'text-[#FFDB00] font-bold'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              Web App Penuh
            </button>
          </GlassIndicatorContainer>

          {activeTab === 'web' && (
            <button
              onClick={() => setDarkTheme((d) => !d)}
              className="glass-btn p-2 rounded-xl text-[#FFDB00]"
              title="Toggle Dark / Light Theme"
              aria-label="Toggle Dark / Light Theme"
            >
              {darkTheme ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          )}
        </div>
      </header>

      {/* Main Body */}
      <main className="flex-1 min-h-0 flex overflow-hidden">
        <AndroidEmulator
          fullWebMode={activeTab === 'web'}
          darkTheme={darkTheme}
          onToggleDarkTheme={() => setDarkTheme((d) => !d)}
        />
      </main>
      <GithubSyncFooter />
    </div>
  );
}
