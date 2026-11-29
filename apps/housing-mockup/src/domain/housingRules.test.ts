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
  computeDepartmentUsage,
  isDuplicateInspectionCompletion,
  sortRepairsByPriority,
  validateAllocationTransaction,
  validateRepairTransition
} from './housingRules';
import { extractRepairFields, maskThaiPii } from './nlpSimulator';
import type { DepartmentQuota, Household, HousingUnit, LifestyleCluster, PendingRequest, RepairTicket } from './types';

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

    expect(canAccessPortalPath(ROLES.RESIDENT, '/resident/repairs')).toBe(true);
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

  it('prevents same-day duplicate inspection completion', () => {
    expect(isDuplicateInspectionCompletion({ lastCompletedDate: '2026-11-24' }, '2026-11-24')).toBe(true);
    expect(isDuplicateInspectionCompletion({ lastCompletedDate: '2026-11-24' }, '2026-11-25')).toBe(false);
  });

  it('sorts HAZARDOUS repairs first and enforces hold reason on ON_HOLD', () => {
    const repairs = loadFixture<RepairTicket[]>('repairs.json');
    const sorted = sortRepairsByPriority(repairs);
    expect(sorted[0].urgency).toBe('HAZARDOUS');
    expect(sorted[sorted.length - 1].status).toBe('COMPLETED');

    expect(validateRepairTransition('ON_HOLD', '').ok).toBe(false);
    expect(validateRepairTransition('ON_HOLD', '   ').ok).toBe(false);
    expect(validateRepairTransition('ON_HOLD', 'รออะไหล่จากคลัง').ok).toBe(true);
    expect(validateRepairTransition('IN_PROGRESS', '').ok).toBe(true);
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

  it('builds 3 allocation options with dynamic fairness and diagnoses infeasible cases', () => {
    const units = loadFixture<HousingUnit[]>('units.json');
    const hhData = loadFixture<{
      clusters: LifestyleCluster[];
      compatibilityMatrix: Record<string, Record<string, number>>;
      households: Household[];
      pendingRequests: PendingRequest[];
    }>('households.json');
    const quotasData = loadFixture<{ departments: DepartmentQuota[] }>('quotas.json');

    const req1 = hhData.pendingRequests.find((r) => r.id === 'REQ-01')!;
    const res1 = buildAllocationOptions({
      request: req1,
      units,
      households: hhData.households,
      quotas: quotasData.departments,
      clusters: hhData.clusters,
      compatibilityMatrix: hhData.compatibilityMatrix
    });
    expect(res1.feasible).toBe(true);
    expect(res1.options).toHaveLength(3);
    expect(res1.fairnessSummary).not.toBeNull();

    const req4 = hhData.pendingRequests.find((r) => r.id === 'REQ-04')!;
    const res4 = buildAllocationOptions({
      request: req4,
      units,
      households: hhData.households,
      quotas: quotasData.departments,
      clusters: hhData.clusters,
      compatibilityMatrix: hhData.compatibilityMatrix
    });
    expect(res4.feasible).toBe(false);
    expect(res4.reasons.length).toBeGreaterThan(0);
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
});
