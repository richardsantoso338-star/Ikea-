import React, { useId } from 'react';
import { ThemeTokens } from '../types/crm';

/**
 * Interactive Tremor-inspired Chart Primitives (Apache-2.0 reference architecture)
 * Built cleanly on React 19 + GPU SVG for zero-lag mobile & desktop responsiveness.
 */

export interface ChartEmptyProps {
  t: ThemeTokens;
  message?: string;
}

export const ChartEmptyState = React.memo(function ChartEmptyState({
  t,
  message = 'Belum ada data tercatat pada periode ini.',
}: ChartEmptyProps) {
  return (
    <div
      className={`py-8 px-4 rounded-xl border border-dashed ${t.border} flex flex-col items-center justify-center text-center gap-1`}
    >
      <span className={`text-xs font-semibold ${t.textSec}`}>{message}</span>
      <span className="text-[10px] opacity-60">
        Data akan muncul otomatis saat transaksi, pelanggan, atau pengaduan bertambah.
      </span>
    </div>
  );
});

export interface SeriesDatum {
  label: string;
  value: number;
  secondaryValue?: number;
}

interface AreaChartProps {
  t: ThemeTokens;
  data: SeriesDatum[];
  selectedIndex: number | null;
  onSelectPoint: (index: number) => void;
  valueFormatter?: (v: number) => string;
  primaryColor?: string;
  gradientId?: string;
  height?: number;
}

export const TremorAreaChart = React.memo(function TremorAreaChart({
  t,
  data,
  selectedIndex,
  onSelectPoint,
  valueFormatter = (v) => String(v),
  primaryColor = '#0058A3',
  gradientId = 'tremorAreaIkea',
  height = 172,
}: AreaChartProps) {
  const uid = useId().replace(/:/g, '');
  const resolvedGradId = `${gradientId}-${uid}`;
  const hasAny = data.some((d) => d.value > 0);
  if (data.length === 0 || !hasAny) {
    return <ChartEmptyState t={t} />;
  }

  const w = 360;
  const h = height;
  const padL = 12;
  const padR = 12;
  const padT = 16;
  const padB = 26;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const maxVal = Math.max(1, ...data.map((d) => d.value));

  const coords = data.map((d, i) => {
    const x = data.length === 1 ? padL + plotW / 2 : padL + (i / (data.length - 1)) * plotW;
    const y = padT + plotH - (d.value / maxVal) * plotH;
    return { x, y, datum: d, idx: i };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  return (
    <div className="w-full select-none">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto overflow-visible">
        <defs>
          <linearGradient id={resolvedGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={primaryColor} stopOpacity="0.42" />
            <stop offset="100%" stopColor={primaryColor} stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0, 0.5, 1].map((frac) => {
          const gy = padT + plotH * frac;
          return (
            <line
              key={frac}
              x1={padL}
              y1={gy}
              x2={w - padR}
              y2={gy}
              stroke="currentColor"
              strokeOpacity="0.1"
              strokeDasharray="3 3"
            />
          );
        })}

        <path d={areaPath} fill={`url(#${resolvedGradId})`} />
        <path
          d={linePath}
          fill="none"
          stroke={primaryColor}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {coords.map((c) => {
          const isSel = selectedIndex === c.idx;
          return (
            <g
              key={c.idx}
              onClick={() => onSelectPoint(c.idx)}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label={`${c.datum.label}: ${valueFormatter(c.datum.value)}`}
            >
              <circle cx={c.x} cy={c.y} r="14" fill="transparent" />
              {isSel && (
                <circle
                  cx={c.x}
                  cy={c.y}
                  r="7"
                  fill={primaryColor}
                  fillOpacity="0.25"
                />
              )}
              <circle
                cx={c.x}
                cy={c.y}
                r={isSel ? 4.8 : 3.4}
                fill={isSel ? '#FFFFFF' : primaryColor}
                stroke={primaryColor}
                strokeWidth="2"
              />
              {(coords.length <= 7 || c.idx === 0 || c.idx === coords.length - 1 || isSel) && (
                <text
                  x={c.x}
                  y={h - 6}
                  textAnchor="middle"
                  fontSize="9"
                  fill="currentColor"
                  opacity={isSel ? 1 : 0.68}
                  fontWeight={isSel ? '700' : '500'}
                >
                  {c.datum.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
});

interface LineChartProps {
  t: ThemeTokens;
  data: SeriesDatum[];
  selectedIndex: number | null;
  onSelectPoint: (index: number) => void;
  primaryLabel: string;
  secondaryLabel?: string;
  primaryColor?: string;
  secondaryColor?: string;
  secondaryDashed?: boolean;
  valueFormatter?: (v: number) => string;
}

export const TremorLineChart = React.memo(function TremorLineChart({
  t,
  data,
  selectedIndex,
  onSelectPoint,
  primaryLabel,
  secondaryLabel,
  primaryColor = '#FFDB00',
  secondaryColor = '#38BDF8',
  secondaryDashed = false,
  valueFormatter = (v) => String(v),
}: LineChartProps) {
  const hasAny = data.some((d) => d.value > 0 || (d.secondaryValue ?? 0) > 0);
  if (data.length === 0 || !hasAny) {
    return <ChartEmptyState t={t} />;
  }

  const w = 360;
  const h = 166;
  const padL = 12;
  const padR = 12;
  const padT = 16;
  const padB = 26;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.value, d.secondaryValue ?? 0))
  );

  const toXY = (val: number, i: number) => ({
    x: data.length === 1 ? padL + plotW / 2 : padL + (i / (data.length - 1)) * plotW,
    y: padT + plotH - (val / maxVal) * plotH,
  });

  const pathPrimary = data
    .map((d, i) => {
      const p = toXY(d.value, i);
      return `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    })
    .join(' ');

  const hasSec = secondaryLabel && data.some((d) => typeof d.secondaryValue === 'number');
  const pathSecondary = hasSec
    ? data
        .map((d, i) => {
          const p = toXY(d.secondaryValue ?? 0, i);
          return `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
        })
        .join(' ')
    : '';

  return (
    <div className="space-y-2 select-none">
      <div className="flex flex-wrap items-center gap-3 text-[10px]">
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <span
            className="w-3 h-0.5 rounded-full"
            style={{ backgroundColor: primaryColor }}
          />
          {primaryLabel}
        </span>
        {hasSec && secondaryLabel && (
          <span className={`inline-flex items-center gap-1.5 ${t.textSec}`}>
            <span
              className="w-3 h-0.5 rounded-full"
              style={{
                backgroundColor: secondaryColor,
                opacity: secondaryDashed ? 0.75 : 1,
              }}
            />
            {secondaryLabel}
          </span>
        )}
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto overflow-visible">
        {[0, 0.5, 1].map((frac) => (
          <line
            key={frac}
            x1={padL}
            y1={padT + plotH * frac}
            x2={w - padR}
            y2={padT + plotH * frac}
            stroke="currentColor"
            strokeOpacity="0.1"
            strokeDasharray="3 3"
          />
        ))}

        {hasSec && (
          <path
            d={pathSecondary}
            fill="none"
            stroke={secondaryColor}
            strokeWidth="2"
            strokeDasharray={secondaryDashed ? '4 4' : undefined}
            strokeLinecap="round"
            strokeOpacity="0.85"
          />
        )}

        <path
          d={pathPrimary}
          fill="none"
          stroke={primaryColor}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {data.map((d, idx) => {
          const p = toXY(d.value, idx);
          const isSel = selectedIndex === idx;
          return (
            <g
              key={idx}
              onClick={() => onSelectPoint(idx)}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label={`${d.label}: ${valueFormatter(d.value)}`}
            >
              <circle cx={p.x} cy={p.y} r="14" fill="transparent" />
              {isSel && (
                <circle cx={p.x} cy={p.y} r="7" fill={primaryColor} fillOpacity="0.25" />
              )}
              <circle
                cx={p.x}
                cy={p.y}
                r={isSel ? 4.6 : 3.2}
                fill={isSel ? '#FFFFFF' : primaryColor}
                stroke={primaryColor}
                strokeWidth="2"
              />
              {(data.length <= 7 || idx === 0 || idx === data.length - 1 || isSel) && (
                <text
                  x={p.x}
                  y={h - 6}
                  textAnchor="middle"
                  fontSize="9"
                  fill="currentColor"
                  opacity={isSel ? 1 : 0.68}
                  fontWeight={isSel ? '700' : '500'}
                >
                  {d.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
});

interface BarChartProps {
  t: ThemeTokens;
  data: SeriesDatum[];
  selectedIndex: number | null;
  onSelectBar: (index: number) => void;
  primaryLabel?: string;
  secondaryLabel?: string;
  primaryColor?: string;
  secondaryColor?: string;
}

export const TremorBarChart = React.memo(function TremorBarChart({
  t,
  data,
  selectedIndex,
  onSelectBar,
  primaryLabel,
  secondaryLabel,
  primaryColor = '#0058A3',
  secondaryColor = '#64748B',
}: BarChartProps) {
  const hasAny = data.some((d) => d.value > 0 || (d.secondaryValue ?? 0) > 0);
  if (data.length === 0 || !hasAny) {
    return <ChartEmptyState t={t} />;
  }

  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.value, d.secondaryValue ?? 0))
  );
  const hasSec = Boolean(secondaryLabel);

  return (
    <div className="space-y-2.5 select-none">
      {(primaryLabel || secondaryLabel) && (
        <div className="flex flex-wrap items-center gap-3 text-[10px]">
          {primaryLabel && (
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: primaryColor }} />
              {primaryLabel}
            </span>
          )}
          {secondaryLabel && (
            <span className={`inline-flex items-center gap-1.5 ${t.textSec}`}>
              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: secondaryColor }} />
              {secondaryLabel}
            </span>
          )}
        </div>
      )}

      <div className="flex items-end gap-2 h-40 pt-4 pb-1 px-1 border-b border-white/10">
        {data.map((d, idx) => {
          const isSel = selectedIndex === idx;
          const pctPrimary = Math.max(d.value > 0 ? 8 : 2, Math.round((d.value / maxVal) * 100));
          const pctSec = hasSec
            ? Math.max((d.secondaryValue ?? 0) > 0 ? 8 : 2, Math.round(((d.secondaryValue ?? 0) / maxVal) * 100))
            : 0;

          return (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectBar(idx)}
              className={`flex-1 h-full flex flex-col justify-end items-center gap-1 group focus:outline-none rounded-lg px-0.5 transition-colors ${
                isSel ? 'bg-[#0058A3]/18' : 'hover:bg-white/[0.04]'
              }`}
              aria-label={`${d.label}: ${d.value}`}
            >
              <div className="w-full flex-1 flex items-end justify-center gap-1">
                <div
                  className="w-full max-w-[20px] rounded-t-md transition-all duration-200"
                  style={{
                    height: `${pctPrimary}%`,
                    backgroundColor: primaryColor,
                    opacity: selectedIndex === null || isSel ? 1 : 0.48,
                  }}
                />
                {hasSec && (
                  <div
                    className="w-full max-w-[14px] rounded-t-md transition-all duration-200"
                    style={{
                      height: `${pctSec}%`,
                      backgroundColor: secondaryColor,
                      opacity: selectedIndex === null || isSel ? 0.88 : 0.38,
                    }}
                  />
                )}
              </div>
              <span
                className={`text-[9px] truncate max-w-full ${
                  isSel ? `font-bold ${t.primary}` : t.textSec
                }`}
              >
                {d.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
});

export interface DonutSlice {
  key: string;
  label: string;
  value: number;
  color: string;
}

interface DonutChartProps {
  t: ThemeTokens;
  slices: DonutSlice[];
  centerLabel: string;
  centerValue: string;
  selectedKey: string | null;
  onSelectSlice: (key: string) => void;
}

export const TremorDonutChart = React.memo(function TremorDonutChart({
  t,
  slices,
  centerLabel,
  centerValue,
  selectedKey,
  onSelectSlice,
}: DonutChartProps) {
  const total = slices.reduce((s, x) => s + x.value, 0);
  if (slices.length === 0 || total === 0) {
    return <ChartEmptyState t={t} />;
  }

  const r = 46;
  const c = 2 * Math.PI * r;
  let cumulative = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-4">
      <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
          <circle
            cx="60"
            cy="60"
            r={r}
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.08"
            strokeWidth="15"
          />
          {slices.map((s) => {
            const len = (s.value / total) * c;
            const offset = -cumulative;
            cumulative += len;
            const isSel = selectedKey === s.key;
            return (
              <circle
                key={s.key}
                cx="60"
                cy="60"
                r={r}
                fill="none"
                stroke={s.color}
                strokeWidth={isSel ? 18 : 14}
                strokeDasharray={`${Math.max(0, len - 1.5)} ${c}`}
                strokeDashoffset={offset}
                strokeOpacity={selectedKey && !isSel ? 0.38 : 1}
                className="cursor-pointer transition-all duration-200"
                onClick={() => onSelectSlice(s.key)}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-2">
          <span className="text-sm font-extrabold font-mono tabular-nums">{centerValue}</span>
          <span className={`text-[9px] leading-tight ${t.textSec}`}>{centerLabel}</span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-1.5">
        {slices.map((s) => {
          const pct = Math.round((s.value / total) * 100);
          const isSel = selectedKey === s.key;
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => onSelectSlice(s.key)}
              className={`w-full px-2.5 py-1.5 rounded-xl border text-left flex items-center justify-between gap-2 text-[11px] transition-all ${
                isSel
                  ? 'border-[#0058A3] bg-[#0058A3]/15 font-bold'
                  : `${t.border} ${t.surfaceVar} hover:border-[#0058A3]/50`
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: s.color }}
                />
                <span className="truncate">{s.label}</span>
              </span>
              <span className="font-mono tabular-nums shrink-0">
                {s.value} <span className="opacity-65">({pct}%)</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
});
