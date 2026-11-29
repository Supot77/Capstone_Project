import { describe, expect, it } from 'vitest';
import {
  DEPT_LABELS,
  EXIT_TYPE_LABELS,
  HOUSING_REQ_STATUS_META,
  HOUSING_REQ_TYPE_META,
  MAINTENANCE_META,
  NOTIFICATION_CHANNEL_META,
  OCCUPANCY_META,
  POSITION_LABELS,
  REPAIR_STATUS_META,
  SHIFT_LABELS,
  URGENCY_META,
  formatThaiDate,
  formatThaiDateTime,
  formatThaiFullDate
} from '../src/domain/formatters';
import {
  deriveClusterId,
  evaluateEligibility,
  formatRenewalDueLabel,
  getInspectionDueStatus,
  validateAllocationTransaction
} from '../src/domain/housingRules';
import type { DepartmentQuota, HousingUnit, PendingRequest } from '../src/domain/types';

describe('Layer 1: Formatters & Edge Domain Rules', () => {
  it('formats Buddhist Era Thai dates, full dates, timestamps, and empty fallbacks', () => {
    expect(formatThaiDate()).toBe('-');
    expect(formatThaiDate('')).toBe('-');
    expect(formatThaiDate('invalid')).toBe('invalid');
    expect(formatThaiDate('2026-11-24')).toBe('24 พ.ย. 2569');
    expect(formatThaiFullDate('2026-01-05')).toBe('5 มกราคม 2569');
    expect(formatThaiDateTime('2026-11-24T09:15:30')).toBe('24 พ.ย. 2569 เวลา 09:15 น.');
    expect(formatThaiDateTime('2026-11-24')).toBe('24 พ.ย. 2569');
  });

  it('keeps formatter metadata maps complete for all canonical enum keys', () => {
    expect(Object.keys(SHIFT_LABELS)).toEqual(['DAY', 'NIGHT', 'ROTATING']);
    expect(Object.keys(POSITION_LABELS)).toEqual(['OPERATOR', 'SUPERVISOR', 'ENGINEER']);
    expect(Object.keys(DEPT_LABELS)).toEqual(['PROD', 'MAINT', 'QC', 'LOG']);
    expect(Object.keys(OCCUPANCY_META)).toEqual(['VACANT', 'OCCUPIED', 'RESERVED']);
    expect(Object.keys(MAINTENANCE_META)).toEqual([
      'NORMAL',
      'MINOR_REPAIR',
      'URGENT',
      'HAZARDOUS',
      'MAJOR_REPAIR'
    ]);
    expect(Object.keys(URGENCY_META)).toEqual(['HAZARDOUS', 'URGENT', 'NORMAL']);
    expect(Object.keys(REPAIR_STATUS_META)).toEqual(['RECEIVED', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED']);
    expect(Object.keys(HOUSING_REQ_TYPE_META)).toEqual(['NEW', 'TRANSFER', 'RENEWAL']);
    expect(Object.keys(HOUSING_REQ_STATUS_META)).toEqual([
      'PENDING_REVIEW',
      'IN_ALLOCATION_QUEUE',
      'APPROVED',
      'REJECTED'
    ]);
    expect(Object.keys(EXIT_TYPE_LABELS)).toEqual(['MOVE_OUT', 'TERMINATION']);
    expect(Object.keys(NOTIFICATION_CHANNEL_META)).toEqual([
      'IN_APP',
      'IN_APP_AND_EMAIL',
      'IN_APP_CONFIRM_SCG'
    ]);
  });

  it('derives lifestyle clusters in priority order (pets > young children > night/rotating > day)', () => {
    expect(deriveClusterId({ hasPets: true, hasYoungChildren: true, shift: 'NIGHT' })).toBe('C4');
    expect(deriveClusterId({ hasPets: false, hasYoungChildren: true, shift: 'NIGHT' })).toBe('C2');
    expect(deriveClusterId({ hasPets: false, hasYoungChildren: false, shift: 'NIGHT' })).toBe('C1');
    expect(deriveClusterId({ hasPets: false, hasYoungChildren: false, shift: 'ROTATING' })).toBe('C1');
    expect(deriveClusterId({ hasPets: false, hasYoungChildren: false, shift: 'DAY' })).toBe('C3');
  });

  it('evaluates inspection due boundaries and Thai renewal labels', () => {
    expect(getInspectionDueStatus('2026-11-23', '2026-11-24')).toBe('OVERDUE');
    expect(getInspectionDueStatus('2026-11-24', '2026-11-24')).toBe('DUE_SOON');
    expect(getInspectionDueStatus('2026-12-01', '2026-11-24')).toBe('DUE_SOON');
    expect(getInspectionDueStatus('2026-12-02', '2026-11-24')).toBe('OK');

    expect(formatRenewalDueLabel({ status: 'OK', daysRemaining: null })).toBe('ปกติ');
    expect(formatRenewalDueLabel({ status: 'OVERDUE', daysRemaining: -3 })).toBe('เกินกำหนด 3 วัน');
    expect(formatRenewalDueLabel({ status: 'DUE_SOON', daysRemaining: 0 })).toBe('ครบกำหนดวันนี้');
    expect(formatRenewalDueLabel({ status: 'DUE_SOON', daysRemaining: 10 })).toBe('อีก 10 วัน');
    expect(formatRenewalDueLabel({ status: 'OK', daysRemaining: 45 })).toBe('ปกติ (อีก 45 วัน)');
  });

  it('enforces HOUSE and DORM eligibility edge cases', () => {
    expect(
      evaluateEligibility({
        requestedType: 'HOUSE',
        householdSize: 1,
        hasYoungChildren: false,
        hasPets: false,
        positionLevel: 'SUPERVISOR'
      }).passed
    ).toBe(true);

    expect(
      evaluateEligibility({
        requestedType: 'HOUSE',
        householdSize: 1,
        hasYoungChildren: false,
        hasPets: true,
        positionLevel: 'OPERATOR'
      }).passed
    ).toBe(true);

    expect(
      evaluateEligibility({
        requestedType: 'DORM',
        householdSize: 1,
        hasYoungChildren: false,
        hasPets: true,
        positionLevel: 'OPERATOR'
      }).passed
    ).toBe(false);

    expect(
      evaluateEligibility({
        requestedType: 'DORM',
        householdSize: 3,
        hasYoungChildren: false,
        hasPets: false,
        positionLevel: 'OPERATOR'
      }).passed
    ).toBe(false);
  });

  it('rejects RESERVED, CAPACITY, PETS_POLICY, and GENDER_POLICY violations in allocation transactions', () => {
    const baseUnit: HousingUnit = {
      id: 'D1-199',
      type: 'DORM',
      typeLabel: 'หอพักเดี่ยว/รวม',
      building: 'D1',
      zone: 'โซน D1',
      floor: 1,
      capacity: 2,
      occupancyStatus: 'VACANT',
      maintenanceStatus: 'NORMAL',
      petsAllowed: false,
      genderPolicy: 'FEMALE',
      distanceMeters: 200,
      dedicatedDepartment: null,
      svg: { x: 0, y: 0, w: 60, h: 40 },
      adjacencies: []
    };
    const baseReq: PendingRequest = {
      id: 'REQ-T1',
      applicantName: 'ทดสอบ',
      employeeId: 'SCG-TS-9999',
      gender: 'MALE',
      positionLevel: 'OPERATOR',
      originDepartment: 'PROD',
      currentDepartment: 'PROD',
      shift: 'DAY',
      householdSize: 1,
      hasYoungChildren: false,
      hasPets: false,
      requestedType: 'DORM',
      lifestyleClusterId: 'C3',
      preference: 'any',
      submittedAt: '2026-11-24',
      isRelocation: false,
      currentUnitId: null
    };
    const quota: DepartmentQuota = {
      code: 'PROD',
      name: 'ฝ่ายผลิต',
      houseQuota: 2,
      dormQuota: 4,
      headcountQuota: 10,
      note: ''
    };
    const usage = {
      code: 'PROD',
      name: 'ฝ่ายผลิต',
      usedHouses: 0,
      usedDormRooms: 0,
      usedPeople: 0,
      transferInCount: 0,
      transferOutCount: 0
    };

    expect(
      validateAllocationTransaction({
        unit: { ...baseUnit, occupancyStatus: 'RESERVED' },
        household: baseReq,
        usage,
        departmentQuota: quota
      })
    ).toMatchObject({ ok: false, ruleCode: 'OCCUPANCY' });

    expect(
      validateAllocationTransaction({
        unit: { ...baseUnit, genderPolicy: 'ALL' },
        household: { ...baseReq, householdSize: 3 },
        usage,
        departmentQuota: quota
      })
    ).toMatchObject({ ok: false, ruleCode: 'CAPACITY' });

    expect(
      validateAllocationTransaction({
        unit: { ...baseUnit, genderPolicy: 'ALL', petsAllowed: false },
        household: { ...baseReq, hasPets: true },
        usage,
        departmentQuota: quota
      })
    ).toMatchObject({ ok: false, ruleCode: 'PETS_POLICY' });

    expect(
      validateAllocationTransaction({
        unit: baseUnit,
        household: baseReq,
        usage,
        departmentQuota: quota
      })
    ).toMatchObject({ ok: false, ruleCode: 'GENDER_POLICY' });
  });
});
