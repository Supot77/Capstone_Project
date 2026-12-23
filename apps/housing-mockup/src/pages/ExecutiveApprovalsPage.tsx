import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Award,
  Baby,
  BarChart3,
  Box,
  CheckCircle2,
  ClipboardCheck,
  Crosshair,
  PawPrint,
  ShieldCheck,
  Users,
  XCircle
} from 'lucide-react';
import { buildAllocationOptions, computeDepartmentUsage } from '../domain/housingRules';
import {
  DEPT_LABELS,
  POSITION_LABELS,
  SHIFT_LABELS,
  formatThaiDate
} from '../domain/formatters';
import type { AllocationOption, HousingRequest } from '../domain/types';
import { useHousing } from '../context/HousingContext';
import { AccessibleModal } from '../components/AccessibleModal';
import { ProgressBar } from '../components/ProgressIndicators';
import { HousingRequestStatusBadge, HousingRequestTypeBadge } from '../components/StatusBadges';

type ApprovalTab = 'matching' | 'intake';

export const ExecutiveApprovalsPage: React.FC = () => {
  const {
    data,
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
  const [activeTab, setActiveTab] = useState<ApprovalTab>(paramTab);
  const [selectedReqId, setSelectedReqId] = useState<string>(paramReq || '');

  // Confirm Allocation Modal
  const [confirmOpt, setConfirmOpt] = useState<AllocationOption | null>(null);
  const [confirmErr, setConfirmErr] = useState<string | null>(null);

  // Reject Modal
  const [rejectTarget, setRejectTarget] = useState<HousingRequest | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectErr, setRejectErr] = useState('');

  useEffect(() => {
    setActiveTab(paramTab);
  }, [paramTab]);

  useEffect(() => {
    if (paramReq) setSelectedReqId(paramReq);
  }, [paramReq]);

  const usageMap = useMemo(() => {
    if (!data) return {};
    return computeDepartmentUsage(data.units, data.households, data.departments);
  }, [data]);

  const activeReq = useMemo(() => {
    if (!data || data.pendingRequests.length === 0) return null;
    return data.pendingRequests.find((r) => r.id === selectedReqId) ?? data.pendingRequests[0];
  }, [data, selectedReqId]);

  const allocResult = useMemo(() => {
    if (!data || !activeReq) return null;
    return buildAllocationOptions({
      request: activeReq,
      units: data.units,
      households: data.households,
      quotas: data.departments,
      clusters: data.clusters,
      compatibilityMatrix: data.compatibilityMatrix,
      allPendingRequests: data.pendingRequests
    });
  }, [data, activeReq]);

  if (!data) return null;

  const pendingReviewList = data.housingRequests.filter((r) => r.status === 'PENDING_REVIEW');

  const switchTab = (tab: ApprovalTab) => {
    setActiveTab(tab);
    const next = new URLSearchParams(searchParams);
    if (tab === 'matching') next.delete('tab');
    else next.set('tab', tab);
    setSearchParams(next, { replace: true });
  };

  const handleConfirmApprove = () => {
    if (!activeReq || !confirmOpt) return;
    const res = confirmAllocation(activeReq.id, confirmOpt.unitId, false);
    if (!res.ok) {
      setConfirmErr(res.reason);
      return;
    }
    setConfirmOpt(null);
    setConfirmErr(null);
    showToast(
      `อนุมัติจัดสรร ${confirmOpt.unitId} ให้ ${activeReq.applicantName} เรียบร้อยแล้ว`,
      'success'
    );
  };

  const handleSendToQueue = (req: HousingRequest) => {
    const res = sendHousingRequestToAllocation(req.id);
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    showToast(`ส่งคำร้องของ ${req.applicantName} เข้าคิวจัดสรรแล้ว (${res.pendingRequestId})`, 'success');
    setSelectedReqId(res.pendingRequestId);
    switchTab('matching');
  };

  const handleApproveRenewal = (req: HousingRequest) => {
    const res = approveRenewalRequest(req.id, 'ผู้บริหารอนุมัติยืนยันพักต่อประจำปี');
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    showToast(`อนุมัติพักต่อให้ ${req.applicantName} ถึง ${formatThaiDate(res.nextRenewalDate)}`, 'success');
  };

  const handleConfirmReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    const res = rejectHousingRequest(rejectTarget.id, rejectReason);
    if (!res.ok) {
      setRejectErr(res.error);
      return;
    }
    showToast(`บันทึกไม่อนุมัติคำร้องของ ${rejectTarget.applicantName} แล้ว`, 'warning');
    setRejectTarget(null);
    setRejectReason('');
    setRejectErr('');
  };

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">อนุมัติคำร้องขอที่อยู่อาศัย</h1>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => navigate('/executive')} className="btn-primary text-sm">
            <Box className="w-4 h-4" aria-hidden="true" />
            <span>แผนผัง 3 มิติ</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/executive/summary')}
            className="btn-secondary text-sm"
          >
            <BarChart3 className="w-4 h-4" aria-hidden="true" />
            <span>รายงานภาพรวม</span>
          </button>
        </div>
      </div>

      {/* 2 Workflow Tabs */}
      <div role="tablist" aria-label="ขั้นตอนอนุมัติคำร้องที่พัก" className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'matching'}
          onClick={() => switchTab('matching')}
          className={`inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl text-sm font-bold border transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'matching'
              ? 'bg-[#c8102e] text-white border-[#c8102e]'
              : 'bg-white text-slate-800 border-slate-200 hover:border-red-300'
          }`}
        >
          <Award className="w-4 h-4" aria-hidden="true" />
          <span>อนุมัติจัดสรรห้องพัก ({data.pendingRequests.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'intake'}
          onClick={() => switchTab('intake')}
          className={`inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl text-sm font-bold border transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'intake'
              ? 'bg-[#c8102e] text-white border-[#c8102e]'
              : 'bg-white text-slate-800 border-slate-200 hover:border-red-300'
          }`}
        >
          <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
          <span>ตรวจคำร้องเข้าพัก / ย้าย / พักต่อ ({pendingReviewList.length} รอตรวจ)</span>
        </button>
      </div>

      {/* TAB 1: ALLOCATION APPROVAL WORKFLOW */}
      {activeTab === 'matching' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Left Queue */}
          <section className="xl:col-span-4 app-card p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <h2 className="text-base font-bold text-slate-900">คิวรออนุมัติจัดสรร</h2>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-red-50 text-[#c8102e] tabular-nums">
                {data.pendingRequests.length} รายการ
              </span>
            </div>

            {data.pendingRequests.length === 0 ? (
              <div className="p-6 text-center rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                <CheckCircle2 className="w-7 h-7 text-emerald-700 mx-auto" aria-hidden="true" />
                <div className="text-sm font-bold text-slate-900">อนุมัติจัดสรรครบทุกคำร้องแล้ว</div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {data.pendingRequests.map((req) => {
                  const selected = activeReq?.id === req.id;
                  const dq = data.departments.find((d) => d.code === req.originDepartment);
                  const du = usageMap[req.originDepartment];
                  const isQuotaFull = Boolean(
                    dq &&
                      du &&
                      !req.isRelocation &&
                      ((req.requestedType === 'HOUSE' && du.usedHouses >= dq.houseQuota) ||
                        (req.requestedType === 'DORM' && du.usedDormRooms >= dq.dormQuota))
                  );
                  return (
                    <button
                      key={req.id}
                      type="button"
                      onClick={() => setSelectedReqId(req.id)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer space-y-1.5 ${
                        selected
                          ? 'border-[#c8102e] bg-red-50/50 ring-1 ring-[#c8102e]/20'
                          : 'border-slate-200 bg-white hover:border-red-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-extrabold text-slate-900">{req.applicantName}</span>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-900 text-white">
                          {req.requestedType === 'HOUSE' ? 'บ้านเดี่ยว' : 'หอพัก'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600">
                        {req.employeeId} • {DEPT_LABELS[req.originDepartment]} • {req.householdSize} คน
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                          {SHIFT_LABELS[req.shift]}
                        </span>
                        {req.hasYoungChildren && (
                          <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-950 border border-amber-200 font-semibold">
                            เด็กเล็ก
                          </span>
                        )}
                        {req.hasPets && (
                          <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-900 border border-emerald-200 font-semibold">
                            สัตว์เลี้ยง
                          </span>
                        )}
                        {isQuotaFull && (
                          <span className="px-2 py-0.5 rounded bg-red-100 text-[#991b1b] font-bold">
                            โควตาแผนกเต็ม
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right Decision Workspace */}
          <section className="xl:col-span-8 app-card p-5 space-y-4">
            {activeReq && allocResult ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3.5">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-extrabold text-slate-900">{activeReq.applicantName}</h2>
                      <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {activeReq.employeeId}
                      </span>
                      <span className="text-xs font-bold px-2 py-0.5 rounded bg-red-50 text-[#c8102e]">
                        {activeReq.id}
                      </span>
                    </div>
                    <div className="text-xs sm:text-sm text-slate-700">
                      {activeReq.positionLevel ? POSITION_LABELS[activeReq.positionLevel] : 'พนักงาน'} • {DEPT_LABELS[activeReq.originDepartment]} •{' '}
                      {SHIFT_LABELS[activeReq.shift]} • {activeReq.householdSize} คน
                    </div>
                    <div className="text-xs text-slate-600">
                      เหตุผลคำร้อง: <strong>{activeReq.reason}</strong>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                    {activeReq.hasYoungChildren && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-950">
                        <Baby className="w-3.5 h-3.5" aria-hidden="true" />
                        เด็กเล็ก
                      </span>
                    )}
                    {activeReq.hasPets && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900">
                        <PawPrint className="w-3.5 h-3.5" aria-hidden="true" />
                        สัตว์เลี้ยง
                      </span>
                    )}
                  </div>
                </div>

                {/* Ranked AI Recommendations */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-bold text-slate-900 inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                      <span>ห้อง/บ้านที่ผ่านเงื่อนไขทั้งหมด ({allocResult.options.length} ตัวเลือก)</span>
                    </div>
                  </div>

                  {allocResult.options.length === 0 ? (
                    <div className="rounded-xl border border-red-200 bg-red-50/70 p-4 text-sm text-[#991b1b] font-semibold">
                      {allocResult.reasons[0] || 'ไม่พบหน่วยว่างที่ผ่านเกณฑ์เงื่อนไขบังคับในขณะนี้'}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {allocResult.options.map((opt, idx) => (
                        <div
                          key={opt.unitId}
                          className={`rounded-xl border p-4 space-y-3 ${
                            idx === 0
                              ? 'border-emerald-300 bg-emerald-50/35'
                              : 'border-slate-200 bg-white'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="w-6 h-6 rounded-lg bg-slate-900 text-white text-xs font-extrabold inline-flex items-center justify-center">
                                  {idx + 1}
                                </span>
                                <span className="text-base font-extrabold text-slate-900">
                                  {opt.unitId} • {opt.zone}
                                </span>
                                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 tabular-nums">
                                  คะแนนรวม {opt.overallScore}%
                                </span>
                              </div>
                              <div className="text-xs text-slate-600">
                                {opt.typeLabel} • {opt.strategyLabel} • ห่างโรงงาน{' '}
                                {opt.distanceMeters} ม.
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  navigate(
                                    `/executive?unit=${encodeURIComponent(opt.unitId)}&highlight=${encodeURIComponent(opt.unitId)}`
                                  )
                                }
                                className="btn-secondary text-xs"
                              >
                                <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>ดูบนผัง 3D</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmErr(null);
                                  setConfirmOpt(opt);
                                }}
                                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                              >
                                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                                <span>อนุมัติจัดสรร</span>
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                            <div className="rounded-lg bg-white border border-slate-200 p-2.5 space-y-1">
                              <div className="flex justify-between font-semibold text-slate-700">
                                <span>เข้ากับเพื่อนบ้าน</span>
                                <span className="tabular-nums">{opt.compatibilityPct}%</span>
                              </div>
                              <ProgressBar value={opt.compatibilityPct} label="เข้ากับเพื่อนบ้าน" tone="success" />
                            </div>
                            <div className="rounded-lg bg-white border border-slate-200 p-2.5 space-y-1">
                              <div className="flex justify-between font-semibold text-slate-700">
                                <span>ความใกล้โรงงาน</span>
                                <span className="tabular-nums">{opt.commuteScore}%</span>
                              </div>
                              <ProgressBar value={opt.commuteScore} label="ความใกล้โรงงาน" tone="brand" />
                            </div>
                            <div className="rounded-lg bg-white border border-slate-200 p-2.5 space-y-1">
                              <div className="flex justify-between font-semibold text-slate-700">
                                <span>ตรงความต้องการ</span>
                                <span className="tabular-nums">{opt.breakdown.preferenceScore}%</span>
                              </div>
                              <ProgressBar value={opt.breakdown.preferenceScore} label="ตรงความต้องการ" tone="neutral" />
                            </div>
                          </div>

                          {opt.explanations.length > 0 && (
                            <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                              {opt.explanations.join(' • ')}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="p-10 text-center text-sm text-slate-600">
                ไม่มีคำร้องในคิวรออนุมัติจัดสรรขณะนี้
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: INTAKE & RENEWAL APPROVALS */}
      {activeTab === 'intake' && (
        <section className="app-card p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h2 className="text-base font-bold text-slate-900">
              รายการคำร้องขอเข้าพัก / ย้ายบ้าน / ยืนยันพักต่อ ({data.housingRequests.length})
            </h2>
          </div>

          <div className="space-y-3">
            {data.housingRequests.map((req) => (
              <div
                key={req.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold text-slate-900">
                      {req.applicantName} ({req.employeeId})
                    </span>
                    <HousingRequestTypeBadge requestType={req.requestType} />
                    <HousingRequestStatusBadge status={req.status} />
                  </div>
                  <div className="text-xs text-slate-700">
                    {DEPT_LABELS[req.originDepartment]} • {POSITION_LABELS[req.positionLevel]} •{' '}
                    <Users className="w-3 h-3 inline mr-0.5" aria-hidden="true" />
                    {req.householdSize} คน • ยื่นเมื่อ {formatThaiDate(req.submittedAt)}
                    {req.assignedUnitId ? ` • จัดสรรแล้ว: ${req.assignedUnitId}` : ''}
                  </div>
                  <div className="text-xs text-slate-600">เหตุผล: {req.reason}</div>
                  {req.decisionNote && (
                    <div className="text-xs text-slate-700 font-semibold">
                      บันทึกผลการพิจารณา: {req.decisionNote}
                    </div>
                  )}
                </div>

                {req.status === 'PENDING_REVIEW' && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {req.requestType === 'RENEWAL' ? (
                      <button
                        type="button"
                        onClick={() => handleApproveRenewal(req)}
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        <span>อนุมัติพักต่อ</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSendToQueue(req)}
                        className="btn-primary text-xs"
                      >
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        <span>ส่งเข้าคิวจัดสรร</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setRejectTarget(req);
                        setRejectReason('');
                        setRejectErr('');
                      }}
                      className="btn-secondary text-xs text-[#991b1b] border-red-200 hover:bg-red-50"
                    >
                      <XCircle className="w-4 h-4" aria-hidden="true" />
                      <span>ไม่อนุมัติ</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Confirm Allocation Modal */}
      <AccessibleModal
        open={Boolean(confirmOpt && activeReq)}
        onClose={() => setConfirmOpt(null)}
        title={`ยืนยันอนุมัติจัดสรร — ${confirmOpt?.unitId || ''}`}
        footer={
          <>
            <button type="button" onClick={() => setConfirmOpt(null)} className="btn-secondary text-sm">
              ยกเลิก
            </button>
            <button
              type="button"
              onClick={handleConfirmApprove}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>ยืนยันอนุมัติ</span>
            </button>
          </>
        }
      >
        {confirmOpt && activeReq && (
          <div className="space-y-3 text-sm text-slate-700">
            <div>
              ผู้ขอรับสิทธิ์: <strong className="text-slate-900">{activeReq.applicantName}</strong> ({activeReq.employeeId})
            </div>
            <div>
              หน่วยที่จัดสรร: <strong className="text-slate-900">{confirmOpt.unitId}</strong> ({confirmOpt.zone}) • คะแนนความเหมาะสม{' '}
              <strong className="text-emerald-800">{confirmOpt.overallScore}%</strong>
            </div>
            {confirmErr && (
              <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-[#991b1b] text-xs font-semibold">
                {confirmErr}
              </div>
            )}
          </div>
        )}
      </AccessibleModal>

      {/* Reject Request Modal */}
      <AccessibleModal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={`ไม่อนุมัติคำร้อง — ${rejectTarget?.applicantName || ''}`}
        footer={
          <>
            <button type="button" onClick={() => setRejectTarget(null)} className="btn-secondary text-sm">
              ยกเลิก
            </button>
            <button type="submit" form="exec-reject-form" className="btn-primary text-sm">
              ยืนยันไม่อนุมัติ
            </button>
          </>
        }
      >
        <form id="exec-reject-form" onSubmit={handleConfirmReject} className="space-y-3">
          <div>
            <label htmlFor="exec-reject-reason" className="block text-sm font-semibold text-slate-900 mb-1">
              ระบุเหตุผลการไม่อนุมัติ <span className="text-[#c8102e]">*</span>
            </label>
            <textarea
              id="exec-reject-reason"
              rows={3}
              value={rejectReason}
              onChange={(e) => {
                setRejectReason(e.target.value);
                setRejectErr('');
              }}
              placeholder="เช่น โควตาแผนกเต็มชั่วคราว หรือข้อมูลไม่ครบถ้วน"
              className="input-control py-2"
            />
          </div>
          {rejectErr && (
            <div role="alert" className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-[#991b1b] text-xs font-semibold">
              {rejectErr}
            </div>
          )}
        </form>
      </AccessibleModal>
    </div>
  );
};
