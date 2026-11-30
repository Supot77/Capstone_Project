import { REPAIR_CATEGORIES } from './nlpSimulator';
import type {
  AnalyticsUnitTypeFilter,
  HousingUnit,
  RepairBreakdownCounts,
  RepairCategoryStat,
  RepairCategorySummaryResult,
  RepairMonthlyBucket,
  RepairTicket,
  RepairYearlyBucket
} from './types';

export const THAI_MONTH_META: ReadonlyArray<{
  monthIndex: number;
  monthKey: string;
  shortLabel: string;
  fullLabel: string;
}> = Object.freeze([
  { monthIndex: 1, monthKey: '01', shortLabel: 'ม.ค.', fullLabel: 'มกราคม' },
  { monthIndex: 2, monthKey: '02', shortLabel: 'ก.พ.', fullLabel: 'กุมภาพันธ์' },
  { monthIndex: 3, monthKey: '03', shortLabel: 'มี.ค.', fullLabel: 'มีนาคม' },
  { monthIndex: 4, monthKey: '04', shortLabel: 'เม.ย.', fullLabel: 'เมษายน' },
  { monthIndex: 5, monthKey: '05', shortLabel: 'พ.ค.', fullLabel: 'พฤษภาคม' },
  { monthIndex: 6, monthKey: '06', shortLabel: 'มิ.ย.', fullLabel: 'มิถุนายน' },
  { monthIndex: 7, monthKey: '07', shortLabel: 'ก.ค.', fullLabel: 'กรกฎาคม' },
  { monthIndex: 8, monthKey: '08', shortLabel: 'ส.ค.', fullLabel: 'สิงหาคม' },
  { monthIndex: 9, monthKey: '09', shortLabel: 'ก.ย.', fullLabel: 'กันยายน' },
  { monthIndex: 10, monthKey: '10', shortLabel: 'ต.ค.', fullLabel: 'ตุลาคม' },
  { monthIndex: 11, monthKey: '11', shortLabel: 'พ.ย.', fullLabel: 'พฤศจิกายน' },
  { monthIndex: 12, monthKey: '12', shortLabel: 'ธ.ค.', fullLabel: 'ธันวาคม' }
]);

function buildUnitTypeMap(units: HousingUnit[]): Map<string, 'HOUSE' | 'DORM'> {
  const map = new Map<string, 'HOUSE' | 'DORM'>();
  for (const u of units) {
    map.set(u.id, u.type);
  }
  return map;
}

function resolveUnitType(unitId: string, unitMap: Map<string, 'HOUSE' | 'DORM'>): 'HOUSE' | 'DORM' {
  return unitMap.get(unitId) ?? (String(unitId).startsWith('D') ? 'DORM' : 'HOUSE');
}

function createEmptyCounts(): RepairBreakdownCounts {
  return {
    total: 0,
    open: 0,
    completed: 0,
    hazardous: 0,
    urgent: 0,
    normalOpen: 0,
    houseCount: 0,
    dormCount: 0
  };
}

function addTicketToCounts(
  target: RepairBreakdownCounts,
  ticket: RepairTicket,
  unitMap: Map<string, 'HOUSE' | 'DORM'>
): void {
  target.total += 1;
  if (ticket.status === 'COMPLETED') {
    target.completed += 1;
  } else {
    target.open += 1;
    if (ticket.urgency === 'HAZARDOUS') {
      target.hazardous += 1;
    } else if (ticket.urgency === 'URGENT') {
      target.urgent += 1;
    } else {
      target.normalOpen += 1;
    }
  }
  if (resolveUnitType(ticket.unitId, unitMap) === 'HOUSE') {
    target.houseCount += 1;
  } else {
    target.dormCount += 1;
  }
}

/**
 * Extract sorted descending list of 4-digit CE years present in repair tickets.
 */
export function extractRepairAvailableYears(repairs: RepairTicket[]): string[] {
  const years = new Set<string>();
  for (const r of repairs) {
    const y = String(r.createdAt || '').slice(0, 4);
    if (/^\d{4}$/.test(y)) {
      years.add(y);
    }
  }
  return [...years].sort((a, b) => b.localeCompare(a));
}

/**
 * Pure statistical filter for analytics charts by year, month, and unit type.
 */
export function filterRepairsForAnalytics(
  repairs: RepairTicket[],
  units: HousingUnit[],
  options: {
    year?: string | 'ALL';
    monthKey?: string | 'ALL';
    unitType?: AnalyticsUnitTypeFilter;
  } = {}
): RepairTicket[] {
  const { year = 'ALL', monthKey = 'ALL', unitType = 'ALL' } = options;
  const unitMap = buildUnitTypeMap(units);

  return repairs.filter((r) => {
    const created = String(r.createdAt || '');
    if (year !== 'ALL' && created.slice(0, 4) !== year) {
      return false;
    }
    if (monthKey !== 'ALL' && created.slice(5, 7) !== monthKey) {
      return false;
    }
    if (unitType !== 'ALL' && resolveUnitType(r.unitId, unitMap) !== unitType) {
      return false;
    }
    return true;
  });
}

/**
 * Group repair frequency across all 12 Thai calendar months ('01'..'12'),
 * keeping 0-repair months explicit so seasonal gaps remain visible.
 */
export function computeRepairMonthlyBreakdown(
  repairs: RepairTicket[],
  units: HousingUnit[],
  options: {
    year?: string | 'ALL';
    unitType?: AnalyticsUnitTypeFilter;
  } = {}
): RepairMonthlyBucket[] {
  const unitMap = buildUnitTypeMap(units);
  const filtered = filterRepairsForAnalytics(repairs, units, {
    year: options.year ?? 'ALL',
    unitType: options.unitType ?? 'ALL'
  });

  const buckets: RepairMonthlyBucket[] = THAI_MONTH_META.map((m) => ({
    ...m,
    ...createEmptyCounts()
  }));

  for (const r of filtered) {
    const mIdx = Number(String(r.createdAt || '').slice(5, 7));
    if (mIdx >= 1 && mIdx <= 12) {
      addTicketToCounts(buckets[mIdx - 1], r, unitMap);
    }
  }

  return buckets;
}

/**
 * Group repair frequency across calendar years in ascending chronological order
 * with YoY delta count/percentage and active category count.
 */
export function computeRepairYearlyBreakdown(
  repairs: RepairTicket[],
  units: HousingUnit[],
  options: {
    unitType?: AnalyticsUnitTypeFilter;
  } = {}
): RepairYearlyBucket[] {
  const unitMap = buildUnitTypeMap(units);
  const filtered = filterRepairsForAnalytics(repairs, units, {
    unitType: options.unitType ?? 'ALL'
  });

  // Derive year range from all available years in repairs so filter consistency keeps zero-count years visible
  const allYearsAsc = [...extractRepairAvailableYears(repairs)].reverse();
  const byYear = new Map<string, { counts: RepairBreakdownCounts; cats: Set<string> }>();
  for (const y of allYearsAsc) {
    byYear.set(y, { counts: createEmptyCounts(), cats: new Set<string>() });
  }

  for (const r of filtered) {
    const y = String(r.createdAt || '').slice(0, 4);
    const entry = byYear.get(y);
    if (!entry) continue;
    addTicketToCounts(entry.counts, r, unitMap);
    const cat = String(r.category || '').trim() || 'อื่นๆ';
    entry.cats.add(cat);
  }

  const rows: RepairYearlyBucket[] = [];
  for (let i = 0; i < allYearsAsc.length; i += 1) {
    const year = allYearsAsc[i];
    const entry = byYear.get(year)!;
    const prev = i > 0 ? rows[i - 1] : null;
    const yoyDeltaCount = prev ? entry.counts.total - prev.total : null;
    const yoyDeltaPct =
      prev && prev.total > 0 ? Math.round(((entry.counts.total - prev.total) / prev.total) * 100) : null;

    rows.push({
      year,
      thaiYear: String(Number(year) + 543),
      yoyDeltaCount,
      yoyDeltaPct,
      activeCategoriesCount: entry.cats.size,
      ...entry.counts
    });
  }

  return rows;
}

/**
 * Compute statistical repair frequency by category, explicitly tracking both
 * system-supported categories (REPAIR_CATEGORIES) and any actual repair categories present.
 */
export function computeRepairCategoryBreakdown(
  repairs: RepairTicket[],
  units: HousingUnit[],
  options: {
    year?: string | 'ALL';
    monthKey?: string | 'ALL';
    unitType?: AnalyticsUnitTypeFilter;
    supportedCategories?: readonly string[];
    onlyWithActualRepairs?: boolean;
  } = {}
): RepairCategorySummaryResult {
  const {
    year = 'ALL',
    monthKey = 'ALL',
    unitType = 'ALL',
    supportedCategories = REPAIR_CATEGORIES,
    onlyWithActualRepairs = false
  } = options;

  const unitMap = buildUnitTypeMap(units);
  const filtered = filterRepairsForAnalytics(repairs, units, { year, monthKey, unitType });

  const supportedSet = new Set<string>(supportedCategories);
  const orderMap = new Map<string, number>();
  supportedCategories.forEach((cat, idx) => orderMap.set(cat, idx));

  const countsMap = new Map<string, RepairBreakdownCounts>();
  for (const cat of supportedCategories) {
    countsMap.set(cat, createEmptyCounts());
  }

  for (const r of filtered) {
    const cat = String(r.category || '').trim() || 'อื่นๆ';
    if (!countsMap.has(cat)) {
      countsMap.set(cat, createEmptyCounts());
    }
    addTicketToCounts(countsMap.get(cat)!, r, unitMap);
  }

  const totalRepairs = filtered.length;
  const allStats: RepairCategoryStat[] = [...countsMap.entries()].map(([category, counts]) => {
    const isSupportedCategory = supportedSet.has(category);
    const hasActualRepairs = counts.total > 0;
    const sharePct = totalRepairs > 0 ? Math.round((counts.total / totalRepairs) * 100) : 0;
    return {
      category,
      isSupportedCategory,
      hasActualRepairs,
      sharePct,
      ...counts
    };
  });

  allStats.sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    if (a.isSupportedCategory !== b.isSupportedCategory) return a.isSupportedCategory ? -1 : 1;
    const ordA = orderMap.get(a.category) ?? Number.MAX_SAFE_INTEGER;
    const ordB = orderMap.get(b.category) ?? Number.MAX_SAFE_INTEGER;
    if (ordA !== ordB) return ordA - ordB;
    return a.category.localeCompare(b.category, 'th');
  });

  const supportedWithRepairsCount = allStats.filter(
    (c) => c.isSupportedCategory && c.hasActualRepairs
  ).length;
  const extraActualCategoriesCount = allStats.filter(
    (c) => !c.isSupportedCategory && c.hasActualRepairs
  ).length;

  return {
    categories: onlyWithActualRepairs ? allStats.filter((c) => c.hasActualRepairs) : allStats,
    supportedTotal: supportedCategories.length,
    supportedWithRepairsCount,
    extraActualCategoriesCount,
    totalRepairs
  };
}


/**
 * Build consistent URL query string when jumping from analytics charts
 * into Executive or Admin repair lists.
 */
export function buildRepairInspectUrl(
  basePath: string,
  options: { category?: string; year?: string | 'ALL'; monthKey?: string }
): string {
  const params = new URLSearchParams();
  if (options.category) {
    params.set('cat', options.category);
  }
  if (options.monthKey && options.monthKey !== 'ALL') {
    if (options.year && options.year !== 'ALL') {
      const lastDay = new Date(Number(options.year), Number(options.monthKey), 0).getDate();
      params.set('from', `${options.year}-${options.monthKey}-01`);
      params.set('to', `${options.year}-${options.monthKey}-${String(lastDay).padStart(2, '0')}`);
    } else {
      params.set('month', options.monthKey);
    }
  } else if (options.year && options.year !== 'ALL') {
    params.set('from', `${options.year}-01-01`);
    params.set('to', `${options.year}-12-31`);
  }
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}
