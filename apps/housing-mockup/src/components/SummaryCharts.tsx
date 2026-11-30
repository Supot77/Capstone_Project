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


export interface StackedColumnSegment {
  key: string;
  label: string;
  value: number;
  color: string;
}

export interface StackedColumnItem {
  key: string;
  label: string;
  subLabel?: string;
  total: number;
  badgeText?: string;
  segments: StackedColumnSegment[];
}

export const StackedColumnChart: React.FC<{
  title: string;
  subtitle?: string;
  unitLabel?: string;
  items: StackedColumnItem[];
  legend: Array<{ key: string; label: string; color: string }>;
  selectedKey?: string | null;
  onSelectItem?: (key: string) => void;
}> = ({ title, subtitle, unitLabel = 'งาน', items, legend, selectedKey, onSelectItem }) => {
  const maxVal = Math.max(1, ...items.map((i) => i.total));
  const minTrackWidth = items.length >= 10 ? 'min-w-[560px] sm:min-w-0' : 'min-w-0';

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h3 className="font-bold text-slate-900 text-base">{title}</h3>
        {subtitle && <p className="text-xs text-slate-600">{subtitle}</p>}
      </div>

      <div className="overflow-x-auto pb-1">
        <div className={`${minTrackWidth} pt-3 border-b border-slate-300 flex items-end justify-between gap-2 sm:gap-3 h-56 px-1`}>
          {items.map((item) => {
            const totalPct = item.total > 0 ? Math.max(6, Math.round((item.total / maxVal) * 100)) : 0;
            const isSelected = selectedKey === item.key;
            const interactive = Boolean(onSelectItem);
            const segDesc = item.segments
              .filter((s) => s.value > 0)
              .map((s) => `${s.label} ${s.value}`)
              .join(', ');
            const ariaDesc = `${item.label}: ${item.total} ${unitLabel}${segDesc ? ` (${segDesc})` : ''}`;

            const inner = (
              <>
                <span className="text-[11px] sm:text-xs font-bold text-slate-900 tabular-nums whitespace-nowrap">
                  {item.total}
                </span>
                {item.badgeText && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-700 tabular-nums whitespace-nowrap">
                    {item.badgeText}
                  </span>
                )}
                <div className="w-full max-w-[44px] flex-1 flex flex-col justify-end min-h-[12px]">
                  {item.total === 0 ? (
                    <div
                      className="w-full h-1.5 rounded-full bg-slate-200"
                      aria-hidden="true"
                      title={`${item.label}: 0 ${unitLabel}`}
                    />
                  ) : (
                    <div
                      className={`w-full rounded-t-lg overflow-hidden flex flex-col-reverse transition-all border ${
                        isSelected ? 'border-[#c8102e] ring-2 ring-[#c8102e]/30' : 'border-black/5'
                      }`}
                      style={{ height: `${totalPct}%` }}
                      title={`${item.label}: ${item.total} ${unitLabel}${segDesc ? ` (${segDesc})` : ''}`}
                    >
                      {item.segments.map((seg) => {
                        if (seg.value <= 0) return null;
                        const hPct = (seg.value / item.total) * 100;
                        return (
                          <div
                            key={seg.key}
                            style={{ height: `${hPct}%`, backgroundColor: seg.color }}
                            className="w-full min-h-[3px]"
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
                <div className="pt-1 pb-1 text-center leading-tight">
                  <span
                    className={`block text-[11px] sm:text-xs font-semibold ${
                      isSelected ? 'text-[#991b1b] font-bold' : 'text-slate-700'
                    }`}
                  >
                    {item.label}
                  </span>
                  {item.subLabel && (
                    <span className="block text-[10px] text-slate-500 tabular-nums">{item.subLabel}</span>
                  )}
                </div>
              </>
            );

            if (interactive) {
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-label={ariaDesc}
                  aria-pressed={isSelected}
                  onClick={() => onSelectItem?.(item.key)}
                  className={`flex-1 flex flex-col items-center justify-end gap-1 h-full rounded-xl px-1 pt-1 cursor-pointer transition-colors min-h-[44px] border ${
                    isSelected
                      ? 'bg-red-50/60 border-red-200/80'
                      : 'border-transparent hover:bg-slate-50'
                  }`}
                >
                  {inner}
                </button>
              );
            }

            return (
              <div
                key={item.key}
                role="img"
                aria-label={ariaDesc}
                className="flex-1 flex flex-col items-center justify-end gap-1 h-full"
              >
                {inner}
              </div>
            );
          })}
        </div>
      </div>

      {/* Explicit Legend so color is never sole cue */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-700">
        {legend.map((l) => (
          <span key={l.key} className="inline-flex items-center gap-1.5 font-medium">
            <span className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: l.color }} aria-hidden="true" />
            {l.label}
          </span>
        ))}
        {items.some((i) => i.total === 0) && (
          <span className="inline-flex items-center gap-1.5 text-slate-500">
            <span className="w-3 h-1 rounded-full bg-slate-200 inline-block" aria-hidden="true" />
            0 {unitLabel} (ไม่มีแจ้งซ่อม)
          </span>
        )}
      </div>
    </div>
  );
};
