import React from 'react';
import { RotateCcw, X } from 'lucide-react';

export interface ActiveFilterChip {
  key: string;
  label: string;
  onRemove: () => void;
}

interface FilterChipsBarProps {
  chips: ActiveFilterChip[];
  onResetAll: () => void;
  matchedCount: number;
  totalCount: number;
  unitLabel?: string;
}

export const FilterChipsBar: React.FC<FilterChipsBarProps> = ({
  chips,
  onResetAll,
  matchedCount,
  totalCount,
  unitLabel = 'รายการ'
}) => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs sm:text-sm text-slate-700 font-semibold tabular-nums">
          แสดง <strong className="text-slate-900">{matchedCount}</strong> / {totalCount} {unitLabel}
        </span>

        {chips.map((chip) => (
          <button
            key={chip.key}
            type="button"
            onClick={chip.onRemove}
            aria-label={`ลบตัวกรอง ${chip.label}`}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1 rounded-full bg-red-50 border border-red-200 text-[#991b1b] text-xs font-semibold hover:bg-red-100 transition-colors cursor-pointer"
          >
            <span>{chip.label}</span>
            <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </button>
        ))}
      </div>

      {chips.length > 0 && (
        <button
          type="button"
          onClick={onResetAll}
          className="btn-secondary text-xs px-3"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>ล้างตัวกรองทั้งหมด</span>
        </button>
      )}
    </div>
  );
};
