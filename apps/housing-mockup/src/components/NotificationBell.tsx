import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Bell, CalendarClock, CheckCircle2, FileText } from 'lucide-react';
import {
  RESIDENT_DEMO_UNIT_ID,
  ROLES,
  formatRenewalDueLabel,
  getInspectionDueStatus,
  getRenewalDueStatus,
  sortRepairsByPriority
} from '../domain/housingRules';
import { computeRoleInboxCounts, ensureOnboardingCases } from '../domain/onboardingWorkflow';
import {
  HOUSING_REQ_STATUS_META,
  HOUSING_REQ_TYPE_META,
  REPAIR_STATUS_META,
  formatThaiDate
} from '../domain/formatters';
import type { NotificationChannel } from '../domain/types';
import { useHousing } from '../context/HousingContext';
import { NotificationChannelBadge } from './StatusBadges';

interface NotifItem {
  id: string;
  title: string;
  detail: string;
  to: string;
  tone: 'hazard' | 'urgent' | 'info' | 'success';
  channel: NotificationChannel;
  icon: 'hazard' | 'calendar' | 'request' | 'done';
}

export const NotificationBell: React.FC = () => {
  const { data, currentUser, referenceDate } = useHousing();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const notifications = useMemo<NotifItem[]>(() => {
    if (!data || !currentUser) return [];
    const role = currentUser.role;

    if (role === ROLES.RESIDENT) {
      const items: NotifItem[] = [];
      const residentHh =
        data.households.find((h) => h.employeeId === currentUser.employeeId) ||
        data.households.find((h) => h.unitId === RESIDENT_DEMO_UNIT_ID);
      const empId = residentHh?.employeeId || currentUser.employeeId;

      const renewalDue = getRenewalDueStatus(residentHh?.nextRenewalDate, referenceDate);
      if (renewalDue.status !== 'OK' && residentHh?.nextRenewalDate) {
        items.push({
          id: `REN-${residentHh.id}`,
          title: `แจ้งเตือนรอบยืนยันการพักต่อประจำปี (${formatRenewalDueLabel(renewalDue)})`,
          detail: `ห้อง ${residentHh.unitId} ครบกำหนด ${formatThaiDate(residentHh.nextRenewalDate)}`,
          to: '/resident/housing-requests',
          tone: renewalDue.status === 'OVERDUE' ? 'hazard' : 'urgent',
          channel: 'IN_APP_CONFIRM_SCG',
          icon: 'calendar'
        });
      }

      const myHousingReqs = [...(data.housingRequests ?? [])]
        .filter((r) => r.employeeId === empId)
        .sort((a, b) => (a.submittedAt < b.submittedAt ? 1 : -1))
        .slice(0, 4);

      for (const req of myHousingReqs) {
        const typeLbl = HOUSING_REQ_TYPE_META[req.requestType]?.label || req.requestType;
        const stLbl = HOUSING_REQ_STATUS_META[req.status]?.label || req.status;
        items.push({
          id: `HREQ-${req.id}`,
          title: `คำร้องที่พัก ${req.id} (${typeLbl}): ${stLbl}`,
          detail: req.decisionNote || req.reason,
          to: '/resident/housing-requests',
          tone: req.status === 'APPROVED' ? 'success' : req.status === 'REJECTED' ? 'urgent' : 'info',
          channel: req.status === 'APPROVED' || req.status === 'REJECTED' ? 'IN_APP_CONFIRM_SCG' : 'IN_APP',
          icon: req.status === 'APPROVED' ? 'done' : 'request'
        });
      }

      const myRepairs = sortRepairsByPriority(data.repairs.filter((r) => r.unitId === RESIDENT_DEMO_UNIT_ID));
      for (const r of myRepairs) {
        const stLbl = REPAIR_STATUS_META[r.status]?.label || r.status;
        items.push({
          id: `REP-${r.id}`,
          title: `แจ้งซ่อม ${r.id} (ห้อง ${r.unitId}): ${stLbl}`,
          detail: `${r.category} — ${r.summary}`,
          to: `/resident/repairs?ticket=${encodeURIComponent(r.id)}`,
          tone: r.status === 'COMPLETED' ? 'success' : r.urgency === 'HAZARDOUS' ? 'hazard' : 'info',
          channel: r.urgency === 'HAZARDOUS' ? 'IN_APP_AND_EMAIL' : 'IN_APP',
          icon: r.status === 'COMPLETED' ? 'done' : r.urgency === 'HAZARDOUS' ? 'hazard' : 'calendar'
        });
      }
      return items;
    }

    const items: NotifItem[] = [];
    if (role === ROLES.HR_HEAD) {
      const counts = computeRoleInboxCounts(ensureOnboardingCases(data.onboardingCases));
      if (counts.hrSpecial > 0) {
        items.push({
          id: 'HR-SPECIAL',
          title: `รออนุมัติโมเดลพิเศษ (${counts.hrSpecial})`,
          detail: 'รายการเสนอเพิ่มสิทธิ์ชั่วคราว',
          to: '/hr-head/approvals',
          tone: 'urgent',
          channel: 'IN_APP_CONFIRM_SCG',
          icon: 'request'
        });
      }
      if (counts.hrRoom > 0) {
        items.push({
          id: 'HR-ROOM',
          title: `รออนุมัติห้องพัก (${counts.hrRoom})`,
          detail: 'ตรวจสอบและยืนยันจองห้อง',
          to: '/hr-head/approvals',
          tone: 'urgent',
          channel: 'IN_APP_CONFIRM_SCG',
          icon: 'request'
        });
      }
      if (counts.hrJr > 0) {
        items.push({
          id: 'HR-JR',
          title: `รออนุมัติใบ JR (${counts.hrJr})`,
          detail: 'พิจารณาอนุมัติงบซ่อมก่อนเข้าพัก',
          to: '/hr-head/approvals',
          tone: 'hazard',
          channel: 'IN_APP_AND_EMAIL',
          icon: 'hazard'
        });
      }
      return items;
    }

    if (role === ROLES.TECH) {
      const counts = computeRoleInboxCounts(ensureOnboardingCases(data.onboardingCases));
      if (counts.techAssess > 0) {
        items.push({
          id: 'TECH-ASSESS',
          title: `รอประเมินสภาพบ้าน (${counts.techAssess})`,
          detail: 'บันทึกงบซ่อมและระยะเวลา',
          to: '/tech/queue',
          tone: 'info',
          channel: 'IN_APP',
          icon: 'request'
        });
      }
      if (counts.techRevision > 0) {
        items.push({
          id: 'TECH-REV',
          title: `ใบ JR ถูกส่งกลับ (${counts.techRevision})`,
          detail: 'ปรับรายการและยื่นใหม่',
          to: '/tech/queue',
          tone: 'urgent',
          channel: 'IN_APP',
          icon: 'hazard'
        });
      }
      if (counts.techRepair > 0) {
        items.push({
          id: 'TECH-REPAIR',
          title: `กำลังซ่อมเตรียมส่งมอบ (${counts.techRepair})`,
          detail: 'อัปเดตความคืบหน้าและวันคาดเสร็จ',
          to: '/tech/queue',
          tone: 'info',
          channel: 'IN_APP',
          icon: 'calendar'
        });
      }
      return items;
    }

    const counts = computeRoleInboxCounts(ensureOnboardingCases(data.onboardingCases));
    if (role === ROLES.ADMIN && counts.adminHandover > 0) {
      items.push({
        id: 'ADMIN-HANDOVER',
        title: `รอตรวจรับส่งมอบ (${counts.adminHandover})`,
        detail: 'บันทึกวันเข้าอยู่จริง',
        to: '/admin/onboarding',
        tone: 'success',
        channel: 'IN_APP',
        icon: 'done'
      });
    }

    const pendingHousing = (data.housingRequests ?? []).filter((r) => r.status === 'PENDING_REVIEW');
    if (pendingHousing.length > 0 && role === ROLES.ADMIN) {
      items.push({
        id: 'ADMIN-PENDING-HOUSING',
        title: `คำร้องรอตรวจสิทธิ์ (${pendingHousing.length})`,
        detail: pendingHousing
          .slice(0, 2)
          .map((r) => `${r.id} ${r.applicantName}`)
          .join(' • '),
        to: '/admin/allocation?tab=intake',
        tone: 'urgent',
        channel: 'IN_APP_AND_EMAIL',
        icon: 'request'
      });
    }

    const repairBase = role === ROLES.ADMIN ? '/admin/repairs' : '/executive/maintenance';
    const prevBase = role === ROLES.ADMIN ? '/admin/preventive' : '/executive/maintenance';

    const urgentItems: NotifItem[] = sortRepairsByPriority(data.repairs)
      .filter((r) => r.status !== 'COMPLETED' && (r.urgency === 'HAZARDOUS' || r.urgency === 'URGENT'))
      .map((r) => ({
        id: r.id,
        title: r.urgency === 'HAZARDOUS' ? `[อันตราย] ${r.id} ห้อง ${r.unitId}` : `[ด่วน] ${r.id} ห้อง ${r.unitId}`,
        detail: r.summary,
        to: `${repairBase}?ticket=${encodeURIComponent(r.id)}`,
        tone: r.urgency === 'HAZARDOUS' ? 'hazard' : 'urgent',
        channel: r.urgency === 'HAZARDOUS' ? 'IN_APP_AND_EMAIL' : 'IN_APP',
        icon: 'hazard'
      }));

    const dueItems: NotifItem[] = data.inspections
      .filter((i) => getInspectionDueStatus(i.nextDueDate, referenceDate) !== 'OK')
      .map((ins) => ({
        id: ins.id,
        title: `รอบตรวจ ${ins.id} (${getInspectionDueStatus(ins.nextDueDate, referenceDate) === 'OVERDUE' ? 'เกินกำหนด' : 'ใกล้ถึงกำหนด'})`,
        detail: `${ins.title} — ครบกำหนด ${formatThaiDate(ins.nextDueDate)}`,
        to: `${prevBase}?ins=${encodeURIComponent(ins.id)}`,
        tone: 'info',
        channel: 'IN_APP_AND_EMAIL',
        icon: 'calendar'
      }));

    return [...items, ...urgentItems, ...dueItems];
  }, [data, currentUser, referenceDate]);

  if (!currentUser) return null;

  return (
    <div className="relative" ref={wrapRef}>
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={notifications.length > 0 ? `การแจ้งเตือน ${notifications.length} รายการ` : 'ไม่มีการแจ้งเตือน'}
        className="relative inline-flex items-center justify-center w-11 h-11 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
      >
        <Bell className="w-5 h-5" aria-hidden="true" />
        {notifications.length > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-[#c8102e] text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
            {notifications.length}
          </span>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label="ศูนย์รวมการแจ้งเตือนและช่องทาง"
          className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-80 sm:w-[400px] max-w-[calc(100vw-2rem)] bg-white border border-slate-200 rounded-2xl shadow-2xl p-3 animate-modal-in"
        >
          <div className="border-b border-slate-200 pb-2 mb-2 px-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-sm text-slate-900">แจ้งเตือนเหตุการณ์ ({notifications.length})</span>
              <span className="text-xs text-slate-600">แสดงช่องทางแจ้งเตือน</span>
            </div>
            <div className="text-xs text-slate-600 mt-0.5">
              {currentUser.role === ROLES.RESIDENT
                ? 'คำร้องและงานซ่อม'
                : currentUser.role === ROLES.HR_HEAD
                  ? 'รายการรออนุมัติ'
                  : currentUser.role === ROLES.TECH
                    ? 'คิวประเมินและงานซ่อม'
                    : 'เหตุการณ์ล่าสุด'}
            </div>
          </div>

          <div className="space-y-1.5 max-h-96 overflow-y-auto custom-scroll">
            {notifications.length > 0 ? (
              notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    navigate(n.to);
                  }}
                  className={`w-full text-left p-2.5 rounded-xl border min-h-[44px] flex items-start gap-2.5 hover:brightness-95 transition-all cursor-pointer ${
                    n.tone === 'hazard'
                      ? 'border-orange-300 bg-orange-50 text-orange-950'
                      : n.tone === 'urgent'
                        ? 'border-amber-300 bg-amber-50 text-amber-950'
                        : n.tone === 'success'
                          ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                          : 'border-slate-200 bg-slate-50 text-slate-900'
                  }`}
                >
                  {n.icon === 'hazard' ? (
                    <AlertTriangle className="w-4 h-4 text-orange-700 shrink-0 mt-0.5" aria-hidden="true" />
                  ) : n.icon === 'done' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                  ) : n.icon === 'request' ? (
                    <FileText className="w-4 h-4 text-[#c8102e] shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <CalendarClock className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="text-xs font-bold">{n.title}</div>
                    <div className="text-xs text-slate-700">{n.detail}</div>
                    <div>
                      <NotificationChannelBadge channel={n.channel} />
                    </div>
                  </div>
                </button>
              ))
            ) : (
              <div className="text-sm text-slate-600 p-4 text-center">ไม่มีการแจ้งเตือนในขณะนี้</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
