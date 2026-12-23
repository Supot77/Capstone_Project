import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  REFERENCE_DATE,
  ROLES,
  USER_ACCOUNTS,
  buildIdempotencyKey,
  calculateNextDueDate,
  canApproveHousingRequests,
  canMutate,
  computeDepartmentUsage,
  deriveClusterId,
  isDuplicateInspectionCompletion,
  validateAllocationTransaction,
  validateExitTransition,
  validateRepairTransition
} from '../domain/housingRules';
import type {
  DepartmentQuota,
  EmailLog,
  ExitType,
  Gender,
  GenderPolicy,
  Household,
  HousingDataset,
  HousingRequest,
  HousingRequestType,
  HousingUnit,
  InspectionItem,
  LifestyleCluster,
  MaintenanceStatus,
  OccupancyLogEntry,
  PendingRequest,
  PositionLevel,
  RepairAiOriginal,
  RepairStatus,
  RepairTicket,
  RepairUrgency,
  Role,
  ShiftType,
  SystemPolicies,
  UnitAdjacency,
  UnitType,
  UserAccount
} from '../domain/types';

const DATA_STORAGE_KEY = 'scg_housing_portal_data_v3';
const SESSION_STORAGE_KEY = 'scg_housing_portal_session_v2';

export interface ToastMessage {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'warning' | 'info';
}

interface CheckInPayload {
  unitId: string;
  residentName: string;
  employeeId?: string;
  gender: Gender;
  positionLevel?: PositionLevel;
  originDepartment: string;
  householdSize: number;
  shift: ShiftType;
  checkInDate: string;
  hasYoungChildren?: boolean;
  hasPets?: boolean;
}

interface ExitHouseholdPayload {
  householdId: string;
  exitType: ExitType;
  reason: string;
  postExitUnitCondition: 'VACANT_READY' | 'MAJOR_REPAIR';
  maintenanceNote?: string;
}

interface SubmitHousingRequestPayload {
  requestType: HousingRequestType;
  applicantName: string;
  employeeId: string;
  householdId?: string | null;
  gender: Gender;
  positionLevel: PositionLevel;
  originDepartment: string;
  currentDepartment?: string;
  shift: ShiftType;
  householdSize: number;
  hasYoungChildren: boolean;
  hasPets: boolean;
  requestedType: UnitType;
  currentUnitId?: string | null;
  targetPreference: string;
  reason: string;
  autoSendToQueue?: boolean;
}

interface RegisterUnitPayload {
  id: string;
  type: UnitType;
  building: string;
  zone: string;
  floor: number;
  capacity: number;
  distanceMeters: number;
  petsAllowed: boolean;
  genderPolicy: GenderPolicy;
  dedicatedDepartment?: string | null;
  leftRightNeighborIds: string[];
  upDownNeighborId?: string;
}

interface SubmitRepairPayload {
  unitId: string;
  reporterName: string;
  category: string;
  locationInUnit: string;
  urgency: RepairUrgency;
  summary: string;
  rawText: string;
  maskedText: string;
  aiOriginal: RepairAiOriginal | null;
  userEdited: boolean;
  isFallbackManual: boolean;
}

interface HousingContextValue {
  data: HousingDataset | null;
  loading: boolean;
  loadError: string | null;
  currentUser: UserAccount | null;
  referenceDate: string;
  toast: ToastMessage | null;
  dismissToast: () => void;
  showToast: (message: string, tone?: ToastMessage['tone']) => void;
  loginAsRole: (role: Role) => UserAccount;
  logout: () => void;
  resetDemo: () => Promise<void>;
  toggleResidentSelfServicePolicy: (allowed?: boolean) => void;
  submitHousingRequest: (
    payload: SubmitHousingRequestPayload
  ) => { ok: true; request: HousingRequest } | { ok: false; error: string };
  sendHousingRequestToAllocation: (
    housingRequestId: string
  ) => { ok: true; pendingRequestId: string } | { ok: false; error: string };
  approveRenewalRequest: (
    housingRequestId: string,
    note?: string
  ) => { ok: true; nextRenewalDate: string } | { ok: false; error: string };
  rejectHousingRequest: (
    housingRequestId: string,
    reason: string
  ) => { ok: true } | { ok: false; error: string };
  confirmAllocation: (
    requestId: string,
    unitId: string,
    simulateConflict?: boolean
  ) => { ok: true; unitId: string; householdId: string } | { ok: false; reason: string };
  submitRepair: (
    payload: SubmitRepairPayload
  ) => { ok: true; repair: RepairTicket; emailTriggered: boolean } | { ok: false; error: string };
  updateRepairStatus: (
    repairId: string,
    nextStatus: RepairStatus,
    holdReason?: string,
    note?: string
  ) => { ok: true } | { ok: false; error: string };
  setUnitMaintenanceStatus: (
    unitId: string,
    nextStatus: MaintenanceStatus,
    note?: string
  ) => { ok: true } | { ok: false; error: string };
  completeInspection: (
    inspectionId: string,
    completedIsoDate: string,
    note?: string
  ) => { ok: true; nextDueDate: string } | { ok: false; error: string };
  adjustInspectionDueDate: (
    inspectionId: string,
    newDueDate: string,
    reason: string
  ) => { ok: true } | { ok: false; error: string };
  checkInHousehold: (payload: CheckInPayload) => { ok: true } | { ok: false; error: string };
  exitHousehold: (
    payload: ExitHouseholdPayload
  ) => { ok: true; unitId: string; exitType: ExitType } | { ok: false; error: string };
  transferDepartment: (
    householdId: string,
    newCurrentDepartment: string,
    reason: string
  ) => { ok: true } | { ok: false; error: string };
  registerNewUnit: (
    payload: RegisterUnitPayload
  ) => { ok: true; unit: HousingUnit } | { ok: false; error: string };
}

const HousingContext = createContext<HousingContextValue | null>(null);

function buildInitialUnitLogs(units: HousingUnit[], households: Household[]): Record<string, OccupancyLogEntry[]> {
  const logs: Record<string, OccupancyLogEntry[]> = {};
  for (const u of units) logs[u.id] = [];
  for (const h of households) {
    if (!logs[h.unitId]) logs[h.unitId] = [];
    for (const entry of h.history || []) {
      logs[h.unitId].push({
        ...entry,
        residentName: h.residentName,
        employeeId: h.employeeId,
        originDepartment: h.originDepartment
      });
    }
  }
  return logs;
}

function syncUnitMaintenance(units: HousingUnit[], repairs: RepairTicket[], unitId: string): HousingUnit[] {
  return units.map((u) => {
    if (u.id !== unitId) return u;
    if (u.maintenanceStatus === 'MAJOR_REPAIR') return u;

    const openRepairs = repairs.filter((r) => r.unitId === unitId && r.status !== 'COMPLETED');
    if (openRepairs.some((r) => r.urgency === 'HAZARDOUS')) {
      return {
        ...u,
        maintenanceStatus: 'HAZARDOUS',
        maintenanceNote: openRepairs.find((r) => r.urgency === 'HAZARDOUS')?.summary || ''
      };
    }
    if (openRepairs.some((r) => r.urgency === 'URGENT')) {
      return {
        ...u,
        maintenanceStatus: 'URGENT',
        maintenanceNote: openRepairs.find((r) => r.urgency === 'URGENT')?.summary || ''
      };
    }
    if (openRepairs.length > 0) {
      return {
        ...u,
        maintenanceStatus: 'MINOR_REPAIR',
        maintenanceNote: openRepairs[0].summary
      };
    }
    return {
      ...u,
      maintenanceStatus: 'NORMAL',
      maintenanceNote: ''
    };
  });
}

function computeSvgCoordinatesForNewUnit(units: HousingUnit[], unitType: UnitType, building: string): {
  x: number;
  y: number;
  w: number;
  h: number;
} {
  // Place newly registered units cleanly along a dedicated expansion band below the fixed layout (y >= 400)
  // or next to matching wings when space allows
  const extraUnits = units.filter((u) => u.svg.y >= 390);
  const col = extraUnits.length % 5;
  const row = Math.floor(extraUnits.length / 5);
  return {
    x: 28 + col * 190,
    y: 420 + row * 78,
    w: unitType === 'HOUSE' ? 166 : 172,
    h: building ? 62 : 62
  };
}

async function fetchFixtures(): Promise<HousingDataset> {
  const get = async <T,>(path: string): Promise<T> => {
    const res = await fetch(path, { cache: 'no-store' });
    if (!res.ok) throw new Error(`โหลดไฟล์ข้อมูลไม่สำเร็จ: ${path} (${res.status})`);
    return res.json() as Promise<T>;
  };

  const [units, hhData, quotasData, repairs, inspections, emails] = await Promise.all([
    get<HousingUnit[]>('./data/units.json'),
    get<{
      clusters: LifestyleCluster[];
      compatibilityMatrix: Record<string, Record<string, number>>;
      households: Household[];
      pendingRequests: PendingRequest[];
      housingRequests?: HousingRequest[];
      policies?: SystemPolicies;
    }>('./data/households.json'),
    get<{ departments: DepartmentQuota[] }>('./data/quotas.json'),
    get<RepairTicket[]>('./data/repairs.json'),
    get<InspectionItem[]>('./data/inspections.json'),
    get<EmailLog[]>('./data/emails.json')
  ]);

  return {
    units,
    clusters: hhData.clusters,
    compatibilityMatrix: hhData.compatibilityMatrix,
    households: hhData.households,
    pendingRequests: hhData.pendingRequests,
    housingRequests: hhData.housingRequests ?? [],
    departments: quotasData.departments,
    repairs,
    inspections,
    emails,
    unitLogs: buildInitialUnitLogs(units, hhData.households),
    policies: hhData.policies ?? { allowResidentSelfServiceRequests: true }
  };
}

function loadSavedSession(): UserAccount | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const role = JSON.parse(raw) as Role;
    return USER_ACCOUNTS[role] ?? null;
  } catch {
    return null;
  }
}

export const HousingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<HousingDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() => loadSavedSession());
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const persistData = useCallback((next: HousingDataset) => {
    setData(next);
    try {
      localStorage.setItem(DATA_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  }, []);

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const saved = localStorage.getItem(DATA_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as HousingDataset;
          if (parsed?.units && parsed?.households && parsed?.departments && parsed?.housingRequests) {
            if (!parsed.unitLogs) {
              parsed.unitLogs = buildInitialUnitLogs(parsed.units, parsed.households);
            }
            if (!parsed.policies) {
              parsed.policies = { allowResidentSelfServiceRequests: true };
            }
            if (active) {
              setData(parsed);
              setLoading(false);
              return;
            }
          }
        }
      } catch {
        localStorage.removeItem(DATA_STORAGE_KEY);
      }

      try {
        const fresh = await fetchFixtures();
        if (active) {
          persistData(fresh);
          setLoading(false);
        }
      } catch (err) {
        if (active) {
          setLoadError(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลได้');
          setLoading(false);
        }
      }
    };
    init();
    return () => {
      active = false;
    };
  }, [persistData]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = useCallback((message: string, tone: ToastMessage['tone'] = 'info') => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  const loginAsRole = useCallback((role: Role): UserAccount => {
    const acc = USER_ACCOUNTS[role];
    setCurrentUser(acc);
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(role));
    return acc;
  }, []);

  const logout = useCallback(() => {
    setCurrentUser(null);
    localStorage.removeItem(SESSION_STORAGE_KEY);
  }, []);

  const resetDemo = useCallback(async () => {
    localStorage.removeItem(DATA_STORAGE_KEY);
    const fresh = await fetchFixtures();
    persistData(fresh);
  }, [persistData]);

  const toggleResidentSelfServicePolicy = useCallback(
    (allowed?: boolean) => {
      if (!data) return;
      const nextVal = allowed !== undefined ? allowed : !data.policies.allowResidentSelfServiceRequests;
      persistData({
        ...data,
        policies: {
          ...data.policies,
          allowResidentSelfServiceRequests: nextVal
        }
      });
      showToast(
        nextVal
          ? 'ปรับนโยบายจำลอง: เปิดให้พนักงานยื่นคำร้องเข้าพัก/ย้าย/พักต่อด้วยตนเองได้'
          : 'ปรับนโยบายจำลอง: ให้ผู้ดูแลบ้านพักเป็นผู้รับเรื่องและบันทึกคำร้องแทนเท่านั้น',
        'info'
      );
    },
    [data, persistData, showToast]
  );

  const submitHousingRequest = useCallback(
    (payload: SubmitHousingRequestPayload) => {
      if (!data || !currentUser || currentUser.role === ROLES.VIEWER) {
        return { ok: false as const, error: 'บทบาทปัจจุบันไม่มีสิทธิ์ยื่นคำร้องที่พัก' };
      }
      if (currentUser.role === ROLES.RESIDENT && !data.policies.allowResidentSelfServiceRequests) {
        return {
          ok: false as const,
          error: 'นโยบายปัจจุบันกำหนดให้ผู้ดูแลบ้านพักเป็นผู้รับเรื่องและบันทึกคำร้องแทนเท่านั้น'
        };
      }
      if (!payload.applicantName.trim() || !payload.employeeId.trim()) {
        return { ok: false as const, error: 'กรุณาระบุชื่อ-นามสกุลและรหัสพนักงาน' };
      }
      if (payload.requestType === 'TRANSFER' && !payload.reason.trim()) {
        return { ok: false as const, error: 'กรุณาระบุเหตุผลการขอย้ายห้อง / เปลี่ยนบ้านพัก' };
      }
      if (!payload.reason.trim()) {
        return { ok: false as const, error: 'กรุณาระบุเหตุผลหรือรายละเอียดคำร้อง' };
      }

      const duplicateOpen = data.housingRequests.find(
        (r) =>
          r.employeeId.toUpperCase() === payload.employeeId.trim().toUpperCase() &&
          r.requestType === payload.requestType &&
          (r.status === 'PENDING_REVIEW' || r.status === 'IN_ALLOCATION_QUEUE')
      );
      if (duplicateOpen) {
        return {
          ok: false as const,
          error: `มีคำร้องประเภทเดียวกัน (${duplicateOpen.id}) กำลังรอพิจารณาอยู่ในระบบแล้ว`
        };
      }

      const nextNum = data.housingRequests.length + 1;
      const newReqId = `HRQ-${String(nextNum).padStart(2, '0')}`;
      const clusterId = deriveClusterId({
        hasPets: payload.hasPets,
        hasYoungChildren: payload.hasYoungChildren,
        shift: payload.shift
      });

      const canAutoQueue =
        Boolean(payload.autoSendToQueue) &&
        currentUser.role === ROLES.ADMIN &&
        (payload.requestType === 'NEW' || payload.requestType === 'TRANSFER');

      let nextPending = data.pendingRequests;
      if (canAutoQueue) {
        const pendingId = `REQ-${String(data.pendingRequests.length + 1).padStart(2, '0')}`;
        const pendingItem: PendingRequest = {
          id: pendingId,
          requestType: payload.requestType,
          housingRequestId: newReqId,
          applicantName: payload.applicantName.trim(),
          employeeId: payload.employeeId.trim().toUpperCase(),
          gender: payload.gender,
          positionLevel: payload.positionLevel,
          originDepartment: payload.originDepartment,
          currentDepartment: payload.currentDepartment || payload.originDepartment,
          shift: payload.shift,
          householdSize: Math.max(1, Number(payload.householdSize) || 1),
          hasYoungChildren: payload.hasYoungChildren,
          hasPets: payload.hasPets,
          requestedType: payload.requestedType,
          lifestyleClusterId: clusterId,
          preference: payload.targetPreference.trim() || payload.reason.trim(),
          reason: payload.reason.trim(),
          submittedAt: REFERENCE_DATE,
          isRelocation: payload.requestType === 'TRANSFER',
          currentUnitId: payload.currentUnitId ?? null
        };
        nextPending = [pendingItem, ...data.pendingRequests];
      }

      const newReq: HousingRequest = {
        id: newReqId,
        requestType: payload.requestType,
        status: canAutoQueue ? 'IN_ALLOCATION_QUEUE' : 'PENDING_REVIEW',
        applicantName: payload.applicantName.trim(),
        employeeId: payload.employeeId.trim().toUpperCase(),
        householdId: payload.householdId ?? null,
        gender: payload.gender,
        positionLevel: payload.positionLevel,
        originDepartment: payload.originDepartment,
        currentDepartment: payload.currentDepartment || payload.originDepartment,
        shift: payload.shift,
        householdSize: Math.max(1, Number(payload.householdSize) || 1),
        hasYoungChildren: payload.hasYoungChildren,
        hasPets: payload.hasPets,
        requestedType: payload.requestedType,
        lifestyleClusterId: clusterId,
        currentUnitId: payload.currentUnitId ?? null,
        targetPreference: payload.targetPreference.trim() || payload.reason.trim(),
        reason: payload.reason.trim(),
        submittedAt: REFERENCE_DATE,
        submittedByRole: currentUser.role === ROLES.ADMIN ? 'ADMIN' : 'RESIDENT',
        decisionNote: canAutoQueue ? 'ผู้ดูแลรับเรื่องและส่งเข้าคิวจัดสรรทันที' : undefined
      };

      persistData({
        ...data,
        housingRequests: [newReq, ...data.housingRequests],
        pendingRequests: nextPending
      });

      return { ok: true as const, request: newReq };
    },
    [data, currentUser, persistData]
  );

  const sendHousingRequestToAllocation = useCallback(
    (housingRequestId: string) => {
      if (!data || !currentUser || !canApproveHousingRequests(currentUser.role)) {
        return { ok: false as const, error: 'ไม่มีสิทธิ์ส่งคำร้องเข้าคิวจัดสรร' };
      }
      const req = data.housingRequests.find((r) => r.id === housingRequestId);
      if (!req) return { ok: false as const, error: 'ไม่พบคำร้องที่ระบุ' };
      if (req.requestType === 'RENEWAL') {
        return { ok: false as const, error: 'คำร้องยืนยันพักต่อไม่เข้าคิวจัดสรรห้องใหม่ ให้กดอนุมัติพักต่อโดยตรง' };
      }
      if (req.status !== 'PENDING_REVIEW') {
        return { ok: false as const, error: 'คำร้องนี้ถูกดำเนินการไปแล้ว' };
      }

      const pendingId = `REQ-${String(data.pendingRequests.length + 1).padStart(2, '0')}`;
      const newPendingItem: PendingRequest = {
        id: pendingId,
        requestType: req.requestType,
        housingRequestId: req.id,
        applicantName: req.applicantName,
        employeeId: req.employeeId,
        gender: req.gender,
        positionLevel: req.positionLevel,
        originDepartment: req.originDepartment,
        currentDepartment: req.currentDepartment,
        shift: req.shift,
        householdSize: req.householdSize,
        hasYoungChildren: req.hasYoungChildren,
        hasPets: req.hasPets,
        requestedType: req.requestedType,
        lifestyleClusterId: req.lifestyleClusterId,
        preference: req.targetPreference,
        reason: req.reason,
        submittedAt: req.submittedAt,
        isRelocation: req.requestType === 'TRANSFER',
        currentUnitId: req.currentUnitId
      };

      const nextHousingReqs = data.housingRequests.map((r) =>
        r.id !== housingRequestId
          ? r
          : {
              ...r,
              status: 'IN_ALLOCATION_QUEUE' as const,
              decisionAt: REFERENCE_DATE,
              decisionBy: currentUser.fullName,
              decisionNote: 'ผู้ดูแลตรวจสิทธิ์ผ่านและส่งเข้าคิวหาห้องให้แล้ว'
            }
      );

      persistData({
        ...data,
        housingRequests: nextHousingReqs,
        pendingRequests: [newPendingItem, ...data.pendingRequests]
      });
      return { ok: true as const, pendingRequestId: pendingId };
    },
    [data, currentUser, persistData]
  );

  const approveRenewalRequest = useCallback(
    (housingRequestId: string, note = '') => {
      if (!data || !currentUser || !canApproveHousingRequests(currentUser.role)) {
        return { ok: false as const, error: 'ไม่มีสิทธิ์อนุมัติคำร้องยืนยันพักต่อ' };
      }
      const req = data.housingRequests.find((r) => r.id === housingRequestId);
      if (!req) return { ok: false as const, error: 'ไม่พบคำร้องที่ระบุ' };
      if (req.requestType !== 'RENEWAL') {
        return { ok: false as const, error: 'คำร้องนี้ไม่ใช่ประเภทการยืนยันพักต่อ' };
      }

      const targetHh = data.households.find(
        (h) =>
          (req.householdId && h.id === req.householdId) ||
          h.employeeId.toUpperCase() === req.employeeId.toUpperCase()
      );
      if (!targetHh) {
        return { ok: false as const, error: 'ไม่พบข้อมูลครัวเรือนปัจจุบันสำหรับต่ออายุสิทธิ์' };
      }

      const unit = data.units.find((u) => u.id === targetHh.unitId);
      if (unit && req.householdSize > unit.capacity) {
        return {
          ok: false as const,
          error: `จำนวนสมาชิกใหม่ (${req.householdSize} คน) เกินความจุของห้อง ${unit.id} (รับได้ ${unit.capacity} คน) แนะนำให้ส่งคำร้องขอย้ายบ้านแทน`
        };
      }

      const nextRenewalDate = calculateNextDueDate(REFERENCE_DATE, 12);
      const logEntry: OccupancyLogEntry = {
        action: 'ยืนยันพักต่อประจำปี',
        unitId: targetHh.unitId,
        date: REFERENCE_DATE,
        note: `${note.trim() || 'อนุมัติพักต่อประจำปี'} — อัปเดตกะ/ครัวเรือนและขยายสิทธิ์ถึง ${nextRenewalDate}`,
        residentName: targetHh.residentName,
        employeeId: targetHh.employeeId,
        originDepartment: targetHh.originDepartment
      };

      const nextHouseholds = data.households.map((h) =>
        h.id !== targetHh.id
          ? h
          : {
              ...h,
              shift: req.shift,
              householdSize: req.householdSize,
              hasYoungChildren: req.hasYoungChildren,
              hasPets: req.hasPets,
              lifestyleClusterId: req.lifestyleClusterId,
              preference: req.targetPreference || h.preference,
              lastRenewalDate: REFERENCE_DATE,
              nextRenewalDate,
              history: [...h.history, logEntry]
            }
      );

      const nextHousingReqs = data.housingRequests.map((r) =>
        r.id !== housingRequestId
          ? r
          : {
              ...r,
              status: 'APPROVED' as const,
              decisionAt: REFERENCE_DATE,
              decisionBy: currentUser.fullName,
              decisionNote: note.trim() || `อนุมัติพักต่อประจำปีถึง ${nextRenewalDate}`,
              assignedUnitId: targetHh.unitId
            }
      );

      const nextLogs = {
        ...data.unitLogs,
        [targetHh.unitId]: [...(data.unitLogs[targetHh.unitId] || []), logEntry]
      };

      persistData({
        ...data,
        households: nextHouseholds,
        housingRequests: nextHousingReqs,
        unitLogs: nextLogs
      });

      return { ok: true as const, nextRenewalDate };
    },
    [data, currentUser, persistData]
  );

  const rejectHousingRequest = useCallback(
    (housingRequestId: string, reason: string) => {
      if (!data || !currentUser || !canApproveHousingRequests(currentUser.role)) {
        return { ok: false as const, error: 'ไม่มีสิทธิ์ปฏิเสธคำร้องที่พัก' };
      }
      if (!reason.trim()) {
        return { ok: false as const, error: 'กรุณาระบุเหตุผลการไม่อนุมัติคำร้อง' };
      }
      const req = data.housingRequests.find((r) => r.id === housingRequestId);
      if (!req) return { ok: false as const, error: 'ไม่พบคำร้องที่ระบุ' };

      const nextHousingReqs = data.housingRequests.map((r) =>
        r.id !== housingRequestId
          ? r
          : {
              ...r,
              status: 'REJECTED' as const,
              decisionAt: REFERENCE_DATE,
              decisionBy: currentUser.fullName,
              decisionNote: reason.trim()
            }
      );

      const nextPending = data.pendingRequests.filter(
        (p) => p.housingRequestId !== housingRequestId && p.id !== housingRequestId
      );

      persistData({
        ...data,
        housingRequests: nextHousingReqs,
        pendingRequests: nextPending
      });

      return { ok: true as const };
    },
    [data, currentUser, persistData]
  );

  const confirmAllocation = useCallback(
    (requestId: string, unitId: string, simulateConflict = false) => {
      if (!data || !currentUser || !canApproveHousingRequests(currentUser.role)) {
        return { ok: false as const, reason: 'บทบาทปัจจุบันไม่มีสิทธิ์ยืนยันการจัดสรร' };
      }
      const req = data.pendingRequests.find((r) => r.id === requestId);
      const unit = data.units.find((u) => u.id === unitId);
      const deptQuota = data.departments.find((d) => d.code === req?.originDepartment);
      const usage = req
        ? computeDepartmentUsage(data.units, data.households, data.departments)[req.originDepartment]
        : undefined;
      const occupantsInUnit = unit ? data.households.filter((h) => h.unitId === unit.id) : [];
      const currentUnit = req?.currentUnitId
        ? data.units.find((u) => u.id === req.currentUnitId)
        : undefined;

      const validation = validateAllocationTransaction({
        unit,
        household: req,
        usage,
        departmentQuota: deptQuota,
        occupantsInUnit,
        currentUnit,
        simulateConflict
      });
      if (!validation.ok || !req || !unit) {
        return validation.ok ? { ok: false as const, reason: 'ข้อมูลไม่ครบถ้วน' } : validation;
      }

      let nextHouseholds: Household[];
      let resultingHhId: string;
      const nextLogs: Record<string, OccupancyLogEntry[]> = { ...data.unitLogs };

      const existingHh = req.isRelocation
        ? data.households.find(
            (h) =>
              h.employeeId.toUpperCase() === req.employeeId.toUpperCase() ||
              (req.currentUnitId && h.unitId === req.currentUnitId)
          )
        : undefined;

      if (existingHh) {
        resultingHhId = existingHh.id;
        const moveOutLog: OccupancyLogEntry = {
          action: 'ย้ายออก (โอนย้ายห้อง)',
          unitId: existingHh.unitId,
          date: REFERENCE_DATE,
          note: `ย้ายจาก ${existingHh.unitId} ไปยัง ${unit.id} — ${req.reason || 'อนุมัติคำร้องขอย้ายห้อง'}`,
          residentName: existingHh.residentName,
          employeeId: existingHh.employeeId,
          originDepartment: existingHh.originDepartment
        };
        const moveInLog: OccupancyLogEntry = {
          action: 'ย้ายเข้า (โอนย้ายห้อง)',
          unitId: unit.id,
          date: REFERENCE_DATE,
          note: `ย้ายมาจาก ${existingHh.unitId} หลังผู้ดูแลยืนยันการจัดสรรและตรวจสิทธิ์แล้ว`,
          residentName: existingHh.residentName,
          employeeId: existingHh.employeeId,
          originDepartment: existingHh.originDepartment
        };
        nextLogs[existingHh.unitId] = [...(nextLogs[existingHh.unitId] || []), moveOutLog];
        nextLogs[unit.id] = [...(nextLogs[unit.id] || []), moveInLog];

        nextHouseholds = data.households.map((h) =>
          h.id !== existingHh.id
            ? h
            : {
                ...h,
                unitId: unit.id,
                shift: req.shift,
                householdSize: req.householdSize,
                hasYoungChildren: req.hasYoungChildren,
                hasPets: req.hasPets,
                lifestyleClusterId: req.lifestyleClusterId,
                preference: req.preference,
                history: [...h.history, moveOutLog, moveInLog]
              }
        );
      } else {
        resultingHhId = `HH-${String(data.households.length + 1).padStart(3, '0')}`;
        const logEntry: OccupancyLogEntry = {
          action: 'เข้าพัก',
          unitId: unit.id,
          date: REFERENCE_DATE,
          note: 'ผู้ดูแลยืนยันการจัดสรรผ่านระบบแนะนำและตรวจสอบสิทธิ์ล่าสุดแล้ว',
          residentName: req.applicantName,
          employeeId: req.employeeId,
          originDepartment: req.originDepartment
        };
        nextLogs[unit.id] = [...(nextLogs[unit.id] || []), logEntry];
        nextHouseholds = [
          ...data.households,
          {
            id: resultingHhId,
            residentName: req.applicantName,
            employeeId: req.employeeId,
            gender: req.gender,
            positionLevel: req.positionLevel || 'OPERATOR',
            originDepartment: req.originDepartment,
            currentDepartment: req.currentDepartment,
            shift: req.shift,
            householdSize: req.householdSize,
            hasYoungChildren: req.hasYoungChildren,
            hasPets: req.hasPets,
            lifestyleClusterId: req.lifestyleClusterId,
            unitId: unit.id,
            checkInDate: REFERENCE_DATE,
            lastRenewalDate: REFERENCE_DATE,
            nextRenewalDate: calculateNextDueDate(REFERENCE_DATE, 12),
            preference: req.preference,
            history: [logEntry]
          }
        ];
      }

      // Sync unit occupancy statuses accurately (vacate old unit if nobody else remains there)
      const nextUnits = data.units.map((u) => {
        if (u.id === unit.id) return { ...u, occupancyStatus: 'OCCUPIED' as const };
        if (existingHh && u.id === existingHh.unitId) {
          const remaining = nextHouseholds.filter((h) => h.unitId === existingHh.unitId);
          return {
            ...u,
            occupancyStatus: remaining.length > 0 ? ('OCCUPIED' as const) : ('VACANT' as const)
          };
        }
        return u;
      });

      const nextPending = data.pendingRequests.filter((r) => r.id !== requestId);
      const nextHousingReqs = data.housingRequests.map((hr) =>
        (req.housingRequestId && hr.id === req.housingRequestId) || hr.id === req.id
          ? {
              ...hr,
              status: 'APPROVED' as const,
              decisionAt: REFERENCE_DATE,
              decisionBy: currentUser.fullName,
              decisionNote: `อนุมัติและจัดสรรเข้าพัก ${unit.id} เรียบร้อย`,
              assignedUnitId: unit.id
            }
          : hr
      );

      persistData({
        ...data,
        units: nextUnits,
        households: nextHouseholds,
        pendingRequests: nextPending,
        housingRequests: nextHousingReqs,
        unitLogs: nextLogs
      });
      return { ok: true as const, unitId: unit.id, householdId: resultingHhId };
    },
    [data, currentUser, persistData]
  );

  const submitRepair = useCallback(
    (payload: SubmitRepairPayload) => {
      if (!data || !currentUser || currentUser.role === ROLES.VIEWER) {
        return { ok: false as const, error: 'บทบาทปัจจุบันไม่มีสิทธิ์ส่งคำร้องแจ้งซ่อม' };
      }
      const unit = data.units.find((u) => u.id === payload.unitId);
      if (!unit) return { ok: false as const, error: 'ไม่พบหน่วยที่พักที่ระบุ' };

      const newId = `REP-${String(data.repairs.length + 1).padStart(3, '0')}`;
      const nowIso = `${REFERENCE_DATE}T${new Date().toTimeString().slice(0, 8)}`;

      const newRepair: RepairTicket = {
        id: newId,
        unitId: payload.unitId,
        reporterName: payload.reporterName,
        category: payload.category,
        locationInUnit: payload.locationInUnit,
        urgency: payload.urgency,
        status: 'RECEIVED',
        rawText: payload.rawText,
        maskedText: payload.maskedText,
        summary: payload.summary,
        aiOriginal: payload.aiOriginal,
        userEdited: payload.userEdited,
        isFallbackManual: payload.isFallbackManual,
        holdReason: '',
        createdAt: nowIso,
        history: [
          {
            status: 'RECEIVED',
            by: payload.reporterName,
            at: nowIso,
            note: payload.isFallbackManual
              ? 'ส่งคำร้องผ่านแบบฟอร์มกรอกเอง'
              : payload.urgency === 'HAZARDOUS'
                ? 'ยืนยันแจ้งเหตุอันตรายเร่งด่วน และส่งอีเมลเตือนผู้ดูแลทันที'
                : 'ส่งคำร้องแจ้งซ่อมเข้าระบบแล้ว'
          }
        ]
      };

      const nextRepairs = [newRepair, ...data.repairs];
      const nextUnits = syncUnitMaintenance(data.units, nextRepairs, unit.id);

      let emailTriggered = false;
      let nextEmails = data.emails;
      if (payload.urgency === 'HAZARDOUS') {
        const idempotencyKey = buildIdempotencyKey('HAZARDOUS_ALERT', newId, REFERENCE_DATE);
        if (!data.emails.some((e) => e.idempotencyKey === idempotencyKey)) {
          const newEmail: EmailLog = {
            id: `MAIL-${String(data.emails.length + 1).padStart(3, '0')}`,
            type: 'HAZARDOUS_ALERT',
            typeLabel: 'แจ้งเตือนเคสอันตรายทันที',
            recipient: 'housing-admin@scg-thungsong-demo.local',
            subject: `[ด่วนอันตราย] คำร้อง ${newId} ${unit.id}: ${payload.category} (${payload.locationInUnit})`,
            sentAt: nowIso,
            status: 'SENT',
            retryCount: 0,
            idempotencyKey,
            bodyLines: [
              'แจ้งเตือนคำร้องซ่อมระดับอันตรายเร่งด่วน (ส่งทันทีหลังผู้แจ้งยืนยัน)',
              `รหัสคำร้อง: ${newId} | ที่พัก: ${unit.id} (${unit.zone})`,
              `ประเภทปัญหา: ${payload.category} | ตำแหน่ง: ${payload.locationInUnit}`,
              `สรุปอาการ: ${payload.summary}`,
              'กรุณาเข้าตรวจสอบหน้างานและประสานหน่วยงานซ่อมบำรุงทันที'
            ]
          };
          nextEmails = [newEmail, ...data.emails];
          emailTriggered = true;
        }
      }

      persistData({
        ...data,
        units: nextUnits,
        repairs: nextRepairs,
        emails: nextEmails
      });
      return { ok: true as const, repair: newRepair, emailTriggered };
    },
    [data, currentUser, persistData]
  );

  const updateRepairStatus = useCallback(
    (repairId: string, nextStatus: RepairStatus, holdReason = '', note = '') => {
      if (!data || !currentUser || !canMutate(currentUser.role)) {
        return { ok: false as const, error: 'บทบาทปัจจุบันไม่มีสิทธิ์ปรับสถานะงานซ่อม' };
      }
      const validation = validateRepairTransition(nextStatus, holdReason);
      if (!validation.ok) return validation;

      const target = data.repairs.find((r) => r.id === repairId);
      if (!target) return { ok: false as const, error: 'ไม่พบคำร้องแจ้งซ่อม' };

      const nowIso = `${REFERENCE_DATE}T${new Date().toTimeString().slice(0, 8)}`;
      const nextRepairs = data.repairs.map((r) =>
        r.id !== repairId
          ? r
          : {
              ...r,
              status: nextStatus,
              holdReason: nextStatus === 'ON_HOLD' ? holdReason.trim() : '',
              history: [
                ...r.history,
                {
                  status: nextStatus,
                  by: currentUser.fullName,
                  at: nowIso,
                  note:
                    nextStatus === 'ON_HOLD'
                      ? `รอดำเนินการ: ${holdReason.trim()}`
                      : note.trim() || 'ปรับสถานะงานซ่อมในระบบ'
                }
              ]
            }
      );
      const nextUnits = syncUnitMaintenance(data.units, nextRepairs, target.unitId);
      persistData({ ...data, units: nextUnits, repairs: nextRepairs });
      return { ok: true as const };
    },
    [data, currentUser, persistData]
  );

  const setUnitMaintenanceStatus = useCallback(
    (unitId: string, nextStatus: MaintenanceStatus, note = '') => {
      if (!data || !currentUser || !canMutate(currentUser.role)) {
        return { ok: false as const, error: 'บทบาทปัจจุบันไม่มีสิทธิ์ปรับสถานะที่พัก' };
      }
      if (nextStatus === 'MAJOR_REPAIR' && !note.trim()) {
        return { ok: false as const, error: 'กรุณาระบุสาเหตุการตั้งเป็นชำรุดหนัก (งดจัดสรร)' };
      }
      let nextUnits = data.units.map((u) =>
        u.id === unitId ? { ...u, maintenanceStatus: nextStatus, maintenanceNote: note.trim() } : u
      );
      if (nextStatus !== 'MAJOR_REPAIR') {
        nextUnits = syncUnitMaintenance(nextUnits, data.repairs, unitId);
      }
      persistData({ ...data, units: nextUnits });
      return { ok: true as const };
    },
    [data, currentUser, persistData]
  );

  const completeInspection = useCallback(
    (inspectionId: string, completedIsoDate: string, note = '') => {
      if (!data || !currentUser || !canMutate(currentUser.role)) {
        return { ok: false as const, error: 'บทบาทปัจจุบันไม่มีสิทธิ์บันทึกรายการตรวจ' };
      }
      const item = data.inspections.find((i) => i.id === inspectionId);
      if (!item) return { ok: false as const, error: 'ไม่พบรายการตรวจ' };
      if (!completedIsoDate) return { ok: false as const, error: 'กรุณาระบุวันที่ตรวจเสร็จจริง' };
      if (isDuplicateInspectionCompletion(item, completedIsoDate)) {
        return {
          ok: false as const,
          error: `รายการ ${item.id} ถูกบันทึกปิดตรวจในวันที่ ${completedIsoDate} ไปแล้ว (ระบบป้องกันการสร้างกำหนดซ้ำ)`
        };
      }
      const nextDueDate = calculateNextDueDate(completedIsoDate, item.intervalMonths);
      const nextInspections = data.inspections.map((i) =>
        i.id === inspectionId
          ? {
              ...i,
              lastCompletedDate: completedIsoDate,
              nextDueDate,
              lastNote: note.trim() || 'ตรวจเสร็จตามรอบเรียบร้อย'
            }
          : i
      );
      persistData({ ...data, inspections: nextInspections });
      return { ok: true as const, nextDueDate };
    },
    [data, currentUser, persistData]
  );

  const adjustInspectionDueDate = useCallback(
    (inspectionId: string, newDueDate: string, reason: string) => {
      if (!data || !currentUser || !canMutate(currentUser.role)) {
        return { ok: false as const, error: 'บทบาทปัจจุบันไม่มีสิทธิ์ปรับวันตรวจ' };
      }
      if (!newDueDate) return { ok: false as const, error: 'กรุณาเลือกวันกำหนดตรวจใหม่' };
      if (!reason.trim()) return { ok: false as const, error: 'กรุณาระบุเหตุผลในการปรับวันกำหนดตรวจ' };

      const nextInspections = data.inspections.map((i) =>
        i.id !== inspectionId
          ? i
          : {
              ...i,
              nextDueDate: newDueDate,
              adjustmentHistory: [
                {
                  previousDueDate: i.nextDueDate,
                  newDueDate,
                  reason: reason.trim(),
                  by: currentUser.fullName,
                  at: REFERENCE_DATE
                },
                ...i.adjustmentHistory
              ]
            }
      );
      persistData({ ...data, inspections: nextInspections });
      return { ok: true as const };
    },
    [data, currentUser, persistData]
  );

  const checkInHousehold = useCallback(
    (payload: CheckInPayload) => {
      if (!data || !currentUser || !canMutate(currentUser.role)) {
        return { ok: false as const, error: 'ไม่มีสิทธิ์บันทึกการเข้าพัก' };
      }
      const unit = data.units.find((u) => u.id === payload.unitId);
      if (!unit) return { ok: false as const, error: 'ไม่พบหน่วยที่พัก' };
      if (unit.maintenanceStatus === 'MAJOR_REPAIR') {
        return { ok: false as const, error: `ที่พัก ${unit.id} อยู่ระหว่างซ่อมแซมหนัก งดรับผู้พักชั่วคราว` };
      }

      const occupants = data.households.filter((h) => h.unitId === unit.id);
      const usedBeds = occupants.reduce((sum, h) => sum + (Number(h.householdSize) || 1), 0);
      const size = Number(payload.householdSize) || 1;
      const canShare = unit.type === 'DORM' && unit.capacity > 1 && size === 1;

      if (unit.occupancyStatus === 'RESERVED') {
        return { ok: false as const, error: `ที่พัก ${unit.id} ถูกจองรอเข้าพักอยู่แล้ว` };
      }
      if (unit.occupancyStatus === 'OCCUPIED' && (!canShare || usedBeds >= unit.capacity)) {
        return { ok: false as const, error: `ที่พัก ${unit.id} เต็มความจุแล้ว (ป้องกันการพักทับซ้อน)` };
      }
      const remaining = Math.max(0, unit.capacity - usedBeds);
      if (size < 1 || size > remaining) {
        return {
          ok: false as const,
          error: `จำนวนสมาชิก ${size} คน เกินความจุที่ว่าง (${remaining}/${unit.capacity} คน)`
        };
      }
      if (unit.genderPolicy === 'MALE' && payload.gender !== 'MALE') {
        return { ok: false as const, error: `${unit.id} เป็นหอพักชายล้วน` };
      }
      if (unit.genderPolicy === 'FEMALE' && payload.gender !== 'FEMALE') {
        return { ok: false as const, error: `${unit.id} เป็นหอพักหญิงล้วน` };
      }
      if (occupants.some((o) => o.gender !== payload.gender)) {
        return { ok: false as const, error: `${unit.id} มีผู้พักเดิมอยู่แล้ว และไม่รองรับการแชร์ต่างเพศ` };
      }

      const newId = `HH-${String(data.households.length + 1).padStart(3, '0')}`;
      const logEntry: OccupancyLogEntry = {
        action: 'เข้าพัก',
        unitId: unit.id,
        date: payload.checkInDate || REFERENCE_DATE,
        note: 'บันทึกเข้าพักใหม่และตรวจความจุ/เงื่อนไขหอพักผ่านแล้ว',
        residentName: payload.residentName,
        employeeId: payload.employeeId || 'SCG-TS-NEW',
        originDepartment: payload.originDepartment
      };
      const inDate = payload.checkInDate || REFERENCE_DATE;
      const newHh: Household = {
        id: newId,
        residentName: payload.residentName,
        employeeId: payload.employeeId || 'SCG-TS-NEW',
        gender: payload.gender,
        positionLevel: payload.positionLevel || 'OPERATOR',
        originDepartment: payload.originDepartment,
        currentDepartment: payload.originDepartment,
        shift: payload.shift,
        householdSize: size,
        hasYoungChildren: Boolean(payload.hasYoungChildren),
        hasPets: Boolean(payload.hasPets),
        lifestyleClusterId: deriveClusterId({
          hasPets: Boolean(payload.hasPets),
          hasYoungChildren: Boolean(payload.hasYoungChildren),
          shift: payload.shift
        }),
        unitId: unit.id,
        checkInDate: inDate,
        lastRenewalDate: inDate,
        nextRenewalDate: calculateNextDueDate(inDate, 12),
        preference: 'บันทึกเข้าพักโดยเจ้าหน้าที่ผู้ดูแล',
        history: [logEntry]
      };

      persistData({
        ...data,
        units: data.units.map((u) => (u.id === unit.id ? { ...u, occupancyStatus: 'OCCUPIED' } : u)),
        households: [...data.households, newHh],
        unitLogs: {
          ...data.unitLogs,
          [unit.id]: [...(data.unitLogs[unit.id] || []), logEntry]
        }
      });
      return { ok: true as const };
    },
    [data, currentUser, persistData]
  );

  const exitHousehold = useCallback(
    (payload: ExitHouseholdPayload) => {
      if (!data || !currentUser || !canMutate(currentUser.role)) {
        return { ok: false as const, error: 'ไม่มีสิทธิ์บันทึกการย้ายออกหรือยกเลิกสิทธิ์' };
      }
      const val = validateExitTransition(payload.exitType, payload.reason);
      if (!val.ok) return val;

      const hh = data.households.find((h) => h.id === payload.householdId);
      if (!hh) return { ok: false as const, error: 'ไม่พบข้อมูลผู้พัก' };

      const remainingHouseholds = data.households.filter((h) => h.id !== payload.householdId);
      const stillOccupied = remainingHouseholds.some((h) => h.unitId === hh.unitId);

      const actionLabel =
        payload.exitType === 'TERMINATION' ? 'ยกเลิกสิทธิ์ / พ้นสภาพพนักงาน' : 'แจ้งย้ายออกเอง';
      const conditionNote =
        payload.postExitUnitCondition === 'MAJOR_REPAIR'
          ? 'ปรับห้องเป็นชำรุดหนัก (งดจัดคนเข้าอยู่)'
          : stillOccupied
            ? 'ยังมีเพื่อนร่วมห้องอยู่ (เปิดรับคนเพิ่มได้)'
            : 'คืนสถานะห้องว่างพร้อมเข้าอยู่และคืนสิทธิ์แผนกแล้ว';

      const outLog: OccupancyLogEntry = {
        action: actionLabel,
        exitType: payload.exitType,
        unitId: hh.unitId,
        date: REFERENCE_DATE,
        note: `${payload.reason.trim()} — ${conditionNote}`,
        residentName: hh.residentName,
        employeeId: hh.employeeId,
        originDepartment: hh.originDepartment
      };

      let nextUnits = data.units.map((u) => {
        if (u.id !== hh.unitId) return u;
        if (payload.postExitUnitCondition === 'MAJOR_REPAIR') {
          return {
            ...u,
            occupancyStatus: stillOccupied ? ('OCCUPIED' as const) : ('VACANT' as const),
            maintenanceStatus: 'MAJOR_REPAIR' as const,
            maintenanceNote: payload.maintenanceNote?.trim() || payload.reason.trim()
          };
        }
        return {
          ...u,
          occupancyStatus: stillOccupied ? ('OCCUPIED' as const) : ('VACANT' as const)
        };
      });

      if (payload.postExitUnitCondition === 'VACANT_READY') {
        nextUnits = syncUnitMaintenance(nextUnits, data.repairs, hh.unitId);
      }

      // Close any pending/queued transfer or renewal requests for this departed household
      const nextHousingReqs = data.housingRequests.map((r) =>
        r.employeeId.toUpperCase() === hh.employeeId.toUpperCase() &&
        (r.status === 'PENDING_REVIEW' || r.status === 'IN_ALLOCATION_QUEUE')
          ? {
              ...r,
              status: 'REJECTED' as const,
              decisionAt: REFERENCE_DATE,
              decisionBy: currentUser.fullName,
              decisionNote: `ปิดคำร้องอัตโนมัติเนื่องจาก${actionLabel}`
            }
          : r
      );
      const nextPending = data.pendingRequests.filter(
        (p) => p.employeeId.toUpperCase() !== hh.employeeId.toUpperCase()
      );

      persistData({
        ...data,
        units: nextUnits,
        households: remainingHouseholds,
        housingRequests: nextHousingReqs,
        pendingRequests: nextPending,
        unitLogs: {
          ...data.unitLogs,
          [hh.unitId]: [...(data.unitLogs[hh.unitId] || []), outLog]
        }
      });
      return { ok: true as const, unitId: hh.unitId, exitType: payload.exitType };
    },
    [data, currentUser, persistData]
  );

  const transferDepartment = useCallback(
    (householdId: string, newCurrentDepartment: string, reason: string) => {
      if (!data || !currentUser || !canMutate(currentUser.role)) {
        return { ok: false as const, error: 'ไม่มีสิทธิ์บันทึกโอนย้ายแผนก' };
      }
      const hh = data.households.find((h) => h.id === householdId);
      if (!hh) return { ok: false as const, error: 'ไม่พบข้อมูลผู้พัก' };
      if (hh.currentDepartment === newCurrentDepartment) {
        return { ok: false as const, error: 'ผู้พักสังกัดแผนกนี้อยู่แล้ว กรุณาเลือกแผนกปลายทางที่แตกต่างจากเดิม' };
      }
      if (!reason.trim()) {
        return { ok: false as const, error: 'กรุณาระบุเหตุผลการย้ายแผนก' };
      }

      const logEntry: OccupancyLogEntry = {
        action: 'โอนย้ายแผนก',
        unitId: hh.unitId,
        date: REFERENCE_DATE,
        note: `ย้ายสังกัดปัจจุบันเป็น ${newCurrentDepartment} (คงโควตาต้นทาง ${hh.originDepartment}) — ${reason.trim()}`,
        residentName: hh.residentName,
        employeeId: hh.employeeId,
        originDepartment: hh.originDepartment
      };

      persistData({
        ...data,
        households: data.households.map((h) =>
          h.id === householdId
            ? { ...h, currentDepartment: newCurrentDepartment, history: [...h.history, logEntry] }
            : h
        ),
        unitLogs: {
          ...data.unitLogs,
          [hh.unitId]: [...(data.unitLogs[hh.unitId] || []), logEntry]
        }
      });
      return { ok: true as const };
    },
    [data, currentUser, persistData]
  );

  const registerNewUnit = useCallback(
    (payload: RegisterUnitPayload) => {
      if (!data || !currentUser || !canMutate(currentUser.role)) {
        return { ok: false as const, error: 'ไม่มีสิทธิ์ลงทะเบียนที่พักใหม่' };
      }
      const cleanId = payload.id.trim().toUpperCase();
      if (!cleanId) return { ok: false as const, error: 'กรุณาระบุรหัสบ้านพัก / ห้องพัก' };
      if (data.units.some((u) => u.id.toUpperCase() === cleanId)) {
        return { ok: false as const, error: `รหัสหน่วยพัก "${cleanId}" มีอยู่ในระบบแล้ว` };
      }
      if (!payload.zone.trim() || !payload.building.trim()) {
        return { ok: false as const, error: 'กรุณาระบุโซนและอาคารของหน่วยพัก' };
      }
      const cap = Number(payload.capacity);
      if (!Number.isInteger(cap) || cap < 1 || cap > 8) {
        return { ok: false as const, error: 'ความจุต้องเป็นจำนวนเต็มระหว่าง 1–8 คน' };
      }
      const dist = Number(payload.distanceMeters);
      if (!Number.isFinite(dist) || dist < 50) {
        return { ok: false as const, error: 'กรุณาระบุระยะทางไปยังจุดทำงานให้ถูกต้อง (ตั้งแต่ 50 เมตรขึ้นไป)' };
      }

      const adjacencies: UnitAdjacency[] = [];
      for (const lrId of payload.leftRightNeighborIds) {
        if (lrId && lrId !== cleanId && !adjacencies.some((a) => a.unitId === lrId)) {
          adjacencies.push({
            unitId: lrId,
            relation: payload.type === 'HOUSE' ? 'รั้วติดกัน' : 'ผนังติดกัน',
            axis: 'LEFT_RIGHT',
            weight: payload.type === 'HOUSE' ? 0.9 : 1.0
          });
        }
      }
      if (
        payload.upDownNeighborId &&
        payload.upDownNeighborId !== cleanId &&
        !adjacencies.some((a) => a.unitId === payload.upDownNeighborId)
      ) {
        adjacencies.push({
          unitId: payload.upDownNeighborId,
          relation: payload.type === 'HOUSE' ? 'ฝั่งตรงข้ามซอย' : 'ชั้นบน–ล่างตรงกัน',
          axis: payload.type === 'HOUSE' ? 'OPPOSITE' : 'UP_DOWN',
          weight: payload.type === 'HOUSE' ? 0.4 : 0.7
        });
      }

      const typeLabel =
        payload.type === 'HOUSE'
          ? 'บ้านพักเดี่ยว'
          : payload.genderPolicy === 'FEMALE'
            ? `ห้องพักหอพักหญิง${cap > 1 ? ` (แชร์ ${cap} คน)` : ''}`
            : `ห้องพักหอพักชาย${cap > 1 ? ` (แชร์ ${cap} คน)` : ''}`;

      const newUnit: HousingUnit = {
        id: cleanId,
        zone: payload.zone.trim(),
        building: payload.building.trim(),
        floor: Math.max(1, Number(payload.floor) || 1),
        type: payload.type,
        typeLabel,
        capacity: cap,
        distanceMeters: dist,
        petsAllowed: payload.petsAllowed,
        genderPolicy: payload.genderPolicy,
        dedicatedDepartment:
          payload.dedicatedDepartment && payload.dedicatedDepartment !== 'SHARED'
            ? payload.dedicatedDepartment
            : null,
        occupancyStatus: 'VACANT',
        maintenanceStatus: 'NORMAL',
        svg: computeSvgCoordinatesForNewUnit(data.units, payload.type, payload.building),
        adjacencies
      };

      // Also attach reciprocal adjacency references on existing neighbor units
      const neighborMap = new Map(adjacencies.map((a) => [a.unitId, a]));
      const updatedExistingUnits = data.units.map((u) => {
        const linked = neighborMap.get(u.id);
        if (!linked) return u;
        if (u.adjacencies.some((a) => a.unitId === cleanId)) return u;
        return {
          ...u,
          adjacencies: [
            ...u.adjacencies,
            {
              unitId: cleanId,
              relation: linked.relation,
              axis: linked.axis,
              weight: linked.weight
            }
          ]
        };
      });

      persistData({
        ...data,
        units: [...updatedExistingUnits, newUnit],
        unitLogs: {
          ...data.unitLogs,
          [cleanId]: []
        }
      });
      return { ok: true as const, unit: newUnit };
    },
    [data, currentUser, persistData]
  );

  return (
    <HousingContext.Provider
      value={{
        data,
        loading,
        loadError,
        currentUser,
        referenceDate: REFERENCE_DATE,
        toast,
        dismissToast,
        showToast,
        loginAsRole,
        logout,
        resetDemo,
        toggleResidentSelfServicePolicy,
        submitHousingRequest,
        sendHousingRequestToAllocation,
        approveRenewalRequest,
        rejectHousingRequest,
        confirmAllocation,
        submitRepair,
        updateRepairStatus,
        setUnitMaintenanceStatus,
        completeInspection,
        adjustInspectionDueDate,
        checkInHousehold,
        exitHousehold,
        transferDepartment,
        registerNewUnit
      }}
    >
      {children}
    </HousingContext.Provider>
  );
};

export function useHousing(): HousingContextValue {
  const ctx = useContext(HousingContext);
  if (!ctx) throw new Error('useHousing must be used inside HousingProvider');
  return ctx;
}
