import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Bell, CalendarClock } from 'lucide-react';
import {
  RESIDENT_DEMO_UNIT_ID,
  ROLES,
  getInspectionDueStatus,
  sortRepairsByPriority
} from '../domain/housingRules';
import { formatThaiDate } from '../domain/formatters';
import { useHousing } from '../context/HousingContext';

interface NotifItem {
  id: string;
  title: string;
  detail: string;
  to: string;
  tone: 'hazard' | 'urgent' | 'info';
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
      return sortRepairsByPriority(
        data.repairs.filter((r) => r.unitId === RESIDENT_DEMO_UNIT_ID && r.status !== 'COMPLETED')
      ).map((r) => ({
        id: r.id,
        title: `คำร้อง ${r.id} (ห้อง ${r.unitId})`,
        detail: `${r.category}: ${r.summary}`,
        to: `/resident/repairs?ticket=${encodeURIComponent(r.id)}`,
        tone: r.urgency === 'HAZARDOUS' ? 'hazard' : 'info'
      }));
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
        tone: r.urgency === 'HAZARDOUS' ? 'hazard' : 'urgent'
      }));

    const dueItems: NotifItem[] = data.inspections
      .filter((i) => getInspectionDueStatus(i.nextDueDate, referenceDate) !== 'OK')
      .map((ins) => ({
        id: ins.id,
        title: `รอบตรวจ ${ins.id} (${getInspectionDueStatus(ins.nextDueDate, referenceDate) === 'OVERDUE' ? 'เกินกำหนด' : 'ใกล้ถึงกำหนด'})`,
        detail: `${ins.title} — ครบกำหนด ${formatThaiDate(ins.nextDueDate)}`,
        to: `${prevBase}?ins=${encodeURIComponent(ins.id)}`,
        tone: 'info'
      }));

    return [...urgentItems, ...dueItems];
  }, [data, currentUser, referenceDate]);

  if (!currentUser) return null;

  return (
    <div className="relative" ref={wrapRef}>
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={notifications.length > 0 ? `การแจ้งเตือนด่วน ${notifications.length} รายการ` : 'ไม่มีการแจ้งเตือนด่วน'}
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
          aria-label="รายการแจ้งเตือนด่วน"
          className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-80 sm:w-96 bg-white border border-slate-200 rounded-2xl shadow-2xl p-3 animate-modal-in"
        >
          <div className="border-b border-slate-200 pb-2 mb-2 px-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-sm text-slate-900">รายการแจ้งเตือนด่วน ({notifications.length})</span>
              <span className="text-xs text-slate-600">คลิกเพื่อไปที่รายการ</span>
            </div>
            <div className="text-xs text-slate-600 mt-0.5">
              {currentUser.role === ROLES.RESIDENT
                ? 'แสดงเฉพาะคำร้องของห้องคุณที่ยังไม่เสร็จ'
                : 'รวมงานซ่อมอันตราย/ด่วน และรอบตรวจถึงกำหนด'}
            </div>
          </div>

          <div className="space-y-1.5 max-h-80 overflow-y-auto custom-scroll">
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
                        : 'border-slate-200 bg-slate-50 text-slate-900'
                  }`}
                >
                  {n.tone === 'hazard' ? (
                    <AlertTriangle className="w-4 h-4 text-orange-700 shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <CalendarClock className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-bold">{n.title}</div>
                    <div className="text-xs text-slate-700 mt-0.5">{n.detail}</div>
                  </div>
                </button>
              ))
            ) : (
              <div className="text-sm text-slate-600 p-4 text-center">ไม่มีการแจ้งเตือนเร่งด่วนในขณะนี้</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
