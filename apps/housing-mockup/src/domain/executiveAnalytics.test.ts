import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DEMO_JR_THRESHOLD_THB,
  computeExecutiveCostAnalytics,
  computeExecutiveHousingModels,
  computePreMoveInHandoverOverview,
  computePreventiveLifecycleOverview,
  computeSatisfactionAnalytics,
  computeZoneContextSummary
} from './executiveAnalytics';
import { REFERENCE_DATE } from './housingRules';
import type {
  DepartmentQuota,
  Household,
  HousingUnit,
  InspectionItem,
  RepairTicket
} from './types';

const DATA_DIR = resolve(process.cwd(), 'public', 'data');

function readJson<T>(filename: string): T {
  return JSON.parse(readFileSync(resolve(DATA_DIR, filename), 'utf8')) as T;
}

describe('Executive Senior-Leadership Analytics (Read-Only, PDPA-Safe)', () => {
  const units = readJson<HousingUnit[]>('units.json');
  const households = readJson<{ households: Household[] }>('households.json').households;
  const departments = readJson<{ departments: DepartmentQuota[] }>('quotas.json').departments;
  const repairs = readJson<RepairTicket[]>('repairs.json');
  const inspections = readJson<InspectionItem[]>('inspections.json');

  it('computes Plan vs Actual housing models and special over-quota items accurately', () => {
    const model = computeExecutiveHousingModels(units, households, departments);
    expect(model.departments).toHaveLength(departments.length);
    expect(model.totalActualUnits).toBe(units.filter((u) => u.occupancyStatus === 'OCCUPIED').length);
    expect(model.houseModelActual + model.dormModelActual).toBe(model.totalActualUnits);
    expect(model.specialModels.length).toBeGreaterThanOrEqual(1);
    for (const d of model.departments) {
      expect(d.utilizationPct).toBeGreaterThanOrEqual(0);
    }
  });

  it('computes deterministic Estimated vs Actual repair costs, JR counts, and 3 tech groups', () => {
    const costA = computeExecutiveCostAnalytics(repairs, units);
    const costB = computeExecutiveCostAnalytics(repairs, units);
    expect(costA.totalEstimatedThb).toBe(costB.totalEstimatedThb);
    expect(costA.totalActualCompletedThb).toBe(costB.totalActualCompletedThb);
    expect(costA.jrThresholdThb).toBe(DEMO_JR_THRESHOLD_THB);
    expect(costA.noJrCount + costA.jrPendingCount + costA.jrApprovedCount).toBe(repairs.length);
    expect(costA.byTechGroup).toHaveLength(3);
    expect(costA.topCostUnits.length).toBeGreaterThan(0);
    expect(costA.topCostUnits.length).toBeLessThanOrEqual(5);
  });

  it('tracks pre-move-in major repair handover stages and flags delayed units', () => {
    const handover = computePreMoveInHandoverOverview(units, REFERENCE_DATE);
    expect(handover.cases.length).toBeGreaterThanOrEqual(3);
    expect(handover.activeCount).toBeGreaterThan(0);
    expect(handover.delayedCount).toBeGreaterThanOrEqual(1);
    for (const c of handover.cases) {
      expect(c.estimatedCostThb).toBeGreaterThan(0);
      expect(c.stageStep).toBeGreaterThanOrEqual(1);
      expect(c.stageStep).toBeLessThanOrEqual(4);
    }
  });

  it('computes resident closure confirmation rate and 3-5 star satisfaction ratings', () => {
    const sat = computeSatisfactionAnalytics(repairs);
    const completedCount = repairs.filter((r) => r.status === 'COMPLETED').length;
    expect(sat.completedTotal).toBe(completedCount);
    expect(sat.confirmedByResidentCount + sat.awaitingResidentConfirmCount).toBe(completedCount);
    expect(sat.avgRating).toBeGreaterThanOrEqual(3);
    expect(sat.avgRating).toBeLessThanOrEqual(5);
    expect(sat.byTechGroup).toHaveLength(3);
  });

  it('aggregates residential zone context (kids, pets, external relatives) and preventive lifecycle without PII', () => {
    const zone = computeZoneContextSummary(units, households);
    expect(zone.zones).toHaveLength(4);
    expect(zone.zones.reduce((s, z) => s + z.totalUnits, 0)).toBe(units.length);
    expect(zone.totalKidsHouseholds).toBeGreaterThan(0);
    expect(zone.totalPetHouseholds).toBeGreaterThan(0);

    const prev = computePreventiveLifecycleOverview(inspections, REFERENCE_DATE);
    expect(prev.total).toBe(inspections.length);
    expect(prev.overdueCount + prev.dueSoonCount + prev.onTrackCount).toBe(inspections.length);
    // Sorted with most overdue / earliest due first
    for (let i = 1; i < prev.items.length; i++) {
      expect(prev.items[i].daysUntilDue).toBeGreaterThanOrEqual(prev.items[i - 1].daysUntilDue);
    }
  });
});
