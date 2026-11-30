import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ROLES,
  authenticateAccount,
  buildAllocationOptions,
  buildIdempotencyKey,
  calculateNextDueDate,
  canAccessPortalPath,
  canMutate,
  classifyHeatmapTier,
  computeBuildingRepairSummary,
  computeDepartmentUsage,
  computeUnitRepairFrequencies,
  evaluateEligibility,
  filterRepairsForHeatmap,
  getRenewalDueStatus,
  isDuplicateInspectionCompletion,
  sortRepairsByPriority,
  validateAllocationTransaction,
  validateExitTransition,
  validateRepairTransition
} from './housingRules';
import { extractRepairFields, maskThaiPii } from './nlpSimulator';
import type {
  DepartmentQuota,
  Household,
  HousingRequest,
  HousingUnit,
  LifestyleCluster,
  PendingRequest,
  RepairTicket
} from './types';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, '../../public/data');

function loadFixture<T>(filename: string): T {
  return JSON.parse(fs.readFileSync(path.join(dataDir, filename), 'utf8')) as T;
}

describe('SCG Workforce Housing Core Domain Rules', () => {
  it('authenticates accounts and isolates portal routes per role', () => {
    const adminLogin = authenticateAccount('SCG-TS-0101', 'scg2026');
    expect(adminLogin.ok).toBe(true);
    if (adminLogin.ok) expect(adminLogin.account.role).toBe(ROLES.ADMIN);

    expect(authenticateAccount('SCG-TS-0101', 'wrong').ok).toBe(false);
    expect(authenticateAccount('', 'scg2026').ok).toBe(false);

    expect(canAccessPortalPath(ROLES.ADMIN, '/admin/allocation')).toBe(true);
    expect(canAccessPortalPath(ROLES.ADMIN, '/resident')).toBe(false);
    expect(canMutate(ROLES.ADMIN)).toBe(true);

    expect(canAccessPortalPath(ROLES.RESIDENT, '/resident/housing-requests')).toBe(true);
    expect(canAccessPortalPath(ROLES.RESIDENT, '/admin/map')).toBe(false);
    expect(canMutate(ROLES.RESIDENT)).toBe(false);

    expect(canAccessPortalPath(ROLES.VIEWER, '/executive/quotas')).toBe(true);
    expect(canAccessPortalPath(ROLES.VIEWER, '/admin/allocation')).toBe(false);
    expect(canMutate(ROLES.VIEWER)).toBe(false);
  });

  it('clamps end-of-month inspection due dates cleanly', () => {
    expect(calculateNextDueDate('2026-01-31', 1)).toBe('2026-02-28');
    expect(calculateNextDueDate('2024-01-31', 1)).toBe('2024-02-29');
    expect(calculateNextDueDate('2026-05-31', 1)).toBe('2026-06-30');
    expect(calculateNextDueDate('2026-08-15', 3)).toBe('2026-11-15');
    expect(calculateNextDueDate('2026-02-20', 12)).toBe('2027-02-20');
  });

  it('prevents same-day duplicate inspection completion & evaluates annual renewal due window', () => {
    expect(isDuplicateInspectionCompletion({ lastCompletedDate: '2026-11-24' }, '2026-11-24')).toBe(true);
    expect(isDuplicateInspectionCompletion({ lastCompletedDate: '2026-11-24' }, '2026-11-25')).toBe(false);

    expect(getRenewalDueStatus('2026-12-01', '2026-11-24')).toEqual({
      status: 'DUE_SOON',
      daysRemaining: 7
    });
    expect(getRenewalDueStatus('2026-11-20', '2026-11-24').status).toBe('OVERDUE');
    expect(getRenewalDueStatus('2027-05-01', '2026-11-24').status).toBe('OK');
  });

  it('sorts HAZARDOUS repairs first and enforces mandatory reasons on ON_HOLD and exit transitions', () => {
    const repairs = loadFixture<RepairTicket[]>('repairs.json');
    const sorted = sortRepairsByPriority(repairs);
    expect(sorted[0].urgency).toBe('HAZARDOUS');
    expect(sorted[sorted.length - 1].status).toBe('COMPLETED');

    expect(validateRepairTransition('ON_HOLD', '').ok).toBe(false);
    expect(validateRepairTransition('ON_HOLD', '   ').ok).toBe(false);
    expect(validateRepairTransition('ON_HOLD', 'รออะไหล่จากคลัง').ok).toBe(true);
    expect(validateRepairTransition('IN_PROGRESS', '').ok).toBe(true);

    expect(validateExitTransition('MOVE_OUT', '').ok).toBe(false);
    expect(validateExitTransition('TERMINATION', '  ').ok).toBe(false);
    expect(validateExitTransition('TERMINATION', 'ลาออกจากบริษัท').ok).toBe(true);
  });

  it('masks Thai PII and prioritizes electrical/gas hazards in NLP extraction', () => {
    const masked = maskThaiPii('นายสมชาย ใจดี รหัส SCG-TS-1255 แจ้งปลั๊กไฟมีประกายไฟ โทร 081-234-5678');
    expect(masked.maskedText).not.toContain('081-234-5678');
    expect(masked.maskedText).not.toContain('SCG-TS-1255');
    expect(masked.maskedText).not.toContain('สมชาย');
    expect(masked.maskedCount).toBeGreaterThanOrEqual(3);

    const elec = extractRepairFields('ปลั๊กไฟในห้องน้ำห้อง D1-203 มีกลิ่นไหม้กับไฟแลบเมื่อกี้เลยครับ โทร 089-111-2222');
    expect(elec.category).toBe('ไฟฟ้า');
    expect(elec.locationInUnit).toBe('ห้องน้ำ');
    expect(elec.urgency).toBe('HAZARDOUS');

    const gas = extractRepairFields('ได้กลิ่นแก๊สรั่วตรงหัวเตาห้องครัวหลังบ้าน A-102');
    expect(gas.category).toBe('แก๊สและเชื้อเพลิง');
    expect(gas.urgency).toBe('HAZARDOUS');
  });

  it('evaluates 4-step matching pipeline: eligibility, hard elimination breakdown, soft scoring (L/R, Up/Down, Roommate), priority & infeasible diagnosis', () => {
    const units = loadFixture<HousingUnit[]>('units.json');
    const hhData = loadFixture<{
      clusters: LifestyleCluster[];
      compatibilityMatrix: Record<string, Record<string, number>>;
      households: Household[];
      pendingRequests: PendingRequest[];
      housingRequests: HousingRequest[];
    }>('households.json');
    const quotasData = loadFixture<{ departments: DepartmentQuota[] }>('quotas.json');

    // Step 1: Single operator requesting HOUSE fails single-house eligibility rule
    const singleOpHouse = evaluateEligibility({
      requestedType: 'HOUSE',
      householdSize: 1,
      hasYoungChildren: false,
      hasPets: false,
      positionLevel: 'OPERATOR'
    });
    expect(singleOpHouse.passed).toBe(false);

    // Step 2-4: REQ-01 (DORM, NIGHT, C1) vs pending queue including REQ-05 (TRANSFER)
    const req1 = hhData.pendingRequests.find((r) => r.id === 'REQ-01')!;
    const res1 = buildAllocationOptions({
      request: req1,
      units,
      households: hhData.households,
      quotas: quotasData.departments,
      clusters: hhData.clusters,
      compatibilityMatrix: hhData.compatibilityMatrix,
      allPendingRequests: hhData.pendingRequests
    });
    expect(res1.feasible).toBe(true);
    expect(res1.eligibility.passed).toBe(true);
    expect(res1.options).toHaveLength(3);
    expect(res1.hardFilterReport.eliminatedCount).toBeGreaterThan(0);
    expect(res1.hardFilterReport.breakdown.some((b) => b.ruleCode === 'GENDER_POLICY')).toBe(true);

    // Verify Soft Scoring Breakdown includes Left/Right, Up/Down, Roommate, Commute, Preference
    const topOpt = res1.options[0];
    expect(topOpt.breakdown.neighborWeightPct).toBe(35);
    expect(topOpt.breakdown.roommateWeightPct).toBe(20);
    expect(topOpt.breakdown.commuteWeightPct).toBe(25);
    expect(topOpt.breakdown.preferenceWeightPct).toBe(20);
    expect(topOpt.breakdown.neighborLeftRightPct).not.toBeNull();
    expect(topOpt.breakdown.neighborUpDownPct).not.toBeNull();
    expect(topOpt.breakdown.roommatePct).not.toBeNull();

    // Verify Priority Tier comparison (REQ-05 TRANSFER is Tier 1, competing against REQ-01 NEW Tier 2)
    expect(res1.prioritySummary.tierRank).toBe(2);
    expect(res1.prioritySummary.hasHigherPriorityInQueue).toBe(true);

    const req5 = hhData.pendingRequests.find((r) => r.id === 'REQ-05')!;
    const res5 = buildAllocationOptions({
      request: req5,
      units,
      households: hhData.households,
      quotas: quotasData.departments,
      clusters: hhData.clusters,
      compatibilityMatrix: hhData.compatibilityMatrix,
      allPendingRequests: hhData.pendingRequests
    });
    expect(res5.feasible).toBe(true);
    expect(res5.prioritySummary.tierRank).toBe(1);
    expect(res5.prioritySummary.hasCompetingNewRequests).toBe(true);

    // Shared Roommate unit D1-204 (currently occupied 1/2 by male C3 HH-008) accepts 1 more male, blocks female
    const d1_204 = units.find((u) => u.id === 'D1-204')!;
    const d1_204Occupants = hhData.households.filter((h) => h.unitId === 'D1-204');
    const usage = computeDepartmentUsage(units, hhData.households, quotasData.departments);
    const prodQuota = quotasData.departments.find((d) => d.code === 'PROD')!;
    expect(
      validateAllocationTransaction({
        unit: d1_204,
        household: req1,
        usage: usage.PROD,
        departmentQuota: prodQuota,
        occupantsInUnit: d1_204Occupants
      }).ok
    ).toBe(true);

    const req2 = hhData.pendingRequests.find((r) => r.id === 'REQ-02')!;
    expect(
      validateAllocationTransaction({
        unit: d1_204,
        household: req2,
        usage: usage.QC,
        departmentQuota: quotasData.departments.find((d) => d.code === 'QC')!,
        occupantsInUnit: d1_204Occupants
      }).ok
    ).toBe(false);

    // Infeasible diagnosis for REQ-04 (PROD house quota 2/2 full)
    const req4 = hhData.pendingRequests.find((r) => r.id === 'REQ-04')!;
    const res4 = buildAllocationOptions({
      request: req4,
      units,
      households: hhData.households,
      quotas: quotasData.departments,
      clusters: hhData.clusters,
      compatibilityMatrix: hhData.compatibilityMatrix,
      allPendingRequests: hhData.pendingRequests
    });
    expect(res4.feasible).toBe(false);
    expect(res4.reasons.length).toBeGreaterThan(0);
    expect(hhData.housingRequests.length).toBeGreaterThanOrEqual(7);
  });

  it('rejects race conflict and major repair in single-transaction allocation validation', () => {
    const units = loadFixture<HousingUnit[]>('units.json');
    const hhData = loadFixture<{ households: Household[]; pendingRequests: PendingRequest[] }>('households.json');
    const quotasData = loadFixture<{ departments: DepartmentQuota[] }>('quotas.json');
    const usage = computeDepartmentUsage(units, hhData.households, quotasData.departments);

    const vacantDorm = units.find((u) => u.id === 'D1-102')!;
    const req1 = hhData.pendingRequests.find((r) => r.id === 'REQ-01')!;
    const prodQuota = quotasData.departments.find((d) => d.code === 'PROD')!;

    expect(
      validateAllocationTransaction({
        unit: vacantDorm,
        household: req1,
        usage: usage.PROD,
        departmentQuota: prodQuota,
        simulateConflict: false
      }).ok
    ).toBe(true);

    expect(
      validateAllocationTransaction({
        unit: vacantDorm,
        household: req1,
        usage: usage.PROD,
        departmentQuota: prodQuota,
        simulateConflict: true
      }).ok
    ).toBe(false);

    const majorHouse = units.find((u) => u.id === 'B-102')!;
    const req3 = hhData.pendingRequests.find((r) => r.id === 'REQ-03')!;
    const maintQuota = quotasData.departments.find((d) => d.code === 'MAINT')!;
    expect(
      validateAllocationTransaction({
        unit: majorHouse,
        household: req3,
        usage: usage.MAINT,
        departmentQuota: maintQuota
      }).ok
    ).toBe(false);

    expect(buildIdempotencyKey('HAZARDOUS_ALERT', 'REP-009', '2026-11-24T10:30:00')).toBe(
      'HAZARDOUS_ALERT:REP-009:2026-11-24'
    );
  });

  it('computes statistical repair-frequency heatmap by time range, category, tier thresholds, and dynamic tickets', () => {
    const units = loadFixture<HousingUnit[]>('units.json');
    const repairs = loadFixture<RepairTicket[]>('repairs.json');

    expect(classifyHeatmapTier(0).level).toBe('NONE');
    expect(classifyHeatmapTier(1).level).toBe('LOW');
    expect(classifyHeatmapTier(2).level).toBe('LOW');
    expect(classifyHeatmapTier(3).level).toBe('MEDIUM');
    expect(classifyHeatmapTier(4).level).toBe('MEDIUM');
    expect(classifyHeatmapTier(5).level).toBe('HIGH');

    const allStats = computeUnitRepairFrequencies(units, repairs, { timeRange: 'ALL', category: 'ALL' });
    expect(allStats['D1-103'].count).toBe(6);
    expect(allStats['D1-103'].tier.level).toBe('HIGH');
    expect(allStats['D1-103'].topCategory).toBe('ไฟฟ้า');
    expect(allStats['D1-103'].categoryBreakdown[0]).toMatchObject({ category: 'ไฟฟ้า', count: 4 });
    expect(allStats['A-102'].count).toBe(5);
    expect(allStats['A-102'].tier.level).toBe('HIGH');
    expect(allStats['A-105'].count).toBe(0);
    expect(allStats['A-105'].tier.level).toBe('NONE');

    // Time range filtering relative to REFERENCE_DATE (2026-11-24): 30D excludes older historical items
    const stats30D = computeUnitRepairFrequencies(units, repairs, { timeRange: '30D', category: 'ALL' });
    const stats90D = computeUnitRepairFrequencies(units, repairs, { timeRange: '90D', category: 'ALL' });
    const stats1Y = computeUnitRepairFrequencies(units, repairs, { timeRange: '1Y', category: 'ALL' });
    expect(stats30D['D1-103'].count).toBe(3);
    expect(stats30D['D1-103'].tier.level).toBe('MEDIUM');
    expect(stats90D['D1-103'].count).toBe(4);
    expect(stats1Y['D1-103'].count).toBe(5);
    expect(stats1Y['D1-103'].tier.level).toBe('HIGH');
    expect(stats1Y['D2-103'].count).toBe(0); // REP-043 is in 2025-08-12 (>1Y)
    expect(allStats['D2-103'].count).toBe(1);

    // Category filter narrows statistical counts accurately
    const elecOnly = filterRepairsForHeatmap(repairs, { timeRange: 'ALL', category: 'ไฟฟ้า' });
    expect(elecOnly.every((r) => r.category === 'ไฟฟ้า')).toBe(true);
    const a102Plumbing = computeUnitRepairFrequencies(units, repairs, {
      timeRange: 'ALL',
      category: 'ประปา'
    });
    expect(a102Plumbing['A-102'].count).toBe(3);
    expect(a102Plumbing['A-102'].tier.level).toBe('MEDIUM');

    // Building summary ranks highest frequency building first with aggregated totals
    const buildings = computeBuildingRepairSummary(units, repairs, { timeRange: 'ALL', category: 'ALL' });
    expect(buildings[0].building).toBe('หอพัก 1');
    expect(buildings[0].totalRepairs).toBe(17);
    expect(buildings.reduce((sum, b) => sum + b.totalRepairs, 0)).toBe(repairs.length);

    // Dynamic update when a new repair ticket is submitted into React state
    const extraTicket: RepairTicket = {
      id: 'REP-999',
      unitId: 'A-104',
      reporterName: 'นายมานะ รักงาน',
      category: 'ไฟฟ้า',
      locationInUnit: 'ห้องโถง',
      urgency: 'NORMAL',
      status: 'RECEIVED',
      rawText: 'สวิตช์ไฟห้องโถงขัดข้อง',
      maskedText: 'สวิตช์ไฟห้องโถงขัดข้อง',
      summary: 'สวิตช์ไฟห้องโถงขัดข้อง',
      aiOriginal: null,
      userEdited: true,
      holdReason: '',
      createdAt: '2026-11-24T12:00:00',
      history: []
    };
    const updatedStats = computeUnitRepairFrequencies(units, [...repairs, extraTicket], {
      timeRange: '30D',
      category: 'ไฟฟ้า'
    });
    expect(updatedStats['A-104'].count).toBe(1);
    expect(updatedStats['A-104'].tier.level).toBe('LOW');
  });
});
