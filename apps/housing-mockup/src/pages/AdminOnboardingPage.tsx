import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, CheckCircle2, ChevronDown, ChevronUp, Plus, Sparkles } from 'lucide-react';
import { useHousing } from '../context/HousingContext';
import { computeDepartmentUsage } from '../domain/housingRules';
import { ensureOnboardingCases, getCaseStageMeta, type StepNum } from '../domain/onboardingWorkflow';
import { formatThaiDate } from '../domain/formatters';
import type { Gender, OnboardingCase, PositionLevel, ShiftType, UnitType } from '../domain/types';
import { AccessibleModal } from '../components/AccessibleModal';
import {
  CaseMiniProgress,
  CasePipelineBar,
  CaseStraightTimeline
} from '../components/CaseProgressTracker';

type AdminOnboardingTab = 'quota' | 'handover' | 'all';

export const AdminOnboardingPage: React.FC = () => {
  const {
    data,
    referenceDate,
    recordApprovedRight,
    proposeSpecialModel,
    completeHandoverCheckIn,
    showToast
  } = useHousing();
  const navigate = useNavigate();

  const [tab, setTab] = useState<AdminOnboardingTab>('quota');
  const [selectedStep, setSelectedStep] = useState<StepNum | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Offline approval (Step 1) modal
  const [newOpen, setNewOpen] = useState(false);
  const [nName, setNName] = useState('');
  const [nEmpId, setNEmpId] = useState('');
  const [nGender, setNGender] = useState<Gender>('MALE');
  const [nPos, setNPos] = useState<PositionLevel>('OPERATOR');
  const [nDept, setNDept] = useState('PROD');
  const [nShift, setNShift] = useState<ShiftType>('DAY');
  const [nSize, setNSize] = useState(1);
  const [nType, setNType] = useState<UnitType>('DORM');
  const [nChildren, setNChildren] = useState(false);
  const [nPets, setNPets] = useState(false);
  const [nRef, setNRef] = useState('MTG-2569-11-');
  const [nError, setNError] = useState('');

  // Special model modal (Step 3)
  const [specialTarget, setSpecialTarget] = useState<OnboardingCase | null>(null);
  const [sUnitId, setSUnitId] = useState('');
  const [sLabel, setSLabel] = useState('บ้านพักครอบครัว (โควตาเสริมเฉพาะกิจ)');
  const [sSlots, setSSlots] = useState(1);
  const [sPeriod, setSPeriod] = useState('12 เดือน');
  const [sReason, setSReason] = useState('');
  const [sError, setSError] = useState('');

  // Handover modal (Step 8)
  const [handoverTarget, setHandoverTarget] = useState<OnboardingCase | null>(null);
  const [hDate, setHDate] = useState(referenceDate);
  const [hNote, setHNote] = useState('ตรวจรับเรียบร้อย');

  const usageMap = useMemo(() => {
    if (!data) return {};
    return computeDepartmentUsage(data.units, data.households, data.departments);
  }, [data]);

  const cases = useMemo(() => {
    if (!data) return [];
    return ensureOnboardingCases(data.onboardingCases);
  }, [data]);

  const quotaQueue = useMemo(() => cases.filter((c) => c.stage === 'STEP2_QUOTA_CHECK'), [cases]);
  const allFiltered = useMemo(() => {
    if (selectedStep === null) return cases;
    return cases.filter(
      (c) => c.stage !== 'COMPLETED_OCCUPIED' && getCaseStageMeta(c.stage).stepNumber === selectedStep
    );
  }, [cases, selectedStep]);
  const handoverQueue = useMemo(() => cases.filter((c) => c.stage === 'STEP8_READY_HANDOVER'), [cases]);
  const vacantUnits = useMemo(
    () => (data?.units ?? []).filter((u) => u.occupancyStatus === 'VACANT' && u.maintenanceStatus !== 'MAJOR_REPAIR'),
    [data]
  );

  if (!data) return null;

  const handleCreateCase = (e: React.FormEvent) => {
    e.preventDefault();
    setNError('');
    const res = recordApprovedRight({
      applicantName: nName,
      employeeId: nEmpId,
      gender: nGender,
      positionLevel: nPos,
      departmentCode: nDept,
      shift: nShift,
      householdSize: nSize,
      hasYoungChildren: nChildren,
      hasPets: nPets,
      requestedType: nType,
      offlineApprovalRef: nRef
    });
    if (!res.ok) {
      setNError(res.error);
      return;
    }
    setNewOpen(false);
    setNName('');
    setNEmpId('');
    setTab('quota');
    showToast(`บันทึกเคส ${res.caseItem.id} เรียบร้อย`, 'success');
  };

  const handleSubmitSpecialModel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!specialTarget) return;
    setSError('');
    const res = proposeSpecialModel(specialTarget.id, {
      unitId: sUnitId || undefined,
      housingModelLabel: sLabel,
      extraSlots: sSlots,
      reason: sReason,
      effectivePeriod: sPeriod
    });
    if (!res.ok) {
      setSError(res.error);
      return;
    }
    setSpecialTarget(null);
    setSReason('');
    showToast(`ส่งโมเดลพิเศษให้หัวหน้า HR (${specialTarget.id})`, 'success');
  };

  const handleConfirmHandover = (e: React.FormEvent) => {
    e.preventDefault();
    if (!handoverTarget) return;
    const res = completeHandoverCheckIn(handoverTarget.id, hDate, hNote);
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    setHandoverTarget(null);
    showToast(`ส่งมอบห้อง ${res.unitId} และบันทึกวันเข้าอยู่แล้ว`, 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">เตรียมเข้าพักและส่งมอบ</h1>
        <button type="button" onClick={() => setNewOpen(true)} className="btn-primary text-sm">
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>บันทึกมติรับสิทธิ์</span>
        </button>
      </div>

      <CasePipelineBar
        cases={cases}
        role="ADMIN"
        selectedStep={selectedStep}
        onSelectStep={(step) => {
          setSelectedStep(step);
          if (step !== null) setTab('all');
        }}
      />

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="แท็บเตรียมเข้าพัก">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'quota'}
          onClick={() => setTab('quota')}
          className={`tab-pill ${tab === 'quota' ? 'is-active' : ''}`}
        >
          <span>ตรวจโควตา ({quotaQueue.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'handover'}
          onClick={() => setTab('handover')}
          className={`tab-pill ${tab === 'handover' ? 'is-active' : ''}`}
        >
          <span>รอตรวจรับส่งมอบ ({handoverQueue.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'all'}
          onClick={() => setTab('all')}
          className={`tab-pill ${tab === 'all' ? 'is-active' : ''}`}
        >
          <span>ทั้งหมด ({cases.length})</span>
        </button>
      </div>

      {tab === 'quota' && (
        <div className="space-y-3">
          {quotaQueue.length === 0 ? (
            <div className="app-card p-8 text-center text-sm font-semibold text-slate-600">
              ไม่มีเคสรอตรวจโควตา
            </div>
          ) : (
            quotaQueue.map((item) => {
              const dq = data.departments.find((d) => d.code === item.departmentCode);
              const du = usageMap[item.departmentCode];
              const used = item.requestedType === 'HOUSE' ? du?.usedHouses ?? 0 : du?.usedDormRooms ?? 0;
              const quota = item.requestedType === 'HOUSE' ? dq?.houseQuota ?? 0 : dq?.dormQuota ?? 0;
              const isFull = used >= quota;
              const isOpen = expandedId === item.id;
              return (
                <article key={item.id} className="app-card p-5 space-y-3">
                  <div
                    onClick={() => setExpandedId(isOpen ? null : item.id)}
                    className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 cursor-pointer"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpandedId(isOpen ? null : item.id);
                          }}
                          className="inline-flex items-center gap-1 font-bold text-slate-900 hover:text-[#c8102e] cursor-pointer"
                        >
                          {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          <span>{item.id}</span>
                        </button>
                        <span className="font-bold text-slate-900">{item.applicantName}</span>
                        <span className="text-xs text-slate-600">{item.employeeId}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-bold border ${
                            isFull
                              ? 'bg-red-50 text-[#991b1b] border-red-200'
                              : 'bg-emerald-50 text-emerald-900 border-emerald-200'
                          }`}
                        >
                          โควตา {used}/{quota} {isFull ? '(เต็ม)' : '(ว่าง)'}
                        </span>
                        <CaseMiniProgress item={item} compact />
                        {item.specialModel?.decisionStatus === 'APPROVED' && (
                          <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-700 text-white">
                            อนุมัติโมเดลพิเศษแล้ว
                          </span>
                        )}
                        {item.specialModel?.decisionStatus === 'REVISION_REQUIRED' && (
                          <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-orange-100 text-orange-950 border border-orange-300">
                            ส่งกลับ: {item.specialModel.decisionNote}
                          </span>
                        )}
                        {item.roomApproval?.decisionStatus === 'REVISION_REQUIRED' && (
                          <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-orange-100 text-orange-950 border border-orange-300">
                            เลือกห้องใหม่: {item.roomApproval.decisionNote}
                          </span>
                        )}
                      </div>
                      <div className="text-sm text-slate-700">
                        {item.departmentName} • {item.requestedType === 'HOUSE' ? 'บ้านพักเดี่ยว' : 'ห้องหอพัก'} ({item.householdSize} คน)
                        {item.offlineApprovalRef ? ` • มติ ${item.offlineApprovalRef}` : ''}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                      {isFull && item.specialModel?.decisionStatus !== 'APPROVED' && (
                        <button
                          type="button"
                          onClick={() => {
                            setSpecialTarget(item);
                            setSUnitId(item.proposedUnitId || vacantUnits.find((u) => u.type === item.requestedType)?.id || '');
                            setSReason('');
                            setSError('');
                          }}
                          className="btn-secondary text-sm border-amber-300 bg-amber-50 text-amber-950"
                        >
                          <span>เสนอโมเดลพิเศษ</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          navigate(
                            item.pendingRequestId
                              ? `/admin/allocation?tab=matching&req=${encodeURIComponent(item.pendingRequestId)}`
                              : '/admin/allocation?tab=matching'
                          )
                        }
                        className="btn-primary text-sm"
                      >
                        <Sparkles className="w-4 h-4" aria-hidden="true" />
                        <span>เลือกห้อง AI</span>
                      </button>
                    </div>
                  </div>
                  {isOpen && (
                    <div className="pt-3 border-t border-slate-200">
                      <CaseStraightTimeline item={item} role="ADMIN" />
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {tab === 'handover' && (
        <div className="space-y-3">
          {handoverQueue.length === 0 ? (
            <div className="app-card p-8 text-center text-sm font-semibold text-slate-600">
              ไม่มีห้องรอตรวจรับส่งมอบ
            </div>
          ) : (
            handoverQueue.map((item) => {
              const isOpen = expandedId === item.id;
              return (
                <article key={item.id} className="app-card p-5 space-y-3">
                  <div
                    onClick={() => setExpandedId(isOpen ? null : item.id)}
                    className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 cursor-pointer"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpandedId(isOpen ? null : item.id);
                          }}
                          className="inline-flex items-center gap-1 font-bold text-slate-900 hover:text-[#c8102e] cursor-pointer"
                        >
                          {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          <span className="text-lg">{item.proposedUnitId}</span>
                        </button>
                        <span className="font-bold text-slate-900">{item.applicantName}</span>
                        <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-950 border border-emerald-300">
                          ซ่อมเสร็จ 100%
                        </span>
                        <CaseMiniProgress item={item} compact />
                      </div>
                      <div className="text-sm text-slate-700">
                        {item.departmentName} • ค่าซ่อมจริง{' '}
                        {(item.repair?.actualCostThb ?? 0).toLocaleString('th-TH')} ฿ • เสร็จเมื่อ{' '}
                        {formatThaiDate(item.repair?.completedAt)}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                      {item.proposedUnitId && (
                        <button
                          type="button"
                          onClick={() => navigate(`/admin/map?unit=${encodeURIComponent(item.proposedUnitId!)}`)}
                          className="btn-secondary text-sm"
                        >
                          <Box className="w-4 h-4" aria-hidden="true" />
                          <span>ผัง 3 มิติ</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setHandoverTarget(item);
                          setHDate(referenceDate);
                          setHNote('ตรวจรับเรียบร้อย');
                        }}
                        className="btn-primary text-sm"
                      >
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        <span>ตรวจรับและบันทึกวันเข้าอยู่</span>
                      </button>
                    </div>
                  </div>
                  {isOpen && (
                    <div className="pt-3 border-t border-slate-200">
                      <CaseStraightTimeline item={item} role="ADMIN" />
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {tab === 'all' && (
        <section className="app-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
                  <th className="py-3 px-4">เคส</th>
                  <th className="py-3 px-4">พนักงาน</th>
                  <th className="py-3 px-4">แผนก</th>
                  <th className="py-3 px-4">ห้อง</th>
                  <th className="py-3 px-4">สถานะ</th>
                  <th className="py-3 px-4">ความคืบหน้า</th>
                  <th className="py-3 px-4">ผู้ดำเนินการถัดไป</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allFiltered.map((item) => {
                  const meta = getCaseStageMeta(item.stage);
                  const isOpen = expandedId === item.id;
                  return (
                    <React.Fragment key={item.id}>
                      <tr
                        onClick={() => setExpandedId(isOpen ? null : item.id)}
                        className={`cursor-pointer transition-colors ${isOpen ? 'bg-red-50/30' : 'hover:bg-slate-50/80'}`}
                      >
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedId(isOpen ? null : item.id);
                            }}
                            className="inline-flex items-center gap-1 font-bold text-slate-900 hover:text-[#c8102e] cursor-pointer"
                          >
                            {isOpen ? <ChevronUp className="w-4 h-4 text-[#c8102e]" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
                            <span>{item.id}</span>
                          </button>
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-900">{item.applicantName}</td>
                        <td className="py-3 px-4 text-slate-700">{item.departmentName}</td>
                        <td className="py-3 px-4 font-bold text-slate-900">{item.proposedUnitId || '—'}</td>
                        <td className="py-3 px-4">
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${meta.badgeClass}`}>
                            {meta.label}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <CaseMiniProgress item={item} compact />
                        </td>
                        <td className="py-3 px-4 text-slate-700">{meta.nextActorLabel}</td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-slate-50/90">
                          <td colSpan={7} className="px-4 sm:px-6 py-4 border-t border-slate-200/80">
                            <CaseStraightTimeline item={item} role="ADMIN" />
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Modal: Record Offline Approved Right */}
      <AccessibleModal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="บันทึกมติรับสิทธิ์ (นอกระบบ)"
        footer={
          <>
            <button type="button" onClick={() => setNewOpen(false)} className="btn-secondary text-sm">
              ยกเลิก
            </button>
            <button type="submit" form="record-right-form" className="btn-primary text-sm">
              บันทึก
            </button>
          </>
        }
      >
        <form id="record-right-form" onSubmit={handleCreateCase} className="space-y-3 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-700">ชื่อ-นามสกุล</span>
              <input className="input-control" value={nName} onChange={(e) => setNName(e.target.value)} required />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-700">รหัสพนักงาน</span>
              <input className="input-control" placeholder="SCG-TS-1701" value={nEmpId} onChange={(e) => setNEmpId(e.target.value)} required />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-700">แผนก</span>
              <select className="input-control" value={nDept} onChange={(e) => setNDept(e.target.value)}>
                {data.departments.map((d) => (
                  <option key={d.code} value={d.code}>{d.name}</option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-700">ประเภทที่พัก</span>
              <select className="input-control" value={nType} onChange={(e) => setNType(e.target.value as UnitType)}>
                <option value="DORM">ห้องหอพัก</option>
                <option value="HOUSE">บ้านพักเดี่ยว</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-700">เพศ</span>
              <select className="input-control" value={nGender} onChange={(e) => setNGender(e.target.value as Gender)}>
                <option value="MALE">ชาย</option>
                <option value="FEMALE">หญิง</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-700">ระดับตำแหน่ง</span>
              <select className="input-control" value={nPos} onChange={(e) => setNPos(e.target.value as PositionLevel)}>
                <option value="OPERATOR">ปฏิบัติการ</option>
                <option value="SUPERVISOR">หัวหน้างาน</option>
                <option value="ENGINEER">วิศวกร</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-700">กะงาน</span>
              <select className="input-control" value={nShift} onChange={(e) => setNShift(e.target.value as ShiftType)}>
                <option value="DAY">กะเช้า</option>
                <option value="NIGHT">กะดึก</option>
                <option value="ROTATING">กะหมุนเวียน</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-700">จำนวนสมาชิก</span>
              <input type="number" min={1} max={6} className="input-control" value={nSize} onChange={(e) => setNSize(Number(e.target.value) || 1)} />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-bold text-slate-700">เลขอ้างอิงมติที่ประชุม</span>
            <input className="input-control" value={nRef} onChange={(e) => setNRef(e.target.value)} required />
          </label>
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input type="checkbox" checked={nChildren} onChange={(e) => setNChildren(e.target.checked)} className="w-4 h-4 accent-[#c8102e]" />
              <span>มีเด็กเล็ก</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input type="checkbox" checked={nPets} onChange={(e) => setNPets(e.target.checked)} className="w-4 h-4 accent-[#c8102e]" />
              <span>มีสัตว์เลี้ยง</span>
            </label>
          </div>
          {nError && <div role="alert" className="text-xs font-bold text-[#991b1b] bg-red-50 border border-red-200 p-2.5 rounded-xl">{nError}</div>}
        </form>
      </AccessibleModal>

      {/* Modal: Propose Special Model (Step 3) */}
      <AccessibleModal
        open={Boolean(specialTarget)}
        onClose={() => setSpecialTarget(null)}
        title={`เสนอโมเดลพิเศษ — ${specialTarget?.id || ''}`}
        footer={
          <>
            <button type="button" onClick={() => setSpecialTarget(null)} className="btn-secondary text-sm">
              ยกเลิก
            </button>
            <button type="submit" form="special-model-form" className="btn-primary text-sm">
              ส่งให้หัวหน้า HR
            </button>
          </>
        }
      >
        <form id="special-model-form" onSubmit={handleSubmitSpecialModel} className="space-y-3 text-sm">
          <label className="block space-y-1">
            <span className="text-xs font-bold text-slate-700">ชื่อโมเดลพิเศษ</span>
            <input className="input-control" value={sLabel} onChange={(e) => setSLabel(e.target.value)} required />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-700">หน่วยพัก (ถ้ามี)</span>
              <select className="input-control" value={sUnitId} onChange={(e) => setSUnitId(e.target.value)}>
                <option value="">ไม่ระบุ</option>
                {vacantUnits.map((u) => (
                  <option key={u.id} value={u.id}>{u.id}</option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-700">จำนวนสิทธิ์เพิ่ม</span>
              <input type="number" min={1} max={5} className="input-control" value={sSlots} onChange={(e) => setSSlots(Number(e.target.value) || 1)} />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-700">ระยะเวลา</span>
              <input className="input-control" value={sPeriod} onChange={(e) => setSPeriod(e.target.value)} />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-bold text-slate-700">เหตุผลความจำเป็น</span>
            <textarea rows={3} className="input-control" value={sReason} onChange={(e) => setSReason(e.target.value)} required />
          </label>
          {sError && <div role="alert" className="text-xs font-bold text-[#991b1b] bg-red-50 border border-red-200 p-2.5 rounded-xl">{sError}</div>}
        </form>
      </AccessibleModal>

      {/* Modal: Complete Handover (Step 8) */}
      <AccessibleModal
        open={Boolean(handoverTarget)}
        onClose={() => setHandoverTarget(null)}
        title={`ตรวจรับและส่งมอบ — ${handoverTarget?.proposedUnitId || ''}`}
        footer={
          <>
            <button type="button" onClick={() => setHandoverTarget(null)} className="btn-secondary text-sm">
              ยกเลิก
            </button>
            <button type="submit" form="handover-form" className="btn-primary text-sm">
              ยืนยันเข้าอยู่
            </button>
          </>
        }
      >
        <form id="handover-form" onSubmit={handleConfirmHandover} className="space-y-3 text-sm">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 font-semibold text-slate-900">
            {handoverTarget?.applicantName} → ห้อง {handoverTarget?.proposedUnitId}
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-bold text-slate-700">วันเข้าอยู่จริง</span>
            <input type="date" className="input-control" value={hDate} onChange={(e) => setHDate(e.target.value)} required />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-bold text-slate-700">หมายเหตุ</span>
            <input className="input-control" value={hNote} onChange={(e) => setHNote(e.target.value)} />
          </label>
        </form>
      </AccessibleModal>
    </div>
  );
};
