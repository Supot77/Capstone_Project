import {
  ROLES,
  canAccessView,
  canMutate,
  calculateNextDueDate,
  isDuplicateInspectionCompletion,
  validateRepairTransition,
  computeDepartmentUsage,
  validateAllocationTransaction,
  buildIdempotencyKey
} from './domain.js';

const STORAGE_KEY = 'scg_housing_mockup_v1';
const REFERENCE_DATE = '2026-11-24';

function buildInitialUnitLogs(households) {
  const logs = {};
  for (const hh of households || []) {
    if (!logs[hh.unitId]) logs[hh.unitId] = [];
    for (const entry of hh.history || []) {
      logs[hh.unitId].push({
        action: entry.action,
        date: entry.date,
        residentName: hh.residentName,
        originDepartment: hh.originDepartment,
        note: entry.note
      });
    }
  }
  return logs;
}

function encodeRouteHash(view, role, params = {}) {
  const sp = new URLSearchParams();
  if (role && role !== ROLES.ADMIN) sp.set('role', role);
  if (params.selectedUnitId) sp.set('unit', params.selectedUnitId);
  if (params.selectedRequestId) sp.set('req', params.selectedRequestId);
  if (params.highlightRepairId) sp.set('ticket', params.highlightRepairId);
  if (params.highlightInspectionId) sp.set('ins', params.highlightInspectionId);
  if (params.tab) sp.set('tab', params.tab);
  if (params.occupancyFilter) sp.set('occ', params.occupancyFilter);
  if (params.filter) sp.set('filter', params.filter);
  const qs = sp.toString();
  return `#${view}${qs ? `?${qs}` : ''}`;
}

function parseRouteHash(hashStr) {
  const clean = String(hashStr || '').replace(/^#/, '');
  if (!clean) return null;
  const [viewPart, qsPart] = clean.split('?');
  const sp = new URLSearchParams(qsPart || '');
  const roleParam = sp.get('role');
  const role = Object.values(ROLES).includes(roleParam) ? roleParam : ROLES.ADMIN;
  const params = {};
  if (sp.get('unit')) params.selectedUnitId = sp.get('unit');
  if (sp.get('req')) params.selectedRequestId = sp.get('req');
  if (sp.get('ticket')) params.highlightRepairId = sp.get('ticket');
  if (sp.get('ins')) params.highlightInspectionId = sp.get('ins');
  if (sp.get('tab')) params.tab = sp.get('tab');
  if (sp.get('occ')) params.occupancyFilter = sp.get('occ');
  if (sp.get('filter')) params.filter = sp.get('filter');
  return { view: viewPart || 'hub', role, params };
}

class HousingStore {
  constructor() {
    this.state = null;
    this.listeners = new Set();
    this.activeRole = ROLES.ADMIN;
    this.activeView = 'hub';
    this.viewParams = {};
    this.lastViewChanged = false;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify(routeChanged = false) {
    this.lastViewChanged = routeChanged;
    const snap = this.getSnapshot();
    for (const fn of this.listeners) {
      fn(snap);
    }
  }

  getSnapshot() {
    return {
      data: this.state,
      role: this.activeRole,
      view: this.activeView,
      params: this.viewParams,
      referenceDate: REFERENCE_DATE,
      routeChanged: this.lastViewChanged
    };
  }

  syncUrlHash(replace = false) {
    if (typeof window === 'undefined' || !window.history) return;
    const nextHash = encodeRouteHash(this.activeView, this.activeRole, this.viewParams);
    if (window.location.hash === nextHash) return;
    try {
      if (replace) {
        window.history.replaceState({ view: this.activeView, role: this.activeRole, params: this.viewParams }, '', nextHash);
      } else {
        window.history.pushState({ view: this.activeView, role: this.activeRole, params: this.viewParams }, '', nextHash);
      }
    } catch {
      window.location.hash = nextHash;
    }
  }

  applyLocationHash() {
    if (typeof window === 'undefined') return;
    const parsed = parseRouteHash(window.location.hash);
    if (!parsed) {
      this.syncUrlHash(true);
      return;
    }
    this.activeRole = parsed.role;
    this.activeView = canAccessView(parsed.role, parsed.view) ? parsed.view : 'hub';
    this.viewParams = parsed.params || {};
  }

  bindHistoryNavigation() {
    if (typeof window === 'undefined') return;
    window.addEventListener('popstate', (e) => {
      if (e.state && e.state.view) {
        this.activeRole = Object.values(ROLES).includes(e.state.role) ? e.state.role : ROLES.ADMIN;
        this.activeView = canAccessView(this.activeRole, e.state.view) ? e.state.view : 'hub';
        this.viewParams = e.state.params || {};
      } else {
        this.applyLocationHash();
      }
      this.notify(true);
    });
    window.addEventListener('hashchange', () => {
      this.applyLocationHash();
      this.notify(true);
    });
  }

  async init() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.units && parsed.households && parsed.departments) {
          if (!parsed.unitLogs) {
            parsed.unitLogs = buildInitialUnitLogs(parsed.households);
          }
          this.state = parsed;
          this.applyLocationHash();
          this.bindHistoryNavigation();
          return;
        }
      } catch {
        localStorage.removeItem(STORAGE_KEY);
      }
    }
    await this.loadFromFixtures();
    this.applyLocationHash();
    this.bindHistoryNavigation();
  }

  async loadFromFixtures() {
    const [units, hhData, quotasData, repairs, inspections, emails] = await Promise.all([
      this.fetchJson('./data/units.json'),
      this.fetchJson('./data/households.json'),
      this.fetchJson('./data/quotas.json'),
      this.fetchJson('./data/repairs.json'),
      this.fetchJson('./data/inspections.json'),
      this.fetchJson('./data/emails.json')
    ]);

    const unitLogs = {};
    for (const u of units) {
      unitLogs[u.id] = [];
    }
    for (const h of hhData.households) {
      if (!unitLogs[h.unitId]) unitLogs[h.unitId] = [];
      for (const entry of h.history || []) {
        unitLogs[h.unitId].push({
          ...entry,
          residentName: h.residentName,
          employeeId: h.employeeId,
          originDepartment: h.originDepartment
        });
      }
    }

    this.state = {
      units,
      clusters: hhData.clusters,
      compatibilityMatrix: hhData.compatibilityMatrix,
      households: hhData.households,
      pendingRequests: hhData.pendingRequests,
      departments: quotasData.departments,
      repairs,
      inspections,
      emails,
      unitLogs
    };
    this.persist();
  }

  appendUnitLog(unitId, entry) {
    if (!this.state.unitLogs) this.state.unitLogs = {};
    if (!this.state.unitLogs[unitId]) this.state.unitLogs[unitId] = [];
    this.state.unitLogs[unitId].push(entry);
  }

  async fetchJson(url) {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`โหลดไฟล์ข้อมูลไม่สำเร็จ: ${url} (${response.status})`);
    }
    return response.json();
  }

  persist() {
    if (this.state) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    }
  }

  async resetDemo() {
    localStorage.removeItem(STORAGE_KEY);
    await this.loadFromFixtures();
    this.viewParams = {};
    this.syncUrlHash(true);
    this.notify(false);
  }

  setRole(nextRole) {
    if (!Object.values(ROLES).includes(nextRole)) return;
    const prevView = this.activeView;
    this.activeRole = nextRole;
    if (!canAccessView(nextRole, this.activeView)) {
      this.activeView = 'hub';
      this.viewParams = {};
    }
    this.syncUrlHash(false);
    this.notify(prevView !== this.activeView);
  }

  navigate(viewId, params = {}, options = {}) {
    if (!canAccessView(this.activeRole, viewId)) {
      return false;
    }
    const viewChanged = this.activeView !== viewId;
    this.activeView = viewId;
    this.viewParams = params;
    this.syncUrlHash(Boolean(options.replace));
    this.notify(viewChanged);
    return true;
  }

  confirmAllocation(requestId, unitId, simulateConflict = false) {
    if (!canMutate(this.activeRole)) {
      return { ok: false, reason: 'บทบาทปัจจุบันไม่มีสิทธิ์ยืนยันการจัดสรร' };
    }
    const reqIndex = this.state.pendingRequests.findIndex((r) => r.id === requestId);
    const request = this.state.pendingRequests[reqIndex];
    const unit = this.state.units.find((u) => u.id === unitId);
    const deptQuota = this.state.departments.find((d) => d.code === request?.originDepartment);
    const usage = computeDepartmentUsage(
      this.state.units,
      this.state.households,
      this.state.departments
    )[request?.originDepartment];

    const validation = validateAllocationTransaction({
      unit,
      household: request,
      usage,
      departmentQuota: deptQuota,
      simulateConflict
    });

    if (!validation.ok) {
      return validation;
    }

    unit.occupancyStatus = 'OCCUPIED';
    this.state.pendingRequests.splice(reqIndex, 1);

    const newHhId = `HH-${String(this.state.households.length + 1).padStart(3, '0')}`;
    const logEntry = {
      action: 'เข้าพัก',
      unitId: unit.id,
      date: REFERENCE_DATE,
      note: 'ผู้ดูแลยืนยันการจัดสรรผ่านระบบแนะนำและตรวจสอบสิทธิ์ล่าสุดแล้ว',
      residentName: request.applicantName,
      employeeId: request.employeeId,
      originDepartment: request.originDepartment
    };

    this.state.households.push({
      id: newHhId,
      residentName: request.applicantName,
      employeeId: request.employeeId,
      gender: request.gender,
      originDepartment: request.originDepartment,
      currentDepartment: request.currentDepartment,
      shift: request.shift,
      householdSize: request.householdSize,
      hasYoungChildren: request.hasYoungChildren,
      hasPets: request.hasPets,
      lifestyleClusterId: request.lifestyleClusterId,
      unitId: unit.id,
      checkInDate: REFERENCE_DATE,
      preference: request.preference,
      history: [logEntry]
    });
    this.appendUnitLog(unit.id, logEntry);

    this.persist();
    this.notify(false);
    return { ok: true, unitId: unit.id, householdId: newHhId };
  }

  submitRepair(payload) {
    if (this.activeRole === ROLES.VIEWER) {
      return { ok: false, error: 'ผู้บริหารและผู้กำกับดูแลไม่มีสิทธิ์ส่งคำร้องแจ้งซ่อม' };
    }
    const unit = this.state.units.find((u) => u.id === payload.unitId);
    if (!unit) {
      return { ok: false, error: 'ไม่พบหน่วยที่พักที่ระบุ' };
    }

    const nextNum = this.state.repairs.length + 1;
    const newId = `REP-${String(nextNum).padStart(3, '0')}`;
    const nowIso = `${REFERENCE_DATE}T${new Date().toTimeString().slice(0, 8)}`;

    const newRepair = {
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
      userEdited: Boolean(payload.userEdited),
      isFallbackManual: Boolean(payload.isFallbackManual),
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

    this.state.repairs.unshift(newRepair);
    this.syncUnitMaintenanceFromRepairs(unit.id);

    let emailTriggered = false;
    if (payload.urgency === 'HAZARDOUS') {
      const idempotencyKey = buildIdempotencyKey('HAZARDOUS_ALERT', newId, REFERENCE_DATE);
      const alreadySent = this.state.emails.some((e) => e.idempotencyKey === idempotencyKey);
      if (!alreadySent) {
        this.state.emails.unshift({
          id: `MAIL-${String(this.state.emails.length + 1).padStart(3, '0')}`,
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
        });
        emailTriggered = true;
      }
    }

    this.persist();
    this.notify(false);
    return { ok: true, repair: newRepair, emailTriggered };
  }

  updateRepairStatus(repairId, nextStatus, holdReason = '', note = '') {
    if (!canMutate(this.activeRole)) {
      return { ok: false, error: 'บทบาทปัจจุบันไม่มีสิทธิ์ปรับสถานะงานซ่อม' };
    }
    const validation = validateRepairTransition(nextStatus, holdReason);
    if (!validation.ok) return validation;

    const repair = this.state.repairs.find((r) => r.id === repairId);
    if (!repair) return { ok: false, error: 'ไม่พบคำร้องแจ้งซ่อม' };

    const nowIso = `${REFERENCE_DATE}T${new Date().toTimeString().slice(0, 8)}`;
    repair.status = nextStatus;
    repair.holdReason = nextStatus === 'ON_HOLD' ? holdReason.trim() : '';
    repair.history.push({
      status: nextStatus,
      by: 'เจ้าหน้าที่ผู้ดูแลบ้านพัก',
      at: nowIso,
      note: nextStatus === 'ON_HOLD'
        ? `รอดำเนินการ: ${holdReason.trim()}`
        : (note.trim() || 'ปรับสถานะงานซ่อมในระบบ')
    });

    this.syncUnitMaintenanceFromRepairs(repair.unitId);
    this.persist();
    this.notify(false);
    return { ok: true };
  }

  syncUnitMaintenanceFromRepairs(unitId) {
    const unit = this.state.units.find((u) => u.id === unitId);
    if (!unit) return;
    if (unit.maintenanceStatus === 'MAJOR_REPAIR') return;

    const openRepairs = this.state.repairs.filter(
      (r) => r.unitId === unitId && r.status !== 'COMPLETED'
    );
    if (openRepairs.some((r) => r.urgency === 'HAZARDOUS')) {
      unit.maintenanceStatus = 'HAZARDOUS';
      unit.maintenanceNote = openRepairs.find((r) => r.urgency === 'HAZARDOUS')?.summary || '';
    } else if (openRepairs.some((r) => r.urgency === 'URGENT')) {
      unit.maintenanceStatus = 'URGENT';
      unit.maintenanceNote = openRepairs.find((r) => r.urgency === 'URGENT')?.summary || '';
    } else if (openRepairs.length > 0) {
      unit.maintenanceStatus = 'MINOR_REPAIR';
      unit.maintenanceNote = openRepairs[0].summary;
    } else {
      unit.maintenanceStatus = 'NORMAL';
      unit.maintenanceNote = '';
    }
  }

  setUnitMaintenanceStatus(unitId, nextStatus, note = '') {
    if (!canMutate(this.activeRole)) {
      return { ok: false, error: 'บทบาทปัจจุบันไม่มีสิทธิ์ปรับสถานะที่พัก' };
    }
    const unit = this.state.units.find((u) => u.id === unitId);
    if (!unit) return { ok: false, error: 'ไม่พบที่พัก' };
    if (nextStatus === 'MAJOR_REPAIR' && !String(note || '').trim()) {
      return { ok: false, error: 'กรุณาระบุสาเหตุการตั้งเป็นชำรุดหนัก (งดจัดสรร)' };
    }
    unit.maintenanceStatus = nextStatus;
    unit.maintenanceNote = note.trim();
    if (nextStatus !== 'MAJOR_REPAIR') {
      this.syncUnitMaintenanceFromRepairs(unit.id);
    }
    this.persist();
    this.notify(false);
    return { ok: true };
  }

  completeInspection(inspectionId, completedIsoDate, note = '') {
    if (!canMutate(this.activeRole)) {
      return { ok: false, error: 'บทบาทปัจจุบันไม่มีสิทธิ์บันทึกรายการตรวจ' };
    }
    const item = this.state.inspections.find((i) => i.id === inspectionId);
    if (!item) return { ok: false, error: 'ไม่พบรายการตรวจ' };
    if (!completedIsoDate) return { ok: false, error: 'กรุณาระบุวันที่ตรวจเสร็จจริง' };
    if (isDuplicateInspectionCompletion(item, completedIsoDate)) {
      return {
        ok: false,
        error: `รายการ ${item.id} ถูกบันทึกปิดตรวจในวันที่ ${completedIsoDate} ไปแล้ว (ระบบป้องกันการสร้างกำหนดซ้ำ)`
      };
    }

    const nextDueDate = calculateNextDueDate(completedIsoDate, item.intervalMonths);
    item.lastCompletedDate = completedIsoDate;
    item.nextDueDate = nextDueDate;
    item.lastNote = note.trim() || 'ตรวจเสร็จตามรอบเรียบร้อย';
    this.persist();
    this.notify(false);
    return { ok: true, nextDueDate };
  }

  adjustInspectionDueDate(inspectionId, newDueDate, reason) {
    if (!canMutate(this.activeRole)) {
      return { ok: false, error: 'บทบาทปัจจุบันไม่มีสิทธิ์ปรับวันตรวจ' };
    }
    if (!newDueDate) {
      return { ok: false, error: 'กรุณาเลือกวันกำหนดตรวจใหม่' };
    }
    if (!String(reason || '').trim()) {
      return { ok: false, error: 'กรุณาระบุเหตุผลในการปรับวันกำหนดตรวจ' };
    }
    const item = this.state.inspections.find((i) => i.id === inspectionId);
    if (!item) return { ok: false, error: 'ไม่พบรายการตรวจ' };
    const previousDueDate = item.nextDueDate;
    item.nextDueDate = newDueDate;
    item.adjustmentHistory.unshift({
      previousDueDate,
      newDueDate,
      reason: reason.trim(),
      by: 'เจ้าหน้าที่ผู้ดูแลบ้านพัก',
      at: REFERENCE_DATE
    });
    this.persist();
    this.notify(false);
    return { ok: true };
  }

  checkInHousehold(payload) {
    if (!canMutate(this.activeRole)) {
      return { ok: false, error: 'ไม่มีสิทธิ์บันทึกการเข้าพัก' };
    }
    const unit = this.state.units.find((u) => u.id === payload.unitId);
    if (!unit) return { ok: false, error: 'ไม่พบหน่วยที่พัก' };
    if (unit.occupancyStatus !== 'VACANT') {
      return { ok: false, error: `ที่พัก ${unit.id} มีผู้พักหรือถูกจองอยู่แล้ว (ป้องกันการพักทับซ้อน)` };
    }
    if (unit.maintenanceStatus === 'MAJOR_REPAIR') {
      return { ok: false, error: `ที่พัก ${unit.id} อยู่ระหว่างซ่อมแซมหนัก งดรับผู้พักชั่วคราว` };
    }
    const size = Number(payload.householdSize) || 1;
    if (size < 1 || size > unit.capacity) {
      return { ok: false, error: `จำนวนสมาชิก ${size} คน ไม่ถูกต้อง (รับได้ 1–${unit.capacity} คน)` };
    }
    const gender = payload.gender || (unit.genderPolicy === 'FEMALE' ? 'FEMALE' : 'MALE');
    if (unit.genderPolicy === 'MALE' && gender !== 'MALE') {
      return { ok: false, error: `${unit.id} เป็นหอพักชายล้วน ไม่สามารถบันทึกผู้พักเพศหญิงได้` };
    }
    if (unit.genderPolicy === 'FEMALE' && gender !== 'FEMALE') {
      return { ok: false, error: `${unit.id} เป็นหอพักหญิงล้วน ไม่สามารถบันทึกผู้พักเพศชายได้` };
    }

    unit.occupancyStatus = 'OCCUPIED';
    const newId = `HH-${String(this.state.households.length + 1).padStart(3, '0')}`;
    const logEntry = {
      action: 'เข้าพัก',
      unitId: unit.id,
      date: payload.checkInDate || REFERENCE_DATE,
      note: 'บันทึกเข้าพักใหม่และตรวจความจุและเงื่อนไขหอพักผ่านแล้ว',
      residentName: payload.residentName,
      employeeId: payload.employeeId || 'SCG-TS-NEW',
      originDepartment: payload.originDepartment
    };
    this.state.households.push({
      id: newId,
      residentName: payload.residentName,
      employeeId: payload.employeeId || 'SCG-TS-NEW',
      gender,
      originDepartment: payload.originDepartment,
      currentDepartment: payload.originDepartment,
      shift: payload.shift || 'DAY',
      householdSize: size,
      hasYoungChildren: Boolean(payload.hasYoungChildren),
      hasPets: Boolean(payload.hasPets),
      lifestyleClusterId: payload.hasPets ? 'C4' : payload.hasYoungChildren ? 'C2' : payload.shift === 'NIGHT' ? 'C1' : 'C3',
      unitId: unit.id,
      checkInDate: payload.checkInDate || REFERENCE_DATE,
      preference: 'บันทึกเข้าพักโดยเจ้าหน้าที่ผู้ดูแล',
      history: [logEntry]
    });
    this.appendUnitLog(unit.id, logEntry);
    this.persist();
    this.notify(false);
    return { ok: true };
  }

  checkOutHousehold(householdId) {
    if (!canMutate(this.activeRole)) {
      return { ok: false, error: 'ไม่มีสิทธิ์บันทึกย้ายออก' };
    }
    const idx = this.state.households.findIndex((h) => h.id === householdId);
    if (idx === -1) return { ok: false, error: 'ไม่พบข้อมูลผู้พัก' };
    const hh = this.state.households[idx];
    const unit = this.state.units.find((u) => u.id === hh.unitId);
    if (unit) {
      unit.occupancyStatus = 'VACANT';
    }
    this.appendUnitLog(hh.unitId, {
      action: 'ย้ายออก',
      unitId: hh.unitId,
      date: REFERENCE_DATE,
      note: 'บันทึกย้ายออกและคืนสถานะห้องว่าง',
      residentName: hh.residentName,
      employeeId: hh.employeeId,
      originDepartment: hh.originDepartment
    });
    this.state.households.splice(idx, 1);
    this.persist();
    this.notify(false);
    return { ok: true, unitId: hh.unitId };
  }

  transferDepartment(householdId, newCurrentDepartment, reason) {
    if (!canMutate(this.activeRole)) {
      return { ok: false, error: 'ไม่มีสิทธิ์บันทึกโอนย้ายแผนก' };
    }
    const hh = this.state.households.find((h) => h.id === householdId);
    if (!hh) return { ok: false, error: 'ไม่พบข้อมูลผู้พัก' };
    if (hh.currentDepartment === newCurrentDepartment) {
      return { ok: false, error: 'ผู้พักสังกัดแผนกนี้อยู่แล้ว กรุณาเลือกแผนกปลายทางที่แตกต่างจากเดิม' };
    }
    if (!String(reason || '').trim()) {
      return { ok: false, error: 'กรุณาระบุเหตุผลการย้ายแผนก' };
    }
    hh.currentDepartment = newCurrentDepartment;
    const logEntry = {
      action: 'โอนย้ายแผนก',
      unitId: hh.unitId,
      date: REFERENCE_DATE,
      note: `ย้ายสังกัดปัจจุบันเป็น ${newCurrentDepartment} (คงโควตาต้นทาง ${hh.originDepartment}) — ${reason.trim()}`,
      residentName: hh.residentName,
      employeeId: hh.employeeId,
      originDepartment: hh.originDepartment
    };
    hh.history.push(logEntry);
    this.appendUnitLog(hh.unitId, logEntry);
    this.persist();
    this.notify(false);
    return { ok: true };
  }
}

export const store = new HousingStore();
