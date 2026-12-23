import type {
  CaseAuditEntry,
  HousingDataset,
  OnboardingCase,
  OnboardingCaseStage,
  OnboardingStepEvent,
  RepairEstimateItem,
  Role,
  StepEventStatus
} from './types';

export type StepNum = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export const STEP_SHORT_LABELS: Record<StepNum, string> = {
  1: 'มติรับสิทธิ์',
  2: 'ตรวจโควตา',
  3: 'โมเดลพิเศษ',
  4: 'อนุมัติห้อง',
  5: 'ช่างประเมิน',
  6: 'ใบ JR',
  7: 'กำลังซ่อม',
  8: 'ส่งมอบ'
};

const STEP_BASE_PCT: Record<StepNum, number> = {
  1: 12,
  2: 25,
  3: 37,
  4: 50,
  5: 62,
  6: 72,
  7: 75,
  8: 93
};

export interface TimelineNode {
  key: string;
  step: StepNum | string;
  label: string;
  status: StepEventStatus | 'UPCOMING';
  at?: string;
  by?: string;
  note?: string;
  subValue?: string;
}

export function stepEvent(
  step: StepNum,
  status: StepEventStatus,
  at: string,
  by: string,
  note?: string
): OnboardingStepEvent {
  return { step, status, at, by, ...(note ? { note } : {}) };
}

export function appendStepTransition(
  currentHistory: OnboardingStepEvent[] | undefined,
  prevOutcome: 'DONE' | 'RETURNED',
  nextStep: StepNum,
  nextStatus: StepEventStatus,
  at: string,
  by: string,
  note?: string
): OnboardingStepEvent[] {
  const base = Array.isArray(currentHistory) ? currentHistory.map((e) => ({ ...e })) : [];
  if (base.length > 0 && base[base.length - 1].status === 'ACTIVE') {
    base[base.length - 1] = {
      ...base[base.length - 1],
      status: prevOutcome,
      ...(prevOutcome === 'RETURNED' && note ? { note } : {})
    };
  }
  base.push(stepEvent(nextStep, nextStatus, at, by, note));
  return base;
}

export function computeCaseProgressPct(item: OnboardingCase): number {
  if (item.stage === 'COMPLETED_OCCUPIED') return 100;
  let high = STEP_BASE_PCT[1];
  for (const ev of item.stepHistory ?? []) {
    high = Math.max(high, STEP_BASE_PCT[ev.step]);
  }
  const currentStep = getCaseStageMeta(item.stage).stepNumber as StepNum;
  high = Math.max(high, STEP_BASE_PCT[currentStep]);
  if (item.stage === 'STEP7_IN_REPAIR') {
    const repairPct = Math.max(0, Math.min(100, item.repair?.progressPct ?? 0));
    high = Math.max(high, Math.min(91, Math.round(75 + repairPct * 0.16)));
  }
  if (item.stage === 'STEP8_READY_HANDOVER') {
    high = Math.max(high, 93);
  }
  return Math.min(100, high);
}

export function inferStepHistory(item: OnboardingCase): OnboardingStepEvent[] {
  if (Array.isArray(item.stepHistory) && item.stepHistory.length > 0) return item.stepHistory;
  const at = item.updatedAt;
  const seq: OnboardingStepEvent[] = [stepEvent(1, 'DONE', item.offlineApprovedDate || at, 'ที่ประชุม')];
  if (item.stage === 'STEP2_QUOTA_CHECK') {
    seq.push(stepEvent(2, 'ACTIVE', at, 'แอดมิน HR'));
    return seq;
  }
  seq.push(stepEvent(2, 'DONE', at, 'แอดมิน HR'));
  if (item.stage === 'STEP3_PENDING_SPECIAL_MODEL') {
    seq.push(stepEvent(3, 'ACTIVE', at, 'หัวหน้า HR'));
    return seq;
  }
  if (item.specialModel) {
    seq.push(stepEvent(3, 'DONE', item.specialModel.decisionAt || at, item.specialModel.decisionBy || 'หัวหน้า HR'));
  }
  if (item.stage === 'STEP4_PENDING_ROOM_APPROVAL') {
    seq.push(stepEvent(4, 'ACTIVE', at, 'หัวหน้า HR'));
    return seq;
  }
  seq.push(stepEvent(4, 'DONE', item.roomApproval?.decisionAt || at, item.roomApproval?.decisionBy || 'หัวหน้า HR'));
  if (item.stage === 'STEP5_TECH_ASSESSING' || item.stage === 'STEP5_TECH_REVISION') {
    seq.push(stepEvent(5, 'ACTIVE', at, 'ทีมช่าง'));
    return seq;
  }
  seq.push(stepEvent(5, 'DONE', item.assessment?.assessedAt || at, item.assessment?.assessedBy || 'ทีมช่าง'));
  if (item.stage === 'STEP6_PENDING_JR_APPROVAL') {
    seq.push(stepEvent(6, 'ACTIVE', at, 'หัวหน้า HR'));
    return seq;
  }
  if (item.assessment?.jrRequested) {
    seq.push(stepEvent(6, 'DONE', item.jrApproval?.decisionAt || at, item.jrApproval?.decisionBy || 'หัวหน้า HR'));
  }
  if (item.stage === 'STEP7_IN_REPAIR') {
    seq.push(stepEvent(7, 'ACTIVE', at, 'ทีมช่าง'));
    return seq;
  }
  seq.push(stepEvent(7, 'DONE', item.repair?.completedAt || at, 'ทีมช่าง'));
  seq.push(
    stepEvent(8, item.stage === 'COMPLETED_OCCUPIED' ? 'DONE' : 'ACTIVE', item.handover?.moveInDate || at, 'แอดมิน HR')
  );
  return seq;
}

export function buildCaseTimelineNodes(item: OnboardingCase, role: Role): TimelineNode[] {
  if (role === 'RESIDENT') {
    const pct = Math.max(0, Math.min(100, item.repair?.progressPct ?? 0));
    const st = item.stage;
    const isCompleted = st === 'COMPLETED_OCCUPIED';
    const isHandover = st === 'STEP8_READY_HANDOVER';
    const isRepair = st === 'STEP7_IN_REPAIR';
    const isPrep = st === 'STEP5_TECH_ASSESSING' || st === 'STEP5_TECH_REVISION' || st === 'STEP6_PENDING_JR_APPROVAL';
    return [
      {
        key: 'res-1',
        step: 1,
        label: 'จัดสรรห้อง',
        status: isPrep || isRepair || isHandover || isCompleted ? 'DONE' : 'ACTIVE'
      },
      {
        key: 'res-2',
        step: 2,
        label: 'เตรียมห้อง',
        status: isRepair || isHandover || isCompleted ? 'DONE' : isPrep ? 'ACTIVE' : 'UPCOMING'
      },
      {
        key: 'res-3',
        step: 3,
        label: 'กำลังซ่อม',
        status: isHandover || isCompleted ? 'DONE' : isRepair ? 'ACTIVE' : 'UPCOMING',
        subValue: isRepair ? `${pct}%` : isHandover || isCompleted ? '100%' : undefined
      },
      {
        key: 'res-4',
        step: 4,
        label: 'พร้อมเข้าอยู่',
        status: isCompleted ? 'DONE' : isHandover ? 'ACTIVE' : 'UPCOMING'
      }
    ];
  }

  const rawHistory = inferStepHistory(item);
  const filteredHistory = role === 'TECH' ? rawHistory.filter((e) => e.step >= 4) : rawHistory;
  const nodes: TimelineNode[] = filteredHistory.map((ev, idx) => ({
    key: `ev-${idx}-${ev.step}-${ev.status}`,
    step: ev.step,
    label: STEP_SHORT_LABELS[ev.step],
    status: ev.status,
    at: ev.at,
    by: ev.by,
    note: ev.note,
    subValue:
      ev.step === 7 && ev.status === 'ACTIVE' && item.repair
        ? `${item.repair.progressPct}%`
        : undefined
  }));

  const currentStep = getCaseStageMeta(item.stage).stepNumber as StepNum;
  if (item.stage !== 'COMPLETED_OCCUPIED') {
    const startUpcoming = (currentStep === 5 || currentStep === 6 ? 7 : Math.max(currentStep + 1, 4)) as number;
    const minVisibleStep = role === 'TECH' ? 4 : 1;
    const upcomingSteps: StepNum[] = [4, 5, 7, 8].filter(
      (s): s is StepNum => s >= startUpcoming && s >= minVisibleStep
    );
    for (const s of upcomingSteps) {
      nodes.push({
        key: `up-${s}`,
        step: s,
        label: STEP_SHORT_LABELS[s],
        status: 'UPCOMING'
      });
    }
  }

  return nodes;
}

/** Placeholder threshold awaiting SCG policy confirmation. */
export const DEMO_JR_THRESHOLD_THB = 5000;

export interface StageMeta {
  stage: OnboardingCaseStage;
  stepNumber: number;
  label: string;
  shortLabel: string;
  nextActorLabel: string;
  badgeClass: string;
  tone: 'slate' | 'amber' | 'sky' | 'orange' | 'emerald';
}

export const STAGE_META_MAP: Record<OnboardingCaseStage, StageMeta> = {
  STEP2_QUOTA_CHECK: {
    stage: 'STEP2_QUOTA_CHECK',
    stepNumber: 2,
    label: 'ตรวจโควตา / เลือกห้อง',
    shortLabel: 'ขั้น 2 ตรวจโควตา',
    nextActorLabel: 'แอดมิน HR',
    badgeClass: 'bg-slate-100 text-slate-900 border-slate-300',
    tone: 'slate'
  },
  STEP3_PENDING_SPECIAL_MODEL: {
    stage: 'STEP3_PENDING_SPECIAL_MODEL',
    stepNumber: 3,
    label: 'รออนุมัติโมเดลพิเศษ',
    shortLabel: 'ขั้น 3 โมเดลพิเศษ',
    nextActorLabel: 'หัวหน้า HR',
    badgeClass: 'bg-amber-100 text-amber-950 border-amber-300',
    tone: 'amber'
  },
  STEP4_PENDING_ROOM_APPROVAL: {
    stage: 'STEP4_PENDING_ROOM_APPROVAL',
    stepNumber: 4,
    label: 'รออนุมัติห้องพัก',
    shortLabel: 'ขั้น 4 อนุมัติห้อง',
    nextActorLabel: 'หัวหน้า HR',
    badgeClass: 'bg-amber-100 text-amber-950 border-amber-300',
    tone: 'amber'
  },
  STEP5_TECH_ASSESSING: {
    stage: 'STEP5_TECH_ASSESSING',
    stepNumber: 5,
    label: 'รอช่างประเมินซ่อม',
    shortLabel: 'ขั้น 5 รอประเมิน',
    nextActorLabel: 'ทีมช่าง',
    badgeClass: 'bg-sky-100 text-sky-950 border-sky-300',
    tone: 'sky'
  },
  STEP5_TECH_REVISION: {
    stage: 'STEP5_TECH_REVISION',
    stepNumber: 5,
    label: 'ส่งกลับทบทวนใบ JR',
    shortLabel: 'ทบทวน JR',
    nextActorLabel: 'ทีมช่าง',
    badgeClass: 'bg-orange-100 text-orange-950 border-orange-300',
    tone: 'orange'
  },
  STEP6_PENDING_JR_APPROVAL: {
    stage: 'STEP6_PENDING_JR_APPROVAL',
    stepNumber: 6,
    label: 'รออนุมัติใบ JR',
    shortLabel: 'ขั้น 6 ใบ JR',
    nextActorLabel: 'หัวหน้า HR',
    badgeClass: 'bg-amber-100 text-amber-950 border-amber-300',
    tone: 'amber'
  },
  STEP7_IN_REPAIR: {
    stage: 'STEP7_IN_REPAIR',
    stepNumber: 7,
    label: 'กำลังซ่อมเตรียมส่งมอบ',
    shortLabel: 'ขั้น 7 กำลังซ่อม',
    nextActorLabel: 'ทีมช่าง',
    badgeClass: 'bg-sky-100 text-sky-950 border-sky-300',
    tone: 'sky'
  },
  STEP8_READY_HANDOVER: {
    stage: 'STEP8_READY_HANDOVER',
    stepNumber: 8,
    label: 'รอตรวจรับและส่งมอบ',
    shortLabel: 'ขั้น 8 รอส่งมอบ',
    nextActorLabel: 'แอดมิน HR',
    badgeClass: 'bg-emerald-100 text-emerald-950 border-emerald-300',
    tone: 'emerald'
  },
  COMPLETED_OCCUPIED: {
    stage: 'COMPLETED_OCCUPIED',
    stepNumber: 8,
    label: 'เข้าอยู่แล้ว',
    shortLabel: 'เข้าอยู่แล้ว',
    nextActorLabel: '—',
    badgeClass: 'bg-emerald-700 text-white border-emerald-800',
    tone: 'emerald'
  }
};

export function getCaseStageMeta(stage: OnboardingCaseStage): StageMeta {
  return STAGE_META_MAP[stage];
}

export function requiresJrApproval(totalCostThb: number, forceJr: boolean): boolean {
  return forceJr || totalCostThb > DEMO_JR_THRESHOLD_THB;
}

export function canTransitionStage(
  role: Role,
  current: OnboardingCaseStage,
  next: OnboardingCaseStage
): boolean {
  if (role === 'ADMIN') {
    if (current === 'STEP2_QUOTA_CHECK') {
      return next === 'STEP3_PENDING_SPECIAL_MODEL' || next === 'STEP4_PENDING_ROOM_APPROVAL';
    }
    if (current === 'STEP8_READY_HANDOVER') {
      return next === 'COMPLETED_OCCUPIED';
    }
    return false;
  }
  if (role === 'HR_HEAD') {
    if (current === 'STEP3_PENDING_SPECIAL_MODEL') {
      return next === 'STEP4_PENDING_ROOM_APPROVAL' || next === 'STEP2_QUOTA_CHECK';
    }
    if (current === 'STEP4_PENDING_ROOM_APPROVAL') {
      return next === 'STEP5_TECH_ASSESSING' || next === 'STEP2_QUOTA_CHECK';
    }
    if (current === 'STEP6_PENDING_JR_APPROVAL') {
      return next === 'STEP7_IN_REPAIR' || next === 'STEP5_TECH_REVISION';
    }
    return false;
  }
  if (role === 'TECH') {
    if (current === 'STEP5_TECH_ASSESSING' || current === 'STEP5_TECH_REVISION') {
      return next === 'STEP6_PENDING_JR_APPROVAL' || next === 'STEP7_IN_REPAIR';
    }
    if (current === 'STEP7_IN_REPAIR') {
      return next === 'STEP8_READY_HANDOVER';
    }
    return false;
  }
  return false;
}

export function sumEstimateItems(items: RepairEstimateItem[]): number {
  return items.reduce((sum, item) => sum + Math.max(0, Number(item.costThb) || 0), 0);
}

export function isCaseDelayed(item: OnboardingCase, referenceDate: string): boolean {
  if (item.stage !== 'STEP7_IN_REPAIR') return false;
  const target = item.repair?.originalTargetDate || item.repair?.expectedHandoverDate;
  if (!target) return false;
  return target < referenceDate;
}

export function buildAuditEntry(
  at: string,
  by: string,
  role: Role | 'OFFLINE',
  action: string,
  note?: string
): CaseAuditEntry {
  return { at, by, role, action, ...(note ? { note } : {}) };
}

export function computeRoleInboxCounts(cases: OnboardingCase[]) {
  const adminQuotaCheck = cases.filter((c) => c.stage === 'STEP2_QUOTA_CHECK').length;
  const adminHandover = cases.filter((c) => c.stage === 'STEP8_READY_HANDOVER').length;

  const hrSpecial = cases.filter((c) => c.stage === 'STEP3_PENDING_SPECIAL_MODEL').length;
  const hrRoom = cases.filter((c) => c.stage === 'STEP4_PENDING_ROOM_APPROVAL').length;
  const hrJr = cases.filter((c) => c.stage === 'STEP6_PENDING_JR_APPROVAL').length;

  const techAssess = cases.filter((c) => c.stage === 'STEP5_TECH_ASSESSING').length;
  const techRevision = cases.filter((c) => c.stage === 'STEP5_TECH_REVISION').length;
  const techRepair = cases.filter((c) => c.stage === 'STEP7_IN_REPAIR').length;

  return {
    adminQuotaCheck,
    adminHandover,
    adminTotal: adminQuotaCheck + adminHandover,
    hrSpecial,
    hrRoom,
    hrJr,
    hrTotal: hrSpecial + hrRoom + hrJr,
    techAssess,
    techRevision,
    techRepair,
    techTotal: techAssess + techRevision + techRepair,
    completed: cases.filter((c) => c.stage === 'COMPLETED_OCCUPIED').length
  };
}

export function deriveSpecialModelsForAnalytics(cases: OnboardingCase[]) {
  return cases
    .filter((c) => Boolean(c.specialModel))
    .map((c) => ({
      id: c.id,
      departmentCode: c.departmentCode,
      departmentName: c.departmentName,
      housingModelLabel: c.specialModel!.housingModelLabel,
      unitId: c.proposedUnitId || '-',
      extraSlots: c.specialModel!.extraSlots,
      reason: c.specialModel!.reason,
      effectivePeriod: c.specialModel!.effectivePeriod,
      status: c.specialModel!.decisionStatus
    }));
}

export function buildInitialOnboardingCases(): OnboardingCase[] {
  return [
    {
      id: 'CASE-01',
      pendingRequestId: 'REQ-04',
      applicantName: 'นายเอกชัย มีทรัพย์',
      employeeId: 'SCG-TS-1615',
      gender: 'MALE',
      positionLevel: 'SUPERVISOR',
      departmentCode: 'PROD',
      departmentName: 'ฝ่ายผลิต',
      shift: 'DAY',
      householdSize: 2,
      hasYoungChildren: false,
      hasPets: true,
      requestedType: 'HOUSE',
      stage: 'STEP2_QUOTA_CHECK',
      offlineApprovalRef: 'MTG-2569-11-04',
      offlineApprovedDate: '2026-11-22',
      updatedAt: '2026-11-24',
      stepHistory: [
        stepEvent(1, 'DONE', '2026-11-22', 'ที่ประชุมบ้านพัก', 'MTG-2569-11-04'),
        stepEvent(2, 'ACTIVE', '2026-11-24', 'แอดมิน HR')
      ],
      auditLog: [
        buildAuditEntry(
          '2026-11-22',
          'หัวหน้างาน / ที่ประชุมบ้านพัก',
          'OFFLINE',
          'อนุมัติสิทธิ์เข้าพัก (นอกระบบ)',
          'อ้างอิงมติ MTG-2569-11-04'
        )
      ]
    },
    {
      id: 'CASE-02',
      pendingRequestId: 'REQ-03',
      applicantName: 'นายประเสริฐ ทองคำ',
      employeeId: 'SCG-TS-1589',
      gender: 'MALE',
      positionLevel: 'SUPERVISOR',
      departmentCode: 'MAINT',
      departmentName: 'ฝ่ายซ่อมบำรุง',
      shift: 'ROTATING',
      householdSize: 3,
      hasYoungChildren: true,
      hasPets: false,
      requestedType: 'HOUSE',
      stage: 'STEP3_PENDING_SPECIAL_MODEL',
      offlineApprovalRef: 'MTG-2569-11-03',
      offlineApprovedDate: '2026-11-21',
      proposedUnitId: 'A-105',
      specialModel: {
        housingModelLabel: 'บ้านพักครอบครัว (โควตาเสริมเฉพาะกิจ)',
        extraSlots: 1,
        reason: 'โควตาบ้านเดี่ยวเต็ม แต่หัวหน้ากะจำเป็นต้องเข้าพักพร้อมครอบครัว',
        effectivePeriod: 'ม.ค. 2570 – ธ.ค. 2570',
        proposedBy: 'คุณสุภาพร นาคพันธ์',
        proposedAt: '2026-11-23',
        decisionStatus: 'PENDING_HR_APPROVAL'
      },
      updatedAt: '2026-11-23',
      stepHistory: [
        stepEvent(1, 'DONE', '2026-11-21', 'ที่ประชุมบ้านพัก', 'MTG-2569-11-03'),
        stepEvent(2, 'DONE', '2026-11-21', 'แอดมิน HR', 'โควตาบ้านเดี่ยวเต็ม'),
        stepEvent(3, 'RETURNED', '2026-11-22', 'หัวหน้า HR', 'ขอแนบระยะเวลาใช้งาน'),
        stepEvent(2, 'DONE', '2026-11-23', 'แอดมิน HR', 'ปรับเหตุผลและระยะเวลาแล้ว'),
        stepEvent(3, 'ACTIVE', '2026-11-23', 'หัวหน้า HR', 'A-105 (+1 สิทธิ์)')
      ],
      auditLog: [
        buildAuditEntry('2026-11-21', 'หัวหน้างาน / ที่ประชุมบ้านพัก', 'OFFLINE', 'อนุมัติสิทธิ์เข้าพัก (นอกระบบ)', 'มติ MTG-2569-11-03'),
        buildAuditEntry('2026-11-22', 'คุณสมศรี วัฒนกุล', 'HR_HEAD', 'ส่งกลับทบทวนโมเดลพิเศษ', 'ขอแนบระยะเวลาใช้งาน'),
        buildAuditEntry('2026-11-23', 'คุณสุภาพร นาคพันธ์', 'ADMIN', 'เสนอโมเดลพิเศษ (รอบ 2)', 'A-105 (+1 สิทธิ์)')
      ]
    },
    {
      id: 'CASE-03',
      pendingRequestId: 'REQ-01',
      applicantName: 'นายธนพล ศรีสุข',
      employeeId: 'SCG-TS-1601',
      gender: 'MALE',
      positionLevel: 'OPERATOR',
      departmentCode: 'PROD',
      departmentName: 'ฝ่ายผลิต',
      shift: 'NIGHT',
      householdSize: 1,
      hasYoungChildren: false,
      hasPets: false,
      requestedType: 'DORM',
      stage: 'STEP4_PENDING_ROOM_APPROVAL',
      offlineApprovalRef: 'MTG-2569-11-01',
      offlineApprovedDate: '2026-11-20',
      proposedUnitId: 'D1-202',
      aiScorePct: 93,
      aiReason: 'หอพักชายชั้น 2 โซนกะดึก ใกล้โรงงาน 265 ม.',
      roomApproval: {
        decisionStatus: 'PENDING_HR_APPROVAL'
      },
      updatedAt: '2026-11-23',
      stepHistory: [
        stepEvent(1, 'DONE', '2026-11-20', 'ที่ประชุมบ้านพัก', 'MTG-2569-11-01'),
        stepEvent(2, 'DONE', '2026-11-22', 'แอดมิน HR'),
        stepEvent(4, 'ACTIVE', '2026-11-23', 'หัวหน้า HR', 'D1-202 (AI 93%)')
      ],
      auditLog: [
        buildAuditEntry('2026-11-20', 'หัวหน้างาน / ที่ประชุมบ้านพัก', 'OFFLINE', 'อนุมัติสิทธิ์เข้าพัก (นอกระบบ)', 'มติ MTG-2569-11-01'),
        buildAuditEntry('2026-11-23', 'คุณสุภาพร นาคพันธ์', 'ADMIN', 'ส่งห้องให้หัวหน้า HR อนุมัติ', 'D1-202 (AI 93%)')
      ]
    },
    {
      id: 'CASE-04',
      pendingRequestId: 'REQ-02',
      applicantName: 'นางสาวกานดา สุขเกษม',
      employeeId: 'SCG-TS-1608',
      gender: 'FEMALE',
      positionLevel: 'OPERATOR',
      departmentCode: 'QC',
      departmentName: 'ฝ่ายควบคุมคุณภาพ',
      shift: 'DAY',
      householdSize: 1,
      hasYoungChildren: false,
      hasPets: false,
      requestedType: 'DORM',
      stage: 'STEP4_PENDING_ROOM_APPROVAL',
      offlineApprovalRef: 'MTG-2569-11-02',
      offlineApprovedDate: '2026-11-21',
      proposedUnitId: 'D2-202',
      aiScorePct: 90,
      aiReason: 'หอพักหญิงชั้น 2 กลุ่มกะเช้า ใกล้โรงงาน 295 ม.',
      roomApproval: {
        decisionStatus: 'PENDING_HR_APPROVAL'
      },
      updatedAt: '2026-11-24',
      stepHistory: [
        stepEvent(1, 'DONE', '2026-11-21', 'ที่ประชุมบ้านพัก', 'MTG-2569-11-02'),
        stepEvent(2, 'DONE', '2026-11-23', 'แอดมิน HR'),
        stepEvent(4, 'ACTIVE', '2026-11-24', 'หัวหน้า HR', 'D2-202 (AI 90%)')
      ],
      auditLog: [
        buildAuditEntry('2026-11-21', 'หัวหน้างาน / ที่ประชุมบ้านพัก', 'OFFLINE', 'อนุมัติสิทธิ์เข้าพัก (นอกระบบ)', 'มติ MTG-2569-11-02'),
        buildAuditEntry('2026-11-24', 'คุณสุภาพร นาคพันธ์', 'ADMIN', 'ส่งห้องให้หัวหน้า HR อนุมัติ', 'D2-202 (AI 90%)')
      ]
    },
    {
      id: 'CASE-05',
      applicantName: 'นายภาณุวัฒน์ สิทธิโชค',
      employeeId: 'SCG-TS-1622',
      gender: 'MALE',
      positionLevel: 'SUPERVISOR',
      departmentCode: 'MAINT',
      departmentName: 'ฝ่ายซ่อมบำรุง',
      shift: 'DAY',
      householdSize: 2,
      hasYoungChildren: false,
      hasPets: false,
      requestedType: 'HOUSE',
      stage: 'STEP5_TECH_ASSESSING',
      offlineApprovalRef: 'MTG-2569-10-19',
      offlineApprovedDate: '2026-11-15',
      proposedUnitId: 'B-104',
      aiScorePct: 88,
      aiReason: 'บ้านเดี่ยวซอย B ใกล้โรงงาน 370 ม.',
      roomApproval: {
        decisionStatus: 'APPROVED',
        decisionBy: 'คุณสมศรี วัฒนกุล',
        decisionAt: '2026-11-22',
        decisionNote: 'อนุมัติห้อง B-104'
      },
      updatedAt: '2026-11-22',
      stepHistory: [
        stepEvent(1, 'DONE', '2026-11-15', 'ที่ประชุมบ้านพัก'),
        stepEvent(2, 'DONE', '2026-11-18', 'แอดมิน HR'),
        stepEvent(4, 'DONE', '2026-11-22', 'คุณสมศรี วัฒนกุล', 'อนุมัติ B-104'),
        stepEvent(5, 'ACTIVE', '2026-11-22', 'ทีมช่าง')
      ],
      auditLog: [
        buildAuditEntry('2026-11-15', 'หัวหน้างาน / ที่ประชุมบ้านพัก', 'OFFLINE', 'อนุมัติสิทธิ์เข้าพัก (นอกระบบ)'),
        buildAuditEntry('2026-11-22', 'คุณสมศรี วัฒนกุล', 'HR_HEAD', 'อนุมัติห้องพัก', 'B-104 → ส่งให้ทีมช่างตรวจสภาพ')
      ]
    },
    {
      id: 'CASE-06',
      applicantName: 'นายณรงค์ชัย พูลเพิ่ม',
      employeeId: 'SCG-TS-1630',
      gender: 'MALE',
      positionLevel: 'ENGINEER',
      departmentCode: 'MAINT',
      departmentName: 'ฝ่ายซ่อมบำรุง',
      shift: 'ROTATING',
      householdSize: 3,
      hasYoungChildren: false,
      hasPets: false,
      requestedType: 'HOUSE',
      stage: 'STEP6_PENDING_JR_APPROVAL',
      offlineApprovalRef: 'MTG-2569-10-14',
      offlineApprovedDate: '2026-11-14',
      proposedUnitId: 'B-103',
      aiScorePct: 91,
      specialModel: {
        housingModelLabel: 'บ้านพักเดี่ยว (ประเภท E — โมเดลพิเศษ)',
        extraSlots: 1,
        reason: 'วิศวกรซ่อมเตาเผาหลักสแตนด์บายฉุกเฉิน',
        effectivePeriod: 'ธ.ค. 2569 – พ.ย. 2570',
        proposedBy: 'คุณสุภาพร นาคพันธ์',
        proposedAt: '2026-11-18',
        decisionStatus: 'APPROVED',
        decisionBy: 'คุณสมศรี วัฒนกุล',
        decisionAt: '2026-11-19'
      },
      roomApproval: {
        decisionStatus: 'APPROVED',
        decisionBy: 'คุณสมศรี วัฒนกุล',
        decisionAt: '2026-11-19'
      },
      assessment: {
        items: [
          { id: 'IT-1', description: 'เปลี่ยนเบรกเกอร์และเมนสายไฟ', material: 'ชุดตู้ไฟ Schneider + สาย THW', costThb: 11400 },
          { id: 'IT-2', description: 'ทาสีผนังภายในและซ่อมบานประตู', material: 'สีภายใน 2 ถัง + วงกบไม้', costThb: 7800 }
        ],
        totalCostThb: 19200,
        durationDays: 10,
        expectedHandoverDate: '2026-12-06',
        jrRequested: true,
        jrCode: 'JR-2026-103',
        assessedBy: 'นายวิศิษฏ์ ช่างทอง',
        assessedAt: '2026-11-23'
      },
      jrApproval: {
        decisionStatus: 'PENDING_HR_APPROVAL'
      },
      updatedAt: '2026-11-23',
      stepHistory: [
        stepEvent(1, 'DONE', '2026-11-14', 'ที่ประชุมบ้านพัก'),
        stepEvent(2, 'DONE', '2026-11-18', 'แอดมิน HR'),
        stepEvent(3, 'DONE', '2026-11-19', 'คุณสมศรี วัฒนกุล', 'โมเดลพิเศษ'),
        stepEvent(4, 'DONE', '2026-11-19', 'คุณสมศรี วัฒนกุล', 'อนุมัติ B-103'),
        stepEvent(5, 'DONE', '2026-11-23', 'นายวิศิษฏ์ ช่างทอง', '19,200 ฿'),
        stepEvent(6, 'ACTIVE', '2026-11-23', 'หัวหน้า HR', 'JR-2026-103')
      ],
      auditLog: [
        buildAuditEntry('2026-11-19', 'คุณสมศรี วัฒนกุล', 'HR_HEAD', 'อนุมัติโมเดลพิเศษและห้อง B-103'),
        buildAuditEntry('2026-11-23', 'นายวิศิษฏ์ ช่างทอง', 'TECH', 'ยื่นใบ JR-2026-103', 'งบประเมิน 19,200 ฿')
      ]
    },
    {
      id: 'CASE-07',
      applicantName: 'นายสมชาย ใจดี',
      employeeId: 'SCG-TS-1255',
      gender: 'MALE',
      positionLevel: 'OPERATOR',
      departmentCode: 'PROD',
      departmentName: 'ฝ่ายผลิต',
      shift: 'NIGHT',
      householdSize: 1,
      hasYoungChildren: false,
      hasPets: false,
      requestedType: 'HOUSE',
      stage: 'STEP7_IN_REPAIR',
      offlineApprovalRef: 'MTG-2569-10-08',
      offlineApprovedDate: '2026-11-08',
      proposedUnitId: 'B-102',
      aiScorePct: 86,
      roomApproval: {
        decisionStatus: 'APPROVED',
        decisionBy: 'คุณสมศรี วัฒนกุล',
        decisionAt: '2026-11-10'
      },
      assessment: {
        items: [
          { id: 'IT-3', description: 'ซ่อมโครงหลังคาและเปลี่ยนแผ่นกระเบื้อง', material: 'โครงเหล็ก + กระเบื้องลอนคู่', costThb: 31500 },
          { id: 'IT-4', description: 'เปลี่ยนท่อเมนประปาเข้าบ้าน', material: 'ท่อ PVC ชั้น 13.5 + วาล์ว', costThb: 17000 }
        ],
        totalCostThb: 48500,
        durationDays: 14,
        expectedHandoverDate: '2026-11-28',
        jrRequested: true,
        jrCode: 'JR-2026-102',
        assessedBy: 'นายวิศิษฏ์ ช่างทอง',
        assessedAt: '2026-11-10'
      },
      jrApproval: {
        decisionStatus: 'APPROVED',
        decisionBy: 'คุณสมศรี วัฒนกุล',
        decisionAt: '2026-11-11',
        decisionNote: 'อนุมัติงบซ่อม'
      },
      repair: {
        progressPct: 68,
        startedAt: '2026-11-12',
        originalTargetDate: '2026-11-23',
        expectedHandoverDate: '2026-11-28',
        actualCostThb: 34200,
        latestNote: 'เปลี่ยนโครงหลังคาเสร็จแล้ว เหลือเชื่อมท่อเมนประปา'
      },
      updatedAt: '2026-11-24',
      stepHistory: [
        stepEvent(1, 'DONE', '2026-11-08', 'ที่ประชุมบ้านพัก'),
        stepEvent(2, 'DONE', '2026-11-09', 'แอดมิน HR'),
        stepEvent(4, 'DONE', '2026-11-10', 'คุณสมศรี วัฒนกุล', 'B-102'),
        stepEvent(5, 'DONE', '2026-11-10', 'นายวิศิษฏ์ ช่างทอง', '48,500 ฿'),
        stepEvent(6, 'DONE', '2026-11-11', 'คุณสมศรี วัฒนกุล', 'JR-2026-102'),
        stepEvent(7, 'ACTIVE', '2026-11-24', 'นายวิศิษฏ์ ช่างทอง', '68% • คาดเสร็จ 28 พ.ย. 2569')
      ],
      auditLog: [
        buildAuditEntry('2026-11-11', 'คุณสมศรี วัฒนกุล', 'HR_HEAD', 'อนุมัติใบ JR-2026-102', '48,500 ฿'),
        buildAuditEntry('2026-11-24', 'นายวิศิษฏ์ ช่างทอง', 'TECH', 'อัปเดตความคืบหน้า 68%', 'คาดเสร็จ 28 พ.ย. 2569')
      ]
    },
    {
      id: 'CASE-08',
      applicantName: 'นายวีรพล สุวรรณ',
      employeeId: 'SCG-TS-1635',
      gender: 'MALE',
      positionLevel: 'OPERATOR',
      departmentCode: 'LOG',
      departmentName: 'ฝ่ายจัดส่งและคลังสินค้า',
      shift: 'DAY',
      householdSize: 1,
      hasYoungChildren: false,
      hasPets: false,
      requestedType: 'DORM',
      stage: 'STEP8_READY_HANDOVER',
      offlineApprovalRef: 'MTG-2569-10-05',
      offlineApprovedDate: '2026-11-12',
      proposedUnitId: 'D1-104',
      aiScorePct: 92,
      roomApproval: {
        decisionStatus: 'APPROVED',
        decisionBy: 'คุณสมศรี วัฒนกุล',
        decisionAt: '2026-11-16'
      },
      assessment: {
        items: [
          { id: 'IT-5', description: 'ล้างแอร์ เปลี่ยนหลอดไฟ LED และซีลซิงค์', material: 'หลอด LED + ซิลิโคน', costThb: 3800 }
        ],
        totalCostThb: 3800,
        durationDays: 3,
        expectedHandoverDate: '2026-11-22',
        jrRequested: false,
        assessedBy: 'นายวิศิษฏ์ ช่างทอง',
        assessedAt: '2026-11-18'
      },
      repair: {
        progressPct: 100,
        startedAt: '2026-11-19',
        originalTargetDate: '2026-11-22',
        expectedHandoverDate: '2026-11-22',
        actualCostThb: 3650,
        latestNote: 'ซ่อมและทำความสะอาดเสร็จพร้อมตรวจรับ',
        completedAt: '2026-11-22'
      },
      updatedAt: '2026-11-22',
      stepHistory: [
        stepEvent(1, 'DONE', '2026-11-12', 'ที่ประชุมบ้านพัก'),
        stepEvent(2, 'DONE', '2026-11-14', 'แอดมิน HR'),
        stepEvent(4, 'DONE', '2026-11-16', 'คุณสมศรี วัฒนกุล', 'D1-104'),
        stepEvent(5, 'DONE', '2026-11-18', 'นายวิศิษฏ์ ช่างทอง', '3,800 ฿'),
        stepEvent(7, 'DONE', '2026-11-22', 'นายวิศิษฏ์ ช่างทอง', 'เสร็จ 100%'),
        stepEvent(8, 'ACTIVE', '2026-11-22', 'แอดมิน HR')
      ],
      auditLog: [
        buildAuditEntry('2026-11-18', 'นายวิศิษฏ์ ช่างทอง', 'TECH', 'ประเมินซ่อม 3,800 ฿', 'ไม่เกินเกณฑ์ 5,000 ฿ ข้ามไปซ่อม'),
        buildAuditEntry('2026-11-22', 'นายวิศิษฏ์ ช่างทอง', 'TECH', 'ซ่อมเสร็จพร้อมส่งมอบ')
      ]
    }
  ];
}

export function ensureOnboardingCases(existing?: OnboardingCase[] | null): OnboardingCase[] {
  if (!Array.isArray(existing) || existing.length === 0) {
    return buildInitialOnboardingCases();
  }
  return existing.map((c) =>
    Array.isArray(c.stepHistory) && c.stepHistory.length > 0
      ? c
      : { ...c, stepHistory: inferStepHistory(c) }
  );
}

export function findResidentPrepCase(data: HousingDataset, employeeId: string): OnboardingCase | null {
  const cases = ensureOnboardingCases(data.onboardingCases);
  return (
    cases.find(
      (c) =>
        c.employeeId.toUpperCase() === employeeId.toUpperCase() &&
        c.stage === 'STEP7_IN_REPAIR'
    ) ?? null
  );
}
