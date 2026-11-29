import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  REFERENCE_DATE,
  ROLES,
  USER_ACCOUNTS,
  buildIdempotencyKey,
  calculateNextDueDate,
  canMutate,
  computeDepartmentUsage,
  isDuplicateInspectionCompletion,
  validateAllocationTransaction,
  validateRepairTransition
} from '../domain/housingRules';
import type {
  DepartmentQuota,
  EmailLog,
  Gender,
  Household,
  HousingDataset,
  HousingUnit,
  InspectionItem,
  LifestyleCluster,
  MaintenanceStatus,
  OccupancyLogEntry,
  PendingRequest,
  RepairAiOriginal,
  RepairStatus,
  RepairTicket,
  RepairUrgency,
  Role,
  ShiftType,
  UserAccount
} from '../domain/types';

const DATA_STORAGE_KEY = 'scg_housing_portal_data_v2';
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
  originDepartment: string;
  householdSize: number;
  shift: ShiftType;
  checkInDate: string;
  hasYoungChildren?: boolean;
  hasPets?: boolean;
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
  checkOutHousehold: (householdId: string) => { ok: true; unitId: string } | { ok: false; error: string };
  transferDepartment: (
    householdId: string,
    newCurrentDepartment: string,
    reason: string
  ) => { ok: true } | { ok: false; error: string };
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
    departments: quotasData.departments,
    repairs,
    inspections,
    emails,
    unitLogs: buildInitialUnitLogs(units, hhData.households)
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
          if (parsed?.units && parsed?.households && parsed?.departments) {
            if (!parsed.unitLogs) {
              parsed.unitLogs = buildInitialUnitLogs(parsed.units, parsed.households);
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
    const timer = window.setTimeout(() => setToast(null), 3600);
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

  const confirmAllocation = useCallback(
    (requestId: string, unitId: string, simulateConflict = false) => {
      if (!data || !currentUser || !canMutate(currentUser.role)) {
        return { ok: false as const, reason: 'บทบาทปัจจุบันไม่มีสิทธิ์ยืนยันการจัดสรร' };
      }
      const req = data.pendingRequests.find((r) => r.id === requestId);
      const unit = data.units.find((u) => u.id === unitId);
      const deptQuota = data.departments.find((d) => d.code === req?.originDepartment);
      const usage = req
        ? computeDepartmentUsage(data.units, data.households, data.departments)[req.originDepartment]
        : undefined;

      const validation = validateAllocationTransaction({
        unit,
        household: req,
        usage,
        departmentQuota: deptQuota,
        simulateConflict
      });
      if (!validation.ok || !req || !unit) {
        return validation.ok ? { ok: false as const, reason: 'ข้อมูลไม่ครบถ้วน' } : validation;
      }

      const newHhId = `HH-${String(data.households.length + 1).padStart(3, '0')}`;
      const logEntry: OccupancyLogEntry = {
        action: 'เข้าพัก',
        unitId: unit.id,
        date: REFERENCE_DATE,
        note: 'ผู้ดูแลยืนยันการจัดสรรผ่านระบบแนะนำและตรวจสอบสิทธิ์ล่าสุดแล้ว',
        residentName: req.applicantName,
        employeeId: req.employeeId,
        originDepartment: req.originDepartment
      };

      const nextUnits = data.units.map((u) =>
        u.id === unit.id ? { ...u, occupancyStatus: 'OCCUPIED' as const } : u
      );
      const nextHouseholds: Household[] = [
        ...data.households,
        {
          id: newHhId,
          residentName: req.applicantName,
          employeeId: req.employeeId,
          gender: req.gender,
          originDepartment: req.originDepartment,
          currentDepartment: req.currentDepartment,
          shift: req.shift,
          householdSize: req.householdSize,
          hasYoungChildren: req.hasYoungChildren,
          hasPets: req.hasPets,
          lifestyleClusterId: req.lifestyleClusterId,
          unitId: unit.id,
          checkInDate: REFERENCE_DATE,
          preference: req.preference,
          history: [logEntry]
        }
      ];
      const nextPending = data.pendingRequests.filter((r) => r.id !== requestId);
      const nextLogs = {
        ...data.unitLogs,
        [unit.id]: [...(data.unitLogs[unit.id] || []), logEntry]
      };

      persistData({
        ...data,
        units: nextUnits,
        households: nextHouseholds,
        pendingRequests: nextPending,
        unitLogs: nextLogs
      });
      return { ok: true as const, unitId: unit.id, householdId: newHhId };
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
              ? 'ส่งคำร้องผ่านแบบฟอร์มกรอกเอง (ระบบถอดข้อความไม่พร้อมใช้งาน)'
              : payload.urgency === 'HAZARDOUS'
                ? 'ยืนยันคำร้องระดับอันตรายเร่งด่วน และส่งอีเมลเตือนผู้ดูแลทันที'
                : 'ยืนยันส่งคำร้องเข้าระบบ'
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
                  by: 'เจ้าหน้าที่ผู้ดูแลบ้านพัก',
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
                  by: 'เจ้าหน้าที่ผู้ดูแลบ้านพัก',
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
      if (unit.occupancyStatus !== 'VACANT') {
        return { ok: false as const, error: `ที่พัก ${unit.id} มีผู้พักหรือถูกจองอยู่แล้ว (ป้องกันการพักทับซ้อน)` };
      }
      if (unit.maintenanceStatus === 'MAJOR_REPAIR') {
        return { ok: false as const, error: `ที่พัก ${unit.id} อยู่ระหว่างซ่อมแซมหนัก งดรับผู้พักชั่วคราว` };
      }
      const size = Number(payload.householdSize) || 1;
      if (size < 1 || size > unit.capacity) {
        return { ok: false as const, error: `จำนวนสมาชิก ${size} คน ไม่ถูกต้อง (รับได้ 1–${unit.capacity} คน)` };
      }
      if (unit.genderPolicy === 'MALE' && payload.gender !== 'MALE') {
        return { ok: false as const, error: `${unit.id} เป็นหอพักชายล้วน ไม่สามารถบันทึกผู้พักเพศหญิงได้` };
      }
      if (unit.genderPolicy === 'FEMALE' && payload.gender !== 'FEMALE') {
        return { ok: false as const, error: `${unit.id} เป็นหอพักหญิงล้วน ไม่สามารถบันทึกผู้พักเพศชายได้` };
      }

      const newId = `HH-${String(data.households.length + 1).padStart(3, '0')}`;
      const logEntry: OccupancyLogEntry = {
        action: 'เข้าพัก',
        unitId: unit.id,
        date: payload.checkInDate || REFERENCE_DATE,
        note: 'บันทึกเข้าพักใหม่และตรวจความจุและเงื่อนไขหอพักผ่านแล้ว',
        residentName: payload.residentName,
        employeeId: payload.employeeId || 'SCG-TS-NEW',
        originDepartment: payload.originDepartment
      };
      const newHh: Household = {
        id: newId,
        residentName: payload.residentName,
        employeeId: payload.employeeId || 'SCG-TS-NEW',
        gender: payload.gender,
        originDepartment: payload.originDepartment,
        currentDepartment: payload.originDepartment,
        shift: payload.shift,
        householdSize: size,
        hasYoungChildren: Boolean(payload.hasYoungChildren),
        hasPets: Boolean(payload.hasPets),
        lifestyleClusterId: payload.hasPets
          ? 'C4'
          : payload.hasYoungChildren
            ? 'C2'
            : payload.shift === 'NIGHT'
              ? 'C1'
              : 'C3',
        unitId: unit.id,
        checkInDate: payload.checkInDate || REFERENCE_DATE,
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

  const checkOutHousehold = useCallback(
    (householdId: string) => {
      if (!data || !currentUser || !canMutate(currentUser.role)) {
        return { ok: false as const, error: 'ไม่มีสิทธิ์บันทึกย้ายออก' };
      }
      const hh = data.households.find((h) => h.id === householdId);
      if (!hh) return { ok: false as const, error: 'ไม่พบข้อมูลผู้พัก' };

      const outLog: OccupancyLogEntry = {
        action: 'ย้ายออก',
        unitId: hh.unitId,
        date: REFERENCE_DATE,
        note: 'บันทึกย้ายออกและคืนสถานะห้องว่าง',
        residentName: hh.residentName,
        employeeId: hh.employeeId,
        originDepartment: hh.originDepartment
      };

      persistData({
        ...data,
        units: data.units.map((u) => (u.id === hh.unitId ? { ...u, occupancyStatus: 'VACANT' } : u)),
        households: data.households.filter((h) => h.id !== householdId),
        unitLogs: {
          ...data.unitLogs,
          [hh.unitId]: [...(data.unitLogs[hh.unitId] || []), outLog]
        }
      });
      return { ok: true as const, unitId: hh.unitId };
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
        confirmAllocation,
        submitRepair,
        updateRepairStatus,
        setUnitMaintenanceStatus,
        completeInspection,
        adjustInspectionDueDate,
        checkInHousehold,
        checkOutHousehold,
        transferDepartment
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
