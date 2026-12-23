import React from 'react';
import { ArrowRight, CheckCircle2, ClipboardCheck, Crosshair, X } from 'lucide-react';
import type { HousingDataset, OnboardingCase } from '../domain/types';
import { ensureOnboardingCases } from '../domain/onboardingWorkflow';

export interface ExecutiveMapApprovalDrawerProps {
  open: boolean;
  data: HousingDataset;
  activeCaseId: string | null;
  onClose: () => void;
  onSelectCase: (item: OnboardingCase) => void;
  onFocusUnit: (unitId: string) => void;
  onApproveCase: (caseId: string, unitId: string, applicantName: string) => void;
  onOpenFullApprovals: () => void;
}

export const ExecutiveMapApprovalDrawer: React.FC<ExecutiveMapApprovalDrawerProps> = ({
  open,
  data,
  activeCaseId,
  onClose,
  onSelectCase,
  onFocusUnit,
  onApproveCase,
  onOpenFullApprovals
}) => {
  if (!open) return null;

  const roomCases = ensureOnboardingCases(data.onboardingCases).filter(
    (c) => c.stage === 'STEP4_PENDING_ROOM_APPROVAL'
  );
  const activeCase = roomCases.find((c) => c.id === activeCaseId) ?? roomCases[0] ?? null;

  return (
    <aside
      aria-label="รายการห้องรออนุมัติ"
      className="fixed inset-x-3 bottom-3 top-20 sm:absolute sm:inset-auto sm:top-20 sm:right-3 sm:bottom-16 z-30 sm:w-[370px] max-w-[calc(100vw-1.5rem)] rounded-2xl bg-white/97 backdrop-blur-md border border-slate-200 shadow-2xl flex flex-col overflow-hidden animate-modal-in"
    >
      <div className="shrink-0 px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
        <div className="text-sm font-extrabold text-slate-900 inline-flex items-center gap-1.5">
          <ClipboardCheck className="w-4 h-4 text-[#c8102e]" aria-hidden="true" />
          <span>อนุมัติห้องพัก ({roomCases.length})</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="ปิดแผงอนุมัติ"
          className="w-8 h-8 rounded-xl hover:bg-slate-200/70 inline-flex items-center justify-center text-slate-600 cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto custom-scroll p-3.5 space-y-2.5">
        {roomCases.length === 0 ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-center space-y-2">
            <CheckCircle2 className="w-7 h-7 text-emerald-700 mx-auto" aria-hidden="true" />
            <div className="text-sm font-bold text-slate-900">อนุมัติครบแล้ว</div>
          </div>
        ) : (
          roomCases.map((item) => {
            const isActive = activeCase?.id === item.id;
            return (
              <div
                key={item.id}
                className={`rounded-xl border p-3 space-y-2.5 transition-colors ${
                  isActive ? 'border-[#c8102e] bg-red-50/40' : 'border-slate-200 bg-white'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectCase(item)}
                  className="w-full text-left space-y-1 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-slate-900">
                      {item.proposedUnitId} • {item.applicantName}
                    </span>
                    {item.aiScorePct !== undefined && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-50 text-[#991b1b] border border-red-200 tabular-nums shrink-0">
                        AI {item.aiScorePct}%
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-600">
                    {item.id} • {item.departmentName}
                  </div>
                  {item.aiReason && <div className="text-xs text-slate-700">{item.aiReason}</div>}
                </button>

                <div className="flex items-center gap-2">
                  {item.proposedUnitId && (
                    <button
                      type="button"
                      onClick={() => onFocusUnit(item.proposedUnitId!)}
                      className="btn-secondary text-xs px-3 py-1.5 min-h-[38px]"
                    >
                      <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>ซูม 3D</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      item.proposedUnitId &&
                      onApproveCase(item.id, item.proposedUnitId, item.applicantName)
                    }
                    className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>อนุมัติห้อง {item.proposedUnitId}</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="shrink-0 p-3 border-t border-slate-200 bg-slate-50">
        <button
          type="button"
          onClick={onOpenFullApprovals}
          className="w-full btn-primary text-xs justify-center"
        >
          <span>เปิดรายการรออนุมัติทั้งหมด</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
};
