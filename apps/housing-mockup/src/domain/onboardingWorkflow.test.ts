import { describe, expect, it } from 'vitest';
import {
  DEMO_JR_THRESHOLD_THB,
  appendStepTransition,
  buildCaseTimelineNodes,
  buildInitialOnboardingCases,
  canTransitionStage,
  computeCaseProgressPct,
  computeRoleInboxCounts,
  isCaseDelayed,
  requiresJrApproval,
  sumEstimateItems
} from './onboardingWorkflow';

describe('onboardingWorkflow state machine', () => {
  it('seeds active cases across all operational stages', () => {
    const cases = buildInitialOnboardingCases();
    const counts = computeRoleInboxCounts(cases);

    expect(counts.adminQuotaCheck).toBeGreaterThanOrEqual(1);
    expect(counts.hrSpecial).toBeGreaterThanOrEqual(1);
    expect(counts.hrRoom).toBeGreaterThanOrEqual(1);
    expect(counts.techAssess).toBeGreaterThanOrEqual(1);
    expect(counts.hrJr).toBeGreaterThanOrEqual(1);
    expect(counts.techRepair).toBeGreaterThanOrEqual(1);
    expect(counts.adminHandover).toBeGreaterThanOrEqual(1);
    expect(counts.hrTotal).toBe(counts.hrSpecial + counts.hrRoom + counts.hrJr);
    expect(counts.techTotal).toBe(counts.techAssess + counts.techRevision + counts.techRepair);
  });

  it('enforces JR threshold routing cleanly', () => {
    expect(requiresJrApproval(DEMO_JR_THRESHOLD_THB, false)).toBe(false);
    expect(requiresJrApproval(DEMO_JR_THRESHOLD_THB + 1, false)).toBe(true);
    expect(requiresJrApproval(1200, true)).toBe(true);
    expect(
      sumEstimateItems([
        { id: '1', description: 'a', material: 'm', costThb: 1500 },
        { id: '2', description: 'b', material: 'm', costThb: 2500 }
      ])
    ).toBe(4000);
  });

  it('enforces strict role-scoped stage transitions', () => {
    expect(canTransitionStage('ADMIN', 'STEP2_QUOTA_CHECK', 'STEP3_PENDING_SPECIAL_MODEL')).toBe(true);
    expect(canTransitionStage('ADMIN', 'STEP2_QUOTA_CHECK', 'STEP4_PENDING_ROOM_APPROVAL')).toBe(true);
    expect(canTransitionStage('ADMIN', 'STEP8_READY_HANDOVER', 'COMPLETED_OCCUPIED')).toBe(true);
    expect(canTransitionStage('ADMIN', 'STEP4_PENDING_ROOM_APPROVAL', 'STEP5_TECH_ASSESSING')).toBe(false);

    expect(canTransitionStage('HR_HEAD', 'STEP3_PENDING_SPECIAL_MODEL', 'STEP2_QUOTA_CHECK')).toBe(true);
    expect(canTransitionStage('HR_HEAD', 'STEP4_PENDING_ROOM_APPROVAL', 'STEP5_TECH_ASSESSING')).toBe(true);
    expect(canTransitionStage('HR_HEAD', 'STEP6_PENDING_JR_APPROVAL', 'STEP5_TECH_REVISION')).toBe(true);
    expect(canTransitionStage('HR_HEAD', 'STEP5_TECH_ASSESSING', 'STEP7_IN_REPAIR')).toBe(false);

    expect(canTransitionStage('TECH', 'STEP5_TECH_ASSESSING', 'STEP7_IN_REPAIR')).toBe(true);
    expect(canTransitionStage('TECH', 'STEP5_TECH_ASSESSING', 'STEP6_PENDING_JR_APPROVAL')).toBe(true);
    expect(canTransitionStage('TECH', 'STEP7_IN_REPAIR', 'STEP8_READY_HANDOVER')).toBe(true);
    expect(canTransitionStage('TECH', 'STEP6_PENDING_JR_APPROVAL', 'STEP7_IN_REPAIR')).toBe(false);

    expect(canTransitionStage('VIEWER', 'STEP4_PENDING_ROOM_APPROVAL', 'STEP5_TECH_ASSESSING')).toBe(false);
    expect(canTransitionStage('RESIDENT', 'STEP8_READY_HANDOVER', 'COMPLETED_OCCUPIED')).toBe(false);
  });

  it('flags delayed Step 7 repair cases against reference date', () => {
    const cases = buildInitialOnboardingCases();
    const repairCase = cases.find((c) => c.stage === 'STEP7_IN_REPAIR')!;
    expect(isCaseDelayed(repairCase, '2026-11-24')).toBe(true);
    expect(isCaseDelayed(repairCase, '2026-11-20')).toBe(false);
  });

  it('tracks straight chronological repeat sequences and keeps hybrid progress % monotonic', () => {
    const cases = buildInitialOnboardingCases();
    const repeatedCase = cases.find((c) => c.id === 'CASE-02')!;
    const execNodes = buildCaseTimelineNodes(repeatedCase, 'VIEWER');
    const historySteps = execNodes.filter((n) => n.status !== 'UPCOMING').map((n) => n.step);
    expect(historySteps).toEqual([1, 2, 3, 2, 3]);
    expect(execNodes.find((n) => n.status === 'RETURNED')?.step).toBe(3);

    // Hybrid Step 7 progress interpolation (68% repair -> 75 + round(68*0.16) = 86%)
    const repairCase = cases.find((c) => c.id === 'CASE-07')!;
    expect(computeCaseProgressPct(repairCase)).toBe(86);

    // Monotonic high-water mark when Step 6 returns to Step 5
    const jrCase = cases.find((c) => c.id === 'CASE-06')!;
    expect(computeCaseProgressPct(jrCase)).toBe(72);
    const returnedHistory = appendStepTransition(
      jrCase.stepHistory,
      'RETURNED',
      5,
      'ACTIVE',
      '2026-11-24',
      'คุณสมศรี วัฒนกุล',
      'ปรับงบ'
    );
    expect(
      computeCaseProgressPct({
        ...jrCase,
        stage: 'STEP5_TECH_REVISION',
        stepHistory: returnedHistory
      })
    ).toBe(72);
    expect(returnedHistory.map((e) => e.step)).toEqual([1, 2, 3, 4, 5, 6, 5]);
  });

  it('scopes visible timeline nodes cleanly per role', () => {
    const cases = buildInitialOnboardingCases();
    const repairCase = cases.find((c) => c.id === 'CASE-07')!;

    const techNodes = buildCaseTimelineNodes(repairCase, 'TECH');
    expect(techNodes.every((n) => Number(n.step) >= 4)).toBe(true);

    const residentNodes = buildCaseTimelineNodes(repairCase, 'RESIDENT');
    expect(residentNodes).toHaveLength(4);
    expect(residentNodes.map((n) => n.label)).toEqual([
      'จัดสรรห้อง',
      'เตรียมห้อง',
      'กำลังซ่อม',
      'พร้อมเข้าอยู่'
    ]);
    expect(residentNodes[2].subValue).toBe('68%');
  });
});
