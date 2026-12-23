import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { BarChart3, Box, Building2, ClipboardCheck, Menu, X } from 'lucide-react';
import { useHousing } from '../context/HousingContext';
import { computeRoleInboxCounts, ensureOnboardingCases } from '../domain/onboardingWorkflow';
import { ScgLogo } from '../components/ScgLogo';
import { GlobalSearch } from '../components/GlobalSearch';
import { NotificationBell } from '../components/NotificationBell';
import { AccountMenu } from '../components/AccountMenu';

export const HrHeadLayout: React.FC = () => {
  const { data } = useHousing();
  const location = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const pendingCount = data
    ? computeRoleInboxCounts(ensureOnboardingCases(data.onboardingCases)).hrTotal
    : 0;

  useEffect(() => {
    setMobileNavOpen(false);
    window.scrollTo(0, 0);
    document.getElementById('main-content')?.focus({ preventScroll: true });
  }, [location.pathname, location.search]);

  const isMapRoute = location.pathname === '/hr-head' || location.pathname === '/hr-head/map';

  const navLinks = [
    { to: '/hr-head', active: isMapRoute, label: 'ผัง 3 มิติ', icon: Box, badge: 0 },
    {
      to: '/hr-head/approvals',
      active: location.pathname === '/hr-head/approvals',
      label: 'อนุมัติ',
      icon: ClipboardCheck,
      badge: pendingCount
    },
    {
      to: '/hr-head/summary',
      active: location.pathname === '/hr-head/summary',
      label: 'ภาพรวม',
      icon: BarChart3,
      badge: 0
    },
    {
      to: '/hr-head/quotas',
      active: location.pathname === '/hr-head/quotas',
      label: 'โควตา',
      icon: Building2,
      badge: 0
    }
  ];

  return (
    <div className={`flex flex-col bg-[#f6f7f9] ${isMapRoute ? 'h-dvh overflow-hidden' : 'min-h-dvh'}`}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-white focus:px-4 focus:py-2 focus:rounded-lg focus:shadow-lg focus:text-[#c8102e] font-semibold"
      >
        ข้ามไปยังเนื้อหาหลัก
      </a>

      <header className="bg-white border-b border-slate-200 border-t-4 border-t-[#c8102e] sticky top-0 z-30 shrink-0">
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-2.5 lg:py-0 lg:h-16 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5 lg:gap-3">
          <div className="flex items-center gap-2.5 shrink-0 order-1">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="lg:hidden btn-secondary px-3 py-2 text-sm min-h-[44px] shrink-0"
              aria-label="เปิดแถบเมนูหลัก"
              aria-expanded={mobileNavOpen}
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              <span>เมนู</span>
            </button>
            <NavLink to="/hr-head" className="min-h-[44px] inline-flex items-center shrink-0">
              <ScgLogo
                size="sm"
                title="ศูนย์อนุมัติหัวหน้า HR"
                subtitle="บริษัท ปูนซีเมนต์ไทย (ทุ่งสง) จำกัด"
              />
            </NavLink>
          </div>

          <nav aria-label="เมนูหัวหน้า HR" className="hidden lg:flex items-center gap-1 shrink-0 order-2">
            {navLinks.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={() =>
                    `inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                      item.active ? 'bg-red-50 text-[#c8102e]' : 'text-slate-700 hover:bg-slate-100'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                  {item.badge > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#c8102e] text-white tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>

          <div className="w-full min-w-0 lg:w-56 xl:w-64 lg:shrink-0 order-4 lg:order-3">
            <GlobalSearch />
          </div>

          <div className="flex items-center gap-2 shrink-0 order-3 lg:order-4">
            <NotificationBell />
            <AccountMenu />
          </div>
        </div>
      </header>

      {mobileNavOpen && (
        <>
          <div
            className="fixed inset-0 bg-slate-900/50 z-40"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-white z-50 shadow-2xl border-r border-slate-200 flex flex-col animate-modal-in">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
              <span className="font-bold text-slate-900 text-sm">เมนูหัวหน้า HR</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="btn-secondary px-3 py-1.5 text-xs min-h-[40px]"
              >
                ปิด
              </button>
            </div>
            <nav className="flex-1 p-4 space-y-1.5">
              {navLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileNavOpen(false)}
                    className={() => `nav-item ${item.active ? 'active' : ''}`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                      <span className="font-semibold text-sm">{item.label}</span>
                    </span>
                    {item.badge > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-xs font-extrabold bg-[#c8102e] text-white">
                        {item.badge}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </nav>
          </aside>
        </>
      )}

      <main
        id="main-content"
        tabIndex={-1}
        className={
          isMapRoute
            ? 'flex-1 min-h-0 w-full flex flex-col p-0 focus:outline-none overflow-hidden'
            : 'flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 focus:outline-none'
        }
      >
        <Outlet />
      </main>

      {!isMapRoute && (
        <footer className="bg-white border-t border-slate-200 px-4 sm:px-6 lg:px-8 py-3 text-xs text-slate-600 no-print">
          <div className="w-full max-w-[1440px] mx-auto">
            ส่วนสวัสดิการบ้านพักพนักงาน • บริษัท ปูนซีเมนต์ไทย (ทุ่งสง) จำกัด
          </div>
        </footer>
      )}
    </div>
  );
};
