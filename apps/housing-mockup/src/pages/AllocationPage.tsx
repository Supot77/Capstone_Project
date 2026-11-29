import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  MapPin,
  Scale,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Users
} from 'lucide-react';
import { buildAllocationOptions, computeDepartmentUsage } from '../domain/housingRules';
import { DEPT_LABELS, SHIFT_LABELS, formatThaiDate } from '../domain/formatters';
import type { AllocationOption, AllocationResult } from '../domain/types';
import { useHousing } from '../context/HousingContext';
import { AccessibleModal } from '../components/AccessibleModal';
import { FilterChipsBar, type ActiveFilterChip } from '../components/FilterChipsBar';

export const AllocationPage: React.FC = () => {
  const { data, confirmAllocation, showToast } = useHousing();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const paramReq = searchParams.get('req');
  const [selectedReqId, setSelectedReqId] = useState<string>(paramReq || '');
  const [result, setResult] = useState<AllocationResult | null>(null);
  const [lastAllocated, setLastAllocated] = useState<{ unitId: string; applicantName: string } | null>(null);
  const [highlightWorkspace, setHighlightWorkspace] = useState(false);

  // Full queue filters
  const [searchText, setSearchText] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'HOUSE' | 'DORM'>('ALL');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [shiftFilter, setShiftFilter] = useState('ALL');
  const [clusterFilter, setClusterFilter] = useState('ALL');
  const [quotaFilter, setQuotaFilter] = useState<'ALL' | 'AVAILABLE' | 'FULL'>('ALL');
  const [specialFilter, setSpecialFilter] = useState<'ALL' | 'CHILDREN' | 'PETS'>('ALL');
  const [genderFilter, setGenderFilter] = useState<'ALL' | 'MALE' | 'FEMALE'>('ALL');
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Confirm modal state
  const [confirmOption, setConfirmOption] = useState<AllocationOption | null>(null);
  const [simulateConflict, setSimulateConflict] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const workspaceRef = useRef<HTMLDivElement>(null);

  const usageMap = useMemo(() => {
    if (!data) return {};
    return computeDepartmentUsage(data.units, data.households, data.departments);
  }, [data]);

  const clustersById = useMemo(() => {
    const m = new Map<string, NonNullable<typeof data>['clusters'][number]>();
    for (const c of data?.clusters ?? []) m.set(c.id, c);
    return m;
  }, [data]);

  const isReqQuotaFull = (req: NonNullable<typeof data>['pendingRequests'][number]): boolean => {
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
    usageMap
  ]);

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
      compatibilityMatrix: data.compatibilityMatrix
    });
    setResult(computed);
  }, [data, selectedReq]);

  if (!data) return null;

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

  const selectedDeptQuota = selectedReq
    ? data.departments.find((d) => d.code === selectedReq.originDepartment)
    : undefined;
  const selectedDeptUsage = selectedReq ? usageMap[selectedReq.originDepartment] : undefined;
  const isQuotaFull = Boolean(selectedReq && isReqQuotaFull(selectedReq));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">จัดสรรที่พัก (3 ทางเลือก)</h1>
      </div>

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

      {data.pendingRequests.length === 0 ? (
        <section className="app-card p-8 text-center space-y-3">
          <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" aria-hidden="true" />
          <h2 className="text-xl font-bold text-slate-900">จัดสรรคำขอครบทุกรายการแล้ว</h2>
          <div className="flex justify-center gap-3 pt-2">
            <button type="button" onClick={() => navigate('/admin/map')} className="btn-primary text-sm">
              เปิดแผนผัง 3 มิติ
            </button>
            <button type="button" onClick={() => navigate('/admin/registry')} className="btn-secondary text-sm">
              ทะเบียนและโควตา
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
                  aria-label="กรองกลุ่มไลฟ์สไตล์"
                  value={clusterFilter}
                  onChange={(e) => setClusterFilter(e.target.value)}
                  className="input-control text-sm"
                >
                  <option value="ALL">ทุกกลุ่มไลฟ์สไตล์</option>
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

          {/* Right Workspace */}
          <div ref={workspaceRef} className="lg:col-span-8 space-y-4">
            {selectedReq && (
              <>
                <section
                  className={`app-card p-5 space-y-4 border-l-4 border-l-[#c8102e] transition-shadow ${
                    highlightWorkspace ? 'target-highlight' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-[#c8102e]">
                        {selectedReq.id} • ยื่น {formatThaiDate(selectedReq.submittedAt)}
                      </div>
                      <h2 className="text-xl font-bold text-slate-900 mt-0.5">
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
                      <dt className="text-xs text-slate-600">ประเภท / สมาชิก</dt>
                      <dd className="font-bold text-slate-900 mt-0.5">
                        {selectedReq.requestedType === 'HOUSE' ? 'บ้านพักเดี่ยว' : 'ห้องหอพัก'} •{' '}
                        {selectedReq.householdSize} คน ({selectedReq.gender === 'MALE' ? 'ชาย' : 'หญิง'})
                      </dd>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <dt className="text-xs text-slate-600">กะงาน</dt>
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
                      <strong>ความต้องการ:</strong> {selectedReq.preference}
                    </div>
                  )}
                </section>

                {result?.feasible && result.fairnessSummary && (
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

                {result?.feasible ? (
                  <div className="space-y-4">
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
                            <div className="text-right shrink-0">
                              <div className="text-xs text-slate-600">คะแนนรวม</div>
                              <div className="text-2xl font-bold text-[#c8102e] tabular-nums">
                                {opt.overallScore} / 100
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-sm">
                            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200">
                              <span className="text-slate-600">เข้ากันได้เพื่อนบ้าน</span>
                              <strong className="text-emerald-800 tabular-nums">{opt.compatibilityPct}%</strong>
                            </div>
                            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200">
                              <span className="text-slate-600">ระยะไปโรงงาน</span>
                              <strong className="text-slate-900 tabular-nums">{opt.distanceMeters} ม.</strong>
                            </div>
                            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200">
                              <span className="text-slate-600">กระทบผู้พักเดิม</span>
                              <strong className="text-slate-900 tabular-nums">{opt.relocationCount} ราย</strong>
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
                      <span>ไม่พบหน่วยพักที่ผ่านเงื่อนไขทั้งหมด</span>
                    </div>
                    <ul className="list-disc pl-6 space-y-1 text-sm text-orange-950 font-medium">
                      {(result?.reasons ?? []).map((reason, idx) => (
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

      {/* Confirmation Transaction Modal */}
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
                ทดสอบกรณีจองซ้อนพร้อมกัน (Race Conflict)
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
    </div>
  );
};
