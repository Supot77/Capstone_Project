import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronRight, Lock, LogOut, RefreshCw, ShieldCheck, UserCheck, Users, Wrench } from 'lucide-react';
import { USER_ACCOUNTS } from '../domain/housingRules';
import type { Role } from '../domain/types';
import { useHousing } from '../context/HousingContext';
import { AccessibleModal } from './AccessibleModal';
import { Spinner } from './ProgressIndicators';

export const AccountMenu: React.FC = () => {
  const { currentUser, data, loginAsRole, logout, resetDemo, showToast, toggleResidentSelfServicePolicy } = useHousing();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [rolesMenuOpen, setRolesMenuOpen] = useState(true);
  const [policyMenuOpen, setPolicyMenuOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);
  const [pendingPolicyNext, setPendingPolicyNext] = useState<boolean | null>(null);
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

  const handleConfirmLogout = () => {
    setConfirmLogoutOpen(false);
    setOpen(false);
    logout();
    navigate('/login');
    showToast('ออกจากระบบเรียบร้อยแล้ว', 'info');
  };

  const handleConfirmReset = async () => {
    setResetting(true);
    try {
      await resetDemo();
      setConfirmResetOpen(false);
      showToast('คืนค่าข้อมูลตัวอย่างเริ่มต้นเรียบร้อยแล้ว', 'success');
    } finally {
      setResetting(false);
    }
  };

  const handleConfirmPolicy = () => {
    if (pendingPolicyNext === null) return;
    toggleResidentSelfServicePolicy(pendingPolicyNext);
    setPendingPolicyNext(null);
    setOpen(false);
  };

  const roleList: { role: Role; title: string; sub: string; icon: React.ReactNode }[] = [
    {
      role: 'ADMIN',
      title: 'เจ้าหน้าที่ดูแลบ้านพัก (แอดมิน HR)',
      sub: 'คุณสุภาพร นาคพันธ์ • จัดการผัง คำร้อง และส่งมอบ',
      icon: <ShieldCheck className="w-4 h-4 text-[#c8102e] shrink-0" aria-hidden="true" />
    },
    {
      role: 'HR_HEAD',
      title: 'หัวหน้า HR',
      sub: 'คุณสมศรี วัฒนกุล • อนุมัติโมเดลพิเศษ ห้อง และใบ JR',
      icon: <UserCheck className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
    },
    {
      role: 'TECH',
      title: 'ทีมช่างซ่อมบำรุง',
      sub: 'นายวิศิษฏ์ ช่างทอง • ประเมินซ่อมและอัปเดตงาน',
      icon: <Wrench className="w-4 h-4 text-sky-700 shrink-0" aria-hidden="true" />
    },
    {
      role: 'VIEWER',
      title: 'ผู้บริหาร (ดูอย่างเดียว)',
      sub: 'คุณวิชัย สุขสม • ผัง 3D ติดตามคำขอ และภาพรวม',
      icon: <Users className="w-4 h-4 text-slate-700 shrink-0" aria-hidden="true" />
    },
    {
      role: 'RESIDENT',
      title: 'พนักงานผู้พักอาศัย',
      sub: 'นายสมชาย ใจดี • ห้อง D1-203',
      icon: <UserCheck className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
    }
  ];

  const avatarTone =
    currentUser.role === 'ADMIN'
      ? 'bg-[#c8102e] text-white'
      : currentUser.role === 'HR_HEAD'
        ? 'bg-amber-700 text-white'
        : currentUser.role === 'TECH'
          ? 'bg-sky-700 text-white'
          : currentUser.role === 'RESIDENT'
            ? 'bg-emerald-700 text-white'
            : 'bg-slate-800 text-white';

  const currentPolicy = data?.policies.allowResidentSelfServiceRequests ?? true;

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
          <span className="hidden md:block leading-tight max-w-[140px] xl:max-w-none">
            <span className="block text-sm font-bold text-slate-900 truncate">{currentUser.fullName}</span>
            <span className="hidden xl:block text-xs text-slate-600 truncate">{currentUser.positionTitle}</span>
          </span>
          <ChevronDown className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
        </button>

        {open && (
          <div
            role="menu"
            aria-label="บัญชีผู้ใช้งานและการตั้งค่า"
            className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-80 sm:w-96 max-w-[calc(100vw-2rem)] bg-white border border-slate-200 rounded-2xl shadow-2xl p-3 space-y-2.5 animate-modal-in max-h-[85dvh] overflow-y-auto custom-scroll"
          >
            {/* Active Session Profile */}
            <div className="px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-xs font-bold text-[#c8102e]">{currentUser.portalLabel}</div>
              <div className="font-bold text-slate-900 text-sm mt-0.5">{currentUser.fullName}</div>
              <div className="text-xs text-slate-600">
                รหัส {currentUser.employeeId} • {currentUser.departmentLabel}
              </div>
            </div>

            {/* Submenu 1: Presentation Role Switcher */}
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <button
                type="button"
                role="menuitem"
                aria-haspopup="menu"
                aria-expanded={rolesMenuOpen}
                onClick={() => setRolesMenuOpen((v) => !v)}
                className="w-full px-3 py-2.5 bg-slate-50 hover:bg-slate-100 text-left min-h-[44px] flex items-center justify-between gap-2 cursor-pointer"
              >
                <span className="text-xs font-bold text-slate-900">สลับบทบาท (5 บทบาท)</span>
                {rolesMenuOpen ? (
                  <ChevronDown className="w-4 h-4 text-slate-600" aria-hidden="true" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-slate-600" aria-hidden="true" />
                )}
              </button>

              {rolesMenuOpen && (
                <div role="menu" aria-label="เลือกบทบาท" className="p-2 space-y-1.5 bg-white border-t border-slate-200">
                  {roleList.map((item) => {
                    const active = currentUser.role === item.role;
                    return (
                      <button
                        key={item.role}
                        type="button"
                        role="menuitemradio"
                        aria-checked={active}
                        onClick={() => handleQuickSwitch(item.role)}
                        className={`w-full text-left px-3 py-2 rounded-xl border transition-colors min-h-[44px] flex items-start gap-2.5 cursor-pointer ${
                          active
                            ? 'border-[#c8102e] bg-red-50/70'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <span className="mt-0.5">{item.icon}</span>
                        <span className="block min-w-0 flex-1">
                          <span className="flex items-center justify-between gap-2">
                            <span className="font-bold text-xs sm:text-sm text-slate-900">{item.title}</span>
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
              )}
            </div>

            {/* Submenu 2: Simulated Company Policy Submenu */}
            {data && (
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <button
                  type="button"
                  role="menuitem"
                  aria-haspopup="menu"
                  aria-expanded={policyMenuOpen}
                  onClick={() => setPolicyMenuOpen((v) => !v)}
                  className="w-full px-3 py-2.5 bg-slate-50 hover:bg-slate-100 text-left min-h-[44px] flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                      <Lock className="w-3.5 h-3.5 text-[#c8102e]" aria-hidden="true" />
                      <span>นโยบายสิทธิ์ยื่นคำร้อง (ประชุม SCG)</span>
                    </span>
                    <span className="block text-[11px] text-slate-600 mt-0.5">
                      ปัจจุบัน: {currentPolicy ? 'พนักงานยื่นเองได้' : 'ผู้ดูแลบันทึกแทนเท่านั้น'}
                    </span>
                  </span>
                  {policyMenuOpen ? (
                    <ChevronDown className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
                  )}
                </button>

                {policyMenuOpen && (
                  <div
                    role="menu"
                    aria-label="เลือกรูปแบบนโยบายคำร้อง"
                    className="p-2 space-y-1.5 bg-white border-t border-slate-200"
                  >
                    {[
                      {
                        allow: true,
                        title: 'พนักงานยื่นคำร้องเองได้',
                        desc: 'เปิดฟอร์มขอเข้าพัก/ย้าย/พักต่อในหน้าสำหรับพนักงาน'
                      },
                      {
                        allow: false,
                        title: 'ผู้ดูแลรับเรื่องและบันทึกแทนเท่านั้น',
                        desc: 'ปิดการยื่นเอง ฝั่งพนักงานดูผลและสถานะได้อย่างเดียว'
                      }
                    ].map((opt) => {
                      const active = currentPolicy === opt.allow;
                      return (
                        <button
                          key={String(opt.allow)}
                          type="button"
                          role="menuitemradio"
                          aria-checked={active}
                          onClick={() => {
                            if (active) return;
                            setPendingPolicyNext(opt.allow);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-xl border min-h-[44px] cursor-pointer transition-colors ${
                            active
                              ? 'border-[#c8102e] bg-red-50/70'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-900">
                            <span>{opt.title}</span>
                            {active && (
                              <span className="px-2 py-0.5 rounded-full text-[11px] bg-[#c8102e] text-white">เลือกอยู่</span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-600 mt-0.5">{opt.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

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
                onClick={() => {
                  setOpen(false);
                  setConfirmLogoutOpen(true);
                }}
                className="btn-dark text-xs px-3"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>ออกจากระบบ</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Confirm Policy Toggle Modal */}
      <AccessibleModal
        open={pendingPolicyNext !== null}
        title="ยืนยันการเปลี่ยนนโยบายสิทธิ์ยื่นคำร้อง"
        onClose={() => setPendingPolicyNext(null)}
        footer={
          <>
            <button type="button" onClick={() => setPendingPolicyNext(null)} className="btn-secondary">
              ยกเลิก
            </button>
            <button type="button" onClick={handleConfirmPolicy} className="btn-primary">
              ยืนยันปรับนโยบาย
            </button>
          </>
        }
      >
        <div className="space-y-2 text-sm text-slate-700">
          <p>
            ต้องการสลับนโยบายระบบจำลองเป็น:{' '}
            <strong className="text-slate-900">
              {pendingPolicyNext
                ? 'เปิดให้พนักงานยื่นคำร้องที่พักด้วยตนเองได้'
                : 'ให้เจ้าหน้าที่ดูแลบ้านพักรับเรื่องและบันทึกคำร้องแทนเท่านั้น'}
            </strong>
          </p>
          <p className="text-xs text-slate-600">
            การปรับนี้มีผลกับหน้า "คำร้องที่พัก" ของฝั่งพนักงานทันที ใช้สาธิตแนวทางใช้งานจริงในที่ประชุม
          </p>
        </div>
      </AccessibleModal>

      {/* Confirm Reset Demo Modal */}
      <AccessibleModal
        open={confirmResetOpen}
        title="ยืนยันคืนค่าข้อมูลตัวอย่างเริ่มต้น"
        onClose={() => {
          if (!resetting) setConfirmResetOpen(false);
        }}
        footer={
          <>
            <button
              type="button"
              disabled={resetting}
              onClick={() => setConfirmResetOpen(false)}
              className="btn-secondary"
            >
              ยกเลิก
            </button>
            <button type="button" disabled={resetting} onClick={handleConfirmReset} className="btn-primary">
              {resetting && <Spinner size="sm" tone="white" />}
              <span>{resetting ? 'กำลังคืนค่า...' : 'ยืนยันคืนค่าข้อมูลตั้งต้น'}</span>
            </button>
          </>
        }
      >
        <p className="text-slate-700 text-sm sm:text-base">
          การดำเนินการนี้จะล้างข้อมูลการจัดสรร คำร้องแจ้งซ่อม และบันทึกการตรวจที่ทดลองแก้ไขไว้ทั้งหมด
          กลับสู่ข้อมูลตัวอย่างตั้งต้น ({USER_ACCOUNTS.ADMIN.departmentLabel}) ใช่หรือไม่?
        </p>
      </AccessibleModal>

      {/* Confirm Logout Modal */}
      <AccessibleModal
        open={confirmLogoutOpen}
        title="ยืนยันออกจากระบบ"
        onClose={() => setConfirmLogoutOpen(false)}
        footer={
          <>
            <button type="button" onClick={() => setConfirmLogoutOpen(false)} className="btn-secondary">
              ยกเลิก
            </button>
            <button type="button" onClick={handleConfirmLogout} className="btn-dark">
              ยืนยันออกจากระบบ
            </button>
          </>
        }
      >
        <p className="text-slate-700 text-sm sm:text-base">
          ต้องการออกจากระบบบัญชี <strong>{currentUser.fullName}</strong> และกลับไปยังหน้าเข้าสู่ระบบใช่หรือไม่?
        </p>
      </AccessibleModal>
    </>
  );
};
