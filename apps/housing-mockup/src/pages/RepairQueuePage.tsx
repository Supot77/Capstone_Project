import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardEdit,
  Play,
  Plus,
  Search,
  SlidersHorizontal
} from 'lucide-react';
import { RESIDENT_DEMO_UNIT_ID, THAI_MONTH_META, sortRepairsByPriority } from '../domain/housingRules';
import { REPAIR_CATEGORIES, REPAIR_LOCATIONS } from '../domain/nlpSimulator';
import { REPAIR_STATUS_META, URGENCY_META, formatThaiDateTime } from '../domain/formatters';
import type { RepairStatus, RepairTicket, RepairUrgency } from '../domain/types';
import { useHousing } from '../context/HousingContext';
import { RepairStatusBadge, UrgencyBadge } from '../components/StatusBadges';
import { RepairStepper } from '../components/RepairStepper';
import { AccessibleModal } from '../components/AccessibleModal';
import { FilterChipsBar, type ActiveFilterChip } from '../components/FilterChipsBar';
import { RepairAnalyticsPanel } from '../components/RepairAnalyticsPanel';

type StatusFilter = 'ALL' | 'OPEN' | 'HAZARDOUS' | RepairStatus;
type SourceFilter = 'ALL' | 'AI' | 'EDITED' | 'MANUAL';
type SortMode = 'PRIORITY' | 'NEWEST' | 'OLDEST';

const FILTER_TABS: { id: StatusFilter; label: string; hazardTone?: boolean }[] = [
  { id: 'ALL', label: 'ทั้งหมด' },
  { id: 'OPEN', label: 'ยังไม่ปิด' },
  { id: 'HAZARDOUS', label: 'อันตราย', hazardTone: true },
  { id: 'RECEIVED', label: 'รับเรื่อง' },
  { id: 'IN_PROGRESS', label: 'กำลังดำเนินการ' },
  { id: 'ON_HOLD', label: 'รอดำเนินการ' },
  { id: 'COMPLETED', label: 'เสร็จสิ้น' }
];

const HOLD_REASON_CHIPS = [
  'รอเบิกอะไหล่จากคลังพัสดุ',
  'รอผู้รับเหมาภายนอกเข้าพื้นที่',
  'รอผู้พักนัดวันเวลาเข้าซ่อม'
];

export const RepairQueuePage: React.FC<{
  scope: 'admin' | 'resident' | 'executive';
  embedded?: boolean;
}> = ({ scope, embedded = false }) => {
  const { data, updateRepairStatus, showToast } = useHousing();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const paramFilter = searchParams.get('filter') as StatusFilter | null;
  const paramTicket = searchParams.get('ticket');
  const paramCat = searchParams.get('cat');
  const paramFrom = searchParams.get('from');
  const paramTo = searchParams.get('to');
  const paramMonth = searchParams.get('month');

  // All multi-condition filters
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(paramFilter || 'ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>(paramCat || 'ALL');
  const [urgencyFilter, setUrgencyFilter] = useState<'ALL' | RepairUrgency>('ALL');
  const [locationFilter, setLocationFilter] = useState<string>('ALL');
  const [buildingFilter, setBuildingFilter] = useState<string>('ALL');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('ALL');
  const [dateFrom, setDateFrom] = useState(paramFrom || '');
  const [dateTo, setDateTo] = useState(paramTo || '');
  const [monthFilter, setMonthFilter] = useState<string>(paramMonth || 'ALL');
  const [sortMode, setSortMode] = useState<SortMode>('PRIORITY');
  const [searchText, setSearchText] = useState('');
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(false);

  // Status Update Modal (Admin only)
  const [editTicket, setEditTicket] = useState<RepairTicket | null>(null);
  const [nextStatus, setNextStatus] = useState<RepairStatus>('IN_PROGRESS');
  const [holdReason, setHoldReason] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);

  // Quick Transition Confirmation Modal (so all confirmations use Modal Dialog)
  const [quickConfirmTarget, setQuickConfirmTarget] = useState<{
    ticket: RepairTicket;
    nextStatus: 'IN_PROGRESS' | 'COMPLETED';
  } | null>(null);
  const [quickConfirmNote, setQuickConfirmNote] = useState('');

  const resetAllFilters = () => {
    setStatusFilter('ALL');
    setCategoryFilter('ALL');
    setUrgencyFilter('ALL');
    setLocationFilter('ALL');
    setBuildingFilter('ALL');
    setSourceFilter('ALL');
    setDateFrom('');
    setDateTo('');
    setMonthFilter('ALL');
    setSortMode('PRIORITY');
    setSearchText('');
  };

  useEffect(() => {
    if (paramTicket) {
      resetAllFilters();
      window.setTimeout(() => {
        const el = document.getElementById(`ticket-card-${paramTicket}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
      return;
    }
    if (paramFilter && FILTER_TABS.some((t) => t.id === paramFilter)) {
      setStatusFilter(paramFilter);
    }
    if (paramCat !== null) {
      setCategoryFilter(paramCat || 'ALL');
    }
    if (paramFrom !== null) {
      setDateFrom(paramFrom);
    }
    if (paramTo !== null) {
      setDateTo(paramTo);
    }
    if (paramMonth !== null) {
      setMonthFilter(paramMonth || 'ALL');
    }
  }, [paramFilter, paramTicket, paramCat, paramFrom, paramTo, paramMonth]);

  const unitBuildingMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const u of data?.units ?? []) map.set(u.id, u.building);
    return map;
  }, [data]);

  const baseRepairs = useMemo(() => {
    if (!data) return [];
    const sorted = sortRepairsByPriority(data.repairs);
    if (scope === 'resident') {
      return sorted.filter((r) => r.unitId === RESIDENT_DEMO_UNIT_ID);
    }
    return sorted;
  }, [data, scope]);

  // Tab live counts across scope's tickets
  const tabCounts = useMemo<Record<StatusFilter, number>>(() => {
    const c: Record<StatusFilter, number> = {
      ALL: baseRepairs.length,
      OPEN: 0,
      HAZARDOUS: 0,
      RECEIVED: 0,
      IN_PROGRESS: 0,
      ON_HOLD: 0,
      COMPLETED: 0
    };
    for (const r of baseRepairs) {
      c[r.status] += 1;
      if (r.status !== 'COMPLETED') {
        c.OPEN += 1;
        if (r.urgency === 'HAZARDOUS') c.HAZARDOUS += 1;
      }
    }
    return c;
  }, [baseRepairs]);

  const filteredRepairs = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const list = baseRepairs.filter((r) => {
      if (statusFilter === 'OPEN' && r.status === 'COMPLETED') return false;
      if (statusFilter === 'HAZARDOUS' && (r.urgency !== 'HAZARDOUS' || r.status === 'COMPLETED')) {
        return false;
      }
      if (
        ['RECEIVED', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED'].includes(statusFilter) &&
        r.status !== statusFilter
      ) {
        return false;
      }
      if (categoryFilter !== 'ALL' && r.category !== categoryFilter) return false;
      if (urgencyFilter !== 'ALL' && r.urgency !== urgencyFilter) return false;
      if (locationFilter !== 'ALL' && r.locationInUnit !== locationFilter) return false;
      if (buildingFilter !== 'ALL' && unitBuildingMap.get(r.unitId) !== buildingFilter) return false;
      if (sourceFilter === 'MANUAL' && !r.isFallbackManual) return false;
      if (sourceFilter === 'EDITED' && !r.userEdited) return false;
      if (sourceFilter === 'AI' && (r.isFallbackManual || r.userEdited)) return false;

      const day = String(r.createdAt).slice(0, 10);
      if (dateFrom && day < dateFrom) return false;
      if (dateTo && day > dateTo) return false;
      if (monthFilter !== 'ALL' && String(r.createdAt).slice(5, 7) !== monthFilter) return false;

      if (!q) return true;
      const matchReporter =
        scope !== 'executive' && r.reporterName.toLowerCase().includes(q);
      return (
        r.id.toLowerCase().includes(q) ||
        r.unitId.toLowerCase().includes(q) ||
        r.summary.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.locationInUnit.toLowerCase().includes(q) ||
        matchReporter
      );
    });

    if (sortMode === 'NEWEST') {
      return [...list].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    }
    if (sortMode === 'OLDEST') {
      return [...list].sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
    }
    return list;
  }, [
    baseRepairs,
    statusFilter,
    categoryFilter,
    urgencyFilter,
    locationFilter,
    buildingFilter,
    sourceFilter,
    dateFrom,
    dateTo,
    sortMode,
    searchText,
    monthFilter,
    unitBuildingMap,
    scope
  ]);

  if (!data) return null;

  const isExecutive = scope === 'executive';
  const isAdmin = scope === 'admin';
  const isResident = scope === 'resident';

  const extraFilterCount = [
    locationFilter !== 'ALL',
    buildingFilter !== 'ALL',
    sourceFilter !== 'ALL',
    Boolean(dateFrom),
    Boolean(dateTo),
    monthFilter !== 'ALL',
    sortMode !== 'PRIORITY'
  ].filter(Boolean).length;

  const activeChips: ActiveFilterChip[] = [];
  if (statusFilter !== 'ALL') {
    const lbl = FILTER_TABS.find((t) => t.id === statusFilter)?.label || statusFilter;
    activeChips.push({ key: 'st', label: `สถานะ: ${lbl}`, onRemove: () => setStatusFilter('ALL') });
  }
  if (searchText.trim()) {
    activeChips.push({ key: 'q', label: `คำค้น: "${searchText.trim()}"`, onRemove: () => setSearchText('') });
  }
  if (categoryFilter !== 'ALL') {
    activeChips.push({ key: 'cat', label: `หมวด: ${categoryFilter}`, onRemove: () => setCategoryFilter('ALL') });
  }
  if (urgencyFilter !== 'ALL') {
    activeChips.push({
      key: 'urg',
      label: `เร่งด่วน: ${URGENCY_META[urgencyFilter].label}`,
      onRemove: () => setUrgencyFilter('ALL')
    });
  }
  if (locationFilter !== 'ALL') {
    activeChips.push({ key: 'loc', label: `ตำแหน่ง: ${locationFilter}`, onRemove: () => setLocationFilter('ALL') });
  }
  if (buildingFilter !== 'ALL') {
    activeChips.push({ key: 'bld', label: `อาคาร: ${buildingFilter}`, onRemove: () => setBuildingFilter('ALL') });
  }
  if (sourceFilter !== 'ALL') {
    const sMap: Record<SourceFilter, string> = {
      ALL: '',
      AI: 'ระบบช่วยกรอกข้อมูล',
      EDITED: 'พนักงานแก้ไขข้อมูล',
      MANUAL: 'กรอกแบบฟอร์มเอง'
    };
    activeChips.push({ key: 'src', label: `ที่มา: ${sMap[sourceFilter]}`, onRemove: () => setSourceFilter('ALL') });
  }
  if (dateFrom) {
    activeChips.push({ key: 'from', label: `ตั้งแต่: ${dateFrom}`, onRemove: () => setDateFrom('') });
  }
  if (dateTo) {
    activeChips.push({ key: 'to', label: `ถึง: ${dateTo}`, onRemove: () => setDateTo('') });
  }
  if (monthFilter !== 'ALL') {
    const mMeta = THAI_MONTH_META.find((m) => m.monthKey === monthFilter);
    activeChips.push({
      key: 'mon',
      label: `เดือน: ${mMeta ? mMeta.fullLabel : monthFilter}`,
      onRemove: () => setMonthFilter('ALL')
    });
  }
  if (sortMode !== 'PRIORITY') {
    activeChips.push({
      key: 'sort',
      label: `เรียง: ${sortMode === 'NEWEST' ? 'ล่าสุดก่อน' : 'เก่าสุดก่อน'}`,
      onRemove: () => setSortMode('PRIORITY')
    });
  }

  const openEditModal = (ticket: RepairTicket) => {
    setEditTicket(ticket);
    setNextStatus(ticket.status === 'RECEIVED' ? 'IN_PROGRESS' : ticket.status);
    setHoldReason(ticket.holdReason || '');
    setStatusNote('');
    setModalError(null);
  };

  const openQuickAdvanceModal = (ticket: RepairTicket, target: 'IN_PROGRESS' | 'COMPLETED') => {
    setQuickConfirmTarget({ ticket, nextStatus: target });
    setQuickConfirmNote(
      target === 'IN_PROGRESS'
        ? 'เจ้าหน้าที่รับงานและเริ่มเข้าตรวจสอบซ่อมบำรุง'
        : 'ดำเนินการซ่อมบำรุงเสร็จเรียบร้อย'
    );
  };

  const handleQuickAdvanceConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickConfirmTarget) return;
    const { ticket, nextStatus: target } = quickConfirmTarget;
    const res = updateRepairStatus(ticket.id, target, '', quickConfirmNote.trim());
    setQuickConfirmTarget(null);
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    showToast(
      `อัปเดต ${ticket.id} เป็น "${REPAIR_STATUS_META[target].label}" แล้ว`,
      'success'
    );
  };

  const handleStatusSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTicket) return;
    const res = updateRepairStatus(editTicket.id, nextStatus, holdReason, statusNote);
    if (!res.ok) {
      setModalError(res.error);
      return;
    }
    setEditTicket(null);
    showToast(
      `อัปเดต ${editTicket.id} เป็น "${REPAIR_STATUS_META[nextStatus].label}" แล้ว`,
      'success'
    );
  };

  return (
    <div className="space-y-4">
      {!embedded && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-slate-900">
            {isResident
              ? `คำร้องแจ้งซ่อมห้อง ${RESIDENT_DEMO_UNIT_ID}`
              : isExecutive
                ? 'รายงานรายการงานซ่อม'
                : 'รายการงานซ่อม'}
          </h1>

          {(isAdmin || isResident) && (
            <div className="flex flex-wrap items-center gap-2">
              {isAdmin && (
                <button
                  type="button"
                  aria-expanded={showAnalytics}
                  aria-controls="admin-repair-analytics-panel"
                  onClick={() => setShowAnalytics((v) => !v)}
                  className="btn-secondary text-sm min-h-[44px]"
                >
                  <BarChart3 className="w-4 h-4" aria-hidden="true" />
                  <span>{showAnalytics ? 'ซ่อนกราฟสถิติ' : 'ดูกราฟสถิติ'}</span>
                  {showAnalytics ? (
                    <ChevronUp className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate(isResident ? '/resident/repair-new' : '/admin/repairs/new')}
                className="btn-primary text-sm min-h-[44px]"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{isResident ? 'แจ้งซ่อมใหม่' : 'รับแจ้งซ่อมใหม่'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {isAdmin && showAnalytics && (
        <div id="admin-repair-analytics-panel">
          <RepairAnalyticsPanel
            repairs={baseRepairs}
            units={data.units}
            compact
            onInspectCategory={(cat, yr) => {
              setStatusFilter('ALL');
              setCategoryFilter(cat);
              setMonthFilter('ALL');
              if (yr !== 'ALL') {
                setDateFrom(`${yr}-01-01`);
                setDateTo(`${yr}-12-31`);
              } else {
                setDateFrom('');
                setDateTo('');
              }
              showToast(`กรองรายการงานซ่อมหมวด "${cat}" แล้ว`, 'info');
            }}
            onInspectMonth={(yr, monthKey) => {
              setStatusFilter('ALL');
              setCategoryFilter('ALL');
              if (yr !== 'ALL') {
                const lastDay = new Date(Number(yr), Number(monthKey), 0).getDate();
                setDateFrom(`${yr}-${monthKey}-01`);
                setDateTo(`${yr}-${monthKey}-${String(lastDay).padStart(2, '0')}`);
                setMonthFilter('ALL');
              } else {
                setDateFrom('');
                setDateTo('');
                setMonthFilter(monthKey);
              }
              const mLabel = THAI_MONTH_META.find((m) => m.monthKey === monthKey)?.fullLabel ?? monthKey;
              showToast(`กรองรายการงานซ่อมเดือน${mLabel}แล้ว`, 'info');
            }}
          />
        </div>
      )}

      {/* Status Filter Tabs with Live Counts */}
      <div role="tablist" aria-label="กรองตามสถานะงานซ่อม" className="flex flex-wrap gap-2">
        {FILTER_TABS.map((tab) => {
          const active = statusFilter === tab.id;
          const count = tabCounts[tab.id];
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setStatusFilter(tab.id)}
              className={`tab-pill ${
                active ? (tab.hazardTone ? 'is-active-hazard' : 'is-active') : ''
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-xs font-bold tabular-nums ${
                  active
                    ? tab.hazardTone
                      ? 'bg-orange-700 text-white'
                      : 'bg-[#c8102e] text-white'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Multi-Condition Filter Bar (Progressive Disclosure) */}
      <section className="app-card p-4 space-y-3" aria-label="ตัวกรองงานซ่อม">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end">
          <div className="lg:col-span-4">
            <label htmlFor="repair-search-input" className="block text-xs font-semibold text-slate-700 mb-1">
              ค้นหารหัส / ห้อง / อาการ
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="repair-search-input"
                type="search"
                autoComplete="off"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="REP-001, D1-103, ปลั๊กไฟ..."
                className="input-control pl-10"
              />
            </div>
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="repair-cat-select" className="block text-xs font-semibold text-slate-700 mb-1">
              หมวดงาน
            </label>
            <select
              id="repair-cat-select"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="input-control"
            >
              <option value="ALL">ทุกหมวดงาน</option>
              {REPAIR_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="repair-urg-select" className="block text-xs font-semibold text-slate-700 mb-1">
              ระดับความเร่งด่วน
            </label>
            <select
              id="repair-urg-select"
              value={urgencyFilter}
              onChange={(e) => setUrgencyFilter(e.target.value as 'ALL' | RepairUrgency)}
              className="input-control"
            >
              <option value="ALL">ทุกระดับ</option>
              <option value="HAZARDOUS">อันตรายเร่งด่วน</option>
              <option value="URGENT">ด่วน</option>
              <option value="NORMAL">ปกติ</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <button
              type="button"
              onClick={() => setMoreFiltersOpen((v) => !v)}
              aria-expanded={moreFiltersOpen}
              className={`btn-secondary w-full text-xs px-3 ${
                moreFiltersOpen || extraFilterCount > 0 ? 'border-[#c8102e] text-[#991b1b] bg-red-50/40' : ''
              }`}
            >
              <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>ตัวกรองเพิ่ม{extraFilterCount > 0 ? ` (${extraFilterCount})` : ''}</span>
            </button>
          </div>
        </div>

        {moreFiltersOpen && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 pt-3 border-t border-slate-200">
            <div>
              <label htmlFor="repair-loc-select" className="block text-xs font-semibold text-slate-700 mb-1">
                ตำแหน่งในที่พัก
              </label>
              <select
                id="repair-loc-select"
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                className="input-control"
              >
                <option value="ALL">ทุกตำแหน่ง</option>
                {REPAIR_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            {!isResident && (
              <div>
                <label htmlFor="repair-bld-select" className="block text-xs font-semibold text-slate-700 mb-1">
                  โซน / อาคาร
                </label>
                <select
                  id="repair-bld-select"
                  value={buildingFilter}
                  onChange={(e) => setBuildingFilter(e.target.value)}
                  className="input-control"
                >
                  <option value="ALL">ทุกโซน</option>
                  <option value="โซน A">โซน A</option>
                  <option value="โซน B">โซน B</option>
                  <option value="หอพัก 1">หอพัก 1</option>
                  <option value="หอพัก 2">หอพัก 2</option>
                </select>
              </div>
            )}

            <div>
              <label htmlFor="repair-src-select" className="block text-xs font-semibold text-slate-700 mb-1">
                ที่มาคำร้อง
              </label>
              <select
                id="repair-src-select"
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value as SourceFilter)}
                className="input-control"
              >
                <option value="ALL">ทั้งหมด</option>
                <option value="AI">ระบบช่วยกรอกข้อมูล</option>
                <option value="EDITED">พนักงานแก้ไขข้อมูล</option>
                <option value="MANUAL">กรอกแบบฟอร์มเอง</option>
              </select>
            </div>

            <div>
              <label htmlFor="repair-date-from" className="block text-xs font-semibold text-slate-700 mb-1">
                ตั้งแต่วันที่
              </label>
              <input
                id="repair-date-from"
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="input-control"
              />
            </div>

            <div>
              <label htmlFor="repair-date-to" className="block text-xs font-semibold text-slate-700 mb-1">
                ถึงวันที่
              </label>
              <input
                id="repair-date-to"
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="input-control"
              />
            </div>

            <div>
              <label htmlFor="repair-sort-select" className="block text-xs font-semibold text-slate-700 mb-1">
                เรียงลำดับ
              </label>
              <select
                id="repair-sort-select"
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                className="input-control"
              >
                <option value="PRIORITY">เร่งด่วนสุดก่อน</option>
                <option value="NEWEST">แจ้งล่าสุดก่อน</option>
                <option value="OLDEST">แจ้งเก่าสุดก่อน</option>
              </select>
            </div>
          </div>
        )}

        <FilterChipsBar
          chips={activeChips}
          onResetAll={resetAllFilters}
          matchedCount={filteredRepairs.length}
          totalCount={baseRepairs.length}
          unitLabel="ใบงาน"
        />
      </section>

      {/* Ticket Cards */}
      <div className="space-y-4">
        {filteredRepairs.length > 0 ? (
          filteredRepairs.map((r) => {
            const isTarget = paramTicket === r.id;
            const isOpenHazard = r.urgency === 'HAZARDOUS' && r.status !== 'COMPLETED';
            return (
              <article
                key={r.id}
                id={`ticket-card-${r.id}`}
                className={`app-card p-5 space-y-4 transition-shadow ${
                  isOpenHazard ? 'border-orange-300 bg-orange-50/25' : ''
                } ${isTarget ? 'target-highlight' : ''}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-base text-slate-900">
                        {r.id} • ห้อง {r.unitId}
                      </span>
                      <UrgencyBadge urgency={r.urgency} />
                      <RepairStatusBadge status={r.status} />
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-800">
                        {r.category} • {r.locationInUnit}
                      </span>
                    </div>
                    <p className="text-sm sm:text-base font-semibold text-slate-900">{r.summary}</p>
                    <div className="text-xs text-slate-600">
                      {formatThaiDateTime(r.createdAt)} • ผู้แจ้ง:{' '}
                      <strong className="text-slate-800">
                        {isExecutive ? 'สงวนชื่อส่วนบุคคล' : r.reporterName}
                      </strong>
                      {r.isFallbackManual && ' • กรอกเอง'}
                      {r.userEdited && ' • แก้ไขผลถอด'}
                    </div>
                  </div>

                  {/* Admin 1-Click Quick Next-Step + Status Modal Trigger */}
                  {isAdmin && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {r.status === 'RECEIVED' && (
                        <button
                          type="button"
                          onClick={() => openQuickAdvanceModal(r, 'IN_PROGRESS')}
                          className={isOpenHazard ? 'btn-hazard text-sm' : 'btn-primary text-sm'}
                        >
                          <Play className="w-4 h-4" aria-hidden="true" />
                          <span>เริ่มซ่อม</span>
                        </button>
                      )}
                      {(r.status === 'IN_PROGRESS' || r.status === 'ON_HOLD') && (
                        <button
                          type="button"
                          onClick={() => openQuickAdvanceModal(r, 'COMPLETED')}
                          className="btn-primary text-sm"
                        >
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          <span>ปิดงานซ่อม</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditModal(r)}
                        className="btn-secondary text-sm"
                      >
                        <ClipboardEdit className="w-4 h-4" aria-hidden="true" />
                        <span>อัปเดตสถานะ</span>
                      </button>
                    </div>
                  )}
                </div>

                <RepairStepper repair={r} />

                <details className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                  <summary className="flex items-center justify-between gap-2 px-4 py-2.5 min-h-[44px] cursor-pointer text-sm font-semibold text-slate-800 hover:bg-slate-50 list-none">
                    <span>รายละเอียดและประวัติ ({r.history.length})</span>
                    <ChevronDown className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
                  </summary>
                  <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-3 text-xs sm:text-sm">
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-700">
                      <strong className="text-slate-900">ข้อความแจ้ง:</strong> {r.maskedText || r.summary}
                    </div>
                    <ol className="space-y-1.5 border-l-2 border-slate-200 pl-3.5">
                      {r.history.map((h, i) => (
                        <li key={i} className="text-xs text-slate-700">
                          <span className="font-bold text-slate-900">
                            {REPAIR_STATUS_META[h.status]?.label || h.status}
                          </span>{' '}
                          • {formatThaiDateTime(h.at)} •{' '}
                          <span>{isExecutive ? 'เจ้าหน้าที่ในระบบ' : h.by}</span>
                          <div className="text-slate-600 mt-0.5">{h.note}</div>
                        </li>
                      ))}
                    </ol>
                  </div>
                </details>
              </article>
            );
          })
        ) : (
          <div className="app-card p-10 text-center space-y-3">
            <p className="text-sm text-slate-700 font-medium">ไม่พบคำร้องตามเงื่อนไขที่เลือก</p>
            {activeChips.length > 0 && (
              <button type="button" onClick={resetAllFilters} className="btn-secondary text-sm">
                ล้างตัวกรองทั้งหมด
              </button>
            )}
          </div>
        )}
      </div>

      {/* Admin Status Modal */}
      <AccessibleModal
        open={Boolean(editTicket)}
        onClose={() => setEditTicket(null)}
        title={`อัปเดตสถานะ — ${editTicket?.id || ''}`}
        footer={
          <>
            <button type="button" onClick={() => setEditTicket(null)} className="btn-secondary text-sm">
              ยกเลิก
            </button>
            <button type="submit" form="repair-status-form" className="btn-primary text-sm">
              บันทึกสถานะใหม่
            </button>
          </>
        }
      >
        {editTicket && (
          <form id="repair-status-form" onSubmit={handleStatusSave} className="space-y-4 text-sm">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm space-y-1">
              <div className="font-bold text-slate-900">
                {editTicket.id} • ห้อง {editTicket.unitId} ({editTicket.category})
              </div>
              <div className="text-slate-700">{editTicket.summary}</div>
            </div>

            <div>
              <label htmlFor="modal-repair-status" className="block text-sm font-semibold text-slate-900 mb-1.5">
                สถานะใหม่
              </label>
              <select
                id="modal-repair-status"
                value={nextStatus}
                onChange={(e) => {
                  setNextStatus(e.target.value as RepairStatus);
                  setModalError(null);
                }}
                className="input-control"
              >
                <option value="RECEIVED">รับเรื่อง</option>
                <option value="IN_PROGRESS">กำลังดำเนินการ</option>
                <option value="ON_HOLD">รอดำเนินการ (ระบุเหตุผล)</option>
                <option value="COMPLETED">เสร็จสิ้น</option>
              </select>
            </div>

            {nextStatus === 'ON_HOLD' && (
              <div className="space-y-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-300">
                <label htmlFor="modal-hold-reason" className="block text-sm font-bold text-amber-950">
                  เหตุผลที่พักรอดำเนินการ <span className="text-[#c8102e]">*</span>
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {HOLD_REASON_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => {
                        setHoldReason(chip);
                        setModalError(null);
                      }}
                      className="tab-pill text-xs bg-white"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
                <textarea
                  id="modal-hold-reason"
                  rows={2}
                  value={holdReason}
                  onChange={(e) => {
                    setHoldReason(e.target.value);
                    setModalError(null);
                  }}
                  placeholder="ระบุเหตุผลที่รอดำเนินการ"
                  className={`input-control py-2 bg-white ${modalError ? 'input-invalid' : ''}`}
                />
              </div>
            )}

            <div>
              <label htmlFor="modal-status-note" className="block text-sm font-semibold text-slate-900 mb-1.5">
                บันทึกเพิ่มเติม (ไม่บังคับ)
              </label>
              <textarea
                id="modal-status-note"
                rows={2}
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder="เช่น ประสานช่างไฟฟ้าเข้าตรวจสอบแล้ว"
                className="input-control py-2"
              />
            </div>

            {modalError && (
              <div role="alert" className="p-3 rounded-xl bg-orange-50 border border-orange-300 text-orange-950 font-medium">
                {modalError}
              </div>
            )}
          </form>
        )}
      </AccessibleModal>

      {/* Quick Advance Confirmation Modal */}
      <AccessibleModal
        open={Boolean(quickConfirmTarget)}
        onClose={() => setQuickConfirmTarget(null)}
        title={
          quickConfirmTarget?.nextStatus === 'COMPLETED'
            ? `ยืนยันปิดงานซ่อม — ${quickConfirmTarget.ticket.id}`
            : `ยืนยันเริ่มดำเนินการซ่อม — ${quickConfirmTarget?.ticket.id || ''}`
        }
        footer={
          <>
            <button type="button" onClick={() => setQuickConfirmTarget(null)} className="btn-secondary text-sm">
              ยกเลิก
            </button>
            <button type="submit" form="quick-repair-confirm-form" className="btn-primary text-sm">
              ยืนยันบันทึกสถานะ
            </button>
          </>
        }
      >
        {quickConfirmTarget && (
          <form id="quick-repair-confirm-form" onSubmit={handleQuickAdvanceConfirm} className="space-y-4 text-sm">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <div className="font-bold text-slate-900">
                {quickConfirmTarget.ticket.id} • ห้อง {quickConfirmTarget.ticket.unitId} ({quickConfirmTarget.ticket.category})
              </div>
              <div className="text-slate-700">{quickConfirmTarget.ticket.summary}</div>
              <div className="text-xs font-semibold text-[#c8102e] pt-1">
                เปลี่ยนสถานะเป็น: {REPAIR_STATUS_META[quickConfirmTarget.nextStatus].label}
              </div>
            </div>
            <div>
              <label htmlFor="quick-repair-note" className="block text-xs font-bold text-slate-800 mb-1">
                บันทึกการดำเนินการ
              </label>
              <textarea
                id="quick-repair-note"
                rows={2}
                value={quickConfirmNote}
                onChange={(e) => setQuickConfirmNote(e.target.value)}
                className="input-control py-2"
              />
            </div>
          </form>
        )}
      </AccessibleModal>
    </div>
  );
};
