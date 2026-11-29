import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  Box,
  CheckCircle2,
  ClipboardCheck,
  Filter,
  Layers,
  MapPin,
  Plus,
  Scale,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  XCircle
} from 'lucide-react';
import { buildAllocationOptions, computeDepartmentUsage } from '../domain/housingRules';
import {
  DEPT_LABELS,
  HOUSING_REQ_TYPE_META,
  POSITION_LABELS,
  SHIFT_LABELS,
  formatThaiDate,
  formatThaiDateTime
} from '../domain/formatters';
import type {
  AllocationOption,
  AllocationResult,
  Gender,
  HousingRequest,
  HousingRequestStatus,
  HousingRequestType,
  PositionLevel,
  ShiftType,
  UnitType
} from '../domain/types';
import { useHousing } from '../context/HousingContext';
import { AccessibleModal } from '../components/AccessibleModal';
import { FilterChipsBar, type ActiveFilterChip } from '../components/FilterChipsBar';
import { ProgressBar, ProgressRing } from '../components/ProgressIndicators';
import { HousingRequestStatusBadge, HousingRequestTypeBadge } from '../components/StatusBadges';

type AllocationTab = 'matching' | 'intake';

export const AllocationPage: React.FC = () => {
  const {
    data,
    submitHousingRequest,
    sendHousingRequestToAllocation,
    approveRenewalRequest,
    rejectHousingRequest,
    confirmAllocation,
    showToast
  } = useHousing();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const paramTab = searchParams.get('tab') === 'intake' ? 'intake' : 'matching';
  const paramReq = searchParams.get('req');
  const [activeTab, setActiveTab] = useState<AllocationTab>(paramTab);
  const [selectedReqId, setSelectedReqId] = useState<string>(paramReq || '');
  const [result, setResult] = useState<AllocationResult | null>(null);
  const [lastAllocated, setLastAllocated] = useState<{ unitId: string; applicantName: string } | null>(null);
  const [highlightWorkspace, setHighlightWorkspace] = useState(false);

  // Matching Queue Filters
  const [searchText, setSearchText] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'HOUSE' | 'DORM'>('ALL');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [shiftFilter, setShiftFilter] = useState('ALL');
  const [clusterFilter, setClusterFilter] = useState('ALL');
  const [quotaFilter, setQuotaFilter] = useState<'ALL' | 'AVAILABLE' | 'FULL'>('ALL');
  const [specialFilter, setSpecialFilter] = useState<'ALL' | 'CHILDREN' | 'PETS'>('ALL');
  const [genderFilter, setGenderFilter] = useState<'ALL' | 'MALE' | 'FEMALE'>('ALL');
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Intake Filters
  const [intakeSearch, setIntakeSearch] = useState('');
  const [intakeTypeFilter, setIntakeTypeFilter] = useState<'ALL' | HousingRequestType>('ALL');
  const [intakeStatusFilter, setIntakeStatusFilter] = useState<'ALL' | HousingRequestStatus>('ALL');

  // Confirm Allocation Modal
  const [confirmOption, setConfirmOption] = useState<AllocationOption | null>(null);
  const [simulateConflict, setSimulateConflict] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  // Reject Housing Request Modal
  const [rejectTarget, setRejectTarget] = useState<HousingRequest | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');

  // Send-to-Queue & Approve-Renewal Confirmation Modals
  const [queueConfirmReq, setQueueConfirmReq] = useState<HousingRequest | null>(null);
  const [renewalConfirmReq, setRenewalConfirmReq] = useState<HousingRequest | null>(null);
  const [renewalConfirmNote, setRenewalConfirmNote] = useState('ตรวจสอบข้อมูลครัวเรือนและโควตาประจำปีผ่าน');

  // Admin Create Request on Behalf Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [formReqType, setFormReqType] = useState<HousingRequestType>('NEW');
  const [formHouseholdId, setFormHouseholdId] = useState('');
  const [formApplicantName, setFormApplicantName] = useState('');
  const [formEmpId, setFormEmpId] = useState('');
  const [formGender, setFormGender] = useState<Gender>('MALE');
  const [formPosition, setFormPosition] = useState<PositionLevel>('OPERATOR');
  const [formDept, setFormDept] = useState('PROD');
  const [formShift, setFormShift] = useState<ShiftType>('ROTATING');
  const [formSize, setFormSize] = useState(1);
  const [formChildren, setFormChildren] = useState(false);
  const [formPets, setFormPets] = useState(false);
  const [formRequestedType, setFormRequestedType] = useState<UnitType>('DORM');
  const [formCurrentUnitId, setFormCurrentUnitId] = useState('');
  const [formPref, setFormPref] = useState('');
  const [formReason, setFormReason] = useState('');
  const [formAutoQueue, setFormAutoQueue] = useState(true);
  const [formError, setFormError] = useState('');

  const workspaceRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setActiveTab(paramTab);
  }, [paramTab]);

  const switchTab = (tab: AllocationTab, extraReqId?: string) => {
    setActiveTab(tab);
    const next = new URLSearchParams(searchParams);
    next.set('tab', tab);
    if (extraReqId) next.set('req', extraReqId);
    setSearchParams(next, { replace: true });
  };

  const usageMap = useMemo(() => {
    if (!data) return {};
    return computeDepartmentUsage(data.units, data.households, data.departments);
  }, [data]);

  const clustersById = useMemo(() => {
    const m = new Map<string, NonNullable<typeof data>['clusters'][number]>();
    for (const c of data?.clusters ?? []) m.set(c.id, c);
    return m;
  }, [data]);

  const unitsById = useMemo(() => {
    const m = new Map<string, NonNullable<typeof data>['units'][number]>();
    for (const u of data?.units ?? []) m.set(u.id, u);
    return m;
  }, [data]);

  const isReqQuotaFull = (req: NonNullable<typeof data>['pendingRequests'][number]): boolean => {
    const currentUnit = req.currentUnitId ? unitsById.get(req.currentUnitId) : undefined;
    if (req.isRelocation && currentUnit && currentUnit.type === req.requestedType) {
      return false;
    }
    const dq = data?.departments.find((d) => d.code === req.originDepartment);
    const du = usageMap[req.originDepartment];
    return Boolean(
      dq &&
        du &&
        ((req.requestedType === 'HOUSE' && du.usedHouses >= dq.houseQuota) ||
          (req.requestedType === 'DORM' && du.usedDormRooms >= dq.dormQuota))
    );
  };

  const filteredRequests = useMemo(() => {
    if (!data) return [];
    const q = searchText.trim().toLowerCase();
    return data.pendingRequests.filter((req) => {
      if (typeFilter !== 'ALL' && req.requestedType !== typeFilter) return false;
      if (deptFilter !== 'ALL' && req.originDepartment !== deptFilter) return false;
      if (shiftFilter !== 'ALL' && req.shift !== shiftFilter) return false;
      if (clusterFilter !== 'ALL' && req.lifestyleClusterId !== clusterFilter) return false;
      if (genderFilter !== 'ALL' && req.gender !== genderFilter) return false;
      if (specialFilter === 'CHILDREN' && !req.hasYoungChildren) return false;
      if (specialFilter === 'PETS' && !req.hasPets) return false;
      const full = isReqQuotaFull(req);
      if (quotaFilter === 'FULL' && !full) return false;
      if (quotaFilter === 'AVAILABLE' && full) return false;
      if (q) {
        const hit =
          req.id.toLowerCase().includes(q) ||
          req.applicantName.toLowerCase().includes(q) ||
          req.employeeId.toLowerCase().includes(q) ||
          (DEPT_LABELS[req.originDepartment] || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [
    data,
    searchText,
    typeFilter,
    deptFilter,
    shiftFilter,
    clusterFilter,
    genderFilter,
    specialFilter,
    quotaFilter,
    usageMap,
    unitsById
  ]);

  const filteredHousingRequests = useMemo(() => {
    if (!data) return [];
    const q = intakeSearch.trim().toLowerCase();
    return [...(data.housingRequests ?? [])]
      .filter((r) => {
        if (intakeTypeFilter !== 'ALL' && r.requestType !== intakeTypeFilter) return false;
        if (intakeStatusFilter !== 'ALL' && r.status !== intakeStatusFilter) return false;
        if (q) {
          const hit =
            r.id.toLowerCase().includes(q) ||
            r.applicantName.toLowerCase().includes(q) ||
            r.employeeId.toLowerCase().includes(q) ||
            (r.reason || '').toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => (a.submittedAt < b.submittedAt ? 1 : -1));
  }, [data, intakeSearch, intakeTypeFilter, intakeStatusFilter]);

  useEffect(() => {
    if (!data) return;
    if (paramReq && data.pendingRequests.some((r) => r.id === paramReq)) {
      setSelectedReqId(paramReq);
    } else if (!selectedReqId || !filteredRequests.some((r) => r.id === selectedReqId)) {
      setSelectedReqId(filteredRequests[0]?.id || data.pendingRequests[0]?.id || '');
    }
  }, [data, paramReq, selectedReqId, filteredRequests]);

  const selectedReq = data?.pendingRequests.find((r) => r.id === selectedReqId) ?? null;

  useEffect(() => {
    if (!data || !selectedReq) {
      setResult(null);
      return;
    }
    const computed = buildAllocationOptions({
      request: selectedReq,
      units: data.units,
      households: data.households,
      quotas: data.departments,
      clusters: data.clusters,
      compatibilityMatrix: data.compatibilityMatrix,
      allPendingRequests: data.pendingRequests
    });
    setResult(computed);
  }, [data, selectedReq]);

  if (!data) return null;

  const pendingReviewCount = (data.housingRequests ?? []).filter((r) => r.status === 'PENDING_REVIEW').length;

  const resetAllFilters = () => {
    setSearchText('');
    setTypeFilter('ALL');
    setDeptFilter('ALL');
    setShiftFilter('ALL');
    setClusterFilter('ALL');
    setQuotaFilter('ALL');
    setSpecialFilter('ALL');
    setGenderFilter('ALL');
  };

  const extraFilterCount = [
    typeFilter !== 'ALL',
    deptFilter !== 'ALL',
    shiftFilter !== 'ALL',
    clusterFilter !== 'ALL',
    quotaFilter !== 'ALL',
    specialFilter !== 'ALL',
    genderFilter !== 'ALL'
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
  if (deptFilter !== 'ALL') {
    activeChips.push({ key: 'dept', label: `แผนก: ${DEPT_LABELS[deptFilter]}`, onRemove: () => setDeptFilter('ALL') });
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
      key: 'cluster',
      label: `กลุ่ม: ${clustersById.get(clusterFilter)?.name || clusterFilter}`,
      onRemove: () => setClusterFilter('ALL')
    });
  }
  if (quotaFilter !== 'ALL') {
    activeChips.push({
      key: 'quota',
      label: quotaFilter === 'FULL' ? 'โควตาเต็ม' : 'โควตายังว่าง',
      onRemove: () => setQuotaFilter('ALL')
    });
  }
  if (specialFilter !== 'ALL') {
    activeChips.push({
      key: 'sp',
      label: specialFilter === 'CHILDREN' ? 'มีเด็กเล็ก' : 'มีสัตว์เลี้ยง',
      onRemove: () => setSpecialFilter('ALL')
    });
  }
  if (genderFilter !== 'ALL') {
    activeChips.push({
      key: 'g',
      label: genderFilter === 'MALE' ? 'เพศชาย' : 'เพศหญิง',
      onRemove: () => setGenderFilter('ALL')
    });
  }

  const handleSelectRequest = (reqId: string) => {
    setSelectedReqId(reqId);
    const next = new URLSearchParams(searchParams);
    next.set('tab', 'matching');
    next.set('req', reqId);
    setSearchParams(next, { replace: true });

    setHighlightWorkspace(true);
    window.setTimeout(() => setHighlightWorkspace(false), 700);
    if (window.innerWidth < 1024) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.setTimeout(() => {
        workspaceRef.current?.scrollIntoView({
          behavior: reduced ? 'auto' : 'smooth',
          block: 'start'
        });
      }, 60);
    }
  };

  const openConfirmModal = (opt: AllocationOption) => {
    setConfirmOption(opt);
    setSimulateConflict(false);
    setConfirmError(null);
  };

  const handleExecuteConfirm = () => {
    if (!selectedReq || !confirmOption) return;
    const res = confirmAllocation(selectedReq.id, confirmOption.unitId, simulateConflict);
    if (!res.ok) {
      setConfirmError(res.reason);
      return;
    }
    const doneInfo = { unitId: confirmOption.unitId, applicantName: selectedReq.applicantName };
    setConfirmOption(null);
    setLastAllocated(doneInfo);
    showToast(`จัดสรร ${doneInfo.unitId} ให้ ${doneInfo.applicantName} แล้ว`, 'success');
  };

  const openCreateModal = () => {
    setFormError('');
    setFormReqType('NEW');
    setFormHouseholdId('');
    setFormApplicantName('');
    setFormEmpId('');
    setFormGender('MALE');
    setFormPosition('OPERATOR');
    setFormDept('PROD');
    setFormShift('ROTATING');
    setFormSize(1);
    setFormChildren(false);
    setFormPets(false);
    setFormRequestedType('DORM');
    setFormCurrentUnitId('');
    setFormPref('');
    setFormReason('');
    setFormAutoQueue(true);
    setCreateOpen(true);
  };

  const handlePickExistingResident = (hhId: string) => {
    setFormHouseholdId(hhId);
    const hh = data.households.find((h) => h.id === hhId);
    if (!hh) return;
    setFormApplicantName(hh.residentName);
    setFormEmpId(hh.employeeId);
    setFormGender(hh.gender);
    setFormPosition(hh.positionLevel || 'OPERATOR');
    setFormDept(hh.originDepartment);
    setFormShift(hh.shift);
    setFormSize(hh.householdSize);
    setFormChildren(hh.hasYoungChildren);
    setFormPets(hh.hasPets);
    setFormCurrentUnitId(hh.unitId);
    const curUnit = unitsById.get(hh.unitId);
    if (curUnit) setFormRequestedType(curUnit.type);
    if (formReqType === 'RENEWAL') {
      setFormPref(`ห้องเดิม ${hh.unitId}`);
      setFormReason('ผู้ดูแลบันทึกยืนยันพักต่อประจำปีตามรอบ');
    }
  };

  const handleSubmitAdminRequest = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const res = submitHousingRequest({
      requestType: formReqType,
      applicantName: formApplicantName.trim(),
      employeeId: formEmpId.trim(),
      householdId: formReqType === 'NEW' ? null : formHouseholdId || null,
      gender: formGender,
      positionLevel: formPosition,
      originDepartment: formDept,
      currentDepartment: formDept,
      shift: formShift,
      householdSize: Math.max(1, Number(formSize) || 1),
      hasYoungChildren: formChildren,
      hasPets: formPets,
      requestedType: formRequestedType,
      currentUnitId: formReqType === 'NEW' ? null : formCurrentUnitId || null,
      targetPreference: formPref.trim() || 'ห้องที่เหมาะสมตามเกณฑ์',
      reason: formReason.trim() || (formReqType === 'RENEWAL' ? 'ยืนยันพักต่อประจำปี' : ''),
      autoSendToQueue: formReqType !== 'RENEWAL' && formAutoQueue
    });
    if (!res.ok) {
      setFormError(res.error);
      return;
    }
    setCreateOpen(false);
    showToast(`บันทึกคำร้อง ${res.request.id} แทนพนักงานเรียบร้อย`, 'success');
    if (formReqType !== 'RENEWAL' && formAutoQueue) {
      const latestPending = res.request.id;
      showToast(`ส่งคำร้อง ${latestPending} เข้าคิวจัดสรรแล้ว`, 'info');
    }
  };

  const handleConfirmSendToQueue = () => {
    if (!queueConfirmReq) return;
    const reqId = queueConfirmReq.id;
    const res = sendHousingRequestToAllocation(reqId);
    setQueueConfirmReq(null);
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    showToast(`ส่งคำร้อง ${reqId} เข้าคิวจัดห้องว่าง (${res.pendingRequestId}) แล้ว`, 'success');
    switchTab('matching', res.pendingRequestId);
    setSelectedReqId(res.pendingRequestId);
  };

  const handleConfirmApproveRenewal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renewalConfirmReq) return;
    const reqId = renewalConfirmReq.id;
    const res = approveRenewalRequest(
      reqId,
      renewalConfirmNote.trim() || 'ตรวจสอบข้อมูลครัวเรือนและโควตาประจำปีผ่าน'
    );
    setRenewalConfirmReq(null);
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    showToast(`อนุมัติพักต่อ ${reqId} (ต่ออายุถึง ${formatThaiDate(res.nextRenewalDate)})`, 'success');
  };

  const handleConfirmReject = () => {
    if (!rejectTarget) return;
    if (!rejectReason.trim()) {
      setRejectError('กรุณาระบุเหตุผลที่ไม่อนุมัติ');
      return;
    }
    const res = rejectHousingRequest(rejectTarget.id, rejectReason.trim());
    if (!res.ok) {
      setRejectError(res.error);
      return;
    }
    showToast(`บันทึกผลการพิจารณาไม่อนุมัติคำร้อง ${rejectTarget.id}`, 'info');
    setRejectTarget(null);
    setRejectReason('');
    setRejectError('');
  };

  const selectedDeptQuota = selectedReq
    ? data.departments.find((d) => d.code === selectedReq.originDepartment)
    : undefined;
  const selectedDeptUsage = selectedReq ? usageMap[selectedReq.originDepartment] : undefined;
  const isQuotaFull = Boolean(selectedReq && isReqQuotaFull(selectedReq));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">คำร้องที่พักและจัดสรรห้องว่าง</h1>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={openCreateModal} className="btn-primary text-sm">
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>ยื่นคำร้องแทนพนักงาน</span>
          </button>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="มุมมองคิวคำร้องและการจัดสรร">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'matching'}
          onClick={() => switchTab('matching')}
          className={`tab-pill ${activeTab === 'matching' ? 'is-active' : ''}`}
        >
          <Layers className="w-4 h-4" aria-hidden="true" />
          <span>คิวจัดห้องว่าง ({data.pendingRequests.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'intake'}
          onClick={() => switchTab('intake')}
          className={`tab-pill ${activeTab === 'intake' ? 'is-active' : ''}`}
        >
          <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
          <span>
            คำร้องที่ยื่นเข้ามา ({data.housingRequests.length})
            {pendingReviewCount > 0 ? ` • รอตรวจ ${pendingReviewCount}` : ''}
          </span>
        </button>
      </div>

      {/* Policy status notice when in matching mode */}
      {activeTab === 'matching' && pendingReviewCount > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50/70 px-4 py-2.5 text-sm text-amber-950 font-medium">
          มีคำร้องเข้าพัก / ย้ายห้อง / พักต่อ รอตรวจสิทธิ์ <strong>{pendingReviewCount} รายการ</strong> (นโยบายตอนนี้:{' '}
          {data.policies.allowResidentSelfServiceRequests ? 'พนักงานยื่นเองได้' : 'เจ้าหน้าที่บันทึกแทนเท่านั้น'})
        </div>
      )}

      {/* Quick Action Banner right after confirming an allocation */}
      {lastAllocated && (
        <div
          role="status"
          className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-emerald-950"
        >
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" aria-hidden="true" />
            <span>
              บันทึกจัดสรรห้อง <strong>{lastAllocated.unitId}</strong> ให้ {lastAllocated.applicantName} เรียบร้อย
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              navigate(
                `/admin/map?unit=${encodeURIComponent(lastAllocated.unitId)}&highlight=${encodeURIComponent(lastAllocated.unitId)}`
              )
            }
            className="btn-primary text-xs px-3.5"
          >
            <Box className="w-4 h-4" aria-hidden="true" />
            <span>ดูห้อง {lastAllocated.unitId} บนแผนผัง 3 มิติ</span>
          </button>
        </div>
      )}

      {/* TAB 2: HOUSING REQUESTS INTAKE */}
      {activeTab === 'intake' ? (
        <section className="app-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">รายการคำร้องเข้าพัก / ย้ายห้อง / ยืนยันพักต่อ</h2>
              <div className="text-xs text-slate-600">
                นโยบายบริษัท:{' '}
                <strong>
                  {data.policies.allowResidentSelfServiceRequests
                    ? 'พนักงานยื่นคำร้องเองได้ หรือให้เจ้าหน้าที่บันทึกแทน'
                    : 'ให้เจ้าหน้าที่ดูแลบ้านพักบันทึกคำร้องแทนเท่านั้น'}
                </strong>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="md:col-span-2 relative">
              <Search
                className="w-4 h-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="ค้นหาคำร้องที่พัก"
                value={intakeSearch}
                onChange={(e) => setIntakeSearch(e.target.value)}
                placeholder="ค้นหารหัสคำร้อง ชื่อ รหัสพนักงาน เหตุผล..."
                className="input-control pl-9 text-sm"
              />
            </div>
            <select
              aria-label="กรองประเภทคำร้อง"
              value={intakeTypeFilter}
              onChange={(e) => setIntakeTypeFilter(e.target.value as 'ALL' | HousingRequestType)}
              className="input-control text-sm"
            >
              <option value="ALL">ทุกประเภทคำร้อง</option>
              <option value="NEW">ขอเข้าพักใหม่</option>
              <option value="TRANSFER">ขอย้ายห้อง / เปลี่ยนบ้านพัก</option>
              <option value="RENEWAL">ยืนยันการพักต่อประจำปี</option>
            </select>
            <select
              aria-label="กรองสถานะคำร้อง"
              value={intakeStatusFilter}
              onChange={(e) => setIntakeStatusFilter(e.target.value as 'ALL' | HousingRequestStatus)}
              className="input-control text-sm"
            >
              <option value="ALL">ทุกสถานะ</option>
              <option value="PENDING_REVIEW">รอตรวจสิทธิ์</option>
              <option value="IN_ALLOCATION_QUEUE">เข้าคิวจัดสรร</option>
              <option value="APPROVED">อนุมัติแล้ว</option>
              <option value="REJECTED">ไม่อนุมัติ</option>
            </select>
          </div>

          <div className="space-y-3">
            {filteredHousingRequests.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-600 bg-slate-50 rounded-xl border border-slate-200">
                ไม่พบคำร้องที่ตรงตามเงื่อนไข
              </div>
            ) : (
              filteredHousingRequests.map((req) => (
                <article
                  key={req.id}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-slate-900">{req.id}</span>
                      <HousingRequestTypeBadge requestType={req.requestType} />
                      <HousingRequestStatusBadge status={req.status} />
                      <span className="text-xs px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700">
                        {req.submittedByRole === 'ADMIN' ? 'ผู้ดูแลบันทึกให้' : 'พนักงานยื่นเอง'}
                      </span>
                    </div>
                    <div className="text-sm text-slate-900 font-semibold">
                      {req.applicantName} ({req.employeeId}) • {POSITION_LABELS[req.positionLevel]} •{' '}
                      {DEPT_LABELS[req.originDepartment]} •{' '}
                      {req.requestedType === 'HOUSE' ? 'ขออยู่บ้านเดี่ยว' : 'ขออยู่หอพัก'} ({req.householdSize} คน)
                      {req.currentUnitId ? ` • ปัจจุบัน: ${req.currentUnitId}` : ''}
                    </div>
                    <div className="text-sm text-slate-700">
                      <strong>เหตุผล:</strong> {req.reason} • <span className="text-slate-600">{req.targetPreference}</span>
                    </div>
                    <div className="text-xs text-slate-600">
                      ยื่นเมื่อ {formatThaiDateTime(req.submittedAt)}
                      {req.assignedUnitId ? ` • จัดสรรห้อง ${req.assignedUnitId}` : ''}
                      {req.decisionNote ? ` • ผล: ${req.decisionNote}` : ''}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 shrink-0">
                    {req.status === 'PENDING_REVIEW' && req.requestType !== 'RENEWAL' && (
                      <button
                        type="button"
                        onClick={() => setQueueConfirmReq(req)}
                        className="btn-primary text-xs px-3.5"
                      >
                        ส่งเข้าคิวจัดห้อง
                      </button>
                    )}
                    {req.status === 'PENDING_REVIEW' && req.requestType === 'RENEWAL' && (
                      <button
                        type="button"
                        onClick={() => {
                          setRenewalConfirmReq(req);
                          setRenewalConfirmNote('ตรวจสอบข้อมูลครัวเรือนและโควตาประจำปีผ่าน');
                        }}
                        className="btn-primary text-xs px-3.5"
                      >
                        อนุมัติพักต่อ (+1 ปี)
                      </button>
                    )}
                    {req.status === 'PENDING_REVIEW' && (
                      <button
                        type="button"
                        onClick={() => {
                          setRejectTarget(req);
                          setRejectReason('');
                          setRejectError('');
                        }}
                        className="btn-secondary text-xs px-3.5"
                      >
                        ไม่อนุมัติ
                      </button>
                    )}
                    {req.status === 'IN_ALLOCATION_QUEUE' && (
                      <button
                        type="button"
                        onClick={() => switchTab('matching')}
                        className="btn-dark text-xs px-3.5"
                      >
                        เปิดคิวจัดสรร
                      </button>
                    )}
                  </div>
                </article>
              ))
            )}
          </div>
        </section>
      ) : data.pendingRequests.length === 0 ? (
        <section className="app-card p-8 text-center space-y-3">
          <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" aria-hidden="true" />
          <h2 className="text-xl font-bold text-slate-900">จัดสรรคำขอในคิวครบทุกรายการแล้ว</h2>
          <div className="flex justify-center gap-3 pt-2">
            <button type="button" onClick={() => switchTab('intake')} className="btn-primary text-sm">
              ตรวจคำร้องที่พัก ({data.housingRequests.length})
            </button>
            <button type="button" onClick={() => navigate('/admin/map')} className="btn-secondary text-sm">
              เปิดแผนผัง 3 มิติ
            </button>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Filterable Queue */}
          <aside className="lg:col-span-4 app-card p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
              <h2 className="font-bold text-slate-900">
                คิวคำขอ ({filteredRequests.length}/{data.pendingRequests.length})
              </h2>
              <button
                type="button"
                onClick={() => setFiltersOpen((v) => !v)}
                aria-expanded={filtersOpen}
                className={`btn-secondary text-xs px-2.5 ${
                  filtersOpen || extraFilterCount > 0 ? 'border-[#c8102e] text-[#991b1b] bg-red-50/40' : ''
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>กรอง{extraFilterCount > 0 ? ` (${extraFilterCount})` : ''}</span>
              </button>
            </div>

            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="ค้นหาคำขอจัดสรร"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="ค้นหาชื่อ รหัสคำขอ แผนก..."
                className="input-control pl-9 text-sm"
              />
            </div>

            {filtersOpen && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
                <select
                  aria-label="กรองประเภทที่พักที่ขอ"
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as 'ALL' | 'HOUSE' | 'DORM')}
                  className="input-control text-sm"
                >
                  <option value="ALL">ทุกประเภทที่ขอ</option>
                  <option value="HOUSE">บ้านพักเดี่ยว</option>
                  <option value="DORM">ห้องหอพัก</option>
                </select>
                <select
                  aria-label="กรองแผนกต้นทาง"
                  value={deptFilter}
                  onChange={(e) => setDeptFilter(e.target.value)}
                  className="input-control text-sm"
                >
                  <option value="ALL">ทุกแผนก</option>
                  {data.departments.map((d) => (
                    <option key={d.code} value={d.code}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="กรองกะการทำงาน"
                  value={shiftFilter}
                  onChange={(e) => setShiftFilter(e.target.value)}
                  className="input-control text-sm"
                >
                  <option value="ALL">ทุกกะงาน</option>
                  <option value="DAY">กะเช้า</option>
                  <option value="NIGHT">กะดึก</option>
                  <option value="ROTATING">กะหมุนเวียน</option>
                </select>
                <select
                  aria-label="กรองกลุ่มวิถีชีวิตเพื่อนบ้าน"
                  value={clusterFilter}
                  onChange={(e) => setClusterFilter(e.target.value)}
                  className="input-control text-sm"
                >
                  <option value="ALL">ทุกกลุ่มวิถีชีวิตเพื่อนบ้าน</option>
                  {data.clusters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.id}: {c.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="กรองสถานะโควตา"
                  value={quotaFilter}
                  onChange={(e) => setQuotaFilter(e.target.value as 'ALL' | 'AVAILABLE' | 'FULL')}
                  className="input-control text-sm"
                >
                  <option value="ALL">ทุกสถานะโควตา</option>
                  <option value="AVAILABLE">โควตายังว่าง</option>
                  <option value="FULL">โควตาเต็มแล้ว</option>
                </select>
                <select
                  aria-label="กรองเพศผู้ขอ"
                  value={genderFilter}
                  onChange={(e) => setGenderFilter(e.target.value as 'ALL' | 'MALE' | 'FEMALE')}
                  className="input-control text-sm"
                >
                  <option value="ALL">ทุกเพศ</option>
                  <option value="MALE">ชาย</option>
                  <option value="FEMALE">หญิง</option>
                </select>
                <select
                  aria-label="กรองเงื่อนไขพิเศษ"
                  value={specialFilter}
                  onChange={(e) => setSpecialFilter(e.target.value as 'ALL' | 'CHILDREN' | 'PETS')}
                  className="input-control text-sm"
                >
                  <option value="ALL">เงื่อนไขพิเศษทั้งหมด</option>
                  <option value="CHILDREN">มีเด็กเล็ก</option>
                  <option value="PETS">มีสัตว์เลี้ยง</option>
                </select>
              </div>
            )}

            {activeChips.length > 0 && (
              <FilterChipsBar
                chips={activeChips}
                onResetAll={resetAllFilters}
                matchedCount={filteredRequests.length}
                totalCount={data.pendingRequests.length}
                unitLabel="คำขอ"
              />
            )}

            <div className="space-y-2">
              {filteredRequests.length > 0 ? (
                filteredRequests.map((req) => {
                  const active = req.id === selectedReq?.id;
                  const full = isReqQuotaFull(req);
                  const reqKind: HousingRequestType = req.requestType || (req.isRelocation ? 'TRANSFER' : 'NEW');
                  return (
                    <button
                      key={req.id}
                      type="button"
                      onClick={() => handleSelectRequest(req.id)}
                      aria-pressed={active}
                      className={`w-full text-left p-3.5 rounded-xl border transition-all min-h-[44px] cursor-pointer space-y-1.5 ${
                        active
                          ? 'border-[#c8102e] bg-red-50/40 ring-2 ring-red-200'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900 text-sm">{req.applicantName}</span>
                        <span className="text-xs font-semibold text-slate-600">{req.id}</span>
                      </div>
                      <div className="text-xs text-slate-700">
                        {DEPT_LABELS[req.originDepartment]} •{' '}
                        <strong>{req.requestedType === 'HOUSE' ? 'บ้านเดี่ยว' : 'ห้องหอพัก'}</strong> (
                        {req.householdSize} คน)
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <HousingRequestTypeBadge requestType={reqKind} />
                        {reqKind === 'TRANSFER' && (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-violet-100 text-violet-950 border border-violet-300">
                            ลำดับสำคัญขั้น 1
                          </span>
                        )}
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-800">
                          {SHIFT_LABELS[req.shift]}
                        </span>
                        {full && (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-[#991b1b] border border-red-200">
                            โควตาเต็ม
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              ) : (
                <div className="p-6 text-center text-xs text-slate-600 bg-slate-50 rounded-xl space-y-2">
                  <div>ไม่พบคำขอที่ตรงเงื่อนไข</div>
                  <button type="button" onClick={resetAllFilters} className="btn-secondary text-xs">
                    ล้างตัวกรอง
                  </button>
                </div>
              )}
            </div>
          </aside>

          {/* Right Matching 4-Step Pipeline Workspace */}
          <div ref={workspaceRef} className="lg:col-span-8 space-y-4">
            {selectedReq && result && (
              <>
                <section
                  className={`app-card p-5 space-y-4 border-l-4 border-l-[#c8102e] transition-shadow ${
                    highlightWorkspace ? 'target-highlight' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#c8102e]">
                        <span>{selectedReq.id}</span>
                        <span>• ยื่น {formatThaiDate(selectedReq.submittedAt)}</span>
                        <HousingRequestTypeBadge
                          requestType={selectedReq.requestType || (selectedReq.isRelocation ? 'TRANSFER' : 'NEW')}
                        />
                        {selectedReq.currentUnitId && (
                          <span className="text-slate-700 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
                            ย้ายจากห้อง {selectedReq.currentUnitId}
                          </span>
                        )}
                      </div>
                      <h2 className="text-xl font-bold text-slate-900 mt-1">
                        {selectedReq.applicantName} ({selectedReq.employeeId})
                      </h2>
                    </div>
                    <span className="status-pill bg-slate-100 text-slate-900 border border-slate-300">
                      <Users className="w-3.5 h-3.5" aria-hidden="true" />
                      {clustersById.get(selectedReq.lifestyleClusterId)?.name || selectedReq.lifestyleClusterId}
                    </span>
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <dt className="text-xs text-slate-600">ตำแหน่ง / สมาชิกที่ขอ</dt>
                      <dd className="font-bold text-slate-900 mt-0.5">
                        {POSITION_LABELS[selectedReq.positionLevel || 'OPERATOR']} •{' '}
                        {selectedReq.requestedType === 'HOUSE' ? 'บ้านเดี่ยว' : 'หอพัก'} ({selectedReq.householdSize}{' '}
                        คน)
                      </dd>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <dt className="text-xs text-slate-600">กะงานและลักษณะ</dt>
                      <dd className="font-bold text-slate-900 mt-0.5">
                        {SHIFT_LABELS[selectedReq.shift]}
                        {selectedReq.hasYoungChildren ? ' • มีเด็กเล็ก' : ''}
                        {selectedReq.hasPets ? ' • มีสัตว์เลี้ยง' : ''}
                      </dd>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <dt className="text-xs text-slate-600">โควตาแผนกต้นทาง</dt>
                      <dd className="font-bold text-slate-900 mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span>{DEPT_LABELS[selectedReq.originDepartment]}</span>
                        {selectedDeptQuota && selectedDeptUsage && (
                          <span
                            className={`text-xs px-2 py-0.5 rounded-full tabular-nums ${
                              isQuotaFull
                                ? 'bg-red-100 text-[#991b1b] border border-red-200'
                                : 'bg-emerald-100 text-emerald-900'
                            }`}
                          >
                            {selectedReq.requestedType === 'HOUSE'
                              ? `${selectedDeptUsage.usedHouses}/${selectedDeptQuota.houseQuota} หลัง`
                              : `${selectedDeptUsage.usedDormRooms}/${selectedDeptQuota.dormQuota} ห้อง`}
                            {isQuotaFull ? ' (เต็ม)' : ''}
                          </span>
                        )}
                      </dd>
                    </div>
                  </dl>

                  {selectedReq.preference && (
                    <div className="text-sm text-slate-700 bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-200">
                      <strong>ความต้องการ / เหตุผล:</strong> {selectedReq.preference}
                      {selectedReq.reason ? ` — ${selectedReq.reason}` : ''}
                    </div>
                  )}
                </section>

                {/* MATCHING PIPELINE PROGRESS BAR */}
                <section className="app-card p-4 space-y-2">
                  <ProgressBar
                    value={result.feasible ? 4 : result.eligibility.passed ? 2 : 1}
                    max={4}
                    label="ขั้นตอนตรวจสิทธิ์และจับคู่ห้อง (4 ขั้นตอน)"
                    valueLabel={
                      result.feasible
                        ? 'ผ่านครบ 4 / 4 ขั้นตอน (พร้อมเลือกห้อง)'
                        : result.eligibility.passed
                          ? 'ติดเงื่อนไขในขั้นที่ 2 / 4'
                          : 'ไม่ผ่านสิทธิ์ในขั้นที่ 1 / 4'
                    }
                    tone={result.feasible ? 'success' : 'warning'}
                    showHeader
                  />
                </section>

                {/* ขั้นที่ 1: ตรวจสิทธิ์ตามตำแหน่งและครอบครัว */}
                <section className="app-card p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-xs font-bold">
                        ขั้นที่ 1
                      </span>
                      <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                        ตรวจคุณสมบัติและสิทธิ์ที่พัก ({result.eligibility.ruleSetLabel})
                      </h3>
                    </div>
                    <span
                      className={`status-pill border ${
                        result.eligibility.passed
                          ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                          : 'bg-red-100 text-[#991b1b] border-red-200'
                      }`}
                    >
                      {result.eligibility.passed ? (
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      {result.eligibility.passed ? 'ผ่านเกณฑ์สิทธิ์' : 'ไม่ผ่านเกณฑ์สิทธิ์'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    {result.eligibility.checks.map((chk, idx) => (
                      <div
                        key={idx}
                        className={`p-3 rounded-xl border ${
                          chk.passed ? 'bg-slate-50 border-slate-200' : 'bg-red-50 border-red-200'
                        }`}
                      >
                        <div className="font-bold text-slate-900 flex items-center gap-1.5">
                          {chk.passed ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5 text-[#c8102e] shrink-0" aria-hidden="true" />
                          )}
                          <span>{chk.label}</span>
                        </div>
                        <div className="text-slate-700 mt-1">{chk.detail}</div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* STEP 2: HARD CONSTRAINTS ELIMINATION */}
                <section className="app-card p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-xs font-bold">
                        ขั้นที่ 2
                      </span>
                      <h3 className="font-bold text-slate-900 text-sm sm:text-base flex items-center gap-1.5">
                        <Filter className="w-4 h-4 text-[#c8102e]" aria-hidden="true" />
                        <span>คัดกรองเงื่อนไขบังคับ (ห้ามผิดกติกา)</span>
                      </h3>
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs font-bold tabular-nums">
                      <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 border border-slate-200">
                        ประเมิน {result.hardFilterReport.sameTypeCount} หน่วย
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300">
                        ผ่าน {result.hardFilterReport.passedCount} หน่วย
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-orange-100 text-orange-950 border border-orange-300">
                        ตัดออก {result.hardFilterReport.eliminatedCount} หน่วย
                      </span>
                    </div>
                  </div>

                  {result.hardFilterReport.breakdown.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      {result.hardFilterReport.breakdown.map((b) => (
                        <div key={b.ruleCode} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                          <div className="flex items-center justify-between gap-2 font-bold text-slate-900">
                            <span>{b.ruleLabel}</span>
                            <span className="text-[#991b1b] tabular-nums">ตัดออก {b.rejectedCount}</span>
                          </div>
                          <div className="text-slate-600">{b.sampleReason}</div>
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {b.rejectedUnitIds.slice(0, 6).map((uid) => (
                              <span
                                key={uid}
                                className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-700 font-semibold"
                              >
                                {uid}
                              </span>
                            ))}
                            {b.rejectedUnitIds.length > 6 && (
                              <span className="text-slate-600 font-semibold">
                                +{b.rejectedUnitIds.length - 6} หน่วย
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-200">
                      ไม่มีหน่วยพักที่ถูกตัดออกจากเงื่อนไขบังคับ
                    </div>
                  )}
                </section>

                {/* STEP 4: PRIORITY TIER & TIE-BREAKER */}
                <section className="app-card p-4 space-y-2.5 border-l-4 border-l-slate-700">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-xs font-bold">
                        ขั้นที่ 4
                      </span>
                      <h3 className="font-bold text-slate-900 text-sm sm:text-base flex items-center gap-1.5">
                        <Award className="w-4 h-4 text-[#c8102e]" aria-hidden="true" />
                        <span>ลำดับสิทธิ์ก่อน–หลัง และเกณฑ์ตัดสินเมื่อคะแนนเท่ากัน</span>
                      </h3>
                    </div>
                    <span
                      className={`status-pill border ${
                        result.prioritySummary.tierRank === 1
                          ? 'bg-violet-100 text-violet-950 border-violet-300'
                          : 'bg-slate-100 text-slate-900 border-slate-300'
                      }`}
                    >
                      {result.prioritySummary.tierLabel}
                    </span>
                  </div>

                  <div
                    className={`p-3 rounded-xl border text-xs sm:text-sm font-medium ${
                      result.prioritySummary.hasCompetingNewRequests || result.prioritySummary.hasHigherPriorityInQueue
                        ? 'bg-amber-50 border-amber-300 text-amber-950'
                        : 'bg-slate-50 border-slate-200 text-slate-800'
                    }`}
                  >
                    {result.prioritySummary.priorityNote}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-700">
                    {result.prioritySummary.tieBreakers.map((tb, idx) => (
                      <div key={idx} className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
                        {tb}
                      </div>
                    ))}
                  </div>
                </section>

                {/* Fairness Banner */}
                {result.feasible && result.fairnessSummary && (
                  <div className="rounded-xl px-4 py-3 bg-white border border-slate-200 flex items-center gap-3 text-sm">
                    <Scale className="w-5 h-5 text-[#c8102e] shrink-0" aria-hidden="true" />
                    <span className="text-slate-800 font-medium">
                      ความต่างคะแนนระยะทางระหว่างกะงาน:{' '}
                      <strong className="tabular-nums text-slate-900">
                        {result.fairnessSummary.maxDepartmentGapPct}%
                      </strong>{' '}
                      ({result.fairnessSummary.isWithinTarget ? 'อยู่ในเกณฑ์ ≤ 10%' : 'เกินเกณฑ์ 10%'})
                    </span>
                  </div>
                )}

                {/* STEP 3: SOFT SCORING BREAKDOWN + SIDE-BY-SIDE COMPARISON + OPTION CARDS */}
                {result.feasible ? (
                  <div className="space-y-4">
                    <section className="app-card p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#c8102e] text-white text-xs font-bold">
                            ขั้นที่ 3
                          </span>
                          <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                            เปรียบเทียบคะแนนความเหมาะสมแบบแยกองค์ประกอบ ({result.options.length} ทางเลือก)
                          </h3>
                        </div>
                        <span className="text-xs text-slate-600">
                          สัดส่วนคะแนน: เพื่อนบ้าน 40% • เพื่อนร่วมห้อง 20% • ระยะทาง 25% • ความต้องการ 15%
                        </span>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-xs sm:text-sm text-left border-collapse">
                          <thead>
                            <tr className="border-b border-slate-200 text-slate-600">
                              <th className="py-2 pr-3 font-semibold">องค์ประกอบคะแนน</th>
                              {result.options.map((opt) => (
                                <th key={opt.unitId} className="py-2 px-3 font-bold text-slate-900">
                                  {opt.unitId} ({opt.highlightBadge})
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            <tr>
                              <td className="py-2 pr-3 text-slate-700">เพื่อนบ้านซ้าย–ขวา</td>
                              {result.options.map((opt) => (
                                <td key={opt.unitId} className="py-2 px-3 font-semibold tabular-nums">
                                  {opt.breakdown.neighborLeftRightPct !== null
                                    ? `${opt.breakdown.neighborLeftRightPct}%`
                                    : '-'}
                                </td>
                              ))}
                            </tr>
                            <tr>
                              <td className="py-2 pr-3 text-slate-700">เพื่อนบ้านบน–ล่าง (หอพัก)</td>
                              {result.options.map((opt) => (
                                <td key={opt.unitId} className="py-2 px-3 font-semibold tabular-nums">
                                  {opt.breakdown.neighborUpDownPct !== null
                                    ? `${opt.breakdown.neighborUpDownPct}%`
                                    : '- (บ้านเดี่ยว)'}
                                </td>
                              ))}
                            </tr>
                            <tr>
                              <td className="py-2 pr-3 text-slate-700">เพื่อนร่วมห้อง ({result.options[0]?.breakdown.roommateWeightPct || 20}%)</td>
                              {result.options.map((opt) => (
                                <td key={opt.unitId} className="py-2 px-3 font-semibold tabular-nums">
                                  {opt.breakdown.roommatePct !== null
                                    ? `${opt.breakdown.roommatePct}%`
                                    : 'เดี่ยว (100%)'}
                                </td>
                              ))}
                            </tr>
                            <tr>
                              <td className="py-2 pr-3 text-slate-700">ระยะไปโรงงาน (25%)</td>
                              {result.options.map((opt) => (
                                <td key={opt.unitId} className="py-2 px-3 font-semibold tabular-nums">
                                  {opt.breakdown.commuteScore} คะแนน ({opt.distanceMeters} ม.)
                                </td>
                              ))}
                            </tr>
                            <tr>
                              <td className="py-2 pr-3 text-slate-700">ตรงความต้องการ (15%)</td>
                              {result.options.map((opt) => (
                                <td key={opt.unitId} className="py-2 px-3 font-semibold tabular-nums">
                                  {opt.breakdown.preferenceScore} คะแนน
                                </td>
                              ))}
                            </tr>
                            <tr>
                              <td className="py-2 pr-3 text-slate-700">หักงานซ่อมทั่วไป</td>
                              {result.options.map((opt) => (
                                <td key={opt.unitId} className="py-2 px-3 font-semibold tabular-nums text-orange-800">
                                  -{opt.breakdown.maintenancePenalty}
                                </td>
                              ))}
                            </tr>
                            <tr className="bg-red-50/40">
                              <td className="py-2.5 pr-3 font-bold text-slate-900">คะแนนรวมสุทธิ</td>
                              {result.options.map((opt) => (
                                <td key={opt.unitId} className="py-2.5 px-3 font-bold text-[#c8102e] tabular-nums">
                                  {opt.overallScore} / 100
                                </td>
                              ))}
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </section>

                    {result.options.map((opt) => {
                      const isTop = opt.optionRank === 1;
                      return (
                        <article
                          key={`${opt.optionRank}-${opt.unitId}`}
                          className={`app-card p-5 space-y-4 ${isTop ? 'border-2 border-[#c8102e] bg-white' : ''}`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                    isTop
                                      ? 'bg-[#c8102e] text-white'
                                      : 'bg-slate-100 text-slate-800 border border-slate-300'
                                  }`}
                                >
                                  {opt.highlightBadge}
                                </span>
                                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                                  {opt.strategyLabel}
                                </h3>
                              </div>
                              <div className="text-sm text-slate-700">
                                <strong className="text-slate-900 text-base">{opt.unitId}</strong> • {opt.zone}
                              </div>
                            </div>
                            <div className="shrink-0">
                              <ProgressRing
                                value={opt.overallScore}
                                max={100}
                                size={74}
                                strokeWidth={7}
                                tone={isTop ? 'brand' : 'neutral'}
                                label={`คะแนนรวมของ ${opt.unitId}`}
                                centerLabel={`${opt.overallScore}`}
                                subLabel="/ 100"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                              <ProgressBar
                                value={opt.compatibilityPct}
                                max={100}
                                label="เพื่อนบ้าน"
                                valueLabel={`${opt.compatibilityPct}%`}
                                tone="success"
                                showHeader
                              />
                            </div>
                            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                              <ProgressBar
                                value={opt.breakdown.roommatePct !== null ? opt.breakdown.roommatePct : 100}
                                max={100}
                                label="เพื่อนร่วมห้อง"
                                valueLabel={
                                  opt.breakdown.roommatePct !== null ? `${opt.breakdown.roommatePct}%` : 'เดี่ยว 100%'
                                }
                                tone="neutral"
                                showHeader
                              />
                            </div>
                            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                              <ProgressBar
                                value={opt.breakdown.commuteScore}
                                max={100}
                                label={`ระยะ ${opt.distanceMeters} ม.`}
                                valueLabel={`${opt.breakdown.commuteScore} คะแนน`}
                                tone="brand"
                                showHeader
                              />
                            </div>
                            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                              <ProgressBar
                                value={opt.breakdown.preferenceScore}
                                max={100}
                                label="ความต้องการ"
                                valueLabel={`${opt.breakdown.preferenceScore} คะแนน`}
                                tone="neutral"
                                showHeader
                              />
                            </div>
                          </div>

                          <ul className="space-y-1 text-sm text-slate-700 list-disc pl-5">
                            {opt.explanations.map((line, i) => (
                              <li key={i}>{line}</li>
                            ))}
                          </ul>

                          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
                            <button
                              type="button"
                              onClick={() =>
                                navigate(
                                  `/admin/map?unit=${encodeURIComponent(opt.unitId)}&highlight=${encodeURIComponent(opt.unitId)}&returnReq=${encodeURIComponent(selectedReq.id)}`
                                )
                              }
                              className="btn-secondary text-sm"
                            >
                              <MapPin className="w-4 h-4" aria-hidden="true" />
                              <span>ดู {opt.unitId} บนแผนผัง</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openConfirmModal(opt)}
                              className={isTop ? 'btn-primary text-sm' : 'btn-dark text-sm'}
                            >
                              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                              <span>เลือกและยืนยันจัดสรร {opt.unitId}</span>
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <section
                    role="alert"
                    className="rounded-2xl p-5 border-2 border-orange-300 bg-orange-50/70 space-y-3"
                  >
                    <div className="flex items-center gap-2.5 font-bold text-orange-950 text-base">
                      <AlertTriangle className="w-5 h-5 text-orange-700 shrink-0" aria-hidden="true" />
                      <span>ตอนนี้ยังไม่มีห้องว่างที่ผ่านเงื่อนไขทั้งหมด</span>
                    </div>
                    <ul className="list-disc pl-6 space-y-1 text-sm text-orange-950 font-medium">
                      {result.reasons.map((reason, idx) => (
                        <li key={idx}>{reason}</li>
                      ))}
                    </ul>
                    <div className="flex flex-wrap gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => navigate('/admin/registry?tab=quotas')}
                        className="btn-primary text-sm"
                      >
                        ตรวจโควตาแผนก
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/admin/map')}
                        className="btn-secondary text-sm"
                      >
                        เปิดแผนผัง
                      </button>
                    </div>
                  </section>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Confirmation Transaction Modal (Concurrency Lock Check preserved) */}
      <AccessibleModal
        open={Boolean(confirmOption && selectedReq)}
        onClose={() => setConfirmOption(null)}
        title={`ยืนยันจัดสรร — ${confirmOption?.unitId || ''}`}
        footer={
          <>
            <button type="button" onClick={() => setConfirmOption(null)} className="btn-secondary text-sm">
              ยกเลิก
            </button>
            <button type="button" onClick={handleExecuteConfirm} className="btn-primary text-sm">
              ยืนยันบันทึกการจัดสรร
            </button>
          </>
        }
      >
        {confirmOption && selectedReq && (
          <div className="space-y-4 text-sm">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div>
                <span className="text-slate-600">ผู้เข้าพัก:</span>{' '}
                <strong className="text-slate-900">
                  {selectedReq.applicantName} ({selectedReq.employeeId})
                </strong>
              </div>
              <div>
                <span className="text-slate-600">หน่วยที่เลือก:</span>{' '}
                <strong className="text-[#c8102e]">
                  {confirmOption.unitId} — {confirmOption.zone}
                </strong>
              </div>
              <div>
                <span className="text-slate-600">โควตาต้นทาง:</span>{' '}
                <strong className="text-slate-900">{DEPT_LABELS[selectedReq.originDepartment]}</strong>
              </div>
            </div>

            <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-white cursor-pointer min-h-[44px]">
              <input
                type="checkbox"
                checked={simulateConflict}
                onChange={(e) => {
                  setSimulateConflict(e.target.checked);
                  setConfirmError(null);
                }}
                className="w-4 h-4 accent-[#c8102e]"
              />
              <span className="text-xs sm:text-sm font-medium text-slate-800">
                จำลองเหตุการณ์กดจองห้องชนกันพร้อมกันหลายคน
              </span>
            </label>

            {confirmError && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-orange-50 border border-orange-300 text-orange-950 font-medium"
              >
                {confirmError}
              </div>
            )}
          </div>
        )}
      </AccessibleModal>

      {/* Reject Housing Request Modal */}
      <AccessibleModal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={`ไม่อนุมัติคำร้อง — ${rejectTarget?.id || ''}`}
        footer={
          <>
            <button type="button" onClick={() => setRejectTarget(null)} className="btn-secondary text-sm">
              ยกเลิก
            </button>
            <button type="button" onClick={handleConfirmReject} className="btn-primary text-sm">
              ยืนยันไม่อนุมัติ
            </button>
          </>
        }
      >
        {rejectTarget && (
          <div className="space-y-3 text-sm">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="font-bold text-slate-900">
                {rejectTarget.applicantName} ({rejectTarget.employeeId})
              </div>
              <div className="text-xs text-slate-600 mt-0.5">{rejectTarget.reason}</div>
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-700">เหตุผลที่ไม่อนุมัติ *</span>
              <textarea
                rows={3}
                className="input-control"
                value={rejectReason}
                onChange={(e) => {
                  setRejectReason(e.target.value);
                  setRejectError('');
                }}
                placeholder="ระบุเหตุผลชัดเจน เช่น เกินสิทธิ์ตำแหน่ง หรือโควตาแผนกเต็ม"
              />
            </label>
            {rejectError && (
              <div role="alert" className="text-xs font-bold text-[#991b1b] bg-red-50 border border-red-200 p-2.5 rounded-xl">
                {rejectError}
              </div>
            )}
          </div>
        )}
      </AccessibleModal>

      {/* ยืนยันส่งเข้าคิวจัดห้องว่าง */}
      <AccessibleModal
        open={Boolean(queueConfirmReq)}
        onClose={() => setQueueConfirmReq(null)}
        title={`ยืนยันส่งเข้าคิวจัดห้องว่าง — ${queueConfirmReq?.id || ''}`}
        footer={
          <>
            <button type="button" onClick={() => setQueueConfirmReq(null)} className="btn-secondary text-sm">
              ยกเลิก
            </button>
            <button type="button" onClick={handleConfirmSendToQueue} className="btn-primary text-sm">
              ยืนยันส่งเข้าคิวจัดห้อง
            </button>
          </>
        }
      >
        {queueConfirmReq && (
          <div className="space-y-3 text-sm text-slate-800">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <div className="font-bold text-slate-900">
                {queueConfirmReq.applicantName} ({queueConfirmReq.employeeId})
              </div>
              <div className="text-xs text-slate-700">
                {HOUSING_REQ_TYPE_META[queueConfirmReq.requestType].label} • {DEPT_LABELS[queueConfirmReq.originDepartment]} •{' '}
                {queueConfirmReq.requestedType === 'HOUSE' ? 'บ้านเดี่ยว' : 'ห้องหอพัก'} ({queueConfirmReq.householdSize} คน)
              </div>
              <div className="text-xs text-slate-600 mt-1">เหตุผล: {queueConfirmReq.reason}</div>
            </div>
            <p className="text-xs text-slate-600">
              {queueConfirmReq.requestType === 'TRANSFER'
                ? 'คำร้องขอย้ายห้องจะได้สิทธิ์พิจารณาลำดับที่ 1 ก่อนคนเข้าพักใหม่'
                : 'ระบบจะนำคำร้องเข้าคิวจัดห้องและคำนวณห้องที่เหมาะสมให้ทันที'}
            </p>
          </div>
        )}
      </AccessibleModal>

      {/* Confirm Approve Renewal Modal */}
      <AccessibleModal
        open={Boolean(renewalConfirmReq)}
        onClose={() => setRenewalConfirmReq(null)}
        title={`ยืนยันอนุมัติพักต่อ (+1 ปี) — ${renewalConfirmReq?.id || ''}`}
        footer={
          <>
            <button type="button" onClick={() => setRenewalConfirmReq(null)} className="btn-secondary text-sm">
              ยกเลิก
            </button>
            <button type="submit" form="approve-renewal-form" className="btn-primary text-sm">
              ยืนยันอนุมัติพักต่อ
            </button>
          </>
        }
      >
        {renewalConfirmReq && (
          <form id="approve-renewal-form" onSubmit={handleConfirmApproveRenewal} className="space-y-3 text-sm">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <div className="font-bold text-slate-900">
                {renewalConfirmReq.applicantName} ({renewalConfirmReq.employeeId})
              </div>
              <div className="text-xs text-slate-700">
                ห้องเดิม {renewalConfirmReq.currentUnitId || '-'} • {SHIFT_LABELS[renewalConfirmReq.shift]} •{' '}
                {renewalConfirmReq.householdSize} คน
              </div>
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-700">บันทึกผลการอนุมัติ</span>
              <textarea
                rows={2}
                className="input-control"
                value={renewalConfirmNote}
                onChange={(e) => setRenewalConfirmNote(e.target.value)}
              />
            </label>
          </form>
        )}
      </AccessibleModal>

      {/* ยื่นคำร้องแทนพนักงาน */}
      <AccessibleModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="ยื่นคำร้องเรื่องที่พักแทนพนักงาน"
        maxWidthClass="max-w-2xl"
        footer={
          <>
            <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary text-sm">
              ยกเลิก
            </button>
            <button type="submit" form="admin-housing-req-form" className="btn-primary text-sm">
              บันทึกคำร้อง
            </button>
          </>
        }
      >
        <form id="admin-housing-req-form" onSubmit={handleSubmitAdminRequest} className="space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-700">ประเภทคำร้อง</span>
              <select
                className="input-control"
                value={formReqType}
                onChange={(e) => {
                  const t = e.target.value as HousingRequestType;
                  setFormReqType(t);
                  setFormError('');
                }}
              >
                <option value="NEW">ขอเข้าพักใหม่</option>
                <option value="TRANSFER">ขอย้ายห้อง / เปลี่ยนบ้านพัก</option>
                <option value="RENEWAL">ยืนยันการพักต่อประจำปี</option>
              </select>
            </label>

            {formReqType !== 'NEW' && (
              <label className="block space-y-1">
                <span className="text-xs font-bold text-slate-700">เลือกผู้พักปัจจุบันเพื่อดึงข้อมูล</span>
                <select
                  className="input-control"
                  value={formHouseholdId}
                  onChange={(e) => handlePickExistingResident(e.target.value)}
                >
                  <option value="">-- เลือกผู้พัก --</option>
                  {data.households.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.unitId} • {h.residentName} ({h.employeeId})
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-700">ชื่อ–สกุลพนักงาน *</span>
              <input
                type="text"
                className="input-control"
                value={formApplicantName}
                onChange={(e) => setFormApplicantName(e.target.value)}
                required
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-700">รหัสพนักงาน *</span>
              <input
                type="text"
                className="input-control"
                value={formEmpId}
                onChange={(e) => setFormEmpId(e.target.value)}
                required
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-700">เพศ</span>
              <select
                className="input-control"
                value={formGender}
                onChange={(e) => setFormGender(e.target.value as Gender)}
              >
                <option value="MALE">ชาย</option>
                <option value="FEMALE">หญิง</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-700">ระดับตำแหน่ง</span>
              <select
                className="input-control"
                value={formPosition}
                onChange={(e) => setFormPosition(e.target.value as PositionLevel)}
              >
                <option value="OPERATOR">พนักงานปฏิบัติการ</option>
                <option value="SUPERVISOR">หัวหน้างาน</option>
                <option value="ENGINEER">วิศวกร / เจ้าหน้าที่อาวุโส</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-700">แผนกต้นทาง</span>
              <select className="input-control" value={formDept} onChange={(e) => setFormDept(e.target.value)}>
                {data.departments.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-700">กะการทำงาน</span>
              <select
                className="input-control"
                value={formShift}
                onChange={(e) => setFormShift(e.target.value as ShiftType)}
              >
                {Object.entries(SHIFT_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-700">ประเภทที่พักที่ขอ</span>
              <select
                className="input-control"
                value={formRequestedType}
                onChange={(e) => setFormRequestedType(e.target.value as UnitType)}
              >
                <option value="DORM">ห้องพักหอพัก</option>
                <option value="HOUSE">บ้านพักเดี่ยว</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-700">จำนวนผู้พัก (คน)</span>
              <input
                type="number"
                min={1}
                max={6}
                className="input-control"
                value={formSize}
                onChange={(e) => setFormSize(Number(e.target.value) || 1)}
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-5">
            <label className="inline-flex items-center gap-2 min-h-[44px] cursor-pointer">
              <input
                type="checkbox"
                className="w-4 h-4 accent-[#c8102e]"
                checked={formChildren}
                onChange={(e) => setFormChildren(e.target.checked)}
              />
              มีบุตร / เด็กเล็ก
            </label>
            <label className="inline-flex items-center gap-2 min-h-[44px] cursor-pointer">
              <input
                type="checkbox"
                className="w-4 h-4 accent-[#c8102e]"
                checked={formPets}
                onChange={(e) => setFormPets(e.target.checked)}
              />
              มีสัตว์เลี้ยง
            </label>
            {formReqType !== 'RENEWAL' && (
              <label className="inline-flex items-center gap-2 min-h-[44px] cursor-pointer font-semibold text-[#991b1b]">
                <input
                  type="checkbox"
                  className="w-4 h-4 accent-[#c8102e]"
                  checked={formAutoQueue}
                  onChange={(e) => setFormAutoQueue(e.target.checked)}
                />
                ส่งเข้าคิวจัดห้องว่างทันที
              </label>
            )}
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-bold text-slate-700">เหตุผลและรายละเอียดความต้องการ *</span>
            <textarea
              rows={2}
              className="input-control"
              value={formReason}
              onChange={(e) => setFormReason(e.target.value)}
              placeholder="ระบุเหตุผลการขอเข้าพัก / ย้ายห้อง / พักต่อ"
            />
          </label>

          {formError && (
            <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-[#991b1b]">
              {formError}
            </div>
          )}
        </form>
      </AccessibleModal>
    </div>
  );
};
