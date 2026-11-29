import React from 'react';

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

export const DonutChart: React.FC<{
  title: string;
  centerTop: string;
  centerSub: string;
  slices: DonutSlice[];
}> = ({ title, centerTop, centerSub, slices }) => {
  const total = Math.max(
    1,
    slices.reduce((sum, s) => sum + Math.max(0, s.value), 0)
  );
  const size = 160;
  const stroke = 24;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;

  let accOffset = 0;

  return (
    <div className="space-y-4">
      <h3 className="font-bold text-slate-900 text-base">{title}</h3>
      <div className="flex flex-col sm:flex-row items-center gap-5">
        <div className="relative shrink-0" style={{ width: size, height: size }}>
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            role="img"
            aria-label={title}
            className="-rotate-90"
          >
            <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#f1f5f9" strokeWidth={stroke} />
            {slices.map((s) => {
              if (s.value <= 0) return null;
              const segLen = (s.value / total) * c;
              const dashArray = `${segLen} ${c - segLen}`;
              const el = (
                <circle
                  key={s.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={stroke}
                  strokeDasharray={dashArray}
                  strokeDashoffset={-accOffset}
                />
              );
              accOffset += segLen;
              return el;
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
            <span className="text-xl font-bold text-slate-900 tabular-nums">{centerTop}</span>
            <span className="text-xs font-medium text-slate-600">{centerSub}</span>
          </div>
        </div>

        <ul className="flex-1 w-full space-y-2 text-xs sm:text-sm">
          {slices.map((s) => {
            const pct = Math.round((s.value / total) * 100);
            return (
              <li
                key={s.label}
                className="flex items-center justify-between gap-3 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200/80"
              >
                <span className="inline-flex items-center gap-2 text-slate-800 font-medium">
                  <span
                    className="w-3 h-3 rounded-sm shrink-0"
                    style={{ backgroundColor: s.color }}
                    aria-hidden="true"
                  />
                  {s.label}
                </span>
                <span className="font-bold text-slate-900 tabular-nums">
                  {s.value} ({pct}%)
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
};

export interface BarDatum {
  label: string;
  value: number;
  max: number;
  color: string;
  suffix?: string;
}

export const HorizontalBarChart: React.FC<{
  title: string;
  subtitle?: string;
  data: BarDatum[];
}> = ({ title, subtitle, data }) => {
  return (
    <div className="space-y-3.5">
      <div>
        <h3 className="font-bold text-slate-900 text-base">{title}</h3>
        {subtitle && <div className="text-xs text-slate-600 mt-0.5">{subtitle}</div>}
      </div>

      <div className="space-y-3" role="img" aria-label={title}>
        {data.map((d) => {
          const safeMax = Math.max(1, d.max);
          const pct = Math.max(0, Math.min(100, Math.round((d.value / safeMax) * 100)));
          return (
            <div key={d.label} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                <span className="font-semibold text-slate-800 truncate">{d.label}</span>
                <span className="font-bold text-slate-900 tabular-nums shrink-0">
                  {d.value} / {d.max} {d.suffix || ''} ({pct}%)
                </span>
              </div>
              <div className="w-full h-4 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden">
                <div
                  className="h-full rounded-md transition-all duration-300"
                  style={{ width: `${pct}%`, backgroundColor: d.color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export interface ColumnBarItem {
  label: string;
  value: number;
  color: string;
}

export const VerticalColumnChart: React.FC<{
  title: string;
  unitLabel?: string;
  items: ColumnBarItem[];
}> = ({ title, unitLabel = '', items }) => {
  const maxVal = Math.max(1, ...items.map((i) => i.value));

  return (
    <div className="space-y-4">
      <h3 className="font-bold text-slate-900 text-base">{title}</h3>
      <div
        className="h-44 px-3 pt-4 pb-2 rounded-xl bg-slate-50 border border-slate-200 flex items-end justify-around gap-3"
        role="img"
        aria-label={title}
      >
        {items.map((item) => {
          const pctHeight = item.value === 0 ? 4 : Math.max(12, Math.round((item.value / maxVal) * 100));
          return (
            <div key={item.label} className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 min-w-0">
              <span className="text-xs font-bold text-slate-900 tabular-nums">
                {item.value}
                {unitLabel ? ` ${unitLabel}` : ''}
              </span>
              <div className="w-full max-w-[48px] flex-1 flex items-end">
                <div
                  className="w-full rounded-t-lg transition-all duration-300"
                  style={{
                    height: `${pctHeight}%`,
                    backgroundColor: item.color
                  }}
                />
              </div>
              <span className="text-[11px] font-semibold text-slate-700 text-center leading-tight truncate w-full">
                {item.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
