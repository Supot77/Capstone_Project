import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Building2,
  ClipboardCheck,
  LayoutDashboard,
  MailCheck,
  Map as MapIcon,
  Menu,
  Sparkles,
  Wrench,
  X
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { getInspectionDueStatus } from '../domain/housingRules';
import { formatThaiFullDate } from '../domain/formatters';
import { useHousing } from '../context/HousingContext';
import { ScgLogo } from '../components/ScgLogo';
import { GlobalSearch } from '../components/GlobalSearch';
import { NotificationBell } from '../components/NotificationBell';
import { AccountMenu } from '../components/AccountMenu';

interface AdminNavItem {
  to: string;
  end?: boolean;
  label: string;
  icon: LucideIcon;
  badge?: number;
  badgeTone?: string;
}

interface AdminNavSection {
  title: string;
  items: AdminNavItem[];
}

const ROUTE_TITLES: Record<string, string[]> = {
  '/admin': ['ภาพรวม'],
  '/admin/map': ['ที่พัก', 'แผนผังที่พัก'],
  '/admin/allocation': ['ที่พัก', 'จัดสรรที่พัก'],
  '/admin/registry': ['ที่พัก', 'ทะเบียนและโควตา'],
  '/admin/repairs/new': ['งานซ่อม', 'รับแจ้งซ่อม'],
  '/admin/repairs': ['งานซ่อม', 'รายการงานซ่อม'],
  '/admin/preventive': ['งานซ่อม', 'ตรวจตามรอบและอีเมล']
};

export const AdminLayout: React.FC = () => {
  const { data, referenceDate } = useHousing();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    setDrawerOpen(false);
    document.getElementById('main-content')?.focus({ preventScroll: true });
  }, [location.pathname]);

  useEffect(() => {
    if (drawerOpen) document.body.classList.add('overflow-hidden');
    else document.body.classList.remove('overflow-hidden');
    return () => document.body.classList.remove('overflow-hidden');
  }, [drawerOpen]);

  const pendingAllocCount = data?.pendingRequests.length ?? 0;
  const openRepairs = (data?.repairs ?? []).filter((r) => r.status !== 'COMPLETED');
  const hazardCount = openRepairs.filter((r) => r.urgency === 'HAZARDOUS').length;
  const dueInspections = (data?.inspections ?? []).filter(
    (i) => getInspectionDueStatus(i.nextDueDate, referenceDate) !== 'OK'
  ).length;

  const navSections: AdminNavSection[] = [
    {
      title: 'ภาพรวม',
      items: [{ to: '/admin', end: true, label: 'ภาพรวมปฏิบัติงาน', icon: LayoutDashboard }]
    },
    {
      title: 'ที่พักและการจัดสรร',
      items: [
        { to: '/admin/map', label: 'แผนผังที่พัก 3 มิติ', icon: MapIcon },
        {
          to: '/admin/allocation',
          label: 'จัดสรรที่พัก',
          icon: Sparkles,
          badge: pendingAllocCount,
          badgeTone: 'bg-red-100 text-[#991b1b]'
        },
        { to: '/admin/registry', label: 'ทะเบียนและโควตา', icon: Building2 }
      ]
    },
    {
      title: 'แจ้งซ่อมและตรวจตามรอบ',
      items: [
        { to: '/admin/repairs/new', label: 'รับแจ้งซ่อม', icon: Wrench },
        {
          to: '/admin/repairs',
          end: true,
          label: 'รายการงานซ่อม',
          icon: ClipboardCheck,
          badge: openRepairs.length,
          badgeTone: hazardCount > 0 ? 'bg-orange-700 text-white' : 'bg-slate-200 text-slate-800'
        },
        {
          to: '/admin/preventive',
          label: 'ตรวจตามรอบและอีเมล',
          icon: MailCheck,
          badge: dueInspections,
          badgeTone: dueInspections > 0 ? 'bg-amber-100 text-amber-950' : 'bg-slate-100 text-slate-700'
        }
      ]
    }
  ];

  const crumbs = ROUTE_TITLES[location.pathname] ?? ['ภาพรวม'];

  const renderSidebarNav = () => (
    <div className="flex flex-col h-full">
      <div className="lg:hidden flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
        <span className="font-bold text-slate-900 text-sm">เมนูหลัก</span>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="btn-secondary px-3 py-1.5 text-xs"
          aria-label="ปิดแถบเมนู"
        >
          <X className="w-4 h-4" aria-hidden="true" />
          <span>ปิด</span>
        </button>
      </div>

      <nav aria-label="เมนูหลักผู้ดูแลบ้านพัก" className="flex-1 p-4 space-y-5 overflow-y-auto custom-scroll">
        {navSections.map((sec) => (
          <div key={sec.title}>
            <div className="px-2.5 mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-600">
              {sec.title}
            </div>
            <div className="space-y-1">
              {sec.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) => `nav-item items-center ${isActive ? 'active' : ''}`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                      <span className="font-semibold text-sm truncate">{item.label}</span>
                    </span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span
                        className={`shrink-0 px-2 py-0.5 rounded-full text-xs font-bold tabular-nums ${item.badgeTone}`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-4 border-t border-slate-200 bg-slate-50 text-xs text-slate-700 space-y-1">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-slate-900">SCG ทุ่งสง</span>
          <span className="inline-flex items-center gap-1.5 text-emerald-800 font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-600" aria-hidden="true" /> ออนไลน์
          </span>
        </div>
        <div className="text-slate-600">
          {data?.units.length ?? 24} หน่วย • อีเมลสรุป 07:00 น.
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh flex flex-col bg-[#f6f7f9]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-white focus:px-4 focus:py-2 focus:rounded-lg focus:shadow-lg focus:text-[#c8102e] font-semibold"
      >
        ข้ามไปยังเนื้อหาหลัก
      </a>

      <header className="bg-white border-b border-slate-200 border-t-4 border-t-[#c8102e] sticky top-0 z-30">
        <div className="w-full px-4 sm:px-6 py-2 md:py-0 md:h-16 flex flex-wrap md:flex-nowrap items-center justify-between gap-2 md:gap-4">
          <div className="flex items-center gap-2.5 shrink-0 order-1">
            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              className="lg:hidden btn-secondary px-2.5 sm:px-3 py-2 text-sm"
              aria-label="เปิดแถบเมนูหลัก"
              aria-expanded={drawerOpen}
            >
              <Menu className="w-5 h-5 sm:w-4 sm:h-4" aria-hidden="true" />
              <span className="hidden sm:inline">เมนู</span>
            </button>
            <NavLink to="/admin" className="rounded-lg min-h-[44px] inline-flex items-center">
              <ScgLogo
                title="ระบบบริหารจัดการที่พักอาศัย"
                subtitle="บริษัท ปูนซีเมนต์ไทย (ทุ่งสง) จำกัด"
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
      </header>

      <div className="w-full flex-1 flex relative">
        <aside className="hidden lg:flex lg:flex-col w-[272px] shrink-0 bg-white border-r border-slate-200 min-h-[calc(100dvh-4.25rem)] sticky top-[4.25rem] self-start">
          {renderSidebarNav()}
        </aside>

        {drawerOpen && (
          <>
            <div
              className="fixed inset-0 bg-slate-900/50 z-40 lg:hidden"
              onClick={() => setDrawerOpen(false)}
              aria-hidden="true"
            />
            <aside className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-white z-50 shadow-2xl lg:hidden">
              {renderSidebarNav()}
            </aside>
          </>
        )}

        <div className="flex-1 flex flex-col min-w-0">
          <div className="bg-white/90 border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-0.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-slate-700 no-print">
            <nav aria-label="ตำแหน่งหน้าปัจจุบัน" className="flex items-center gap-1.5 flex-wrap">
              <NavLink
                to="/admin"
                className="inline-flex items-center min-h-[44px] font-semibold text-[#c8102e] hover:underline px-2 rounded-lg hover:bg-red-50/70"
              >
                หน้าหลัก
              </NavLink>
              {location.pathname !== '/admin' &&
                crumbs.map((part, i) => (
                  <React.Fragment key={part}>
                    <span className="text-slate-500" aria-hidden="true">
                      /
                    </span>
                    <span className={i === crumbs.length - 1 ? 'font-semibold text-slate-900' : 'text-slate-700'}>
                      {part}
                    </span>
                  </React.Fragment>
                ))}
            </nav>
            <div className="text-slate-600 font-medium hidden sm:block">
              {formatThaiFullDate(referenceDate)}
            </div>
          </div>

          <main id="main-content" tabIndex={-1} className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full focus:outline-none">
            <Outlet />
          </main>

          <footer className="px-4 sm:px-6 lg:px-8 py-3 border-t border-slate-200 bg-white text-xs text-slate-600 no-print">
            ส่วนสวัสดิการบ้านพักพนักงาน • บริษัท ปูนซีเมนต์ไทย (ทุ่งสง) จำกัด
          </footer>
        </div>
      </div>
    </div>
  );
};
