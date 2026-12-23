import React from 'react';
import { act, render, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HousingProvider, useHousing } from '../src/context/HousingContext';
import {
  RESIDENT_DEMO_UNIT_ID,
  ROLES,
  USER_ACCOUNTS,
  buildIdempotencyKey
} from '../src/domain/housingRules';
import type { HousingDataset } from '../src/domain/types';
import { mockDataFetchError, setMockFetchOverride } from './setup';

const DATA_STORAGE_KEY = 'scg_housing_portal_data_v5';
const SESSION_STORAGE_KEY = 'scg_housing_portal_session_v2';
const DATA_DIR = resolve(process.cwd(), 'public', 'data');

function readJsonFixture<T>(filename: string): T {
  return JSON.parse(readFileSync(resolve(DATA_DIR, filename), 'utf8')) as T;
}

function renderWithHousingContext() {
  let latestCtx!: ReturnType<typeof useHousing>;

  const Harness: React.FC = () => {
    latestCtx = useHousing();
    return (
      <div data-testid="ctx-state">
        {latestCtx.loading ? 'loading' : latestCtx.loadError ? `error:${latestCtx.loadError}` : 'ready'}
      </div>
    );
  };

  const utils = render(
    <HousingProvider>
      <Harness />
    </HousingProvider>
  );

  return {
    ...utils,
    getCtx: () => latestCtx
  };
}

describe('Layer 3: HousingContext Hydration, Persistence, Role Gates & Atomicity', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('fetches all 6 JSON fixtures on cold start, builds unitLogs, and persists dataset to localStorage', async () => {
    const fetchSpy = vi.mocked(globalThis.fetch);
    const { getCtx } = renderWithHousingContext();

    await waitFor(() => expect(getCtx().loading).toBe(false));

    expect(fetchSpy).toHaveBeenCalledTimes(6);
    expect(getCtx().loadError).toBeNull();
    expect(getCtx().data?.units).toHaveLength(24);
    expect(getCtx().data?.households).toHaveLength(12);
    expect(getCtx().data?.unitLogs['A-101'].length).toBeGreaterThanOrEqual(1);
    expect(getCtx().data?.policies.allowResidentSelfServiceRequests).toBe(true);

    const persisted = JSON.parse(window.localStorage.getItem(DATA_STORAGE_KEY) || '{}') as HousingDataset;
    expect(persisted.units).toHaveLength(24);
    expect(persisted.housingRequests.length).toBeGreaterThanOrEqual(9);
  });

  it('hydrates from valid localStorage cache without fetching and backfills missing unitLogs/policies', async () => {
    const fetchSpy = vi.mocked(globalThis.fetch);
    const hhData = readJsonFixture<{
      clusters: HousingDataset['clusters'];
      compatibilityMatrix: HousingDataset['compatibilityMatrix'];
      households: HousingDataset['households'];
      pendingRequests: HousingDataset['pendingRequests'];
      housingRequests: HousingDataset['housingRequests'];
    }>('households.json');

    const partialSaved = {
      units: readJsonFixture<HousingDataset['units']>('units.json'),
      clusters: hhData.clusters,
      compatibilityMatrix: hhData.compatibilityMatrix,
      households: hhData.households,
      pendingRequests: hhData.pendingRequests,
      housingRequests: hhData.housingRequests,
      departments: readJsonFixture<{ departments: HousingDataset['departments'] }>('quotas.json').departments,
      repairs: readJsonFixture<HousingDataset['repairs']>('repairs.json'),
      inspections: readJsonFixture<HousingDataset['inspections']>('inspections.json'),
      emails: readJsonFixture<HousingDataset['emails']>('emails.json')
    };
    window.localStorage.setItem(DATA_STORAGE_KEY, JSON.stringify(partialSaved));

    const { getCtx } = renderWithHousingContext();
    await waitFor(() => expect(getCtx().loading).toBe(false));

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(getCtx().data?.unitLogs['D1-203'].length).toBeGreaterThanOrEqual(1);
    expect(getCtx().data?.policies.allowResidentSelfServiceRequests).toBe(true);
  });

  it('recovers from corrupted DATA_STORAGE_KEY JSON and ignores invalid SESSION_STORAGE_KEY values', async () => {
    const fetchSpy = vi.mocked(globalThis.fetch);
    window.localStorage.setItem(DATA_STORAGE_KEY, '{corrupt-json');
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify('SUPER_ADMIN_BOGUS'));

    const { getCtx } = renderWithHousingContext();
    await waitFor(() => expect(getCtx().loading).toBe(false));

    expect(fetchSpy).toHaveBeenCalledTimes(6);
    expect(getCtx().currentUser).toBeNull();
    expect(getCtx().loadError).toBeNull();
    expect(window.localStorage.getItem(DATA_STORAGE_KEY)).not.toBe('{corrupt-json');
  });

  it('surfaces loadError and keeps data null when a fixture fetch fails', async () => {
    setMockFetchOverride((url) => {
      if (url.pathname.endsWith('/units.json')) {
        return new Response('Server error', { status: 500 });
      }
      return null;
    });

    const { getCtx } = renderWithHousingContext();
    await waitFor(() => expect(getCtx().loading).toBe(false));

    expect(getCtx().data).toBeNull();
    expect(getCtx().loadError).toContain('units.json');
    expect(getCtx().loadError).toContain('500');
  });

  it('surfaces loadError when all fixture fetches return HTTP 500', async () => {
    mockDataFetchError(500, 'Outage');

    const { getCtx } = renderWithHousingContext();
    await waitFor(() => expect(getCtx().loading).toBe(false));

    expect(getCtx().data).toBeNull();
    expect(getCtx().loadError).toContain('500');
  });

  it('blocks VIEWER and RESIDENT from admin-only operational mutations while allowing VIEWER housing approvals', async () => {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(ROLES.VIEWER));

    const { getCtx } = renderWithHousingContext();
    await waitFor(() => expect(getCtx().loading).toBe(false));

    const snapshotBefore = window.localStorage.getItem(DATA_STORAGE_KEY);

    expect(getCtx().updateRepairStatus('REP-001', 'COMPLETED', '', 'done').ok).toBe(false);
    expect(getCtx().completeInspection('INS-01', '2026-11-24').ok).toBe(false);
    expect(getCtx().adjustInspectionDueDate('INS-01', '2026-12-01', 'delay').ok).toBe(false);
    expect(getCtx().setUnitMaintenanceStatus('D1-102', 'MAJOR_REPAIR', 'roof').ok).toBe(false);
    expect(
      getCtx().exitHousehold({
        householdId: 'HH-007',
        exitType: 'MOVE_OUT',
        reason: 'test',
        postExitUnitCondition: 'VACANT_READY'
      }).ok
    ).toBe(false);
    expect(
      getCtx().submitRepair({
        unitId: RESIDENT_DEMO_UNIT_ID,
        reporterName: 'Viewer',
        category: 'ไฟฟ้า',
        locationInUnit: 'ห้องนอน',
        urgency: 'NORMAL',
        summary: 'test',
        rawText: 'test',
        maskedText: 'test',
        aiOriginal: null,
        userEdited: false,
        isFallbackManual: true
      }).ok
    ).toBe(false);
    expect(
      getCtx().submitHousingRequest({
        requestType: 'NEW',
        applicantName: 'Viewer',
        employeeId: 'SCG-TS-0012',
        gender: 'MALE',
        positionLevel: 'OPERATOR',
        originDepartment: 'PROD',
        shift: 'DAY',
        householdSize: 1,
        hasYoungChildren: false,
        hasPets: false,
        requestedType: 'DORM',
        targetPreference: 'any',
        reason: 'test'
      }).ok
    ).toBe(false);

    act(() => {
      getCtx().loginAsRole(ROLES.RESIDENT);
    });
    expect(getCtx().confirmAllocation('REQ-01', 'D1-102').ok).toBe(false);
    expect(getCtx().sendHousingRequestToAllocation('HRQ-06').ok).toBe(false);
    expect(getCtx().approveRenewalRequest('HRQ-07').ok).toBe(false);
    expect(getCtx().rejectHousingRequest('HRQ-06', 'quota full').ok).toBe(false);
    expect(
      getCtx().registerNewUnit({
        id: 'C-101',
        type: 'HOUSE',
        building: 'โซน C',
        zone: 'โซน C',
        floor: 1,
        capacity: 4,
        distanceMeters: 300,
        petsAllowed: false,
        genderPolicy: 'ALL',
        leftRightNeighborIds: []
      }).ok
    ).toBe(false);

    expect(window.localStorage.getItem(DATA_STORAGE_KEY)).toBe(snapshotBefore);

    // VIEWER (Executive) is strictly read-only and CANNOT approve allocations, special models, or JR forms
    act(() => {
      getCtx().loginAsRole(ROLES.VIEWER);
    });
    expect(getCtx().confirmAllocation('REQ-01', 'D1-102').ok).toBe(false);
    expect(getCtx().hrDecideSpecialModel('CASE-02', 'APPROVE', 'test').ok).toBe(false);
    expect(getCtx().hrDecideRoomProposal('CASE-03', 'APPROVE', 'test').ok).toBe(false);
    expect(getCtx().hrDecideJrBudget('CASE-06', 'APPROVE', 'test').ok).toBe(false);
    expect(getCtx().completeHandoverCheckIn('CASE-08', '2026-11-24', 'test').ok).toBe(false);

    // HR_HEAD approves Step 3 (Special Model), Step 4 (Room -> RESERVED -> TECH Step 5), and Step 6 (JR Return -> Approve)
    act(() => {
      getCtx().loginAsRole(ROLES.HR_HEAD);
    });
    let spRes!: { ok: boolean };
    act(() => {
      spRes = getCtx().hrDecideSpecialModel('CASE-02', 'APPROVE', 'อนุมัติเพิ่มสิทธิ์');
    });
    expect(spRes.ok).toBe(true);
    expect(getCtx().data?.onboardingCases?.find((c) => c.id === 'CASE-02')?.stage).toBe('STEP2_QUOTA_CHECK');

    // Step 4 approval locks unit as RESERVED and routes directly to TECH Step 5
    let rmRes!: { ok: boolean };
    act(() => {
      rmRes = getCtx().hrDecideRoomProposal('CASE-03', 'APPROVE', 'อนุมัติห้อง');
    });
    expect(rmRes.ok).toBe(true);
    expect(getCtx().data?.units.find((u) => u.id === 'D1-202')?.occupancyStatus).toBe('RESERVED');
    expect(getCtx().data?.onboardingCases?.find((c) => c.id === 'CASE-03')?.stage).toBe('STEP5_TECH_ASSESSING');

    // Step 6 JR return routes back to TECH revision
    let jrRetRes!: { ok: boolean };
    act(() => {
      jrRetRes = getCtx().hrDecideJrBudget('CASE-06', 'RETURN', 'ขอปรับลดราคาสี');
    });
    expect(jrRetRes.ok).toBe(true);
    expect(getCtx().data?.onboardingCases?.find((c) => c.id === 'CASE-06')?.stage).toBe('STEP5_TECH_REVISION');

    // TECH cannot run HR/Admin actions, CAN run Step 5 (<= 5,000 skips to Step 7; > 5,000 goes to Step 6) & Step 7 -> Step 8
    act(() => {
      getCtx().loginAsRole(ROLES.TECH);
    });
    expect(getCtx().hrDecideJrBudget('CASE-06', 'APPROVE', 'unauthorized').ok).toBe(false);
    expect(getCtx().completeHandoverCheckIn('CASE-08', '2026-11-24', 'unauthorized').ok).toBe(false);

    // CASE-03 assessed at 3,200 THB skips JR directly to Step 7
    let assessRes!: ReturnType<ReturnType<typeof useHousing>['techSubmitAssessment']>;
    act(() => {
      assessRes = getCtx().techSubmitAssessment('CASE-03', {
        items: [{ id: 't1', description: 'ล้างแอร์', material: 'น้ำยา', costThb: 3200 }],
        durationDays: 2,
        expectedHandoverDate: '2026-11-26',
        forceJr: false
      });
    });
    expect(assessRes).toEqual({ ok: true, routedTo: 'REPAIR', totalCostThb: 3200 });
    expect(getCtx().data?.onboardingCases?.find((c) => c.id === 'CASE-03')?.stage).toBe('STEP7_IN_REPAIR');

    // CASE-03 mark ready -> Step 8 -> ADMIN handover sets D1-202 to OCCUPIED
    act(() => {
      getCtx().techMarkReadyForHandover('CASE-03', 3000, 'เสร็จเรียบร้อย');
    });
    expect(getCtx().data?.onboardingCases?.find((c) => c.id === 'CASE-03')?.stage).toBe('STEP8_READY_HANDOVER');

    act(() => {
      getCtx().loginAsRole(ROLES.ADMIN);
    });
    let hoRes!: { ok: boolean };
    act(() => {
      hoRes = getCtx().completeHandoverCheckIn('CASE-03', '2026-11-27', 'ตรวจรับผ่าน');
    });
    expect(hoRes.ok).toBe(true);
    expect(getCtx().data?.onboardingCases?.find((c) => c.id === 'CASE-03')?.stage).toBe('COMPLETED_OCCUPIED');
    expect(getCtx().data?.units.find((u) => u.id === 'D1-202')?.occupancyStatus).toBe('OCCUPIED');
    expect(getCtx().data?.households.some((h) => h.employeeId === 'SCG-TS-1601')).toBe(true);
  });

  it('enforces self-service policy, duplicate check, and admin-only autoSendToQueue on submitHousingRequest', async () => {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(ROLES.RESIDENT));

    const { getCtx } = renderWithHousingContext();
    await waitFor(() => expect(getCtx().loading).toBe(false));

    let res!: ReturnType<ReturnType<typeof useHousing>['submitHousingRequest']>;
    act(() => {
      res = getCtx().submitHousingRequest({
        requestType: 'TRANSFER',
        applicantName: USER_ACCOUNTS.RESIDENT.fullName,
        employeeId: USER_ACCOUNTS.RESIDENT.employeeId,
        householdId: 'HH-007',
        gender: 'MALE',
        positionLevel: 'OPERATOR',
        originDepartment: 'PROD',
        shift: 'NIGHT',
        householdSize: 1,
        hasYoungChildren: false,
        hasPets: false,
        requestedType: 'DORM',
        currentUnitId: RESIDENT_DEMO_UNIT_ID,
        targetPreference: 'ชั้น 1',
        reason: 'ขอย้ายลงชั้น 1',
        autoSendToQueue: true
      });
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.request.status).toBe('PENDING_REVIEW');
      expect(res.request.submittedByRole).toBe('RESIDENT');
    }

    let dupRes!: typeof res;
    act(() => {
      dupRes = getCtx().submitHousingRequest({
        requestType: 'TRANSFER',
        applicantName: USER_ACCOUNTS.RESIDENT.fullName,
        employeeId: USER_ACCOUNTS.RESIDENT.employeeId.toLowerCase(),
        gender: 'MALE',
        positionLevel: 'OPERATOR',
        originDepartment: 'PROD',
        shift: 'NIGHT',
        householdSize: 1,
        hasYoungChildren: false,
        hasPets: false,
        requestedType: 'DORM',
        targetPreference: 'ชั้น 1',
        reason: 'ซ้ำ'
      });
    });
    expect(dupRes.ok).toBe(false);

    act(() => {
      getCtx().toggleResidentSelfServicePolicy(false);
    });
    let blockedRes!: typeof res;
    act(() => {
      blockedRes = getCtx().submitHousingRequest({
        requestType: 'RENEWAL',
        applicantName: USER_ACCOUNTS.RESIDENT.fullName,
        employeeId: USER_ACCOUNTS.RESIDENT.employeeId,
        gender: 'MALE',
        positionLevel: 'OPERATOR',
        originDepartment: 'PROD',
        shift: 'NIGHT',
        householdSize: 1,
        hasYoungChildren: false,
        hasPets: false,
        requestedType: 'DORM',
        targetPreference: 'ห้องเดิม',
        reason: 'พักต่อ'
      });
    });
    expect(blockedRes.ok).toBe(false);
  });

  it('preserves full dataset on confirmAllocation conflict and commits atomic relocation updates on success', async () => {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(ROLES.ADMIN));

    const { getCtx } = renderWithHousingContext();
    await waitFor(() => expect(getCtx().loading).toBe(false));

    const beforeStorage = window.localStorage.getItem(DATA_STORAGE_KEY);
    const beforeHouseholdsCount = getCtx().data!.households.length;
    const beforePendingCount = getCtx().data!.pendingRequests.length;

    let conflictRes!: ReturnType<ReturnType<typeof useHousing>['confirmAllocation']>;
    act(() => {
      conflictRes = getCtx().confirmAllocation('REQ-05', 'D1-102', true);
    });
    expect(conflictRes.ok).toBe(false);
    expect(getCtx().data!.households).toHaveLength(beforeHouseholdsCount);
    expect(getCtx().data!.pendingRequests).toHaveLength(beforePendingCount);
    expect(getCtx().data!.units.find((u) => u.id === 'D1-102')?.occupancyStatus).toBe('VACANT');
    expect(window.localStorage.getItem(DATA_STORAGE_KEY)).toBe(beforeStorage);

    let okRes!: ReturnType<ReturnType<typeof useHousing>['confirmAllocation']>;
    act(() => {
      okRes = getCtx().confirmAllocation('REQ-05', 'D1-102', false);
    });
    expect(okRes).toEqual({ ok: true, unitId: 'D1-102', householdId: 'HH-006' });

    const after = getCtx().data!;
    expect(after.units.find((u) => u.id === 'D1-201')?.occupancyStatus).toBe('VACANT');
    expect(after.units.find((u) => u.id === 'D1-102')?.occupancyStatus).toBe('OCCUPIED');
    expect(after.households.find((h) => h.id === 'HH-006')?.unitId).toBe('D1-102');
    expect(after.pendingRequests.some((p) => p.id === 'REQ-05')).toBe(false);
    expect(after.housingRequests.find((hr) => hr.id === 'HRQ-05')?.status).toBe('APPROVED');
    expect(after.housingRequests.find((hr) => hr.id === 'HRQ-05')?.assignedUnitId).toBe('D1-102');
    expect(after.unitLogs['D1-201'].some((l) => l.action.includes('ย้ายออก'))).toBe(true);
    expect(after.unitLogs['D1-102'].some((l) => l.action.includes('ย้ายเข้า'))).toBe(true);
  });

  it('keeps shared dorm OCCUPIED until last roommate exits', async () => {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(ROLES.ADMIN));

    const { getCtx } = renderWithHousingContext();
    await waitFor(() => expect(getCtx().loading).toBe(false));

    let allocRes!: ReturnType<ReturnType<typeof useHousing>['confirmAllocation']>;
    act(() => {
      allocRes = getCtx().confirmAllocation('REQ-01', 'D1-204', false);
    });
    expect(allocRes.ok).toBe(true);
    expect(getCtx().data!.households.filter((h) => h.unitId === 'D1-204')).toHaveLength(2);

    act(() => {
      getCtx().exitHousehold({
        householdId: 'HH-008',
        exitType: 'MOVE_OUT',
        reason: 'ย้ายงาน',
        postExitUnitCondition: 'VACANT_READY'
      });
    });
    expect(getCtx().data!.units.find((u) => u.id === 'D1-204')?.occupancyStatus).toBe('OCCUPIED');
  });

  it('triggers idempotent HAZARDOUS email, respects MAJOR_REPAIR lock, and clears maintenanceStatus on completion', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-24T09:15:30+07:00'));

    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(ROLES.ADMIN));

    const { getCtx } = renderWithHousingContext();
    await waitFor(() => expect(getCtx().loading).toBe(false));

    let repairRes!: ReturnType<ReturnType<typeof useHousing>['submitRepair']>;
    act(() => {
      repairRes = getCtx().submitRepair({
        unitId: 'B-102',
        reporterName: USER_ACCOUNTS.ADMIN.fullName,
        category: 'ไฟฟ้า',
        locationInUnit: 'ห้องนอน',
        urgency: 'HAZARDOUS',
        summary: 'สายไฟชำรุดระหว่างซ่อมหลังคา',
        rawText: 'สายไฟชำรุด',
        maskedText: 'สายไฟชำรุด',
        aiOriginal: null,
        userEdited: false,
        isFallbackManual: true
      });
    });

    expect(repairRes.ok).toBe(true);
    if (repairRes.ok) {
      expect(repairRes.emailTriggered).toBe(true);
      expect(repairRes.repair.createdAt).toBe('2026-11-24T09:15:30');
      const expectedKey = buildIdempotencyKey('HAZARDOUS_ALERT', repairRes.repair.id, '2026-11-24');
      expect(getCtx().data!.emails.some((e) => e.idempotencyKey === expectedKey)).toBe(true);
    }
    expect(getCtx().data!.units.find((u) => u.id === 'B-102')?.maintenanceStatus).toBe('MAJOR_REPAIR');

    expect(getCtx().data!.units.find((u) => u.id === 'D1-103')?.maintenanceStatus).toBe('HAZARDOUS');
    act(() => {
      getCtx().updateRepairStatus('REP-001', 'COMPLETED', '', 'เปลี่ยนปลั๊กไฟเรียบร้อย');
    });
    expect(getCtx().data!.units.find((u) => u.id === 'D1-103')?.maintenanceStatus).toBe('NORMAL');
  });
});
