import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { ClipboardList, Home, KeyRound, Menu, PhoneCall, Wrench, X } from 'lucide-react';
import { RESIDENT_DEMO_UNIT_ID } from '../domain/housingRules';
import { useHousing } from '../context/HousingContext';
import { ScgLogo } from '../components/ScgLogo';
import { NotificationBell } from '../components/NotificationBell';
import { AccountMenu } from '../components/AccountMenu';

/**
 * Distinct Employee Self-Service Portal Layout:
 * Clean top navigation bar with white-red SCG styling, zero admin sidebar/quota clutter.
 */
export const ResidentLayout: React.FC = () => {
  const { data } = useHousing();
  const location = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    setMobileNavOpen(false);
    window.scrollTo(0, 0);
    document.getElementById('main-content')?.focus({ preventScroll: true });
  }, [location.pathname]);

  const myOpenRepairsCount = (data?.repairs ?? []).filter(
    (r) => r.unitId === RESIDENT_DEMO_UNIT_ID && r.status !== 'COMPLETED'
  ).length;

  const navItems = [
    { to: '/resident', end: true, label: 'หน้าหลักของฉัน', icon: Home },
    { to: '/resident/housing', label: `ข้อมูลห้อง ${RESIDENT_DEMO_UNIT_ID}`, icon: KeyRound },
    { to: '/resident/repair-new', label: 'แจ้งซ่อมออนไลน์', icon: Wrench },
    {
      to: '/resident/repairs',
      label: 'ติดตามคำร้องของฉัน',
      icon: ClipboardList,
      badge: myOpenRepairsCount
    }
  ];

  return (
    <div className="min-h-dvh flex flex-col bg-[#f6f7f9]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-white focus:px-4 focus:py-2 focus:rounded-lg focus:shadow-lg focus:text-[#c8102e] font-semibold"
      >
        ข้ามไปยังเนื้อหาหลัก
      </a>

      <header className="bg-white border-b border-slate-200 border-t-4 border-t-[#c8102e] sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="md:hidden btn-secondary px-3 py-2 text-sm"
              aria-label="เปิดเมนูพอร์ทัลพนักงาน"
              aria-expanded={mobileNavOpen}
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              <span>เมนู</span>
            </button>
            <NavLink to="/resident" className="min-h-[44px] inline-flex items-center">
              <ScgLogo
                size="sm"
                title="พอร์ทัลพนักงานผู้พักอาศัย"
                subtitle={`บ้านพักสวัสดิการ SCG ทุ่งสง • ห้อง ${RESIDENT_DEMO_UNIT_ID}`}
              />
            </NavLink>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <NotificationBell />
            <AccountMenu />
          </div>
        </div>

        {/* Desktop Clean Horizontal Self-Service Nav */}
        <nav
          aria-label="เมนูบริการพนักงานผู้พักอาศัย"
          className="hidden md:block border-t border-slate-100 bg-white"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 min-h-[46px] transition-colors ${
                      isActive
                        ? 'border-[#c8102e] text-[#c8102e] bg-red-50/40'
                        : 'border-transparent text-slate-700 hover:text-slate-900 hover:bg-slate-50'
                    }`
                  }
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  <span>{item.label}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-[#c8102e] text-white tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </div>
        </nav>

        {/* Mobile Nav Collapse */}
        {mobileNavOpen && (
          <nav
            aria-label="เมนูบริการพนักงาน (มือถือ)"
            className="md:hidden border-t border-slate-200 bg-white p-3 space-y-1.5 shadow-lg"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                    <span className="font-semibold text-sm">{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-[#c8102e] text-white tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        )}
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 focus:outline-none"
      >
        <Outlet />
      </main>

      <footer className="bg-white border-t border-slate-200 px-4 sm:px-6 py-4 text-xs text-slate-600 no-print">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-slate-800 font-semibold">
            <PhoneCall className="w-4 h-4 text-[#c8102e]" aria-hidden="true" />
            <span>เหตุฉุกเฉินไฟฟ้า/แก๊ส ตลอด 24 ชม.: ป้อม รปภ. หมู่บ้านพัก โทรภายใน 1199</span>
          </div>
          <span>ส่วนสวัสดิการบ้านพักพนักงาน • บริษัท ปูนซีเมนต์ไทย (ทุ่งสง) จำกัด</span>
        </div>
      </footer>
    </div>
  );
};
