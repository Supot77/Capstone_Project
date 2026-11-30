import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { HousingUnit, RepairTicket } from './types';
import {
  computeRepairCategoryBreakdown,
  computeRepairMonthlyBreakdown,
  computeRepairYearlyBreakdown,
  extractRepairAvailableYears
} from './housingRules';
import { REPAIR_CATEGORIES } from './nlpSimulator';

function loadFixture<T>(fileName: string): T {
  const fullPath = path.resolve(__dirname, '../../public/data', fileName);
  return JSON.parse(fs.readFileSync(fullPath, 'utf-8')) as T;
}

describe('repairAnalytics domain rollups (monthly / yearly / category)', () => {
  it('computes yearly and 12-month repair frequency including 0-count months and YoY deltas', () => {
    const units = loadFixture<HousingUnit[]>('units.json');
    const repairs = loadFixture<RepairTicket[]>('repairs.json');

    expect(extractRepairAvailableYears(repairs)).toEqual(['2026', '2025', '2024']);

    const yearly = computeRepairYearlyBreakdown(repairs, units);
    expect(yearly).toHaveLength(3);
    expect(yearly[0]).toMatchObject({
      year: '2024',
      thaiYear: '2567',
      total: 8,
      yoyDeltaCount: null,
      yoyDeltaPct: null,
      activeCategoriesCount: 4
    });
    expect(yearly[1]).toMatchObject({
      year: '2025',
      thaiYear: '2568',
      total: 9,
      yoyDeltaCount: 1,
      yoyDeltaPct: 13,
      activeCategoriesCount: 5
    });
    expect(yearly[2]).toMatchObject({
      year: '2026',
      thaiYear: '2569',
      total: 38,
      yoyDeltaCount: 29,
      yoyDeltaPct: 322,
      activeCategoriesCount: 6
    });

    // Monthly rollup always emits all 12 calendar months with explicit zeros
    const months2026 = computeRepairMonthlyBreakdown(repairs, units, { year: '2026' });
    expect(months2026).toHaveLength(12);
    expect(months2026.reduce((sum, m) => sum + m.total, 0)).toBe(38);
    expect(months2026[10]).toMatchObject({ monthKey: '11', shortLabel: 'พ.ย.', total: 12 });
    expect(months2026[11]).toMatchObject({ monthKey: '12', shortLabel: 'ธ.ค.', total: 0 });

    // Unit-type split preserves exact total across HOUSE + DORM
    const housesOnly = computeRepairMonthlyBreakdown(repairs, units, { year: '2026', unitType: 'HOUSE' });
    const dormsOnly = computeRepairMonthlyBreakdown(repairs, units, { year: '2026', unitType: 'DORM' });
    expect(housesOnly.reduce((s, m) => s + m.total, 0) + dormsOnly.reduce((s, m) => s + m.total, 0)).toBe(38);
  });

  it('distinguishes system-supported categories from actual-only categories and live tickets', () => {
    const units = loadFixture<HousingUnit[]>('units.json');
    const repairs = loadFixture<RepairTicket[]>('repairs.json');

    // In 2024, only 4 of 6 supported categories occurred in actual repairs
    const allSupported2024 = computeRepairCategoryBreakdown(repairs, units, { year: '2024' });
    expect(allSupported2024.supportedTotal).toBe(REPAIR_CATEGORIES.length);
    expect(allSupported2024.supportedWithRepairsCount).toBe(4);
    expect(allSupported2024.categories).toHaveLength(REPAIR_CATEGORIES.length);
    expect(allSupported2024.categories.find((c) => c.category === 'แก๊สและเชื้อเพลิง')).toMatchObject({
      total: 0,
      isSupportedCategory: true,
      hasActualRepairs: false
    });

    const actualOnly2024 = computeRepairCategoryBreakdown(repairs, units, {
      year: '2024',
      onlyWithActualRepairs: true
    });
    expect(actualOnly2024.categories).toHaveLength(4);
    expect(actualOnly2024.categories.every((c) => c.hasActualRepairs)).toBe(true);

    // Captures non-standard category in actual records AND reflects live newly submitted tickets
    const customAndNew: RepairTicket[] = [
      ...repairs,
      {
        id: 'REP-998',
        unitId: 'A-105',
        reporterName: 'นายทดลอง ระบบใหม่',
        category: 'ภูมิทัศน์และรั้ว',
        locationInUnit: 'รอบบ้าน',
        urgency: 'NORMAL',
        status: 'RECEIVED',
        rawText: 'รั้วหน้าบ้านสีลอก',
        maskedText: 'รั้วหน้าบ้านสีลอก',
        summary: 'รั้วหน้าบ้านสีลอก',
        aiOriginal: null,
        userEdited: true,
        holdReason: '',
        createdAt: '2026-12-02T09:00:00',
        history: []
      }
    ];
    const cats2026 = computeRepairCategoryBreakdown(customAndNew, units, { year: '2026' });
    expect(cats2026.extraActualCategoriesCount).toBe(1);
    expect(cats2026.categories.find((c) => c.category === 'ภูมิทัศน์และรั้ว')).toMatchObject({
      total: 1,
      isSupportedCategory: false,
      hasActualRepairs: true
    });

    const months2026WithDec = computeRepairMonthlyBreakdown(customAndNew, units, { year: '2026' });
    expect(months2026WithDec[11].total).toBe(1);
  });
});
