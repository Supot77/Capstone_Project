import {
  computeDepartmentUsage,
  getInspectionDueStatus
} from './housingRules';
import type {
  DepartmentQuota,
  Household,
  HousingUnit,
  InspectionItem,
  RepairTicket
} from './types';

export type TechGroupCode = 'ELECTRICAL' | 'CIVIL' | 'SERVICE';

export const TECH_GROUP_META: Record<
  TechGroupCode,
  { code: TechGroupCode; label: string; color: string; categories: string[] }
> = {
  ELECTRICAL: {
    code: 'ELECTRICAL',
    label: 'งานไฟฟ้าและแอร์',
    color: '#c8102e',
    categories: ['ไฟฟ้า', 'เครื่องปรับอากาศ', 'แก๊ส']
  },
  CIVIL: {
    code: 'CIVIL',
    label: 'งานโยธาและประปา',
    color: '#0284c7',
    categories: ['ประปา', 'โครงสร้าง', 'หลังคา', 'กระเบื้อง', 'สุขภัณฑ์']
  },
  SERVICE: {
    code: 'SERVICE',
    label: 'งานบริการทั่วไป',
    color: '#059669',
    categories: ['ประตู/หน้าต่าง', 'เฟอร์นิเจอร์', 'ทั่วไป']
  }
};

/** Demo JR approval threshold (pending official SCG confirmation per 2026-12-01 meeting) */
export const DEMO_JR_THRESHOLD_THB = 5000;

export function mapCategoryToTechGroup(category: string): TechGroupCode {
  if (
    category.includes('ไฟ') ||
    category.includes('แอร์') ||
    category.includes('ปรับอากาศ') ||
    category.includes('แก๊ส')
  ) {
    return 'ELECTRICAL';
  }
  if (
    category.includes('ประปา') ||
    category.includes('โครงสร้าง') ||
    category.includes('หลังคา') ||
    category.includes('กระเบื้อง') ||
    category.includes('ท่อ')
  ) {
    return 'CIVIL';
  }
  return 'SERVICE';
}

function stableHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function diffDaysIso(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso.slice(0, 10)}T00:00:00Z`).getTime();
  const b = new Date(`${toIso.slice(0, 10)}T00:00:00Z`).getTime();
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.round((b - a) / 86400000);
}

// ============================================================
// 1. HOUSING MODEL PLAN VS ACTUAL & SPECIAL OVER-QUOTA MODELS
// ============================================================
export interface SpecialModelItem {
  id: string;
  departmentCode: string;
  departmentName: string;
  housingModelLabel: string;
  unitId: string;
  extraSlots: number;
  reason: string;
  effectivePeriod: string;
  status: 'ACTIVE' | 'PENDING_REVIEW';
}

export interface DeptPlanActualRow {
  code: string;
  name: string;
  housePlan: number;
  houseActual: number;
  dormPlan: number;
  dormActual: number;
  headcountPlan: number;
  headcountActual: number;
  specialExtraSlots: number;
  utilizationPct: number;
  alertLevel: 'FULL' | 'HIGH' | 'NORMAL';
}

export interface ExecutiveHousingModelSummary {
  totalPlanSlots: number;
  totalActualUnits: number;
  totalVacantReady: number;
  totalMajorRepair: number;
  totalReserved: number;
  houseModelPlan: number;
  houseModelActual: number;
  houseModelVacantReady: number;
  dormModelPlan: number;
  dormModelActual: number;
  dormModelVacantReady: number;
  fullDepartmentsCount: number;
  specialModels: SpecialModelItem[];
  departments: DeptPlanActualRow[];
}

export function computeExecutiveHousingModels(
  units: HousingUnit[],
  households: Household[],
  departments: DepartmentQuota[],
  specialModelsOverride?: Array<{
    id: string;
    departmentCode: string;
    departmentName: string;
    housingModelLabel: string;
    unitId: string;
    extraSlots: number;
    reason: string;
    effectivePeriod: string;
    status: 'PENDING_HR_APPROVAL' | 'APPROVED' | 'REVISION_REQUIRED';
  }>
): ExecutiveHousingModelSummary {
  const usageMap = computeDepartmentUsage(units, households, departments);

  // Use live persisted special models from approvalWorkflow when provided; otherwise fallback to demo baseline
  const specialModels: SpecialModelItem[] = specialModelsOverride
    ? specialModelsOverride
        .filter((s) => s.status !== 'REVISION_REQUIRED')
        .map((s) => ({
          id: s.id,
          departmentCode: s.departmentCode,
          departmentName: s.departmentName,
          housingModelLabel: s.housingModelLabel,
          unitId: s.unitId,
          extraSlots: s.extraSlots,
          reason: s.reason,
          effectivePeriod: s.effectivePeriod,
          status: s.status === 'APPROVED' ? 'ACTIVE' : 'PENDING_REVIEW'
        }))
    : [
        {
          id: 'SPM-2026-01',
          departmentCode: 'MAINT',
          departmentName: 'ฝ่ายซ่อมบำรุง',
          housingModelLabel: 'บ้านพักเดี่ยว (ประเภท E — โมเดลพิเศษ)',
          unitId: 'B-103',
          extraSlots: 1,
          reason: 'วิศวกรซ่อมเตาเผาหลักจำเป็นต้องสแตนด์บายกะฉุกเฉินใกล้โรงงาน',
          effectivePeriod: 'ธ.ค. 2569 – พ.ย. 2570',
          status: 'ACTIVE'
        },
        {
          id: 'SPM-2026-02',
          departmentCode: 'PROD',
          departmentName: 'ฝ่ายผลิต',
          housingModelLabel: 'บ้านพักครอบครัว (โควตาเสริมเฉพาะกิจ)',
          unitId: 'A-105',
          extraSlots: 1,
          reason: 'หัวหน้ากะผลิตหมุนเวียนย้ายมาจากโรงงานสาขาอื่น (รอพิจารณาในที่ประชุม)',
          effectivePeriod: 'ม.ค. 2570 – ธ.ค. 2570',
          status: 'PENDING_REVIEW'
        }
      ];

  const specialByDept = new Map<string, number>();
  for (const sp of specialModels) {
    if (sp.status === 'ACTIVE') {
      specialByDept.set(sp.departmentCode, (specialByDept.get(sp.departmentCode) ?? 0) + sp.extraSlots);
    }
  }

  const deptRows: DeptPlanActualRow[] = departments.map((d) => {
    const u = usageMap[d.code] ?? {
      usedHouses: 0,
      usedDormRooms: 0,
      usedPeople: 0
    };
    const totalPlan = Math.max(1, d.houseQuota + d.dormQuota);
    const totalActual = u.usedHouses + u.usedDormRooms;
    const utilPct = Math.round((totalActual / totalPlan) * 100);
    const isHouseOrDormFull = u.usedHouses >= d.houseQuota || u.usedDormRooms >= d.dormQuota;
    const alertLevel: DeptPlanActualRow['alertLevel'] =
      utilPct >= 100 || isHouseOrDormFull ? 'FULL' : utilPct >= 80 ? 'HIGH' : 'NORMAL';

    return {
      code: d.code,
      name: d.name,
      housePlan: d.houseQuota,
      houseActual: u.usedHouses,
      dormPlan: d.dormQuota,
      dormActual: u.usedDormRooms,
      headcountPlan: d.headcountQuota,
      headcountActual: u.usedPeople,
      specialExtraSlots: specialByDept.get(d.code) ?? 0,
      utilizationPct: utilPct,
      alertLevel
    };
  });

  const houses = units.filter((u) => u.type === 'HOUSE');
  const dorms = units.filter((u) => u.type === 'DORM');

  return {
    totalPlanSlots: departments.reduce((s, d) => s + d.houseQuota + d.dormQuota, 0),
    totalActualUnits: units.filter((u) => u.occupancyStatus === 'OCCUPIED').length,
    totalVacantReady: units.filter(
      (u) => u.occupancyStatus === 'VACANT' && u.maintenanceStatus !== 'MAJOR_REPAIR'
    ).length,
    totalMajorRepair: units.filter((u) => u.maintenanceStatus === 'MAJOR_REPAIR').length,
    totalReserved: units.filter((u) => u.occupancyStatus === 'RESERVED').length,
    houseModelPlan: departments.reduce((s, d) => s + d.houseQuota, 0),
    houseModelActual: houses.filter((u) => u.occupancyStatus === 'OCCUPIED').length,
    houseModelVacantReady: houses.filter(
      (u) => u.occupancyStatus === 'VACANT' && u.maintenanceStatus !== 'MAJOR_REPAIR'
    ).length,
    dormModelPlan: departments.reduce((s, d) => s + d.dormQuota, 0),
    dormModelActual: dorms.filter((u) => u.occupancyStatus === 'OCCUPIED').length,
    dormModelVacantReady: dorms.filter(
      (u) => u.occupancyStatus === 'VACANT' && u.maintenanceStatus !== 'MAJOR_REPAIR'
    ).length,
    fullDepartmentsCount: deptRows.filter((d) => d.alertLevel === 'FULL').length,
    specialModels,
    departments: deptRows
  };
}

// ============================================================
// 2. REPAIR COST ANALYTICS (ESTIMATED VS ACTUAL + JR PIPELINE)
// ============================================================
export type JrApprovalState = 'NO_JR_REQUIRED' | 'JR_PENDING' | 'JR_APPROVED';

export interface EnrichedRepairCostItem {
  ticketId: string;
  unitId: string;
  category: string;
  techGroup: TechGroupCode;
  urgency: RepairTicket['urgency'];
  status: RepairTicket['status'];
  estimatedCost: number;
  actualCost: number | null;
  jrState: JrApprovalState;
  jrCode: string | null;
}

export interface UnitCostRankRow {
  unitId: string;
  building: string;
  repairCount: number;
  estimatedTotal: number;
  actualTotal: number;
  variancePct: number;
  jrCount: number;
  topCategory: string;
}

export interface TechGroupCostRow {
  code: TechGroupCode;
  label: string;
  color: string;
  ticketCount: number;
  estimatedTotal: number;
  actualTotal: number;
  jrCount: number;
}

export interface ExecutiveCostAnalytics {
  totalEstimatedThb: number;
  totalActualCompletedThb: number;
  completedEstimatedThb: number;
  varianceThb: number;
  variancePct: number;
  jrThresholdThb: number;
  noJrCount: number;
  jrPendingCount: number;
  jrApprovedCount: number;
  jrPendingBudgetThb: number;
  jrApprovedBudgetThb: number;
  topCostUnits: UnitCostRankRow[];
  byTechGroup: TechGroupCostRow[];
  items: EnrichedRepairCostItem[];
}

export function computeExecutiveCostAnalytics(
  repairs: RepairTicket[],
  units: HousingUnit[]
): ExecutiveCostAnalytics {
  const unitById = new Map(units.map((u) => [u.id, u]));

  const items: EnrichedRepairCostItem[] = repairs.map((r) => {
    const h = stableHash(`${r.id}:${r.unitId}:${r.category}`);
    const techGroup = mapCategoryToTechGroup(r.category);

    // Deterministic realistic Thai housing repair estimates (synthetic demo figures)
    let baseEst = 950;
    if (r.category.includes('โครงสร้าง') || r.category.includes('หลังคา')) baseEst = 6800;
    else if (r.category.includes('ปรับอากาศ') || r.category.includes('แอร์')) baseEst = 3600;
    else if (r.category.includes('ไฟ') && r.urgency === 'HAZARDOUS') baseEst = 5400;
    else if (r.category.includes('ไฟ')) baseEst = 1450;
    else if (r.category.includes('ประปา')) baseEst = 1950;
    else baseEst = 1150;

    if (r.urgency === 'HAZARDOUS') baseEst = Math.round(baseEst * 1.35);
    else if (r.urgency === 'URGENT') baseEst = Math.round(baseEst * 1.2);

    const spread = ((h % 11) - 4) * 180;
    const estimatedCost = Math.max(450, Math.round((baseEst + spread) / 50) * 50);

    const needsJr = estimatedCost >= DEMO_JR_THRESHOLD_THB;
    let jrState: JrApprovalState = 'NO_JR_REQUIRED';
    if (needsJr) {
      jrState = r.status === 'RECEIVED' || r.status === 'ON_HOLD' ? 'JR_PENDING' : 'JR_APPROVED';
    }

    // Completed repairs have finalized actual cost with slight realistic variance (-8% to +12%)
    let actualCost: number | null = null;
    if (r.status === 'COMPLETED') {
      const factor = 0.92 + ((h % 21) / 100);
      actualCost = Math.max(350, Math.round((estimatedCost * factor) / 50) * 50);
    }

    return {
      ticketId: r.id,
      unitId: r.unitId,
      category: r.category,
      techGroup,
      urgency: r.urgency,
      status: r.status,
      estimatedCost,
      actualCost,
      jrState,
      jrCode: needsJr ? `JR-${r.id.replace(/\D+/g, '').padStart(3, '0')}` : null
    };
  });

  const totalEstimatedThb = items.reduce((s, i) => s + i.estimatedCost, 0);
  const completedItems = items.filter((i) => i.actualCost !== null);
  const completedEstimatedThb = completedItems.reduce((s, i) => s + i.estimatedCost, 0);
  const totalActualCompletedThb = completedItems.reduce((s, i) => s + (i.actualCost ?? 0), 0);
  const varianceThb = totalActualCompletedThb - completedEstimatedThb;
  const variancePct =
    completedEstimatedThb > 0
      ? Math.round((varianceThb / completedEstimatedThb) * 1000) / 10
      : 0;

  const noJrCount = items.filter((i) => i.jrState === 'NO_JR_REQUIRED').length;
  const jrPending = items.filter((i) => i.jrState === 'JR_PENDING');
  const jrApproved = items.filter((i) => i.jrState === 'JR_APPROVED');

  // Group by unit for Top-5 cost ranking
  const byUnit = new Map<
    string,
    { est: number; act: number; count: number; jr: number; cats: Map<string, number> }
  >();
  for (const item of items) {
    const rec = byUnit.get(item.unitId) ?? {
      est: 0,
      act: 0,
      count: 0,
      jr: 0,
      cats: new Map<string, number>()
    };
    rec.est += item.estimatedCost;
    rec.act += item.actualCost ?? item.estimatedCost;
    rec.count += 1;
    if (item.jrState !== 'NO_JR_REQUIRED') rec.jr += 1;
    rec.cats.set(item.category, (rec.cats.get(item.category) ?? 0) + 1);
    byUnit.set(item.unitId, rec);
  }

  const topCostUnits: UnitCostRankRow[] = Array.from(byUnit.entries())
    .map(([unitId, rec]) => {
      const topCat =
        Array.from(rec.cats.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'ทั่วไป';
      const variance = rec.est > 0 ? Math.round(((rec.act - rec.est) / rec.est) * 100) : 0;
      return {
        unitId,
        building: unitById.get(unitId)?.building ?? 'โซนที่พัก',
        repairCount: rec.count,
        estimatedTotal: rec.est,
        actualTotal: rec.act,
        variancePct: variance,
        jrCount: rec.jr,
        topCategory: topCat
      };
    })
    .sort((a, b) => b.actualTotal - a.actualTotal)
    .slice(0, 5);

  const byTechGroup: TechGroupCostRow[] = (['ELECTRICAL', 'CIVIL', 'SERVICE'] as TechGroupCode[]).map(
    (code) => {
      const meta = TECH_GROUP_META[code];
      const groupItems = items.filter((i) => i.techGroup === code);
      return {
        code,
        label: meta.label,
        color: meta.color,
        ticketCount: groupItems.length,
        estimatedTotal: groupItems.reduce((s, i) => s + i.estimatedCost, 0),
        actualTotal: groupItems.reduce((s, i) => s + (i.actualCost ?? i.estimatedCost), 0),
        jrCount: groupItems.filter((i) => i.jrState !== 'NO_JR_REQUIRED').length
      };
    }
  );

  return {
    totalEstimatedThb,
    totalActualCompletedThb,
    completedEstimatedThb,
    varianceThb,
    variancePct,
    jrThresholdThb: DEMO_JR_THRESHOLD_THB,
    noJrCount,
    jrPendingCount: jrPending.length,
    jrApprovedCount: jrApproved.length,
    jrPendingBudgetThb: jrPending.reduce((s, i) => s + i.estimatedCost, 0),
    jrApprovedBudgetThb: jrApproved.reduce((s, i) => s + i.estimatedCost, 0),
    topCostUnits,
    byTechGroup,
    items
  };
}

// ============================================================
// 3. PRE-MOVE-IN MAJOR REPAIR HANDOVER TRACKER
// ============================================================
export type PreMoveInStage = 'ESTIMATING' | 'AWAITING_HR_BUDGET' | 'IN_REPAIR' | 'HANDED_OVER';

export interface PreMoveInHandoverCase {
  id: string;
  unitId: string;
  building: string;
  departmentLabel: string;
  scopeSummary: string;
  stage: PreMoveInStage;
  stageStep: 1 | 2 | 3 | 4;
  progressPct: number;
  estimatedCostThb: number;
  actualCostThb: number | null;
  expectedHandoverDate: string;
  actualHandoverDate: string | null;
  delayDays: number;
  bottleneckNote: string | null;
}

export interface PreMoveInOverview {
  activeCount: number;
  delayedCount: number;
  handedOverCount: number;
  totalEstimatedBudgetThb: number;
  cases: PreMoveInHandoverCase[];
}

export function computePreMoveInHandoverOverview(
  units: HousingUnit[],
  referenceDate: string
): PreMoveInOverview {
  const unitById = new Map(units.map((u) => [u.id, u]));
  const b102Note = unitById.get('B-102')?.maintenanceNote || 'ซ่อมโครงหลังคาและเปลี่ยนท่อเมนประปา';

  const rawCases: Omit<PreMoveInHandoverCase, 'delayDays'>[] = [
    {
      id: 'PMR-01',
      unitId: 'B-102',
      building: unitById.get('B-102')?.building ?? 'โซน B',
      departmentLabel: 'ฝ่ายผลิต (บ้านเดี่ยวครอบครัว)',
      scopeSummary: b102Note,
      stage: 'IN_REPAIR',
      stageStep: 3,
      progressPct: 68,
      estimatedCostThb: 48500,
      actualCostThb: null,
      expectedHandoverDate: '2026-11-20',
      actualHandoverDate: null,
      bottleneckNote: 'รออะไหล่ท่อเมนประปาและงานเก็บสีฝ้าหลังคา (ล่าช้าจากแผน)'
    },
    {
      id: 'PMR-02',
      unitId: 'B-103',
      building: unitById.get('B-103')?.building ?? 'โซน B',
      departmentLabel: 'ฝ่ายซ่อมบำรุง (โมเดลพิเศษ)',
      scopeSummary: 'เปลี่ยนกระเบื้องห้องน้ำ ตรวจตู้เบรกเกอร์ และล้างแอร์ 2 เครื่องก่อนส่งมอบ',
      stage: 'AWAITING_HR_BUDGET',
      stageStep: 2,
      progressPct: 38,
      estimatedCostThb: 19200,
      actualCostThb: null,
      expectedHandoverDate: '2026-12-08',
      actualHandoverDate: null,
      bottleneckNote: 'อยู่ระหว่างหัวหน้า HR พิจารณาอนุมัติงบซ่อมใหญ่'
    },
    {
      id: 'PMR-03',
      unitId: 'A-105',
      building: unitById.get('A-105')?.building ?? 'โซน A',
      departmentLabel: 'ฝ่ายควบคุมคุณภาพ (บ้านว่างเตรียมส่งมอบ)',
      scopeSummary: 'สำรวจสภาพสีภายนอก เปลี่ยนหลอดไฟ LED และซ่อมมุ้งลวดทั้งหลัง',
      stage: 'ESTIMATING',
      stageStep: 1,
      progressPct: 18,
      estimatedCostThb: 12400,
      actualCostThb: null,
      expectedHandoverDate: '2026-12-18',
      actualHandoverDate: null,
      bottleneckNote: null
    },
    {
      id: 'PMR-04',
      unitId: 'D1-104',
      building: unitById.get('D1-104')?.building ?? 'หอพัก 1',
      departmentLabel: 'ฝ่ายโลจิสติกส์ (หอพักชาย)',
      scopeSummary: 'ทาสีผนัง เปลี่ยนลูกบิดประตู และตรวจระบบไฟฟ้าห้องพักก่อนรับผู้เข้าอยู่',
      stage: 'HANDED_OVER',
      stageStep: 4,
      progressPct: 100,
      estimatedCostThb: 6500,
      actualCostThb: 6200,
      expectedHandoverDate: '2026-11-12',
      actualHandoverDate: '2026-11-10',
      bottleneckNote: null
    }
  ];

  const cases: PreMoveInHandoverCase[] = rawCases.map((c) => {
    const compareDate = c.actualHandoverDate ?? referenceDate;
    const delta = diffDaysIso(c.expectedHandoverDate, compareDate);
    return {
      ...c,
      delayDays: c.stage === 'HANDED_OVER' ? Math.max(0, delta) : Math.max(0, delta)
    };
  });

  return {
    activeCount: cases.filter((c) => c.stage !== 'HANDED_OVER').length,
    delayedCount: cases.filter((c) => c.stage !== 'HANDED_OVER' && c.delayDays > 0).length,
    handedOverCount: cases.filter((c) => c.stage === 'HANDED_OVER').length,
    totalEstimatedBudgetThb: cases.reduce((s, c) => s + c.estimatedCostThb, 0),
    cases
  };
}

// ============================================================
// 4. RESIDENT CONFIRMATION & SATISFACTION (3–5 STARS)
// ============================================================
export interface StarBucket {
  stars: number;
  label: string;
  count: number;
  sharePct: number;
}

export interface TechGroupRatingRow {
  code: TechGroupCode;
  label: string;
  color: string;
  avgRating: number;
  ratedCount: number;
}

export interface SatisfactionAnalytics {
  completedTotal: number;
  confirmedByResidentCount: number;
  awaitingResidentConfirmCount: number;
  confirmationRatePct: number;
  avgRating: number;
  ratedCount: number;
  starDistribution: StarBucket[];
  byTechGroup: TechGroupRatingRow[];
}

export function computeSatisfactionAnalytics(repairs: RepairTicket[]): SatisfactionAnalytics {
  const completed = repairs.filter((r) => r.status === 'COMPLETED');
  let confirmed = 0;
  const starCounts = new Map<number, number>([
    [5, 0],
    [4, 0],
    [3, 0],
    [2, 0]
  ]);
  const groupSums = new Map<TechGroupCode, { sum: number; count: number }>([
    ['ELECTRICAL', { sum: 0, count: 0 }],
    ['CIVIL', { sum: 0, count: 0 }],
    ['SERVICE', { sum: 0, count: 0 }]
  ]);

  let ratingSum = 0;
  for (const r of completed) {
    const h = stableHash(`sat:${r.id}`);
    // ~88% of completed jobs confirmed & rated by residents
    const isConfirmed = h % 9 !== 0;
    if (!isConfirmed) continue;
    confirmed += 1;

    // Realistic distribution skewed 3–5 stars per 2026-12-01 meeting
    const mod = h % 20;
    const stars = mod < 11 ? 5 : mod < 17 ? 4 : mod < 19 ? 3 : 2;
    starCounts.set(stars, (starCounts.get(stars) ?? 0) + 1);
    ratingSum += stars;

    const tg = mapCategoryToTechGroup(r.category);
    const gs = groupSums.get(tg)!;
    gs.sum += stars;
    gs.count += 1;
  }

  const awaiting = Math.max(0, completed.length - confirmed);
  const confirmationRatePct =
    completed.length > 0 ? Math.round((confirmed / completed.length) * 100) : 0;
  const avgRating = confirmed > 0 ? Math.round((ratingSum / confirmed) * 10) / 10 : 0;

  const starDistribution: StarBucket[] = [
    { stars: 5, label: '5 ดาว (ดีมาก)', count: starCounts.get(5) ?? 0, sharePct: 0 },
    { stars: 4, label: '4 ดาว (ดี)', count: starCounts.get(4) ?? 0, sharePct: 0 },
    { stars: 3, label: '3 ดาว (ปานกลาง)', count: starCounts.get(3) ?? 0, sharePct: 0 },
    { stars: 2, label: '≤2 ดาว (ควรปรับปรุง)', count: starCounts.get(2) ?? 0, sharePct: 0 }
  ].map((b) => ({
    ...b,
    sharePct: confirmed > 0 ? Math.round((b.count / confirmed) * 100) : 0
  }));

  const byTechGroup: TechGroupRatingRow[] = (['ELECTRICAL', 'CIVIL', 'SERVICE'] as TechGroupCode[]).map(
    (code) => {
      const meta = TECH_GROUP_META[code];
      const gs = groupSums.get(code)!;
      return {
        code,
        label: meta.label,
        color: meta.color,
        avgRating: gs.count > 0 ? Math.round((gs.sum / gs.count) * 10) / 10 : 0,
        ratedCount: gs.count
      };
    }
  );

  return {
    completedTotal: completed.length,
    confirmedByResidentCount: confirmed,
    awaitingResidentConfirmCount: awaiting,
    confirmationRatePct,
    avgRating,
    ratedCount: confirmed,
    starDistribution,
    byTechGroup
  };
}

// ============================================================
// 5. RESIDENTIAL ZONE CONTEXT (KIDS / PETS / EXTERNAL RELATIVES)
// ============================================================
export interface ZoneContextRow {
  building: string;
  displayLabel: string;
  unitTypeLabel: string;
  totalUnits: number;
  occupiedUnits: number;
  vacantReadyUnits: number;
  kidsHouseholds: number;
  petHouseholds: number;
  externalRelativeCases: number;
  departments: string[];
  mapPreset: 'HOUSE' | 'D1_F1' | 'D2_F1';
}

export interface ExecutiveZoneContextSummary {
  totalKidsHouseholds: number;
  totalPetHouseholds: number;
  totalExternalRelatives: number;
  zones: ZoneContextRow[];
}

export function computeZoneContextSummary(
  units: HousingUnit[],
  households: Household[]
): ExecutiveZoneContextSummary {
  const hhByUnit = new Map<string, Household[]>();
  for (const h of households) {
    const arr = hhByUnit.get(h.unitId) ?? [];
    arr.push(h);
    hhByUnit.set(h.unitId, arr);
  }

  const zoneOrder = [
    { key: 'โซน A', label: 'โซน A · บ้านแถวริมน้ำ', typeLabel: 'บ้านพักครอบครัว', preset: 'HOUSE' as const },
    { key: 'โซน B', label: 'โซน B · บ้านเดี่ยวในสวน', typeLabel: 'บ้านพักเดี่ยว', preset: 'HOUSE' as const },
    { key: 'หอพัก 1', label: 'หอพัก 1 · แกนกลาง (ชาย)', typeLabel: 'หอพัก 2 ชั้น', preset: 'D1_F1' as const },
    { key: 'หอพัก 2', label: 'หอพัก 2 · แกนกลาง (หญิง)', typeLabel: 'หอพัก 2 ชั้น', preset: 'D2_F1' as const }
  ];

  const zones: ZoneContextRow[] = zoneOrder.map((z) => {
    const zUnits = units.filter((u) => u.building === z.key);
    const zHouseholds = zUnits.flatMap((u) => hhByUnit.get(u.id) ?? []);
    const kidsHouseholds = zHouseholds.filter((h) => h.hasYoungChildren).length;
    const petHouseholds = zHouseholds.filter((h) => h.hasPets).length;
    // Large family houses (size >= 4) represent sample external relative registrations (พ่อตา/แม่ยาย)
    const externalRelativeCases = zHouseholds.filter(
      (h) => z.key.startsWith('โซน') && h.householdSize >= 4
    ).length;
    const deptSet = Array.from(new Set(zHouseholds.map((h) => h.originDepartment)));

    return {
      building: z.key,
      displayLabel: z.label,
      unitTypeLabel: z.typeLabel,
      totalUnits: zUnits.length,
      occupiedUnits: zUnits.filter((u) => u.occupancyStatus === 'OCCUPIED').length,
      vacantReadyUnits: zUnits.filter(
        (u) => u.occupancyStatus === 'VACANT' && u.maintenanceStatus !== 'MAJOR_REPAIR'
      ).length,
      kidsHouseholds,
      petHouseholds,
      externalRelativeCases,
      departments: deptSet,
      mapPreset: z.preset
    };
  });

  return {
    totalKidsHouseholds: zones.reduce((s, z) => s + z.kidsHouseholds, 0),
    totalPetHouseholds: zones.reduce((s, z) => s + z.petHouseholds, 0),
    totalExternalRelatives: zones.reduce((s, z) => s + z.externalRelativeCases, 0),
    zones
  };
}

// ============================================================
// 6. PREVENTIVE EQUIPMENT-AGE MAINTENANCE LIFECYCLE OVERVIEW
// ============================================================
export interface PreventiveLifecycleRow {
  id: string;
  title: string;
  area: string;
  equipmentGroup: string;
  intervalMonths: number;
  lastCompletedDate: string;
  nextDueDate: string;
  dueStatus: 'OVERDUE' | 'DUE_SOON' | 'OK';
  daysUntilDue: number;
}

export interface PreventiveLifecycleOverview {
  total: number;
  overdueCount: number;
  dueSoonCount: number;
  onTrackCount: number;
  compliancePct: number;
  items: PreventiveLifecycleRow[];
}

function classifyEquipmentGroup(title: string): string {
  if (title.includes('ดับเพลิง')) return 'ความปลอดภัย/อัคคีภัย';
  if (title.includes('ไฟ') || title.includes('เบรกเกอร์') || title.includes('แอร์')) return 'ไฟฟ้า/แอร์/แสงสว่าง';
  if (title.includes('ปลวก') || title.includes('โครงสร้าง') || title.includes('กระเบื้อง')) return 'โครงสร้าง/กระเบื้อง';
  return 'ประปา/ระบายน้ำ';
}

export function computePreventiveLifecycleOverview(
  inspections: InspectionItem[],
  referenceDate: string
): PreventiveLifecycleOverview {
  const items: PreventiveLifecycleRow[] = inspections
    .map((ins) => {
      const dueStatus = getInspectionDueStatus(ins.nextDueDate, referenceDate);
      const daysUntilDue = diffDaysIso(referenceDate, ins.nextDueDate);
      return {
        id: ins.id,
        title: ins.title,
        area: ins.area,
        equipmentGroup: classifyEquipmentGroup(ins.title),
        intervalMonths: ins.intervalMonths,
        lastCompletedDate: ins.lastCompletedDate,
        nextDueDate: ins.nextDueDate,
        dueStatus,
        daysUntilDue
      };
    })
    .sort((a, b) => a.daysUntilDue - b.daysUntilDue);

  const overdueCount = items.filter((i) => i.dueStatus === 'OVERDUE').length;
  const dueSoonCount = items.filter((i) => i.dueStatus === 'DUE_SOON').length;
  const onTrackCount = items.filter((i) => i.dueStatus === 'OK').length;
  const compliancePct =
    items.length > 0 ? Math.round(((items.length - overdueCount) / items.length) * 100) : 100;

  return {
    total: items.length,
    overdueCount,
    dueSoonCount,
    onTrackCount,
    compliancePct,
    items
  };
}
