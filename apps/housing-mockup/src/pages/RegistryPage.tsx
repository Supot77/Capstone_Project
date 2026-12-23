import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeftRight,
  Building2,
  FileText,
  History,
  LogIn,
  LogOut,
  MapPin,
  Plus,
  Search,
  SlidersHorizontal,
  Users
} from 'lucide-react';
import { computeDepartmentUsage } from '../domain/housingRules';
import { DEPT_LABELS, EXIT_TYPE_LABELS, MAINTENANCE_META, SHIFT_LABELS, formatThaiDate } from '../domain/formatters';
import type { ExitType, Gender, GenderPolicy, Household, HousingUnit, ShiftType, UnitType } from '../domain/types';
import { useHousing } from '../context/HousingContext';
import { MaintenanceBadge, OccupancyBadge } from '../components/StatusBadges';
import { AccessibleModal } from '../components/AccessibleModal';
import { FilterChipsBar, type ActiveFilterChip } from '../components/FilterChipsBar';

type RegistryTab = 'quotas' | 'units' | 'clusters';

export const RegistryPage: React.FC<{ readOnly?: boolean; showResidentNames?: boolean }> = ({
  readOnly = false,
  showResidentNames
}) => {
  const canSeeNames = showResidentNames ?? !readOnly;
  const {
    data,
    referenceDate,
    checkInHousehold,
    exitHousehold,
    transferDepartment,
    registerNewUnit,
    showToast
  } = useHousing();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const paramTab = searchParams.get('tab') as RegistryTab | null;
  const paramOcc = searchParams.get('occ');

  const [activeTab, setActiveTab] = useState<RegistryTab>(
    paramTab && ['quotas', 'units', 'clusters'].includes(paramTab) ? paramTab : 'quotas'
  );

  // Full 13-condition Units Registry filters
  const [searchText, setSearchText] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'HOUSE' | 'DORM'>('ALL');
  const [occFilter, setOccFilter] = useState<string>(paramOcc || 'ALL');
  const [maintFilter, setMaintFilter] = useState<string>('ALL');
  const [buildingFilter, setBuildingFilter] = useState<string>('ALL');
  const [floorFilter, setFloorFilter] = useState<string>('ALL');
  const [deptFilter, setDeptFilter] = useState<string>('ALL');
  const [transferFilter, setTransferFilter] = useState<'ALL' | 'TRANSFERRED'>('ALL');
  const [shiftFilter, setShiftFilter] = useState<string>('ALL');
  const [clusterFilter, setClusterFilter] = useState<string>('ALL');
  const [genderFilter, setGenderFilter] = useState<string>('ALL');
  const [petFilter, setPetFilter] = useState<string>('ALL');
  const [minCapFilter, setMinCapFilter] = useState<string>('ALL');
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false);

  // Quotas tab transfer selector (covers ALL households!)
  const [selectedTransferHhId, setSelectedTransferHhId] = useState('');

  // Modals
  const [historyUnit, setHistoryUnit] = useState<HousingUnit | null>(null);
  const [checkInUnit, setCheckInUnit] = useState<HousingUnit | null>(null);
  const [checkOutTarget, setCheckOutTarget] = useState<Household | null>(null);
  const [transferTarget, setTransferTarget] = useState<Household | null>(null);
  const [registerOpen, setRegisterOpen] = useState(false);

  // Move-out / Termination form state
  const [exitType, setExitType] = useState<ExitType>('MOVE_OUT');
  const [exitReason, setExitReason] = useState('');
  const [postExitCondition, setPostExitCondition] = useState<'VACANT_READY' | 'MAJOR_REPAIR'>('VACANT_READY');
  const [exitMaintNote, setExitMaintNote] = useState('');
  const [exitError, setExitError] = useState<string | null>(null);

  // Register new unit form state
  const [nuId, setNuId] = useState('');
  const [nuType, setNuType] = useState<UnitType>('HOUSE');
  const [nuBuilding, setNuBuilding] = useState('โซน A');
  const [nuZone, setNuZone] = useState('โซนบ้านพัก A');
  const [nuFloor, setNuFloor] = useState(1);
  const [nuCap, setNuCap] = useState(4);
  const [nuDistance, setNuDistance] = useState(320);
  const [nuGenderPolicy, setNuGenderPolicy] = useState<GenderPolicy>('ALL');
  const [nuPetsAllowed, setNuPetsAllowed] = useState(true);
  const [nuDedicatedDept, setNuDedicatedDept] = useState('SHARED');
  const [nuLeftRightIds, setNuLeftRightIds] = useState<string[]>([]);
  const [nuUpDownId, setNuUpDownId] = useState('');
  const [nuError, setNuError] = useState<string | null>(null);

  // Check-in form state
  const [ciName, setCiName] = useState('');
  const [ciEmpId, setCiEmpId] = useState('SCG-TS-1420');
  const [ciGender, setCiGender] = useState<Gender>('MALE');
  const [ciDept, setCiDept] = useState('PROD');
  const [ciSize, setCiSize] = useState(1);
  const [ciShift, setCiShift] = useState<ShiftType>('DAY');
  const [ciDate, setCiDate] = useState(referenceDate);
  const [ciError, setCiError] = useState<string | null>(null);

  // Transfer form state
  const [trNextDept, setTrNextDept] = useState('MAINT');
  const [trReason, setTrReason] = useState('');
  const [trError, setTrError] = useState<string | null>(null);

  useEffect(() => {
    if (paramTab && ['quotas', 'units', 'clusters'].includes(paramTab)) {
      setActiveTab(paramTab);
    }
    if (paramOcc) {
      setOccFilter(paramOcc);
    }
  }, [paramTab, paramOcc]);

  const usageMap = useMemo(() => {
    if (!data) return {};
    return computeDepartmentUsage(data.units, data.households, data.departments);
  }, [data]);

  const occupantsByUnit = useMemo(() => {
    const map = new Map<string, Household[]>();
    for (const h of data?.households ?? []) {
      const list = map.get(h.unitId) || [];
      list.push(h);
      map.set(h.unitId, list);
    }
    return map;
  }, [data]);

  const clustersById = useMemo(() => {
    const map = new Map<string, NonNullable<typeof data>['clusters'][number]>();
    for (const c of data?.clusters ?? []) map.set(c.id, c);
    return map;
  }, [data]);

  const distinctBuildings = useMemo(() => {
    const set = new Set<string>(['โซน A', 'โซน B', 'หอพัก 1', 'หอพัก 2']);
    for (const u of data?.units ?? []) set.add(u.building);
    return Array.from(set);
  }, [data]);

  const distinctFloors = useMemo(() => {
    const set = new Set<number>([1, 2]);
    for (const u of data?.units ?? []) set.add(u.floor);
    return Array.from(set).sort((a, b) => a - b);
  }, [data]);

  const filteredUnits = useMemo(() => {
    if (!data) return [];
    const q = searchText.trim().toLowerCase();
    return data.units.filter((u) => {
      if (typeFilter !== 'ALL' && u.type !== typeFilter) return false;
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
      if (buildingFilter !== 'ALL' && u.building !== buildingFilter) return false;
      if (floorFilter !== 'ALL' && String(u.floor) !== floorFilter) return false;
      if (genderFilter !== 'ALL' && u.genderPolicy !== genderFilter) return false;
      if (petFilter === 'YES' && !u.petsAllowed) return false;
      if (petFilter === 'NO' && u.petsAllowed) return false;
      if (minCapFilter !== 'ALL' && u.capacity < Number(minCapFilter)) return false;

      const occs = occupantsByUnit.get(u.id) || [];
      if (
        deptFilter !== 'ALL' &&
        !occs.some((hh) => hh.originDepartment === deptFilter || hh.currentDepartment === deptFilter)
      ) {
        return false;
      }
      if (transferFilter === 'TRANSFERRED' && !occs.some((hh) => hh.originDepartment !== hh.currentDepartment)) {
        return false;
      }
      if (shiftFilter !== 'ALL' && !occs.some((hh) => hh.shift === shiftFilter)) return false;
      if (clusterFilter !== 'ALL' && !occs.some((hh) => hh.lifestyleClusterId === clusterFilter)) return false;

      if (!q) return true;
      const matchUnit =
        u.id.toLowerCase().includes(q) ||
        u.zone.toLowerCase().includes(q) ||
        u.typeLabel.toLowerCase().includes(q);
      const matchHh =
        canSeeNames &&
        occs.some(
          (hh) =>
            hh.residentName.toLowerCase().includes(q) ||
            hh.employeeId.toLowerCase().includes(q) ||
            (DEPT_LABELS[hh.originDepartment] || '').toLowerCase().includes(q)
        );
      return Boolean(matchUnit || matchHh);
    });
  }, [
    data,
    searchText,
    typeFilter,
    occFilter,
    maintFilter,
    buildingFilter,
    floorFilter,
    genderFilter,
    petFilter,
    minCapFilter,
    deptFilter,
    transferFilter,
    shiftFilter,
    clusterFilter,
    occupantsByUnit,
    canSeeNames
  ]);

  if (!data) return null;

  const mapBase = readOnly ? '/executive' : '/admin/map';

  const resetUnitFilters = () => {
    setSearchText('');
    setTypeFilter('ALL');
    setOccFilter('ALL');
    setMaintFilter('ALL');
    setBuildingFilter('ALL');
    setFloorFilter('ALL');
    setDeptFilter('ALL');
    setTransferFilter('ALL');
    setShiftFilter('ALL');
    setClusterFilter('ALL');
    setGenderFilter('ALL');
    setPetFilter('ALL');
    setMinCapFilter('ALL');
  };

  const extraFilterCount = [
    buildingFilter !== 'ALL',
    floorFilter !== 'ALL',
    deptFilter !== 'ALL',
    transferFilter !== 'ALL',
    shiftFilter !== 'ALL',
    clusterFilter !== 'ALL',
    genderFilter !== 'ALL',
    petFilter !== 'ALL',
    minCapFilter !== 'ALL'
  ].filter(Boolean).length;

  const activeChips: ActiveFilterChip[] = [];
  if (searchText.trim()) {
    activeChips.push({ key: 'q', label: `คำค้น: "${searchText.trim()}"`, onRemove: () => setSearchText('') });
  }
  if (typeFilter !== 'ALL') {
    activeChips.push({
      key: 'type',
      label: typeFilter === 'HOUSE' ? 'บ้านเดี่ยว' : 'ห้องหอพัก',
      onRemove: () => setTypeFilter('ALL')
    });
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
        ? 'มีงานซ่อม/ชำรุด'
        : MAINTENANCE_META[maintFilter as keyof typeof MAINTENANCE_META]?.label || maintFilter;
    activeChips.push({ key: 'maint', label: `สภาพ: ${lbl}`, onRemove: () => setMaintFilter('ALL') });
  }
  if (buildingFilter !== 'ALL') {
    activeChips.push({ key: 'bld', label: `อาคาร: ${buildingFilter}`, onRemove: () => setBuildingFilter('ALL') });
  }
  if (floorFilter !== 'ALL') {
    activeChips.push({ key: 'flr', label: `ชั้น ${floorFilter}`, onRemove: () => setFloorFilter('ALL') });
  }
  if (deptFilter !== 'ALL') {
    activeChips.push({ key: 'dept', label: `แผนก: ${DEPT_LABELS[deptFilter]}`, onRemove: () => setDeptFilter('ALL') });
  }
  if (transferFilter === 'TRANSFERRED') {
    activeChips.push({ key: 'tr', label: 'เฉพาะผู้โอนย้ายแผนก', onRemove: () => setTransferFilter('ALL') });
  }
  if (shiftFilter !== 'ALL') {
    activeChips.push({
      key: 'shift',
      label: `กะ: ${SHIFT_LABELS[shiftFilter as keyof typeof SHIFT_LABELS]}`,
      onRemove: () => setShiftFilter('ALL')
    });
  }
  if (clusterFilter !== 'ALL') {
    activeChips.push({
      key: 'cl',
      label: `กลุ่ม: ${clustersById.get(clusterFilter)?.name || clusterFilter}`,
      onRemove: () => setClusterFilter('ALL')
    });
  }
  if (genderFilter !== 'ALL') {
    const gLbl = genderFilter === 'MALE' ? 'ชายล้วน' : genderFilter === 'FEMALE' ? 'หญิงล้วน' : 'ทั่วไป';
    activeChips.push({ key: 'g', label: `สิทธิ์: ${gLbl}`, onRemove: () => setGenderFilter('ALL') });
  }
  if (petFilter !== 'ALL') {
    activeChips.push({ key: 'pet', label: petFilter === 'YES' ? 'อนุญาตสัตว์เลี้ยง' : 'ไม่อนุญาตสัตว์เลี้ยง', onRemove: () => setPetFilter('ALL') });
  }
  if (minCapFilter !== 'ALL') {
    activeChips.push({ key: 'cap', label: `ความจุ ≥ ${minCapFilter} คน`, onRemove: () => setMinCapFilter('ALL') });
  }

  const switchTab = (tab: RegistryTab) => {
    setActiveTab(tab);
    const next = new URLSearchParams(searchParams);
    next.set('tab', tab);
    setSearchParams(next, { replace: true });
  };

  const openCheckIn = (u: HousingUnit) => {
    setCheckInUnit(u);
    setCiName('');
    setCiEmpId(`SCG-TS-${1400 + data.households.length}`);
    setCiGender(u.genderPolicy === 'FEMALE' ? 'FEMALE' : 'MALE');
    setCiDept('PROD');
    setCiSize(1);
    setCiShift('DAY');
    setCiDate(referenceDate);
    setCiError(null);
  };

  const handleCheckInSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkInUnit) return;
    if (!ciName.trim()) {
      setCiError('กรุณาระบุชื่อ-นามสกุลผู้พัก');
      return;
    }
    const res = checkInHousehold({
      unitId: checkInUnit.id,
      residentName: ciName.trim(),
      employeeId: ciEmpId.trim(),
      gender: ciGender,
      originDepartment: ciDept,
      householdSize: ciSize,
      shift: ciShift,
      checkInDate: ciDate
    });
    if (!res.ok) {
      setCiError(res.error);
      return;
    }
    setCheckInUnit(null);
    showToast(`บันทึกเข้าพักที่ ${checkInUnit.id} แล้ว`, 'success');
  };

  const openCheckOut = (hh: Household) => {
    setCheckOutTarget(hh);
    setExitType('MOVE_OUT');
    setExitReason('');
    setPostExitCondition('VACANT_READY');
    setExitMaintNote('');
    setExitError(null);
  };

  const handleCheckOutConfirm = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!checkOutTarget) return;
    const res = exitHousehold({
      householdId: checkOutTarget.id,
      exitType,
      reason: exitReason,
      postExitUnitCondition: postExitCondition,
      maintenanceNote: exitMaintNote
    });
    if (!res.ok) {
      setExitError(res.error);
      return;
    }
    setCheckOutTarget(null);
    showToast(
      `บันทึก${exitType === 'TERMINATION' ? 'ยกเลิกสิทธิ์ / ให้ออก' : 'ย้ายออก'}จาก ${res.unitId} เรียบร้อย`,
      'success'
    );
  };

  const openRegisterModal = () => {
    setNuId('');
    setNuType('HOUSE');
    setNuBuilding('โซน A');
    setNuZone('โซนบ้านพัก A');
    setNuFloor(1);
    setNuCap(4);
    setNuDistance(320);
    setNuGenderPolicy('ALL');
    setNuPetsAllowed(true);
    setNuDedicatedDept('SHARED');
    setNuLeftRightIds([]);
    setNuUpDownId('');
    setNuError(null);
    setRegisterOpen(true);
  };

  const handleNuTypeChange = (nextType: UnitType) => {
    setNuType(nextType);
    if (nextType === 'HOUSE') {
      setNuBuilding('โซน A');
      setNuZone('โซนบ้านพัก A');
      setNuFloor(1);
      setNuCap(4);
      setNuGenderPolicy('ALL');
      setNuPetsAllowed(true);
    } else {
      setNuBuilding('หอพัก 1');
      setNuZone('หอพักชาย อาคาร 1');
      setNuFloor(1);
      setNuCap(2);
      setNuGenderPolicy('MALE');
      setNuPetsAllowed(false);
    }
  };

  const toggleLeftRightNeighbor = (unitId: string) => {
    setNuLeftRightIds((prev) =>
      prev.includes(unitId) ? prev.filter((id) => id !== unitId) : [...prev, unitId]
    );
  };

  const handleRegisterUnitSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setNuError(null);
    const res = registerNewUnit({
      id: nuId,
      type: nuType,
      building: nuBuilding,
      zone: nuZone,
      floor: nuFloor,
      capacity: nuCap,
      distanceMeters: nuDistance,
      petsAllowed: nuPetsAllowed,
      genderPolicy: nuGenderPolicy,
      dedicatedDepartment: nuDedicatedDept === 'SHARED' ? null : nuDedicatedDept,
      leftRightNeighborIds: nuLeftRightIds,
      upDownNeighborId: nuUpDownId || undefined
    });
    if (!res.ok) {
      setNuError(res.error);
      return;
    }
    setRegisterOpen(false);
    switchTab('units');
    showToast(`ลงทะเบียนหน่วยพัก ${res.unit.id} เข้าสู่ทะเบียนและแผนผังแล้ว`, 'success');
  };

  const openTransfer = (hh: Household) => {
    const otherDept =
      data.departments.find((d) => d.code !== hh.currentDepartment)?.code || data.departments[0].code;
    setTransferTarget(hh);
    setTrNextDept(otherDept);
    setTrReason('');
    setTrError(null);
  };

  const handleTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferTarget) return;
    const res = transferDepartment(transferTarget.id, trNextDept, trReason);
    if (!res.ok) {
      setTrError(res.error);
      return;
    }
    setTransferTarget(null);
    showToast(`โอนย้ายแผนกปัจจุบันของ ${transferTarget.residentName} แล้ว`, 'success');
  };

  const transferredHouseholds = data.households.filter(
    (h) => h.originDepartment !== h.currentDepartment
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">
          {readOnly ? 'รายงานทะเบียนบ้านพักและสิทธิ์แผนก' : 'ทะเบียนบ้านพักและสิทธิ์รายแผนก'}
        </h1>
        {!readOnly && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigate('/admin/allocation?tab=intake')}
              className="btn-secondary text-sm"
            >
              <FileText className="w-4 h-4" aria-hidden="true" />
              <span>คำร้องเข้าพัก/ย้าย/พักต่อ ({data.housingRequests.length})</span>
            </button>
            <button type="button" onClick={openRegisterModal} className="btn-primary text-sm">
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>ลงทะเบียนบ้านพัก / ห้องพักใหม่</span>
            </button>
          </div>
        )}
      </div>

      <div role="tablist" aria-label="หมวดทะเบียนและโควตา" className="flex flex-wrap gap-2">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'quotas'}
          onClick={() => switchTab('quotas')}
          className={`tab-pill ${activeTab === 'quotas' ? 'is-active' : ''}`}
        >
          <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
          <span>โควตาแผนก ({data.departments.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'units'}
          onClick={() => switchTab('units')}
          className={`tab-pill ${activeTab === 'units' ? 'is-active' : ''}`}
        >
          <Building2 className="w-4 h-4" aria-hidden="true" />
          <span>ทะเบียนที่พัก ({data.units.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'clusters'}
          onClick={() => switchTab('clusters')}
          className={`tab-pill ${activeTab === 'clusters' ? 'is-active' : ''}`}
        >
          <Users className="w-4 h-4" aria-hidden="true" />
          <span>กลุ่มวิถีชีวิตเพื่อนบ้าน ({data.clusters.length})</span>
        </button>
      </div>

      {/* TAB 1: QUOTAS */}
      {activeTab === 'quotas' && (
        <div className="space-y-5">
          <section className="app-card p-5 space-y-3">
            <h2 className="text-lg font-bold text-slate-900">โควตารายแผนก (นับตามแผนกต้นทาง)</h2>

            <div className="table-scroll-wrap custom-scroll">
              <table className="w-full min-w-[680px] text-sm border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase text-slate-700">
                    <th className="py-3 px-3 font-bold">แผนก</th>
                    <th className="py-3 px-3 font-bold text-center">บ้านเดี่ยว</th>
                    <th className="py-3 px-3 font-bold text-center">หอพัก</th>
                    <th className="py-3 px-3 font-bold text-center">ผู้พักรวม (คน)</th>
                    <th className="py-3 px-3 font-bold text-center">โอนย้าย (ออก/เข้า)</th>
                    <th className="py-3 px-3 font-bold">หมายเหตุ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {data.departments.map((d) => {
                    const u = usageMap[d.code];
                    const houseFull = u.usedHouses >= d.houseQuota;
                    const dormFull = u.usedDormRooms >= d.dormQuota;
                    return (
                      <tr key={d.code} className="hover:bg-slate-50/80">
                        <td className="py-3 px-3 font-bold text-slate-900">
                          {d.name}{' '}
                          <span className="text-xs font-normal text-slate-600">({d.code})</span>
                        </td>
                        <td className="py-3 px-3 text-center tabular-nums">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full font-bold text-xs ${
                              houseFull
                                ? 'bg-red-100 text-[#991b1b] border border-red-200'
                                : 'bg-slate-100 text-slate-900'
                            }`}
                          >
                            {u.usedHouses} / {d.houseQuota} หลัง
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center tabular-nums">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full font-bold text-xs ${
                              dormFull
                                ? 'bg-amber-100 text-amber-950 border border-amber-200'
                                : 'bg-slate-100 text-slate-900'
                            }`}
                          >
                            {u.usedDormRooms} / {d.dormQuota} ห้อง
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center font-semibold text-slate-900 tabular-nums">
                          {u.usedPeople} / {d.headcountQuota}
                        </td>
                        <td className="py-3 px-3 text-center text-xs text-slate-700 tabular-nums">
                          ออก {u.transferOutCount} • เข้า {u.transferInCount}
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-700">{d.note}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="app-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <h2 className="text-lg font-bold text-slate-900">
                ผู้พักที่โอนย้ายสังกัดแผนก ({transferredHouseholds.length} ราย)
              </h2>
            </div>

            {transferredHouseholds.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {transferredHouseholds.map((hh) => (
                  <div
                    key={hh.id}
                    className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-3"
                  >
                    <div className="text-sm space-y-0.5">
                      <div className="font-bold text-slate-900">
                        {canSeeNames ? hh.residentName : `ผู้พัก (${hh.id})`} • {hh.unitId}
                      </div>
                      <div className="text-xs text-slate-700">
                        ต้นทาง: <strong>{DEPT_LABELS[hh.originDepartment]}</strong> → ปัจจุบัน:{' '}
                        <strong className="text-[#c8102e]">{DEPT_LABELS[hh.currentDepartment]}</strong>
                      </div>
                    </div>
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => openTransfer(hh)}
                        className="btn-secondary text-xs shrink-0"
                      >
                        ปรับแผนก
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-slate-50 text-sm text-slate-600">ยังไม่มีรายการโอนย้ายแผนก</div>
            )}

            {/* Full-coverage transfer selector covering ALL households (not capped at 6!) */}
            {!readOnly && data.households.length > 0 && (
              <div className="pt-3 border-t border-slate-200 flex flex-wrap items-end gap-3">
                <div className="flex-1 min-w-[240px]">
                  <label htmlFor="select-transfer-hh" className="block text-xs font-semibold text-slate-700 mb-1">
                    เลือกผู้พักเพื่อบันทึกโอนย้ายสังกัด ({data.households.length} ราย)
                  </label>
                  <select
                    id="select-transfer-hh"
                    value={selectedTransferHhId || data.households[0]?.id || ''}
                    onChange={(e) => setSelectedTransferHhId(e.target.value)}
                    className="input-control"
                  >
                    {data.households.map((hh) => (
                      <option key={hh.id} value={hh.id}>
                        {hh.unitId} • {hh.residentName} (ปัจจุบัน: {DEPT_LABELS[hh.currentDepartment]})
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const target =
                      data.households.find((h) => h.id === (selectedTransferHhId || data.households[0]?.id)) ??
                      data.households[0];
                    if (target) openTransfer(target);
                  }}
                  className="btn-primary text-sm shrink-0"
                >
                  <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
                  <span>บันทึกโอนย้ายแผนก</span>
                </button>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: UNITS REGISTRY (13-Condition Filter Bar) */}
      {activeTab === 'units' && (
        <section className="app-card p-5 space-y-4">
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end">
              <div className="lg:col-span-4">
                <label htmlFor="registry-unit-search" className="block text-xs font-semibold text-slate-700 mb-1">
                  ค้นหาห้อง / โซน{canSeeNames ? ' / ชื่อผู้พัก' : ''}
                </label>
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-slate-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="registry-unit-search"
                    type="search"
                    autoComplete="off"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder={canSeeNames ? 'A-105, สมชาย, D1-203...' : 'A-105, D1-203...'}
                    className="input-control pl-10"
                  />
                </div>
              </div>

              <div className="lg:col-span-2">
                <label htmlFor="registry-type-filter" className="block text-xs font-semibold text-slate-700 mb-1">
                  ประเภท
                </label>
                <select
                  id="registry-type-filter"
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as 'ALL' | 'HOUSE' | 'DORM')}
                  className="input-control"
                >
                  <option value="ALL">ทุกประเภท</option>
                  <option value="HOUSE">บ้านเดี่ยว</option>
                  <option value="DORM">ห้องหอพัก</option>
                </select>
              </div>

              <div className="lg:col-span-2">
                <label htmlFor="registry-occ-filter" className="block text-xs font-semibold text-slate-700 mb-1">
                  สถานะเข้าพัก
                </label>
                <select
                  id="registry-occ-filter"
                  value={occFilter}
                  onChange={(e) => setOccFilter(e.target.value)}
                  className="input-control"
                >
                  <option value="ALL">ทุกสถานะ</option>
                  <option value="VACANT_READY">ว่างพร้อมจัดสรร</option>
                  <option value="VACANT">ว่างทั้งหมด</option>
                  <option value="OCCUPIED">มีผู้พัก</option>
                  <option value="RESERVED">จองรอเข้าพัก</option>
                </select>
              </div>

              <div className="lg:col-span-2">
                <label htmlFor="registry-maint-filter" className="block text-xs font-semibold text-slate-700 mb-1">
                  สภาพซ่อมบำรุง
                </label>
                <select
                  id="registry-maint-filter"
                  value={maintFilter}
                  onChange={(e) => setMaintFilter(e.target.value)}
                  className="input-control"
                >
                  <option value="ALL">ทุกสภาพ</option>
                  <option value="HAS_ISSUE">มีงานซ่อม/ชำรุด</option>
                  <option value="NORMAL">สภาพปกติ</option>
                  <option value="MINOR_REPAIR">ซ่อมทั่วไป</option>
                  <option value="URGENT">ซ่อมด่วน</option>
                  <option value="HAZARDOUS">อันตราย</option>
                  <option value="MAJOR_REPAIR">ชำรุดหนัก</option>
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
                  <label htmlFor="reg-bld" className="block text-xs font-semibold text-slate-700 mb-1">
                    โซน / อาคาร
                  </label>
                  <select
                    id="reg-bld"
                    value={buildingFilter}
                    onChange={(e) => setBuildingFilter(e.target.value)}
                    className="input-control"
                  >
                    <option value="ALL">ทุกอาคาร</option>
                    {distinctBuildings.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="reg-flr" className="block text-xs font-semibold text-slate-700 mb-1">
                    ชั้น
                  </label>
                  <select
                    id="reg-flr"
                    value={floorFilter}
                    onChange={(e) => setFloorFilter(e.target.value)}
                    className="input-control"
                  >
                    <option value="ALL">ทุกชั้น</option>
                    {distinctFloors.map((fl) => (
                      <option key={fl} value={String(fl)}>
                        ชั้น {fl}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="reg-dept" className="block text-xs font-semibold text-slate-700 mb-1">
                    แผนกผู้พัก
                  </label>
                  <select
                    id="reg-dept"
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
                  <label htmlFor="reg-shift" className="block text-xs font-semibold text-slate-700 mb-1">
                    กะการทำงาน
                  </label>
                  <select
                    id="reg-shift"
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
                  <label htmlFor="reg-cluster" className="block text-xs font-semibold text-slate-700 mb-1">
                    กลุ่มวิถีชีวิตเพื่อนบ้าน
                  </label>
                  <select
                    id="reg-cluster"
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

                <div>
                  <label htmlFor="reg-gender" className="block text-xs font-semibold text-slate-700 mb-1">
                    สิทธิ์หอพัก
                  </label>
                  <select
                    id="reg-gender"
                    value={genderFilter}
                    onChange={(e) => setGenderFilter(e.target.value)}
                    className="input-control"
                  >
                    <option value="ALL">ทุกนโยบาย</option>
                    <option value="MALE">ชายล้วน</option>
                    <option value="FEMALE">หญิงล้วน</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="reg-pet" className="block text-xs font-semibold text-slate-700 mb-1">
                    สัตว์เลี้ยง
                  </label>
                  <select
                    id="reg-pet"
                    value={petFilter}
                    onChange={(e) => setPetFilter(e.target.value)}
                    className="input-control"
                  >
                    <option value="ALL">ทั้งหมด</option>
                    <option value="YES">อนุญาต</option>
                    <option value="NO">ไม่อนุญาต</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="reg-cap" className="block text-xs font-semibold text-slate-700 mb-1">
                    ความจุขั้นต่ำ
                  </label>
                  <select
                    id="reg-cap"
                    value={minCapFilter}
                    onChange={(e) => setMinCapFilter(e.target.value)}
                    className="input-control"
                  >
                    <option value="ALL">ทุกความจุ</option>
                    <option value="1">≥ 1 คน</option>
                    <option value="3">≥ 3 คน</option>
                    <option value="4">≥ 4 คน</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="reg-tr" className="block text-xs font-semibold text-slate-700 mb-1">
                    การโอนย้ายแผนก
                  </label>
                  <select
                    id="reg-tr"
                    value={transferFilter}
                    onChange={(e) => setTransferFilter(e.target.value as 'ALL' | 'TRANSFERRED')}
                    className="input-control"
                  >
                    <option value="ALL">ทั้งหมด</option>
                    <option value="TRANSFERRED">เฉพาะผู้โอนย้ายแผนก</option>
                  </select>
                </div>
              </div>
            )}

            <FilterChipsBar
              chips={activeChips}
              onResetAll={resetUnitFilters}
              matchedCount={filteredUnits.length}
              totalCount={data.units.length}
              unitLabel="หน่วย"
            />
          </div>

          <div className="table-scroll-wrap custom-scroll">
            <table className="w-full min-w-[860px] text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase text-slate-700">
                  <th className="py-3 px-3 font-bold">รหัส</th>
                  <th className="py-3 px-3 font-bold">โซน / ความจุ</th>
                  <th className="py-3 px-3 font-bold">สถานะ 2 แกน</th>
                  <th className="py-3 px-3 font-bold">ผู้พักปัจจุบัน</th>
                  <th className="py-3 px-3 font-bold text-right">การจัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredUnits.length > 0 ? (
                  filteredUnits.map((u) => {
                    const occs = occupantsByUnit.get(u.id) || [];
                    const usedBeds = occs.reduce((sum, h) => sum + (Number(h.householdSize) || 1), 0);
                    const canShareMore = u.type === 'DORM' && u.capacity > 1 && usedBeds > 0 && usedBeds < u.capacity;
                    const canCheckIn =
                      !readOnly &&
                      u.maintenanceStatus !== 'MAJOR_REPAIR' &&
                      u.occupancyStatus !== 'RESERVED' &&
                      usedBeds < u.capacity;
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-3 font-bold text-slate-900 whitespace-nowrap">
                          {u.id}
                          <div className="text-xs font-normal text-slate-600 tabular-nums">
                            {u.distanceMeters} ม.
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-900">{u.zone}</div>
                          <div className="text-xs text-slate-600">
                            {u.typeLabel} • รับได้ {u.capacity} คน
                            {u.genderPolicy === 'MALE'
                              ? ' • ชายล้วน'
                              : u.genderPolicy === 'FEMALE'
                                ? ' • หญิงล้วน'
                                : ''}
                            {u.dedicatedDepartment ? ` • โควตา ${DEPT_LABELS[u.dedicatedDepartment] || u.dedicatedDepartment}` : ''}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex flex-wrap gap-1.5">
                            <OccupancyBadge status={u.occupancyStatus} />
                            <MaintenanceBadge status={u.maintenanceStatus} />
                            {canShareMore && (
                              <span className="status-pill bg-sky-50 text-sky-900 border border-sky-200 text-[11px]">
                                แชร์ {usedBeds}/{u.capacity} เตียง (รับรูมเมตได้)
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          {occs.length > 0 ? (
                            <div className="space-y-1.5">
                              {occs.map((hh) => (
                                <div key={hh.id}>
                                  <div className="font-semibold text-slate-900">
                                    {canSeeNames ? hh.residentName : `ผู้พัก (${hh.id})`}
                                  </div>
                                  <div className="text-xs text-slate-600">
                                    {DEPT_LABELS[hh.originDepartment]} • {SHIFT_LABELS[hh.shift]} • {hh.householdSize} คน
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className="text-xs text-slate-600">
                              {u.occupancyStatus === 'RESERVED' ? 'จองรอเข้าพัก' : 'ว่าง'}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setHistoryUnit(u)}
                              className="btn-secondary text-xs px-2.5"
                            >
                              <History className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>ประวัติ</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => navigate(`${mapBase}?unit=${encodeURIComponent(u.id)}`)}
                              className="btn-secondary text-xs px-2.5"
                            >
                              <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>ผัง</span>
                            </button>
                            {canCheckIn && (
                              <button
                                type="button"
                                onClick={() => openCheckIn(u)}
                                className="btn-primary text-xs px-3"
                              >
                                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{canShareMore ? 'เพิ่มรูมเมต' : 'เข้าพัก'}</span>
                              </button>
                            )}
                            {!readOnly &&
                              occs.map((hh) => (
                                <React.Fragment key={hh.id}>
                                  <button
                                    type="button"
                                    onClick={() => openTransfer(hh)}
                                    className="btn-secondary text-xs px-2.5"
                                  >
                                    <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>{occs.length > 1 ? `ย้ายแผนก (${hh.residentName.split(' ')[0]})` : 'ย้ายแผนก'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openCheckOut(hh)}
                                    className="btn-dark text-xs px-3"
                                  >
                                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>{occs.length > 1 ? `ย้ายออก (${hh.residentName.split(' ')[0]})` : 'ย้ายออก / ให้ออก'}</span>
                                  </button>
                                </React.Fragment>
                              ))}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="py-10 text-center space-y-3">
                      <div className="text-sm text-slate-700 font-medium">ไม่พบหน่วยพักตามเงื่อนไขที่เลือก</div>
                      <button type="button" onClick={resetUnitFilters} className="btn-secondary text-sm">
                        ล้างตัวกรองทั้งหมด
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: CLUSTERS */}
      {activeTab === 'clusters' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.clusters.map((c) => {
              const count = data.households.filter((h) => h.lifestyleClusterId === c.id).length;
              return (
                <article key={c.id} className="app-card p-5 space-y-2 border-l-4 border-l-[#c8102e]">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-bold text-slate-900">
                      {c.id}: {c.name}
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-800 tabular-nums">
                      {count} ครัวเรือน
                    </span>
                  </div>
                  <p className="text-sm text-slate-700">{c.summary}</p>
                  <div className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                    <strong>เกณฑ์:</strong> {c.criteria}
                  </div>
                </article>
              );
            })}
          </div>

          <section className="app-card p-5 space-y-3">
            <h2 className="text-lg font-bold text-slate-900">ตารางความเข้ากันได้ระหว่างกลุ่ม (−10 ถึง +10)</h2>
            <div className="table-scroll-wrap custom-scroll">
              <table className="w-full min-w-[560px] text-sm border-collapse text-center">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-700">
                    <th className="py-3 px-3 text-left font-bold">กลุ่มผู้ขอ \ เพื่อนบ้าน</th>
                    {data.clusters.map((c) => (
                      <th key={c.id} className="py-3 px-3 font-bold">
                        {c.id}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {data.clusters.map((row) => (
                    <tr key={row.id}>
                      <td className="py-3 px-3 text-left font-bold text-slate-900">
                        {row.id}: {row.name}
                      </td>
                      {data.clusters.map((col) => {
                        const score = data.compatibilityMatrix?.[row.id]?.[col.id] ?? 0;
                        const cls =
                          score >= 6
                            ? 'bg-emerald-100 text-emerald-900'
                            : score >= 0
                              ? 'bg-slate-100 text-slate-800'
                              : 'bg-orange-100 text-orange-950';
                        return (
                          <td key={col.id} className="py-3 px-3">
                            <span className={`inline-block min-w-[3rem] px-2 py-1 rounded-lg font-bold tabular-nums ${cls}`}>
                              {score > 0 ? `+${score}` : score}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Unit History Modal */}
      <AccessibleModal
        open={Boolean(historyUnit)}
        onClose={() => setHistoryUnit(null)}
        title={`ประวัติการเข้าพัก — ${historyUnit?.id || ''}`}
      >
        {historyUnit && (
          <div className="space-y-3 text-sm">
            {(data.unitLogs[historyUnit.id] ?? []).length > 0 ? (
              [...(data.unitLogs[historyUnit.id] ?? [])].reverse().map((log, i) => (
                <div key={i} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">{log.action}</span>
                    <span className="text-xs text-slate-600">{formatThaiDate(log.date)}</span>
                  </div>
                  <div className="text-xs text-slate-700">
                    <strong>
                      {canSeeNames
                        ? `${log.residentName || '-'} (${log.employeeId || '-'})`
                        : 'สงวนชื่อส่วนบุคคล'}
                    </strong>
                    {log.originDepartment && ` • ${DEPT_LABELS[log.originDepartment] || log.originDepartment}`}
                  </div>
                  <div className="text-xs text-slate-600">{log.note}</div>
                </div>
              ))
            ) : (
              <div className="p-6 text-center text-slate-600 bg-slate-50 rounded-xl">ยังไม่มีประวัติ</div>
            )}
          </div>
        )}
      </AccessibleModal>

      {/* Check-in Modal */}
      <AccessibleModal
        open={Boolean(checkInUnit)}
        onClose={() => setCheckInUnit(null)}
        title={`บันทึกเข้าพัก — ${checkInUnit?.id || ''}`}
        footer={
          <>
            <button type="button" onClick={() => setCheckInUnit(null)} className="btn-secondary text-sm">
              ยกเลิก
            </button>
            <button type="submit" form="checkin-form" className="btn-primary text-sm">
              บันทึกเข้าพัก
            </button>
          </>
        }
      >
        {checkInUnit && (
          <form id="checkin-form" onSubmit={handleCheckInSubmit} className="space-y-4 text-sm">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
              <strong>{checkInUnit.id}</strong> ({checkInUnit.zone}) • รับได้ {checkInUnit.capacity} คน
              {checkInUnit.genderPolicy === 'MALE' && ' • ชายล้วน'}
              {checkInUnit.genderPolicy === 'FEMALE' && ' • หญิงล้วน'}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="ci-name" className="block text-xs font-semibold text-slate-800 mb-1">
                  ชื่อ-นามสกุล <span className="text-[#c8102e]">*</span>
                </label>
                <input
                  id="ci-name"
                  type="text"
                  value={ciName}
                  onChange={(e) => {
                    setCiName(e.target.value);
                    setCiError(null);
                  }}
                  placeholder="นายกิตติพงศ์ แสงทอง"
                  className="input-control"
                />
              </div>
              <div>
                <label htmlFor="ci-emp" className="block text-xs font-semibold text-slate-800 mb-1">
                  รหัสพนักงาน
                </label>
                <input
                  id="ci-emp"
                  type="text"
                  value={ciEmpId}
                  onChange={(e) => setCiEmpId(e.target.value)}
                  className="input-control"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="ci-gender" className="block text-xs font-semibold text-slate-800 mb-1">
                  เพศ
                </label>
                <select
                  id="ci-gender"
                  value={ciGender}
                  onChange={(e) => {
                    setCiGender(e.target.value as Gender);
                    setCiError(null);
                  }}
                  className="input-control"
                >
                  <option value="MALE">ชาย</option>
                  <option value="FEMALE">หญิง</option>
                </select>
              </div>
              <div>
                <label htmlFor="ci-dept" className="block text-xs font-semibold text-slate-800 mb-1">
                  แผนกต้นทาง
                </label>
                <select
                  id="ci-dept"
                  value={ciDept}
                  onChange={(e) => setCiDept(e.target.value)}
                  className="input-control"
                >
                  {data.departments.map((d) => (
                    <option key={d.code} value={d.code}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="ci-size" className="block text-xs font-semibold text-slate-800 mb-1">
                  สมาชิก (1–{checkInUnit.capacity})
                </label>
                <input
                  id="ci-size"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={checkInUnit.capacity}
                  value={ciSize}
                  onChange={(e) => setCiSize(Number(e.target.value))}
                  className="input-control"
                />
              </div>
              <div>
                <label htmlFor="ci-shift" className="block text-xs font-semibold text-slate-800 mb-1">
                  กะงาน
                </label>
                <select
                  id="ci-shift"
                  value={ciShift}
                  onChange={(e) => setCiShift(e.target.value as ShiftType)}
                  className="input-control"
                >
                  <option value="DAY">กะเช้า</option>
                  <option value="NIGHT">กะดึก</option>
                  <option value="ROTATING">กะหมุนเวียน</option>
                </select>
              </div>
              <div>
                <label htmlFor="ci-date" className="block text-xs font-semibold text-slate-800 mb-1">
                  วันเข้าพัก
                </label>
                <input
                  id="ci-date"
                  type="date"
                  value={ciDate}
                  onChange={(e) => setCiDate(e.target.value)}
                  className="input-control"
                />
              </div>
            </div>

            {ciError && (
              <div role="alert" className="p-3 rounded-xl bg-orange-50 border border-orange-300 text-orange-950 font-medium">
                {ciError}
              </div>
            )}
          </form>
        )}
      </AccessibleModal>

      {/* Move-out / Termination Confirmation Modal */}
      <AccessibleModal
        open={Boolean(checkOutTarget)}
        onClose={() => setCheckOutTarget(null)}
        title={`บันทึกย้ายออก / ยกเลิกสิทธิ์ — ${checkOutTarget?.unitId || ''}`}
        footer={
          <>
            <button type="button" onClick={() => setCheckOutTarget(null)} className="btn-secondary text-sm">
              ยกเลิก
            </button>
            <button type="submit" form="exit-household-form" className="btn-primary text-sm">
              ยืนยันบันทึกการออกจากที่พัก
            </button>
          </>
        }
      >
        {checkOutTarget && (
          <form id="exit-household-form" onSubmit={handleCheckOutConfirm} className="space-y-4 text-sm">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <div className="font-bold text-slate-900">
                {checkOutTarget.residentName} ({checkOutTarget.employeeId})
              </div>
              <div className="text-xs text-slate-600">
                หน่วยพัก {checkOutTarget.unitId} • คืนโควตาให้ {DEPT_LABELS[checkOutTarget.originDepartment]}
              </div>
            </div>

            <div>
              <label htmlFor="exit-type" className="block text-xs font-bold text-slate-800 mb-1">
                ประเภทการออกจากที่พัก <span className="text-[#c8102e]">*</span>
              </label>
              <select
                id="exit-type"
                value={exitType}
                onChange={(e) => {
                  setExitType(e.target.value as ExitType);
                  setExitError(null);
                }}
                className="input-control"
              >
                <option value="MOVE_OUT">{EXIT_TYPE_LABELS.MOVE_OUT}</option>
                <option value="TERMINATION">{EXIT_TYPE_LABELS.TERMINATION}</option>
              </select>
            </div>

            <div>
              <label htmlFor="exit-reason" className="block text-xs font-bold text-slate-800 mb-1">
                เหตุผลการย้ายออก / ให้ออก <span className="text-[#c8102e]">*</span>
              </label>
              <textarea
                id="exit-reason"
                rows={2}
                value={exitReason}
                onChange={(e) => {
                  setExitReason(e.target.value);
                  setExitError(null);
                }}
                placeholder={
                  exitType === 'TERMINATION'
                    ? 'เช่น สิ้นสุดสัญญาจ้าง / โอนย้ายต่างสาขา / ยกเลิกสิทธิ์ที่พัก'
                    : 'เช่น ย้ายไปซื้อบ้านส่วนตัว / สิ้นสุดรอบการเข้าพัก'
                }
                className={`input-control py-2 ${exitError ? 'input-invalid' : ''}`}
              />
            </div>

            <div>
              <label htmlFor="exit-post-cond" className="block text-xs font-bold text-slate-800 mb-1">
                สภาพห้องหลังส่งคืนกุญแจ
              </label>
              <select
                id="exit-post-cond"
                value={postExitCondition}
                onChange={(e) => setPostExitCondition(e.target.value as 'VACANT_READY' | 'MAJOR_REPAIR')}
                className="input-control"
              >
                <option value="VACANT_READY">ว่างพร้อมจัดสรรทันที</option>
                <option value="MAJOR_REPAIR">ชำรุดหนัก (ต้องซ่อมบำรุง งดจัดสรร)</option>
              </select>
            </div>

            {postExitCondition === 'MAJOR_REPAIR' && (
              <div>
                <label htmlFor="exit-maint-note" className="block text-xs font-bold text-slate-800 mb-1">
                  รายละเอียดความเสียหาย
                </label>
                <input
                  id="exit-maint-note"
                  type="text"
                  value={exitMaintNote}
                  onChange={(e) => setExitMaintNote(e.target.value)}
                  placeholder="เช่น ผนังร้าวและระบบไฟฟ้าต้องปรับปรุงก่อนรับผู้พักใหม่"
                  className="input-control"
                />
              </div>
            )}

            {exitError && (
              <div role="alert" className="p-3 rounded-xl bg-orange-50 border border-orange-300 text-orange-950 font-medium">
                {exitError}
              </div>
            )}
          </form>
        )}
      </AccessibleModal>

      {/* Register New Housing Unit Modal */}
      <AccessibleModal
        open={registerOpen}
        onClose={() => setRegisterOpen(false)}
        title="ลงทะเบียนบ้านพัก / ห้องพักใหม่"
        maxWidthClass="max-w-2xl"
        footer={
          <>
            <button type="button" onClick={() => setRegisterOpen(false)} className="btn-secondary text-sm">
              ยกเลิก
            </button>
            <button type="submit" form="register-unit-form" className="btn-primary text-sm">
              บันทึกหน่วยพักใหม่
            </button>
          </>
        }
      >
        <form id="register-unit-form" onSubmit={handleRegisterUnitSubmit} className="space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-800">รหัสบ้าน / ห้องพัก *</span>
              <input
                type="text"
                className="input-control"
                value={nuId}
                onChange={(e) => {
                  setNuId(e.target.value);
                  setNuError(null);
                }}
                placeholder={nuType === 'HOUSE' ? 'เช่น A-106 หรือ B-106' : 'เช่น D1-205 หรือ D2-204'}
                required
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-800">ประเภทหน่วยพัก</span>
              <select
                className="input-control"
                value={nuType}
                onChange={(e) => handleNuTypeChange(e.target.value as UnitType)}
              >
                <option value="HOUSE">บ้านพักเดี่ยว</option>
                <option value="DORM">ห้องพักหอพัก</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-800">อาคาร / กลุ่มโซน</span>
              <input
                type="text"
                className="input-control"
                value={nuBuilding}
                onChange={(e) => setNuBuilding(e.target.value)}
                placeholder="เช่น โซน A, หอพัก 1"
                required
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-800">ชื่อโซนเต็ม</span>
              <input
                type="text"
                className="input-control"
                value={nuZone}
                onChange={(e) => setNuZone(e.target.value)}
                placeholder="เช่น โซนบ้านพัก A, หอพักชาย อาคาร 1"
                required
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-800">ชั้น</span>
              <input
                type="number"
                min={1}
                max={10}
                className="input-control"
                value={nuFloor}
                onChange={(e) => setNuFloor(Number(e.target.value) || 1)}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-800">ความจุสูงสุด (คน)</span>
              <input
                type="number"
                min={1}
                max={8}
                className="input-control"
                value={nuCap}
                onChange={(e) => setNuCap(Number(e.target.value) || 1)}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-800">ระยะทางไปจุดทำงาน (เมตร)</span>
              <input
                type="number"
                min={50}
                step={10}
                className="input-control"
                value={nuDistance}
                onChange={(e) => setNuDistance(Number(e.target.value) || 300)}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-800">นโยบายแยกเพศ</span>
              <select
                className="input-control"
                value={nuGenderPolicy}
                onChange={(e) => setNuGenderPolicy(e.target.value as GenderPolicy)}
              >
                <option value="ALL">ครอบครัว / ทั่วไป</option>
                <option value="MALE">หอพักชายล้วน</option>
                <option value="FEMALE">หอพักหญิงล้วน</option>
              </select>
            </label>
            <label className="block space-y-1 sm:col-span-2">
              <span className="text-xs font-bold text-slate-800">สิทธิ์โควตาแผนก</span>
              <select
                className="input-control"
                value={nuDedicatedDept}
                onChange={(e) => setNuDedicatedDept(e.target.value)}
              >
                <option value="SHARED">โควตารวมทุกแผนก (จัดสรรตามโควตาแผนกต้นทาง)</option>
                {data.departments.map((d) => (
                  <option key={d.code} value={d.code}>
                    สำรองโควตาเฉพาะ {d.name} ({d.code})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="inline-flex items-center gap-2 min-h-[44px] cursor-pointer font-medium text-slate-800">
            <input
              type="checkbox"
              className="w-4 h-4 accent-[#c8102e]"
              checked={nuPetsAllowed}
              onChange={(e) => setNuPetsAllowed(e.target.checked)}
            />
            อนุญาตให้เลี้ยงสัตว์ในหน่วยพักนี้
          </label>

          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-800">
              หน่วยข้างเคียง ซ้าย–ขวา (เลือกได้หลายหน่วย ระบบจะเชื่อมความสัมพันธ์ให้ทั้ง 2 ฝั่งอัตโนมัติ)
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 max-h-36 overflow-y-auto p-2 rounded-xl border border-slate-200 bg-slate-50">
              {data.units.map((u) => {
                const picked = nuLeftRightIds.includes(u.id);
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => toggleLeftRightNeighbor(u.id)}
                    className={`px-2 py-1.5 rounded-lg text-xs font-semibold border min-h-[44px] cursor-pointer transition-colors ${
                      picked
                        ? 'bg-[#c8102e] text-white border-[#c8102e]'
                        : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {u.id}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-bold text-slate-800">
              {nuType === 'DORM' ? 'ห้องข้างเคียง บน–ล่าง (หอพัก)' : 'บ้านฝั่งตรงข้ามซอย (บ้านเดี่ยว)'}
            </span>
            <select
              className="input-control"
              value={nuUpDownId}
              onChange={(e) => setNuUpDownId(e.target.value)}
            >
              <option value="">-- ไม่ระบุ --</option>
              {data.units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.id} ({u.zone} ชั้น {u.floor})
                </option>
              ))}
            </select>
          </label>

          {nuError && (
            <div role="alert" className="p-3 rounded-xl bg-orange-50 border border-orange-300 text-orange-950 font-medium">
              {nuError}
            </div>
          )}
        </form>
      </AccessibleModal>

      {/* Transfer Department Modal */}
      <AccessibleModal
        open={Boolean(transferTarget)}
        onClose={() => setTransferTarget(null)}
        title={`โอนย้ายสังกัดแผนก — ${transferTarget?.residentName || ''}`}
        footer={
          <>
            <button type="button" onClick={() => setTransferTarget(null)} className="btn-secondary text-sm">
              ยกเลิก
            </button>
            <button type="submit" form="transfer-form" className="btn-primary text-sm">
              บันทึกโอนย้าย
            </button>
          </>
        }
      >
        {transferTarget && (
          <form id="transfer-form" onSubmit={handleTransferSubmit} className="space-y-4 text-sm">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <div>
                ห้อง {transferTarget.unitId} • โควตาต้นทาง: <strong>{DEPT_LABELS[transferTarget.originDepartment]}</strong>
              </div>
              <div>
                แผนกปัจจุบัน: <strong>{DEPT_LABELS[transferTarget.currentDepartment]}</strong>
              </div>
            </div>

            <div>
              <label htmlFor="tr-next-dept" className="block text-xs font-semibold text-slate-800 mb-1">
                แผนกปัจจุบันใหม่ <span className="text-[#c8102e]">*</span>
              </label>
              <select
                id="tr-next-dept"
                value={trNextDept}
                onChange={(e) => {
                  setTrNextDept(e.target.value);
                  setTrError(null);
                }}
                className="input-control"
              >
                {data.departments.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="tr-reason" className="block text-xs font-semibold text-slate-800 mb-1">
                เหตุผลการโอนย้าย <span className="text-[#c8102e]">*</span>
              </label>
              <textarea
                id="tr-reason"
                rows={3}
                value={trReason}
                onChange={(e) => {
                  setTrReason(e.target.value);
                  setTrError(null);
                }}
                placeholder="เช่น คำสั่งโอนย้ายประจำไตรมาส 4"
                className={`input-control py-2.5 ${trError ? 'input-invalid' : ''}`}
              />
            </div>

            {trError && (
              <div role="alert" className="p-3 rounded-xl bg-orange-50 border border-orange-300 text-orange-950 font-medium">
                {trError}
              </div>
            )}
          </form>
        )}
      </AccessibleModal>
    </div>
  );
};
