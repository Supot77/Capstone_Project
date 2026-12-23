import type {
  AllocationOption,
  AllocationResult,
  BuildingRepairFrequencyStat,
  DepartmentQuota,
  DepartmentUsage,
  EligibilityCheckItem,
  EligibilityResult,
  ExitType,
  HardConstraintReport,
  HardFilterRuleStat,
  HeatmapCategoryCount,
  HeatmapTierLevel,
  HeatmapTierMeta,
  HeatmapTimeRange,
  Household,
  HousingUnit,
  InspectionItem,
  LifestyleCluster,
  PendingRequest,
  PositionLevel,
  PrioritySummary,
  RepairStatus,
  RepairTicket,
  Role,
  SoftScoreBreakdown,
  UnitAdjacency,
  UnitRepairFrequencyStat,
  UserAccount
} from './types';

export const ROLES: Record<Role, Role> = Object.freeze({
  ADMIN: 'ADMIN',
  HR_HEAD: 'HR_HEAD',
  TECH: 'TECH',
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
    positionTitle: 'เจ้าหน้าที่สวัสดิการบ้านพักอาศัย (แอดมิน HR)',
    departmentLabel: 'ส่วนสวัสดิการและบริหารชุมชน',
    portalLabel: 'ระบบงานเจ้าหน้าที่ดูแลบ้านพัก (แอดมิน HR)',
    portalHomePath: '/admin'
  },
  HR_HEAD: {
    role: 'HR_HEAD',
    employeeId: 'SCG-TS-0015',
    demoPassword: 'scg2026',
    fullName: 'คุณสมศรี วัฒนกุล',
    shortName: 'สมศรี วัฒนกุล',
    initials: 'สศ',
    positionTitle: 'หัวหน้าฝ่ายทรัพยากรบุคคล',
    departmentLabel: 'ฝ่ายทรัพยากรบุคคล ทุ่งสง',
    portalLabel: 'ศูนย์อนุมัติหัวหน้า HR',
    portalHomePath: '/hr-head'
  },
  TECH: {
    role: 'TECH',
    employeeId: 'SCG-TS-0208',
    demoPassword: 'scg2026',
    fullName: 'นายวิศิษฏ์ ช่างทอง',
    shortName: 'วิศิษฏ์ ช่างทอง',
    initials: 'วท',
    positionTitle: 'หัวหน้าช่างซ่อมบำรุงบ้านพัก',
    departmentLabel: 'ทีมช่างซ่อมบำรุง ทุ่งสง',
    portalLabel: 'ระบบงานทีมช่างซ่อมบำรุง',
    portalHomePath: '/tech'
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
    portalLabel: 'ระบบสำหรับพนักงานผู้พักอาศัย',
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
    positionTitle: 'ผู้บริหาร (ติดตามภาพรวม • ดูอย่างเดียว)',
    departmentLabel: 'คณะกรรมการบ้านพัก ทุ่งสง',
    portalLabel: 'หน้ารายงานสำหรับผู้บริหาร',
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
  HR_HEAD: '/hr-head',
  TECH: '/tech',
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

/** Operational technician portal actions (Steps 5 and 7). */
export function canTechOperate(role: Role): boolean {
  return role === ROLES.TECH;
}

/** In-system approvals for Steps 3 (Special Model), 4 (Room Selection), and 6 (JR Budget) belong strictly to HR_HEAD (separated from read-only Executive VIEWER). */
export function canHrHeadApprove(role: Role): boolean {
  return role === ROLES.HR_HEAD;
}

/** Final allocation commit is performed when HR_HEAD approves Step 4 (or ADMIN in operational fallback). VIEWER (Executive) cannot mutate allocations. */
export function canApproveHousingRequests(role: Role): boolean {
  return role === ROLES.ADMIN || role === ROLES.HR_HEAD;
}

export function deriveClusterId({
  hasPets,
  hasYoungChildren,
  shift
}: {
  hasPets: boolean;
  hasYoungChildren: boolean;
  shift: 'DAY' | 'NIGHT' | 'ROTATING';
}): string {
  if (hasPets) return 'C4';
  if (hasYoungChildren) return 'C2';
  if (shift === 'NIGHT' || shift === 'ROTATING') return 'C1';
  return 'C3';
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

export function getRenewalDueStatus(
  nextRenewalDate?: string,
  referenceIsoDate: string = REFERENCE_DATE
): { status: 'OVERDUE' | 'DUE_SOON' | 'OK'; daysRemaining: number | null } {
  if (!nextRenewalDate) return { status: 'OK', daysRemaining: null };
  const dueMs = Date.parse(`${String(nextRenewalDate).slice(0, 10)}T00:00:00Z`);
  const refMs = Date.parse(`${String(referenceIsoDate).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(dueMs) || Number.isNaN(refMs)) return { status: 'OK', daysRemaining: null };
  const diffDays = Math.round((dueMs - refMs) / 86400000);
  if (diffDays < 0) return { status: 'OVERDUE', daysRemaining: diffDays };
  if (diffDays <= 30) return { status: 'DUE_SOON', daysRemaining: diffDays };
  return { status: 'OK', daysRemaining: diffDays };
}

export function formatRenewalDueLabel(due: {
  status: 'OVERDUE' | 'DUE_SOON' | 'OK';
  daysRemaining: number | null;
}): string {
  if (due.daysRemaining === null) return 'ปกติ';
  if (due.status === 'OVERDUE') return `เกินกำหนด ${Math.abs(due.daysRemaining)} วัน`;
  if (due.status === 'DUE_SOON') {
    return due.daysRemaining === 0 ? 'ครบกำหนดวันนี้' : `อีก ${due.daysRemaining} วัน`;
  }
  return `ปกติ (อีก ${due.daysRemaining} วัน)`;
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

export function validateExitTransition(
  exitType: ExitType,
  reason = ''
): { ok: true } | { ok: false; error: string } {
  if (!reason.trim()) {
    return {
      ok: false,
      error:
        exitType === 'TERMINATION'
          ? 'กรุณาระบุสาเหตุการให้ออก / ยกเลิกสิทธิ์ที่พัก'
          : 'กรุณาระบุเหตุผลการย้ายออก'
    };
  }
  return { ok: true };
}

export function computeDepartmentUsage(
  units: HousingUnit[],
  households: Household[],
  departments: DepartmentQuota[]
): Record<string, DepartmentUsage> {
  const unitMap = new Map(units.map((u) => [u.id, u]));
  const distinctHouses: Record<string, Set<string>> = {};
  const distinctDorms: Record<string, Set<string>> = {};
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
    distinctHouses[dept.code] = new Set();
    distinctDorms[dept.code] = new Set();
  }

  for (const hh of households) {
    const unit = unitMap.get(hh.unitId);
    if (!unit) continue;
    const originBucket = summary[hh.originDepartment];
    if (originBucket) {
      if (unit.type === 'HOUSE') {
        distinctHouses[hh.originDepartment].add(unit.id);
      } else {
        distinctDorms[hh.originDepartment].add(unit.id);
      }
      originBucket.usedPeople += Number(hh.householdSize) || 1;
    }
    if (hh.originDepartment !== hh.currentDepartment) {
      if (summary[hh.originDepartment]) summary[hh.originDepartment].transferOutCount += 1;
      if (summary[hh.currentDepartment]) summary[hh.currentDepartment].transferInCount += 1;
    }
  }

  for (const dept of departments) {
    summary[dept.code].usedHouses = distinctHouses[dept.code].size;
    summary[dept.code].usedDormRooms = distinctDorms[dept.code].size;
  }

  return summary;
}

/**
 * Step 1: Position & Family Status Eligibility Check (Mock policy for SCG validation).
 */
export function evaluateEligibility(
  request: Pick<
    PendingRequest,
    'requestedType' | 'householdSize' | 'hasYoungChildren' | 'hasPets' | 'positionLevel'
  >
): EligibilityResult {
  const pos: PositionLevel = request.positionLevel || 'OPERATOR';
  const size = Number(request.householdSize) || 1;
  const checks: EligibilityCheckItem[] = [];

  if (request.requestedType === 'HOUSE') {
    const hasFamilyOrSenior =
      size >= 2 || request.hasYoungChildren || request.hasPets || pos !== 'OPERATOR';
    checks.push({
      label: 'สิทธิ์ประเภทบ้านพักเดี่ยว (ตำแหน่ง / สถานะครอบครัว)',
      passed: hasFamilyOrSenior,
      detail: hasFamilyOrSenior
        ? pos !== 'OPERATOR'
          ? `ตำแหน่งระดับ ${pos === 'ENGINEER' ? 'วิศวกร' : 'หัวหน้างาน'} / ครอบครัว ${size} คน — มีสิทธิ์บ้านพักเดี่ยว`
          : `ครอบครัว ${size} คน${request.hasYoungChildren ? ' (มีเด็กเล็ก)' : ''} — ผ่านเกณฑ์บ้านพักเดี่ยว`
        : 'พนักงานโสดระดับปฏิบัติการ (1 คน ไม่มีครอบครัว) สิทธิ์ปกติคือหอพัก (รอคณะกรรมการยืนยันข้อยกเว้น)'
    });
    return {
      passed: checks.every((c) => c.passed),
      ruleSetLabel: 'กติกาบ้านพักเดี่ยว (ครอบครัว / หัวหน้างาน / อนุญาตสัตว์เลี้ยงเฉพาะโซน)',
      summary: hasFamilyOrSenior
        ? 'ผ่านเกณฑ์สิทธิ์ขอเข้าพักบ้านเดี่ยว (เกณฑ์จำลองเพื่อรอยืนยันกับ SCG)'
        : 'ไม่ผ่านเกณฑ์สิทธิ์บ้านเดี่ยว — แนะนำเปลี่ยนคำขอเป็นหอพัก',
      checks
    };
  }

  const dormAllowed = !request.hasYoungChildren && !request.hasPets && size <= 2;
  checks.push({
    label: 'สิทธิ์เข้าพักหอพัก (อยู่คนเดียว หรือพักคู่ 2 คน)',
    passed: dormAllowed,
    detail: dormAllowed
      ? `สมาชิก ${size} คน ไม่มีเด็กเล็กและสัตว์เลี้ยง เหมาะกับหอพัก 1 หรือ 2`
      : 'มีเด็กเล็ก สัตว์เลี้ยง หรือสมาชิกเกิน 2 คน เข้าหอพักไม่ได้ ต้องจัดลงบ้านพักเดี่ยว'
  });

  return {
    passed: checks.every((c) => c.passed),
    ruleSetLabel: 'กติกาหอพัก (แยกตึกชาย–หญิง ห้ามเด็กเล็กและสัตว์เลี้ยง พักได้สูงสุดห้องละ 2 คน)',
    summary: dormAllowed
      ? 'ผ่านเกณฑ์ขอเข้าพักหอพักพนักงาน'
      : 'ไม่ผ่านเกณฑ์หอพัก ต้องขอเป็นบ้านพักเดี่ยวแทน',
    checks
  };
}

/**
 * Step 2: Single-transaction constraint check supporting:
 * - Decoupled 2-axis maintenance lock (MAJOR_REPAIR)
 * - Shared dorm rooms (capacity > current occupants, same gender)
 * - Relocation net-delta quota fairness when vacating currentUnitId of same type
 * - Concurrency race-conflict detection
 */
export function validateAllocationTransaction({
  unit,
  household,
  usage,
  departmentQuota,
  occupantsInUnit = [],
  currentUnit,
  simulateConflict = false
}: {
  unit: HousingUnit | undefined;
  household: Pick<
    PendingRequest,
    'householdSize' | 'hasPets' | 'gender' | 'isRelocation' | 'currentUnitId'
  > | undefined;
  usage: DepartmentUsage | undefined;
  departmentQuota: DepartmentQuota | undefined;
  occupantsInUnit?: Household[];
  currentUnit?: HousingUnit | undefined;
  simulateConflict?: boolean;
}): { ok: true; ruleCode?: undefined } | { ok: false; reason: string; ruleCode: string } {
  if (simulateConflict) {
    return {
      ok: false,
      ruleCode: 'CONCURRENCY',
      reason:
        'ข้อมูลห้องพักมีการเปลี่ยนแปลงโดยเจ้าหน้าที่ท่านอื่นก่อนหน้า ระบบยกเลิกการบันทึกเพื่อกันการจองซ้อน กรุณาคำนวณทางเลือกใหม่อีกครั้ง'
    };
  }
  if (!unit || !household) {
    return { ok: false, ruleCode: 'MISSING', reason: 'ไม่พบข้อมูลบ้านพักหรือคำขอที่เลือก' };
  }
  if (household.currentUnitId && household.currentUnitId === unit.id) {
    return { ok: false, ruleCode: 'SAME_UNIT', reason: `ผู้พักอาศัยอยู่ในห้อง ${unit.id} อยู่แล้ว` };
  }
  if (unit.maintenanceStatus === 'MAJOR_REPAIR') {
    return {
      ok: false,
      ruleCode: 'MAJOR_REPAIR',
      reason: `หน่วยที่พัก ${unit.id} อยู่ระหว่างซ่อมแซมหนัก จึงงดจัดสรรชั่วคราว`
    };
  }
  if (unit.occupancyStatus === 'RESERVED') {
    return {
      ok: false,
      ruleCode: 'OCCUPANCY',
      reason: `หน่วยที่พัก ${unit.id} ถูกจองรอเข้าพักอยู่แล้ว`
    };
  }

  const size = Number(household.householdSize) || 1;
  const usedBeds = occupantsInUnit.reduce((sum, h) => sum + (Number(h.householdSize) || 1), 0);
  const canShareDorm = unit.type === 'DORM' && unit.capacity > 1 && size === 1;

  if (unit.occupancyStatus === 'OCCUPIED') {
    if (!canShareDorm || usedBeds >= unit.capacity) {
      return {
        ok: false,
        ruleCode: 'OCCUPANCY',
        reason: `ห้อง ${unit.id} มีผู้พักเต็มแล้ว`
      };
    }
    const existingGenderConflict = occupantsInUnit.some((occ) => occ.gender !== household.gender);
    if (existingGenderConflict) {
      return {
        ok: false,
        ruleCode: 'GENDER_POLICY',
        reason: `${unit.id} มีผู้พักเดิมอยู่แล้ว ไม่ให้พักรวมต่างเพศ`
      };
    }
  }

  const effectiveRemaining =
    unit.occupancyStatus === 'VACANT' ? unit.capacity : Math.max(0, unit.capacity - usedBeds);
  if (size > effectiveRemaining) {
    return {
      ok: false,
      ruleCode: 'CAPACITY',
      reason: `จำนวนสมาชิก (${size} คน) เกินความจุที่ว่างของ ${unit.id} (คงเหลือ ${effectiveRemaining}/${unit.capacity} คน)`
    };
  }
  if (household.hasPets && !unit.petsAllowed) {
    return { ok: false, ruleCode: 'PETS_POLICY', reason: `${unit.id} ไม่อนุญาตให้เลี้ยงสัตว์` };
  }
  if (unit.genderPolicy === 'MALE' && household.gender !== 'MALE') {
    return { ok: false, ruleCode: 'GENDER_POLICY', reason: `${unit.id} เป็นหอพักชายล้วน` };
  }
  if (unit.genderPolicy === 'FEMALE' && household.gender !== 'FEMALE') {
    return { ok: false, ruleCode: 'GENDER_POLICY', reason: `${unit.id} เป็นหอพักหญิงล้วน` };
  }

  if (departmentQuota && usage) {
    const isSameTypeRelocation = Boolean(
      household.isRelocation && currentUnit && currentUnit.type === unit.type
    );
    const alreadyUsedBySameOriginRoom =
      unit.type === 'DORM' &&
      occupantsInUnit.some((occ) => occ.originDepartment === departmentQuota.code);

    if (unit.type === 'HOUSE' && !isSameTypeRelocation && usage.usedHouses >= departmentQuota.houseQuota) {
      return {
        ok: false,
        ruleCode: 'DEPARTMENT_QUOTA',
        reason: `โควตาบ้านพักเดี่ยวของ${departmentQuota.name}เต็มแล้ว (${usage.usedHouses}/${departmentQuota.houseQuota} หลัง)`
      };
    }
    if (
      unit.type === 'DORM' &&
      !isSameTypeRelocation &&
      !alreadyUsedBySameOriginRoom &&
      usage.usedDormRooms >= departmentQuota.dormQuota
    ) {
      return {
        ok: false,
        ruleCode: 'DEPARTMENT_QUOTA',
        reason: `โควตาห้องหอพักของ${departmentQuota.name}เต็มแล้ว (${usage.usedDormRooms}/${departmentQuota.dormQuota} ห้อง)`
      };
    }
    const netAddedPeople = household.isRelocation ? 0 : size;
    if (usage.usedPeople + netAddedPeople > departmentQuota.headcountQuota) {
      return {
        ok: false,
        ruleCode: 'DEPARTMENT_QUOTA',
        reason: `จำนวนผู้พักรวมของ${departmentQuota.name}จะเกินเพดานสิทธิ์ (${usage.usedPeople + netAddedPeople}/${departmentQuota.headcountQuota} คน)`
      };
    }
  }
  return { ok: true };
}

function classifyAdjacencyAxis(adj: UnitAdjacency): 'LEFT_RIGHT' | 'UP_DOWN' | 'OPPOSITE' {
  if (adj.axis) return adj.axis;
  const rel = adj.relation || '';
  if (/ชั้นบน|ชั้นล่าง|บน-ล่าง|บน–ล่าง/.test(rel)) return 'UP_DOWN';
  if (/ตรงข้าม/.test(rel)) return 'OPPOSITE';
  return 'LEFT_RIGHT';
}

function scorePreferenceMatch(unit: HousingUnit, request: PendingRequest, neighborAvg: number): {
  score: number;
  note: string;
} {
  const pref = (request.preference || '').toLowerCase();
  const hits: string[] = [];
  let score = 74;

  if (/เงียบ|สงบ|กลางวัน|กะดึก/.test(pref)) {
    if (neighborAvg >= 5) {
      score += 18;
      hits.push('เพื่อนบ้านเข้ากันได้สงบ');
    } else if (neighborAvg < 0) {
      score -= 18;
    }
  }
  if (/ใกล้โรงงาน|เดินสะดวก|เดินทางเร็ว|ใกล้จุด/.test(pref)) {
    if (unit.distanceMeters <= 275) {
      score += 16;
      hits.push(`ใกล้โรงงาน (${unit.distanceMeters} ม.)`);
    } else if (unit.distanceMeters >= 420) {
      score -= 8;
    }
  }
  if (/ชั้นล่าง|ชั้น 1/.test(pref)) {
    if (unit.floor === 1) {
      score += 22;
      hits.push('อยู่ชั้น 1 ตามต้องการ');
    } else {
      score -= 16;
    }
  }
  if (/ชั้นบน|ชั้น 2/.test(pref)) {
    if (unit.floor === 2) {
      score += 20;
      hits.push('อยู่ชั้น 2 ตามต้องการ');
    } else {
      score -= 10;
    }
  }
  if (/สัตว์เลี้ยง|สุนัข|แมว/.test(pref) && unit.petsAllowed) {
    score += 20;
    hits.push('อนุญาตสัตว์เลี้ยง');
  }
  if (/ครอบครัว|เด็กเล็ก|ปลอดภัย/.test(pref) && unit.zone.includes('ครอบครัว')) {
    score += 16;
    hits.push('โซนครอบครัว');
  }

  const clamped = Math.max(30, Math.min(100, Math.round(score)));
  const note =
    hits.length > 0
      ? `ตรงเงื่อนไข: ${hits.join(' • ')}`
      : 'สอดคล้องเงื่อนไขพื้นฐานของคำขอ';
  return { score: clamped, note };
}

interface ScoredCandidate {
  unit: HousingUnit;
  neighborAvg: number;
  minNeighborScore: number;
  compatibilityPct: number;
  commuteScore: number;
  overallScore: number;
  breakdown: SoftScoreBreakdown;
  neighborDetails: { unitId: string; relation: string; occupied: boolean; score: number; summary: string }[];
}

function scoreUnitForRequest({
  unit,
  request,
  occupantsByUnit,
  compatibilityMatrix,
  clustersById
}: {
  unit: HousingUnit;
  request: PendingRequest;
  occupantsByUnit: Map<string, Household[]>;
  compatibilityMatrix: Record<string, Record<string, number>>;
  clustersById: Map<string, LifestyleCluster>;
}): ScoredCandidate {
  let weightedSum = 0;
  let totalWeight = 0;
  let lrSum = 0;
  let lrWeight = 0;
  let udSum = 0;
  let udWeight = 0;
  let minNeighborScore = 10;
  const neighborDetails: ScoredCandidate['neighborDetails'] = [];

  for (const adj of unit.adjacencies || []) {
    const axis = classifyAdjacencyAxis(adj);
    const neighborList = occupantsByUnit.get(adj.unitId) || [];
    const primaryNeighbor = neighborList[0];

    if (!primaryNeighbor) {
      neighborDetails.push({
        unitId: adj.unitId,
        relation: adj.relation,
        occupied: false,
        score: 4,
        summary: `${adj.unitId} (${adj.relation}): ห้องว่าง ไม่มีเสียงรบกวน`
      });
      weightedSum += 4 * adj.weight;
      totalWeight += adj.weight;
      if (axis === 'UP_DOWN') {
        udSum += 4 * adj.weight;
        udWeight += adj.weight;
      } else {
        lrSum += 4 * adj.weight;
        lrWeight += adj.weight;
      }
      continue;
    }

    const pairScores = neighborList.map(
      (nh) => compatibilityMatrix?.[request.lifestyleClusterId]?.[nh.lifestyleClusterId] ?? 0
    );
    const pairScore = Number((pairScores.reduce((a, b) => a + b, 0) / pairScores.length).toFixed(1));
    const neighborCluster = clustersById.get(primaryNeighbor.lifestyleClusterId);
    minNeighborScore = Math.min(minNeighborScore, pairScore);
    weightedSum += pairScore * adj.weight;
    totalWeight += adj.weight;
    if (axis === 'UP_DOWN') {
      udSum += pairScore * adj.weight;
      udWeight += adj.weight;
    } else {
      lrSum += pairScore * adj.weight;
      lrWeight += adj.weight;
    }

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

  const toPct = (avgVal: number) => Math.max(0, Math.min(100, Math.round(((avgVal + 10) / 20) * 100)));
  const neighborAvg = totalWeight > 0 ? Number((weightedSum / totalWeight).toFixed(2)) : 5;
  const neighborCombinedPct = toPct(neighborAvg);
  const neighborLeftRightPct = lrWeight > 0 ? toPct(lrSum / lrWeight) : null;
  const neighborUpDownPct = udWeight > 0 ? toPct(udSum / udWeight) : null;

  // เพื่อนร่วมห้อง (เฉพาะหอพัก)
  const currentRoommates = occupantsByUnit.get(unit.id) || [];
  let roommatePct: number | null = null;
  let roommateNote = 'บ้านพักเดี่ยว (อยู่แยกหลัง ไม่มีเพื่อนร่วมห้อง)';
  if (unit.type === 'DORM') {
    if (currentRoommates.length > 0) {
      const rm = currentRoommates[0];
      const rmRaw = compatibilityMatrix?.[request.lifestyleClusterId]?.[rm.lifestyleClusterId] ?? 0;
      roommatePct = toPct(rmRaw);
      const rmCluster = clustersById.get(rm.lifestyleClusterId);
      roommateNote = `พักร่วมกับ ${rm.residentName} (${rmCluster?.name || rm.lifestyleClusterId}) เข้ากัน ${roommatePct}%`;
    } else if (unit.capacity > 1) {
      roommatePct = 85;
      roommateNote = `ห้องคู่ว่าง (${unit.capacity} เตียง) ยังไม่มีเพื่อนร่วมห้อง`;
    } else {
      roommatePct = 100;
      roommateNote = 'ห้องเดี่ยว 1 คน (อยู่คนเดียว)';
    }
  }

  const commuteScore = Math.max(0, Math.min(100, Math.round(100 - ((unit.distanceMeters - 200) / 350) * 40)));
  const { score: preferenceScore, note: preferenceNote } = scorePreferenceMatch(unit, request, neighborAvg);
  const maintenancePenalty = unit.maintenanceStatus === 'MINOR_REPAIR' ? -5 : 0;

  // Explicit weighted formula (House: 50/30/20; Dorm: 35/20/25/20)
  const isDorm = unit.type === 'DORM';
  const neighborWeightPct = isDorm ? 35 : 50;
  const roommateWeightPct = isDorm ? 20 : 0;
  const commuteWeightPct = isDorm ? 25 : 30;
  const preferenceWeightPct = 20;

  const weightedRaw =
    neighborCombinedPct * (neighborWeightPct / 100) +
    (roommatePct ?? 0) * (roommateWeightPct / 100) +
    commuteScore * (commuteWeightPct / 100) +
    preferenceScore * (preferenceWeightPct / 100) +
    maintenancePenalty;
  const overallScore = Math.max(0, Math.min(100, Math.round(weightedRaw)));

  const compatibilityPct = isDorm && roommatePct !== null
    ? Math.round(neighborCombinedPct * 0.65 + roommatePct * 0.35)
    : neighborCombinedPct;

  return {
    unit,
    neighborAvg,
    minNeighborScore,
    compatibilityPct,
    commuteScore,
    overallScore,
    breakdown: {
      neighborLeftRightPct,
      neighborUpDownPct,
      neighborCombinedPct,
      neighborWeightPct,
      roommatePct,
      roommateWeightPct,
      roommateNote,
      commuteScore,
      commuteWeightPct,
      preferenceScore,
      preferenceWeightPct,
      preferenceNote,
      maintenancePenalty,
      weightedTotal: overallScore
    },
    neighborDetails
  };
}

export function buildPriorityAndTieBreaker(
  request: PendingRequest,
  allPendingRequests: PendingRequest[] = []
): PrioritySummary {
  const reqType = request.requestType || (request.isRelocation ? 'TRANSFER' : 'NEW');
  const isPriority1 = reqType === 'TRANSFER' || reqType === 'RENEWAL';
  const sameTypePeers = allPendingRequests.filter(
    (r) => r.id !== request.id && r.requestedType === request.requestedType
  );
  const hasCompetingNewRequests =
    isPriority1 &&
    sameTypePeers.some((r) => (r.requestType || (r.isRelocation ? 'TRANSFER' : 'NEW')) === 'NEW');
  const hasHigherPriorityInQueue =
    !isPriority1 &&
    sameTypePeers.some((r) => {
      const t = r.requestType || (r.isRelocation ? 'TRANSFER' : 'NEW');
      return t === 'TRANSFER' || t === 'RENEWAL';
    });

  const requestTypeLabel =
    reqType === 'TRANSFER'
      ? 'ขอย้ายห้อง / เปลี่ยนบ้านพัก'
      : reqType === 'RENEWAL'
        ? 'ยืนยันการพักต่อ'
        : 'ขอเข้าพักใหม่';

  let priorityNote = '';
  if (isPriority1) {
    priorityNote = hasCompetingNewRequests
      ? `คำร้อง${requestTypeLabel}ได้สิทธิ์ลำดับที่ 1 (สูงกว่าคำขอเข้าพักใหม่ในประเภทเดียวกัน)`
      : `คำร้อง${requestTypeLabel}อยู่ลำดับความสำคัญที่ 1`;
  } else {
    const higherIds = sameTypePeers
      .filter((r) => {
        const t = r.requestType || (r.isRelocation ? 'TRANSFER' : 'NEW');
        return t === 'TRANSFER' || t === 'RENEWAL';
      })
      .map((r) => r.id);
    priorityNote = hasHigherPriorityInQueue
      ? `คำขอเข้าพักใหม่อยู่ลำดับที่ 2 — ปัจจุบันมีคำร้องขอย้ายห้อง (${higherIds.join(', ')}) ที่ได้สิทธิ์พิจารณาเดิมก่อน`
      : 'คำขอเข้าพักใหม่อยู่ลำดับที่ 2 (เรียงตามวันที่ยื่นคำขอ)';
  }

  return {
    tierRank: isPriority1 ? 1 : 2,
    tierLabel: isPriority1 ? 'ลำดับความสำคัญที่ 1 (ผู้พักเดิมย้าย/พักต่อ)' : 'ลำดับความสำคัญที่ 2 (ผู้ขอเข้าพักใหม่)',
    requestTypeLabel,
    hasCompetingNewRequests,
    hasHigherPriorityInQueue,
    priorityNote,
    tieBreakers: [
      '1) คะแนนความเหมาะสมรวมสูงสุด',
      '2) เข้ากับเพื่อนบ้านและเพื่อนร่วมห้องได้มากที่สุด',
      '3) ไม่ต้องย้ายห้องผู้พักคนอื่นออกก่อน (0 ราย)',
      '4) เดินทางไปโรงงานใกล้สุด และเรียงตามเลขห้อง'
    ]
  };
}

export function buildAllocationOptions({
  request,
  units,
  households,
  quotas,
  clusters,
  compatibilityMatrix,
  allPendingRequests = []
}: {
  request: PendingRequest;
  units: HousingUnit[];
  households: Household[];
  quotas: DepartmentQuota[];
  clusters: LifestyleCluster[];
  compatibilityMatrix: Record<string, Record<string, number>>;
  allPendingRequests?: PendingRequest[];
}): AllocationResult {
  const eligibility = evaluateEligibility(request);
  const prioritySummary = buildPriorityAndTieBreaker(request, allPendingRequests);

  const usageMap = computeDepartmentUsage(units, households, quotas);
  const deptQuota = quotas.find((d) => d.code === request.originDepartment);
  const deptUsage = usageMap[request.originDepartment];
  const currentUnit = request.currentUnitId
    ? units.find((u) => u.id === request.currentUnitId)
    : undefined;

  const occupantsByUnit = new Map<string, Household[]>();
  for (const hh of households) {
    const arr = occupantsByUnit.get(hh.unitId) || [];
    arr.push(hh);
    occupantsByUnit.set(hh.unitId, arr);
  }
  const clustersById = new Map((clusters || []).map((c) => [c.id, c]));

  const desiredUnits = units.filter((u) => !request.requestedType || u.type === request.requestedType);
  const candidates: ScoredCandidate[] = [];
  const blockerReasons = new Set<string>();

  const ruleBuckets: Record<
    string,
    { label: string; unitIds: string[]; sampleReason: string }
  > = {
    OCCUPANCY: { label: 'ห้องไม่ว่าง / เต็มความจุ / จองรอแล้ว', unitIds: [], sampleReason: '' },
    MAJOR_REPAIR: { label: 'ชำรุดหนัก (งดจัดสรรชั่วคราว)', unitIds: [], sampleReason: '' },
    GENDER_POLICY: { label: 'นโยบายแยกหอพักชาย–หญิง', unitIds: [], sampleReason: '' },
    CAPACITY: { label: 'ขนาดครอบครัวเกินความจุห้อง', unitIds: [], sampleReason: '' },
    PETS_POLICY: { label: 'ไม่อนุญาตให้เลี้ยงสัตว์', unitIds: [], sampleReason: '' },
    DEPARTMENT_QUOTA: { label: 'เกินโควตาแผนกต้นทาง (บ้าน/ห้อง/คน)', unitIds: [], sampleReason: '' },
    SAME_UNIT: { label: 'เป็นห้องพักปัจจุบันของผู้ขอ', unitIds: [], sampleReason: '' }
  };

  for (const unit of desiredUnits) {
    const check = validateAllocationTransaction({
      unit,
      household: request,
      usage: deptUsage,
      departmentQuota: deptQuota,
      occupantsInUnit: occupantsByUnit.get(unit.id) || [],
      currentUnit,
      simulateConflict: false
    });
    if (check.ok) {
      candidates.push(
        scoreUnitForRequest({ unit, request, occupantsByUnit, compatibilityMatrix, clustersById })
      );
    } else {
      blockerReasons.add(check.reason);
      const bucket = ruleBuckets[check.ruleCode];
      if (bucket) {
        bucket.unitIds.push(unit.id);
        if (!bucket.sampleReason) bucket.sampleReason = check.reason;
      }
    }
  }

  const breakdown: HardFilterRuleStat[] = Object.entries(ruleBuckets)
    .filter(([, b]) => b.unitIds.length > 0)
    .map(([code, b]) => ({
      ruleCode: code,
      ruleLabel: b.label,
      rejectedCount: b.unitIds.length,
      rejectedUnitIds: b.unitIds,
      sampleReason: b.sampleReason
    }));

  const hardFilterReport: HardConstraintReport = {
    totalUnitsEvaluated: units.length,
    sameTypeCount: desiredUnits.length,
    passedCount: candidates.length,
    eliminatedCount: desiredUnits.length - candidates.length,
    breakdown
  };

  if (desiredUnits.length === 0) {
    blockerReasons.add('ไม่มีหน่วยที่พักในประเภทที่ขอเข้าพักในระบบ');
  }

  if (candidates.length === 0) {
    return {
      feasible: false,
      eligibility,
      hardFilterReport,
      prioritySummary,
      options: [],
      reasons: [...blockerReasons],
      fairnessSummary: null
    };
  }

  // Deterministic tie-breaker comparator
  const tieBreak = (a: ScoredCandidate, b: ScoredCandidate) =>
    b.overallScore - a.overallScore ||
    b.compatibilityPct - a.compatibilityPct ||
    a.unit.distanceMeters - b.unit.distanceMeters ||
    a.unit.id.localeCompare(b.unit.id);

  const byCompatibility = [...candidates].sort(
    (a, b) =>
      b.compatibilityPct - a.compatibilityPct ||
      b.overallScore - a.overallScore ||
      a.unit.distanceMeters - b.unit.distanceMeters ||
      a.unit.id.localeCompare(b.unit.id)
  );
  const byMinimalDisruption = [...candidates].sort(
    (a, b) => b.minNeighborScore - a.minNeighborScore || tieBreak(a, b)
  );
  const byCommute = [...candidates].sort(
    (a, b) => a.unit.distanceMeters - b.unit.distanceMeters || tieBreak(a, b)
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
      strategyLabel: 'ทางเลือกที่ 1: เข้ากับเพื่อนบ้านและเพื่อนร่วมห้องมากที่สุด',
      highlightBadge: 'แนะนำอันดับ 1',
      candidate: pickDistinct(byCompatibility)
    },
    {
      optionRank: 2,
      strategyCode: 'MINIMAL_RELOCATION',
      strategyLabel: 'ทางเลือกที่ 2: คะแนนรวมสมดุลและเข้าอยู่ได้ทันที',
      highlightBadge: 'ลดผลกระทบ',
      candidate: pickDistinct(byMinimalDisruption)
    },
    {
      optionRank: 3,
      strategyCode: 'COMMUTE_BALANCE',
      strategyLabel: 'ทางเลือกที่ 3: ใกล้จุดปฏิบัติงานที่สุด',
      highlightBadge: 'เดินทางใกล้สุด',
      candidate: pickDistinct(byCommute)
    }
  ];

  const uniqueOptions: AllocationOption[] = [];
  const seenUnits = new Set<string>();
  for (const s of strategies) {
    if (seenUnits.has(s.candidate.unit.id) && candidates.length < 3) continue;
    seenUnits.add(s.candidate.unit.id);
    const { unit, compatibilityPct, commuteScore, overallScore, breakdown: sb, neighborDetails } =
      s.candidate;
    const quotaRemaining =
      unit.type === 'HOUSE'
        ? `${Math.max(0, (deptQuota?.houseQuota ?? 0) - (deptUsage?.usedHouses ?? 0))} หลัง`
        : `${Math.max(0, (deptQuota?.dormQuota ?? 0) - (deptUsage?.usedDormRooms ?? 0))} ห้อง`;

    const explanations = [
      `กลุ่ม "${clustersById.get(request.lifestyleClusterId)?.name || '-'}" — เพื่อนบ้าน ${sb.neighborCombinedPct}%` +
        (sb.neighborLeftRightPct !== null ? ` (ซ้าย–ขวา ${sb.neighborLeftRightPct}%` : '') +
        (sb.neighborUpDownPct !== null ? `, บน–ล่าง ${sb.neighborUpDownPct}%)` : sb.neighborLeftRightPct !== null ? ')' : ''),
      sb.roommateNote,
      ...neighborDetails.slice(0, 2).map((n) => n.summary),
      `${sb.preferenceNote} • ระยะไปโรงงาน ${unit.distanceMeters} ม. | โควตา${deptQuota?.name || request.originDepartment}คงเหลือ ${quotaRemaining}`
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
      breakdown: sb,
      explanations
    });
  }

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
    eligibility,
    hardFilterReport,
    prioritySummary,
    options: uniqueOptions,
    reasons: [],
    fairnessSummary: {
      maxDepartmentGapPct: gapPct,
      isWithinTarget: gapPct <= 10,
      shiftBalanceNote: `ความต่างคะแนนระยะทางเฉลี่ยระหว่างกะเช้ากับกะดึก/หมุนเวียนอยู่ที่ ${gapPct}% (${gapPct <= 10 ? 'อยู่ในเกณฑ์จำลอง ≤ 10%' : 'ควรพิจารณากระจายห้องใกล้โรงงานเพิ่ม'})`,
      bestScore
    }
  };
}

export function buildIdempotencyKey(eventType: string, refId: string, isoDate: string): string {
  return `${eventType}:${refId}:${String(isoDate).slice(0, 10)}`;
}

export interface NotificationChannelEventSpec {
  id: string;
  roleLabel: string;
  eventTitle: string;
  channel: 'IN_APP' | 'IN_APP_AND_EMAIL' | 'IN_APP_CONFIRM_SCG';
  scopeCode: string;
  questionForScg: string;
}

export const NOTIFICATION_EVENT_MATRIX: NotificationChannelEventSpec[] = [
  {
    id: 'EVT-01',
    roleLabel: 'ผู้พักอาศัย',
    eventTitle: 'ผลอนุมัติ / ปฏิเสธคำร้องขอเข้าพักใหม่ ขอย้ายห้อง หรือพักต่อ',
    channel: 'IN_APP_CONFIRM_SCG',
    scopeCode: 'งานคำร้องที่พัก',
    questionForScg: 'ต้องการให้ส่งอีเมลถึงพนักงานเพิ่มเติมจากการแจ้งเตือนในระบบหรือไม่?'
  },
  {
    id: 'EVT-02',
    roleLabel: 'ผู้พักอาศัย',
    eventTitle: 'แจ้งเตือนล่วงหน้า (30 วัน) ก่อนครบกำหนดยืนยันการพักต่อประจำปี',
    channel: 'IN_APP_CONFIRM_SCG',
    scopeCode: 'รอบพักต่อประจำปี',
    questionForScg: 'รอบยืนยันพักต่อจริงของโรงงานทุ่งสงเป็นทุก 1 ปี และแจ้งล่วงหน้ากี่วัน?'
  },
  {
    id: 'EVT-03',
    roleLabel: 'ผู้พักอาศัย',
    eventTitle: 'แจ้งความคืบหน้า 4 ขั้นตอน และการปิดงานซ่อมห้องของตนเอง',
    channel: 'IN_APP',
    scopeCode: 'งานแจ้งซ่อม',
    questionForScg: 'เมื่อซ่อมเสร็จ ผู้ดูแลปิดงานได้เลยหรือให้ผู้พักกดยืนยันรับงานด้วย?'
  },
  {
    id: 'EVT-04',
    roleLabel: 'ผู้ดูแลบ้านพัก',
    eventTitle: 'มีคำร้องเข้าพักใหม่ ขอย้าย หรือยืนยันพักต่อเข้ามาใหม่',
    channel: 'IN_APP_AND_EMAIL',
    scopeCode: 'คำร้องและอีเมลสรุป',
    questionForScg: 'ให้รวมรายการคำร้องที่พักใหม่ลงในอีเมลสรุปประจำวัน 07:00 น. ด้วยหรือไม่?'
  },
  {
    id: 'EVT-05',
    roleLabel: 'ผู้ดูแลบ้านพัก',
    eventTitle: 'แจ้งซ่อมเหตุอันตรายเร่งด่วน (ไฟฟ้า แก๊ส หรือโครงสร้างเสี่ยง)',
    channel: 'IN_APP_AND_EMAIL',
    scopeCode: 'แจ้งซ่อมอันตราย',
    questionForScg: 'อีเมลกลางของผู้รับเหตุฉุกเฉินคืออีเมลแผนกไหน?'
  },
  {
    id: 'EVT-06',
    roleLabel: 'ผู้ดูแลบ้านพัก',
    eventTitle: 'รายการตรวจอาคารตามรอบใกล้ถึงกำหนด หรือเกินกำหนด',
    channel: 'IN_APP_AND_EMAIL',
    scopeCode: 'ตรวจอาคารตามรอบ',
    questionForScg: 'รายการตรวจและเกณฑ์เตือนล่วงหน้า 7 วัน รวมถึงงานค้างเกินกำหนดตรงกับหน้างานหรือไม่?'
  }
];

export const HEATMAP_TIME_RANGE_OPTIONS: ReadonlyArray<{
  value: HeatmapTimeRange;
  label: string;
  shortLabel: string;
  days: number | null;
}> = [
  { value: '30D', label: '30 วันล่าสุด', shortLabel: '30 วัน', days: 30 },
  { value: '90D', label: '90 วันล่าสุด', shortLabel: '90 วัน', days: 90 },
  { value: '1Y', label: '1 ปีล่าสุด', shortLabel: '1 ปี', days: 365 },
  { value: 'ALL', label: 'ทั้งหมด', shortLabel: 'ทั้งหมด', days: null }
];

export const HEATMAP_TIERS: Record<HeatmapTierLevel, HeatmapTierMeta> = {
  NONE: {
    level: 'NONE',
    label: 'ไม่มีงานซ่อม',
    rangeLabel: '0 ครั้ง',
    minCount: 0,
    fillHex: '#f8fafc',
    strokeHex: '#94a3b8',
    textHex: '#334155',
    pillBgHex: '#e2e8f0',
    pillTextHex: '#334155',
    badgeClass: 'bg-slate-100 text-slate-800 border border-slate-300',
    barClass: 'bg-slate-400',
    threeBodyHex: 0xf8fafc,
    threeRoofHex: 0x94a3b8,
    threePillarHex: 0xcbd5e1
  },
  LOW: {
    level: 'LOW',
    label: 'น้อย',
    rangeLabel: '1–2 ครั้ง',
    minCount: 1,
    fillHex: '#fef9c3',
    strokeHex: '#ca8a04',
    textHex: '#713f12',
    pillBgHex: '#fef08a',
    pillTextHex: '#713f12',
    badgeClass: 'bg-yellow-100 text-yellow-950 border border-yellow-400',
    barClass: 'bg-yellow-500',
    threeBodyHex: 0xfef08a,
    threeRoofHex: 0xca8a04,
    threePillarHex: 0xeab308
  },
  MEDIUM: {
    level: 'MEDIUM',
    label: 'ปานกลาง',
    rangeLabel: '3–4 ครั้ง',
    minCount: 3,
    fillHex: '#ffedd5',
    strokeHex: '#ea580c',
    textHex: '#9a3412',
    pillBgHex: '#fed7aa',
    pillTextHex: '#7c2d12',
    badgeClass: 'bg-orange-100 text-orange-950 border border-orange-400',
    barClass: 'bg-orange-500',
    threeBodyHex: 0xfdba74,
    threeRoofHex: 0xea580c,
    threePillarHex: 0xf97316
  },
  HIGH: {
    level: 'HIGH',
    label: 'ถี่มาก',
    rangeLabel: '5+ ครั้ง',
    minCount: 5,
    fillHex: '#fee2e2',
    strokeHex: '#991b1b',
    textHex: '#7f1d1d',
    pillBgHex: '#991b1b',
    pillTextHex: '#ffffff',
    badgeClass: 'bg-red-100 text-red-950 border border-red-700',
    barClass: 'bg-[#991b1b]',
    threeBodyHex: 0xfca5a5,
    threeRoofHex: 0x991b1b,
    threePillarHex: 0xb91c1c
  }
};

export function classifyHeatmapTier(count: number): HeatmapTierMeta {
  if (count >= 5) return HEATMAP_TIERS.HIGH;
  if (count >= 3) return HEATMAP_TIERS.MEDIUM;
  if (count >= 1) return HEATMAP_TIERS.LOW;
  return HEATMAP_TIERS.NONE;
}

function parseCalendarDayUtcMs(isoDateOrTimestamp: string): number {
  const day = String(isoDateOrTimestamp || '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return Number.NaN;
  return Date.parse(`${day}T00:00:00Z`);
}

export function filterRepairsForHeatmap(
  repairs: RepairTicket[],
  options: {
    timeRange?: HeatmapTimeRange;
    category?: string;
    referenceDate?: string;
  } = {}
): RepairTicket[] {
  const timeRange = options.timeRange ?? 'ALL';
  const category = options.category ?? 'ALL';
  const refDate = options.referenceDate ?? REFERENCE_DATE;
  const maxDays = HEATMAP_TIME_RANGE_OPTIONS.find((opt) => opt.value === timeRange)?.days ?? null;
  const refMs = parseCalendarDayUtcMs(refDate);

  return repairs.filter((ticket) => {
    if (category !== 'ALL' && ticket.category !== category) {
      return false;
    }
    if (maxDays === null || Number.isNaN(refMs)) {
      return true;
    }
    const createdMs = parseCalendarDayUtcMs(ticket.createdAt);
    if (Number.isNaN(createdMs)) return false;
    const diffDays = Math.round((refMs - createdMs) / 86_400_000);
    return diffDays >= 0 && diffDays <= maxDays;
  });
}

function buildCategoryBreakdown(tickets: RepairTicket[]): HeatmapCategoryCount[] {
  const total = tickets.length;
  if (total === 0) return [];
  const counts = new Map<string, { count: number; openCount: number }>();
  for (const ticket of tickets) {
    const cur = counts.get(ticket.category) ?? { count: 0, openCount: 0 };
    cur.count += 1;
    if (ticket.status !== 'COMPLETED') cur.openCount += 1;
    counts.set(ticket.category, cur);
  }
  return Array.from(counts.entries())
    .map(([category, info]) => ({
      category,
      count: info.count,
      openCount: info.openCount,
      sharePct: Math.round((info.count / total) * 100)
    }))
    .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category, 'th'));
}

export function computeUnitRepairFrequencies(
  units: HousingUnit[],
  repairs: RepairTicket[],
  options: {
    timeRange?: HeatmapTimeRange;
    category?: string;
    referenceDate?: string;
  } = {}
): Record<string, UnitRepairFrequencyStat> {
  const filtered = filterRepairsForHeatmap(repairs, options);
  const byUnit = new Map<string, RepairTicket[]>();
  for (const ticket of filtered) {
    const list = byUnit.get(ticket.unitId) ?? [];
    list.push(ticket);
    byUnit.set(ticket.unitId, list);
  }

  const result: Record<string, UnitRepairFrequencyStat> = {};
  for (const u of units) {
    const unitTickets = (byUnit.get(u.id) ?? [])
      .slice()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const count = unitTickets.length;
    const openCount = unitTickets.filter((t) => t.status !== 'COMPLETED').length;
    const completedCount = count - openCount;
    const hazardCount = unitTickets.filter((t) => t.urgency === 'HAZARDOUS').length;
    const urgentCount = unitTickets.filter((t) => t.urgency === 'URGENT').length;
    const categoryBreakdown = buildCategoryBreakdown(unitTickets);

    result[u.id] = {
      unitId: u.id,
      count,
      openCount,
      completedCount,
      hazardCount,
      urgentCount,
      tier: classifyHeatmapTier(count),
      topCategory: categoryBreakdown[0]?.category ?? null,
      categoryBreakdown,
      latestRepairDate: unitTickets[0]?.createdAt ?? null,
      tickets: unitTickets
    };
  }
  return result;
}

export function computeBuildingRepairSummary(
  units: HousingUnit[],
  repairs: RepairTicket[],
  options: {
    timeRange?: HeatmapTimeRange;
    category?: string;
    referenceDate?: string;
  } = {}
): BuildingRepairFrequencyStat[] {
  const unitStats = computeUnitRepairFrequencies(units, repairs, options);
  const grouped = new Map<
    string,
    {
      zoneLabel: string;
      units: HousingUnit[];
      tickets: RepairTicket[];
      highTierUnits: number;
      mediumTierUnits: number;
      maxUnitRepairs: number;
    }
  >();

  for (const u of units) {
    const stat = unitStats[u.id];
    const bucket = grouped.get(u.building) ?? {
      zoneLabel: u.zone,
      units: [],
      tickets: [],
      highTierUnits: 0,
      mediumTierUnits: 0,
      maxUnitRepairs: 0
    };
    bucket.units.push(u);
    if (stat) {
      bucket.tickets.push(...stat.tickets);
      if (stat.tier.level === 'HIGH') bucket.highTierUnits += 1;
      if (stat.tier.level === 'MEDIUM') bucket.mediumTierUnits += 1;
      if (stat.count > bucket.maxUnitRepairs) bucket.maxUnitRepairs = stat.count;
    }
    grouped.set(u.building, bucket);
  }

  return Array.from(grouped.entries())
    .map(([building, info]) => {
      const totalRepairs = info.tickets.length;
      const openRepairs = info.tickets.filter((t) => t.status !== 'COMPLETED').length;
      const avgRepairsPerUnit =
        info.units.length > 0 ? Math.round((totalRepairs / info.units.length) * 10) / 10 : 0;
      const breakdown = buildCategoryBreakdown(info.tickets);

      return {
        building,
        zoneLabel: info.zoneLabel,
        unitCount: info.units.length,
        totalRepairs,
        openRepairs,
        highTierUnits: info.highTierUnits,
        mediumTierUnits: info.mediumTierUnits,
        maxUnitRepairs: info.maxUnitRepairs,
        avgRepairsPerUnit,
        topCategory: breakdown[0]?.category ?? null,
        tier: classifyHeatmapTier(info.maxUnitRepairs)
      };
    })
    .sort((a, b) => b.totalRepairs - a.totalRepairs || a.building.localeCompare(b.building, 'th'));
}


export * from './repairAnalytics';
