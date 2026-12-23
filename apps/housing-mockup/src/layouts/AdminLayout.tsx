import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Building2,
  ChevronDown,
  ChevronRight,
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
import { computeRoleInboxCounts, ensureOnboardingCases } from '../domain/onboardingWorkflow';
import { formatThaiFullDate } from '../domain/formatters';
import { useHousing } from '../context/HousingContext';
import { ScgLogo } from '../components/ScgLogo';
import { GlobalSearch } from '../components/GlobalSearch';
import { NotificationBell } from '../components/NotificationBell';
import { AccountMenu } from '../components/AccountMenu';

interface AdminSubMenuItem {
  to: string;
  label: string;
  badge?: number;
  isMatch: (pathname: string, search: string) => boolean;
}

interface AdminNavItem {
  id: string;
  to: string;
  end?: boolean;
  label: string;
  icon: LucideIcon;
  badge?: number;
  badgeTone?: string;
  subItems?: AdminSubMenuItem[];
}

interface AdminNavSection {
  title: string;
  items: AdminNavItem[];
}

const ROUTE_TITLES: Record<string, string[]> = {
  '/admin': ['แผนผังบ้านและห้องพัก'],
  '/admin/overview': ['ภาพรวม'],
  '/admin/map': ['บ้านพัก', 'แผนผังบ้านและห้องพัก'],
  '/admin/allocation': ['บ้านพัก', 'คำร้องและจัดห้องพัก'],
  '/admin/onboarding': ['บ้านพัก', 'เตรียมเข้าพักและส่งมอบ'],
  '/admin/registry': ['บ้านพัก', 'ทะเบียนและสิทธิ์แผนก'],
  '/admin/repairs/new': ['งานซ่อม', 'ช่วยพนักงานแจ้งซ่อม'],
  '/admin/repairs': ['งานซ่อม', 'รายการแจ้งซ่อม'],
  '/admin/preventive': ['งานซ่อม', 'ตรวจตามรอบและอีเมล']
};

export const AdminLayout: React.FC = () => {
  const { data, referenceDate } = useHousing();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [openSubmenus, setOpenSubmenus] = useState<Record<string, boolean>>({});

  // Auto-expand submenu for the currently active route
  useEffect(() => {
    const activeParentId =
      location.pathname.startsWith('/admin/map')
        ? 'map'
        : location.pathname.startsWith('/admin/allocation')
          ? 'allocation'
          : location.pathname.startsWith('/admin/registry')
            ? 'registry'
            : location.pathname === '/admin/repairs'
              ? 'repairs-list'
              : null;
    if (activeParentId) {
      setOpenSubmenus((prev) => ({ ...prev, [activeParentId]: true }));
    }
  }, [location.pathname]);

  useEffect(() => {
    setDrawerOpen(false);
    document.getElementById('main-content')?.focus({ preventScroll: true });
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (drawerOpen) document.body.classList.add('overflow-hidden');
    else document.body.classList.remove('overflow-hidden');
    return () => document.body.classList.remove('overflow-hidden');
  }, [drawerOpen]);

  const toggleSubmenu = (id: string) => {
    setOpenSubmenus((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const pendingAllocCount = data?.pendingRequests.length ?? 0;
  const pendingReviewCount = (data?.housingRequests ?? []).filter((r) => r.status === 'PENDING_REVIEW').length;
  const onboardingCount = data
    ? computeRoleInboxCounts(ensureOnboardingCases(data.onboardingCases)).adminTotal
    : 0;
  const openRepairs = (data?.repairs ?? []).filter((r) => r.status !== 'COMPLETED');
  const hazardCount = openRepairs.filter((r) => r.urgency === 'HAZARDOUS').length;
  const dueInspections = (data?.inspections ?? []).filter(
    (i) => getInspectionDueStatus(i.nextDueDate, referenceDate) !== 'OK'
  ).length;

  const navSections: AdminNavSection[] = [
    {
      title: 'ภาพรวม',
      items: [{ id: 'overview', to: '/admin/overview', end: true, label: 'หน้าแรกภาพรวม', icon: LayoutDashboard }]
    },
    {
      title: 'บ้านพักและจัดสรรห้อง',
      items: [
        {
          id: 'map',
          to: '/admin',
          label: 'แผนผังบ้านและห้องพัก',
          icon: MapIcon,
          subItems: [
            {
              to: '/admin?view=3D',
              label: 'แผนผังแบบ 3 มิติ',
              isMatch: (p, s) =>
                (p === '/admin' || p === '/admin/map') &&
                !s.includes('layer=heatmap') &&
                !s.includes('view=2D') &&
                !s.includes('view=LIST')
            },
            {
              to: '/admin?view=2D',
              label: 'แผนผัง 2 มิติ (แยกชั้น)',
              isMatch: (p, s) =>
                (p === '/admin' || p === '/admin/map') && !s.includes('layer=heatmap') && s.includes('view=2D')
            },
            {
              to: '/admin?view=LIST',
              label: 'ดูแบบตารางรายห้อง',
              isMatch: (p, s) =>
                (p === '/admin' || p === '/admin/map') && !s.includes('layer=heatmap') && s.includes('view=LIST')
            },
            {
              to: '/admin?layer=heatmap',
              label: 'Heatmap ความถี่งานซ่อม',
              isMatch: (p, s) => (p === '/admin' || p === '/admin/map') && s.includes('layer=heatmap')
            }
          ]
        },
        {
          id: 'onboarding',
          to: '/admin/onboarding',
          label: 'เตรียมเข้าพักและส่งมอบ',
          icon: ClipboardCheck,
          badge: onboardingCount,
          badgeTone: 'bg-amber-100 text-amber-950'
        },
        {
          id: 'allocation',
          to: '/admin/allocation',
          label: 'คำร้องและจัดห้องพัก',
          icon: Sparkles,
          badge: pendingAllocCount + pendingReviewCount,
          badgeTone: 'bg-red-100 text-[#991b1b]',
          subItems: [
            {
              to: '/admin/allocation?tab=matching',
              label: 'จับคู่ห้องว่าง 4 ขั้นตอน',
              badge: pendingAllocCount,
              isMatch: (p, s) => p === '/admin/allocation' && !s.includes('tab=intake')
            },
            {
              to: '/admin/allocation?tab=intake',
              label: 'ตรวจคำร้องที่ยื่นเข้ามา',
              badge: pendingReviewCount,
              isMatch: (p, s) => p === '/admin/allocation' && s.includes('tab=intake')
            }
          ]
        },
        {
          id: 'registry',
          to: '/admin/registry',
          label: 'ทะเบียนและสิทธิ์แผนก',
          icon: Building2,
          subItems: [
            {
              to: '/admin/registry?tab=quotas',
              label: 'สรุปสิทธิ์และโอนย้ายรายแผนก',
              isMatch: (p, s) => p === '/admin/registry' && !s.includes('tab=units') && !s.includes('tab=clusters')
            },
            {
              to: '/admin/registry?tab=units',
              label: 'รายชื่อบ้านและลงทะเบียนเพิ่ม',
              isMatch: (p, s) => p === '/admin/registry' && s.includes('tab=units')
            },
            {
              to: '/admin/registry?tab=clusters',
              label: 'กลุ่มวิถีชีวิตเพื่อนบ้าน',
              isMatch: (p, s) => p === '/admin/registry' && s.includes('tab=clusters')
            }
          ]
        }
      ]
    },
    {
      title: 'งานซ่อมและตรวจเช็กบ้านพัก',
      items: [
        { id: 'repairs-new', to: '/admin/repairs/new', label: 'ช่วยพนักงานแจ้งซ่อม', icon: Wrench },
        {
          id: 'repairs-list',
          to: '/admin/repairs',
          end: true,
          label: 'รายการแจ้งซ่อม',
          icon: ClipboardCheck,
          badge: openRepairs.length,
          badgeTone: hazardCount > 0 ? 'bg-orange-700 text-white' : 'bg-slate-200 text-slate-800',
          subItems: [
            {
              to: '/admin/repairs?filter=ALL',
              label: 'งานแจ้งซ่อมทั้งหมด',
              isMatch: (p, s) =>
                p === '/admin/repairs' && !s.includes('filter=HAZARDOUS') && !s.includes('filter=COMPLETED')
            },
            {
              to: '/admin/repairs?filter=HAZARDOUS',
              label: 'เหตุอันตรายเร่งด่วน',
              badge: hazardCount,
              isMatch: (p, s) => p === '/admin/repairs' && s.includes('filter=HAZARDOUS')
            },
            {
              to: '/admin/repairs?filter=COMPLETED',
              label: 'งานที่ซ่อมเสร็จแล้ว',
              isMatch: (p, s) => p === '/admin/repairs' && s.includes('filter=COMPLETED')
            }
          ]
        },
        {
          id: 'preventive',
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
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
        <span className="font-bold text-slate-900 text-sm">รายการเมนู</span>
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
                if (item.subItems && item.subItems.length > 0) {
                  const isExpanded = Boolean(openSubmenus[item.id]);
                  const hasActiveChild = item.subItems.some((sub) => sub.isMatch(location.pathname, location.search));
                  return (
                    <div key={item.id} className="space-y-1">
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        aria-controls={`submenu-${item.id}`}
                        onClick={() => toggleSubmenu(item.id)}
                        className={`nav-item w-full items-center cursor-pointer ${
                          hasActiveChild ? 'active' : ''
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                          <span className="font-semibold text-sm truncate">{item.label}</span>
                        </span>
                        <span className="flex items-center gap-1.5 shrink-0">
                          {item.badge !== undefined && item.badge > 0 && (
                            <span
                              className={`px-2 py-0.5 rounded-full text-xs font-bold tabular-nums ${item.badgeTone}`}
                            >
                              {item.badge}
                            </span>
                          )}
                          {isExpanded ? (
                            <ChevronDown className="w-4 h-4 text-slate-600" aria-hidden="true" />
                          ) : (
                            <ChevronRight className="w-4 h-4 text-slate-600" aria-hidden="true" />
                          )}
                        </span>
                      </button>

                      {isExpanded && (
                        <ul
                          id={`submenu-${item.id}`}
                          className="ml-4 pl-3 border-l-2 border-slate-200 space-y-0.5"
                          aria-label={`เมนูย่อย ${item.label}`}
                        >
                          {item.subItems.map((sub) => {
                            const activeSub = sub.isMatch(location.pathname, location.search);
                            return (
                              <li key={sub.to}>
                                <NavLink
                                  to={sub.to}
                                  className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold min-h-[44px] transition-colors ${
                                    activeSub
                                      ? 'bg-red-50 text-[#c8102e]'
                                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                                  }`}
                                >
                                  <span className="truncate">{sub.label}</span>
                                  {sub.badge !== undefined && sub.badge > 0 && (
                                    <span className="px-1.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-200 text-slate-900 tabular-nums">
                                      {sub.badge}
                                    </span>
                                  )}
                                </NavLink>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  );
                }

                return (
                  <NavLink
                    key={item.id}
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

  const isMapRoute = location.pathname === '/admin' || location.pathname === '/admin/map';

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
              onClick={() => setDrawerOpen((v) => !v)}
              className="btn-secondary px-3 py-2 text-sm min-h-[44px] shrink-0"
              aria-label="เปิดแถบเมนูหลัก"
              aria-expanded={drawerOpen}
            >
              <Menu className="w-5 h-5 sm:w-4 sm:h-4" aria-hidden="true" />
              <span>เมนู</span>
            </button>
            <NavLink to="/admin" className="rounded-lg min-h-[44px] inline-flex items-center shrink-0">
              <ScgLogo
                size="sm"
                title="ระบบบริหารจัดการที่พักอาศัย"
                subtitle="บริษัท ปูนซีเมนต์ไทย (ทุ่งสง) จำกัด"
              />
            </NavLink>
          </div>

          <nav aria-label="ทางลัดหน้าหลักแอดมิน" className="hidden lg:flex items-center gap-1 shrink-0 order-2">
            <NavLink
              to="/admin"
              className={() =>
                `inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  isMapRoute ? 'bg-red-50 text-[#c8102e]' : 'text-slate-700 hover:bg-slate-100'
                }`
              }
            >
              <MapIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>ผัง 3 มิติ</span>
            </NavLink>
            <NavLink
              to="/admin/onboarding"
              className={() =>
                `inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  location.pathname === '/admin/onboarding'
                    ? 'bg-red-50 text-[#c8102e]'
                    : 'text-slate-700 hover:bg-slate-100'
                }`
              }
            >
              <ClipboardCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>เตรียมเข้าพัก</span>
              {onboardingCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-950 border border-amber-300 tabular-nums">
                  {onboardingCount}
                </span>
              )}
            </NavLink>
            <NavLink
              to="/admin/overview"
              className={() =>
                `inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  location.pathname === '/admin/overview'
                    ? 'bg-red-50 text-[#c8102e]'
                    : 'text-slate-700 hover:bg-slate-100'
                }`
              }
            >
              <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>ภาพรวม</span>
            </NavLink>
          </nav>

          <div className="w-full min-w-0 lg:w-52 xl:w-64 lg:shrink-0 order-4 lg:order-3">
            <GlobalSearch />
          </div>

          <div className="flex items-center gap-2 shrink-0 order-3 lg:order-4">
            <NotificationBell />
            <AccountMenu />
          </div>
        </div>
      </header>

      <div className="w-full flex-1 min-h-0 flex relative">
        {drawerOpen && (
          <>
            <div
              className="fixed inset-0 bg-slate-900/50 z-40"
              onClick={() => setDrawerOpen(false)}
              aria-hidden="true"
            />
            <aside
              aria-label="เมนูหลัก"
              className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-white z-50 shadow-2xl border-r border-slate-200 flex flex-col animate-modal-in"
            >
              {renderSidebarNav()}
            </aside>
          </>
        )}

        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {!isMapRoute && (
            <div className="bg-white/90 border-b border-slate-200 no-print">
              <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-0.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-slate-700">
                <nav aria-label="ตำแหน่งหน้าปัจจุบัน" className="flex items-center gap-1.5 flex-wrap">
                  <NavLink
                    to="/admin/overview"
                    className="inline-flex items-center min-h-[44px] font-semibold text-[#c8102e] hover:underline pl-0 pr-2.5 rounded-lg hover:bg-red-50/70"
                  >
                    หน้าหลัก
                  </NavLink>
                  {location.pathname !== '/admin/overview' &&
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
            </div>
          )}

          <main
            id="main-content"
            tabIndex={-1}
            className={
              isMapRoute
                ? 'flex-1 min-h-0 w-full flex flex-col p-0 focus:outline-none overflow-hidden'
                : 'flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 lg:py-8 focus:outline-none'
            }
          >
            <Outlet />
          </main>

          {!isMapRoute && (
            <footer className="border-t border-slate-200 bg-white text-xs text-slate-600 no-print">
              <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-3">
                ส่วนสวัสดิการบ้านพักพนักงาน • บริษัท ปูนซีเมนต์ไทย (ทุ่งสง) จำกัด
              </div>
            </footer>
          )}
        </div>
      </div>
    </div>
  );
};
