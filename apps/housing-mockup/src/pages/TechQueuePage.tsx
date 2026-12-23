import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, CheckCircle2, ChevronDown, ChevronUp, Plus, Trash2, Wrench } from 'lucide-react';
import { useHousing } from '../context/HousingContext';
import {
  DEMO_JR_THRESHOLD_THB,
  ensureOnboardingCases,
  getCaseStageMeta,
  isCaseDelayed,
  requiresJrApproval,
  sumEstimateItems,
  type StepNum
} from '../domain/onboardingWorkflow';
import { formatThaiDate } from '../domain/formatters';
import type { OnboardingCase, RepairEstimateItem } from '../domain/types';
import { ProgressBar } from '../components/ProgressIndicators';
import {
  CaseMiniProgress,
  CasePipelineBar,
  CaseStraightTimeline
} from '../components/CaseProgressTracker';

type TechTab = 'assess' | 'revision' | 'repair';

interface EstimateDraft {
  items: RepairEstimateItem[];
  durationDays: number;
  expectedHandoverDate: string;
  forceJr: boolean;
}

interface RepairDraft {
  progressPct: number;
  expectedHandoverDate: string;
  actualCostThb: number;
  note: string;
}

function defaultEstimateDraft(item: OnboardingCase, referenceDate: string): EstimateDraft {
  if (item.assessment) {
    return {
      items: item.assessment.items.map((x) => ({ ...x })),
      durationDays: item.assessment.durationDays,
      expectedHandoverDate: item.assessment.expectedHandoverDate,
      forceJr: item.assessment.jrRequested
    };
  }
  const baseDate = new Date(`${referenceDate}T00:00:00Z`);
  baseDate.setUTCDate(baseDate.getUTCDate() + 5);
  return {
    items: [{ id: `IT-${Date.now()}`, description: '', material: '', costThb: 0 }],
    durationDays: 5,
    expectedHandoverDate: baseDate.toISOString().slice(0, 10),
    forceJr: false
  };
}

function defaultRepairDraft(item: OnboardingCase, referenceDate: string): RepairDraft {
  return {
    progressPct: item.repair?.progressPct ?? 0,
    expectedHandoverDate: item.repair?.expectedHandoverDate ?? referenceDate,
    actualCostThb: item.repair?.actualCostThb ?? 0,
    note: item.repair?.latestNote ?? ''
  };
}

export const TechQueuePage: React.FC = () => {
  const {
    data,
    referenceDate,
    techSubmitAssessment,
    techUpdateRepairProgress,
    techMarkReadyForHandover,
    showToast
  } = useHousing();
  const navigate = useNavigate();

  const [tab, setTab] = useState<TechTab>('assess');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [estimateDrafts, setEstimateDrafts] = useState<Record<string, EstimateDraft>>({});
  const [repairDrafts, setRepairDrafts] = useState<Record<string, RepairDraft>>({});

  const cases = useMemo(() => {
    if (!data) return [];
    return ensureOnboardingCases(data.onboardingCases);
  }, [data]);

  const assessList = useMemo(
    () => cases.filter((c) => c.stage === 'STEP5_TECH_ASSESSING'),
    [cases]
  );
  const revisionList = useMemo(
    () => cases.filter((c) => c.stage === 'STEP5_TECH_REVISION'),
    [cases]
  );
  const repairList = useMemo(
    () => cases.filter((c) => c.stage === 'STEP7_IN_REPAIR'),
    [cases]
  );

  if (!data) return null;

  const getEstimateDraft = (item: OnboardingCase): EstimateDraft =>
    estimateDrafts[item.id] ?? defaultEstimateDraft(item, referenceDate);

  const patchEstimateDraft = (item: OnboardingCase, next: EstimateDraft) => {
    setEstimateDrafts((prev) => ({ ...prev, [item.id]: next }));
  };

  const getRepairDraft = (item: OnboardingCase): RepairDraft =>
    repairDrafts[item.id] ?? defaultRepairDraft(item, referenceDate);

  const patchRepairDraft = (item: OnboardingCase, next: RepairDraft) => {
    setRepairDrafts((prev) => ({ ...prev, [item.id]: next }));
  };

  const handleSubmitAssessment = (item: OnboardingCase) => {
    const draft = getEstimateDraft(item);
    const res = techSubmitAssessment(item.id, draft);
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    showToast(
      res.routedTo === 'JR'
        ? `ยื่นใบ JR ห้อง ${item.proposedUnitId} (${res.totalCostThb.toLocaleString('th-TH')} ฿)`
        : `เริ่มซ่อมห้อง ${item.proposedUnitId} (${res.totalCostThb.toLocaleString('th-TH')} ฿)`,
      'success'
    );
    setTab(res.routedTo === 'JR' ? 'assess' : 'repair');
  };

  const handleUpdateRepair = (item: OnboardingCase) => {
    const draft = getRepairDraft(item);
    const res = techUpdateRepairProgress(item.id, draft);
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    showToast(`อัปเดต ${item.proposedUnitId} (${draft.progressPct}%)`, 'success');
  };

  const handleMarkReady = (item: OnboardingCase) => {
    const draft = getRepairDraft(item);
    const res = techMarkReadyForHandover(item.id, draft.actualCostThb, draft.note);
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    showToast(`ส่งมอบห้อง ${item.proposedUnitId} ให้แอดมิน HR ตรวจรับ`, 'success');
  };

  const renderEstimateForm = (item: OnboardingCase) => {
    const draft = getEstimateDraft(item);
    const totalCost = sumEstimateItems(draft.items);
    const willSubmitJr = requiresJrApproval(totalCost, draft.forceJr);
    const meta = getCaseStageMeta(item.stage);

    const isOpen = expandedId === item.id;

    return (
      <article key={item.id} className="app-card p-5 space-y-4">
        <div
          onClick={() => setExpandedId(isOpen ? null : item.id)}
          className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3 cursor-pointer"
        >
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={(e) => {
                  e.stopPropagation();
                  setExpandedId(isOpen ? null : item.id);
                }}
                className="inline-flex items-center gap-1 font-bold text-slate-900 text-lg hover:text-[#c8102e] cursor-pointer"
              >
                {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                <span>{item.proposedUnitId || '-'}</span>
              </button>
              <span className="text-xs font-bold text-slate-600">{item.id}</span>
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${meta.badgeClass}`}>
                {meta.label}
              </span>
              <CaseMiniProgress item={item} compact />
            </div>
            <div className="text-sm text-slate-700">
              {item.applicantName} • {item.departmentName}
            </div>
          </div>
          {item.proposedUnitId && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/tech/map?unit=${encodeURIComponent(item.proposedUnitId!)}`);
              }}
              className="btn-secondary text-xs px-3"
            >
              <Box className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ผัง 3 มิติ</span>
            </button>
          )}
        </div>

        {isOpen && (
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <CaseStraightTimeline item={item} role="TECH" />
          </div>
        )}

        {item.stage === 'STEP5_TECH_REVISION' && item.jrApproval?.decisionNote && (
          <div className="p-3 rounded-xl border border-orange-300 bg-orange-50 text-sm text-orange-950 font-medium">
            ส่งกลับจากหัวหน้า HR: {item.jrApproval.decisionNote}
          </div>
        )}

        <div className="space-y-2.5">
          {draft.items.map((row, idx) => (
            <div key={row.id} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
              <input
                type="text"
                aria-label={`รายการซ่อม ${idx + 1}`}
                placeholder="รายการซ่อม"
                value={row.description}
                onChange={(e) => {
                  const items = draft.items.map((x) =>
                    x.id === row.id ? { ...x, description: e.target.value } : x
                  );
                  patchEstimateDraft(item, { ...draft, items });
                }}
                className="input-control text-sm md:col-span-5"
              />
              <input
                type="text"
                aria-label={`วัสดุ ${idx + 1}`}
                placeholder="วัสดุ"
                value={row.material}
                onChange={(e) => {
                  const items = draft.items.map((x) =>
                    x.id === row.id ? { ...x, material: e.target.value } : x
                  );
                  patchEstimateDraft(item, { ...draft, items });
                }}
                className="input-control text-sm md:col-span-4"
              />
              <input
                type="number"
                min={0}
                aria-label={`ราคาประเมิน ${idx + 1}`}
                placeholder="บาท"
                value={row.costThb || ''}
                onChange={(e) => {
                  const items = draft.items.map((x) =>
                    x.id === row.id ? { ...x, costThb: Number(e.target.value) || 0 } : x
                  );
                  patchEstimateDraft(item, { ...draft, items });
                }}
                className="input-control text-sm tabular-nums md:col-span-2"
              />
              <button
                type="button"
                aria-label={`ลบรายการ ${idx + 1}`}
                disabled={draft.items.length === 1}
                onClick={() =>
                  patchEstimateDraft(item, {
                    ...draft,
                    items: draft.items.filter((x) => x.id !== row.id)
                  })
                }
                className="btn-secondary px-2.5 text-xs md:col-span-1 disabled:opacity-40"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              patchEstimateDraft(item, {
                ...draft,
                items: [
                  ...draft.items,
                  { id: `IT-${Date.now()}-${draft.items.length}`, description: '', material: '', costThb: 0 }
                ]
              })
            }
            className="btn-secondary text-xs px-3"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>เพิ่มรายการ</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <label className="block space-y-1">
            <span className="text-xs font-bold text-slate-700">ระยะเวลา (วัน)</span>
            <input
              type="number"
              min={1}
              value={draft.durationDays}
              onChange={(e) =>
                patchEstimateDraft(item, { ...draft, durationDays: Number(e.target.value) || 1 })
              }
              className="input-control text-sm tabular-nums"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-bold text-slate-700">วันคาดส่งมอบ</span>
            <input
              type="date"
              value={draft.expectedHandoverDate}
              onChange={(e) =>
                patchEstimateDraft(item, { ...draft, expectedHandoverDate: e.target.value })
              }
              className="input-control text-sm"
            />
          </label>
          <div className="flex items-end">
            <label className="flex items-center gap-2 min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 w-full cursor-pointer">
              <input
                type="checkbox"
                checked={willSubmitJr}
                disabled={totalCost > DEMO_JR_THRESHOLD_THB}
                onChange={(e) => patchEstimateDraft(item, { ...draft, forceJr: e.target.checked })}
                className="w-4 h-4 accent-[#c8102e]"
              />
              <span className="text-xs font-bold text-slate-800">
                ยื่นใบ JR (เกณฑ์ {DEMO_JR_THRESHOLD_THB.toLocaleString('th-TH')} ฿*)
              </span>
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-slate-900 tabular-nums">
              รวม {totalCost.toLocaleString('th-TH')} ฿
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                willSubmitJr
                  ? 'bg-amber-100 text-amber-950 border-amber-300'
                  : 'bg-emerald-100 text-emerald-950 border-emerald-300'
              }`}
            >
              {willSubmitJr ? 'ส่งอนุมัติใบ JR' : 'ซ่อมได้เลย'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => handleSubmitAssessment(item)}
            className="btn-primary text-sm"
          >
            {willSubmitJr ? 'ส่งใบ JR ให้หัวหน้า HR' : 'บันทึกและเริ่มซ่อม'}
          </button>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">คิวงานทีมช่าง</h1>
        <button type="button" onClick={() => navigate('/tech/map')} className="btn-secondary text-sm">
          <Box className="w-4 h-4" aria-hidden="true" />
          <span>ผัง 3 มิติ</span>
        </button>
      </div>

      <CasePipelineBar
        cases={cases}
        role="TECH"
        selectedStep={tab === 'repair' ? 7 : 5}
        onSelectStep={(step: StepNum | null) => {
          if (step === 7) setTab('repair');
          else if (step === 5) setTab(revisionList.length > 0 && assessList.length === 0 ? 'revision' : 'assess');
        }}
      />

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="แท็บงานทีมช่าง">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'assess'}
          onClick={() => setTab('assess')}
          className={`tab-pill ${tab === 'assess' ? 'is-active' : ''}`}
        >
          <span>รอประเมิน ({assessList.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'revision'}
          onClick={() => setTab('revision')}
          className={`tab-pill ${tab === 'revision' ? 'is-active' : ''}`}
        >
          <span>ต้องทบทวน JR ({revisionList.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'repair'}
          onClick={() => setTab('repair')}
          className={`tab-pill ${tab === 'repair' ? 'is-active' : ''}`}
        >
          <span>กำลังซ่อม ({repairList.length})</span>
        </button>
      </div>

      {tab === 'assess' && (
        <div className="space-y-4">
          {assessList.length === 0 ? (
            <div className="app-card p-8 text-center text-sm font-semibold text-slate-600">
              ไม่มีห้องรอประเมิน
            </div>
          ) : (
            assessList.map(renderEstimateForm)
          )}
        </div>
      )}

      {tab === 'revision' && (
        <div className="space-y-4">
          {revisionList.length === 0 ? (
            <div className="app-card p-8 text-center text-sm font-semibold text-slate-600">
              ไม่มีใบ JR รอทบทวน
            </div>
          ) : (
            revisionList.map(renderEstimateForm)
          )}
        </div>
      )}

      {tab === 'repair' && (
        <div className="space-y-4">
          {repairList.length === 0 ? (
            <div className="app-card p-8 text-center text-sm font-semibold text-slate-600">
              ไม่มีห้องกำลังซ่อม
            </div>
          ) : (
            repairList.map((item) => {
              const draft = getRepairDraft(item);
              const delayed = isCaseDelayed(item, referenceDate);
              const isOpen = expandedId === item.id;
              return (
                <article key={item.id} className="app-card p-5 space-y-4">
                  <div
                    onClick={() => setExpandedId(isOpen ? null : item.id)}
                    className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3 cursor-pointer"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpandedId(isOpen ? null : item.id);
                          }}
                          className="inline-flex items-center gap-1 font-bold text-slate-900 text-lg hover:text-[#c8102e] cursor-pointer"
                        >
                          {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          <span>{item.proposedUnitId || '-'}</span>
                        </button>
                        <span className="text-xs font-bold text-slate-600">{item.assessment?.jrCode || item.id}</span>
                        <CaseMiniProgress item={item} compact />
                        {delayed && (
                          <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-orange-700 text-white">
                            ล่าช้า
                          </span>
                        )}
                      </div>
                      <div className="text-sm text-slate-700">
                        {item.applicantName} • งบประเมิน{' '}
                        {(item.assessment?.totalCostThb ?? 0).toLocaleString('th-TH')} ฿ • กำหนดเดิม{' '}
                        {formatThaiDate(item.repair?.originalTargetDate)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/tech/map?unit=${encodeURIComponent(item.proposedUnitId || '')}`);
                      }}
                      className="btn-secondary text-xs px-3"
                    >
                      <Box className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>ผัง 3 มิติ</span>
                    </button>
                  </div>

                  {isOpen && (
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <CaseStraightTimeline item={item} role="TECH" />
                    </div>
                  )}

                  <ProgressBar
                    value={draft.progressPct}
                    max={100}
                    label="ความคืบหน้า"
                    valueLabel={`${draft.progressPct}%`}
                    tone={delayed ? 'warning' : 'brand'}
                    showHeader
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-slate-700">ความคืบหน้า (%)</span>
                      <input
                        type="range"
                        min={0}
                        max={99}
                        value={draft.progressPct}
                        onChange={(e) =>
                          patchRepairDraft(item, { ...draft, progressPct: Number(e.target.value) })
                        }
                        className="w-full accent-[#c8102e] min-h-[44px]"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-slate-700">วันคาดเสร็จ</span>
                      <input
                        type="date"
                        value={draft.expectedHandoverDate}
                        onChange={(e) =>
                          patchRepairDraft(item, { ...draft, expectedHandoverDate: e.target.value })
                        }
                        className="input-control text-sm"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-slate-700">ค่าใช้จ่ายจริง (฿)</span>
                      <input
                        type="number"
                        min={0}
                        value={draft.actualCostThb || ''}
                        onChange={(e) =>
                          patchRepairDraft(item, {
                            ...draft,
                            actualCostThb: Number(e.target.value) || 0
                          })
                        }
                        className="input-control text-sm tabular-nums"
                      />
                    </label>
                  </div>

                  <input
                    type="text"
                    aria-label="บันทึกความคืบหน้า"
                    placeholder="หมายเหตุล่าสุด"
                    value={draft.note}
                    onChange={(e) => patchRepairDraft(item, { ...draft, note: e.target.value })}
                    className="input-control text-sm"
                  />

                  <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => handleUpdateRepair(item)}
                      className="btn-secondary text-sm"
                    >
                      <Wrench className="w-4 h-4" aria-hidden="true" />
                      <span>บันทึกความคืบหน้า</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMarkReady(item)}
                      className="btn-primary text-sm"
                    >
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      <span>ซ่อมเสร็จพร้อมตรวจรับ</span>
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      <div className="text-[11px] text-slate-500">
        *เกณฑ์ใบ JR {DEMO_JR_THRESHOLD_THB.toLocaleString('th-TH')} ฿ เป็นค่าตัวอย่าง รอ SCG ยืนยัน
      </div>
    </div>
  );
};
