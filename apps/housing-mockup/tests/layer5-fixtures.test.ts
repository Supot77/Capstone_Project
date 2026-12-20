import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  RESIDENT_DEMO_HOUSEHOLD_ID,
  RESIDENT_DEMO_UNIT_ID,
  USER_ACCOUNTS,
  computeDepartmentUsage
} from '../src/domain/housingRules';
import {
  CONTEXT_BUILDINGS,
  INTERACTIVE_HOUSE_SLOTS,
  SITE_WORLD
} from '../src/domain/siteLayout';
import type {
  DepartmentQuota,
  EmailLog,
  Household,
  HousingRequest,
  HousingUnit,
  InspectionItem,
  LifestyleCluster,
  PendingRequest,
  RepairTicket,
  SystemPolicies
} from '../src/domain/types';

const DATA_DIR = resolve(process.cwd(), 'public', 'data');

function readDataJson<T>(filename: string): T {
  return JSON.parse(readFileSync(resolve(DATA_DIR, filename), 'utf8')) as T;
}

interface HouseholdsBundle {
  clusters: LifestyleCluster[];
  compatibilityMatrix: Record<string, Record<string, number>>;
  policies: SystemPolicies;
  households: Household[];
  pendingRequests: PendingRequest[];
  housingRequests: HousingRequest[];
}

describe('Layer 5: Static Seed JSON & Contract Integrity Guards', () => {
  const units = readDataJson<HousingUnit[]>('units.json');
  const hhBundle = readDataJson<HouseholdsBundle>('households.json');
  const quotas = readDataJson<{ departments: DepartmentQuota[] }>('quotas.json').departments;
  const repairs = readDataJson<RepairTicket[]>('repairs.json');
  const inspections = readDataJson<InspectionItem[]>('inspections.json');
  const emails = readDataJson<EmailLog[]>('emails.json');

  it('maintains unique unit IDs and valid non-self-referencing adjacency links', () => {
    expect(units.length).toBeGreaterThanOrEqual(24);
    const unitIds = new Set(units.map((u) => u.id));
    expect(unitIds.size).toBe(units.length);

    for (const unit of units) {
      expect(unit.capacity).toBeGreaterThanOrEqual(1);
      expect(unit.distanceMeters).toBeGreaterThan(0);
      for (const adj of unit.adjacencies) {
        expect(adj.unitId).not.toBe(unit.id);
        expect(unitIds.has(adj.unitId)).toBe(true);
        expect(adj.weight).toBeGreaterThan(0);
      }
    }
  });

  it('keeps household, request, cluster, and department foreign keys valid and symmetric', () => {
    const unitIds = new Set(units.map((u) => u.id));
    const clusterIds = new Set(hhBundle.clusters.map((c) => c.id));
    const deptCodes = new Set(quotas.map((d) => d.code));
    const householdIds = new Set(hhBundle.households.map((h) => h.id));
    const housingRequestIds = new Set(hhBundle.housingRequests.map((r) => r.id));

    expect(clusterIds.size).toBe(hhBundle.clusters.length);
    for (const a of clusterIds) {
      for (const b of clusterIds) {
        const ab = hhBundle.compatibilityMatrix[a]?.[b];
        const ba = hhBundle.compatibilityMatrix[b]?.[a];
        expect(typeof ab).toBe('number');
        expect(Number.isFinite(ab)).toBe(true);
        expect(ab).toBeGreaterThanOrEqual(-10);
        expect(ab).toBeLessThanOrEqual(10);
        expect(ab).toBe(ba);
      }
    }

    for (const hh of hhBundle.households) {
      expect(unitIds.has(hh.unitId)).toBe(true);
      expect(clusterIds.has(hh.lifestyleClusterId)).toBe(true);
      expect(deptCodes.has(hh.originDepartment)).toBe(true);
      expect(deptCodes.has(hh.currentDepartment)).toBe(true);
      expect(hh.householdSize).toBeGreaterThanOrEqual(1);
    }

    for (const pending of hhBundle.pendingRequests) {
      expect(clusterIds.has(pending.lifestyleClusterId)).toBe(true);
      expect(deptCodes.has(pending.originDepartment)).toBe(true);
      expect(deptCodes.has(pending.currentDepartment)).toBe(true);
      if (pending.currentUnitId) expect(unitIds.has(pending.currentUnitId)).toBe(true);
      if (pending.housingRequestId) expect(housingRequestIds.has(pending.housingRequestId)).toBe(true);
    }

    for (const req of hhBundle.housingRequests) {
      expect(clusterIds.has(req.lifestyleClusterId)).toBe(true);
      expect(deptCodes.has(req.originDepartment)).toBe(true);
      if (req.householdId) expect(householdIds.has(req.householdId)).toBe(true);
      if (req.currentUnitId) expect(unitIds.has(req.currentUnitId)).toBe(true);
      if (req.assignedUnitId) expect(unitIds.has(req.assignedUnitId)).toBe(true);
    }

    const queuedRequestIds = hhBundle.housingRequests
      .filter((r) => r.status === 'IN_ALLOCATION_QUEUE')
      .map((r) => r.id)
      .sort();
    const pendingLinkedIds = hhBundle.pendingRequests
      .map((p) => p.housingRequestId)
      .filter((id): id is string => Boolean(id))
      .sort();
    expect(pendingLinkedIds).toEqual(queuedRequestIds);
  });

  it('satisfies physical occupancy, capacity, gender, pet, and department quota limits', () => {
    const occupantsByUnit = new Map<string, Household[]>();
    for (const hh of hhBundle.households) {
      const list = occupantsByUnit.get(hh.unitId) ?? [];
      list.push(hh);
      occupantsByUnit.set(hh.unitId, list);
    }

    for (const unit of units) {
      const occs = occupantsByUnit.get(unit.id) ?? [];
      const totalPeople = occs.reduce((sum, h) => sum + h.householdSize, 0);

      if (unit.occupancyStatus === 'VACANT' || unit.occupancyStatus === 'RESERVED') {
        expect(occs).toHaveLength(0);
      }
      if (unit.occupancyStatus === 'OCCUPIED') {
        expect(occs.length).toBeGreaterThanOrEqual(1);
      }
      if (unit.maintenanceStatus === 'MAJOR_REPAIR') {
        expect(unit.occupancyStatus).toBe('VACANT');
      }

      expect(totalPeople).toBeLessThanOrEqual(unit.capacity);
      for (const occ of occs) {
        if (unit.genderPolicy !== 'ALL') {
          expect(occ.gender).toBe(unit.genderPolicy);
        }
        if (occ.hasPets) {
          expect(unit.petsAllowed).toBe(true);
        }
      }
    }

    const usageMap = computeDepartmentUsage(units, hhBundle.households, quotas);
    for (const dept of quotas) {
      const usage = usageMap[dept.code];
      expect(usage).toBeDefined();
      expect(usage.usedHouses).toBeLessThanOrEqual(dept.houseQuota);
      expect(usage.usedDormRooms).toBeLessThanOrEqual(dept.dormQuota);
      expect(usage.usedPeople).toBeLessThanOrEqual(dept.headcountQuota);
    }
  });

  it('keeps RESIDENT_DEMO_* constants aligned with seed household and demo account', () => {
    const demoHh = hhBundle.households.find((h) => h.id === RESIDENT_DEMO_HOUSEHOLD_ID);
    expect(demoHh).toBeDefined();
    expect(demoHh?.unitId).toBe(RESIDENT_DEMO_UNIT_ID);
    expect(demoHh?.employeeId).toBe(USER_ACCOUNTS.RESIDENT.employeeId);
    expect(USER_ACCOUNTS.RESIDENT.unitId).toBe(RESIDENT_DEMO_UNIT_ID);
  });

  it('enforces repair PII masking, ON_HOLD reasons, inspection dates, unique email idempotency keys, and zero secret leaks', () => {
    const unitIds = new Set(units.map((u) => u.id));
    const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

    for (const ticket of repairs) {
      expect(unitIds.has(ticket.unitId)).toBe(true);
      if (ticket.status === 'ON_HOLD') {
        expect(ticket.holdReason.trim().length).toBeGreaterThan(0);
      }
      expect(ticket.maskedText).not.toMatch(/(?:\+66|0)\d{1,2}[-\s]?\d{3}[-\s]?\d{3,4}/);
      expect(ticket.maskedText).not.toMatch(/SCG-[A-Z]{2}-\d{3,6}/i);
    }

    for (const item of inspections) {
      expect(item.intervalMonths).toBeGreaterThan(0);
      expect(item.lastCompletedDate).toMatch(isoDateRegex);
      expect(item.nextDueDate).toMatch(isoDateRegex);
    }

    const idempotencyKeys = new Set(emails.map((e) => e.idempotencyKey));
    expect(idempotencyKeys.size).toBe(emails.length);

    for (const filename of [
      'units.json',
      'households.json',
      'quotas.json',
      'repairs.json',
      'inspections.json',
      'emails.json'
    ]) {
      const raw = readFileSync(resolve(DATA_DIR, filename), 'utf8');
      expect(raw).not.toMatch(/service_role|\.env\.local|AIza[0-9A-Za-z_-]{20,}|BEGIN PRIVATE KEY/i);
    }
  });

  it('keeps satellite 3D site layout mapped to all base house units and existing texture asset', () => {
    const houseUnits = units.filter((u) => u.type === 'HOUSE');
    for (const u of houseUnits) {
      expect(INTERACTIVE_HOUSE_SLOTS[u.id]).toBeDefined();
    }
    expect(CONTEXT_BUILDINGS.length).toBeGreaterThan(20);
    expect(SITE_WORLD.width).toBeGreaterThan(0);
    expect(SITE_WORLD.depth).toBeGreaterThan(0);

    const satAsset = resolve(process.cwd(), 'public', SITE_WORLD.satellitePath);
    expect(readFileSync(satAsset).byteLength).toBeGreaterThan(10_000);
  });
});
