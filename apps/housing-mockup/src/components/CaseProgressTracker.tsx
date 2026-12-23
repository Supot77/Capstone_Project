import React from 'react';
import {
  STEP_SHORT_LABELS,
  buildCaseTimelineNodes,
  computeCaseProgressPct,
  getCaseStageMeta,
  type StepNum
} from '../domain/onboardingWorkflow';
import { formatThaiDate } from '../domain/formatters';
import type { OnboardingCase, Role } from '../domain/types';

const HR_EMPHASIS_STEPS = new Set<StepNum>([3, 4, 6]);

export const CasePipelineBar: React.FC<{
  cases: OnboardingCase[];
  role: Role;
  selectedStep: StepNum | null;
  onSelectStep: (step: StepNum | null) => void;
}> = ({ cases, role, selectedStep, onSelectStep }) => {
  if (role === 'RESIDENT') return null;

  const visibleSteps: StepNum[] = role === 'TECH' ? [4, 5, 6, 7, 8] : [1, 2, 3, 4, 5, 6, 7, 8];

  const countsByStep = new Map<StepNum, { active: number; returned: number }>();
  for (const s of visibleSteps) countsByStep.set(s, { active: 0, returned: 0 });

  for (const item of cases) {
    if (item.stage === 'COMPLETED_OCCUPIED') continue;
    const stepNum = getCaseStageMeta(item.stage).stepNumber as StepNum;
    const bucket = countsByStep.get(stepNum);
    if (!bucket) continue;
    bucket.active += 1;
    if (item.stage === 'STEP5_TECH_REVISION') bucket.returned += 1;
  }

  return (
    <div
      className="app-card p-3 sm:p-3.5 overflow-x-auto custom-scroll"
      role="group"
      aria-label="สรุปจำนวนเคสตามขั้นตอน"
    >
      <div className="flex items-stretch gap-1.5 w-fit mx-auto">
        {visibleSteps.map((step, idx) => {
          const stat = countsByStep.get(step) ?? { active: 0, returned: 0 };
          const isSelected = selectedStep === step;
          const isHrFocus = role === 'HR_HEAD' && HR_EMPHASIS_STEPS.has(step);
          const hasWork = stat.active > 0;
          const hasReturn = stat.returned > 0;

          return (
            <React.Fragment key={step}>
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectStep(isSelected ? null : step)}
                className={`min-w-[88px] px-2.5 py-2 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1 ${
                  isSelected
                    ? 'border-[#c8102e] bg-red-50/80 ring-2 ring-red-200'
                    : isHrFocus
                      ? hasWork
                        ? 'border-amber-400 bg-amber-50/80 hover:border-amber-500'
                        : 'border-amber-200 bg-amber-50/30 hover:border-amber-400'
                      : hasReturn
                        ? 'border-orange-300 bg-orange-50/60 hover:border-orange-400'
                        : hasWork
                          ? 'border-slate-300 bg-white hover:border-[#c8102e]/60'
                          : 'border-dashed border-slate-200 bg-slate-50/70 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className={`w-6 h-6 rounded-full text-xs font-extrabold inline-flex items-center justify-center tabular-nums shrink-0 ${
                      isSelected
                        ? 'bg-[#c8102e] text-white'
                        : isHrFocus && hasWork
                          ? 'bg-amber-600 text-white'
                          : hasReturn
                            ? 'bg-orange-600 text-white'
                            : hasWork
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {step}
                  </span>
                  <span
                    className={`text-base font-extrabold tabular-nums leading-none ${
                      isSelected
                        ? 'text-[#c8102e]'
                        : isHrFocus && hasWork
                          ? 'text-amber-950'
                          : hasReturn
                            ? 'text-orange-900'
                            : hasWork
                              ? 'text-slate-900'
                              : 'text-slate-400'
                    }`}
                  >
                    {stat.active}
                  </span>
                </div>
                <div className="text-[11px] font-bold text-slate-700 whitespace-nowrap leading-tight">
                  {STEP_SHORT_LABELS[step]}
                </div>
              </button>
              {idx < visibleSteps.length - 1 && (
                <div className="flex items-center shrink-0" aria-hidden="true">
                  <span className="w-2.5 h-[2px] rounded-full bg-slate-300" />
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

export const CaseMiniProgress: React.FC<{
  item: OnboardingCase;
  compact?: boolean;
}> = ({ item, compact = false }) => {
  const pct = computeCaseProgressPct(item);
  const barTone =
    item.stage === 'COMPLETED_OCCUPIED'
      ? 'bg-emerald-600'
      : item.stage === 'STEP5_TECH_REVISION'
        ? 'bg-orange-500'
        : item.stage === 'STEP3_PENDING_SPECIAL_MODEL' ||
            item.stage === 'STEP4_PENDING_ROOM_APPROVAL' ||
            item.stage === 'STEP6_PENDING_JR_APPROVAL'
          ? 'bg-amber-500'
          : 'bg-[#c8102e]';

  return (
    <div className={`inline-flex items-center gap-2 ${compact ? 'min-w-[96px]' : 'min-w-[120px]'}`}>
      <div className="flex-1 h-2 rounded-full bg-slate-200 overflow-hidden" aria-hidden="true">
        <div className={`h-full rounded-full transition-all ${barTone}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs font-extrabold text-slate-900 tabular-nums w-9 text-right">
        {pct}%
      </span>
    </div>
  );
};

export const CaseStraightTimeline: React.FC<{
  item: OnboardingCase;
  role: Role;
  showEvents?: boolean;
}> = ({ item, role, showEvents = true }) => {
  const nodes = buildCaseTimelineNodes(item, role);
  const pct = computeCaseProgressPct(item);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" aria-hidden="true" />
            ผ่านแล้ว
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700">
            <span className="w-2.5 h-2.5 rounded-full bg-[#c8102e]" aria-hidden="true" />
            รอ/ดำเนินการ
          </span>
          {role !== 'RESIDENT' && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700">
              <span className="w-2.5 h-2.5 rounded-full bg-orange-500" aria-hidden="true" />
              ไม่ผ่าน/ส่งกลับ
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
            <span className="w-2.5 h-2.5 rounded-full border-2 border-dashed border-slate-300" aria-hidden="true" />
            ถัดไป
          </span>
        </div>
        {role !== 'RESIDENT' && (
          <span className="text-xs font-extrabold text-slate-900 tabular-nums">{pct}%</span>
        )}
      </div>

      {/* Straight chronological sequence — numbers & colors only, NO backward arrows */}
      <div className="overflow-x-auto custom-scroll pb-1">
        <ol className="flex items-start w-fit mx-auto">
          {nodes.map((node, idx) => {
            const circleClass =
              node.status === 'DONE'
                ? 'bg-emerald-600 text-white border-emerald-700'
                : node.status === 'ACTIVE'
                  ? 'bg-[#c8102e] text-white border-[#c8102e] ring-4 ring-red-100'
                  : node.status === 'RETURNED'
                    ? 'bg-orange-500 text-white border-orange-600'
                    : 'bg-white text-slate-400 border-2 border-dashed border-slate-300';

            const lineClass =
              node.status === 'DONE'
                ? 'bg-emerald-500'
                : node.status === 'RETURNED'
                  ? 'bg-orange-400'
                  : 'bg-slate-200';

            return (
              <li key={node.key} className="flex items-start">
                <div className="flex flex-col items-center w-[76px] sm:w-[84px] text-center">
                  <div
                    className={`w-9 h-9 rounded-full border flex items-center justify-center text-sm font-extrabold tabular-nums transition-all ${circleClass}`}
                    title={
                      node.note
                        ? `${node.label}${node.at ? ` (${formatThaiDate(node.at)})` : ''}: ${node.note}`
                        : node.label
                    }
                  >
                    {node.step}
                  </div>
                  <span
                    className={`mt-1.5 text-[11px] font-bold leading-tight whitespace-nowrap ${
                      node.status === 'UPCOMING'
                        ? 'text-slate-400'
                        : node.status === 'RETURNED'
                          ? 'text-orange-900'
                          : node.status === 'ACTIVE'
                            ? 'text-[#c8102e]'
                            : 'text-slate-800'
                    }`}
                  >
                    {node.label}
                  </span>
                  {node.subValue ? (
                    <span className="mt-0.5 text-[10px] font-extrabold text-sky-900 bg-sky-100 border border-sky-200 px-1.5 rounded-full tabular-nums">
                      {node.subValue}
                    </span>
                  ) : node.status === 'RETURNED' ? (
                    <span className="mt-0.5 text-[10px] font-bold text-orange-800 bg-orange-100 border border-orange-200 px-1.5 rounded-full">
                      ไม่ผ่าน
                    </span>
                  ) : node.at ? (
                    <span className="mt-0.5 text-[10px] text-slate-500 tabular-nums">
                      {formatThaiDate(node.at)}
                    </span>
                  ) : null}
                </div>

                {idx < nodes.length - 1 && (
                  <div className="flex items-center h-9 shrink-0" aria-hidden="true">
                    <span className={`w-5 sm:w-7 h-[3px] rounded-full ${lineClass}`} />
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </div>

      {showEvents && role !== 'RESIDENT' && (
        <div className="flex flex-wrap justify-center gap-1.5 pt-2 border-t border-slate-200/80">
          {nodes
            .filter((n) => n.status !== 'UPCOMING' && (n.note || n.by))
            .map((n) => (
              <div
                key={`evt-${n.key}`}
                className={`px-2.5 py-1 rounded-lg border text-[11px] inline-flex items-center gap-1.5 ${
                  n.status === 'RETURNED'
                    ? 'bg-orange-50 border-orange-200 text-orange-950'
                    : n.status === 'ACTIVE'
                      ? 'bg-red-50/70 border-red-200 text-slate-900'
                      : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                <span className="font-extrabold tabular-nums">{n.step}</span>
                {n.at && <span className="text-slate-500 tabular-nums">{formatThaiDate(n.at)}</span>}
                <span className="font-semibold">{n.note || n.by}</span>
              </div>
            ))}
        </div>
      )}
    </div>
  );
};
