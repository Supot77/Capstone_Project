import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  Box,
  Building2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Compass,
  Crosshair,
  Flame,
  Info,
  Layers,
  List,
  Map as MapIcon,
  Minus,
  Navigation,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Users,
  Wrench,
  X
} from 'lucide-react';
import {
  DEPT_LABELS,
  MAINTENANCE_META,
  OCCUPANCY_META,
  SHIFT_LABELS,
  formatThaiDate
} from '../domain/formatters';
import {
  HEATMAP_TIERS,
  HEATMAP_TIME_RANGE_OPTIONS,
  computeBuildingRepairSummary,
  computeUnitRepairFrequencies
} from '../domain/housingRules';
import { computeExecutiveCostAnalytics } from '../domain/executiveAnalytics';
import { computeRoleInboxCounts, ensureOnboardingCases } from '../domain/onboardingWorkflow';
import { REPAIR_CATEGORIES } from '../domain/nlpSimulator';
import type { HeatmapTierLevel, HeatmapTimeRange, Household, HousingUnit } from '../domain/types';
import { useHousing } from '../context/HousingContext';
import {
  MaintenanceBadge,
  OccupancyBadge,
  RepairStatusBadge,
  UrgencyBadge
} from '../components/StatusBadges';
import { AccessibleModal } from '../components/AccessibleModal';
import {
  DEPT_3D_PALETTE,
  type FloorCameraPreset,
  type MapLayerMode,
  type SiteHudState,
  type UnitAlertBeacon,
  type UnitCost3DSummary,
  type VillageMap3DHandle
} from '../components/VillageMap3D';
import { ExecutiveMapApprovalDrawer } from '../components/ExecutiveMapApprovalDrawer';
import { SITE_WORLD } from '../domain/siteLayout';
import { FilterChipsBar, type ActiveFilterChip } from '../components/FilterChipsBar';
import { Spinner } from '../components/ProgressIndicators';

const VillageMap3D = lazy(() =>
  import('../components/VillageMap3D').then((m) => ({ default: m.VillageMap3D }))
);

const FLOOR_TABS: { id: FloorCameraPreset; label: string }[] = [
  { id: 'ALL', label: 'ทั้งหมด (24)' },
  { id: 'HOUSE', label: 'บ้านพัก A–B' },
  { id: 'D1_F2', label: 'หอ 1 ชั้น 2' },
  { id: 'D1_F1', label: 'หอ 1 ชั้น 1' },
  { id: 'D2_F2', label: 'หอ 2 ชั้น 2' },
  { id: 'D2_F1', label: 'หอ 2 ชั้น 1' }
];

const HEATMAP_TIER_ORDER: HeatmapTierLevel[] = ['NONE', 'LOW', 'MEDIUM', 'HIGH'];

type SideModalTab = 'OVERVIEW' | 'REPAIRS' | 'NEIGHBORS';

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

export const MapPage: React.FC<{
  readOnly?: boolean;
  showResidentNames?: boolean;
  executivePortal?: boolean;
  hrHeadPortal?: boolean;
  techPortal?: boolean;
  adminPortal?: boolean;
}> = ({
  readOnly = false,
  showResidentNames,
  executivePortal = false,
  hrHeadPortal = false,
  techPortal = false,
  adminPortal = false
}) => {
  const canSeeNames = showResidentNames ?? !readOnly;
  const isClean3DLanding = executivePortal || hrHeadPortal || techPortal || adminPortal;
  const { data, referenceDate, setUnitMaintenanceStatus, hrDecideRoomProposal, showToast } = useHousing();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const paramUnit = searchParams.get('unit');
  const paramView = searchParams.get('view');
  const paramLayer = searchParams.get('layer');
  const paramCat = searchParams.get('cat');
  const highlightUnit = searchParams.get('highlight');
  const returnReq = searchParams.get('returnReq');

  const [viewMode, setViewMode] = useState<'3D' | '2D' | 'LIST'>(
    paramView === '2D' || paramView === 'LIST' ? paramView : '3D'
  );
  const [layerMode, setLayerMode] = useState<MapLayerMode>(
    paramLayer === 'heatmap' ? 'HEATMAP' : 'STATUS'
  );
  const [floorFilter, setFloorFilter] = useState<FloorCameraPreset>('ALL');
  const [selectedId, setSelectedId] = useState<string>(paramUnit || highlightUnit || 'D1-103');

  // Google Maps PC-inspired interactive overlay states:
  // Map starts clean & full-screen unless URL targets a specific unit; opens Side Modal on unit click.
  const [panelOpen, setPanelOpen] = useState<boolean>(Boolean(paramUnit || highlightUnit));
  const [modalTab, setModalTab] = useState<SideModalTab>(
    paramLayer === 'heatmap' ? 'REPAIRS' : 'OVERVIEW'
  );
  const [filterPopoverOpen, setFilterPopoverOpen] = useState(false);
  const [sitePopoverOpen, setSitePopoverOpen] = useState(false);
  const [legendOpenMobile, setLegendOpenMobile] = useState(false);
  const [satelliteOpacity, setSatelliteOpacity] = useState(isClean3DLanding ? 0 : 0.68);
  const [explodedFloors, setExplodedFloors] = useState(false);
  const [smartLodLabels, setSmartLodLabels] = useState(true);
  const [alertTourIdx, setAlertTourIdx] = useState(-1);
  const [approvalDrawerOpen, setApprovalDrawerOpen] = useState(false);
  const [activeApprovalReqId, setActiveApprovalReqId] = useState<string | null>(returnReq || null);
  const [showTrees, setShowTrees] = useState(true);
  const [showContextBuildings, setShowContextBuildings] = useState(true);
  const [showBoundaryGrid, setShowBoundaryGrid] = useState(true);
  const [showZoneLabels, setShowZoneLabels] = useState(true);
  const [siteHud, setSiteHud] = useState<SiteHudState>({
    azimuthDeg: 0,
    scaleMeters: 100,
    scalePx: 96
  });
  const [svgZoom, setSvgZoom] = useState(1);
  const [svgPan, setSvgPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging2D, setIsDragging2D] = useState(false);

  // Heatmap & Multi-Condition Filters
  const [heatTimeRange, setHeatTimeRange] = useState<HeatmapTimeRange>('ALL');
  const [heatCategory, setHeatCategory] = useState<string>(
    paramCat && (REPAIR_CATEGORIES as readonly string[]).includes(paramCat) ? paramCat : 'ALL'
  );
  const [heatTierFilter, setHeatTierFilter] = useState<'ALL' | HeatmapTierLevel>('ALL');
  const [searchText, setSearchText] = useState('');
  const [occFilter, setOccFilter] = useState('ALL');
  const [maintFilter, setMaintFilter] = useState('ALL');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [genderFilter, setGenderFilter] = useState('ALL');
  const [petFilter, setPetFilter] = useState('ALL');
  const [shiftFilter, setShiftFilter] = useState('ALL');
  const [clusterFilter, setClusterFilter] = useState('ALL');

  const map3DRef = useRef<VillageMap3DHandle | null>(null);
  const filterPopoverRef = useRef<HTMLDivElement>(null);
  const sitePopoverRef = useRef<HTMLDivElement>(null);
  const stage2DRef = useRef<HTMLDivElement | null>(null);
  const canvasCenter2DRef = useRef<HTMLDivElement | null>(null);
  const drag2DRef = useRef<{
    pointerId: number | null;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  }>({ pointerId: null, startX: 0, startY: 0, originX: 0, originY: 0, moved: false });
  const suppressUnitClick2DRef = useRef(false);

  // Major-repair toggle modal state
  const [majorModalOpen, setMajorModalOpen] = useState(false);
  const [majorReason, setMajorReason] = useState('');
  const [majorError, setMajorError] = useState<string | null>(null);

  useEffect(() => {
    if (paramView === '3D' || paramView === '2D' || paramView === 'LIST') {
      setViewMode(paramView);
    }
  }, [paramView]);

  useEffect(() => {
    const nextLayer: MapLayerMode = paramLayer === 'heatmap' ? 'HEATMAP' : 'STATUS';
    setLayerMode(nextLayer);
    if (nextLayer === 'HEATMAP') {
      setModalTab('REPAIRS');
    }
  }, [paramLayer]);

  useEffect(() => {
    if (paramCat && (REPAIR_CATEGORIES as readonly string[]).includes(paramCat)) {
      setHeatCategory(paramCat);
    }
  }, [paramCat]);

  useEffect(() => {
    if (paramUnit && data?.units.some((u) => u.id === paramUnit)) {
      setSelectedId(paramUnit);
      setPanelOpen(true);
      setFloorFilter('ALL');
    }
  }, [paramUnit, data]);

  // Close floating popover / Side Modal cleanly with Esc or outside click
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (majorModalOpen) return;
      if (filterPopoverOpen) {
        setFilterPopoverOpen(false);
        return;
      }
      if (sitePopoverOpen) {
        setSitePopoverOpen(false);
        return;
      }
      if (legendOpenMobile) {
        setLegendOpenMobile(false);
        return;
      }
      if (panelOpen) {
        setPanelOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [majorModalOpen, filterPopoverOpen, sitePopoverOpen, legendOpenMobile, panelOpen]);

  useEffect(() => {
    if (!filterPopoverOpen) return;
    const onDown = (e: MouseEvent) => {
      if (filterPopoverRef.current && !filterPopoverRef.current.contains(e.target as Node)) {
        setFilterPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [filterPopoverOpen]);

  useEffect(() => {
    if (!sitePopoverOpen) return;
    const onDown = (e: MouseEvent) => {
      if (sitePopoverRef.current && !sitePopoverRef.current.contains(e.target as Node)) {
        setSitePopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [sitePopoverOpen]);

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

  const heatmapStatsByUnit = useMemo(() => {
    if (!data) return {};
    return computeUnitRepairFrequencies(data.units, data.repairs, {
      timeRange: heatTimeRange,
      category: heatCategory,
      referenceDate
    });
  }, [data, heatTimeRange, heatCategory, referenceDate]);

  const unitTimeAllCatStats = useMemo(() => {
    if (!data) return {};
    return computeUnitRepairFrequencies(data.units, data.repairs, {
      timeRange: heatTimeRange,
      category: 'ALL',
      referenceDate
    });
  }, [data, heatTimeRange, referenceDate]);

  const allTimeStatsByUnit = useMemo(() => {
    if (!data) return {};
    return computeUnitRepairFrequencies(data.units, data.repairs, {
      timeRange: 'ALL',
      category: 'ALL',
      referenceDate
    });
  }, [data, referenceDate]);

  const buildingHeatSummary = useMemo(() => {
    if (!data) return [];
    return computeBuildingRepairSummary(data.units, data.repairs, {
      timeRange: heatTimeRange,
      category: heatCategory,
      referenceDate
    });
  }, [data, heatTimeRange, heatCategory, referenceDate]);

  const matchedUnits = useMemo(() => {
    if (!data) return [];
    const q = searchText.trim().toLowerCase();
    return data.units.filter((u) => {
      if (!unitMatchesFloor(u, floorFilter)) return false;
      if (layerMode === 'HEATMAP' && heatTierFilter !== 'ALL') {
        const tierLevel = heatmapStatsByUnit[u.id]?.tier.level ?? 'NONE';
        if (tierLevel !== heatTierFilter) return false;
      }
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
          canSeeNames &&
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
    layerMode,
    heatTierFilter,
    heatmapStatsByUnit,
    occFilter,
    maintFilter,
    genderFilter,
    petFilter,
    deptFilter,
    shiftFilter,
    clusterFilter,
    searchText,
    occupantsByUnit,
    canSeeNames
  ]);

  const executiveCostSummary = useMemo(() => {
    if (!data) return null;
    return computeExecutiveCostAnalytics(data.repairs, data.units);
  }, [data]);

  const costByUnit = useMemo<Record<string, UnitCost3DSummary>>(() => {
    if (!executiveCostSummary) return {};
    const map: Record<string, UnitCost3DSummary> = {};
    for (const item of executiveCostSummary.items) {
      const cur = map[item.unitId] || {
        estimatedTotal: 0,
        actualTotal: 0,
        jrPendingCount: 0,
        jrApprovedCount: 0
      };
      cur.estimatedTotal += item.estimatedCost;
      cur.actualTotal += item.actualCost ?? 0;
      if (item.jrState === 'JR_PENDING') cur.jrPendingCount += 1;
      if (item.jrState === 'JR_APPROVED') cur.jrApprovedCount += 1;
      map[item.unitId] = cur;
    }
    return map;
  }, [executiveCostSummary]);

  const activeApprovalCandidateIds = useMemo<Set<string>>(() => {
    if (!data || !hrHeadPortal || !approvalDrawerOpen) return new Set();
    const cases = ensureOnboardingCases(data.onboardingCases).filter(
      (c) => c.stage === 'STEP4_PENDING_ROOM_APPROVAL' && Boolean(c.proposedUnitId)
    );
    return new Set(cases.map((c) => c.proposedUnitId!));
  }, [data, hrHeadPortal, approvalDrawerOpen]);

  const alertBeaconsByUnit = useMemo<Record<string, UnitAlertBeacon>>(() => {
    if (!data) return {};
    const map: Record<string, UnitAlertBeacon> = {};
    for (const u of data.units) {
      if (u.maintenanceStatus === 'HAZARDOUS') {
        map[u.id] = { label: `${u.id} อันตราย`, colorHex: '#c2410c', severity: 'critical' };
      } else if (u.maintenanceStatus === 'MAJOR_REPAIR') {
        map[u.id] = { label: `${u.id} ซ่อมใหญ่`, colorHex: '#c8102e', severity: 'critical' };
      } else if ((costByUnit[u.id]?.jrPendingCount ?? 0) > 0) {
        map[u.id] = { label: `${u.id} รอใบ JR`, colorHex: '#d97706', severity: 'warning' };
      }
    }
    for (const candId of activeApprovalCandidateIds) {
      if (!map[candId]) {
        map[candId] = { label: `${candId} แนะนำจัดสรร`, colorHex: '#059669', severity: 'approval' };
      }
    }
    return map;
  }, [data, costByUnit, activeApprovalCandidateIds]);

  const alertTourUnits = useMemo<string[]>(() => {
    const entries = Object.entries(alertBeaconsByUnit);
    entries.sort((a, b) => {
      const rank = (s: UnitAlertBeacon['severity']) =>
        s === 'critical' ? 0 : s === 'warning' ? 1 : 2;
      return rank(a[1].severity) - rank(b[1].severity);
    });
    return entries.map(([id]) => id);
  }, [alertBeaconsByUnit]);

  const roleInboxCounts = useMemo(() => {
    if (!data) return { adminTotal: 0, hrRoom: 0, hrTotal: 0, techTotal: 0 };
    return computeRoleInboxCounts(ensureOnboardingCases(data.onboardingCases));
  }, [data]);
  const pendingApprovalsTotal = roleInboxCounts.hrRoom;

  const matchedIds = useMemo(() => new Set(matchedUnits.map((u) => u.id)), [matchedUnits]);

  const listUnits = useMemo(() => {
    if (layerMode !== 'HEATMAP') return matchedUnits;
    return matchedUnits.slice().sort((a, b) => {
      const diff = (heatmapStatsByUnit[b.id]?.count ?? 0) - (heatmapStatsByUnit[a.id]?.count ?? 0);
      return diff !== 0 ? diff : a.id.localeCompare(b.id);
    });
  }, [matchedUnits, layerMode, heatmapStatsByUnit]);

  const heatTierCounts = useMemo(() => {
    const counts: Record<HeatmapTierLevel, number> = { NONE: 0, LOW: 0, MEDIUM: 0, HIGH: 0 };
    for (const u of data?.units ?? []) {
      const level = heatmapStatsByUnit[u.id]?.tier.level ?? 'NONE';
      counts[level] += 1;
    }
    return counts;
  }, [data, heatmapStatsByUnit]);

  const buildingTotalsByName = useMemo(() => {
    const map: Record<string, number> = {};
    for (const b of buildingHeatSummary) {
      map[b.building] = b.totalRepairs;
    }
    return map;
  }, [buildingHeatSummary]);

  const clampSvgPan = (x: number, y: number, zoom: number) => {
    const rect = stage2DRef.current?.getBoundingClientRect();
    const w = rect?.width ?? 1000;
    const h = rect?.height ?? 680;
    const maxX = Math.round(Math.max(360, w * 0.45 * zoom + 240 * Math.max(0, zoom - 1)));
    const maxY = Math.round(Math.max(260, h * 0.42 * zoom + 200 * Math.max(0, zoom - 1)));
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y))
    };
  };

  useEffect(() => {
    const stageEl = stage2DRef.current;
    if (viewMode !== '2D' || !stageEl) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      setSvgZoom((prevZoom) => {
        const nextZoom = Math.max(0.75, Math.min(2.6, Math.round(prevZoom * factor * 100) / 100));
        if (nextZoom === prevZoom) return prevZoom;
        const centerRect = (canvasCenter2DRef.current ?? stageEl).getBoundingClientRect();
        const cx = e.clientX - (centerRect.left + centerRect.width / 2);
        const cy = e.clientY - (centerRect.top + centerRect.height / 2);
        const ratio = nextZoom / prevZoom;
        setSvgPan((prevPan) =>
          clampSvgPan(cx - (cx - prevPan.x) * ratio, cy - (cy - prevPan.y) * ratio, nextZoom)
        );
        return nextZoom;
      });
    };

    stageEl.addEventListener('wheel', onWheel, { passive: false });
    return () => stageEl.removeEventListener('wheel', onWheel);
  }, [viewMode, data]);

  if (!data) return null;

  const selectedUnit = data.units.find((u) => u.id === selectedId) ?? data.units[0];
  const selectedOccupants = occupantsByUnit.get(selectedUnit.id) || [];
  const hasExpandedUnits = data.units.some((u) => u.svg.y >= 390);
  const maxSvgY = Math.max(396, ...data.units.map((u) => u.svg.y + u.svg.h + 18));
  const selectedRepairs = data.repairs.filter(
    (r) => r.unitId === selectedUnit.id && r.status !== 'COMPLETED'
  );
  const selectedHeatStat = heatmapStatsByUnit[selectedUnit.id];
  const selectedUnitTimeAllCats = unitTimeAllCatStats[selectedUnit.id];
  const selectedAllTimeStat = allTimeStatsByUnit[selectedUnit.id];
  const totalHeatmapRepairs = buildingHeatSummary.reduce((sum, b) => sum + b.totalRepairs, 0);

  const handleLayerChange = (nextLayer: MapLayerMode) => {
    setLayerMode(nextLayer);
    if (nextLayer === 'HEATMAP') {
      setModalTab('REPAIRS');
    }
    const next = new URLSearchParams(searchParams);
    if (nextLayer === 'HEATMAP') {
      next.set('layer', 'heatmap');
    } else {
      next.delete('layer');
      next.delete('cat');
    }
    setSearchParams(next, { replace: true });
  };

  const handleViewModeChange = (nextView: '3D' | '2D' | 'LIST') => {
    setViewMode(nextView);
    const next = new URLSearchParams(searchParams);
    next.set('view', nextView);
    setSearchParams(next, { replace: true });
  };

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
    setHeatTimeRange('ALL');
    setHeatCategory('ALL');
    setHeatTierFilter('ALL');
  };

  const advancedFilterCount =
    [occFilter, maintFilter, deptFilter, genderFilter, petFilter, shiftFilter, clusterFilter].filter(
      (v) => v !== 'ALL'
    ).length +
    (layerMode === 'HEATMAP'
      ? [heatTimeRange !== 'ALL', heatCategory !== 'ALL', heatTierFilter !== 'ALL'].filter(Boolean).length
      : 0);

  const activeChips: ActiveFilterChip[] = [];
  if (layerMode === 'HEATMAP' && heatTimeRange !== 'ALL') {
    const rangeLbl = HEATMAP_TIME_RANGE_OPTIONS.find((o) => o.value === heatTimeRange)?.label || heatTimeRange;
    activeChips.push({
      key: 'heatTime',
      label: `ช่วงเวลา: ${rangeLbl}`,
      onRemove: () => setHeatTimeRange('ALL')
    });
  }
  if (layerMode === 'HEATMAP' && heatCategory !== 'ALL') {
    activeChips.push({
      key: 'heatCat',
      label: `หมวดซ่อม: ${heatCategory}`,
      onRemove: () => setHeatCategory('ALL')
    });
  }
  if (layerMode === 'HEATMAP' && heatTierFilter !== 'ALL') {
    const meta = HEATMAP_TIERS[heatTierFilter];
    activeChips.push({
      key: 'heatTier',
      label: `ระดับความถี่: ${meta.label} (${meta.rangeLabel})`,
      onRemove: () => setHeatTierFilter('ALL')
    });
  }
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

  const handleSelectUnit = (unitId: string) => {
    setSelectedId(unitId);
    setPanelOpen(true);
    setFilterPopoverOpen(false);
    if (layerMode === 'HEATMAP') {
      setModalTab('REPAIRS');
    }
    const next = new URLSearchParams(searchParams);
    next.set('unit', unitId);
    setSearchParams(next, { replace: true });
  };

  const focus2DUnit = (unit: { svg: { x: number; y: number; w: number; h: number } }) => {
    const wrapper = canvasCenter2DRef.current;
    const cardW = wrapper?.firstElementChild?.getBoundingClientRect().width
      ? wrapper.firstElementChild.getBoundingClientRect().width / Math.max(0.5, svgZoom)
      : Math.min(960, (stage2DRef.current?.clientWidth ?? 960) - 48);
    const cardH = (cardW * maxSvgY) / 1004;
    const nextZoom = Math.max(svgZoom, 1.45);
    const normX = 0.5 - (unit.svg.x + unit.svg.w / 2) / 1004;
    const normY = 0.5 - (unit.svg.y + unit.svg.h / 2) / maxSvgY;
    setSvgZoom(nextZoom);
    setSvgPan(clampSvgPan(Math.round(normX * cardW * nextZoom), Math.round(normY * cardH * nextZoom), nextZoom));
  };

  const handleFloorFilterSelect = (preset: FloorCameraPreset) => {
    setFloorFilter(preset);
    if (viewMode !== '2D') return;
    if (preset === 'ALL') {
      setSvgZoom(1);
      setSvgPan({ x: 0, y: 0 });
      return;
    }
    const cardW = Math.min(960, (stage2DRef.current?.clientWidth ?? 960) - 48);
    const cardH = (cardW * maxSvgY) / 1004;
    const target =
      preset === 'HOUSE'
        ? { nx: 0.22, ny: 0.12, zoom: 1.32 }
        : preset === 'D1_F2' || preset === 'D1_F1'
          ? { nx: -0.26, ny: 0.2, zoom: 1.38 }
          : { nx: -0.26, ny: -0.22, zoom: 1.38 };
    setSvgZoom(target.zoom);
    setSvgPan(
      clampSvgPan(
        Math.round(target.nx * cardW * target.zoom),
        Math.round(target.ny * cardH * target.zoom),
        target.zoom
      )
    );
  };

  const handleClosePanel = () => {
    setPanelOpen(false);
    const next = new URLSearchParams(searchParams);
    next.delete('unit');
    setSearchParams(next, { replace: true });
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

  const handleNextAlertTour = () => {
    if (alertTourUnits.length === 0) return;
    const nextIdx = (alertTourIdx + 1) % alertTourUnits.length;
    const targetId = alertTourUnits[nextIdx];
    setAlertTourIdx(nextIdx);
    setApprovalDrawerOpen(false);
    handleSelectUnit(targetId);
    if (viewMode === '3D') {
      map3DRef.current?.focusSelected(targetId);
    }
  };

  const handleQuickApproveOnMap = (caseId: string, unitId: string, applicantName: string) => {
    const res = hrDecideRoomProposal(caseId, 'APPROVE', '');
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    showToast(`อนุมัติห้อง ${unitId} (${applicantName}) ส่งต่อให้ทีมช่างแล้ว`, 'success');
    setSelectedId(unitId);
    if (viewMode === '3D') {
      map3DRef.current?.focusSelected(unitId);
    }
  };

  const repairBase = readOnly ? '/executive/maintenance' : '/admin/repairs';

  const legendContent =
    layerMode === 'HEATMAP' ? (
      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        {HEATMAP_TIER_ORDER.map((lvl) => {
          const meta = HEATMAP_TIERS[lvl];
          return (
            <span
              key={lvl}
              className="inline-flex items-center gap-1 font-medium text-slate-800 px-1.5 py-0.5 rounded-md bg-slate-50 border border-slate-200 whitespace-nowrap"
            >
              <span
                className="w-2.5 h-2.5 rounded shrink-0"
                style={{
                  backgroundColor: meta.fillHex,
                  border: `2px ${lvl === 'NONE' ? 'dashed' : 'solid'} ${meta.strokeHex}`
                }}
                aria-hidden="true"
              />
              <span>
                <strong>{meta.rangeLabel}</strong> ({meta.label}) • {heatTierCounts[lvl]}
              </span>
            </span>
          );
        })}
      </div>
    ) : layerMode === 'DEPARTMENT' ? (
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {Object.entries(DEPT_3D_PALETTE).map(([code, meta]) => (
          <span key={code} className="inline-flex items-center gap-1.5 font-medium text-slate-800">
            <span
              className="w-3 h-3 rounded"
              style={{ backgroundColor: meta.border }}
              aria-hidden="true"
            />
            {meta.label.replace('ฝ่าย', '')}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
          <span className="w-3 h-3 rounded border border-[#15803d] bg-[#ecfdf5]" aria-hidden="true" />
          ว่าง
        </span>
      </div>
    ) : layerMode === 'COST' ? (
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
          <span className="w-3 h-3 rounded bg-[#c8102e]" aria-hidden="true" />
          สูง / ใบ JR
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
          <span className="w-3 h-3 rounded bg-[#d97706]" aria-hidden="true" />
          ปานกลาง (12k–30k)
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
          <span className="w-3 h-3 rounded bg-[#059669]" aria-hidden="true" />
          ต่ำ (&lt;12k)
        </span>
      </div>
    ) : layerMode === 'CONTEXT' ? (
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
          <span className="w-3 h-3 rounded bg-[#d97706]" aria-hidden="true" />
          เด็กเล็ก
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
          <span className="w-3 h-3 rounded bg-[#059669]" aria-hidden="true" />
          สัตว์เลี้ยง
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
          <span className="w-3 h-3 rounded bg-[#0284c7]" aria-hidden="true" />
          ทั้งสองอย่าง
        </span>
      </div>
    ) : (
      <div className="flex flex-wrap items-center gap-2.5 text-xs">
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
          <span className="w-3 h-3 rounded border border-[#15803d] bg-[#ecfdf5]" aria-hidden="true" />
          ว่าง
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
          <span className="w-3 h-3 rounded border border-[#475569] bg-[#f1f5f9]" aria-hidden="true" />
          มีผู้พัก
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
          <span className="w-3 h-3 rounded border border-[#6d28d9] bg-[#f5f3ff]" aria-hidden="true" />
          จอง
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
          <span className="w-3 h-3 rounded border border-dashed border-[#c8102e] bg-[#fef2f2]" aria-hidden="true" />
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
    );

  const isListView = viewMode === 'LIST';

  return (
    <div
      className={`relative flex-1 min-h-0 h-full w-full overflow-hidden bg-[#e8eef5] ${
        isListView ? 'flex flex-col' : ''
      }`}
    >
      <h1 className="sr-only">
        {hrHeadPortal
          ? 'แผนผัง 3 มิติสำหรับหัวหน้า HR'
          : techPortal
            ? 'แผนผัง 3 มิติสำหรับทีมช่าง'
            : executivePortal
              ? 'แผนผัง 3 มิติสำหรับผู้บริหาร'
              : layerMode === 'HEATMAP'
                ? 'แผนที่ความถี่งานซ่อม (Heatmap)'
                : 'แผนผังที่พักอาศัย SCG ทุ่งสง'}
      </h1>

      {/* ============================================================
          LAYER 0: FULL-VIEWPORT MAP CANVAS (3D / 2D SVG / LIST)
         ============================================================ */}
      <div className={isListView ? 'order-2 flex-1 min-h-0 flex flex-col' : 'absolute inset-0'}>
        {viewMode === '3D' && (
          <Suspense
            fallback={
              <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-sm font-semibold text-slate-700 bg-[#e8eef5]">
                <Spinner size="lg" label="กำลังโหลดแผนผัง 3 มิติ..." />
              </div>
            }
          >
            <VillageMap3D
              ref={map3DRef}
              units={data.units}
              householdsByUnit={householdsByUnit}
              occupantsByUnit={occupantsByUnit}
              matchedUnitIds={matchedIds}
              selectedUnitId={panelOpen ? selectedUnit.id : null}
              highlightUnitId={highlightUnit}
              candidateUnitIds={activeApprovalCandidateIds}
              cameraPreset={floorFilter}
              readOnly={readOnly}
              showResidentNames={canSeeNames}
              layerMode={layerMode}
              heatmapStatsByUnit={heatmapStatsByUnit}
              costByUnit={costByUnit}
              alertBeaconsByUnit={alertBeaconsByUnit}
              explodedFloors={explodedFloors}
              smartLodLabels={smartLodLabels}
              fullViewport
              showEmbeddedControls={false}
              sidePanelOffset={panelOpen}
              satelliteOpacity={satelliteOpacity}
              showTrees={showTrees}
              showContextBuildings={showContextBuildings}
              showBoundaryGrid={showBoundaryGrid}
              showZoneLabels={showZoneLabels}
              onHudUpdate={setSiteHud}
              onSelectUnit={(id) => handleSelectUnit(id)}
              onFallback2D={() => handleViewModeChange('2D')}
            />
          </Suspense>
        )}

        {viewMode === '2D' && (
          <div
            ref={stage2DRef}
            data-testid="map-2d-stage"
            onPointerDown={(e) => {
              if (e.pointerType === 'mouse' && e.button !== 0) return;
              drag2DRef.current = {
                pointerId: e.pointerId,
                startX: e.clientX,
                startY: e.clientY,
                originX: svgPan.x,
                originY: svgPan.y,
                moved: false
              };
            }}
            onPointerMove={(e) => {
              const d = drag2DRef.current;
              if (d.pointerId !== e.pointerId) return;
              const dx = e.clientX - d.startX;
              const dy = e.clientY - d.startY;
              if (!d.moved) {
                if (Math.hypot(dx, dy) <= 5) return;
                d.moved = true;
                suppressUnitClick2DRef.current = true;
                setIsDragging2D(true);
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {}
              }
              setSvgPan(clampSvgPan(d.originX + dx, d.originY + dy, svgZoom));
            }}
            onPointerUp={(e) => {
              const d = drag2DRef.current;
              if (d.pointerId !== e.pointerId) return;
              const wasMoved = d.moved;
              if (wasMoved) {
                try {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                } catch {}
              }
              drag2DRef.current.pointerId = null;
              drag2DRef.current.moved = false;
              setIsDragging2D(false);
              if (wasMoved) {
                window.setTimeout(() => {
                  suppressUnitClick2DRef.current = false;
                }, 0);
              }
            }}
            onPointerCancel={(e) => {
              if (drag2DRef.current.pointerId !== e.pointerId) return;
              drag2DRef.current.pointerId = null;
              drag2DRef.current.moved = false;
              setIsDragging2D(false);
              suppressUnitClick2DRef.current = false;
            }}
            className={`relative w-full h-full overflow-hidden touch-none select-none px-3 sm:px-6 pb-20 transition-[padding] duration-200 flex items-center justify-center ${
              layerMode === 'HEATMAP' ? 'pt-32 sm:pt-28' : 'pt-28 sm:pt-20'
            } ${panelOpen ? 'md:pl-[412px]' : ''} ${isDragging2D ? 'cursor-grabbing' : 'cursor-grab'}`}
          >
            <div ref={canvasCenter2DRef} className="w-full max-w-[960px] flex items-center justify-center">
              <div
                data-testid="map-2d-canvas"
                className="w-full bg-white rounded-2xl shadow-xl border border-slate-200 p-2.5 sm:p-4 will-change-transform"
                style={{
                  transform: `translate3d(${svgPan.x}px, ${svgPan.y}px, 0) scale(${svgZoom})`,
                  transformOrigin: 'center center',
                  transition: isDragging2D ? 'none' : 'transform 140ms cubic-bezier(0.22, 1, 0.36, 1)'
                }}
              >
                <svg
                  viewBox={`0 0 1004 ${maxSvgY}`}
                  role="img"
                  aria-label={`แผนผัง 2 มิติ หมู่บ้านพักอาศัย SCG ทุ่งสง ${data.units.length} หน่วย`}
                  className="w-full h-auto select-none bg-[#f8fafc] rounded-xl border border-slate-200"
                >
                <rect x="14" y="14" width="516" height="252" rx="12" fill="#ffffff" stroke="#e2e8f0" strokeWidth="1.5" />
                <text x="28" y="39" fill="#0f172a" fontSize="13.5" fontWeight="700">
                  บ้านพักเดี่ยว — ซอย A &amp; ซอย B
                  {layerMode === 'HEATMAP'
                    ? ` (ซ่อมรวม ${(buildingTotalsByName['โซน A'] ?? 0) + (buildingTotalsByName['โซน B'] ?? 0)} ครั้ง)`
                    : ''}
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
                  {layerMode === 'HEATMAP' ? ` • รวม ${buildingTotalsByName['หอพัก 1'] ?? 0} ครั้ง` : ''}
                </text>

                <rect x="544" y="220" width="448" height="160" rx="12" fill="#ffffff" stroke="#e2e8f0" strokeWidth="1.5" />
                <text x="560" y="240" fill="#0f172a" fontSize="13.5" fontWeight="700">
                  หอพักหญิง อาคาร 2 (ชั้น 2 / ชั้น 1)
                  {layerMode === 'HEATMAP' ? ` • รวม ${buildingTotalsByName['หอพัก 2'] ?? 0} ครั้ง` : ''}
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
                  const isSelected = panelOpen && u.id === selectedUnit.id;
                  const isHighlighted = highlightUnit === u.id;
                  const stat = heatmapStatsByUnit[u.id];
                  const heatTier = stat?.tier ?? HEATMAP_TIERS.NONE;
                  const heatCount = stat?.count ?? 0;
                  const statusStyle = getSvgStyle(u);
                  const style =
                    layerMode === 'HEATMAP'
                      ? {
                          fill: heatTier.fillHex,
                          stroke: heatTier.strokeHex,
                          text: heatTier.textHex,
                          dashed: heatTier.level === 'NONE'
                        }
                      : statusStyle;
                  const occs = occupantsByUnit.get(u.id) || [];
                  const hh = occs[0];
                  const usedBeds = occs.reduce((s, o) => s + (Number(o.householdSize) || 1), 0);
                  const hasHazard = u.maintenanceStatus === 'HAZARDOUS';
                  const hasUrgent = u.maintenanceStatus === 'URGENT';
                  const hasMinor = u.maintenanceStatus === 'MINOR_REPAIR';

                  const statusShort =
                    layerMode === 'HEATMAP'
                      ? heatTier.label
                      : u.maintenanceStatus === 'MAJOR_REPAIR'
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

                  const svgStrokeWidth =
                    isSelected || isHighlighted
                      ? 3.5
                      : layerMode === 'HEATMAP'
                        ? heatTier.level === 'HIGH'
                          ? 3
                          : heatTier.level === 'MEDIUM'
                            ? 2.25
                            : 1.5
                        : 1.75;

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
                          ? layerMode === 'HEATMAP'
                            ? `${u.id} ${u.zone} ความถี่ซ่อม ${heatCount} ครั้ง ระดับ${heatTier.label}`
                            : `${u.id} ${u.zone} ${OCCUPANCY_META[u.occupancyStatus].label} ${MAINTENANCE_META[u.maintenanceStatus].label}`
                          : undefined
                      }
                      onClick={() => !suppressUnitClick2DRef.current && matched && handleSelectUnit(u.id)}
                      onKeyDown={(e) => {
                        if (!matched) return;
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectUnit(u.id);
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
                        strokeWidth={svgStrokeWidth}
                        strokeDasharray={style.dashed ? '4 3' : undefined}
                      />
                      <text
                        x={layerMode === 'HEATMAP' ? u.svg.x + u.svg.w / 2 - 10 : u.svg.x + u.svg.w / 2}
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
                        fill={layerMode === 'HEATMAP' ? style.text : '#334155'}
                        fontSize="11"
                        fontWeight="600"
                      >
                        {statusShort}
                      </text>
                      {layerMode === 'HEATMAP' ? (
                        <g transform={`translate(${u.svg.x + u.svg.w - 28}, ${u.svg.y + 6})`}>
                          <rect
                            width="23"
                            height="18"
                            rx="7"
                            fill={heatTier.pillBgHex}
                            stroke="#ffffff"
                            strokeWidth="1.5"
                          />
                          <text
                            x="11.5"
                            y="12.5"
                            textAnchor="middle"
                            fill={heatTier.pillTextHex}
                            fontSize="11"
                            fontWeight="800"
                          >
                            {heatCount}
                          </text>
                        </g>
                      ) : (
                        (hasHazard || hasUrgent || hasMinor) && (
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
                        )
                      )}
                    </g>
                  );
                })}
                </svg>
              </div>
            </div>
          </div>
        )}

        {viewMode === 'LIST' && (
          <div
            data-testid="map-list-scroll"
            className={`w-full flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scroll px-4 sm:px-6 pt-3 pb-28 sm:pb-24 transition-[padding] duration-200 ${
              panelOpen ? 'md:pl-[412px]' : ''
            }`}
            aria-label="มุมมองรายการที่พักแทนแผนผัง"
          >
            <div className="max-w-[1160px] mx-auto space-y-3">
              {layerMode === 'HEATMAP' && listUnits.length > 0 && (
                <div className="bg-white/95 rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-700 shadow-xs">
                  แสดงความถี่รวมรายหน่วย เรียงจากจำนวนครั้งซ่อมสูงสุดลงมา — กดเลือกห้องเพื่อดูหมวดที่ซ่อมบ่อยและประวัติ
                </div>
              )}

              {listUnits.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {listUnits.map((u) => {
                    const isSelected = panelOpen && u.id === selectedUnit.id;
                    const hh = householdsByUnit.get(u.id);
                    const stat = heatmapStatsByUnit[u.id];
                    const tier = stat?.tier ?? HEATMAP_TIERS.NONE;
                    const count = stat?.count ?? 0;
                    const filledBars =
                      tier.level === 'HIGH' ? 4 : tier.level === 'MEDIUM' ? 3 : tier.level === 'LOW' ? 2 : 0;

                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => handleSelectUnit(u.id)}
                        className={`text-left p-3.5 rounded-2xl border shadow-xs transition-all min-h-[44px] cursor-pointer ${
                          isSelected
                            ? 'border-[#c8102e] bg-red-50/70 ring-2 ring-red-200'
                            : 'border-slate-200 bg-white hover:border-red-300 hover:shadow-md'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">{u.id}</span>
                          {layerMode === 'HEATMAP' ? (
                            <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold tabular-nums ${tier.badgeClass}`}>
                              {count} ครั้ง • {tier.label}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-600 tabular-nums">{u.distanceMeters} ม.</span>
                          )}
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5">
                          {u.zone} • ชั้น {u.floor}
                        </div>

                        {layerMode === 'HEATMAP' ? (
                          <div className="mt-2.5 space-y-1.5">
                            <div className="flex items-center gap-1" aria-hidden="true">
                              {[1, 2, 3, 4].map((seg) => (
                                <span
                                  key={seg}
                                  className={`h-2 flex-1 rounded-full ${
                                    seg <= filledBars ? tier.barClass : 'bg-slate-200'
                                  }`}
                                />
                              ))}
                            </div>
                            <div className="flex items-center justify-between gap-2 text-xs text-slate-700">
                              <span>
                                {count > 0
                                  ? `ปิดแล้ว ${stat.completedCount} • ค้าง ${stat.openCount}`
                                  : 'ไม่มีประวัติซ่อมในช่วงที่เลือก'}
                              </span>
                              <span className="font-semibold text-[#991b1b]">กดดูรายละเอียด &rarr;</span>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="flex flex-wrap gap-1.5 mt-2">
                              <OccupancyBadge status={u.occupancyStatus} />
                              <MaintenanceBadge status={u.maintenanceStatus} />
                            </div>
                            {hh && (
                              <div className="text-xs text-slate-700 mt-2">
                                {canSeeNames
                                  ? `${hh.residentName} • ${DEPT_LABELS[hh.originDepartment] || hh.originDepartment}`
                                  : `${DEPT_LABELS[hh.originDepartment] || hh.originDepartment} • ${SHIFT_LABELS[hh.shift]}`}
                              </div>
                            )}
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="p-8 text-center space-y-3 bg-white rounded-2xl border border-slate-200 shadow-sm max-w-md mx-auto">
                  <div className="text-sm font-semibold text-slate-800">ไม่พบหน่วยที่พักตามเงื่อนไขที่เลือก</div>
                  <button type="button" onClick={resetAllFilters} className="btn-secondary text-sm">
                    ล้างตัวกรองทั้งหมด
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ============================================================
          LAYER 1: FLOATING GOOGLE MAPS-STYLE TOP SEARCH & FILTER BAR
         ============================================================ */}
      <div
        className={
          isListView
            ? `order-1 relative shrink-0 px-3 pt-3 pb-2 bg-[#e8eef5]/95 border-b border-slate-200/80 flex flex-col gap-2 ${
                filterPopoverOpen ? 'z-40' : 'z-20'
              }`
            : `absolute top-3 inset-x-3 pointer-events-none flex flex-col gap-2 ${
                filterPopoverOpen ? 'z-40' : 'z-20'
              }`
        }
      >
        <div className="flex flex-wrap lg:flex-nowrap items-start justify-between gap-2">
          {/* Left: Search Pill + Zone Pills */}
          <div className="flex flex-wrap sm:flex-nowrap items-start gap-2 min-w-0 w-full lg:w-auto lg:flex-1">
            {/* Search & Advanced Filter Popover Trigger */}
            <div ref={filterPopoverRef} className="pointer-events-auto relative w-full sm:w-[240px] xl:w-[270px] shrink-0">
              <div className="flex items-center gap-1 rounded-2xl bg-white shadow-lg border border-slate-200 pl-3 pr-1.5 py-0.5 focus-within:border-[#c8102e] focus-within:ring-2 focus-within:ring-red-100">
                <Search className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
                <label htmlFor="map-filter-search" className="sr-only">
                  ค้นหาห้อง โซน หรือชื่อผู้พัก
                </label>
                <input
                  id="map-filter-search"
                  type="search"
                  autoComplete="off"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder={canSeeNames ? 'ค้นหาห้อง, โซน หรือชื่อผู้พัก...' : 'ค้นหารหัสห้องหรือโซน (เช่น D1-103)...'}
                  className="flex-1 min-w-0 min-h-[44px] bg-transparent text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none"
                />
                {searchText.trim() && (
                  <button
                    type="button"
                    onClick={() => setSearchText('')}
                    aria-label="ล้างคำค้นหา"
                    className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setFilterPopoverOpen((v) => !v)}
                  aria-expanded={filterPopoverOpen}
                  aria-label="เปิดตัวกรองทั้งหมด"
                  className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl text-xs font-bold shrink-0 cursor-pointer transition-colors ${
                    filterPopoverOpen || advancedFilterCount > 0
                      ? 'bg-[#c8102e] text-white'
                      : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                  }`}
                >
                  <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
                  <span>ตัวกรอง{advancedFilterCount > 0 ? ` (${advancedFilterCount})` : ''}</span>
                </button>
              </div>

              {/* Floating All-Filters Popover (Desktop anchored dropdown; Mobile bottom modal sheet above zoom/layer bars) */}
              {filterPopoverOpen && (
                <>
                  <div
                    className="fixed inset-0 bg-slate-900/40 z-40 sm:hidden"
                    onClick={() => setFilterPopoverOpen(false)}
                    aria-hidden="true"
                  />
                  <div
                    role="dialog"
                    aria-label="ตัวกรองแผนผังทั้งหมด"
                    className="fixed inset-x-3 bottom-3 top-auto z-50 sm:absolute sm:inset-auto sm:top-full sm:left-0 sm:mt-2 sm:w-[420px] sm:max-w-[calc(100vw-1.5rem)] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col max-h-[74dvh] sm:max-h-[70dvh] overflow-hidden animate-modal-in"
                  >
                    <div className="shrink-0 flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 bg-white">
                      <div>
                        <div className="text-sm font-bold text-slate-900">ตัวกรองข้อมูลแผนผัง</div>
                        <div className="text-xs text-slate-600">
                          แสดงผล {matchedUnits.length} จาก {data.units.length} หน่วย
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setFilterPopoverOpen(false)}
                        aria-label="ปิดหน้าต่างตัวกรอง"
                        className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="flex-1 overflow-y-auto custom-scroll p-4 space-y-3">

                  {layerMode === 'HEATMAP' && (
                    <div className="p-3 rounded-xl bg-red-50/60 border border-red-200 space-y-2.5">
                      <div className="text-xs font-bold text-[#991b1b] flex items-center gap-1.5">
                        <Flame className="w-4 h-4" aria-hidden="true" />
                        <span>ตัวกรอง Heatmap ความถี่งานซ่อม</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label htmlFor="pop-heat-cat" className="block text-xs font-semibold text-slate-700 mb-1">
                            หมวดหมู่งานซ่อม
                          </label>
                          <select
                            id="pop-heat-cat"
                            value={heatCategory}
                            onChange={(e) => setHeatCategory(e.target.value)}
                            className="input-control"
                          >
                            <option value="ALL">ทุกหมวดหมู่</option>
                            {REPAIR_CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label htmlFor="pop-heat-tier" className="block text-xs font-semibold text-slate-700 mb-1">
                            ระดับความถี่
                          </label>
                          <select
                            id="pop-heat-tier"
                            value={heatTierFilter}
                            onChange={(e) => setHeatTierFilter(e.target.value as 'ALL' | HeatmapTierLevel)}
                            className="input-control"
                          >
                            <option value="ALL">ทุกระดับ ({data.units.length})</option>
                            <option value="HIGH">ถี่มาก: 5+ ครั้ง ({heatTierCounts.HIGH})</option>
                            <option value="MEDIUM">ปานกลาง: 3–4 ครั้ง ({heatTierCounts.MEDIUM})</option>
                            <option value="LOW">น้อย: 1–2 ครั้ง ({heatTierCounts.LOW})</option>
                            <option value="NONE">ไม่มีงานซ่อม: 0 ครั้ง ({heatTierCounts.NONE})</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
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

                    <div>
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

                    <div className="sm:col-span-2">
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
                  </div>

                  <div className="shrink-0 flex items-center justify-between gap-2 px-4 py-3 border-t border-slate-200 bg-slate-50">
                    <button type="button" onClick={resetAllFilters} className="btn-secondary text-xs">
                      ล้างตัวกรองทั้งหมด
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterPopoverOpen(false)}
                      className="btn-primary text-xs"
                    >
                      ดูผลบนแผนผัง ({matchedUnits.length})
                    </button>
                  </div>
                  </div>
                </>
              )}
            </div>

            {/* Scrollable Zone/Floor Quick Chips (Google Maps category pill style) */}
            <div
              role="tablist"
              aria-label="เลือกโซนหรือชั้นที่พัก"
              className="pointer-events-auto flex items-center gap-1 overflow-x-auto flex-1 min-w-0 max-w-full py-0.5 no-scrollbar"
            >
              {FLOOR_TABS.map((tab) => {
                const active = floorFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleFloorFilterSelect(tab.id)}
                    className={`min-h-[44px] px-2.5 xl:px-3.5 rounded-full text-xs font-semibold border shadow-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#c8102e] text-white border-[#c8102e]'
                        : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {tab.id === 'ALL' ? `ทั้งหมด (${data.units.length})` : tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: HR Head Approval Drawer (ONLY HR_HEAD) OR Executive Workflow Shortcut + 3-Way View Switcher */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-2 shrink-0">
            {hrHeadPortal && (
              <button
                type="button"
                onClick={() => {
                  setApprovalDrawerOpen((v) => !v);
                  if (!approvalDrawerOpen) setPanelOpen(false);
                }}
                className={`inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-2xl text-xs sm:text-sm font-bold shadow-lg border cursor-pointer transition-colors ${
                  approvalDrawerOpen
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-[#c8102e] text-white border-[#c8102e] hover:bg-[#a50d26]'
                }`}
              >
                <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                <span>อนุมัติห้อง</span>
                {pendingApprovalsTotal > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full text-[11px] font-extrabold bg-white text-[#c8102e] tabular-nums">
                    {pendingApprovalsTotal}
                  </span>
                )}
              </button>
            )}
            {adminPortal && !readOnly && !returnReq && (
              <button
                type="button"
                onClick={() => navigate('/admin/onboarding')}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-2xl text-xs sm:text-sm font-bold shadow-lg border border-slate-200 bg-white text-slate-900 hover:border-[#c8102e] cursor-pointer transition-colors"
              >
                <ClipboardCheck className="w-4 h-4 text-[#c8102e]" aria-hidden="true" />
                <span>เตรียมเข้าพัก</span>
                {roleInboxCounts.adminTotal > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-100 text-amber-950 border border-amber-300 tabular-nums">
                    {roleInboxCounts.adminTotal}
                  </span>
                )}
              </button>
            )}
            {techPortal && (
              <button
                type="button"
                onClick={() => navigate('/tech/queue')}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-2xl text-xs sm:text-sm font-bold shadow-lg border border-slate-200 bg-white text-slate-900 hover:border-[#c8102e] cursor-pointer transition-colors"
              >
                <Wrench className="w-4 h-4 text-[#c8102e]" aria-hidden="true" />
                <span>คิวงานช่าง</span>
                {roleInboxCounts.techTotal > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#c8102e] text-white tabular-nums">
                    {roleInboxCounts.techTotal}
                  </span>
                )}
              </button>
            )}
            {executivePortal && !hrHeadPortal && (
              <button
                type="button"
                onClick={() => navigate('/executive/cases')}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-2xl text-xs sm:text-sm font-bold shadow-lg border border-slate-200 bg-white text-slate-900 hover:border-[#c8102e] cursor-pointer transition-colors"
              >
                <ClipboardCheck className="w-4 h-4 text-[#c8102e]" aria-hidden="true" />
                <span>ติดตามคำขอ</span>
              </button>
            )}
            {returnReq && !readOnly && (
              <button
                type="button"
                onClick={() => navigate(`/admin/allocation?req=${encodeURIComponent(returnReq)}`)}
                className="btn-primary text-xs sm:text-sm shadow-lg"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>กลับไปจัดสรร {returnReq}</span>
              </button>
            )}
            <div
              className="inline-flex rounded-2xl border border-slate-200 bg-white shadow-lg p-1"
              role="group"
              aria-label="เลือกมุมมองแผนผัง"
            >
              <button
                type="button"
                aria-pressed={viewMode === '3D'}
                onClick={() => handleViewModeChange('3D')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer transition-colors ${
                  viewMode === '3D' ? 'bg-[#c8102e] text-white' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Box className="w-4 h-4" aria-hidden="true" />
                <span>3 มิติ</span>
              </button>
              <button
                type="button"
                aria-pressed={viewMode === '2D'}
                onClick={() => handleViewModeChange('2D')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer transition-colors ${
                  viewMode === '2D' ? 'bg-[#c8102e] text-white' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <MapIcon className="w-4 h-4" aria-hidden="true" />
                <span>ผัง 2 มิติ</span>
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'LIST'}
                onClick={() => handleViewModeChange('LIST')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer transition-colors ${
                  viewMode === 'LIST' ? 'bg-[#c8102e] text-white' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <List className="w-4 h-4" aria-hidden="true" />
                <span>รายการ</span>
              </button>
            </div>
          </div>
        </div>

        {/* Row 2: Floating Heatmap Strip inside map edge (shifts right of Side Modal on Desktop when open) */}
        {layerMode === 'HEATMAP' && (
          <div
            className={`transition-[padding] duration-200 flex flex-wrap items-center gap-2 ${
              panelOpen ? 'md:pl-[402px]' : ''
            }`}
          >
            <div
              className="pointer-events-auto inline-flex items-center gap-1 rounded-2xl bg-white/95 backdrop-blur border border-red-200 shadow-md p-1 overflow-x-auto max-w-full"
              role="group"
              aria-label="เลือกช่วงเวลา Heatmap"
            >
              <span className="hidden sm:inline-flex items-center gap-1 px-2 text-xs font-bold text-[#991b1b] shrink-0">
                <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{totalHeatmapRepairs} ครั้ง:</span>
              </span>
              {HEATMAP_TIME_RANGE_OPTIONS.map((opt) => {
                const active = heatTimeRange === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setHeatTimeRange(opt.value)}
                    className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      active ? 'bg-[#991b1b] text-white' : 'text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="pointer-events-auto relative inline-flex items-center rounded-2xl bg-white/95 backdrop-blur border border-slate-200 shadow-md h-[54px] px-3">
              <label htmlFor="heatmap-filter-category" className="sr-only">
                เลือกหมวดหมู่งานซ่อม
              </label>
              <select
                id="heatmap-filter-category"
                value={heatCategory}
                onChange={(e) => setHeatCategory(e.target.value)}
                className="bg-transparent text-xs sm:text-sm font-semibold text-slate-800 pr-2 py-2 leading-tight focus:outline-none cursor-pointer"
              >
                <option value="ALL">ทุกหมวดซ่อม</option>
                {REPAIR_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    หมวด: {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="pointer-events-auto hidden xl:inline-flex items-center gap-1.5 rounded-2xl bg-white/95 backdrop-blur border border-slate-200 shadow-md px-2.5 py-1">
              {buildingHeatSummary.map((b) => {
                const targetFloor: FloorCameraPreset =
                  b.building === 'หอพัก 1' ? 'D1_F1' : b.building === 'หอพัก 2' ? 'D2_F1' : 'HOUSE';
                return (
                  <button
                    key={b.building}
                    type="button"
                    onClick={() => setFloorFilter(targetFloor)}
                    className="min-h-[44px] px-2.5 rounded-xl hover:bg-slate-100 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>{b.building}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${b.tier.badgeClass}`}>
                      {b.totalRepairs}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Active filter summary pills when filters are engaged */}
        {activeChips.length > 0 && (
          <div className={`pointer-events-auto transition-[padding] duration-200 ${panelOpen ? 'md:pl-[402px]' : ''}`}>
            <div className="inline-flex max-w-full bg-white/95 backdrop-blur rounded-2xl border border-slate-200 shadow-md px-3 py-2">
              <FilterChipsBar
                chips={activeChips}
                onResetAll={resetAllFilters}
                matchedCount={matchedUnits.length}
                totalCount={data.units.length}
                unitLabel="หน่วย"
              />
            </div>
          </div>
        )}
      </div>

      {/* ============================================================
          LAYER 2: GOOGLE MAPS-STYLE DISMISSIBLE LEFT SIDE MODAL
          Desktop (>=768px): Floating left panel with middle '<' collapse tab
          Mobile (<768px): Bottom modal sheet with dark backdrop
         ============================================================ */}
      {panelOpen && (
        <>
          <div
            className="fixed inset-0 bg-slate-900/40 z-30 md:hidden"
            onClick={handleClosePanel}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="false"
            aria-label={`รายละเอียดหน่วยที่พัก ${selectedUnit.id}`}
            className="fixed inset-x-0 bottom-0 max-h-[82dvh] rounded-t-2xl z-40 md:z-30 md:absolute md:top-[74px] md:left-3 md:bottom-3 md:right-auto md:max-h-none md:w-[390px] md:rounded-2xl bg-white shadow-2xl border border-slate-200 flex flex-col animate-modal-in"
          >
            {/* Desktop Google Maps-style right-edge collapse tab */}
            <button
              type="button"
              onClick={handleClosePanel}
              aria-label="พับเก็บหน้าต่างรายละเอียด"
              className="hidden md:inline-flex items-center justify-center absolute -right-6 top-1/2 -translate-y-1/2 w-6 h-12 rounded-r-xl bg-white border border-l-0 border-slate-300 shadow-md text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>

            {/* Panel Header + Explicit Close Button */}
            <div className="shrink-0 p-4 border-b border-slate-200 bg-slate-50/80 rounded-t-2xl space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-600 truncate">
                    {selectedUnit.zone} • ชั้น {selectedUnit.floor}
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 mt-0.5">
                    {selectedUnit.id} <span className="text-sm font-semibold text-slate-700">({selectedUnit.typeLabel})</span>
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handleClosePanel}
                  aria-label="ปิดหน้าต่างรายละเอียด"
                  className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <OccupancyBadge status={selectedUnit.occupancyStatus} />
                <MaintenanceBadge status={selectedUnit.maintenanceStatus} />
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-bold tabular-nums ${
                    (selectedHeatStat?.tier ?? HEATMAP_TIERS.NONE).badgeClass
                  }`}
                >
                  ซ่อม {selectedHeatStat?.count ?? 0} ครั้ง
                </span>
              </div>

              {/* Quick Action Row (Google Maps PC round action icons + clear Thai labels) */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    if (viewMode === '3D') map3DRef.current?.focusSelected(selectedUnit.id);
                    else if (viewMode === '2D') focus2DUnit(selectedUnit);
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-full bg-[#c8102e] text-white text-xs font-semibold hover:bg-[#a30d24] cursor-pointer"
                >
                  <Crosshair className="w-4 h-4" aria-hidden="true" />
                  <span>ซูมห้องนี้</span>
                </button>

                {!readOnly ? (
                  <>
                    <button
                      type="button"
                      onClick={() => navigate(`/admin/repairs/new?unit=${encodeURIComponent(selectedUnit.id)}`)}
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-full bg-white border border-slate-300 text-slate-800 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
                    >
                      <Wrench className="w-4 h-4 text-[#c8102e]" aria-hidden="true" />
                      <span>แจ้งซ่อม</span>
                    </button>
                    <button
                      type="button"
                      onClick={openMajorModal}
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-full bg-white border border-slate-300 text-slate-800 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
                    >
                      <ShieldAlert className="w-4 h-4 text-orange-700" aria-hidden="true" />
                      <span>{selectedUnit.maintenanceStatus === 'MAJOR_REPAIR' ? 'ปลดชำรุด' : 'ชำรุดหนัก'}</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigate('/executive/maintenance')}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-full bg-white border border-slate-300 text-slate-800 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
                  >
                    <ClipboardList className="w-4 h-4 text-[#c8102e]" aria-hidden="true" />
                    <span>รายงานซ่อมรวม</span>
                  </button>
                )}
              </div>
            </div>

            {/* 3 Google Maps Tabs: ภาพรวม | สถิติและงานซ่อม | ผู้พักและข้างเคียง */}
            <div
              role="tablist"
              aria-label="หมวดข้อมูลรายละเอียดบ้าน"
              className="shrink-0 grid grid-cols-3 border-b border-slate-200 bg-white"
            >
              <button
                type="button"
                role="tab"
                aria-selected={modalTab === 'OVERVIEW'}
                onClick={() => setModalTab('OVERVIEW')}
                className={`min-h-[44px] px-2 text-xs font-bold border-b-2 inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                  modalTab === 'OVERVIEW'
                    ? 'border-[#c8102e] text-[#c8102e]'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>ภาพรวม</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={modalTab === 'REPAIRS'}
                onClick={() => setModalTab('REPAIRS')}
                className={`min-h-[44px] px-2 text-xs font-bold border-b-2 inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                  modalTab === 'REPAIRS'
                    ? 'border-[#c8102e] text-[#c8102e]'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>งานซ่อม ({selectedHeatStat?.count ?? 0})</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={modalTab === 'NEIGHBORS'}
                onClick={() => setModalTab('NEIGHBORS')}
                className={`min-h-[44px] px-2 text-xs font-bold border-b-2 inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                  modalTab === 'NEIGHBORS'
                    ? 'border-[#c8102e] text-[#c8102e]'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>ผู้พัก/ข้างเคียง</span>
              </button>
            </div>

            {/* Scrollable Modal Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scroll">
              {modalTab === 'OVERVIEW' && (
                <>
                  {/* Quick summary card inviting drill-down to REPAIRS tab */}
                  <button
                    type="button"
                    onClick={() => setModalTab('REPAIRS')}
                    className="w-full text-left p-3.5 rounded-xl border border-red-200 bg-red-50/40 hover:bg-red-50/80 space-y-1.5 min-h-[44px] cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">
                        สถิติความถี่งานซ่อมของ {selectedUnit.id}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-bold tabular-nums ${
                          (selectedHeatStat?.tier ?? HEATMAP_TIERS.NONE).badgeClass
                        }`}
                      >
                        {selectedHeatStat?.count ?? 0} ครั้ง • {(selectedHeatStat?.tier ?? HEATMAP_TIERS.NONE).label}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-700">
                      <span>
                        {selectedUnitTimeAllCats?.topCategory
                          ? `พบมากที่สุด: ${selectedUnitTimeAllCats.topCategory}`
                          : 'ยังไม่มีประวัติซ่อมในช่วงที่เลือก'}
                      </span>
                      <span className="font-semibold text-[#991b1b] inline-flex items-center gap-0.5">
                        <span>ดูหมวดซ่อมแยกย่อย</span>
                        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    </div>
                  </button>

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

                  <dl className="grid grid-cols-2 gap-2.5 text-xs sm:text-sm">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <dt className="text-slate-600 text-xs">ความจุ</dt>
                      <dd className="font-bold text-slate-900 tabular-nums">{selectedUnit.capacity} คน</dd>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <dt className="text-slate-600 text-xs">ระยะไปโรงงาน</dt>
                      <dd className="font-bold text-slate-900 tabular-nums">{selectedUnit.distanceMeters} ม.</dd>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <dt className="text-slate-600 text-xs">สิทธิ์หอพัก</dt>
                      <dd className="font-bold text-slate-900">
                        {selectedUnit.genderPolicy === 'MALE'
                          ? 'ชายล้วน'
                          : selectedUnit.genderPolicy === 'FEMALE'
                            ? 'หญิงล้วน'
                            : 'ครอบครัว/ทั่วไป'}
                      </dd>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <dt className="text-slate-600 text-xs">สัตว์เลี้ยง</dt>
                      <dd className="font-bold text-slate-900">
                        {selectedUnit.petsAllowed ? 'อนุญาต' : 'ไม่อนุญาต'}
                      </dd>
                    </div>
                  </dl>

                  {selectedRepairs.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-bold uppercase text-slate-600">
                        งานซ่อมค้างปัจจุบัน ({selectedRepairs.length})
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
                </>
              )}

              {modalTab === 'REPAIRS' && (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-xl border border-red-200 bg-red-50/40 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          สถิติความถี่งานซ่อมของ {selectedUnit.id}
                        </div>
                        <div className="text-[11px] text-slate-600">
                          {HEATMAP_TIME_RANGE_OPTIONS.find((o) => o.value === heatTimeRange)?.label}
                          {heatCategory !== 'ALL' ? ` • เฉพาะหมวด ${heatCategory}` : ' • ทุกหมวดหมู่'}
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold tabular-nums ${
                          (selectedHeatStat?.tier ?? HEATMAP_TIERS.NONE).badgeClass
                        }`}
                      >
                        {selectedHeatStat?.count ?? 0} ครั้ง • {(selectedHeatStat?.tier ?? HEATMAP_TIERS.NONE).label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700 bg-white px-3 py-2 rounded-lg border border-slate-200 tabular-nums">
                      <span>
                        เสร็จสิ้น {selectedHeatStat?.completedCount ?? 0} • ยังค้าง {selectedHeatStat?.openCount ?? 0}
                      </span>
                      {(heatTimeRange !== 'ALL' || heatCategory !== 'ALL') && (
                        <span className="text-slate-600">สะสมทั้งหมด {selectedAllTimeStat?.count ?? 0} ครั้ง</span>
                      )}
                    </div>
                  </div>

                  {selectedUnitTimeAllCats && selectedUnitTimeAllCats.categoryBreakdown.length > 0 ? (
                    <div className="space-y-2">
                      <div className="text-xs font-bold text-slate-800">รายละเอียดที่ซ่อมแยกตามหมวดหมู่</div>
                      <div className="space-y-1.5">
                        {selectedUnitTimeAllCats.categoryBreakdown.map((catItem, idx) => {
                          const isCatFiltered = heatCategory === catItem.category;
                          return (
                            <button
                              key={catItem.category}
                              type="button"
                              onClick={() => {
                                if (layerMode !== 'HEATMAP') handleLayerChange('HEATMAP');
                                setHeatCategory(isCatFiltered ? 'ALL' : catItem.category);
                              }}
                              className={`w-full text-left p-2.5 rounded-xl border min-h-[44px] cursor-pointer transition-colors ${
                                isCatFiltered
                                  ? 'bg-red-50 border-[#c8102e]'
                                  : 'bg-white border-slate-200 hover:border-red-300'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                                  <span>{catItem.category}</span>
                                  {idx === 0 && (
                                    <span className="px-1.5 py-0.5 rounded bg-red-100 text-[#991b1b] text-[10px] font-bold">
                                      ซ่อมบ่อยสุด
                                    </span>
                                  )}
                                </span>
                                <span className="font-bold text-slate-900 tabular-nums">
                                  {catItem.count} ครั้ง ({catItem.sharePct}%)
                                </span>
                              </div>
                              <div className="w-full h-1.5 rounded-full bg-slate-100 mt-1.5 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    isCatFiltered ? 'bg-[#c8102e]' : idx === 0 ? 'bg-[#991b1b]' : 'bg-amber-500'
                                  }`}
                                  style={{ width: `${Math.max(8, catItem.sharePct)}%` }}
                                />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs text-slate-600 bg-slate-50 px-3 py-3 rounded-xl border border-slate-200">
                      ยังไม่มีประวัติการแจ้งซ่อมในช่วงเวลาที่เลือก
                    </div>
                  )}

                  {selectedHeatStat && selectedHeatStat.tickets.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <div className="text-xs font-bold text-slate-800">
                        ประวัติรายการซ่อม ({selectedHeatStat.tickets.length} รายการ)
                      </div>
                      <div className="space-y-1.5">
                        {selectedHeatStat.tickets.map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => navigate(`${repairBase}?ticket=${encodeURIComponent(r.id)}`)}
                            className="w-full text-left p-2.5 rounded-xl border border-slate-200 bg-white hover:border-red-300 space-y-1 min-h-[44px] cursor-pointer"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-bold text-xs text-slate-900">{r.id}</span>
                                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 text-[11px] font-semibold">
                                  {r.category}
                                </span>
                                <UrgencyBadge urgency={r.urgency} />
                                <RepairStatusBadge status={r.status} />
                              </div>
                              <span className="text-[11px] text-slate-600 tabular-nums">
                                {formatThaiDate(r.createdAt.slice(0, 10))}
                              </span>
                            </div>
                            <div className="text-xs text-slate-800">{r.summary}</div>
                            <div className="text-[11px] text-slate-600">
                              จุดที่ซ่อม: {r.locationInUnit}
                              {canSeeNames && r.reporterName ? ` • ผู้แจ้ง: ${r.reporterName}` : ''}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {modalTab === 'NEIGHBORS' && (
                <div className="space-y-4">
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
                              {canSeeNames
                                ? `${occ.residentName} (${occ.employeeId})`
                                : `รหัสครัวเรือน ${occ.id} (สงวนชื่อ)`}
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
                            onClick={() => handleSelectUnit(adj.unitId)}
                            className="w-full text-left p-2.5 rounded-xl border border-slate-200 bg-white hover:border-red-300 hover:bg-red-50/20 flex items-center justify-between gap-2 min-h-[44px] cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-slate-900">
                                {adj.unitId}{' '}
                                <span className="text-xs font-normal text-slate-600">({adj.relation})</span>
                              </div>
                              <div className="text-xs text-slate-700 truncate">
                                {nh
                                  ? canSeeNames
                                    ? `${nh.residentName} • ${nc?.name || ''}`
                                    : `${nc?.name || 'ผู้พักอาศัย'} • ${SHIFT_LABELS[nh.shift]}`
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
                </div>
              )}
            </div>
          </aside>
        </>
      )}

      {/* ============================================================
          LAYER 3: BOTTOM-LEFT GOOGLE MAPS-STYLE LAYER SWITCHER & LEGEND
         ============================================================ */}
      <div
        className={`absolute bottom-3 left-3 right-[66px] ${
          viewMode === '3D' ? 'sm:right-[72px] lg:right-[252px]' : 'sm:right-auto'
        } z-20 pointer-events-none flex flex-wrap items-end gap-2 transition-[left] duration-200 ${
          panelOpen ? 'md:left-[414px]' : 'md:left-3'
        }`}
      >
        {/* 5-Lens 3D Switcher Pill (or 2-way in 2D/List) */}
        {viewMode === '3D' ? (
          <div
            role="group"
            aria-label="เลือกชั้นข้อมูล 3 มิติ"
            className="pointer-events-auto inline-flex items-center gap-1 p-1 rounded-2xl bg-white/95 backdrop-blur border border-slate-200 shadow-lg overflow-x-auto max-w-full"
          >
            {(
              [
                { id: 'STATUS', label: 'สถานะ', icon: Layers },
                { id: 'HEATMAP', label: 'Heatmap', icon: Flame },
                { id: 'DEPARTMENT', label: 'แผนก', icon: Building2 },
                { id: 'COST', label: 'งบ/JR', icon: Banknote },
                { id: 'CONTEXT', label: 'เด็ก/สัตว์', icon: Users }
              ] as const
            ).map((lens) => {
              const Icon = lens.icon;
              const active = layerMode === lens.id;
              return (
                <button
                  key={lens.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleLayerChange(lens.id)}
                  className={`inline-flex items-center gap-1 min-h-[38px] px-2.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? lens.id === 'HEATMAP' || lens.id === 'COST'
                        ? 'bg-[#c8102e] text-white'
                        : 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lens.label}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <button
            type="button"
            aria-pressed={layerMode === 'HEATMAP'}
            onClick={() => handleLayerChange(layerMode === 'HEATMAP' ? 'STATUS' : 'HEATMAP')}
            className={`pointer-events-auto flex items-center gap-2.5 min-h-[44px] px-3 py-2 rounded-2xl shadow-lg border-2 cursor-pointer transition-colors ${
              layerMode === 'HEATMAP'
                ? 'bg-[#991b1b] text-white border-white'
                : 'bg-white text-slate-900 border-slate-200 hover:border-[#c8102e]'
            }`}
          >
            <span className="text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5">
              <Layers className="w-4 h-4" aria-hidden="true" />
              {layerMode === 'HEATMAP' ? 'ดูสถานะห้องพัก' : 'Heatmap ความถี่ซ่อม'}
            </span>
          </button>
        )}

        {/* Exploded Dorm Floor Cutaway + Alert Tour (3D Mode) */}
        {viewMode === '3D' && (
          <>
            <button
              type="button"
              aria-pressed={explodedFloors}
              onClick={() => setExplodedFloors((v) => !v)}
              className={`pointer-events-auto min-h-[44px] px-3 rounded-2xl border shadow-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                explodedFloors
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white/95 text-slate-800 border-slate-200 hover:border-[#c8102e]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="whitespace-nowrap">แยกชั้นหอพัก</span>
            </button>

            {alertTourUnits.length > 0 && (
              <button
                type="button"
                onClick={handleNextAlertTour}
                className="pointer-events-auto min-h-[44px] px-3 rounded-2xl border border-red-200 bg-red-50/95 hover:bg-red-100 text-[#991b1b] shadow-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="whitespace-nowrap">
                  ทัวร์จุดเสี่ยง ({alertTourIdx >= 0 ? `${alertTourIdx + 1}/` : ''}
                  {alertTourUnits.length})
                </span>
              </button>
            )}
          </>
        )}

        {/* Desktop inline compact legend pill */}
        <div
          className="pointer-events-auto hidden xl:block bg-white/95 backdrop-blur rounded-2xl border border-slate-200 shadow-lg px-3 py-2"
          aria-label="คำอธิบายสีบนแผนผัง"
        >
          {legendContent}
        </div>

        {/* 3D Clean Base vs Satellite Quick Toggle + Overlay Settings Popover */}
        {viewMode === '3D' && (
          <div ref={sitePopoverRef} className="pointer-events-auto relative inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => setSatelliteOpacity((v) => (v > 0 ? 0 : 0.68))}
              className={`min-h-[44px] px-3 rounded-2xl border shadow-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                satelliteOpacity > 0
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white/95 text-slate-800 border-slate-200 hover:border-[#c8102e]'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="whitespace-nowrap">
                {satelliteOpacity > 0 ? 'ภาพดาวเทียม' : 'ผังสะอาด'}
              </span>
            </button>
            <button
              type="button"
              aria-expanded={sitePopoverOpen}
              aria-label="ตั้งค่าภาพดาวเทียมและชั้นผังบริเวณ"
              onClick={() => setSitePopoverOpen((v) => !v)}
              className={`min-h-[44px] min-w-[44px] px-2.5 rounded-2xl border shadow-lg text-xs font-semibold inline-flex items-center justify-center cursor-pointer transition-colors ${
                sitePopoverOpen
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white/95 text-slate-800 border-slate-200 hover:border-[#c8102e]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            {sitePopoverOpen && (
              <div
                role="dialog"
                aria-label="ตั้งค่าภาพถ่ายดาวเทียมและชั้นผังบริเวณ"
                className="absolute bottom-14 left-0 w-[290px] max-w-[calc(100vw-2rem)] bg-white rounded-2xl shadow-2xl border border-slate-200 p-3.5 z-40 space-y-3 animate-modal-in"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-slate-900">ผังประมาณการ SCG ทุ่งสง</div>
                    <div className="text-[11px] text-slate-600">{SITE_WORLD.centerLatLng}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSitePopoverOpen(false)}
                    aria-label="ปิดตั้งค่าผังดาวเทียม"
                    className="inline-flex items-center justify-center min-w-[36px] min-h-[36px] rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1">
                    <label htmlFor="sat-opacity-slider">ความทึบภาพ Google Maps</label>
                    <span className="tabular-nums text-[#c8102e]">{Math.round(satelliteOpacity * 100)}%</span>
                  </div>
                  <input
                    id="sat-opacity-slider"
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(satelliteOpacity * 100)}
                    onChange={(e) => setSatelliteOpacity(Number(e.target.value) / 100)}
                    className="w-full accent-[#c8102e] cursor-pointer"
                  />
                </div>

                <div className="grid grid-cols-2 gap-1.5 text-xs">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-800">
                    <input
                      type="checkbox"
                      checked={showContextBuildings}
                      onChange={(e) => setShowContextBuildings(e.target.checked)}
                      className="accent-[#c8102e]"
                    />
                    <span>อาคารบริบท</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-800">
                    <input
                      type="checkbox"
                      checked={showTrees}
                      onChange={(e) => setShowTrees(e.target.checked)}
                      className="accent-[#c8102e]"
                    />
                    <span>ต้นไม้/กันชน</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-800">
                    <input
                      type="checkbox"
                      checked={showBoundaryGrid}
                      onChange={(e) => setShowBoundaryGrid(e.target.checked)}
                      className="accent-[#c8102e]"
                    />
                    <span>กริด 50 ม.</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-800">
                    <input
                      type="checkbox"
                      checked={showZoneLabels}
                      onChange={(e) => setShowZoneLabels(e.target.checked)}
                      className="accent-[#c8102e]"
                    />
                    <span>ป้ายชื่อโซน</span>
                  </label>
                  <label className="col-span-2 inline-flex items-center gap-1.5 cursor-pointer text-slate-800 pt-1 border-t border-slate-100">
                    <input
                      type="checkbox"
                      checked={smartLodLabels}
                      onChange={(e) => setSmartLodLabels(e.target.checked)}
                      className="accent-[#c8102e]"
                    />
                    <span>ซ่อนป้ายห้องระยะไกลอัตโนมัติ (Smart LOD)</span>
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-center">
                  <div className="rounded-lg bg-slate-50 border border-slate-200 px-1.5 py-1.5">
                    <div className="text-xs font-bold text-slate-900 tabular-nums">
                      ~{SITE_WORLD.estimatedAreas.coreHousingRai}
                    </div>
                    <div className="text-[10px] text-slate-600 leading-tight">บ้านพัก (ไร่)</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 border border-slate-200 px-1.5 py-1.5">
                    <div className="text-xs font-bold text-slate-900 tabular-nums">
                      ~{SITE_WORLD.estimatedAreas.housingWithSportsRai}
                    </div>
                    <div className="text-[10px] text-slate-600 leading-tight">รวมกีฬา (ไร่)</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 border border-slate-200 px-1.5 py-1.5">
                    <div className="text-xs font-bold text-slate-900 tabular-nums">
                      ~{SITE_WORLD.estimatedAreas.plantMainRai}
                    </div>
                    <div className="text-[10px] text-slate-600 leading-tight">โรงงาน (ไร่)</div>
                  </div>
                </div>

                <div className="rounded-xl bg-amber-50 border border-amber-200 px-2.5 py-2 text-[11px] leading-snug text-amber-950">
                  <strong>หมายเหตุ:</strong> ขอบเขตและรหัสอาคารเป็นแบบจำลองประมาณการเพื่อการสาธิต ยังไม่ยืนยันโฉนดหรือจำนวนชั้นจริงกับ SCG • {SITE_WORLD.attribution}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Mobile expandable legend button (avoids bottom-right Zoom stack collision on 375px) */}
        <div className="pointer-events-auto sm:hidden relative">
          <button
            type="button"
            aria-expanded={legendOpenMobile}
            onClick={() => setLegendOpenMobile((v) => !v)}
            className="min-h-[44px] px-3 rounded-2xl bg-white/95 border border-slate-200 shadow-lg text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Building2 className="w-3.5 h-3.5 text-[#c8102e]" aria-hidden="true" />
            <span>คำอธิบายสี</span>
          </button>
          {legendOpenMobile && (
            <div className="absolute bottom-14 left-0 w-[260px] bg-white rounded-2xl shadow-2xl border border-slate-200 p-3 z-30 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900">คำอธิบายสัญลักษณ์</span>
                <button
                  type="button"
                  onClick={() => setLegendOpenMobile(false)}
                  aria-label="ปิดคำอธิบายสี"
                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-slate-600"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              {legendContent}
            </div>
          )}
        </div>

        {/* Re-open cue when Side Modal is closed on desktop (Admin mode) */}
        {!panelOpen && !isClean3DLanding && (
          <button
            type="button"
            onClick={() => setPanelOpen(true)}
            className="pointer-events-auto hidden lg:inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-2xl bg-white/95 border border-slate-200 shadow-lg text-xs font-semibold text-slate-800 hover:border-[#c8102e] cursor-pointer"
          >
            <Info className="w-4 h-4 text-[#c8102e]" aria-hidden="true" />
            <span>ดูรายละเอียด {selectedUnit.id}</span>
          </button>
        )}
      </div>

      {/* ============================================================
          LAYER 4: BOTTOM-RIGHT GOOGLE MAPS ZOOM & CAMERA STACK
         ============================================================ */}
      {viewMode !== 'LIST' && (
        <div className="absolute bottom-3 right-3 z-20 pointer-events-none flex items-end gap-2">
          {/* Live Compass & Graphic Scale Bar (3D real-meter site plan) */}
          {viewMode === '3D' && (
            <div className="hidden lg:flex items-end gap-2 pointer-events-none">
              <div className="rounded-xl bg-white/95 backdrop-blur border border-slate-200 shadow-md px-2.5 py-1.5 text-center min-w-[82px]">
                <div className="text-[11px] font-bold text-slate-800 leading-none mb-1 tabular-nums">
                  {siteHud.scaleMeters} ม.
                </div>
                <div
                  className="h-1.5 border-x-2 border-b-2 border-slate-800 mx-auto transition-[width] duration-100"
                  style={{
                    width: `${siteHud.scalePx}px`,
                    background: 'linear-gradient(90deg, #1e293b 0 50%, #ffffff 50% 100%)'
                  }}
                />
              </div>
              <div
                className="w-11 h-11 rounded-full bg-white/95 backdrop-blur border border-slate-200 shadow-md grid place-items-center"
                title="ทิศเหนือ (North)"
                aria-label="เข็มทิศทิศเหนือ"
              >
                <div
                  className="w-8 h-8 transition-transform duration-75"
                  style={{ transform: `rotate(${siteHud.azimuthDeg}deg)` }}
                >
                  <svg viewBox="0 0 42 42" width="32" height="32" aria-hidden="true">
                    <circle cx="21" cy="21" r="19" fill="none" stroke="rgba(30,41,59,0.16)" strokeWidth="1.2" />
                    <polygon points="21,6 25,21 21,18.5 17,21" fill="#c8102e" />
                    <polygon points="21,36 25,21 21,23.5 17,21" fill="#64748b" />
                    <text x="21" y="5" textAnchor="middle" fontSize="7" fontWeight="800" fill="#c8102e">
                      N
                    </text>
                  </svg>
                </div>
              </div>
            </div>
          )}

          <div className="pointer-events-auto flex flex-col items-end gap-1.5">
          {viewMode === '2D' && (
            <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur border border-slate-200 shadow-md text-[11px] font-semibold text-slate-700 pointer-events-none">
              <span>ลากเพื่อเลื่อน • ซูม {Math.round(svgZoom * 100)}%</span>
            </div>
          )}
          <div className="rounded-2xl bg-white shadow-lg border border-slate-200 p-1 flex flex-col gap-1">
            <button
              type="button"
              onClick={() => {
                if (viewMode === '3D') {
                  map3DRef.current?.zoomIn();
                } else {
                  setSvgZoom((z) => {
                    const nextZ = Math.min(2.6, Math.round((z + 0.25) * 100) / 100);
                    setSvgPan((p) => clampSvgPan(p.x, p.y, nextZ));
                    return nextZ;
                  });
                }
              }}
              aria-label="ขยายแผนผัง"
              className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl text-slate-800 hover:bg-slate-100 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (viewMode === '3D') {
                  map3DRef.current?.zoomOut();
                } else {
                  setSvgZoom((z) => {
                    const nextZ = Math.max(0.75, Math.round((z - 0.25) * 100) / 100);
                    setSvgPan((p) => clampSvgPan(p.x, p.y, nextZ));
                    return nextZ;
                  });
                }
              }}
              aria-label="ย่อแผนผัง"
              className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl text-slate-800 hover:bg-slate-100 cursor-pointer"
            >
              <Minus className="w-4 h-4" aria-hidden="true" />
            </button>
            {viewMode === '3D' && (
              <button
                type="button"
                onClick={() => map3DRef.current?.topDown()}
                aria-label="มุมมองด้านบน"
                className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl text-slate-800 hover:bg-slate-100 cursor-pointer"
              >
                <Compass className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setPanelOpen(true);
                if (viewMode === '3D') map3DRef.current?.focusSelected(selectedUnit.id);
                else focus2DUnit(selectedUnit);
              }}
              aria-label="ซูมไปห้องที่เลือก"
              className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl text-slate-800 hover:bg-slate-100 cursor-pointer"
            >
              <Crosshair className="w-4 h-4 text-[#c8102e]" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (viewMode === '3D') {
                  map3DRef.current?.resetView();
                } else {
                  setSvgZoom(1);
                  setSvgPan({ x: 0, y: 0 });
                }
              }}
              aria-label="รีเซ็ตมุมกล้อง"
              className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl text-slate-800 hover:bg-slate-100 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          </div>
        </div>
      )}

      {/* HR Head Live 3D Housing Approval Drawer (ONLY for HR_HEAD — NEVER shown to read-only Executive) */}
      {hrHeadPortal && (
        <ExecutiveMapApprovalDrawer
          open={approvalDrawerOpen}
          data={data}
          activeCaseId={activeApprovalReqId}
          onClose={() => setApprovalDrawerOpen(false)}
          onSelectCase={(item) => {
            setActiveApprovalReqId(item.id);
            if (item.proposedUnitId) {
              setSelectedId(item.proposedUnitId);
              if (viewMode === '3D') map3DRef.current?.focusSelected(item.proposedUnitId);
            }
          }}
          onFocusUnit={(unitId) => {
            setSelectedId(unitId);
            if (viewMode === '3D') map3DRef.current?.focusSelected(unitId);
          }}
          onApproveCase={handleQuickApproveOnMap}
          onOpenFullApprovals={() => navigate('/hr-head/approvals')}
        />
      )}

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
