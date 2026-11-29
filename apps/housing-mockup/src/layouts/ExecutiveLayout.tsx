import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { BarChart3, Building2, Eye, FileSpreadsheet, Map as MapIcon, Menu, X } from 'lucide-react';
import { formatThaiFullDate } from '../domain/formatters';
import { useHousing } from '../context/HousingContext';
import { ScgLogo } from '../components/ScgLogo';
import { GlobalSearch } from '../components/GlobalSearch';
import { NotificationBell } from '../components/NotificationBell';
import { AccountMenu } from '../components/AccountMenu';

/**
 * Distinct Executive & Oversight Read-Only Portal:
 * Clean white-red reporting chrome with explicit PDPA read-only badge and zero edit tools.
 */
export const ExecutiveLayout: React.FC = () => {
  const { referenceDate } = useHousing();
  const location = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    setMobileNavOpen(false);
    window.scrollTo(0, 0);
    document.getElementById('main-content')?.focus({ preventScroll: true });
  }, [location.pathname]);

  const navItems = [
    { to: '/executive', end: true, label: 'สรุปผู้บริหาร', icon: BarChart3 },
    { to: '/executive/quotas', label: 'รายงานโควตาและทะเบียน', icon: Building2 },
    { to: '/executive/map', label: 'แผนผังสถานะที่พัก', icon: MapIcon },
    { to: '/executive/maintenance', label: 'รายงานงานซ่อมและรอบตรวจ', icon: FileSpreadsheet }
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
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 md:py-0 md:h-16 flex flex-wrap md:flex-nowrap items-center justify-between gap-2 md:gap-4">
          <div className="flex items-center gap-2.5 shrink-0 order-1">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="md:hidden btn-secondary px-3 py-2 text-sm"
              aria-label="เปิดเมนูรายงานผู้บริหาร"
              aria-expanded={mobileNavOpen}
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              <span>เมนู</span>
            </button>
            <NavLink to="/executive" className="min-h-[44px] inline-flex items-center">
              <ScgLogo
                size="sm"
                title="ศูนย์รายงานและกำกับดูแลผู้บริหาร"
                subtitle="บริษัท ปูนซีเมนต์ไทย (ทุ่งสง) จำกัด • อ่านอย่างเดียว"
              />
            </NavLink>
          </div>

          <div className="w-full md:flex-1 md:max-w-md order-3 md:order-2">
            <GlobalSearch />
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0 order-2 md:order-3">
            <NotificationBell />
            <AccountMenu />
          </div>
        </div>

        {/* Executive Horizontal Reporting Navigation + PDPA Read-Only Strip */}
        <div className="border-t border-slate-100 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2">
            <nav aria-label="เมนูรายงานผู้บริหาร" className="hidden md:flex items-center gap-1">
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
                  </NavLink>
                );
              })}
            </nav>

            <div className="py-2 md:py-0 flex items-center gap-2 text-xs font-semibold text-slate-700">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-300 text-slate-800">
                <Eye className="w-3.5 h-3.5 text-[#c8102e]" aria-hidden="true" />
                สิทธิ์กำกับดูแล (อ่านอย่างเดียว • ซ่อนชื่อส่วนบุคคล)
              </span>
              <span className="hidden xl:inline text-slate-600">
                ณ {formatThaiFullDate(referenceDate)}
              </span>
            </div>
          </div>
        </div>

        {mobileNavOpen && (
          <nav
            aria-label="เมนูรายงานผู้บริหาร (มือถือ)"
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
                </NavLink>
              );
            })}
          </nav>
        )}
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 focus:outline-none"
      >
        <Outlet />
      </main>

      <footer className="bg-white border-t border-slate-200 px-4 sm:px-6 py-3 text-xs text-slate-600 no-print">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>ส่วนสวัสดิการบ้านพักพนักงาน • บริษัท ปูนซีเมนต์ไทย (ทุ่งสง) จำกัด</span>
        </div>
      </footer>
    </div>
  );
};
