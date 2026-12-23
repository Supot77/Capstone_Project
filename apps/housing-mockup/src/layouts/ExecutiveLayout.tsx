import React, { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BarChart3,
  Box,
  Building2,
  ChevronDown,
  ClipboardCheck,
  FileSpreadsheet,
  Menu,
  X
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useHousing } from '../context/HousingContext';
import { computeRoleInboxCounts, ensureOnboardingCases } from '../domain/onboardingWorkflow';
import { ScgLogo } from '../components/ScgLogo';
import { GlobalSearch } from '../components/GlobalSearch';
import { NotificationBell } from '../components/NotificationBell';
import { AccountMenu } from '../components/AccountMenu';

interface ExecSubItem {
  to: string;
  label: string;
  isMatch: (pathname: string, search: string) => boolean;
}

interface ExecNavItem {
  id: string;
  to: string;
  end?: boolean;
  label: string;
  icon: LucideIcon;
  subItems?: ExecSubItem[];
}

export const ExecutiveLayout: React.FC = () => {
  const { data } = useHousing();
  const location = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [openSubmenuId, setOpenSubmenuId] = useState<string | null>(null);
  const navRef = useRef<HTMLDivElement>(null);

  const pendingApprovalsCount = data
    ? computeRoleInboxCounts(ensureOnboardingCases(data.onboardingCases)).hrTotal
    : 0;

  useEffect(() => {
    setMobileNavOpen(false);
    setOpenSubmenuId(null);
    window.scrollTo(0, 0);
    document.getElementById('main-content')?.focus({ preventScroll: true });
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    document.body.classList.add('overflow-hidden');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('overflow-hidden');
      document.removeEventListener('keydown', onKey);
    };
  }, [mobileNavOpen]);

  const navItems: ExecNavItem[] = [
    {
      id: 'map',
      to: '/executive',
      end: true,
      label: 'แผนผัง 3 มิติ (หน้าแรก)',
      icon: Box,
      subItems: [
        {
          to: '/executive?view=3D',
          label: 'แผนผังแบบ 3 มิติ',
          isMatch: (p, s) =>
            (p === '/executive' || p === '/executive/map') &&
            !s.includes('layer=heatmap') &&
            !s.includes('view=2D') &&
            !s.includes('view=LIST')
        },
        {
          to: '/executive?view=2D',
          label: 'แผนผัง 2 มิติ (แยกชั้น)',
          isMatch: (p, s) =>
            (p === '/executive' || p === '/executive/map') &&
            !s.includes('layer=heatmap') &&
            s.includes('view=2D')
        },
        {
          to: '/executive?view=LIST',
          label: 'ดูแบบตารางรายห้อง',
          isMatch: (p, s) =>
            (p === '/executive' || p === '/executive/map') &&
            !s.includes('layer=heatmap') &&
            s.includes('view=LIST')
        },
        {
          to: '/executive?layer=heatmap',
          label: 'Heatmap ความถี่งานซ่อม',
          isMatch: (p, s) =>
            (p === '/executive' || p === '/executive/map') && s.includes('layer=heatmap')
        }
      ]
    },
    {
      id: 'cases',
      to: '/executive/cases',
      label: 'ติดตามคำขอเข้าพัก',
      icon: ClipboardCheck
    },
    {
      id: 'summary',
      to: '/executive/summary',
      label: 'รายงานภาพรวมผู้บริหาร',
      icon: BarChart3,
      subItems: [
        {
          to: '/executive/summary',
          label: 'ภาพรวม & จุดต้องจับตา',
          isMatch: (p, s) => p === '/executive/summary' && !s.includes('tab=')
        },
        {
          to: '/executive/summary?tab=quota',
          label: 'โควตา Plan vs Actual & โซนที่พัก',
          isMatch: (p, s) => p === '/executive/summary' && s.includes('tab=quota')
        },
        {
          to: '/executive/summary?tab=cost',
          label: 'งบซ่อม • ใบ JR • ซ่อมใหญ่ • พึงพอใจ',
          isMatch: (p, s) => p === '/executive/summary' && s.includes('tab=cost')
        },
        {
          to: '/executive/summary?tab=preventive',
          label: 'บำรุงรักษาเชิงรุก & Heatmap',
          isMatch: (p, s) => p === '/executive/summary' && s.includes('tab=preventive')
        }
      ]
    },
    {
      id: 'quotas',
      to: '/executive/quotas',
      label: 'ทะเบียนและสิทธิ์แผนก',
      icon: Building2,
      subItems: [
        {
          to: '/executive/quotas?tab=quotas',
          label: 'สรุปสิทธิ์รายแผนก',
          isMatch: (p, s) => p === '/executive/quotas' && !s.includes('tab=units') && !s.includes('tab=clusters')
        },
        {
          to: '/executive/quotas?tab=units',
          label: 'รายชื่อบ้านและห้องพัก',
          isMatch: (p, s) => p === '/executive/quotas' && s.includes('tab=units')
        },
        {
          to: '/executive/quotas?tab=clusters',
          label: 'กลุ่มวิถีชีวิตผู้พักอาศัย',
          isMatch: (p, s) => p === '/executive/quotas' && s.includes('tab=clusters')
        }
      ]
    },
    { id: 'maint', to: '/executive/maintenance', label: 'รายงานงานซ่อมและตรวจอาคาร', icon: FileSpreadsheet }
  ];

  const isMapRoute = location.pathname === '/executive' || location.pathname === '/executive/map';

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
              className="btn-secondary px-3 py-2 text-sm min-h-[44px] shrink-0"
              aria-label="เปิดแถบเมนูหลัก"
              aria-expanded={mobileNavOpen}
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              <span>เมนู</span>
            </button>
            <NavLink to="/executive" className="min-h-[44px] inline-flex items-center shrink-0">
              <ScgLogo
                size="sm"
                title="พอร์ทัลผู้บริหาร"
                subtitle="บริษัท ปูนซีเมนต์ไทย (ทุ่งสง) จำกัด"
              />
            </NavLink>
          </div>

          <nav aria-label="ทางลัดหน้าหลักผู้บริหาร" className="hidden lg:flex items-center gap-1 shrink-0 order-2">
            <NavLink
              to="/executive"
              end
              className={() =>
                `inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  location.pathname === '/executive' || location.pathname === '/executive/map'
                    ? 'bg-red-50 text-[#c8102e]'
                    : 'text-slate-700 hover:bg-slate-100'
                }`
              }
            >
              <Box className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>ผัง 3 มิติ</span>
            </NavLink>
            <NavLink
              to="/executive/cases"
              className={() =>
                `inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  location.pathname === '/executive/cases'
                    ? 'bg-red-50 text-[#c8102e]'
                    : 'text-slate-700 hover:bg-slate-100'
                }`
              }
            >
              <ClipboardCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>ติดตามคำขอ</span>
              {pendingApprovalsCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-950 border border-amber-300 tabular-nums">
                  {pendingApprovalsCount}
                </span>
              )}
            </NavLink>
            <NavLink
              to="/executive/summary"
              className={() =>
                `inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  location.pathname === '/executive/summary'
                    ? 'bg-red-50 text-[#c8102e]'
                    : 'text-slate-700 hover:bg-slate-100'
                }`
              }
            >
              <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>ภาพรวม</span>
            </NavLink>
          </nav>

          <div className="w-full min-w-0 lg:w-52 xl:w-64 lg:shrink-0 order-4 lg:order-3">
            <GlobalSearch />
          </div>

          <div className="flex items-center gap-2 shrink-0 order-3 lg:order-4" ref={navRef}>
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
            aria-label="แถบเมนูรายงานผู้บริหาร"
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

            <nav aria-label="เมนูรายงานผู้บริหาร" className="flex-1 p-4 space-y-1.5 overflow-y-auto custom-scroll">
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
                        <ChevronDown
                          className={`w-4 h-4 shrink-0 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                          aria-hidden="true"
                        />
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
              <div className="font-semibold text-slate-900">พอร์ทัลผู้บริหาร SCG ทุ่งสง</div>
              <div>ผัง 3 มิติ • ติดตามคำขอ • ภาพรวม</div>
            </div>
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
          <div className="w-full max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2">
            <span>ส่วนสวัสดิการบ้านพักพนักงาน • บริษัท ปูนซีเมนต์ไทย (ทุ่งสง) จำกัด</span>
          </div>
        </footer>
      )}
    </div>
  );
};
