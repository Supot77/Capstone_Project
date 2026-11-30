import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Calendar, Layers, ShieldCheck, Wrench } from 'lucide-react';
import {
  computeRepairCategoryBreakdown,
  computeRepairMonthlyBreakdown,
  computeRepairYearlyBreakdown,
  extractRepairAvailableYears
} from '../domain/housingRules';
import type { AnalyticsUnitTypeFilter, HousingUnit, RepairTicket } from '../domain/types';
import { StackedColumnChart, type StackedColumnItem } from './SummaryCharts';

type TimeGranularity = 'monthly' | 'yearly';
type StackDimension = 'status' | 'unitType';
type CategoryVisibilityMode = 'supported' | 'actual';

const CATEGORY_COLORS: Record<string, string> = {
  ไฟฟ้า: '#c8102e',
  ประปา: '#0284c7',
  เครื่องปรับอากาศ: '#0d9488',
  'โครงสร้าง/ประตูหน้าต่าง': '#7c3aed',
  แก๊สและเชื้อเพลิง: '#c2410c',
  อื่นๆ: '#475569'
};

const STATUS_LEGEND = [
  { key: 'haz', label: 'อันตราย (ค้าง)', color: '#c2410c' },
  { key: 'urg', label: 'ด่วน (ค้าง)', color: '#ea580c' },
  { key: 'norm', label: 'ปกติ (ค้าง)', color: '#f59e0b' },
  { key: 'done', label: 'เสร็จสิ้น', color: '#059669' }
];

const UNIT_TYPE_LEGEND = [
  { key: 'house', label: 'บ้านเดี่ยว (ซอย A–B)', color: '#c8102e' },
  { key: 'dorm', label: 'หอพัก (อาคาร 1–2)', color: '#0f766e' }
];

export interface RepairAnalyticsPanelProps {
  repairs: RepairTicket[];
  units: HousingUnit[];
  readOnly?: boolean;
  compact?: boolean;
  onInspectCategory?: (category: string, yearFilter: string | 'ALL') => void;
  onInspectMonth?: (yearFilter: string | 'ALL', monthKey: string) => void;
}

export const RepairAnalyticsPanel: React.FC<RepairAnalyticsPanelProps> = ({
  repairs,
  units,
  readOnly = false,
  compact = false,
  onInspectCategory,
  onInspectMonth
}) => {
  const availableYears = useMemo(() => extractRepairAvailableYears(repairs), [repairs]);
  const defaultYear = availableYears[0] ?? 'ALL';

  const [granularity, setGranularity] = useState<TimeGranularity>('monthly');
  const [selectedYear, setSelectedYear] = useState<string | 'ALL'>(defaultYear);
  const [selectedMonthKey, setSelectedMonthKey] = useState<string | 'ALL'>('ALL');
  const [unitTypeFilter, setUnitTypeFilter] = useState<AnalyticsUnitTypeFilter>('ALL');
  const [stackMode, setStackMode] = useState<StackDimension>('status');
  const [catVisibility, setCatVisibility] = useState<CategoryVisibilityMode>('supported');

  // If user added data in a new year, make sure selectedYear remains valid
  const activeYear =
    selectedYear === 'ALL' || availableYears.includes(selectedYear) ? selectedYear : defaultYear;

  const yearlyData = useMemo(
    () => computeRepairYearlyBreakdown(repairs, units, { unitType: unitTypeFilter }),
    [repairs, units, unitTypeFilter]
  );

  const monthlyData = useMemo(
    () =>
      computeRepairMonthlyBreakdown(repairs, units, {
        year: activeYear,
        unitType: unitTypeFilter
      }),
    [repairs, units, activeYear, unitTypeFilter]
  );

  const categorySummaryAll = useMemo(
    () =>
      computeRepairCategoryBreakdown(repairs, units, {
        year: granularity === 'yearly' && selectedYear === 'ALL' ? 'ALL' : activeYear,
        monthKey: granularity === 'monthly' ? selectedMonthKey : 'ALL',
        unitType: unitTypeFilter,
        onlyWithActualRepairs: false
      }),
    [repairs, units, granularity, selectedYear, activeYear, selectedMonthKey, unitTypeFilter]
  );

  const visibleCategories = useMemo(() => {
    if (catVisibility === 'actual') {
      return categorySummaryAll.categories.filter((c) => c.hasActualRepairs);
    }
    return categorySummaryAll.categories;
  }, [categorySummaryAll.categories, catVisibility]);

  const buildSegments = (counts: {
    hazardous: number;
    urgent: number;
    normalOpen: number;
    completed: number;
    houseCount: number;
    dormCount: number;
  }) => {
    if (stackMode === 'unitType') {
      return [
        { key: 'house', label: 'บ้านเดี่ยว', value: counts.houseCount, color: '#c8102e' },
        { key: 'dorm', label: 'หอพัก 1–2', value: counts.dormCount, color: '#0f766e' }
      ];
    }
    return [
      { key: 'done', label: 'เสร็จสิ้น', value: counts.completed, color: '#059669' },
      { key: 'norm', label: 'ปกติ (ค้าง)', value: counts.normalOpen, color: '#f59e0b' },
      { key: 'urg', label: 'ด่วน (ค้าง)', value: counts.urgent, color: '#ea580c' },
      { key: 'haz', label: 'อันตราย (ค้าง)', value: counts.hazardous, color: '#c2410c' }
    ];
  };

  const chartItems: StackedColumnItem[] = useMemo(() => {
    if (granularity === 'yearly') {
      return yearlyData.map((y) => ({
        key: y.year,
        label: `ปี ${y.thaiYear}`,
        subLabel: `${y.year}`,
        total: y.total,
        badgeText:
          y.yoyDeltaPct !== null
            ? `${y.yoyDeltaPct >= 0 ? '+' : ''}${y.yoyDeltaPct}%`
            : 'ฐานเริ่มต้น',
        segments: buildSegments(y)
      }));
    }
    return monthlyData.map((m) => ({
      key: m.monthKey,
      label: m.shortLabel,
      total: m.total,
      segments: buildSegments(m)
    }));
  }, [granularity, yearlyData, monthlyData, stackMode]);

  const totalInPeriod = useMemo(
    () =>
      granularity === 'yearly'
        ? yearlyData.reduce((s, y) => s + y.total, 0)
        : monthlyData.reduce((s, m) => s + m.total, 0),
    [granularity, yearlyData, monthlyData]
  );

  const peakMonthly = useMemo(() => {
    return monthlyData.reduce(
      (best, cur) => (cur.total > best.total ? cur : best),
      monthlyData[0] ?? { fullLabel: '-', total: 0 }
    );
  }, [monthlyData]);

  const periodTitleLabel =
    granularity === 'yearly'
      ? selectedYear === 'ALL'
        ? 'ทุกปีรวมกัน'
        : `ปี ${Number(activeYear) + 543}`
      : activeYear === 'ALL'
        ? 'ทุกปีรวมตามเดือน'
        : selectedMonthKey !== 'ALL'
          ? `${monthlyData[Number(selectedMonthKey) - 1]?.fullLabel ?? ''} ${Number(activeYear) + 543}`
          : `ปี ${Number(activeYear) + 543}`;

  const handleBarSelect = (key: string) => {
    if (granularity === 'yearly') {
      setSelectedYear((prev) => (prev === key ? 'ALL' : key));
      setSelectedMonthKey('ALL');
    } else {
      setSelectedMonthKey((prev) => (prev === key ? 'ALL' : key));
    }
  };

  const maxCategoryCount = Math.max(1, ...categorySummaryAll.categories.map((c) => c.total));

  return (
    <section
      className="space-y-4"
      aria-label="กราฟสรุปสถิติงานซ่อมรายเดือน รายปี และแยกตามประเภท"
    >
      {/* Unified Filter & Control Strip (all controls >= 44px) */}
      <div className="app-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              สถิติความถี่งานซ่อมตามช่วงเวลาและประเภทงานซ่อม
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              สรุปเชิงสถิติจากประวัติใบแจ้งซ่อมจริงทั้งหมด ({repairs.length} รายการ รวมงานที่ซ่อมเสร็จแล้ว)
              {readOnly ? ' • ไม่แสดงข้อมูลส่วนบุคคลตาม PDPA' : ''}
            </p>
          </div>

          {/* Granularity Toggle: Monthly / Yearly */}
          <div
            className="inline-flex rounded-xl border border-slate-300 bg-slate-50 p-1 shrink-0"
            role="group"
            aria-label="มุมมองรายเดือนหรือรายปี"
          >
            <button
              type="button"
              aria-pressed={granularity === 'monthly'}
              onClick={() => {
                setGranularity('monthly');
                if (selectedYear === 'ALL' && defaultYear !== 'ALL') {
                  setSelectedYear(defaultYear);
                }
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer transition-colors ${
                granularity === 'monthly'
                  ? 'bg-[#c8102e] text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              <Calendar className="w-4 h-4" aria-hidden="true" />
              <span>รายเดือน</span>
            </button>
            <button
              type="button"
              aria-pressed={granularity === 'yearly'}
              onClick={() => {
                setGranularity('yearly');
                setSelectedMonthKey('ALL');
                setSelectedYear('ALL');
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer transition-colors ${
                granularity === 'yearly'
                  ? 'bg-[#c8102e] text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              <Layers className="w-4 h-4" aria-hidden="true" />
              <span>รายปี</span>
            </button>
          </div>
        </div>

        {/* Sub-filters: Year selector + Unit type + Stack dimension */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 pt-1 border-t border-slate-200/80 items-end">
          <div className="lg:col-span-4">
            <label htmlFor="analytics-year-select" className="block text-xs font-semibold text-slate-700 mb-1">
              {granularity === 'monthly' ? 'เลือกปีที่แสดงรายเดือน' : 'กรองปีสำหรับกราฟประเภทด้านล่าง'}
            </label>
            <select
              id="analytics-year-select"
              value={activeYear}
              onChange={(e) => {
                setSelectedYear(e.target.value);
                setSelectedMonthKey('ALL');
              }}
              className="input-control"
            >
              <option value="ALL">
                {granularity === 'monthly' ? 'ทุกปีรวมกันตามเดือน (ม.ค.–ธ.ค.)' : 'ทุกปีรวมกัน'}
              </option>
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  ปี พ.ศ. {Number(y) + 543} ({y})
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-4">
            <label htmlFor="analytics-unittype-select" className="block text-xs font-semibold text-slate-700 mb-1">
              ประเภทที่พัก
            </label>
            <select
              id="analytics-unittype-select"
              value={unitTypeFilter}
              onChange={(e) => setUnitTypeFilter(e.target.value as AnalyticsUnitTypeFilter)}
              className="input-control"
            >
              <option value="ALL">ทุกประเภทที่พัก (บ้านเดี่ยว + หอพัก)</option>
              <option value="HOUSE">เฉพาะบ้านเดี่ยว (ซอย A–B)</option>
              <option value="DORM">เฉพาะหอพัก (อาคาร 1–2)</option>
            </select>
          </div>

          <div className="lg:col-span-4">
            <span className="block text-xs font-semibold text-slate-700 mb-1">การแยกสีแท่งกราฟเวลา</span>
            <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="การแยกสีแท่งกราฟ">
              <button
                type="button"
                aria-pressed={stackMode === 'status'}
                onClick={() => setStackMode('status')}
                className={`px-2.5 py-2 rounded-xl border text-xs font-semibold min-h-[44px] cursor-pointer transition-colors ${
                  stackMode === 'status'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                ตามสถานะ/เร่งด่วน
              </button>
              <button
                type="button"
                aria-pressed={stackMode === 'unitType'}
                onClick={() => setStackMode('unitType')}
                className={`px-2.5 py-2 rounded-xl border text-xs font-semibold min-h-[44px] cursor-pointer transition-colors ${
                  stackMode === 'unitType'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                บ้านเดี่ยว / หอพัก
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main 2-Column Charts Grid */}
      <div className={`grid grid-cols-1 ${compact ? 'xl:grid-cols-12' : 'lg:grid-cols-12'} gap-5`}>
        {/* Left: Monthly / Yearly Bar Chart */}
        <div className={`${compact ? 'xl:col-span-6' : 'lg:col-span-6'} app-card p-5 space-y-4`}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#991b1b]">
                <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                {granularity === 'monthly' ? 'ความถี่รายเดือน (12 เดือน)' : 'เปรียบเทียบความถี่รายปี'}
              </span>
              <div className="text-xs text-slate-600 mt-0.5">
                {granularity === 'monthly'
                  ? `รวม ${totalInPeriod} งาน • พีคสุด: ${peakMonthly.fullLabel} (${peakMonthly.total} งาน)`
                  : `เปรียบเทียบ ${yearlyData.length} ปี (รวม ${totalInPeriod} งาน)`}
              </div>
            </div>

            {selectedMonthKey !== 'ALL' && granularity === 'monthly' && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedMonthKey('ALL')}
                  className="btn-secondary text-xs min-h-[44px]"
                >
                  แสดงทุกเดือน
                </button>
                {onInspectMonth && (
                  <button
                    type="button"
                    onClick={() => onInspectMonth(activeYear, selectedMonthKey)}
                    className="btn-primary text-xs min-h-[44px]"
                  >
                    <span>ดูใบแจ้งซ่อมเดือนนี้</span>
                    <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </div>

          <StackedColumnChart
            title={
              granularity === 'monthly'
                ? `ปริมาณงานซ่อมรายเดือน (${activeYear === 'ALL' ? 'ทุกปีรวม' : `พ.ศ. ${Number(activeYear) + 543}`})`
                : 'ปริมาณงานซ่อมรายปี (เทียบแนวโน้มต่อเนื่อง)'
            }
            subtitle={
              granularity === 'monthly'
                ? 'กดที่แท่งเดือนเพื่อดูสัดส่วนประเภทงานซ่อมของเดือนนั้น'
                : 'กดที่แท่งปีเพื่อกรองดูสัดส่วนประเภทงานซ่อมของปีนั้นด้านขวา'
            }
            unitLabel="งาน"
            items={chartItems}
            legend={stackMode === 'unitType' ? UNIT_TYPE_LEGEND : STATUS_LEGEND}
            selectedKey={
              granularity === 'monthly'
                ? selectedMonthKey === 'ALL'
                  ? null
                  : selectedMonthKey
                : selectedYear === 'ALL'
                  ? null
                  : selectedYear
            }
            onSelectItem={handleBarSelect}
          />

          {/* Yearly YoY Summary Cards (helpful for quick executive scan in Yearly mode) */}
          {granularity === 'yearly' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              {yearlyData.map((y) => {
                const isSelected = selectedYear === y.year;
                return (
                  <button
                    key={y.year}
                    type="button"
                    onClick={() => handleBarSelect(y.year)}
                    aria-pressed={isSelected}
                    className={`p-3 rounded-xl border text-left transition-colors min-h-[44px] cursor-pointer ${
                      isSelected
                        ? 'bg-red-50 border-[#c8102e]'
                        : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">ปี {y.thaiYear}</span>
                      <span className="text-xs font-bold text-[#991b1b] tabular-nums">{y.total} งาน</span>
                    </div>
                    <div className="text-[11px] text-slate-600 mt-1">
                      พบ {y.activeCategoriesCount}/{categorySummaryAll.supportedTotal} หมวด
                      {y.yoyDeltaPct !== null && (
                        <>
                          {' '}
                          •{' '}
                          <span className="font-semibold text-slate-800">
                            {y.yoyDeltaPct >= 0 ? `+${y.yoyDeltaPct}%` : `${y.yoyDeltaPct}%`} เทียบปีก่อน
                          </span>
                        </>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Category Breakdown (System Supported vs Actual Repairs) */}
        <div className={`${compact ? 'xl:col-span-6' : 'lg:col-span-6'} app-card p-5 space-y-4`}>
          <div className="flex flex-wrap items-start justify-between gap-2.5">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#991b1b]">
                <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
                <span>แยกตามประเภทงานซ่อม ({periodTitleLabel})</span>
              </div>
              <h3 className="font-bold text-slate-900 text-base">
                หมวดที่ระบบรองรับและมีในการซ่อมจริง
              </h3>
              <p className="text-xs text-slate-600 flex flex-wrap items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                <span>
                  ระบบรองรับ <strong>{categorySummaryAll.supportedTotal} ประเภท</strong> • พบแจ้งซ่อมจริง{' '}
                  <strong>{categorySummaryAll.supportedWithRepairsCount} ประเภท</strong>
                  {categorySummaryAll.extraActualCategoriesCount > 0
                    ? ` (+${categorySummaryAll.extraActualCategoriesCount} ประเภทเพิ่มเติมจากประวัติจริง)`
                    : ''}
                  {' • '}รวม {categorySummaryAll.totalRepairs} งาน
                </span>
              </p>
            </div>

            <div
              className="grid grid-cols-2 w-full sm:w-auto sm:inline-flex rounded-xl border border-slate-300 bg-slate-50 p-1 shrink-0 gap-1 sm:gap-0"
              role="group"
              aria-label="ตัวกรองมุมมองประเภทงานซ่อม"
            >
              <button
                type="button"
                aria-pressed={catVisibility === 'supported'}
                onClick={() => setCatVisibility('supported')}
                className={`px-2.5 sm:px-3 py-2 rounded-lg text-xs font-semibold min-h-[44px] cursor-pointer transition-colors ${
                  catVisibility === 'supported'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                ทุกหมวดที่รองรับ ({categorySummaryAll.categories.length})
              </button>
              <button
                type="button"
                aria-pressed={catVisibility === 'actual'}
                onClick={() => setCatVisibility('actual')}
                className={`px-2.5 sm:px-3 py-2 rounded-lg text-xs font-semibold min-h-[44px] cursor-pointer transition-colors ${
                  catVisibility === 'actual'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                เฉพาะที่ซ่อมจริง (
                {categorySummaryAll.supportedWithRepairsCount +
                  categorySummaryAll.extraActualCategoriesCount}
                )
              </button>
            </div>
          </div>

          {visibleCategories.length === 0 ? (
            <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center text-sm text-slate-600">
              ช่วงเวลาและประเภทที่พักที่เลือกยังไม่มีประวัติแจ้งซ่อมจริง
            </div>
          ) : (
            <div className="space-y-2.5">
              {visibleCategories.map((cat) => {
                const widthPct = cat.total > 0 ? Math.max(6, Math.round((cat.total / maxCategoryCount) * 100)) : 0;
                const barColor = CATEGORY_COLORS[cat.category] ?? '#334155';
                return (
                  <div
                    key={cat.category}
                    className={`p-3 rounded-xl border space-y-2 ${
                      cat.hasActualRepairs
                        ? 'border-slate-200 bg-slate-50/70'
                        : 'border-dashed border-slate-300 bg-slate-50/40'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span
                          className="w-3 h-3 rounded-sm shrink-0"
                          style={{ backgroundColor: cat.hasActualRepairs ? barColor : '#cbd5e1' }}
                          aria-hidden="true"
                        />
                        <span className="font-bold text-slate-900">{cat.category}</span>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                            cat.isSupportedCategory
                              ? 'bg-white text-slate-700 border-slate-300'
                              : 'bg-sky-50 text-sky-900 border-sky-200'
                          }`}
                        >
                          {cat.isSupportedCategory ? 'ระบบรองรับ' : 'หมวดเพิ่มเติมจริง'}
                        </span>
                        {!cat.hasActualRepairs && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-200/80 text-slate-700">
                            ยังไม่พบแจ้งซ่อมจริง
                          </span>
                        )}
                      </div>

                      <span className="font-bold text-slate-900 tabular-nums shrink-0">
                        {cat.total} ครั้ง{cat.hasActualRepairs ? ` (${cat.sharePct}%)` : ''}
                      </span>
                    </div>

                    <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden" aria-hidden="true">
                      {cat.total > 0 && (
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${widthPct}%`, backgroundColor: barColor }}
                        />
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs text-slate-600">
                      <span>
                        บ้านเดี่ยว {cat.houseCount} • หอพัก {cat.dormCount} • เสร็จสิ้น {cat.completed} • ค้าง{' '}
                        {cat.open}
                        {cat.hazardous > 0 ? ` (อันตราย ${cat.hazardous})` : ''}
                      </span>
                      {onInspectCategory && cat.hasActualRepairs && (
                        <button
                          type="button"
                          onClick={() =>
                            onInspectCategory(
                              cat.category,
                              granularity === 'yearly' && selectedYear === 'ALL' ? 'ALL' : activeYear
                            )
                          }
                          className="btn-link text-xs min-h-[44px] px-1"
                        >
                          <span>ดูรายการหมวดนี้</span>
                          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
