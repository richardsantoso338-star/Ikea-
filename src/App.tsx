import React, { useEffect, useState, useMemo } from 'react';
import {
  FolderTree,
  FileText,
  Search,
  Copy,
  Check,
  Download,
  Smartphone,
  Cpu,
  Database,
  ShieldCheck,
  ChevronRight,
  Layers3,
  Globe,
  Moon,
  Sun,
} from 'lucide-react';
import AndroidEmulator from './components/AndroidEmulator';
import GithubSyncFooter from './components/GithubSyncFooter';
import {
  GlassIndicatorContainer,
  GoldFleckBackdrop,
  useLiquidGlassPointerSheen,
  useShaderTapRipple,
} from './components/LiquidGlass';

interface CodeFile {
  path: string;
  name: string;
  extension: string;
  content: string;
}

export default function App() {
  const [files, setFiles] = useState<CodeFile[]>([]);
  const [loadingCodebase, setLoadingCodebase] = useState(false);
  const [selectedPath, setSelectedPath] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<
    'emulator' | 'web' | 'explorer' | 'architecture' | 'export'
  >('emulator');
  const [darkTheme, setDarkTheme] = useState(true);
  const [copied, setCopied] = useState(false);
  const [filterExt, setFilterExt] = useState<string>('all');

  useLiquidGlassPointerSheen();
  useShaderTapRipple();

  useEffect(() => {
    if ((activeTab === 'explorer' || activeTab === 'export') && files.length === 0 && !loadingCodebase) {
      setLoadingCodebase(true);
      import('./data/kotlinCodebase.json')
        .then((mod) => {
          const loaded = (mod.default || []) as CodeFile[];
          setFiles(loaded);
          setSelectedPath((curr) =>
            curr || loaded.find((f) => f.path.endsWith('PortalApp.kt'))?.path || loaded[0]?.path || ''
          );
        })
        .catch(() => {
          setFiles([]);
        })
        .finally(() => setLoadingCodebase(false));
    }
  }, [activeTab, files.length, loadingCodebase]);

  const selectedFile = useMemo(() => {
    return files.find((f) => f.path === selectedPath) || files[0];
  }, [files, selectedPath]);

  const filteredFiles = useMemo(() => {
    return files.filter((f) => {
      const matchesSearch =
        f.path.toLowerCase().includes(searchQuery.toLowerCase()) ||
        f.name.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesExt = filterExt === 'all' || f.extension === filterExt;
      return matchesSearch && matchesExt;
    });
  }, [files, searchQuery, filterExt]);

  const handleCopyCode = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadFile = (file: CodeFile) => {
    const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadAllBundle = () => {
    const allText = files
      .map(
        (f) =>
          `// ========================================\n// FILE: ${f.path}\n// ========================================\n\n${f.content}\n\n`
      )
      .join('\n');
    const blob = new Blob([allText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'IKEA_Indonesia_SimpleCRM_AllKotlinCode.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleOpenSourceFile = (targetPath: string) => {
    setSelectedPath(targetPath);
    setActiveTab('explorer');
  };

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
                Vercel + Compose
              </span>
            </div>
            <p className="text-[11px] text-neutral-400">
              Storefront • Customer Portal • CRM B2B & B2C
            </p>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-1.5">
          <GlassIndicatorContainer
            activeKey={activeTab}
            onSelectKey={(key) =>
              setActiveTab(key as 'emulator' | 'web' | 'explorer' | 'architecture' | 'export')
            }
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
            <button
              data-glass-key="explorer"
              role="tab"
              aria-selected={activeTab === 'explorer'}
              onClick={() => setActiveTab('explorer')}
              className={`glass-segmented__option px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === 'explorer'
                  ? 'text-[#FFDB00] font-bold'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <FolderTree className="w-3.5 h-3.5" />
              Kode Kotlin ({files.length || 48})
            </button>
            <button
              data-glass-key="architecture"
              role="tab"
              aria-selected={activeTab === 'architecture'}
              onClick={() => setActiveTab('architecture')}
              className={`glass-segmented__option px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === 'architecture'
                  ? 'text-[#FFDB00] font-bold'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              Arsitektur
            </button>
            <button
              data-glass-key="export"
              role="tab"
              aria-selected={activeTab === 'export'}
              onClick={() => setActiveTab('export')}
              className={`glass-segmented__option px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === 'export'
                  ? 'text-[#FFDB00] font-bold'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Download className="w-3.5 h-3.5" />
              Ekspor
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
        {(activeTab === 'emulator' || activeTab === 'web') && (
          <AndroidEmulator
            fullWebMode={activeTab === 'web'}
            darkTheme={darkTheme}
            onToggleDarkTheme={() => setDarkTheme((d) => !d)}
            onOpenSourceFile={handleOpenSourceFile}
          />
        )}

        {activeTab === 'explorer' && (
          <div className="flex-1 flex overflow-hidden">
            <aside className="w-80 bg-[#0A1526] border-r border-[#1A2F4C] flex flex-col">
              <div className="p-4 border-b border-[#1A2F4C] space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Cari file Kotlin / Gradle / XML..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-[#06101D] border border-[#1A2F4C] rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#FFDB00]"
                  />
                </div>
                <div className="flex gap-1 overflow-x-auto pb-1 text-[11px]">
                  {['all', 'kt', 'kts', 'xml'].map((ext) => (
                    <button
                      key={ext}
                      onClick={() => setFilterExt(ext)}
                      className={`px-2.5 py-1 rounded-md uppercase font-mono font-semibold transition-colors ${
                        filterExt === ext
                          ? 'bg-[#0058A3]/30 text-[#FFDB00] border border-[#FFDB00]/40'
                          : 'bg-[#10213A] text-neutral-400 hover:text-white'
                      }`}
                    >
                      {ext}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {filteredFiles.map((file) => {
                  const isSelected = file.path === selectedPath;
                  return (
                    <button
                      key={file.path}
                      onClick={() => setSelectedPath(file.path)}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center justify-between group transition-all ${
                        isSelected
                          ? 'bg-[#0058A3]/30 text-[#FFDB00] border border-[#FFDB00]/40 font-medium'
                          : 'text-neutral-300 hover:bg-[#10213A] hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 truncate">
                        <FileText
                          className={`w-4 h-4 flex-shrink-0 ${
                            isSelected ? 'text-[#FFDB00]' : 'text-neutral-500'
                          }`}
                        />
                        <span className="truncate font-mono">{file.path}</span>
                      </div>
                      <ChevronRight
                        className={`w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity ${
                          isSelected ? 'opacity-100 text-[#FFDB00]' : 'text-neutral-500'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </aside>

            <section className="flex-1 bg-[#06101D] flex flex-col overflow-hidden">
              {selectedFile ? (
                <>
                  <div className="bg-[#0A1526] border-b border-[#1A2F4C] px-6 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="px-2.5 py-1 rounded-md bg-[#0058A3]/30 text-[#FFDB00] font-mono text-xs font-bold border border-[#FFDB00]/40">
                        {selectedFile.extension.toUpperCase()}
                      </span>
                      <h2 className="text-sm font-mono font-semibold text-neutral-200">
                        {selectedFile.path}
                      </h2>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleCopyCode(selectedFile.content)}
                        className="px-3 py-1.5 rounded-lg bg-[#10213A] hover:bg-[#1A2F4C] text-neutral-200 text-xs font-semibold flex items-center gap-1.5 border border-[#1E3A5F] transition-all"
                      >
                        {copied ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-neutral-400" />
                        )}
                        {copied ? 'Tersalin!' : 'Salin Kode'}
                      </button>
                      <button
                        onClick={() => handleDownloadFile(selectedFile)}
                        className="px-3 py-1.5 rounded-lg bg-[#FFDB00] hover:bg-[#facc15] text-[#111111] text-xs font-bold flex items-center gap-1.5 shadow-md shadow-[#0058A3]/20 transition-all"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Unduh File
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 overflow-auto p-6 bg-[#050C17]">
                    <pre className="font-mono text-xs text-neutral-300 leading-relaxed overflow-x-auto">
                      <code>
                        {selectedFile.content.split('\n').map((line, idx) => (
                          <div key={idx} className="table-row hover:bg-white/[0.02]">
                            <span className="table-cell text-right pr-6 select-none text-neutral-600 text-[11px]">
                              {idx + 1}
                            </span>
                            <span className="table-cell whitespace-pre">{line}</span>
                          </div>
                        ))}
                      </code>
                    </pre>
                  </div>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center text-neutral-400 text-sm">
                  {loadingCodebase
                    ? 'Memuat 47 file sumber Kotlin & Jetpack Compose...'
                    : 'Pilih file di sebelah kiri untuk melihat kode sumber Kotlin & Jetpack Compose.'}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'architecture' && (
          <div className="relative flex-1 overflow-auto">
            <GoldFleckBackdrop darkTheme={true} />
            <div className="relative z-10 p-10 max-w-5xl mx-auto space-y-8">
              <div className="border-b border-[#1A2F4C] pb-6">
                <h2 className="text-2xl font-extrabold text-white">
                  Arsitektur Web Vercel & Android Jetpack Compose
                </h2>
                <p className="text-sm text-neutral-400 mt-1">
                  Proyek ini siap di-deploy ke Vercel (`vercel.json` + Vite build) sekaligus menyimpan 48 file sumber Android Kotlin, Jetpack Compose & AGSL Shaders.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="glass-card glass-card--interactive glass-sheen holo-foil p-6 rounded-2xl border border-[#1A2F4C] space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-[#0058A3]/30 text-[#FFDB00] flex items-center justify-center">
                    <Layers3 className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-white">Storefront & CRM B2B / B2C</h3>
                  <p className="text-xs text-neutral-400 leading-relaxed">
                    Mendukung tambah klien B2B multi-PIC, draft otomatis, konversi prospek ke customer resmi, serta manajemen pelanggan B2C lengkap dengan pemberian badge Bronze, Silver, dan Gold.
                  </p>
                </div>

                <div className="glass-card glass-card--interactive glass-sheen holo-foil p-6 rounded-2xl border border-[#1A2F4C] space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center">
                    <Database className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-white">Sinkronisasi localStorage & Room DB</h3>
                  <p className="text-xs text-neutral-400 leading-relaxed">
                    Versi web menyimpan seluruh state secara persisten di browser via localStorage sehingga siap dijalankan di Vercel tanpa server database eksternal.
                  </p>
                </div>

                <div className="glass-card glass-card--interactive glass-sheen holo-foil p-6 rounded-2xl border border-[#1A2F4C] space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-white">Liquid Glass & AGSL Shader Effects</h3>
                  <p className="text-xs text-neutral-400 leading-relaxed">
                    Menggunakan efek kaca refraktif + chromatic drag, tap ripple ringan, foil holografik, swipe & swap ikon tab/dock, serta latar bercak emas adaptif tema.
                  </p>
                </div>

                <div className="glass-card glass-card--interactive glass-sheen holo-foil p-6 rounded-2xl border border-[#1A2F4C] space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-500/20 text-purple-400 flex items-center justify-center">
                    <Cpu className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-white">Kode Sumber Kotlin + AGSL Lengkap</h3>
                  <p className="text-xs text-neutral-400 leading-relaxed">
                    Seluruh 48 file Kotlin, Jetpack Compose, AGSL `RuntimeShader`, Room DAO, dan Gradle Kotlin DSL (`build.gradle.kts`) tersedia di tab Kode Kotlin.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'export' && (
          <div className="relative flex-1 p-10 flex items-center justify-center overflow-auto">
            <GoldFleckBackdrop darkTheme={true} />
            <div className="relative z-10 glass-card glass-sheen holo-foil max-w-xl w-full border border-[#0058A3]/50 rounded-3xl p-8 space-y-6 text-center shadow-2xl">
              <div className="w-16 h-16 bg-[#0058A3]/30 rounded-2xl flex items-center justify-center mx-auto text-[#FFDB00] border border-[#FFDB00]/40">
                <Download className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-extrabold text-white">
                  Unduh Seluruh Kode Kotlin & Compose
                </h3>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  Unduh seluruh {files.length || 48} file sumber Kotlin, AGSL Shader Effects, Gradle (`build.gradle.kts`), Manifest, XML Resources, dan ViewModels dalam satu bundel teks terpadu.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
                <button
                  disabled={loadingCodebase || files.length === 0}
                  onClick={handleDownloadAllBundle}
                  className="glass-btn glass-btn--prominent px-6 py-3 rounded-xl text-xs disabled:opacity-50"
                >
                  <Download className="w-4 h-4" />
                  {loadingCodebase ? 'Memuat Kode...' : 'Unduh Bundel Kode (`.txt`)'}
                </button>
                <button
                  onClick={() => setActiveTab('explorer')}
                  className="glass-btn px-6 py-3 rounded-xl text-neutral-200 text-xs"
                >
                  <FolderTree className="w-4 h-4" />
                  Buka Explorer File
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
      <GithubSyncFooter />
    </div>
  );
}
