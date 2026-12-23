import React, { useMemo } from 'react';
import {
  ArrowRight,
  Award,
  Baby,
  CheckCircle2,
  ClipboardCheck,
  Crosshair,
  PawPrint,
  Users,
  X
} from 'lucide-react';
import type { AllocationResult, HousingDataset, PendingRequest } from '../domain/types';
import { buildAllocationOptions, computeDepartmentUsage } from '../domain/housingRules';
import { DEPT_LABELS, POSITION_LABELS, SHIFT_LABELS } from '../domain/formatters';

export interface ExecutiveMapApprovalDrawerProps {
  open: boolean;
  data: HousingDataset;
  activeReqId: string | null;
  onClose: () => void;
  onSelectRequest: (req: PendingRequest, topUnitId: string | null) => void;
  onFocusUnit: (unitId: string) => void;
  onApproveAllocation: (requestId: string, unitId: string, applicantName: string) => void;
  onOpenFullApprovals: (reqId?: string) => void;
}

export const ExecutiveMapApprovalDrawer: React.FC<ExecutiveMapApprovalDrawerProps> = ({
  open,
  data,
  activeReqId,
  onClose,
  onSelectRequest,
  onFocusUnit,
  onApproveAllocation,
  onOpenFullApprovals
}) => {
  const usageMap = useMemo(
    () => computeDepartmentUsage(data.units, data.households, data.departments),
    [data.units, data.households, data.departments]
  );

  const activeReq = useMemo(
    () =>
      data.pendingRequests.find((r) => r.id === activeReqId) ??
      data.pendingRequests[0] ??
      null,
    [data.pendingRequests, activeReqId]
  );

  const runAlloc = (req: PendingRequest): AllocationResult =>
    buildAllocationOptions({
      request: req,
      units: data.units,
      households: data.households,
      quotas: data.departments,
      clusters: data.clusters,
      compatibilityMatrix: data.compatibilityMatrix,
      allPendingRequests: data.pendingRequests
    });

  const allocResult: AllocationResult | null = useMemo(() => {
    if (!activeReq) return null;
    return runAlloc(activeReq);
  }, [data, activeReq]);

  const pendingReviewCount = useMemo(
    () => data.housingRequests.filter((r) => r.status === 'PENDING_REVIEW').length,
    [data.housingRequests]
  );

  if (!open) return null;

  return (
    <aside
      aria-label="แผงอนุมัติคำร้องขอที่พักบนผัง 3 มิติ"
      className="fixed inset-x-3 bottom-3 top-20 sm:absolute sm:inset-auto sm:top-20 sm:right-3 sm:bottom-16 z-30 sm:w-[390px] max-w-[calc(100vw-1.5rem)] rounded-2xl bg-white/97 backdrop-blur-md border border-slate-200 shadow-2xl flex flex-col overflow-hidden animate-modal-in"
    >
      {/* Header */}
      <div className="shrink-0 px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-extrabold text-slate-900 inline-flex items-center gap-1.5">
            <ClipboardCheck className="w-4 h-4 text-[#c8102e]" aria-hidden="true" />
            <span>อนุมัติคำร้องขอที่พัก ({data.pendingRequests.length})</span>
          </div>
          {pendingReviewCount > 0 && (
            <div className="text-[11px] text-amber-800 font-semibold">
              + คำร้องใหม่/ต่ออายุรอตรวจอีก {pendingReviewCount} รายการ
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="ปิดแผงอนุมัติคำร้อง"
          className="w-8 h-8 rounded-xl hover:bg-slate-200/70 inline-flex items-center justify-center text-slate-600 cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto custom-scroll p-3.5 space-y-3">
        {data.pendingRequests.length === 0 ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-center space-y-2">
            <CheckCircle2 className="w-7 h-7 text-emerald-700 mx-auto" aria-hidden="true" />
            <div className="text-sm font-bold text-slate-900">อนุมัติจัดสรรครบทุกคำร้องในคิวแล้ว</div>
            {pendingReviewCount > 0 && (
              <button
                type="button"
                onClick={() => onOpenFullApprovals()}
                className="btn-primary text-xs"
              >
                <span>ตรวจคำร้องใหม่ ({pendingReviewCount})</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Pending Queue Selector Pills */}
            <div className="space-y-1.5">
              {data.pendingRequests.map((req) => {
                const isActive = activeReq?.id === req.id;
                const previewRes = runAlloc(req);
                const topOpt = previewRes.options[0] ?? null;
                return (
                  <button
                    key={req.id}
                    type="button"
                    onClick={() => onSelectRequest(req, topOpt?.unitId ?? null)}
                    className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                      isActive
                        ? 'border-[#c8102e] bg-red-50/60 shadow-xs'
                        : 'border-slate-200 bg-white hover:border-red-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-900 truncate">
                        {req.applicantName}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-900 text-white shrink-0">
                        {req.requestedType === 'HOUSE' ? 'บ้านเดี่ยว' : 'หอพัก'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5">
                      {req.employeeId} • {DEPT_LABELS[req.originDepartment] || req.originDepartment} •{' '}
                      {req.householdSize} คน
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Applicant Detail + AI Ranked Units */}
            {activeReq && allocResult && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-2.5">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-extrabold text-slate-900">
                      {activeReq.applicantName}
                    </div>
                    <span className="text-[11px] font-bold text-slate-600 tabular-nums">
                      {activeReq.id}
                    </span>
                  </div>
                  <div className="text-xs text-slate-700">
                    {activeReq.employeeId} • {activeReq.positionLevel ? POSITION_LABELS[activeReq.positionLevel] : 'พนักงาน'} •{' '}
                    {DEPT_LABELS[activeReq.originDepartment]}
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-0.5 text-[11px] font-semibold">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                      <Users className="w-3 h-3" aria-hidden="true" />
                      {activeReq.householdSize} คน • {SHIFT_LABELS[activeReq.shift]}
                    </span>
                    {activeReq.hasYoungChildren && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-950">
                        <Baby className="w-3 h-3" aria-hidden="true" />
                        เด็กเล็ก
                      </span>
                    )}
                    {activeReq.hasPets && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-900">
                        <PawPrint className="w-3 h-3" aria-hidden="true" />
                        สัตว์เลี้ยง
                      </span>
                    )}
                  </div>
                  {activeReq.reason && (
                    <div className="text-[11px] text-slate-600 pt-0.5">
                      เหตุผล: {activeReq.reason}
                    </div>
                  )}
                </div>

                {/* Quota Check Pill */}
                {(() => {
                  const dq = data.departments.find((d) => d.code === activeReq.originDepartment);
                  const du = usageMap[activeReq.originDepartment];
                  if (!dq || !du) return null;
                  const used = activeReq.requestedType === 'HOUSE' ? du.usedHouses : du.usedDormRooms;
                  const max = activeReq.requestedType === 'HOUSE' ? dq.houseQuota : dq.dormQuota;
                  const full = used >= max && !activeReq.isRelocation;
                  return (
                    <div
                      className={`text-[11px] font-bold px-2.5 py-1.5 rounded-lg border ${
                        full
                          ? 'bg-red-50 border-red-200 text-[#991b1b]'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      }`}
                    >
                      โควตา {dq.name}: ใช้แล้ว {used}/{max}{' '}
                      {activeReq.requestedType === 'HOUSE' ? 'หลัง' : 'ห้อง'}
                      {full ? ' (เต็มโควตา)' : ' (พร้อมจัดสรร)'}
                    </div>
                  );
                })()}

                {/* Ranked Candidate Units */}
                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-900 inline-flex items-center gap-1">
                    <Award className="w-3.5 h-3.5 text-[#c8102e]" aria-hidden="true" />
                    <span>หน่วยแนะนำจากระบบ ({allocResult.options.length})</span>
                  </div>

                  {allocResult.options.length === 0 ? (
                    <div className="text-xs text-[#991b1b] bg-red-50 border border-red-200 rounded-lg p-2.5">
                      {allocResult.reasons[0] || 'ไม่พบหน่วยว่างที่ผ่านเกณฑ์โควตา/เงื่อนไขบังคับ'}
                    </div>
                  ) : (
                    allocResult.options.slice(0, 3).map((opt, idx) => (
                      <div
                        key={opt.unitId}
                        className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-slate-900">
                              #{idx + 1} {opt.unitId} ({opt.zone})
                            </div>
                            <div className="text-[11px] text-slate-600">
                              คะแนนรวม {opt.overallScore}% • ห่างโรงงาน{' '}
                              {opt.distanceMeters} ม.
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onFocusUnit(opt.unitId)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-800 cursor-pointer shrink-0"
                          >
                            <Crosshair className="w-3 h-3" aria-hidden="true" />
                            <span>ซูม 3D</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            onApproveAllocation(activeReq.id, opt.unitId, activeReq.applicantName)
                          }
                          className="w-full inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer transition-colors"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>อนุมัติจัดสรร {opt.unitId}</span>
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Footer Link to Full Approvals Workflow */}
      <div className="shrink-0 p-3 border-t border-slate-200 bg-slate-50">
        <button
          type="button"
          onClick={() => onOpenFullApprovals(activeReq?.id)}
          className="w-full btn-primary text-xs justify-center"
        >
          <span>เปิดหน้าอนุมัติคำร้องเต็มรูปแบบ</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
};
