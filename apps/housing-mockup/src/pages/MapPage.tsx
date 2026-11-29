import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUp,
  Box,
  Building2,
  List,
  Map as MapIcon,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Wrench
} from 'lucide-react';
import { DEPT_LABELS, MAINTENANCE_META, OCCUPANCY_META, SHIFT_LABELS } from '../domain/formatters';
import type { Household, HousingUnit } from '../domain/types';
import { useHousing } from '../context/HousingContext';
import {
  MaintenanceBadge,
  OccupancyBadge,
  RepairStatusBadge,
  UrgencyBadge
} from '../components/StatusBadges';
import { AccessibleModal } from '../components/AccessibleModal';
import type { FloorCameraPreset } from '../components/VillageMap3D';
import { FilterChipsBar, type ActiveFilterChip } from '../components/FilterChipsBar';

import { Spinner } from '../components/ProgressIndicators';

const VillageMap3D = lazy(() =>
  import('../components/VillageMap3D').then((m) => ({ default: m.VillageMap3D }))
);

const FLOOR_TABS: { id: FloorCameraPreset; label: string }[] = [
  { id: 'ALL', label: 'ทั้งหมด (24)' },
  { id: 'HOUSE', label: 'บ้านเดี่ยว A–B' },
  { id: 'D1_F2', label: 'หอ 1 ชั้น 2' },
  { id: 'D1_F1', label: 'หอ 1 ชั้น 1' },
  { id: 'D2_F2', label: 'หอ 2 ชั้น 2' },
  { id: 'D2_F1', label: 'หอ 2 ชั้น 1' }
];

function unitMatchesFloor(u: HousingUnit, filter: FloorCameraPreset): boolean {
  if (filter === 'ALL') return true;
  if (filter === 'HOUSE') return u.type === 'HOUSE';
  if (filter === 'D1_F2') return u.building === 'หอพัก 1' && u.floor === 2;
  if (filter === 'D1_F1') return u.building === 'หอพัก 1' && u.floor === 1;
  if (filter === 'D2_F2') return u.building === 'หอพัก 2' && u.floor === 2;
  if (filter === 'D2_F1') return u.building === 'หอพัก 2' && u.floor === 1;
  return true;
}

function getSvgStyle(u: HousingUnit): { fill: string; stroke: string; text: string; dashed: boolean } {
  if (u.maintenanceStatus === 'MAJOR_REPAIR') {
    return {
      fill: 'var(--map-major-fill)',
      stroke: 'var(--map-major-stroke)',
      text: 'var(--map-major-text)',
      dashed: true
    };
  }
  if (u.occupancyStatus === 'VACANT') {
    return {
      fill: 'var(--map-vacant-fill)',
      stroke: 'var(--map-vacant-stroke)',
      text: 'var(--map-vacant-text)',
      dashed: false
    };
  }
  if (u.occupancyStatus === 'RESERVED') {
    return {
      fill: 'var(--map-reserved-fill)',
      stroke: 'var(--map-reserved-stroke)',
      text: 'var(--map-reserved-text)',
      dashed: false
    };
  }
  return {
    fill: 'var(--map-occupied-fill)',
    stroke: 'var(--map-occupied-stroke)',
    text: 'var(--map-occupied-text)',
    dashed: false
  };
}

export const MapPage: React.FC<{ readOnly?: boolean }> = ({ readOnly = false }) => {
  const { data, setUnitMaintenanceStatus, showToast } = useHousing();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const paramUnit = searchParams.get('unit');
  const paramView = searchParams.get('view');
  const highlightUnit = searchParams.get('highlight');
  const returnReq = searchParams.get('returnReq');

  const [viewMode, setViewMode] = useState<'3D' | '2D' | 'LIST'>(
    paramView === '2D' || paramView === 'LIST' ? paramView : '3D'
  );

  useEffect(() => {
    if (paramView === '3D' || paramView === '2D' || paramView === 'LIST') {
      setViewMode(paramView);
    }
  }, [paramView]);
  const [floorFilter, setFloorFilter] = useState<FloorCameraPreset>('ALL');
  const [selectedId, setSelectedId] = useState<string>(paramUnit || 'D1-103');

  // Full multi-condition filters
  const [searchText, setSearchText] = useState('');
  const [occFilter, setOccFilter] = useState('ALL');
  const [maintFilter, setMaintFilter] = useState('ALL');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [genderFilter, setGenderFilter] = useState('ALL');
  const [petFilter, setPetFilter] = useState('ALL');
  const [shiftFilter, setShiftFilter] = useState('ALL');
  const [clusterFilter, setClusterFilter] = useState('ALL');
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false);

  // Refs for auto-scroll on mobile/tablet
  const mapTopRef = useRef<HTMLDivElement>(null);
  const inspectorRef = useRef<HTMLElement>(null);

  // Major-repair toggle modal state
  const [majorModalOpen, setMajorModalOpen] = useState(false);
  const [majorReason, setMajorReason] = useState('');
  const [majorError, setMajorError] = useState<string | null>(null);

  useEffect(() => {
    if (paramUnit && data?.units.some((u) => u.id === paramUnit)) {
      setSelectedId(paramUnit);
      setFloorFilter('ALL');
    }
  }, [paramUnit, data]);

  const occupantsByUnit = useMemo(() => {
    const map = new Map<string, Household[]>();
    for (const h of data?.households ?? []) {
      const list = map.get(h.unitId) || [];
      list.push(h);
      map.set(h.unitId, list);
    }
    return map;
  }, [data]);

  const householdsByUnit = useMemo(() => {
    const map = new Map<string, Household>();
    for (const h of data?.households ?? []) {
      if (!map.has(h.unitId)) map.set(h.unitId, h);
    }
    return map;
  }, [data]);

  const clustersById = useMemo(() => {
    const map = new Map<string, NonNullable<typeof data>['clusters'][number]>();
    for (const c of data?.clusters ?? []) map.set(c.id, c);
    return map;
  }, [data]);

  const matchedUnits = useMemo(() => {
    if (!data) return [];
    const q = searchText.trim().toLowerCase();
    return data.units.filter((u) => {
      if (!unitMatchesFloor(u, floorFilter)) return false;
      if (occFilter === 'VACANT_READY') {
        if (!(u.occupancyStatus === 'VACANT' && u.maintenanceStatus !== 'MAJOR_REPAIR')) return false;
      } else if (occFilter !== 'ALL' && u.occupancyStatus !== occFilter) {
        return false;
      }
      if (maintFilter === 'HAS_ISSUE') {
        if (u.maintenanceStatus === 'NORMAL') return false;
      } else if (maintFilter !== 'ALL' && u.maintenanceStatus !== maintFilter) {
        return false;
      }
      if (genderFilter !== 'ALL' && u.genderPolicy !== genderFilter) return false;
      if (petFilter === 'YES' && !u.petsAllowed) return false;
      if (petFilter === 'NO' && u.petsAllowed) return false;

      const occs = occupantsByUnit.get(u.id) || [];
      if (
        deptFilter !== 'ALL' &&
        !occs.some((hh) => hh.originDepartment === deptFilter || hh.currentDepartment === deptFilter)
      ) {
        return false;
      }
      if (shiftFilter !== 'ALL' && !occs.some((hh) => hh.shift === shiftFilter)) return false;
      if (clusterFilter !== 'ALL' && !occs.some((hh) => hh.lifestyleClusterId === clusterFilter)) return false;

      if (q) {
        const matchUnit =
          u.id.toLowerCase().includes(q) ||
          u.zone.toLowerCase().includes(q) ||
          u.typeLabel.toLowerCase().includes(q);
        const matchHh =
          !readOnly &&
          occs.some(
            (hh) => hh.residentName.toLowerCase().includes(q) || hh.employeeId.toLowerCase().includes(q)
          );
        if (!matchUnit && !matchHh) return false;
      }
      return true;
    });
  }, [
    data,
    floorFilter,
    occFilter,
    maintFilter,
    genderFilter,
    petFilter,
    deptFilter,
    shiftFilter,
    clusterFilter,
    searchText,
    occupantsByUnit,
    readOnly
  ]);

  const matchedIds = useMemo(() => new Set(matchedUnits.map((u) => u.id)), [matchedUnits]);

  if (!data) return null;

  const selectedUnit = data.units.find((u) => u.id === selectedId) ?? data.units[0];
  const selectedOccupants = occupantsByUnit.get(selectedUnit.id) || [];
  const hasExpandedUnits = data.units.some((u) => u.svg.y >= 390);
  const maxSvgY = Math.max(396, ...data.units.map((u) => u.svg.y + u.svg.h + 18));
  const selectedRepairs = data.repairs.filter(
    (r) => r.unitId === selectedUnit.id && r.status !== 'COMPLETED'
  );

  const resetAllFilters = () => {
    setFloorFilter('ALL');
    setSearchText('');
    setOccFilter('ALL');
    setMaintFilter('ALL');
    setDeptFilter('ALL');
    setGenderFilter('ALL');
    setPetFilter('ALL');
    setShiftFilter('ALL');
    setClusterFilter('ALL');
  };

  const extraFilterCount = [deptFilter, genderFilter, petFilter, shiftFilter, clusterFilter].filter(
    (v) => v !== 'ALL'
  ).length;

  const activeChips: ActiveFilterChip[] = [];
  if (floorFilter !== 'ALL') {
    const lbl = FLOOR_TABS.find((t) => t.id === floorFilter)?.label || floorFilter;
    activeChips.push({ key: 'floor', label: `โซน: ${lbl}`, onRemove: () => setFloorFilter('ALL') });
  }
  if (searchText.trim()) {
    activeChips.push({ key: 'q', label: `คำค้น: "${searchText.trim()}"`, onRemove: () => setSearchText('') });
  }
  if (occFilter !== 'ALL') {
    const mapLbl: Record<string, string> = {
      VACANT_READY: 'ว่างพร้อมจัดสรร',
      VACANT: 'ว่างทั้งหมด',
      OCCUPIED: 'มีผู้พัก',
      RESERVED: 'จองรอเข้าพัก'
    };
    activeChips.push({ key: 'occ', label: `เข้าพัก: ${mapLbl[occFilter] || occFilter}`, onRemove: () => setOccFilter('ALL') });
  }
  if (maintFilter !== 'ALL') {
    const lbl =
      maintFilter === 'HAS_ISSUE'
        ? 'เฉพาะที่มีงานซ่อม/ชำรุด'
        : MAINTENANCE_META[maintFilter as keyof typeof MAINTENANCE_META]?.label || maintFilter;
    activeChips.push({ key: 'maint', label: `สภาพ: ${lbl}`, onRemove: () => setMaintFilter('ALL') });
  }
  if (deptFilter !== 'ALL') {
    activeChips.push({ key: 'dept', label: `แผนก: ${DEPT_LABELS[deptFilter] || deptFilter}`, onRemove: () => setDeptFilter('ALL') });
  }
  if (genderFilter !== 'ALL') {
    const gMap: Record<string, string> = { ALL: 'ครอบครัว/ทั่วไป', MALE: 'ชายล้วน', FEMALE: 'หญิงล้วน' };
    activeChips.push({ key: 'gender', label: `สิทธิ์: ${gMap[genderFilter] || genderFilter}`, onRemove: () => setGenderFilter('ALL') });
  }
  if (petFilter !== 'ALL') {
    activeChips.push({ key: 'pet', label: petFilter === 'YES' ? 'อนุญาตสัตว์เลี้ยง' : 'ไม่อนุญาตสัตว์เลี้ยง', onRemove: () => setPetFilter('ALL') });
  }
  if (shiftFilter !== 'ALL') {
    activeChips.push({
      key: 'shift',
      label: `กะ: ${SHIFT_LABELS[shiftFilter as keyof typeof SHIFT_LABELS] || shiftFilter}`,
      onRemove: () => setShiftFilter('ALL')
    });
  }
  if (clusterFilter !== 'ALL') {
    activeChips.push({
      key: 'cluster',
      label: `กลุ่ม: ${clustersById.get(clusterFilter)?.name || clusterFilter}`,
      onRemove: () => setClusterFilter('ALL')
    });
  }

  const handleSelectUnit = (unitId: string, scrollOnSmall = true) => {
    setSelectedId(unitId);
    const next = new URLSearchParams(searchParams);
    next.set('unit', unitId);
    setSearchParams(next, { replace: true });

    // On tablet/mobile stacked layouts (< 1280px), smoothly scroll to inspector panel
    if (scrollOnSmall && window.innerWidth < 1280) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.setTimeout(() => {
        inspectorRef.current?.scrollIntoView({
          behavior: reduced ? 'auto' : 'smooth',
          block: 'start'
        });
      }, 60);
    }
  };

  const openMajorModal = () => {
    setMajorError(null);
    setMajorReason(selectedUnit.maintenanceStatus === 'MAJOR_REPAIR' ? '' : selectedUnit.maintenanceNote || '');
    setMajorModalOpen(true);
  };

  const handleConfirmMajorToggle = (e: React.FormEvent) => {
    e.preventDefault();
    const isCurrentlyMajor = selectedUnit.maintenanceStatus === 'MAJOR_REPAIR';
    if (isCurrentlyMajor) {
      const res = setUnitMaintenanceStatus(selectedUnit.id, 'NORMAL', '');
      if (!res.ok) {
        setMajorError(res.error);
        return;
      }
      setMajorModalOpen(false);
      showToast(`ปลดสถานะชำรุดหนักของ ${selectedUnit.id} แล้ว`, 'success');
    } else {
      if (!majorReason.trim()) {
        setMajorError('กรุณาระบุสาเหตุการตั้งเป็นชำรุดหนัก (งดจัดสรร)');
        return;
      }
      const res = setUnitMaintenanceStatus(selectedUnit.id, 'MAJOR_REPAIR', majorReason);
      if (!res.ok) {
        setMajorError(res.error);
        return;
      }
      setMajorModalOpen(false);
      showToast(`ตั้งสถานะ ${selectedUnit.id} เป็นชำรุดหนักแล้ว`, 'warning');
    }
  };

  const repairBase = readOnly ? '/executive/maintenance' : '/admin/repairs';

  return (
    <div className="space-y-4" ref={mapTopRef}>
      {/* Compact Header & 3-Way View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">แผนผังที่พักอาศัย SCG ทุ่งสง</h1>
        <div className="flex flex-wrap items-center gap-2">
          {returnReq && !readOnly && (
            <button
              type="button"
              onClick={() => navigate(`/admin/allocation?req=${encodeURIComponent(returnReq)}`)}
              className="btn-primary text-sm"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>กลับไปจัดสรร {returnReq}</span>
            </button>
          )}
          <div
            className="inline-flex rounded-xl border border-slate-300 bg-white p-1"
            role="group"
            aria-label="เลือกมุมมองแผนผัง"
          >
            <button
              type="button"
              aria-pressed={viewMode === '3D'}
              onClick={() => setViewMode('3D')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold min-h-[44px] cursor-pointer transition-colors ${
                viewMode === '3D' ? 'bg-[#c8102e] text-white' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Box className="w-4 h-4" aria-hidden="true" />
              <span>3 มิติ</span>
            </button>
            <button
              type="button"
              aria-pressed={viewMode === '2D'}
              onClick={() => setViewMode('2D')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold min-h-[44px] cursor-pointer transition-colors ${
                viewMode === '2D' ? 'bg-[#c8102e] text-white' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <MapIcon className="w-4 h-4" aria-hidden="true" />
              <span>ผัง 2 มิติ</span>
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'LIST'}
              onClick={() => setViewMode('LIST')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold min-h-[44px] cursor-pointer transition-colors ${
                viewMode === 'LIST' ? 'bg-[#c8102e] text-white' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <List className="w-4 h-4" aria-hidden="true" />
              <span>รายการ</span>
            </button>
          </div>
        </div>
      </div>

      {/* Floor/Zone Focus Tabs */}
      <div role="tablist" aria-label="เลือกโซนหรือชั้นที่พัก" className="flex flex-wrap items-center gap-2">
        {FLOOR_TABS.map((tab) => {
          const active = floorFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFloorFilter(tab.id)}
              className={`tab-pill ${active ? 'is-active' : ''}`}
            >
              {tab.id === 'ALL' ? `ทั้งหมด (${data.units.length})` : tab.label}
            </button>
          );
        })}
      </div>

      {/* Full Multi-Condition Filter Bar (Progressive Disclosure) */}
      <section className="app-card p-4 space-y-3" aria-label="ตัวกรองแผนผังที่พัก">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end">
          <div className="lg:col-span-4">
            <label htmlFor="map-filter-search" className="block text-xs font-semibold text-slate-700 mb-1">
              ค้นหาห้อง / โซน{!readOnly ? ' / ชื่อผู้พัก' : ''}
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="map-filter-search"
                type="search"
                autoComplete="off"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder={readOnly ? 'เช่น D1-103, A-105' : 'เช่น D1-103, สมชาย'}
                className="input-control pl-10"
              />
            </div>
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="map-filter-occ" className="block text-xs font-semibold text-slate-700 mb-1">
              สถานะเข้าพัก
            </label>
            <select
              id="map-filter-occ"
              value={occFilter}
              onChange={(e) => setOccFilter(e.target.value)}
              className="input-control"
            >
              <option value="ALL">ทุกสถานะเข้าพัก</option>
              <option value="VACANT_READY">ว่างพร้อมจัดสรรทันที</option>
              <option value="VACANT">ว่างทั้งหมด</option>
              <option value="OCCUPIED">มีผู้พัก</option>
              <option value="RESERVED">จองรอเข้าพัก</option>
            </select>
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="map-filter-maint" className="block text-xs font-semibold text-slate-700 mb-1">
              สถานะซ่อมบำรุง
            </label>
            <select
              id="map-filter-maint"
              value={maintFilter}
              onChange={(e) => setMaintFilter(e.target.value)}
              className="input-control"
            >
              <option value="ALL">ทุกสภาพอาคาร</option>
              <option value="HAS_ISSUE">เฉพาะที่มีงานซ่อม/ชำรุด</option>
              <option value="NORMAL">สภาพปกติ</option>
              <option value="MINOR_REPAIR">ซ่อมทั่วไป</option>
              <option value="URGENT">งานซ่อมด่วน</option>
              <option value="HAZARDOUS">อันตรายเร่งด่วน</option>
              <option value="MAJOR_REPAIR">ชำรุดหนัก (งดจัดสรร)</option>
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-3 border-t border-slate-200">
            <div>
              <label htmlFor="map-filter-dept" className="block text-xs font-semibold text-slate-700 mb-1">
                แผนกผู้พัก
              </label>
              <select
                id="map-filter-dept"
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="input-control"
              >
                <option value="ALL">ทุกแผนก</option>
                {data.departments.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="map-filter-gender" className="block text-xs font-semibold text-slate-700 mb-1">
                สิทธิ์หอพัก / เพศ
              </label>
              <select
                id="map-filter-gender"
                value={genderFilter}
                onChange={(e) => setGenderFilter(e.target.value)}
                className="input-control"
              >
                <option value="ALL">ทุกนโยบาย</option>
                <option value="MALE">หอพักชายล้วน</option>
                <option value="FEMALE">หอพักหญิงล้วน</option>
              </select>
            </div>

            <div>
              <label htmlFor="map-filter-pet" className="block text-xs font-semibold text-slate-700 mb-1">
                นโยบายสัตว์เลี้ยง
              </label>
              <select
                id="map-filter-pet"
                value={petFilter}
                onChange={(e) => setPetFilter(e.target.value)}
                className="input-control"
              >
                <option value="ALL">ทั้งหมด</option>
                <option value="YES">อนุญาตเลี้ยงสัตว์</option>
                <option value="NO">ไม่อนุญาต</option>
              </select>
            </div>

            <div>
              <label htmlFor="map-filter-shift" className="block text-xs font-semibold text-slate-700 mb-1">
                กะงานผู้พัก
              </label>
              <select
                id="map-filter-shift"
                value={shiftFilter}
                onChange={(e) => setShiftFilter(e.target.value)}
                className="input-control"
              >
                <option value="ALL">ทุกกะงาน</option>
                <option value="DAY">กะเช้า</option>
                <option value="NIGHT">กะดึก</option>
                <option value="ROTATING">กะหมุนเวียน</option>
              </select>
            </div>

            <div>
              <label htmlFor="map-filter-cluster" className="block text-xs font-semibold text-slate-700 mb-1">
                กลุ่มวิถีชีวิตเพื่อนบ้าน
              </label>
              <select
                id="map-filter-cluster"
                value={clusterFilter}
                onChange={(e) => setClusterFilter(e.target.value)}
                className="input-control"
              >
                <option value="ALL">ทุกกลุ่ม</option>
                {data.clusters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id}: {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <FilterChipsBar
          chips={activeChips}
          onResetAll={resetAllFilters}
          matchedCount={matchedUnits.length}
          totalCount={data.units.length}
          unitLabel="หน่วย"
        />
      </section>

      {/* Main Grid: Map Canvas/List (8 cols) + Right Inspector (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <section className="xl:col-span-8 app-card p-4 sm:p-5 space-y-3">
          {/* Compact Legend */}
          <div className="flex flex-wrap items-center gap-3 pb-2.5 border-b border-slate-200 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
              <span className="w-3.5 h-3.5 rounded border border-[#15803d] bg-[#ecfdf5]" aria-hidden="true" />
              ว่างพร้อมอยู่
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
              <span className="w-3.5 h-3.5 rounded border border-[#475569] bg-[#f1f5f9]" aria-hidden="true" />
              มีผู้พัก
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
              <span className="w-3.5 h-3.5 rounded border border-[#6d28d9] bg-[#f5f3ff]" aria-hidden="true" />
              จองรอเข้าพัก
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
              <span
                className="w-3.5 h-3.5 rounded border border-dashed border-[#c8102e] bg-[#fef2f2]"
                aria-hidden="true"
              />
              ชำรุดหนัก
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-orange-900">
              <span
                className="w-3.5 h-3.5 rounded-full bg-[#c2410c] text-white text-[10px] inline-flex items-center justify-center font-bold"
                aria-hidden="true"
              >
                !
              </span>
              อันตราย/ด่วน
            </span>
          </div>

          {viewMode === '3D' && (
            <Suspense
              fallback={
                <div className="h-[420px] sm:h-[480px] rounded-xl border border-slate-200 bg-slate-50 flex flex-col items-center justify-center gap-3 text-sm font-semibold text-slate-700">
                  <Spinner size="lg" label="กำลังโหลดแผนผัง 3 มิติ..." />
                </div>
              }
            >
              <VillageMap3D
                units={data.units}
                householdsByUnit={householdsByUnit}
                occupantsByUnit={occupantsByUnit}
                matchedUnitIds={matchedIds}
                selectedUnitId={selectedUnit.id}
                highlightUnitId={highlightUnit}
                cameraPreset={floorFilter}
                readOnly={readOnly}
                onSelectUnit={(id) => handleSelectUnit(id, true)}
                onFallback2D={() => setViewMode('2D')}
              />
            </Suspense>
          )}

          {viewMode === '2D' && (
            <div className="w-full overflow-x-auto custom-scroll pb-1">
              <svg
                viewBox={`0 0 1004 ${maxSvgY}`}
                role="img"
                aria-label={`แผนผัง 2 มิติ หมู่บ้านพักอาศัย SCG ทุ่งสง ${data.units.length} หน่วย`}
                className="w-full min-w-[600px] h-auto select-none bg-[#f8fafc] rounded-xl border border-slate-200"
              >
                <rect x="14" y="14" width="516" height="252" rx="12" fill="#ffffff" stroke="#e2e8f0" strokeWidth="1.5" />
                <text x="28" y="39" fill="#0f172a" fontSize="13.5" fontWeight="700">
                  บ้านพักเดี่ยว — ซอย A &amp; ซอย B
                </text>
                <rect x="28" y="140" width="488" height="32" rx="6" fill="#f1f5f9" stroke="#cbd5e1" strokeDasharray="4 4" />
                <text x="272" y="160" textAnchor="middle" fill="#475569" fontSize="12" fontWeight="600">
                  ถนนหลักหมู่บ้านพักพนักงาน
                </text>

                <rect x="14" y="282" width="516" height="98" rx="12" fill="#ffffff" stroke="#e2e8f0" strokeWidth="1.5" />
                <rect x="28" y="298" width="236" height="66" rx="10" fill="#fef2f2" stroke="#fecaca" strokeWidth="1.5" />
                <text x="146" y="326" textAnchor="middle" fill="#991b1b" fontSize="13" fontWeight="700">
                  ป้อม รปภ. / ทางออกโรงงาน SCG
                </text>
                <text x="146" y="346" textAnchor="middle" fill="#475569" fontSize="11.5">
                  230–495 ม. • โทรฉุกเฉิน 1199
                </text>

                <rect x="544" y="14" width="448" height="196" rx="12" fill="#ffffff" stroke="#e2e8f0" strokeWidth="1.5" />
                <text x="560" y="39" fill="#0f172a" fontSize="13.5" fontWeight="700">
                  หอพักชาย อาคาร 1 (ชั้น 2 / ชั้น 1)
                </text>

                <rect x="544" y="220" width="448" height="160" rx="12" fill="#ffffff" stroke="#e2e8f0" strokeWidth="1.5" />
                <text x="560" y="240" fill="#0f172a" fontSize="13.5" fontWeight="700">
                  หอพักหญิง อาคาร 2 (ชั้น 2 / ชั้น 1)
                </text>

                {hasExpandedUnits && (
                  <>
                    <rect
                      x="14"
                      y="390"
                      width="978"
                      height={Math.max(92, maxSvgY - 402)}
                      rx="12"
                      fill="#ffffff"
                      stroke="#e2e8f0"
                      strokeWidth="1.5"
                    />
                    <text x="28" y="410" fill="#0f172a" fontSize="13.5" fontWeight="700">
                      หน่วยพักเพิ่มเติมที่ลงทะเบียนใหม่
                    </text>
                  </>
                )}

                {data.units.map((u) => {
                  const matched = matchedIds.has(u.id);
                  const isSelected = u.id === selectedUnit.id;
                  const isHighlighted = highlightUnit === u.id;
                  const style = getSvgStyle(u);
                  const occs = occupantsByUnit.get(u.id) || [];
                  const hh = occs[0];
                  const usedBeds = occs.reduce((s, o) => s + (Number(o.householdSize) || 1), 0);
                  const hasHazard = u.maintenanceStatus === 'HAZARDOUS';
                  const hasUrgent = u.maintenanceStatus === 'URGENT';
                  const hasMinor = u.maintenanceStatus === 'MINOR_REPAIR';

                  const statusShort =
                    u.maintenanceStatus === 'MAJOR_REPAIR'
                      ? 'ชำรุดหนัก'
                      : u.occupancyStatus === 'VACANT'
                        ? 'ว่าง'
                        : u.occupancyStatus === 'RESERVED'
                          ? 'จองแล้ว'
                          : u.type === 'DORM' && u.capacity > 1 && usedBeds > 0 && usedBeds < u.capacity
                            ? `แชร์ ${usedBeds}/${u.capacity}`
                            : hh
                              ? `${DEPT_LABELS[hh.originDepartment]?.replace('ฝ่าย', '') || hh.originDepartment}`
                              : 'มีผู้พัก';

                  return (
                    <g
                      key={u.id}
                      className={`map-unit-group ${!matched ? 'is-dimmed' : ''} ${
                        isSelected ? 'is-selected' : ''
                      } ${isHighlighted ? 'is-highlighted' : ''}`}
                      role={matched ? 'button' : undefined}
                      tabIndex={matched ? 0 : -1}
                      aria-hidden={matched ? undefined : true}
                      aria-label={
                        matched
                          ? `${u.id} ${u.zone} ${OCCUPANCY_META[u.occupancyStatus].label} ${MAINTENANCE_META[u.maintenanceStatus].label}`
                          : undefined
                      }
                      onClick={() => matched && handleSelectUnit(u.id, true)}
                      onKeyDown={(e) => {
                        if (!matched) return;
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectUnit(u.id, true);
                        }
                      }}
                    >
                      <rect
                        className="unit-box"
                        x={u.svg.x}
                        y={u.svg.y}
                        width={u.svg.w}
                        height={u.svg.h}
                        rx="9"
                        fill={style.fill}
                        stroke={style.stroke}
                        strokeWidth={isSelected || isHighlighted ? 3.5 : 1.75}
                        strokeDasharray={style.dashed ? '5 3' : undefined}
                      />
                      <text
                        x={u.svg.x + u.svg.w / 2}
                        y={u.svg.y + (u.svg.h >= 60 ? 27 : 22)}
                        textAnchor="middle"
                        fill={style.text}
                        fontSize="13.5"
                        fontWeight="700"
                      >
                        {u.id}
                      </text>
                      <text
                        x={u.svg.x + u.svg.w / 2}
                        y={u.svg.y + (u.svg.h >= 60 ? 46 : 39)}
                        textAnchor="middle"
                        fill="#334155"
                        fontSize="11"
                        fontWeight="600"
                      >
                        {statusShort}
                      </text>
                      {(hasHazard || hasUrgent || hasMinor) && (
                        <g transform={`translate(${u.svg.x + u.svg.w - 14}, ${u.svg.y + 14})`}>
                          <circle
                            r="10"
                            fill={
                              hasHazard
                                ? 'var(--map-marker-hazard)'
                                : hasUrgent
                                  ? 'var(--map-marker-urgent)'
                                  : 'var(--map-marker-minor)'
                            }
                            stroke="#ffffff"
                            strokeWidth="2"
                          />
                          <text textAnchor="middle" y="4" fill="#ffffff" fontSize="11" fontWeight="800">
                            {hasHazard ? '!' : hasUrgent ? '•' : '·'}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
          )}

          {viewMode === 'LIST' && (
            <div className="space-y-2.5" aria-label="มุมมองรายการที่พักแทนแผนผัง">
              {matchedUnits.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {matchedUnits.map((u) => {
                    const isSelected = u.id === selectedUnit.id;
                    const hh = householdsByUnit.get(u.id);
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => handleSelectUnit(u.id, true)}
                        className={`text-left p-3.5 rounded-xl border transition-all min-h-[44px] cursor-pointer ${
                          isSelected
                            ? 'border-[#c8102e] bg-red-50/40 ring-2 ring-red-200'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">{u.id}</span>
                          <span className="text-xs text-slate-600 tabular-nums">{u.distanceMeters} ม.</span>
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5">
                          {u.zone} • ชั้น {u.floor}
                        </div>
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          <OccupancyBadge status={u.occupancyStatus} />
                          <MaintenanceBadge status={u.maintenanceStatus} />
                        </div>
                        {hh && (
                          <div className="text-xs text-slate-700 mt-2">
                            {readOnly
                              ? `${DEPT_LABELS[hh.originDepartment] || hh.originDepartment} • ${SHIFT_LABELS[hh.shift]}`
                              : `${hh.residentName} • ${DEPT_LABELS[hh.originDepartment] || hh.originDepartment}`}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="p-8 text-center space-y-3 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="text-sm font-semibold text-slate-800">ไม่พบหน่วยที่พักตามเงื่อนไขที่เลือก</div>
                  <button type="button" onClick={resetAllFilters} className="btn-secondary text-sm">
                    ล้างตัวกรองทั้งหมด
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Right Inspector Panel */}
        <aside ref={inspectorRef} className="xl:col-span-4 app-card p-5 space-y-4">
          <div className="xl:hidden flex justify-end -mt-1">
            <button
              type="button"
              onClick={() => mapTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className="btn-link text-xs"
            >
              <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
              <span>กลับขึ้นแผนผัง</span>
            </button>
          </div>

          <div className="border-b border-slate-200 pb-3 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-slate-600">
                  {selectedUnit.zone} • ชั้น {selectedUnit.floor}
                </div>
                <h2 className="text-xl font-bold text-slate-900 mt-0.5">
                  {selectedUnit.id} ({selectedUnit.typeLabel})
                </h2>
              </div>
              <Building2 className="w-5 h-5 text-[#c8102e] shrink-0 mt-1" aria-hidden="true" />
            </div>
            <div className="flex flex-wrap gap-2">
              <OccupancyBadge status={selectedUnit.occupancyStatus} />
              <MaintenanceBadge status={selectedUnit.maintenanceStatus} />
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-2.5 text-xs sm:text-sm">
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
              <dt className="text-slate-600 text-xs">ความจุ</dt>
              <dd className="font-bold text-slate-900 tabular-nums">{selectedUnit.capacity} คน</dd>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
              <dt className="text-slate-600 text-xs">ระยะไปโรงงาน</dt>
              <dd className="font-bold text-slate-900 tabular-nums">{selectedUnit.distanceMeters} ม.</dd>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
              <dt className="text-slate-600 text-xs">สิทธิ์หอพัก</dt>
              <dd className="font-bold text-slate-900">
                {selectedUnit.genderPolicy === 'MALE'
                  ? 'ชายล้วน'
                  : selectedUnit.genderPolicy === 'FEMALE'
                    ? 'หญิงล้วน'
                    : 'ครอบครัว/ทั่วไป'}
              </dd>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
              <dt className="text-slate-600 text-xs">สัตว์เลี้ยง</dt>
              <dd className="font-bold text-slate-900">
                {selectedUnit.petsAllowed ? 'อนุญาต' : 'ไม่อนุญาต'}
              </dd>
            </div>
          </dl>

          {selectedUnit.maintenanceNote && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs sm:text-sm text-amber-950">
              <strong>สภาพอาคาร:</strong> {selectedUnit.maintenanceNote}
            </div>
          )}

          {selectedUnit.reservedNote && (
            <div className="p-3 rounded-xl bg-violet-50 border border-violet-300 text-xs sm:text-sm text-violet-950">
              <strong>การจอง:</strong> {selectedUnit.reservedNote}
            </div>
          )}

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase text-slate-600">ผู้พักปัจจุบัน</span>
              {selectedUnit.type === 'DORM' && selectedUnit.capacity > 1 && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-sky-900 border border-sky-200 tabular-nums">
                  {selectedOccupants.reduce((s, o) => s + (Number(o.householdSize) || 1), 0)}/{selectedUnit.capacity} เตียง
                </span>
              )}
            </div>
            {selectedOccupants.length > 0 ? (
              selectedOccupants.map((occ) => {
                const occCluster = clustersById.get(occ.lifestyleClusterId);
                return (
                  <div key={occ.id} className="space-y-0.5 pb-1.5 last:pb-0 border-b last:border-b-0 border-slate-200">
                    <div className="font-bold text-slate-900">
                      {readOnly
                        ? `รหัสครัวเรือน ${occ.id} (สงวนชื่อ)`
                        : `${occ.residentName} (${occ.employeeId})`}
                    </div>
                    <div className="text-xs text-slate-700">
                      โควตา: <strong>{DEPT_LABELS[occ.originDepartment]}</strong>
                      {occ.originDepartment !== occ.currentDepartment && (
                        <span> • ปัจจุบัน: {DEPT_LABELS[occ.currentDepartment]}</span>
                      )}
                    </div>
                    <div className="text-xs text-slate-700">
                      {SHIFT_LABELS[occ.shift]} • {occ.householdSize} คน
                    </div>
                    {occCluster && (
                      <div className="text-xs font-semibold text-[#991b1b] pt-0.5">{occCluster.name}</div>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="text-xs text-slate-600">
                {selectedUnit.occupancyStatus === 'RESERVED' ? 'จองรอเข้าพัก' : 'ว่างพร้อมอยู่'}
              </div>
            )}
          </div>

          {selectedRepairs.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase text-slate-600">
                งานซ่อมค้าง ({selectedRepairs.length})
              </div>
              {selectedRepairs.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => navigate(`${repairBase}?ticket=${encodeURIComponent(r.id)}`)}
                  className="w-full text-left p-3 rounded-xl border border-orange-300 bg-orange-50/70 hover:bg-orange-50 space-y-1 min-h-[44px] cursor-pointer"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-xs text-slate-900">{r.id}</span>
                    <UrgencyBadge urgency={r.urgency} />
                    <RepairStatusBadge status={r.status} />
                  </div>
                  <div className="text-xs text-slate-800">{r.summary}</div>
                </button>
              ))}
            </div>
          )}

          <div className="space-y-2">
            <div className="text-xs font-bold uppercase text-slate-600">
              หน่วยติดกัน ({selectedUnit.adjacencies.length})
            </div>
            <div className="space-y-2">
              {selectedUnit.adjacencies.map((adj) => {
                const nu = data.units.find((u) => u.id === adj.unitId);
                const nh = householdsByUnit.get(adj.unitId);
                const nc = nh ? clustersById.get(nh.lifestyleClusterId) : null;
                return (
                  <button
                    key={adj.unitId}
                    type="button"
                    onClick={() => handleSelectUnit(adj.unitId, false)}
                    className="w-full text-left p-2.5 rounded-xl border border-slate-200 bg-white hover:border-red-300 hover:bg-red-50/20 flex items-center justify-between gap-2 min-h-[44px] cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900">
                        {adj.unitId}{' '}
                        <span className="text-xs font-normal text-slate-600">({adj.relation})</span>
                      </div>
                      <div className="text-xs text-slate-700 truncate">
                        {nh
                          ? readOnly
                            ? `${nc?.name || 'ผู้พักอาศัย'} • ${SHIFT_LABELS[nh.shift]}`
                            : `${nh.residentName} • ${nc?.name || ''}`
                          : nu?.occupancyStatus === 'RESERVED'
                            ? 'จองรอเข้าพัก'
                            : 'ว่างพร้อมอยู่'}
                      </div>
                    </div>
                    {nu && !nh && <OccupancyBadge status={nu.occupancyStatus} />}
                  </button>
                );
              })}
            </div>
          </div>

          {!readOnly && (
            <div className="pt-3 border-t border-slate-200 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={openMajorModal}
                className={
                  selectedUnit.maintenanceStatus === 'MAJOR_REPAIR'
                    ? 'btn-primary w-full text-sm'
                    : 'btn-secondary w-full text-sm'
                }
              >
                <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                <span>
                  {selectedUnit.maintenanceStatus === 'MAJOR_REPAIR'
                    ? 'ปลดสถานะชำรุดหนัก'
                    : 'ตั้งเป็นชำรุดหนัก (งดจัดสรร)'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => navigate(`/admin/repairs/new?unit=${encodeURIComponent(selectedUnit.id)}`)}
                className="btn-dark w-full text-sm"
              >
                <Wrench className="w-4 h-4" aria-hidden="true" />
                <span>แจ้งซ่อมห้อง {selectedUnit.id}</span>
              </button>
            </div>
          )}
        </aside>
      </div>

      {/* Major Repair Modal */}
      <AccessibleModal
        open={majorModalOpen}
        onClose={() => setMajorModalOpen(false)}
        title={
          selectedUnit.maintenanceStatus === 'MAJOR_REPAIR'
            ? `ปลดสถานะชำรุดหนัก — ${selectedUnit.id}`
            : `ตั้งสถานะชำรุดหนัก — ${selectedUnit.id}`
        }
        footer={
          <>
            <button type="button" onClick={() => setMajorModalOpen(false)} className="btn-secondary text-sm">
              ยกเลิก
            </button>
            <button type="submit" form="major-repair-form" className="btn-primary text-sm">
              ยืนยัน
            </button>
          </>
        }
      >
        <form id="major-repair-form" onSubmit={handleConfirmMajorToggle} className="space-y-4">
          {selectedUnit.maintenanceStatus === 'MAJOR_REPAIR' ? (
            <p className="text-sm text-slate-700">
              ยืนยันปลดสถานะชำรุดหนักของ <strong>{selectedUnit.id}</strong> เพื่อเปิดรับการจัดสรร?
            </p>
          ) : (
            <>
              {selectedUnit.occupancyStatus === 'OCCUPIED' && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-sm flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <strong>{selectedUnit.id}</strong> ยังมีผู้พักอยู่ การตั้งสถานะนี้จะงดจัดสรรใหม่เท่านั้น
                  </div>
                </div>
              )}
              <div>
                <label htmlFor="major-repair-reason" className="block text-sm font-semibold text-slate-900 mb-1.5">
                  สาเหตุการงดจัดสรร <span className="text-[#c8102e]">*</span>
                </label>
                <textarea
                  id="major-repair-reason"
                  rows={3}
                  value={majorReason}
                  onChange={(e) => {
                    setMajorReason(e.target.value);
                    setMajorError(null);
                  }}
                  placeholder="ระบุสาเหตุ เช่น ท่อน้ำหลักรั่วซึมหนัก"
                  className={`input-control py-2.5 ${majorError ? 'input-invalid' : ''}`}
                />
              </div>
            </>
          )}

          {majorError && (
            <div role="alert" className="p-3 rounded-xl bg-orange-50 border border-orange-300 text-orange-950 text-sm font-medium">
              {majorError}
            </div>
          )}
        </form>
      </AccessibleModal>
    </div>
  );
};
