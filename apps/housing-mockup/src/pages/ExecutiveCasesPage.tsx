import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, ChevronDown, ChevronUp } from 'lucide-react';
import { useHousing } from '../context/HousingContext';
import {
  ensureOnboardingCases,
  getCaseStageMeta,
  isCaseDelayed,
  type StepNum
} from '../domain/onboardingWorkflow';
import { formatThaiDate } from '../domain/formatters';
import {
  CaseMiniProgress,
  CasePipelineBar,
  CaseStraightTimeline
} from '../components/CaseProgressTracker';

type ExecCaseFilter = 'ALL' | 'HR_PENDING' | 'REPAIR' | 'HANDOVER' | 'COMPLETED';

export const ExecutiveCasesPage: React.FC = () => {
  const { data, referenceDate } = useHousing();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<ExecCaseFilter>('ALL');
  const [selectedStep, setSelectedStep] = useState<StepNum | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>('CASE-02');

  const cases = useMemo(() => {
    if (!data) return [];
    return ensureOnboardingCases(data.onboardingCases);
  }, [data]);

  const counts = useMemo(
    () => ({
      all: cases.length,
      hrPending: cases.filter(
        (c) =>
          c.stage === 'STEP3_PENDING_SPECIAL_MODEL' ||
          c.stage === 'STEP4_PENDING_ROOM_APPROVAL' ||
          c.stage === 'STEP6_PENDING_JR_APPROVAL'
      ).length,
      repair: cases.filter(
        (c) =>
          c.stage === 'STEP5_TECH_ASSESSING' ||
          c.stage === 'STEP5_TECH_REVISION' ||
          c.stage === 'STEP7_IN_REPAIR'
      ).length,
      handover: cases.filter((c) => c.stage === 'STEP8_READY_HANDOVER').length,
      completed: cases.filter((c) => c.stage === 'COMPLETED_OCCUPIED').length
    }),
    [cases]
  );

  const visible = useMemo(() => {
    return cases.filter((c) => {
      if (selectedStep !== null) {
        if (c.stage === 'COMPLETED_OCCUPIED') return false;
        if (getCaseStageMeta(c.stage).stepNumber !== selectedStep) return false;
      }
      if (filter === 'HR_PENDING') {
        return (
          c.stage === 'STEP3_PENDING_SPECIAL_MODEL' ||
          c.stage === 'STEP4_PENDING_ROOM_APPROVAL' ||
          c.stage === 'STEP6_PENDING_JR_APPROVAL'
        );
      }
      if (filter === 'REPAIR') {
        return (
          c.stage === 'STEP5_TECH_ASSESSING' ||
          c.stage === 'STEP5_TECH_REVISION' ||
          c.stage === 'STEP7_IN_REPAIR'
        );
      }
      if (filter === 'HANDOVER') return c.stage === 'STEP8_READY_HANDOVER';
      if (filter === 'COMPLETED') return c.stage === 'COMPLETED_OCCUPIED';
      return true;
    });
  }, [cases, filter, selectedStep]);

  if (!data) return null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">ติดตามคำขอเข้าพัก</h1>
        <button type="button" onClick={() => navigate('/executive')} className="btn-primary text-sm">
          <Box className="w-4 h-4" aria-hidden="true" />
          <span>ผัง 3 มิติ</span>
        </button>
      </div>

      <CasePipelineBar
        cases={cases}
        role="VIEWER"
        selectedStep={selectedStep}
        onSelectStep={(step) => {
          setSelectedStep(step);
          if (step !== null) setFilter('ALL');
        }}
      />

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="กรองสถานะคำขอ">
        {[
          { id: 'ALL' as const, label: `ทั้งหมด (${counts.all})` },
          { id: 'HR_PENDING' as const, label: `รออนุมัติ HR (${counts.hrPending})` },
          { id: 'REPAIR' as const, label: `ตรวจสภาพ / ซ่อม (${counts.repair})` },
          { id: 'HANDOVER' as const, label: `รอส่งมอบ (${counts.handover})` },
          { id: 'COMPLETED' as const, label: `เข้าอยู่แล้ว (${counts.completed})` }
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={filter === item.id && selectedStep === null}
            onClick={() => {
              setFilter(item.id);
              setSelectedStep(null);
            }}
            className={`tab-pill ${filter === item.id && selectedStep === null ? 'is-active' : ''}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <section className="app-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
                <th className="py-3 px-4">เคส</th>
                <th className="py-3 px-4">พนักงาน</th>
                <th className="py-3 px-4">ห้อง</th>
                <th className="py-3 px-4">สถานะ</th>
                <th className="py-3 px-4">ความคืบหน้า</th>
                <th className="py-3 px-4">ผู้ดำเนินการถัดไป</th>
                <th className="py-3 px-4 text-right">งบประเมิน</th>
                <th className="py-3 px-4">คาดส่งมอบ</th>
                <th className="py-3 px-4 text-right">ผัง</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-sm font-semibold text-slate-500">
                    ไม่มีเคสในขั้นตอนนี้
                  </td>
                </tr>
              ) : (
                visible.map((item) => {
                  const meta = getCaseStageMeta(item.stage);
                  const delayed = isCaseDelayed(item, referenceDate);
                  const isOpen = expandedId === item.id;
                  const estDate =
                    item.handover?.moveInDate ||
                    item.repair?.expectedHandoverDate ||
                    item.assessment?.expectedHandoverDate ||
                    null;

                  return (
                    <React.Fragment key={item.id}>
                      <tr
                        onClick={() => setExpandedId(isOpen ? null : item.id)}
                        className={`cursor-pointer transition-colors ${isOpen ? 'bg-red-50/30' : 'hover:bg-slate-50/80'}`}
                      >
                        <td className="py-3 px-4 whitespace-nowrap">
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedId(isOpen ? null : item.id);
                            }}
                            className="inline-flex items-center gap-1.5 font-bold text-slate-900 hover:text-[#c8102e] cursor-pointer"
                          >
                            {isOpen ? (
                              <ChevronUp className="w-4 h-4 text-[#c8102e]" aria-hidden="true" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-slate-500" aria-hidden="true" />
                            )}
                            <span>{item.id}</span>
                          </button>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-semibold text-slate-900">{item.applicantName}</div>
                          <div className="text-[11px] text-slate-500">{item.departmentName}</div>
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-900 whitespace-nowrap">
                          {item.proposedUnitId || '—'}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                          {delayed && (
                            <span className="ml-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold bg-orange-700 text-white">
                              ล่าช้า
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <CaseMiniProgress item={item} compact />
                        </td>
                        <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                          {meta.nextActorLabel}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {item.assessment
                            ? `${item.assessment.totalCostThb.toLocaleString('th-TH')} ฿`
                            : '—'}
                        </td>
                        <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                          {estDate ? formatThaiDate(estDate) : '—'}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {item.proposedUnitId ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(`/executive?unit=${encodeURIComponent(item.proposedUnitId!)}`);
                              }}
                              className="btn-secondary text-xs px-2.5 py-1.5 min-h-[36px]"
                            >
                              <Box className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>3D</span>
                            </button>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-slate-50/90">
                          <td colSpan={9} className="px-4 sm:px-6 py-4 border-t border-slate-200/80">
                            <CaseStraightTimeline item={item} role="VIEWER" />
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
