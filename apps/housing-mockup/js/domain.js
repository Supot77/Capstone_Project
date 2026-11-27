/**
 * Pure domain rules for the SCG Thung Song Workforce Housing mockup.
 * Kept DOM-free so both the browser app and Node.js unit tests share one source of truth.
 */

export const ROLES = Object.freeze({
  ADMIN: 'ADMIN',
  RESIDENT: 'RESIDENT',
  VIEWER: 'VIEWER'
});

export const RESIDENT_DEMO_UNIT_ID = 'D1-203';
export const RESIDENT_DEMO_HOUSEHOLD_ID = 'HH-007';

const ROLE_VIEWS = Object.freeze({
  ADMIN: new Set([
    'hub',
    'map',
    'allocation',
    'master-data',
    'repair-submit',
    'repair-manage',
    'preventive'
  ]),
  RESIDENT: new Set([
    'hub',
    'my-housing',
    'repair-submit',
    'repair-manage'
  ]),
  VIEWER: new Set([
    'hub',
    'map',
    'master-data',
    'repair-manage',
    'preventive'
  ])
});

/**
 * Checks whether a role may navigate to a view.
 */
export function canAccessView(role, viewId) {
  const allowed = ROLE_VIEWS[role];
  return Boolean(allowed && allowed.has(viewId));
}

/**
 * Checks whether a role may modify data in administrative workflows.
 */
export function canMutate(role) {
  return role === ROLES.ADMIN;
}

/**
 * Calculates the next due date from an actual completion date (`YYYY-MM-DD`)
 * by adding `intervalMonths` and clamping to the target month's last day
 * (e.g., 2026-01-31 + 1 month -> 2026-02-28).
 */
export function calculateNextDueDate(completedIsoDate, intervalMonths) {
  const [yearStr, monthStr, dayStr] = String(completedIsoDate).slice(0, 10).split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    throw new Error(`Invalid ISO date: ${completedIsoDate}`);
  }

  const totalMonths = (year * 12 + (month - 1)) + Number(intervalMonths);
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonthIndex = totalMonths % 12; // 0..11
  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonthIndex + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, lastDayOfTargetMonth);

  const mm = String(targetMonthIndex + 1).padStart(2, '0');
  const dd = String(clampedDay).padStart(2, '0');
  return `${targetYear}-${mm}-${dd}`;
}

/**
 * Guards against recording duplicate completion for the same inspection on the same date.
 */
export function isDuplicateInspectionCompletion(inspection, completedIsoDate) {
  if (!inspection || !completedIsoDate) return false;
  return String(inspection.lastCompletedDate).slice(0, 10) === String(completedIsoDate).slice(0, 10);
}

/**
 * Computes overdue / due-soon / normal status against a reference ISO date.
 */
export function getInspectionDueStatus(nextDueDate, referenceIsoDate = '2026-11-24') {
  const dueMs = Date.parse(`${String(nextDueDate).slice(0, 10)}T00:00:00Z`);
  const refMs = Date.parse(`${String(referenceIsoDate).slice(0, 10)}T00:00:00Z`);
  const diffDays = Math.round((dueMs - refMs) / 86400000);
  if (diffDays < 0) return 'OVERDUE';
  if (diffDays <= 7) return 'DUE_SOON';
  return 'OK';
}

const URGENCY_RANK = Object.freeze({
  HAZARDOUS: 0,
  URGENT: 1,
  NORMAL: 2
});

/**
 * Sorts repairs so open hazardous requests always appear at the top.
 */
export function sortRepairsByPriority(repairs) {
  return [...repairs].sort((a, b) => {
    const aDone = a.status === 'COMPLETED' ? 1 : 0;
    const bDone = b.status === 'COMPLETED' ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;

    const uDiff = (URGENCY_RANK[a.urgency] ?? 9) - (URGENCY_RANK[b.urgency] ?? 9);
    if (uDiff !== 0) return uDiff;

    return String(b.createdAt).localeCompare(String(a.createdAt));
  });
}

/**
 * Enforces mandatory hold reason when transitioning a repair request to ON_HOLD.
 */
export function validateRepairTransition(nextStatus, holdReason = '') {
  const validStatuses = ['RECEIVED', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED'];
  if (!validStatuses.includes(nextStatus)) {
    return { ok: false, error: 'สถานะงานซ่อมไม่ถูกต้อง' };
  }
  if (nextStatus === 'ON_HOLD' && !String(holdReason).trim()) {
    return { ok: false, error: 'กรุณาระบุเหตุผลเมื่อปรับสถานะเป็น "รอดำเนินการ"' };
  }
  return { ok: true };
}

/**
 * Aggregates current housing usage by originDepartment (rights owner) vs currentDepartment.
 */
export function computeDepartmentUsage(units, households, departments) {
  const unitMap = new Map(units.map((u) => [u.id, u]));
  const summary = {};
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

/**
 * Validates all hard constraints in a single confirmation transaction,
 * including simulated concurrent booking detection.
 */
export function validateAllocationTransaction({
  unit,
  household,
  usage,
  departmentQuota,
  simulateConflict = false
}) {
  if (simulateConflict) {
    return {
      ok: false,
      reason: 'ข้อมูลห้องพักมีการเปลี่ยนแปลงโดยเจ้าหน้าที่ท่านอื่นก่อนหน้า ระบบยกเลิกการบันทึกเพื่อกันการจองซ้อน กรุณาคำนวณทางเลือกใหม่อีกครั้ง'
    };
  }
  if (!unit) {
    return { ok: false, reason: 'ไม่พบข้อมูลบ้านพักหรือห้องพักที่เลือก' };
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

function scoreUnitForRequest({ unit, request, householdsByUnit, compatibilityMatrix, clustersById }) {
  let weightedSum = 0;
  let totalWeight = 0;
  let minNeighborScore = 10;
  const neighborDetails = [];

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

    const compatWord = pairScore >= 5 ? 'เข้ากันได้ดีมาก' : pairScore >= 0 ? 'อยู่ร่วมกันได้ปกติ' : 'ควรหลีกเลี่ยงเพราะช่วงเวลาพักผ่อนต่างกัน';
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

/**
 * Generates up to 3 explainable allocation options for a pending request,
 * or returns exact constraint conflict diagnostics when no unit is feasible.
 */
export function buildAllocationOptions({
  request,
  units,
  households,
  quotas,
  clusters,
  compatibilityMatrix
}) {
  const usageMap = computeDepartmentUsage(units, households, quotas);
  const deptQuota = quotas.find((d) => d.code === request.originDepartment);
  const deptUsage = usageMap[request.originDepartment];
  const householdsByUnit = new Map(households.map((h) => [h.unitId, h]));
  const clustersById = new Map((clusters || []).map((c) => [c.id, c]));

  const desiredUnits = units.filter((u) => !request.requestedType || u.type === request.requestedType);
  const vacantUnits = desiredUnits.filter((u) => u.occupancyStatus === 'VACANT');

  const candidates = [];
  const blockerReasons = new Set();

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

  // Pick up to 3 distinct strategies so the administrator sees meaningful trade-offs
  const byCompatibility = [...candidates].sort(
    (a, b) => b.compatibilityPct - a.compatibilityPct || a.unit.distanceMeters - b.unit.distanceMeters
  );
  const byMinimalDisruption = [...candidates].sort(
    (a, b) => b.minNeighborScore - a.minNeighborScore || b.overallScore - a.overallScore
  );
  const byCommute = [...candidates].sort(
    (a, b) => a.unit.distanceMeters - b.unit.distanceMeters || b.compatibilityPct - a.compatibilityPct
  );

  const pickedIds = new Set();
  const pickDistinct = (list) => {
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

  // Deduplicate if fewer than 3 vacant candidates exist
  const uniqueOptions = [];
  const seenUnits = new Set();
  for (const s of strategies) {
    if (seenUnits.has(s.candidate.unit.id) && candidates.length < 3) continue;
    seenUnits.add(s.candidate.unit.id);
    const { unit, compatibilityPct, commuteScore, overallScore, neighborDetails } = s.candidate;
    const quotaRemaining = unit.type === 'HOUSE'
      ? `${deptQuota.houseQuota - deptUsage.usedHouses} หลัง`
      : `${deptQuota.dormQuota - deptUsage.usedDormRooms} ห้อง`;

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

  // Compute shift commute fairness gap from actual households & units in current dataset
  const unitById = new Map(units.map((u) => [u.id, u]));
  const shiftScores = { DAY: [], OTHER: [] };
  for (const hh of households) {
    const u = unitById.get(hh.unitId);
    if (!u) continue;
    const score = Math.max(0, Math.min(100, Math.round(100 - ((u.distanceMeters - 200) / 350) * 40)));
    if (hh.shift === 'DAY') shiftScores.DAY.push(score);
    else shiftScores.OTHER.push(score);
  }
  const avg = (arr) => (arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 80);
  const gapPct = Number(Math.abs(avg(shiftScores.DAY) - avg(shiftScores.OTHER)).toFixed(1));
  const bestScore = uniqueOptions[0]?.overallScore ?? 80;
  const fairnessSummary = {
    maxDepartmentGapPct: gapPct,
    isWithinTarget: gapPct <= 10,
    shiftBalanceNote: `ความต่างคะแนนระยะทางเฉลี่ยระหว่างกะเช้ากับกะดึก/หมุนเวียนอยู่ที่ ${gapPct}% จากข้อมูลตัวอย่างปัจจุบัน (${gapPct <= 10 ? 'อยู่ในเกณฑ์จำลองไม่เกิน 10%' : 'ควรพิจารณากระจายห้องใกล้โรงงานเพิ่ม'})`,
    bestScore
  };

  return {
    feasible: true,
    options: uniqueOptions,
    reasons: [],
    fairnessSummary
  };
}

/**
 * Generates deterministic idempotency key for email alerts and daily digests.
 */
export function buildIdempotencyKey(eventType, refId, isoDate) {
  return `${eventType}:${refId}:${String(isoDate).slice(0, 10)}`;
}
