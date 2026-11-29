import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, RefreshCw, ShieldCheck, UserCheck, Users } from 'lucide-react';
import { USER_ACCOUNTS } from '../domain/housingRules';
import type { Role } from '../domain/types';
import { useHousing } from '../context/HousingContext';
import { AccessibleModal } from './AccessibleModal';

export const AccountMenu: React.FC = () => {
  const { currentUser, loginAsRole, logout, resetDemo, showToast } = useHousing();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!currentUser) return null;

  const handleQuickSwitch = (role: Role) => {
    const acc = loginAsRole(role);
    setOpen(false);
    navigate(acc.portalHomePath);
    showToast(`สลับเข้าใช้งานในสิทธิ์ "${acc.portalLabel}" แล้ว`, 'info');
  };

  const handleLogout = () => {
    setOpen(false);
    logout();
    navigate('/login');
    showToast('ออกจากระบบเรียบร้อยแล้ว', 'info');
  };

  const handleConfirmReset = async () => {
    await resetDemo();
    setConfirmResetOpen(false);
    showToast('คืนค่าข้อมูลตัวอย่างเริ่มต้นเรียบร้อยแล้ว', 'success');
  };

  const roleList: { role: Role; title: string; sub: string; icon: React.ReactNode }[] = [
    {
      role: 'ADMIN',
      title: 'ผู้ดูแลบ้านพัก (Admin)',
      sub: 'คุณสุภาพร นาคพันธ์ • จัดการครบทุกส่วน',
      icon: <ShieldCheck className="w-4 h-4 text-[#c8102e] shrink-0" aria-hidden="true" />
    },
    {
      role: 'RESIDENT',
      title: 'พนักงานผู้พักอาศัย (Resident)',
      sub: 'นายสมชาย ใจดี • ห้อง D1-203 (พอร์ทัลพนักงาน)',
      icon: <UserCheck className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
    },
    {
      role: 'VIEWER',
      title: 'ผู้บริหาร / ผู้กำกับดูแล (Viewer)',
      sub: 'คุณวิชัย สุขสม • อ่านอย่างเดียวและซ่อนข้อมูลส่วนตัว',
      icon: <Users className="w-4 h-4 text-slate-700 shrink-0" aria-hidden="true" />
    }
  ];

  const avatarTone =
    currentUser.role === 'ADMIN'
      ? 'bg-[#c8102e] text-white'
      : currentUser.role === 'RESIDENT'
        ? 'bg-emerald-700 text-white'
        : 'bg-slate-800 text-white';

  return (
    <>
      <div className="relative" ref={wrapRef}>
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-haspopup="menu"
          className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-left min-h-[44px] cursor-pointer"
        >
          <span
            className={`w-8 h-8 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${avatarTone}`}
            aria-hidden="true"
          >
            {currentUser.initials}
          </span>
          <span className="hidden sm:block leading-tight">
            <span className="block text-sm font-bold text-slate-900">{currentUser.fullName}</span>
            <span className="block text-xs text-slate-600">{currentUser.positionTitle}</span>
          </span>
          <ChevronDown className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
        </button>

        {open && (
          <div
            role="menu"
            aria-label="บัญชีผู้ใช้งานและการสลับสิทธิ์ด่วน"
            className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-80 sm:w-96 bg-white border border-slate-200 rounded-2xl shadow-2xl p-3 space-y-3 animate-modal-in"
          >
            {/* Active Session Profile */}
            <div className="px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-xs font-bold text-[#c8102e]">{currentUser.portalLabel}</div>
              <div className="font-bold text-slate-900 text-sm mt-0.5">{currentUser.fullName}</div>
              <div className="text-xs text-slate-600">
                รหัส {currentUser.employeeId} • {currentUser.departmentLabel}
              </div>
            </div>

            {/* Instant Presentation Role Switcher */}
            <div className="space-y-1.5" role="group" aria-label="สลับบทบาททันทีสำหรับนำเสนอ">
              <div className="px-1 text-xs font-bold text-slate-600 flex items-center justify-between">
                <span>สลับบทบาททันที (สำหรับนำเสนอ)</span>
                <span className="text-[11px] font-medium text-slate-600">1 คลิก</span>
              </div>
              {roleList.map((item) => {
                const active = currentUser.role === item.role;
                return (
                  <button
                    key={item.role}
                    type="button"
                    role="menuitemradio"
                    aria-checked={active}
                    onClick={() => handleQuickSwitch(item.role)}
                    className={`w-full text-left px-3 py-2.5 rounded-xl border transition-colors min-h-[44px] flex items-start gap-2.5 cursor-pointer ${
                      active
                        ? 'border-[#c8102e] bg-red-50/70'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <span className="mt-0.5">{item.icon}</span>
                    <span className="block min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm text-slate-900">{item.title}</span>
                        {active && (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#c8102e] text-white">
                            ใช้งานอยู่
                          </span>
                        )}
                      </span>
                      <span className="block text-xs text-slate-600 mt-0.5">{item.sub}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            {/* System Actions */}
            <div className="pt-2 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  setConfirmResetOpen(true);
                }}
                className="btn-secondary text-xs px-3"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>คืนค่าข้อมูลตั้งต้น</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={handleLogout}
                className="btn-dark text-xs px-3"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>ออกจากระบบ</span>
              </button>
            </div>
          </div>
        )}
      </div>

      <AccessibleModal
        open={confirmResetOpen}
        title="ยืนยันคืนค่าข้อมูลตัวอย่างเริ่มต้น"
        onClose={() => setConfirmResetOpen(false)}
        footer={
          <>
            <button type="button" onClick={() => setConfirmResetOpen(false)} className="btn-secondary">
              ยกเลิก
            </button>
            <button type="button" onClick={handleConfirmReset} className="btn-primary">
              ยืนยันคืนค่าข้อมูลตั้งต้น
            </button>
          </>
        }
      >
        <p className="text-slate-700 text-sm sm:text-base">
          การดำเนินการนี้จะล้างข้อมูลการจัดสรร คำร้องแจ้งซ่อม และบันทึกการตรวจที่ทดลองแก้ไขไว้ทั้งหมด
          กลับสู่ข้อมูลตัวอย่างตั้งต้น ({USER_ACCOUNTS.ADMIN.departmentLabel}) ใช่หรือไม่?
        </p>
      </AccessibleModal>
    </>
  );
};
