import type {
  AllocationOption,
  AllocationResult,
  DepartmentQuota,
  DepartmentUsage,
  Household,
  HousingUnit,
  InspectionItem,
  LifestyleCluster,
  PendingRequest,
  RepairStatus,
  RepairTicket,
  Role,
  UserAccount
} from './types';

export const ROLES: Record<Role, Role> = Object.freeze({
  ADMIN: 'ADMIN',
  RESIDENT: 'RESIDENT',
  VIEWER: 'VIEWER'
});

export const RESIDENT_DEMO_UNIT_ID = 'D1-203';
export const RESIDENT_DEMO_HOUSEHOLD_ID = 'HH-007';
export const REFERENCE_DATE = '2026-11-24';

export const USER_ACCOUNTS: Record<Role, UserAccount> = Object.freeze({
  ADMIN: {
    role: 'ADMIN',
    employeeId: 'SCG-TS-0101',
    demoPassword: 'scg2026',
    fullName: 'คุณสุภาพร นาคพันธ์',
    shortName: 'สุภาพร นาคพันธ์',
    initials: 'สพ',
    positionTitle: 'เจ้าหน้าที่สวัสดิการบ้านพักอาศัย',
    departmentLabel: 'ส่วนสวัสดิการและบริหารชุมชน',
    portalLabel: 'ระบบปฏิบัติการผู้ดูแลบ้านพัก',
    portalHomePath: '/admin'
  },
  RESIDENT: {
    role: 'RESIDENT',
    employeeId: 'SCG-TS-1255',
    demoPassword: 'scg2026',
    fullName: 'นายสมชาย ใจดี',
    shortName: 'สมชาย ใจดี',
    initials: 'สช',
    positionTitle: 'พนักงานปฏิบัติการ (กะดึก)',
    departmentLabel: 'ฝ่ายผลิต • ห้อง D1-203',
    portalLabel: 'พอร์ทัลพนักงานผู้พักอาศัย',
    portalHomePath: '/resident',
    unitId: RESIDENT_DEMO_UNIT_ID
  },
  VIEWER: {
    role: 'VIEWER',
    employeeId: 'SCG-TS-0012',
    demoPassword: 'scg2026',
    fullName: 'คุณวิชัย สุขสม',
    shortName: 'วิชัย สุขสม',
    initials: 'วช',
    positionTitle: 'หัวหน้าส่วนสวัสดิการ (กำกับดูแล)',
    departmentLabel: 'ฝ่ายบริหารงานบุคคล ทุ่งสง',
    portalLabel: 'ศูนย์รายงานผู้บริหาร',
    portalHomePath: '/executive'
  }
});

export function authenticateAccount(
  employeeId: string,
  password: string
): { ok: true; account: UserAccount } | { ok: false; error: string } {
  const normId = employeeId.trim().toUpperCase();
  const normPass = password.trim();
  if (!normId) {
    return { ok: false, error: 'กรุณาระบุรหัสพนักงาน (เช่น SCG-TS-0101)' };
  }
  if (!normPass) {
    return { ok: false, error: 'กรุณาระบุรหัสผ่าน' };
  }
  const matched = Object.values(USER_ACCOUNTS).find((a) => a.employeeId.toUpperCase() === normId);
  if (!matched) {
    return { ok: false, error: 'ไม่พบรหัสพนักงานนี้ในระบบ โปรดตรวจสอบหรือเลือกเข้าสู่ระบบด่วนด้านล่าง' };
  }
  if (matched.demoPassword !== normPass) {
    return { ok: false, error: 'รหัสผ่านไม่ถูกต้อง (รหัสผ่านตัวอย่างคือ scg2026)' };
  }
  return { ok: true, account: matched };
}

const ROLE_PORTAL_PREFIXES: Record<Role, string> = {
  ADMIN: '/admin',
  RESIDENT: '/resident',
  VIEWER: '/executive'
};

export function canAccessPortalPath(role: Role | null, pathname: string): boolean {
  if (!role) return pathname === '/login';
  if (pathname === '/login') return true;
  const allowedPrefix = ROLE_PORTAL_PREFIXES[role];
  return pathname === allowedPrefix || pathname.startsWith(`${allowedPrefix}/`);
}

export function canMutate(role: Role): boolean {
  return role === ROLES.ADMIN;
}

export function calculateNextDueDate(completedIsoDate: string, intervalMonths: number): string {
  const [yearStr, monthStr, dayStr] = String(completedIsoDate).slice(0, 10).split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    throw new Error(`Invalid ISO date: ${completedIsoDate}`);
  }

  const totalMonths = year * 12 + (month - 1) + Number(intervalMonths);
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonthIndex = totalMonths % 12;
  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonthIndex + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, lastDayOfTargetMonth);

  const mm = String(targetMonthIndex + 1).padStart(2, '0');
  const dd = String(clampedDay).padStart(2, '0');
  return `${targetYear}-${mm}-${dd}`;
}

export function isDuplicateInspectionCompletion(
  inspection: Pick<InspectionItem, 'lastCompletedDate'> | null | undefined,
  completedIsoDate: string
): boolean {
  if (!inspection || !completedIsoDate) return false;
  return String(inspection.lastCompletedDate).slice(0, 10) === String(completedIsoDate).slice(0, 10);
}

export function getInspectionDueStatus(
  nextDueDate: string,
  referenceIsoDate: string = REFERENCE_DATE
): 'OVERDUE' | 'DUE_SOON' | 'OK' {
  const dueMs = Date.parse(`${String(nextDueDate).slice(0, 10)}T00:00:00Z`);
  const refMs = Date.parse(`${String(referenceIsoDate).slice(0, 10)}T00:00:00Z`);
  const diffDays = Math.round((dueMs - refMs) / 86400000);
  if (diffDays < 0) return 'OVERDUE';
  if (diffDays <= 7) return 'DUE_SOON';
  return 'OK';
}

const URGENCY_RANK: Record<string, number> = Object.freeze({
  HAZARDOUS: 0,
  URGENT: 1,
  NORMAL: 2
});

export function sortRepairsByPriority(repairs: RepairTicket[]): RepairTicket[] {
  return [...repairs].sort((a, b) => {
    const aDone = a.status === 'COMPLETED' ? 1 : 0;
    const bDone = b.status === 'COMPLETED' ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;

    const uDiff = (URGENCY_RANK[a.urgency] ?? 9) - (URGENCY_RANK[b.urgency] ?? 9);
    if (uDiff !== 0) return uDiff;

    return String(b.createdAt).localeCompare(String(a.createdAt));
  });
}

export function validateRepairTransition(
  nextStatus: RepairStatus,
  holdReason = ''
): { ok: true } | { ok: false; error: string } {
  const validStatuses: RepairStatus[] = ['RECEIVED', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED'];
  if (!validStatuses.includes(nextStatus)) {
    return { ok: false, error: 'สถานะงานซ่อมไม่ถูกต้อง' };
  }
  if (nextStatus === 'ON_HOLD' && !String(holdReason).trim()) {
    return { ok: false, error: 'กรุณาระบุเหตุผลเมื่อปรับสถานะเป็น "รอดำเนินการ"' };
  }
  return { ok: true };
}

export function computeDepartmentUsage(
  units: HousingUnit[],
  households: Household[],
  departments: DepartmentQuota[]
): Record<string, DepartmentUsage> {
  const unitMap = new Map(units.map((u) => [u.id, u]));
  const summary: Record<string, DepartmentUsage> = {};
  for (const dept of departments) {
    summary[dept.code] = {
      code: dept.code,
      name: dept.name,
      usedHouses: 0,
      usedDormRooms: 0,
      usedPeople: 0,
      transferInCount: 0,
      transferOutCount: 0
    };
  }

  for (const hh of households) {
    const unit = unitMap.get(hh.unitId);
    if (!unit) continue;
    const originBucket = summary[hh.originDepartment];
    if (originBucket) {
      if (unit.type === 'HOUSE') originBucket.usedHouses += 1;
      else originBucket.usedDormRooms += 1;
      originBucket.usedPeople += Number(hh.householdSize) || 1;
    }
    if (hh.originDepartment !== hh.currentDepartment) {
      if (summary[hh.originDepartment]) summary[hh.originDepartment].transferOutCount += 1;
      if (summary[hh.currentDepartment]) summary[hh.currentDepartment].transferInCount += 1;
    }
  }
  return summary;
}

export function validateAllocationTransaction({
  unit,
  household,
  usage,
  departmentQuota,
  simulateConflict = false
}: {
  unit: HousingUnit | undefined;
  household: Pick<PendingRequest, 'householdSize' | 'hasPets' | 'gender'> | undefined;
  usage: DepartmentUsage | undefined;
  departmentQuota: DepartmentQuota | undefined;
  simulateConflict?: boolean;
}): { ok: true } | { ok: false; reason: string } {
  if (simulateConflict) {
    return {
      ok: false,
      reason: 'ข้อมูลห้องพักมีการเปลี่ยนแปลงโดยเจ้าหน้าที่ท่านอื่นก่อนหน้า ระบบยกเลิกการบันทึกเพื่อกันการจองซ้อน กรุณาคำนวณทางเลือกใหม่อีกครั้ง'
    };
  }
  if (!unit || !household) {
    return { ok: false, reason: 'ไม่พบข้อมูลบ้านพักหรือคำขอที่เลือก' };
  }
  if (unit.occupancyStatus !== 'VACANT') {
    return { ok: false, reason: `หน่วยที่พัก ${unit.id} ไม่ได้อยู่ในสถานะว่าง (สถานะปัจจุบัน: ${unit.occupancyStatus})` };
  }
  if (unit.maintenanceStatus === 'MAJOR_REPAIR') {
    return { ok: false, reason: `หน่วยที่พัก ${unit.id} อยู่ระหว่างซ่อมแซมหนัก จึงงดจัดสรรชั่วคราว` };
  }
  const size = Number(household.householdSize) || 1;
  if (size > unit.capacity) {
    return { ok: false, reason: `จำนวนสมาชิก (${size} คน) เกินความจุของ ${unit.id} (รับได้ ${unit.capacity} คน)` };
  }
  if (household.hasPets && !unit.petsAllowed) {
    return { ok: false, reason: `${unit.id} ไม่อนุญาตให้เลี้ยงสัตว์` };
  }
  if (unit.genderPolicy === 'MALE' && household.gender !== 'MALE') {
    return { ok: false, reason: `${unit.id} เป็นหอพักชายล้วน` };
  }
  if (unit.genderPolicy === 'FEMALE' && household.gender !== 'FEMALE') {
    return { ok: false, reason: `${unit.id} เป็นหอพักหญิงล้วน` };
  }
  if (departmentQuota && usage) {
    if (unit.type === 'HOUSE' && usage.usedHouses >= departmentQuota.houseQuota) {
      return {
        ok: false,
        reason: `โควตาบ้านพักเดี่ยวของ${departmentQuota.name}เต็มแล้ว (${usage.usedHouses}/${departmentQuota.houseQuota} หลัง)`
      };
    }
    if (unit.type === 'DORM' && usage.usedDormRooms >= departmentQuota.dormQuota) {
      return {
        ok: false,
        reason: `โควตาห้องหอพักของ${departmentQuota.name}เต็มแล้ว (${usage.usedDormRooms}/${departmentQuota.dormQuota} ห้อง)`
      };
    }
    if (usage.usedPeople + size > departmentQuota.headcountQuota) {
      return {
        ok: false,
        reason: `จำนวนผู้พักรวมของ${departmentQuota.name}จะเกินเพดานสิทธิ์ (${usage.usedPeople + size}/${departmentQuota.headcountQuota} คน)`
      };
    }
  }
  return { ok: true };
}

interface ScoredCandidate {
  unit: HousingUnit;
  neighborAvg: number;
  minNeighborScore: number;
  compatibilityPct: number;
  commuteScore: number;
  overallScore: number;
  neighborDetails: { unitId: string; relation: string; occupied: boolean; score: number; summary: string }[];
}

function scoreUnitForRequest({
  unit,
  request,
  householdsByUnit,
  compatibilityMatrix,
  clustersById
}: {
  unit: HousingUnit;
  request: PendingRequest;
  householdsByUnit: Map<string, Household>;
  compatibilityMatrix: Record<string, Record<string, number>>;
  clustersById: Map<string, LifestyleCluster>;
}): ScoredCandidate {
  let weightedSum = 0;
  let totalWeight = 0;
  let minNeighborScore = 10;
  const neighborDetails: ScoredCandidate['neighborDetails'] = [];

  for (const adj of unit.adjacencies || []) {
    const neighborHh = householdsByUnit.get(adj.unitId);
    if (!neighborHh) {
      neighborDetails.push({
        unitId: adj.unitId,
        relation: adj.relation,
        occupied: false,
        score: 4,
        summary: `${adj.unitId} (${adj.relation}): ห้องว่าง ไม่มีเสียงรบกวน`
      });
      weightedSum += 4 * adj.weight;
      totalWeight += adj.weight;
      continue;
    }

    const pairScore = compatibilityMatrix?.[request.lifestyleClusterId]?.[neighborHh.lifestyleClusterId] ?? 0;
    const neighborCluster = clustersById.get(neighborHh.lifestyleClusterId);
    minNeighborScore = Math.min(minNeighborScore, pairScore);
    weightedSum += pairScore * adj.weight;
    totalWeight += adj.weight;

    const compatWord =
      pairScore >= 5
        ? 'เข้ากันได้ดีมาก'
        : pairScore >= 0
          ? 'อยู่ร่วมกันได้ปกติ'
          : 'ควรหลีกเลี่ยงเพราะช่วงเวลาพักผ่อนต่างกัน';
    neighborDetails.push({
      unitId: adj.unitId,
      relation: adj.relation,
      occupied: true,
      score: pairScore,
      summary: `${adj.unitId} (${adj.relation}): ${neighborCluster?.name || 'ผู้พักเดิม'} — ${compatWord}`
    });
  }

  const neighborAvg = totalWeight > 0 ? Number((weightedSum / totalWeight).toFixed(2)) : 5;
  const compatibilityPct = Math.max(0, Math.min(100, Math.round(((neighborAvg + 10) / 20) * 100)));
  const commuteScore = Math.max(0, Math.min(100, Math.round(100 - ((unit.distanceMeters - 200) / 350) * 40)));
  const maintenancePenalty = unit.maintenanceStatus === 'MINOR_REPAIR' ? -6 : 0;
  const overallScore = Math.round(compatibilityPct * 0.65 + commuteScore * 0.35 + maintenancePenalty);

  return {
    unit,
    neighborAvg,
    minNeighborScore,
    compatibilityPct,
    commuteScore,
    overallScore,
    neighborDetails
  };
}

export function buildAllocationOptions({
  request,
  units,
  households,
  quotas,
  clusters,
  compatibilityMatrix
}: {
  request: PendingRequest;
  units: HousingUnit[];
  households: Household[];
  quotas: DepartmentQuota[];
  clusters: LifestyleCluster[];
  compatibilityMatrix: Record<string, Record<string, number>>;
}): AllocationResult {
  const usageMap = computeDepartmentUsage(units, households, quotas);
  const deptQuota = quotas.find((d) => d.code === request.originDepartment);
  const deptUsage = usageMap[request.originDepartment];
  const householdsByUnit = new Map(households.map((h) => [h.unitId, h]));
  const clustersById = new Map((clusters || []).map((c) => [c.id, c]));

  const desiredUnits = units.filter((u) => !request.requestedType || u.type === request.requestedType);
  const vacantUnits = desiredUnits.filter((u) => u.occupancyStatus === 'VACANT');

  const candidates: ScoredCandidate[] = [];
  const blockerReasons = new Set<string>();

  if (deptQuota && deptUsage) {
    if (request.requestedType === 'HOUSE' && deptUsage.usedHouses >= deptQuota.houseQuota) {
      blockerReasons.add(
        `โควตาบ้านพักเดี่ยวของ${deptQuota.name}ถูกใช้งานครบแล้ว (${deptUsage.usedHouses}/${deptQuota.houseQuota} หลัง)`
      );
    }
    if (request.requestedType === 'DORM' && deptUsage.usedDormRooms >= deptQuota.dormQuota) {
      blockerReasons.add(
        `โควตาห้องหอพักของ${deptQuota.name}ถูกใช้งานครบแล้ว (${deptUsage.usedDormRooms}/${deptQuota.dormQuota} ห้อง)`
      );
    }
  }

  for (const unit of vacantUnits) {
    const check = validateAllocationTransaction({
      unit,
      household: request,
      usage: deptUsage,
      departmentQuota: deptQuota,
      simulateConflict: false
    });
    if (check.ok) {
      candidates.push(
        scoreUnitForRequest({ unit, request, householdsByUnit, compatibilityMatrix, clustersById })
      );
    } else {
      blockerReasons.add(check.reason);
    }
  }

  if (vacantUnits.length === 0) {
    blockerReasons.add('ไม่มีหน่วยที่พักว่างในประเภทที่ขอเข้าพักขณะนี้');
  }

  if (candidates.length === 0) {
    return {
      feasible: false,
      options: [],
      reasons: [...blockerReasons],
      fairnessSummary: null
    };
  }

  const byCompatibility = [...candidates].sort(
    (a, b) => b.compatibilityPct - a.compatibilityPct || a.unit.distanceMeters - b.unit.distanceMeters
  );
  const byMinimalDisruption = [...candidates].sort(
    (a, b) => b.minNeighborScore - a.minNeighborScore || b.overallScore - a.overallScore
  );
  const byCommute = [...candidates].sort(
    (a, b) => a.unit.distanceMeters - b.unit.distanceMeters || b.compatibilityPct - a.compatibilityPct
  );

  const pickedIds = new Set<string>();
  const pickDistinct = (list: ScoredCandidate[]) => {
    const unique = list.find((item) => !pickedIds.has(item.unit.id)) || list[0];
    pickedIds.add(unique.unit.id);
    return unique;
  };

  const strategies = [
    {
      optionRank: 1,
      strategyCode: 'COMPATIBILITY_FIRST',
      strategyLabel: 'ทางเลือกที่ 1: เพื่อนบ้านเข้ากันได้สูงสุด',
      highlightBadge: 'แนะนำอันดับ 1',
      candidate: pickDistinct(byCompatibility)
    },
    {
      optionRank: 2,
      strategyCode: 'MINIMAL_RELOCATION',
      strategyLabel: 'ทางเลือกที่ 2: ไม่กระทบผู้พักเดิม (เข้าอยู่ได้ทันที)',
      highlightBadge: 'ลดผลกระทบ',
      candidate: pickDistinct(byMinimalDisruption)
    },
    {
      optionRank: 3,
      strategyCode: 'COMMUTE_BALANCE',
      strategyLabel: 'ทางเลือกที่ 3: ใกล้จุดปฏิบัติงานและสมดุลโควตา',
      highlightBadge: 'เดินทางใกล้สุด',
      candidate: pickDistinct(byCommute)
    }
  ];

  const uniqueOptions: AllocationOption[] = [];
  const seenUnits = new Set<string>();
  for (const s of strategies) {
    if (seenUnits.has(s.candidate.unit.id) && candidates.length < 3) continue;
    seenUnits.add(s.candidate.unit.id);
    const { unit, compatibilityPct, commuteScore, overallScore, neighborDetails } = s.candidate;
    const quotaRemaining =
      unit.type === 'HOUSE'
        ? `${(deptQuota?.houseQuota ?? 0) - (deptUsage?.usedHouses ?? 0)} หลัง`
        : `${(deptQuota?.dormQuota ?? 0) - (deptUsage?.usedDormRooms ?? 0)} ห้อง`;

    const explanations = [
      `สอดคล้องกับกลุ่ม "${clustersById.get(request.lifestyleClusterId)?.name || '-'}" — ความเข้ากันได้เพื่อนบ้าน ${compatibilityPct}%`,
      ...neighborDetails.slice(0, 2).map((n) => n.summary),
      `ไม่มียอดการย้ายผู้พักเดิมออกจากห้อง (${unit.id} ว่างพร้อมเข้าพัก)`,
      `ระยะทางไปโรงงาน ${unit.distanceMeters} เมตร | โควตา${deptQuota?.name || request.originDepartment}คงเหลือ ${quotaRemaining}`
    ];

    uniqueOptions.push({
      optionRank: s.optionRank,
      strategyCode: s.strategyCode,
      strategyLabel: s.strategyLabel,
      highlightBadge: s.highlightBadge,
      unitId: unit.id,
      zone: unit.zone,
      typeLabel: unit.typeLabel,
      distanceMeters: unit.distanceMeters,
      compatibilityPct,
      commuteScore,
      overallScore,
      relocationCount: 0,
      explanations
    });
  }

  // Dynamic shift commute fairness calculated from current households & units
  const unitById = new Map(units.map((u) => [u.id, u]));
  const shiftScores: { DAY: number[]; OTHER: number[] } = { DAY: [], OTHER: [] };
  for (const hh of households) {
    const u = unitById.get(hh.unitId);
    if (!u) continue;
    const score = Math.max(0, Math.min(100, Math.round(100 - ((u.distanceMeters - 200) / 350) * 40)));
    if (hh.shift === 'DAY') shiftScores.DAY.push(score);
    else shiftScores.OTHER.push(score);
  }
  const avg = (arr: number[]) => (arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 80);
  const gapPct = Number(Math.abs(avg(shiftScores.DAY) - avg(shiftScores.OTHER)).toFixed(1));
  const bestScore = uniqueOptions[0]?.overallScore ?? 80;

  return {
    feasible: true,
    options: uniqueOptions,
    reasons: [],
    fairnessSummary: {
      maxDepartmentGapPct: gapPct,
      isWithinTarget: gapPct <= 10,
      shiftBalanceNote: `ความต่างคะแนนระยะทางเฉลี่ยระหว่างกะเช้ากับกะดึก/หมุนเวียนอยู่ที่ ${gapPct}% จากข้อมูลตัวอย่างปัจจุบัน (${gapPct <= 10 ? 'อยู่ในเกณฑ์จำลองไม่เกิน 10%' : 'ควรพิจารณากระจายห้องใกล้โรงงานเพิ่ม'})`,
      bestScore
    }
  };
}

export function buildIdempotencyKey(eventType: string, refId: string, isoDate: string): string {
  return `${eventType}:${refId}:${String(isoDate).slice(0, 10)}`;
}
