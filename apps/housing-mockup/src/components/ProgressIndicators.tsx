import React from 'react';

export type ProgressTone = 'brand' | 'success' | 'warning' | 'danger' | 'neutral';

const TONE_HEX: Record<ProgressTone, { stroke: string; text: string; bar: string; track: string }> = {
  brand: {
    stroke: '#c8102e',
    text: 'text-[#c8102e]',
    bar: 'bg-[#c8102e]',
    track: 'bg-red-100'
  },
  success: {
    stroke: '#059669',
    text: 'text-emerald-800',
    bar: 'bg-emerald-600',
    track: 'bg-emerald-100'
  },
  warning: {
    stroke: '#d97706',
    text: 'text-amber-900',
    bar: 'bg-amber-600',
    track: 'bg-amber-100'
  },
  danger: {
    stroke: '#c2410c',
    text: 'text-orange-800',
    bar: 'bg-orange-700',
    track: 'bg-orange-100'
  },
  neutral: {
    stroke: '#334155',
    text: 'text-slate-900',
    bar: 'bg-slate-800',
    track: 'bg-slate-200'
  }
};

export interface ProgressRingProps {
  value: number;
  max?: number;
  size?: number;
  strokeWidth?: number;
  tone?: ProgressTone;
  label: string;
  centerLabel?: string;
  subLabel?: string;
}

/**
 * Circular Determinate Progress Ring:
 * Use for percentages, compatibility rates, compliance gauges, and weighted allocation scores.
 */
export const ProgressRing: React.FC<ProgressRingProps> = ({
  value,
  max = 100,
  size = 64,
  strokeWidth = 6,
  tone = 'brand',
  label,
  centerLabel,
  subLabel
}) => {
  const safeMax = Math.max(1, max);
  const clamped = Math.max(0, Math.min(safeMax, value));
  const pct = Math.round((clamped / safeMax) * 100);
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (pct / 100) * c;
  const palette = TONE_HEX[tone];

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      role="progressbar"
      aria-label={label}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={palette.stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 400ms ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none text-center">
        <span className={`font-bold tabular-nums ${size >= 72 ? 'text-sm' : 'text-xs'} ${palette.text}`}>
          {centerLabel ?? `${pct}%`}
        </span>
        {subLabel && <span className="text-[10px] font-semibold text-slate-600 mt-0.5">{subLabel}</span>}
      </div>
    </div>
  );
};

export interface ProgressBarProps {
  value: number;
  max?: number;
  label: string;
  valueLabel?: string;
  tone?: ProgressTone;
  heightClass?: string;
  showHeader?: boolean;
}

/**
 * Linear Determinate Progress Bar:
 * Use for quota consumption, capacity ratios, multi-step workflow progression, and score components.
 */
export const ProgressBar: React.FC<ProgressBarProps> = ({
  value,
  max = 100,
  label,
  valueLabel,
  tone = 'brand',
  heightClass = 'h-2',
  showHeader = false
}) => {
  const safeMax = Math.max(1, max);
  const pct = Math.max(0, Math.min(100, Math.round((value / safeMax) * 100)));
  const palette = TONE_HEX[tone];

  return (
    <div className="w-full space-y-1">
      {showHeader && (
        <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
          <span className="text-slate-700 font-medium">{label}</span>
          <span className={`font-bold ${palette.text}`}>{valueLabel ?? `${pct}%`}</span>
        </div>
      )}
      <div
        className={`w-full ${heightClass} rounded-full bg-slate-200 overflow-hidden`}
        role="progressbar"
        aria-label={label}
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`h-full rounded-full transition-all duration-300 ${palette.bar}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};

export interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  tone?: 'brand' | 'white' | 'slate';
  label?: string;
}

/**
 * Indeterminate Spinner:
 * Use strictly for active async operations, WebGL scene initialization, or AI parsing state.
 */
export const Spinner: React.FC<SpinnerProps> = ({
  size = 'md',
  tone = 'brand',
  label
}) => {
  const dim = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-8 h-8' : 'w-5 h-5';
  const strokeColor =
    tone === 'white' ? 'text-white' : tone === 'slate' ? 'text-slate-700' : 'text-[#c8102e]';

  return (
    <span role="status" aria-live="polite" className="inline-flex items-center gap-2">
      <svg
        className={`animate-spin motion-reduce:animate-none shrink-0 ${dim} ${strokeColor}`}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.22" strokeWidth="3" />
        <path
          d="M21 12a9 9 0 0 0-9-9"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
      {label && <span className="text-sm font-medium text-slate-700">{label}</span>}
    </span>
  );
};
