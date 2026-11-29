import React, { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { ChevronDown, FileText, Home, KeyRound, Menu, PhoneCall, Wrench, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { RESIDENT_DEMO_UNIT_ID, getRenewalDueStatus } from '../domain/housingRules';
import { useHousing } from '../context/HousingContext';
import { ScgLogo } from '../components/ScgLogo';
import { NotificationBell } from '../components/NotificationBell';
import { AccountMenu } from '../components/AccountMenu';

interface ResidentSubItem {
  to: string;
  label: string;
  isMatch: (pathname: string, search: string) => boolean;
}

interface ResidentNavItem {
  id: string;
  to: string;
  end?: boolean;
  label: string;
  icon: LucideIcon;
  badge?: number;
  subItems?: ResidentSubItem[];
}

export const ResidentLayout: React.FC = () => {
  const { data, currentUser, referenceDate } = useHousing();
  const location = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [openSubmenuId, setOpenSubmenuId] = useState<string | null>(null);
  const navWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileNavOpen(false);
    setOpenSubmenuId(null);
    window.scrollTo(0, 0);
    document.getElementById('main-content')?.focus({ preventScroll: true });
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileNavOpen]);

  const residentHousehold = (data?.households ?? []).find(
    (h) => (currentUser && h.employeeId === currentUser.employeeId) || h.unitId === RESIDENT_DEMO_UNIT_ID
  );
  const residentEmpId = residentHousehold?.employeeId || currentUser?.employeeId || 'EMP-2407';

  const myOpenRepairsCount = (data?.repairs ?? []).filter(
    (r) => r.unitId === RESIDENT_DEMO_UNIT_ID && r.status !== 'COMPLETED'
  ).length;

  const openHousingReqCount = (data?.housingRequests ?? []).filter(
    (r) => r.employeeId === residentEmpId && (r.status === 'PENDING_REVIEW' || r.status === 'IN_ALLOCATION_QUEUE')
  ).length;
  const renewalDue = getRenewalDueStatus(residentHousehold?.nextRenewalDate, referenceDate);
  const housingBadge = openHousingReqCount > 0 ? openHousingReqCount : renewalDue.status !== 'OK' ? 1 : 0;

  const navItems: ResidentNavItem[] = [
    { id: 'home', to: '/resident', end: true, label: 'หน้าแรกของฉัน', icon: Home },
    { id: 'housing', to: '/resident/housing', label: `ข้อมูลห้อง ${RESIDENT_DEMO_UNIT_ID}`, icon: KeyRound },
    {
      id: 'requests',
      to: '/resident/housing-requests',
      label: 'คำร้องเรื่องที่พัก',
      icon: FileText,
      badge: housingBadge,
      subItems: [
        {
          to: '/resident/housing-requests?type=RENEWAL',
          label: 'ยืนยันพักต่อประจำปี',
          isMatch: (p, s) => p === '/resident/housing-requests' && (!s.includes('type=') || s.includes('type=RENEWAL'))
        },
        {
          to: '/resident/housing-requests?type=TRANSFER',
          label: 'ขอย้ายห้อง / เปลี่ยนบ้านพัก',
          isMatch: (p, s) => p === '/resident/housing-requests' && s.includes('type=TRANSFER')
        },
        {
          to: '/resident/housing-requests?type=NEW',
          label: 'ขอเข้าพักใหม่ และดูประวัติคำร้อง',
          isMatch: (p, s) => p === '/resident/housing-requests' && s.includes('type=NEW')
        }
      ]
    },
    {
      id: 'repairs',
      to: '/resident/repairs',
      label: 'แจ้งซ่อมและดูสถานะ',
      icon: Wrench,
      badge: myOpenRepairsCount,
      subItems: [
        {
          to: '/resident/repair-new',
          label: 'แจ้งซ่อมใหม่',
          isMatch: (p) => p === '/resident/repair-new'
        },
        {
          to: '/resident/repairs?filter=OPEN',
          label: 'ดูงานซ่อมที่กำลังดำเนินการ',
          isMatch: (p, s) => p === '/resident/repairs' && s.includes('filter=OPEN')
        },
        {
          to: '/resident/repairs?filter=ALL',
          label: 'ประวัติแจ้งซ่อมทั้งหมดของห้อง',
          isMatch: (p, s) => p === '/resident/repairs' && !s.includes('filter=OPEN')
        }
      ]
    }
  ];

  useEffect(() => {
    if (mobileNavOpen) document.body.classList.add('overflow-hidden');
    else document.body.classList.remove('overflow-hidden');
    return () => document.body.classList.remove('overflow-hidden');
  }, [mobileNavOpen]);

  return (
    <div className="min-h-dvh flex flex-col bg-[#f6f7f9]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-white focus:px-4 focus:py-2 focus:rounded-lg focus:shadow-lg focus:text-[#c8102e] font-semibold"
      >
        ข้ามไปยังเนื้อหาหลัก
      </a>

      <header className="bg-white border-b border-slate-200 border-t-4 border-t-[#c8102e] sticky top-0 z-30">
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2.5 sm:gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="btn-secondary px-3 py-2 text-sm min-h-[44px] shrink-0"
              aria-label="เปิดแถบเมนูหลัก"
              aria-expanded={mobileNavOpen}
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              <span>เมนู</span>
            </button>
            <NavLink to="/resident" className="min-h-[44px] inline-flex items-center min-w-0">
              <ScgLogo
                size="sm"
                title="ระบบสำหรับพนักงานผู้พักอาศัย"
                subtitle={`บ้านพักสวัสดิการ SCG ทุ่งสง • ห้อง ${RESIDENT_DEMO_UNIT_ID}`}
              />
            </NavLink>
          </div>

          <div className="flex items-center gap-2 sm:gap-3" ref={navWrapRef}>
            <NotificationBell />
            <AccountMenu />
          </div>
        </div>
      </header>

      {/* Collapsible Left Side Drawer Navigation (Hidden by default on desktop & mobile) */}
      {mobileNavOpen && (
        <>
          <div
            className="fixed inset-0 bg-slate-900/50 z-40"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside
            aria-label="แถบเมนูพนักงานผู้พักอาศัย"
            className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-white z-50 shadow-2xl border-r border-slate-200 flex flex-col animate-modal-in"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
              <span className="font-bold text-slate-900 text-sm">รายการเมนู</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="btn-secondary px-3 py-1.5 text-xs min-h-[40px]"
                aria-label="ปิดแถบเมนู"
              >
                <X className="w-4 h-4" aria-hidden="true" />
                <span>ปิด</span>
              </button>
            </div>

            <nav aria-label="เมนูบริการพนักงานผู้พักอาศัย" className="flex-1 p-4 space-y-1.5 overflow-y-auto custom-scroll">
              {navItems.map((item) => {
                const Icon = item.icon;
                if (item.subItems && item.subItems.length > 0) {
                  const isExpanded = openSubmenuId === item.id;
                  const isActiveBranch = item.subItems.some((s) => s.isMatch(location.pathname, location.search));
                  return (
                    <div key={item.id} className="space-y-1">
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() => setOpenSubmenuId((prev) => (prev === item.id ? null : item.id))}
                        className={`nav-item w-full cursor-pointer ${
                          isActiveBranch ? 'bg-red-50/70 text-[#c8102e]' : ''
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                          <span className="font-semibold text-sm truncate">{item.label}</span>
                        </span>
                        <span className="flex items-center gap-1.5 shrink-0">
                          {item.badge !== undefined && item.badge > 0 && (
                            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-[#c8102e] text-white tabular-nums">
                              {item.badge}
                            </span>
                          )}
                          <ChevronDown
                            className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                            aria-hidden="true"
                          />
                        </span>
                      </button>
                      {isExpanded && (
                        <div className="ml-4 pl-3 border-l-2 border-slate-200 space-y-1">
                          {item.subItems.map((sub) => (
                            <NavLink
                              key={sub.to}
                              to={sub.to}
                              onClick={() => setMobileNavOpen(false)}
                              className={`flex items-center px-3 py-2.5 rounded-lg text-xs font-semibold min-h-[44px] ${
                                sub.isMatch(location.pathname, location.search)
                                  ? 'bg-red-50 text-[#c8102e]'
                                  : 'text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              {sub.label}
                            </NavLink>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                }
                return (
                  <NavLink
                    key={item.id}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileNavOpen(false)}
                    className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                      <span className="font-semibold text-sm">{item.label}</span>
                    </span>
                  </NavLink>
                );
              })}
            </nav>

            <div className="p-4 border-t border-slate-200 bg-slate-50 text-xs text-slate-600 space-y-1">
              <div className="font-semibold text-slate-900">พนักงานผู้พักอาศัย • ห้อง {RESIDENT_DEMO_UNIT_ID}</div>
              <div>เหตุฉุกเฉินในหมู่บ้านพัก โทร 1199</div>
            </div>
          </aside>
        </>
      )}

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 focus:outline-none"
      >
        <Outlet />
      </main>

      <footer className="bg-white border-t border-slate-200 px-4 sm:px-6 lg:px-8 py-3.5 text-xs sm:text-sm text-slate-600 no-print">
        <div className="w-full max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>บริการพนักงานผู้พักอาศัย • บริษัท ปูนซีเมนต์ไทย (ทุ่งสง) จำกัด</span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#c8102e]">
            <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
            เหตุฉุกเฉินในหมู่บ้านพัก โทร 1199 ตลอด 24 ชม.
          </span>
        </div>
      </footer>
    </div>
  );
};
