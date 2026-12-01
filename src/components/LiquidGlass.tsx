import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const SVG_NS = 'http://www.w3.org/2000/svg';
const MAP_CACHE_SIZE = 48;
const mapCache = new Map<string, string>();
let filterUid = 0;
let sharedDefs: SVGDefsElement | null = null;

const GLASS_FX_STORAGE_KEY = 'ikea_liquid_glass_fx_v1';
const GLASS_FX_EVENT = 'ikea-glass-fx-change';

export interface LiquidGlassFxConfig {
  refractionEnabled: boolean;
  blurPx: number;
  refractionStrength: number;
  chroma: number;
}

export const DEFAULT_GLASS_FX: LiquidGlassFxConfig = {
  refractionEnabled: true,
  blurPx: 8,
  refractionStrength: 28,
  chroma: 0.4,
};

export function loadLiquidGlassFx(): LiquidGlassFxConfig {
  if (typeof window === 'undefined') return DEFAULT_GLASS_FX;
  try {
    const raw = window.localStorage.getItem(GLASS_FX_STORAGE_KEY);
    if (!raw) return DEFAULT_GLASS_FX;
    const parsed = JSON.parse(raw) as Partial<LiquidGlassFxConfig>;
    return {
      refractionEnabled:
        typeof parsed.refractionEnabled === 'boolean'
          ? parsed.refractionEnabled
          : DEFAULT_GLASS_FX.refractionEnabled,
      blurPx:
        typeof parsed.blurPx === 'number'
          ? Math.min(28, Math.max(4, parsed.blurPx))
          : DEFAULT_GLASS_FX.blurPx,
      refractionStrength:
        typeof parsed.refractionStrength === 'number'
          ? Math.min(80, Math.max(0, parsed.refractionStrength))
          : DEFAULT_GLASS_FX.refractionStrength,
      chroma:
        typeof parsed.chroma === 'number'
          ? Math.min(1, Math.max(0, parsed.chroma))
          : DEFAULT_GLASS_FX.chroma,
    };
  } catch {
    return DEFAULT_GLASS_FX;
  }
}

export function applyLiquidGlassFxToRoot(cfg: LiquidGlassFxConfig) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.glassRefract = cfg.refractionEnabled ? 'on' : 'off';
  root.style.setProperty('--glass-blur-fallback', `${cfg.blurPx}px`);
  root.style.setProperty('--glass-refraction', String(cfg.refractionStrength));
  root.style.setProperty('--glass-chroma', String(cfg.chroma));
}

export function useLiquidGlassConfig() {
  const [config, setConfig] = useState<LiquidGlassFxConfig>(() => {
    const loaded = loadLiquidGlassFx();
    applyLiquidGlassFxToRoot(loaded);
    return loaded;
  });

  useEffect(() => {
    applyLiquidGlassFxToRoot(config);
    try {
      window.localStorage.setItem(GLASS_FX_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // ignore storage quota errors
    }
    window.dispatchEvent(new CustomEvent(GLASS_FX_EVENT, { detail: config }));
  }, [config]);

  useEffect(() => {
    const onExternalUpdate = (e: Event) => {
      const detail = (e as CustomEvent<LiquidGlassFxConfig>).detail;
      if (!detail) return;
      setConfig((prev) =>
        prev.refractionEnabled === detail.refractionEnabled &&
        prev.blurPx === detail.blurPx &&
        prev.refractionStrength === detail.refractionStrength &&
        prev.chroma === detail.chroma
          ? prev
          : detail
      );
    };
    window.addEventListener(GLASS_FX_EVENT, onExternalUpdate);
    return () => window.removeEventListener(GLASS_FX_EVENT, onExternalUpdate);
  }, []);

  const updateConfig = useCallback((patch: Partial<LiquidGlassFxConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetConfig = useCallback(() => {
    setConfig(DEFAULT_GLASS_FX);
  }, []);

  return { config, updateConfig, resetConfig };
}

function isRefractionSupported(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  if (document.documentElement.dataset.glassRefract === 'off') return false;

  const navAny = navigator as Navigator & {
    userAgentData?: { brands?: Array<{ brand: string }> };
  };
  const brands = navAny.userAgentData?.brands;
  const isChromium = !!(
    (brands && brands.some((b) => b.brand === 'Chromium')) ||
    (/Chrome\//.test(navigator.userAgent) && 'chrome' in window)
  );
  if (!isChromium) return false;

  const blockers = [
    window.matchMedia('(prefers-reduced-transparency: reduce)'),
    window.matchMedia('(forced-colors: active)'),
    window.matchMedia('(prefers-contrast: more)'),
  ];
  if (blockers.some((m) => m.matches)) return false;

  const coarse = window.matchMedia('(pointer: coarse)');
  if (coarse.matches && document.documentElement.dataset.glassRefract !== 'always') {
    return false;
  }
  return true;
}

function getSharedSvgDefs(): SVGDefsElement {
  if (sharedDefs && sharedDefs.isConnected) return sharedDefs;
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
  sharedDefs = document.createElementNS(SVG_NS, 'defs');
  svg.appendChild(sharedDefs);
  document.body.appendChild(svg);
  return sharedDefs;
}

function buildDisplacementMap(w: number, h: number, r: number, bezel: number): string {
  // Quantize to 8px buckets & compute at 35% resolution (~8x fewer pixels, higher cache hits)
  const qw = Math.max(16, Math.round(w / 8) * 8);
  const qh = Math.max(16, Math.round(h / 8) * 8);
  const mw = Math.max(14, Math.round(qw * 0.35));
  const mh = Math.max(14, Math.round(qh * 0.35));
  const mr = Math.round(r * 0.35);
  const mb = Math.max(1, Math.round(bezel * 0.35));

  const key = `${mw}x${mh}r${mr}b${mb}`;
  const cached = mapCache.get(key);
  if (cached) {
    mapCache.delete(key);
    mapCache.set(key, cached);
    return cached;
  }

  const canvas = document.createElement('canvas');
  canvas.width = mw;
  canvas.height = mh;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const img = ctx.createImageData(mw, mh);
  const d = img.data;
  const hw = mw / 2;
  const hh = mh / 2;

  for (let y = 0; y < mh; y++) {
    for (let x = 0; x < mw; x++) {
      const px = x + 0.5 - hw;
      const py = y + 0.5 - hh;
      const qx = Math.abs(px) - (hw - mr);
      const qy = Math.abs(py) - (hh - mr);
      let dist: number;
      let nx = 0;
      let ny = 0;

      if (qx > 0 && qy > 0) {
        const l = Math.hypot(qx, qy);
        dist = mr - l;
        nx = (qx / l) * Math.sign(px);
        ny = (qy / l) * Math.sign(py);
      } else {
        dist = mr - Math.max(qx, qy);
        if (qx > qy) nx = Math.sign(px);
        else ny = Math.sign(py);
      }

      let mag = 0;
      if (dist > 0 && dist < mb) {
        const t = 1 - dist / mb;
        mag = t * t;
      }

      const i = (y * mw + x) * 4;
      d[i] = 128 - nx * mag * 127;
      d[i + 1] = 128 - ny * mag * 127;
      d[i + 2] = 128;
      d[i + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const url = canvas.toDataURL();
  mapCache.set(key, url);
  if (mapCache.size > MAP_CACHE_SIZE) {
    const firstKey = mapCache.keys().next().value;
    if (firstKey) mapCache.delete(firstKey);
  }
  return url;
}

/**
 * Feeds pointer coordinates (--glass-mx, --glass-my) to .glass-sheen, .glass-btn,
 * and .glass-card--interactive via one passive delegated listener.
 */
export function useLiquidGlassPointerSheen() {
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    let rafId = 0;
    let pendingTarget: HTMLElement | null = null;
    let lastX = 0;
    let lastY = 0;
    let rectCache = new WeakMap<HTMLElement, DOMRect>();

    const invalidateRects = () => {
      rectCache = new WeakMap<HTMLElement, DOMRect>();
    };

    const flush = () => {
      rafId = 0;
      const target = pendingTarget;
      pendingTarget = null;
      if (!target || !target.isConnected) return;
      let r = rectCache.get(target);
      if (!r) {
        r = target.getBoundingClientRect();
        rectCache.set(target, r);
      }
      target.style.setProperty('--glass-mx', `${lastX - r.left}px`);
      target.style.setProperty('--glass-my', `${lastY - r.top}px`);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const target =
        e.target instanceof Element
          ? e.target.closest('.glass-sheen, .glass-btn, .glass-card--interactive, .holo-foil')
          : null;
      if (!(target instanceof HTMLElement)) return;
      pendingTarget = target;
      lastX = e.clientX;
      lastY = e.clientY;
      if (!rafId) {
        rafId = window.requestAnimationFrame(flush);
      }
    };

    document.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('scroll', invalidateRects, { passive: true, capture: true });
    window.addEventListener('resize', invalidateRects, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      document.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', invalidateRects, { capture: true });
      window.removeEventListener('resize', invalidateRects);
    };
  }, []);
}

/**
 * Lightweight AGSL ShaderRippleEffect / LiquidGlassRingEffect web equivalent:
 * Spawns a GPU-composited expanding liquid-gold ring on tap with zero animation loops.
 */
export function useShaderTapRipple() {
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

    const onPointerDown = (e: PointerEvent) => {
      if (reduced.matches || e.button !== 0) return;
      const rawTarget = e.target instanceof Element ? e.target : null;
      if (!rawTarget) return;
      const host = rawTarget.closest(
        '.glass-btn, .glass-tabs__tab, .glass-segmented__option, .glass-dock__icon-box, .glass-card--interactive'
      );
      if (!(host instanceof HTMLElement)) return;

      const rect = host.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      host.querySelector('.shader-ripple-ring')?.remove();
      host.classList.add('shader-ripple-host');
      const ring = document.createElement('span');
      ring.className = 'shader-ripple-ring';
      ring.setAttribute('aria-hidden', 'true');
      ring.style.left = `${e.clientX - rect.left}px`;
      ring.style.top = `${e.clientY - rect.top}px`;
      host.appendChild(ring);

      window.setTimeout(() => {
        ring.remove();
      }, 420);
    };

    document.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, []);
}

/**
 * Lightweight crisp backdrop overlay with fine luminous yellow glitter specks ("bercak gliter kuning").
 */
const YELLOW_GLITTER_SPECKS: ReadonlyArray<{
  x: number;
  y: number;
  s: number;
  r: number;
  o: number;
  kind: 'sparkle' | 'diamond' | 'dust' | 'glint';
}> = [
  { x: 6, y: 9, s: 0.85, r: 15, o: 0.92, kind: 'sparkle' },
  { x: 14, y: 18, s: 0.45, r: 0, o: 0.72, kind: 'dust' },
  { x: 23, y: 7, s: 0.7, r: 32, o: 0.85, kind: 'diamond' },
  { x: 31, y: 24, s: 0.35, r: 0, o: 0.6, kind: 'dust' },
  { x: 39, y: 12, s: 0.9, r: 0, o: 0.88, kind: 'glint' },
  { x: 48, y: 5, s: 0.4, r: 45, o: 0.68, kind: 'diamond' },
  { x: 56, y: 19, s: 0.75, r: 20, o: 0.9, kind: 'sparkle' },
  { x: 65, y: 9, s: 0.35, r: 0, o: 0.65, kind: 'dust' },
  { x: 74, y: 22, s: 0.65, r: -18, o: 0.82, kind: 'diamond' },
  { x: 83, y: 11, s: 0.95, r: 12, o: 0.94, kind: 'sparkle' },
  { x: 92, y: 17, s: 0.4, r: 0, o: 0.7, kind: 'dust' },
  { x: 9, y: 34, s: 0.6, r: 28, o: 0.78, kind: 'diamond' },
  { x: 19, y: 42, s: 0.9, r: 0, o: 0.9, kind: 'glint' },
  { x: 28, y: 31, s: 0.35, r: 0, o: 0.58, kind: 'dust' },
  { x: 37, y: 46, s: 0.75, r: -12, o: 0.86, kind: 'sparkle' },
  { x: 46, y: 35, s: 0.45, r: 0, o: 0.66, kind: 'dust' },
  { x: 54, y: 43, s: 0.65, r: 40, o: 0.8, kind: 'diamond' },
  { x: 63, y: 29, s: 0.85, r: 8, o: 0.92, kind: 'sparkle' },
  { x: 72, y: 39, s: 0.38, r: 0, o: 0.62, kind: 'dust' },
  { x: 81, y: 48, s: 0.7, r: -24, o: 0.84, kind: 'glint' },
  { x: 91, y: 34, s: 0.5, r: 18, o: 0.74, kind: 'diamond' },
  { x: 5, y: 58, s: 0.4, r: 0, o: 0.65, kind: 'dust' },
  { x: 15, y: 66, s: 0.8, r: 14, o: 0.9, kind: 'sparkle' },
  { x: 25, y: 56, s: 0.55, r: 35, o: 0.76, kind: 'diamond' },
  { x: 34, y: 68, s: 0.35, r: 0, o: 0.6, kind: 'dust' },
  { x: 43, y: 59, s: 0.9, r: 0, o: 0.88, kind: 'glint' },
  { x: 52, y: 71, s: 0.42, r: 0, o: 0.68, kind: 'dust' },
  { x: 61, y: 62, s: 0.72, r: -15, o: 0.85, kind: 'sparkle' },
  { x: 70, y: 54, s: 0.48, r: 22, o: 0.72, kind: 'diamond' },
  { x: 79, y: 69, s: 0.36, r: 0, o: 0.62, kind: 'dust' },
  { x: 88, y: 60, s: 0.85, r: 10, o: 0.92, kind: 'sparkle' },
  { x: 96, y: 67, s: 0.4, r: 0, o: 0.65, kind: 'dust' },
  { x: 11, y: 82, s: 0.65, r: 30, o: 0.82, kind: 'diamond' },
  { x: 21, y: 91, s: 0.38, r: 0, o: 0.6, kind: 'dust' },
  { x: 30, y: 79, s: 0.88, r: 0, o: 0.9, kind: 'glint' },
  { x: 40, y: 93, s: 0.45, r: 0, o: 0.7, kind: 'dust' },
  { x: 49, y: 84, s: 0.78, r: -20, o: 0.86, kind: 'sparkle' },
  { x: 58, y: 95, s: 0.35, r: 0, o: 0.58, kind: 'dust' },
  { x: 67, y: 81, s: 0.6, r: 42, o: 0.78, kind: 'diamond' },
  { x: 76, y: 92, s: 0.82, r: 16, o: 0.9, kind: 'sparkle' },
  { x: 86, y: 83, s: 0.42, r: 0, o: 0.68, kind: 'dust' },
  { x: 94, y: 91, s: 0.7, r: 0, o: 0.84, kind: 'glint' },
  { x: 3, y: 22, s: 0.34, r: 0, o: 0.55, kind: 'dust' },
  { x: 59, y: 3, s: 0.4, r: 0, o: 0.66, kind: 'dust' },
  { x: 97, y: 45, s: 0.35, r: 0, o: 0.6, kind: 'dust' },
  { x: 18, y: 74, s: 0.4, r: 0, o: 0.66, kind: 'dust' },
];

function buildGoldFlecksDataUri(darkTheme: boolean): string {
  const cLight = darkTheme ? '#FFFDE7' : '#FEF08A';
  const cMid = '#FFDB00';
  const cDeep = darkTheme ? '#FACC15' : '#EAB308';
  const nodes = YELLOW_GLITTER_SPECKS.map((f) => {
    const opacity = (darkTheme ? f.o : f.o * 0.82).toFixed(2);
    const shapeSvg =
      f.kind === 'sparkle'
        ? '<path d="M0,-1.55 Q0.18,-0.18 1.55,0 Q0.18,0.18 0,1.55 Q-0.18,0.18 -1.55,0 Q-0.18,-0.18 0,-1.55 Z" fill="url(#g)"/><circle cx="0" cy="0" r="0.34" fill="#FFFFFF" opacity="0.85"/>'
        : f.kind === 'glint'
        ? '<path d="M0,-1.25 L0.22,-0.22 L1.25,0 L0.22,0.22 L0,1.25 L-0.22,0.22 L-1.25,0 L-0.22,-0.22 Z" fill="url(#g)"/>'
        : f.kind === 'diamond'
        ? '<polygon points="0,-0.85 0.65,0 0,0.85 -0.65,0" fill="url(#g)"/>'
        : '<circle cx="0" cy="0" r="0.45" fill="url(#g)"/>';
    return `<g transform="translate(${f.x} ${f.y}) rotate(${f.r}) scale(${f.s})" opacity="${opacity}">${shapeSvg}</g>`;
  }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="g" cx="40%" cy="40%" r="65%"><stop offset="0%" stop-color="${cLight}"/><stop offset="55%" stop-color="${cMid}"/><stop offset="100%" stop-color="${cDeep}"/></radialGradient></defs>${nodes}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const GOLD_FLECKS_BG_DARK = buildGoldFlecksDataUri(true);
const GOLD_FLECKS_BG_LIGHT = buildGoldFlecksDataUri(false);

export const GoldFleckBackdrop = React.memo(function GoldFleckBackdrop({
  darkTheme = true,
  className = '',
}: {
  darkTheme?: boolean;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`ikea-theme-backdrop ${
        darkTheme ? 'ikea-theme-backdrop--dark' : 'ikea-theme-backdrop--light'
      } ${className}`}
    >
      <div
        className="ikea-gold-flecks-layer"
        style={{ backgroundImage: darkTheme ? GOLD_FLECKS_BG_DARK : GOLD_FLECKS_BG_LIGHT }}
      />
    </div>
  );
});

export interface RefractOptions {
  enabled?: boolean;
  strength?: number;
  bezel?: number;
  blur?: number;
  chroma?: number;
  saturate?: number;
}

/**
 * React-safe hook for Chromium SVG lens refraction (progressive enhancement).
 * Responds live to Control Center changes and cleans up SVG nodes on unmount.
 */
export function useLiquidRefractRef<T extends HTMLElement>(options?: RefractOptions) {
  const ref = useRef<T | null>(null);
  const enabled = options?.enabled ?? true;
  const strengthOpt = options?.strength;
  const bezelOpt = options?.bezel;
  const blurOpt = options?.blur;
  const chromaOpt = options?.chroma;
  const satOpt = options?.saturate;

  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;

    const filterId = `glass-refract-${++filterUid}`;
    const defs = getSharedSvgDefs();

    const filterEl = document.createElementNS(SVG_NS, 'filter');
    filterEl.setAttribute('id', filterId);
    filterEl.setAttribute('x', '0');
    filterEl.setAttribute('y', '0');
    filterEl.setAttribute('width', '1');
    filterEl.setAttribute('height', '1');
    filterEl.setAttribute('filterUnits', 'userSpaceOnUse');
    filterEl.setAttribute('color-interpolation-filters', 'sRGB');
    filterEl.innerHTML =
      '<feImage x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="map"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="map" xChannelSelector="R" yChannelSelector="G" result="disp"/>' +
      '<feColorMatrix in="disp" type="saturate" values="1.65"/>';
    defs.appendChild(filterEl);

    const feImg = filterEl.getElementsByTagName('feImage')[0];
    const feDisp = filterEl.getElementsByTagName('feDisplacementMap')[0];
    const feSat = filterEl.querySelector('[type="saturate"]');

    let timer = 0;
    let applied = false;

    const applyRefract = () => {
      if (!el.isConnected || !isRefractionSupported()) {
        el.style.removeProperty('backdrop-filter');
        el.style.removeProperty('-webkit-backdrop-filter');
        applied = false;
        return;
      }

      const cs = getComputedStyle(el);
      const strength = strengthOpt ?? (parseFloat(cs.getPropertyValue('--glass-refraction')) || 28);
      if (strength <= 0) {
        el.style.removeProperty('backdrop-filter');
        el.style.removeProperty('-webkit-backdrop-filter');
        applied = false;
        return;
      }

      const w = Math.round(el.offsetWidth);
      const h = Math.round(el.offsetHeight);
      if (!w || !h) return;

      const bezelRaw = bezelOpt ?? (parseFloat(cs.getPropertyValue('--glass-bezel')) || 20);
      const sat = satOpt ?? (parseFloat(cs.getPropertyValue('--glass-saturation')) || 165) / 100;

      const rawRadius = cs.borderTopLeftRadius || '0';
      const parsedR = parseFloat(rawRadius) || 0;
      const rPct = rawRadius.trim().endsWith('%')
        ? (parsedR / 100) * Math.min(w, h)
        : parsedR;
      const radius = Math.round(Math.min(rPct, w / 2, h / 2));
      const bezel = Math.max(1, Math.round(Math.min(bezelRaw, w / 2, h / 2)));

      filterEl.setAttribute('width', String(w));
      filterEl.setAttribute('height', String(h));
      feImg?.setAttribute('width', String(w));
      feImg?.setAttribute('height', String(h));
      feImg?.setAttribute('href', buildDisplacementMap(w, h, radius, bezel));

      feDisp?.setAttribute('scale', strength.toFixed(2));
      feSat?.setAttribute('values', String(sat));

      const urlVal = `url(#${filterId})`;
      el.style.setProperty('backdrop-filter', urlVal);
      el.style.setProperty('-webkit-backdrop-filter', urlVal);
      applied = true;
    };

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            if (applied) {
              const w = Math.round(el.offsetWidth);
              const h = Math.round(el.offsetHeight);
              if (w && h) {
                filterEl.setAttribute('width', String(w));
                filterEl.setAttribute('height', String(h));
                feImg?.setAttribute('width', String(w));
                feImg?.setAttribute('height', String(h));
              }
            }
            window.clearTimeout(timer);
            timer = window.setTimeout(applyRefract, applied ? 140 : 0);
          })
        : null;

    ro?.observe(el);
    window.addEventListener(GLASS_FX_EVENT, applyRefract);
    applyRefract();

    return () => {
      window.clearTimeout(timer);
      ro?.disconnect();
      window.removeEventListener(GLASS_FX_EVENT, applyRefract);
      filterEl.remove();
      el.style.removeProperty('backdrop-filter');
      el.style.removeProperty('-webkit-backdrop-filter');
    };
  }, [enabled, strengthOpt, bezelOpt, blurOpt, chromaOpt, satOpt]);

  return ref;
}

interface GlassIndicatorContainerProps {
  activeKey: string;
  onSelectKey?: (key: string) => void;
  orderSignature?: string;
  swapMode?: boolean;
  onSwapIndices?: (fromIndex: number, toIndex: number) => void;
  className?: string;
  role?: 'tablist' | 'radiogroup';
  ariaLabel?: string;
  refract?: boolean;
  children: React.ReactNode;
}

/**
 * Pure-React Liquid Glass container (TabBar / Segmented Control) that:
 * - Animates a spring-stretching .glass-indicator behind the active icon
 * - Lets users PRESS & DRAG / SWIPE horizontally across icons so the droplet
 *   follows their finger/cursor in real time and switches tabs cleanly!
 * - In `swapMode`, dragging/swiping an icon swaps its position directly with neighbor icons!
 * - Supports keyboard roving navigation (ArrowLeft/ArrowRight/Home/End).
 */
export function GlassIndicatorContainer({
  activeKey,
  onSelectKey,
  orderSignature = '',
  swapMode = false,
  onSwapIndices,
  className = '',
  role = 'tablist',
  ariaLabel,
  refract = false,
  children,
}: GlassIndicatorContainerProps) {
  const refractRef = useLiquidRefractRef<HTMLDivElement>(
    refract ? { enabled: true, bezel: 16, strength: 36 } : { enabled: false }
  );
  const indicatorRef = useRef<HTMLSpanElement | null>(null);
  const prevKeyRef = useRef<string>(activeKey);
  const stretchTimerRef = useRef<number>(0);

  const dragStateRef = useRef<{
    pointerId: number | null;
    startX: number;
    dragging: boolean;
    pillWidth: number;
    pillHeight: number;
    pillY: number;
    lastHoveredKey: string;
    suppressNextClick: boolean;
    swapDragIdx: number;
    swapDragKey: string | null;
  }>({
    pointerId: null,
    startX: 0,
    dragging: false,
    pillWidth: 0,
    pillHeight: 0,
    pillY: 0,
    lastHoveredKey: activeKey,
    suppressNextClick: false,
    swapDragIdx: -1,
    swapDragKey: null,
  });

  useLayoutEffect(() => {
    const container = refractRef.current;
    const indicator = indicatorRef.current;
    if (!container || !indicator) return;

    const placeIndicator = (animateStretch: boolean) => {
      if (dragStateRef.current.dragging) return;
      const activeEl =
        (activeKey
          ? (container.querySelector(
              `[data-glass-key="${CSS.escape(activeKey)}"]`
            ) as HTMLElement | null)
          : null) ||
        (container.querySelector(
          '[aria-selected="true"], [aria-checked="true"]'
        ) as HTMLElement | null);

      if (!activeEl) {
        indicator.style.setProperty('--glass-ind-w', '0px');
        indicator.style.setProperty('--glass-ind-h', '0px');
        return;
      }

      if (!animateStretch) {
        indicator.classList.add('is-instant');
      }

      indicator.style.setProperty('--glass-ind-x', `${activeEl.offsetLeft}px`);
      indicator.style.setProperty('--glass-ind-y', `${activeEl.offsetTop}px`);
      indicator.style.setProperty('--glass-ind-w', `${activeEl.offsetWidth}px`);
      indicator.style.setProperty('--glass-ind-h', `${activeEl.offsetHeight}px`);

      if (!animateStretch) {
        void indicator.offsetWidth;
        indicator.classList.remove('is-instant');
      } else {
        indicator.classList.add('is-stretching');
        window.clearTimeout(stretchTimerRef.current);
        stretchTimerRef.current = window.setTimeout(() => {
          indicator.classList.remove('is-stretching');
        }, 170);
      }
    };

    const changed = prevKeyRef.current !== activeKey;
    prevKeyRef.current = activeKey;
    placeIndicator(changed);

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => placeIndicator(false))
        : null;
    ro?.observe(container);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => placeIndicator(false));
    }

    return () => {
      window.clearTimeout(stretchTimerRef.current);
      ro?.disconnect();
    };
  }, [activeKey, orderSignature, refractRef]);

  const getTabItems = (container: HTMLElement) =>
    Array.from(container.querySelectorAll<HTMLElement>('[data-glass-key]'));

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if (!onSelectKey && !(swapMode && onSwapIndices)) return;
    const container = refractRef.current;
    if (!container) return;
    const items = getTabItems(container);
    if (items.length < 2) return;

    const hitEl =
      e.target instanceof Element
        ? (e.target.closest('[data-glass-key]') as HTMLElement | null)
        : null;
    const hitIdx = hitEl ? items.indexOf(hitEl) : -1;

    const currentItem =
      items.find((el) => el.dataset.glassKey === activeKey) || items[0];
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      dragging: false,
      pillWidth: currentItem.offsetWidth,
      pillHeight: currentItem.offsetHeight,
      pillY: currentItem.offsetTop,
      lastHoveredKey: activeKey,
      suppressNextClick: false,
      swapDragIdx: hitIdx,
      swapDragKey: hitEl?.dataset.glassKey || null,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (st.pointerId !== e.pointerId) return;
    const container = refractRef.current;
    const indicator = indicatorRef.current;
    if (!container || !indicator) return;

    const dx = Math.abs(e.clientX - st.startX);
    if (!st.dragging && dx < 6) return;

    if (!st.dragging) {
      st.dragging = true;
      st.suppressNextClick = true;
      indicator.classList.add('is-dragging');
      try {
        container.setPointerCapture(e.pointerId);
      } catch {
        // ignore if pointer capture unavailable
      }
      if (swapMode && st.swapDragIdx >= 0) {
        const items = getTabItems(container);
        items[st.swapDragIdx]?.classList.add('is-swap-active');
      }
    }

    const rect = container.getBoundingClientRect();
    const items = getTabItems(container);

    // Direct Swipe-to-Swap mode: drag icon left/right past neighbor center to swap positions
    if (swapMode && onSwapIndices && st.swapDragIdx >= 0 && items.length > 1) {
      const pointerLocalX = e.clientX - rect.left + container.scrollLeft;
      let targetIdx = st.swapDragIdx;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (pointerLocalX >= item.offsetLeft && pointerLocalX <= item.offsetLeft + item.offsetWidth) {
          targetIdx = i;
          break;
        }
      }
      if (targetIdx !== st.swapDragIdx) {
        const fromIdx = st.swapDragIdx;
        items.forEach((el) => el.classList.remove('is-swap-active'));
        st.swapDragIdx = targetIdx;
        onSwapIndices(fromIdx, targetIdx);
        window.requestAnimationFrame(() => {
          const freshItems = getTabItems(container);
          freshItems[targetIdx]?.classList.add('is-swap-active');
        });
      }
      const draggedItem = items[st.swapDragIdx] || items[0];
      if (draggedItem) {
        indicator.style.setProperty('--glass-ind-x', `${draggedItem.offsetLeft}px`);
        indicator.style.setProperty('--glass-ind-y', `${draggedItem.offsetTop}px`);
        indicator.style.setProperty('--glass-ind-w', `${draggedItem.offsetWidth}px`);
        indicator.style.setProperty('--glass-ind-h', `${draggedItem.offsetHeight}px`);
      }
      return;
    }

    if (!onSelectKey) return;

    const maxX = Math.max(4, container.clientWidth - st.pillWidth - 4);
    const localX = Math.min(
      maxX,
      Math.max(4, e.clientX - rect.left + container.scrollLeft - st.pillWidth / 2)
    );

    indicator.style.setProperty('--glass-ind-x', `${localX}px`);
    indicator.style.setProperty('--glass-ind-y', `${st.pillY}px`);
    indicator.style.setProperty('--glass-ind-w', `${st.pillWidth}px`);
    indicator.style.setProperty('--glass-ind-h', `${st.pillHeight}px`);

    const centerInContainer = localX + st.pillWidth / 2;
    let nearest: HTMLElement | null = null;
    let bestDist = Infinity;
    for (const item of items) {
      const itemCenter = item.offsetLeft + item.offsetWidth / 2;
      const dist = Math.abs(centerInContainer - itemCenter);
      if (dist < bestDist) {
        bestDist = dist;
        nearest = item;
      }
    }
    const nextKey = nearest?.dataset.glassKey;
    if (nextKey && nextKey !== st.lastHoveredKey) {
      st.lastHoveredKey = nextKey;
      onSelectKey(nextKey);
    }
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (st.pointerId !== e.pointerId) return;
    const container = refractRef.current;
    const indicator = indicatorRef.current;
    const wasDragging = st.dragging;
    st.pointerId = null;
    st.dragging = false;
    st.swapDragIdx = -1;
    st.swapDragKey = null;

    if (indicator) {
      indicator.classList.remove('is-dragging');
    }
    if (container) {
      getTabItems(container).forEach((el) => el.classList.remove('is-swap-active'));
    }
    if (container && wasDragging) {
      try {
        if (container.hasPointerCapture(e.pointerId)) {
          container.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
      const targetKey = swapMode ? activeKey : st.lastHoveredKey;
      const targetEl = container.querySelector<HTMLElement>(
        `[data-glass-key="${CSS.escape(targetKey)}"]`
      );
      if (targetEl && indicator) {
        indicator.style.setProperty('--glass-ind-x', `${targetEl.offsetLeft}px`);
        indicator.style.setProperty('--glass-ind-y', `${targetEl.offsetTop}px`);
        indicator.style.setProperty('--glass-ind-w', `${targetEl.offsetWidth}px`);
        indicator.style.setProperty('--glass-ind-h', `${targetEl.offsetHeight}px`);
      }
    }
    window.setTimeout(() => {
      dragStateRef.current.suppressNextClick = false;
    }, 50);
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragStateRef.current.suppressNextClick) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!onSelectKey) return;
    const container = refractRef.current;
    if (!container) return;
    const items = getTabItems(container);
    if (items.length === 0) return;
    const idx = Math.max(
      0,
      items.findIndex((el) => el.dataset.glassKey === activeKey)
    );
    let nextIdx = -1;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % items.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + items.length) % items.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = items.length - 1;
    if (nextIdx >= 0) {
      e.preventDefault();
      const target = items[nextIdx];
      const key = target.dataset.glassKey;
      if (key) {
        onSelectKey(key);
        target.focus();
      }
    }
  };

  return (
    <div
      ref={refractRef}
      role={role}
      aria-label={ariaLabel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onClickCapture={handleClickCapture}
      onKeyDown={handleKeyDown}
      className={`is-enhanced ${swapMode ? 'is-swap-mode' : ''} ${className}`}
    >
      <span ref={indicatorRef} className="glass-indicator" aria-hidden="true" />
      {children}
    </div>
  );
}

/**
 * Lens-swelling Liquid Glass Switch (matches glass-toggle.css).
 */
export function GlassToggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="glass-toggle"
    >
      <span className="glass-toggle__thumb" />
    </button>
  );
}

/**
 * Capsule lens-swelling Liquid Glass Range Slider (matches glass-slider.css).
 */
export function GlassSlider({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  suffix = '',
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (next: number) => void;
}) {
  const pct = ((value - min) / (max - min || 1)) * 100;
  return (
    <div className="glass-slider-wrap--panel space-y-1">
      <div className="flex items-center justify-between text-[11px] font-semibold">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id} className="font-mono text-[10px] opacity-80">
          {value}
          {suffix}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ '--glass-slider-pct': `${pct}%` } as React.CSSProperties}
        className="glass-slider"
      />
    </div>
  );
}

export interface GlassDockItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  gradient: string;
  active?: boolean;
  onClick: () => void;
}

/**
 * macOS/iPadOS style Liquid Glass Dock with proximity wave magnification
 * and direct drag/swipe-to-swap icon reordering!
 */
export function GlassDock({
  items,
  onSwapIndices,
  ariaLabel = 'Quick Dock',
}: {
  items: GlassDockItem[];
  onSwapIndices?: (fromIndex: number, toIndex: number) => void;
  ariaLabel?: string;
}) {
  const dockRef = useLiquidRefractRef<HTMLElement>({ bezel: 18, strength: 30 });
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const itemRectsRef = useRef<Array<{ left: number; right: number; center: number } | null> | null>(
    null
  );
  const dragRef = useRef<{
    pointerId: number | null;
    startX: number;
    draggingIdx: number;
    suppressClick: boolean;
  }>({
    pointerId: null,
    startX: 0,
    draggingIdx: -1,
    suppressClick: false,
  });

  const measureDockItems = useCallback(() => {
    itemRectsRef.current = itemRefs.current.map((el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, center: r.left + r.width / 2 };
    });
    return itemRectsRef.current;
  }, []);

  useEffect(() => {
    itemRectsRef.current = null;
  }, [items.length]);

  useEffect(() => {
    const clear = () => {
      itemRectsRef.current = null;
    };
    window.addEventListener('resize', clear, { passive: true });
    return () => window.removeEventListener('resize', clear);
  }, []);

  const handlePointerDownItem = (idx: number, e: React.PointerEvent<HTMLButtonElement>) => {
    if (!onSwapIndices || e.button !== 0) return;
    measureDockItems();
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      draggingIdx: idx,
      suppressClick: false,
    };
  };

  const magRafRef = useRef<number>(0);

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const dr = dragRef.current;
    if (onSwapIndices && dr.pointerId === e.pointerId && dr.draggingIdx >= 0) {
      const dx = e.clientX - dr.startX;
      if (Math.abs(dx) > 20) {
        dr.suppressClick = true;
        itemRefs.current[dr.draggingIdx]?.classList.add('is-swap-active');
        const rects = itemRectsRef.current || measureDockItems();
        for (let i = 0; i < items.length; i++) {
          const r = rects[i];
          if (!r) continue;
          if (e.clientX >= r.left && e.clientX <= r.right && i !== dr.draggingIdx) {
            const from = dr.draggingIdx;
            itemRefs.current[from]?.classList.remove('is-swap-active');
            dr.draggingIdx = i;
            dr.startX = e.clientX;
            itemRectsRef.current = null;
            onSwapIndices(from, i);
            break;
          }
        }
      }
    }

    if (e.pointerType === 'touch') return;
    const clientX = e.clientX;
    if (magRafRef.current) window.cancelAnimationFrame(magRafRef.current);
    magRafRef.current = window.requestAnimationFrame(() => {
      magRafRef.current = 0;
      const dock = dockRef.current;
      if (!dock) return;
      dock.classList.add('is-magnifying');
      const rects = itemRectsRef.current || measureDockItems();
      itemRefs.current.forEach((el, idx) => {
        const r = rects[idx];
        if (!el || !r) return;
        const k = Math.max(0, 1 - Math.abs(clientX - r.center) / 120);
        el.style.setProperty('--glass-dock-scale', (1 + k * 0.36).toFixed(3));
        el.style.setProperty('--glass-dock-lift', `${(-k * 7).toFixed(1)}px`);
      });
    });
  };

  const endDockDrag = () => {
    dragRef.current.pointerId = null;
    dragRef.current.draggingIdx = -1;
    itemRefs.current.forEach((el) => el?.classList.remove('is-swap-active'));
    window.setTimeout(() => {
      dragRef.current.suppressClick = false;
    }, 50);
  };

  const handlePointerLeave = () => {
    if (magRafRef.current) {
      window.cancelAnimationFrame(magRafRef.current);
      magRafRef.current = 0;
    }
    itemRectsRef.current = null;
    endDockDrag();
    const dock = dockRef.current;
    if (!dock) return;
    dock.classList.remove('is-magnifying');
    itemRefs.current.forEach((el) => {
      if (!el) return;
      el.style.removeProperty('--glass-dock-scale');
      el.style.removeProperty('--glass-dock-lift');
    });
  };

  return (
    <nav
      ref={dockRef}
      aria-label={ariaLabel}
      onPointerEnter={measureDockItems}
      onPointerMove={handlePointerMove}
      onPointerUp={endDockDrag}
      onPointerCancel={endDockDrag}
      onPointerLeave={handlePointerLeave}
      className="glass-dock"
    >
      {items.map((item, idx) => (
        <button
          key={item.id}
          ref={(el) => {
            itemRefs.current[idx] = el;
          }}
          type="button"
          onPointerDown={(e) => handlePointerDownItem(idx, e)}
          onClick={(e) => {
            if (dragRef.current.suppressClick) {
              e.preventDefault();
              return;
            }
            item.onClick();
          }}
          title={onSwapIndices ? `${item.label} (Geser kiri/kanan untuk tukar posisi)` : item.label}
          aria-label={item.label}
          className="glass-dock__item"
        >
          <span
            className="glass-dock__icon-box"
            style={{ '--glass-dock-icon': item.gradient } as React.CSSProperties}
          >
            {item.icon}
          </span>
          {item.active && <span className="glass-dock__dot" aria-hidden="true" />}
        </button>
      ))}
    </nav>
  );
}

/**
 * Horizontal swipe gesture helper for mobile/emulator tab switching.
 * Ignores swipes starting inside inputs, sliders, textareas, or scrollable rows.
 */
export function useHorizontalSwipeTabs(
  orderedKeys: readonly string[],
  activeKey: string,
  onChangeKey: (nextKey: string) => void
) {
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const onTouchStart = useCallback((e: React.TouchEvent<HTMLElement>) => {
    if (e.touches.length !== 1) return;
    const target = e.target as HTMLElement | null;
    if (
      target &&
      target.closest('input, textarea, select, [role="slider"], .overflow-x-auto')
    ) {
      swipeStartRef.current = null;
      return;
    }
    swipeStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  }, []);

  const onTouchEnd = useCallback(
    (e: React.TouchEvent<HTMLElement>) => {
      const start = swipeStartRef.current;
      swipeStartRef.current = null;
      if (!start || e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - start.x;
      const dy = e.changedTouches[0].clientY - start.y;
      if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      const idx = orderedKeys.indexOf(activeKey);
      if (idx === -1) return;
      if (dx < 0 && idx < orderedKeys.length - 1) {
        onChangeKey(orderedKeys[idx + 1]);
      } else if (dx > 0 && idx > 0) {
        onChangeKey(orderedKeys[idx - 1]);
      }
    },
    [orderedKeys, activeKey, onChangeKey]
  );

  return { onTouchStart, onTouchEnd };
}
