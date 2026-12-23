import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart3, Box, CheckCircle2, ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import { useHousing } from '../context/HousingContext';
import {
  DEMO_JR_THRESHOLD_THB,
  ensureOnboardingCases,
  type StepNum
} from '../domain/onboardingWorkflow';
import { formatThaiDate } from '../domain/formatters';
import type { OnboardingCase } from '../domain/types';
import { AccessibleModal } from '../components/AccessibleModal';
import {
  CaseMiniProgress,
  CasePipelineBar,
  CaseStraightTimeline
} from '../components/CaseProgressTracker';

type HrTab = 'special' | 'room' | 'jr';

export const HrHeadApprovalsPage: React.FC = () => {
  const {
    data,
    hrDecideSpecialModel,
    hrDecideRoomProposal,
    hrDecideJrBudget,
    showToast
  } = useHousing();
  const navigate = useNavigate();

  const [tab, setTab] = useState<HrTab>('special');
  const [expandedId, setExpandedId] = useState<string | null>('CASE-02');
  const [returnTarget, setReturnTarget] = useState<{ item: OnboardingCase; kind: HrTab } | null>(null);
  const [returnNote, setReturnNote] = useState('');
  const [returnError, setReturnError] = useState('');

  const cases = useMemo(() => {
    if (!data) return [];
    return ensureOnboardingCases(data.onboardingCases);
  }, [data]);

  const specialPending = useMemo(
    () => cases.filter((c) => c.stage === 'STEP3_PENDING_SPECIAL_MODEL'),
    [cases]
  );
  const roomPending = useMemo(
    () => cases.filter((c) => c.stage === 'STEP4_PENDING_ROOM_APPROVAL'),
    [cases]
  );
  const jrPending = useMemo(
    () => cases.filter((c) => c.stage === 'STEP6_PENDING_JR_APPROVAL'),
    [cases]
  );

  if (!data) return null;

  const handleApprove = (item: OnboardingCase, kind: HrTab) => {
    const res =
      kind === 'special'
        ? hrDecideSpecialModel(item.id, 'APPROVE', '')
        : kind === 'room'
          ? hrDecideRoomProposal(item.id, 'APPROVE', '')
          : hrDecideJrBudget(item.id, 'APPROVE', '');
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    showToast(
      kind === 'special'
        ? `อนุมัติโมเดลพิเศษ ${item.id}`
        : kind === 'room'
          ? `อนุมัติห้อง ${item.proposedUnitId} ส่งให้ทีมช่างแล้ว`
          : `อนุมัติใบ ${item.assessment?.jrCode || item.id} เริ่มซ่อมได้`,
      'success'
    );
  };

  const handleConfirmReturn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnTarget) return;
    if (!returnNote.trim()) {
      setReturnError('กรุณาระบุเหตุผล');
      return;
    }
    const { item, kind } = returnTarget;
    const res =
      kind === 'special'
        ? hrDecideSpecialModel(item.id, 'RETURN', returnNote.trim())
        : kind === 'room'
          ? hrDecideRoomProposal(item.id, 'RETURN', returnNote.trim())
          : hrDecideJrBudget(item.id, 'RETURN', returnNote.trim());
    if (!res.ok) {
      setReturnError(res.error);
      return;
    }
    setReturnTarget(null);
    setReturnNote('');
    setReturnError('');
    showToast(`ส่งกลับ ${item.id} เรียบร้อย`, 'info');
  };

  const openMapUnit = (unitId?: string) => {
    if (!unitId) return;
    navigate(`/hr-head/map?unit=${encodeURIComponent(unitId)}&highlight=${encodeURIComponent(unitId)}`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">รายการรออนุมัติ (หัวหน้า HR)</h1>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => navigate('/hr-head/map')} className="btn-primary text-sm">
            <Box className="w-4 h-4" aria-hidden="true" />
            <span>ผัง 3 มิติ</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/hr-head/summary')}
            className="btn-secondary text-sm"
          >
            <BarChart3 className="w-4 h-4" aria-hidden="true" />
            <span>ภาพรวม</span>
          </button>
        </div>
      </div>

      <CasePipelineBar
        cases={cases}
        role="HR_HEAD"
        selectedStep={tab === 'special' ? 3 : tab === 'room' ? 4 : 6}
        onSelectStep={(step: StepNum | null) => {
          if (step === 3) setTab('special');
          else if (step === 4) setTab('room');
          else if (step === 6) setTab('jr');
        }}
      />

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="ประเภทงานรออนุมัติ">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'special'}
          onClick={() => setTab('special')}
          className={`tab-pill ${tab === 'special' ? 'is-active' : ''}`}
        >
          โมเดลพิเศษ ({specialPending.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'room'}
          onClick={() => setTab('room')}
          className={`tab-pill ${tab === 'room' ? 'is-active' : ''}`}
        >
          อนุมัติห้อง AI ({roomPending.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'jr'}
          onClick={() => setTab('jr')}
          className={`tab-pill ${tab === 'jr' ? 'is-active' : ''}`}
        >
          ใบ JR ({jrPending.length})
        </button>
      </div>

      {tab === 'special' && (
        <div className="space-y-3">
          {specialPending.length === 0 ? (
            <div className="app-card p-8 text-center text-sm font-semibold text-slate-600">
              ไม่มีคำขอโมเดลพิเศษรออนุมัติ
            </div>
          ) : (
            specialPending.map((item) => {
              const isOpen = expandedId === item.id;
              return (
              <article key={item.id} className="app-card p-5 space-y-3">
                <div
                  onClick={() => setExpandedId(isOpen ? null : item.id)}
                  className="flex flex-wrap items-start justify-between gap-3 cursor-pointer"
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
                        <span>{item.id}</span>
                      </button>
                      <span className="font-bold text-slate-900">{item.departmentName}</span>
                      {item.proposedUnitId && (
                        <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-900 border border-slate-300">
                          {item.proposedUnitId}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-950 border border-amber-300">
                        +{item.specialModel?.extraSlots ?? 1} สิทธิ์
                      </span>
                      <CaseMiniProgress item={item} compact />
                    </div>
                    <div className="text-sm font-semibold text-slate-900">
                      {item.specialModel?.housingModelLabel} • {item.applicantName}
                    </div>
                    <div className="text-sm text-slate-700">{item.specialModel?.reason}</div>
                    <div className="text-xs text-slate-600">
                      ระยะเวลา {item.specialModel?.effectivePeriod} • เสนอเมื่อ{' '}
                      {formatThaiDate(item.specialModel?.proposedAt)}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                    {item.proposedUnitId && (
                      <button
                        type="button"
                        onClick={() => openMapUnit(item.proposedUnitId)}
                        className="btn-secondary text-sm"
                      >
                        <Box className="w-4 h-4" aria-hidden="true" />
                        <span>ผัง 3D</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setReturnTarget({ item, kind: 'special' });
                        setReturnNote('');
                        setReturnError('');
                      }}
                      className="btn-secondary text-sm"
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                      <span>ส่งกลับ</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApprove(item, 'special')}
                      className="btn-primary text-sm"
                    >
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      <span>อนุมัติ</span>
                    </button>
                  </div>
                </div>
                {isOpen && (
                  <div className="pt-3 border-t border-slate-200">
                    <CaseStraightTimeline item={item} role="HR_HEAD" />
                  </div>
                )}
              </article>
              );
            })
          )}
        </div>
      )}

      {tab === 'room' && (
        <div className="space-y-3">
          {roomPending.length === 0 ? (
            <div className="app-card p-8 text-center text-sm font-semibold text-slate-600">
              ไม่มีห้องพักรออนุมัติ
            </div>
          ) : (
            roomPending.map((item) => {
              const isOpen = expandedId === item.id;
              return (
              <article key={item.id} className="app-card p-5 space-y-3">
                <div
                  onClick={() => setExpandedId(isOpen ? null : item.id)}
                  className="flex flex-wrap items-start justify-between gap-3 cursor-pointer"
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
                        <span>{item.proposedUnitId}</span>
                      </button>
                      <span className="font-bold text-slate-900">{item.applicantName}</span>
                      <span className="text-xs text-slate-600">{item.employeeId}</span>
                      {item.aiScorePct !== undefined && (
                        <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-red-50 text-[#991b1b] border border-red-200 tabular-nums">
                          AI {item.aiScorePct}%
                        </span>
                      )}
                      <CaseMiniProgress item={item} compact />
                    </div>
                    <div className="text-sm text-slate-700">
                      {item.departmentName} • {item.aiReason || item.id}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                    {item.proposedUnitId && (
                      <button
                        type="button"
                        onClick={() => openMapUnit(item.proposedUnitId)}
                        className="btn-secondary text-sm"
                      >
                        <Box className="w-4 h-4" aria-hidden="true" />
                        <span>ผัง 3D</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setReturnTarget({ item, kind: 'room' });
                        setReturnNote('');
                        setReturnError('');
                      }}
                      className="btn-secondary text-sm"
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                      <span>ส่งกลับเลือกใหม่</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApprove(item, 'room')}
                      className="btn-primary text-sm"
                    >
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      <span>อนุมัติห้อง</span>
                    </button>
                  </div>
                </div>
                {isOpen && (
                  <div className="pt-3 border-t border-slate-200">
                    <CaseStraightTimeline item={item} role="HR_HEAD" />
                  </div>
                )}
              </article>
              );
            })
          )}
        </div>
      )}

      {tab === 'jr' && (
        <div className="space-y-3">
          {jrPending.length === 0 ? (
            <div className="app-card p-8 text-center text-sm font-semibold text-slate-600">
              ไม่มีใบ JR รออนุมัติ
            </div>
          ) : (
            jrPending.map((item) => {
              const isOpen = expandedId === item.id;
              return (
              <article key={item.id} className="app-card p-5 space-y-3">
                <div
                  onClick={() => setExpandedId(isOpen ? null : item.id)}
                  className="flex flex-wrap items-start justify-between gap-3 cursor-pointer"
                >
                  <div className="space-y-1 flex-1 min-w-0">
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
                        <span>{item.assessment?.jrCode || item.id}</span>
                      </button>
                      <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-900 border border-slate-300">
                        {item.proposedUnitId}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-950 border border-amber-300 tabular-nums">
                        {(item.assessment?.totalCostThb ?? 0).toLocaleString('th-TH')} ฿
                      </span>
                      <CaseMiniProgress item={item} compact />
                    </div>
                    <div className="text-sm text-slate-700">
                      {item.applicantName} • {item.departmentName} • ระยะซ่อม{' '}
                      {item.assessment?.durationDays} วัน • คาดส่งมอบ{' '}
                      {formatThaiDate(item.assessment?.expectedHandoverDate)}
                    </div>
                    {item.assessment && (
                      <ul className="text-xs text-slate-700 space-y-1 pt-1">
                        {item.assessment.items.map((row) => (
                          <li key={row.id}>
                            • {row.description} ({row.material}) —{' '}
                            <strong className="tabular-nums">
                              {row.costThb.toLocaleString('th-TH')} ฿
                            </strong>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                    {item.proposedUnitId && (
                      <button
                        type="button"
                        onClick={() => openMapUnit(item.proposedUnitId)}
                        className="btn-secondary text-sm"
                      >
                        <Box className="w-4 h-4" aria-hidden="true" />
                        <span>ผัง 3D</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setReturnTarget({ item, kind: 'jr' });
                        setReturnNote('');
                        setReturnError('');
                      }}
                      className="btn-secondary text-sm"
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                      <span>ส่งกลับช่างทบทวน</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApprove(item, 'jr')}
                      className="btn-primary text-sm"
                    >
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      <span>อนุมัติใบ JR</span>
                    </button>
                  </div>
                </div>
                {isOpen && (
                  <div className="pt-3 border-t border-slate-200">
                    <CaseStraightTimeline item={item} role="HR_HEAD" />
                  </div>
                )}
              </article>
              );
            })
          )}
          <div className="text-[11px] text-slate-500">
            *เกณฑ์ใบ JR {DEMO_JR_THRESHOLD_THB.toLocaleString('th-TH')} ฿ เป็นค่าตัวอย่าง รอ SCG ยืนยัน
          </div>
        </div>
      )}

      <AccessibleModal
        open={Boolean(returnTarget)}
        onClose={() => setReturnTarget(null)}
        title={`ส่งกลับ — ${returnTarget?.item.id || ''}`}
        footer={
          <>
            <button type="button" onClick={() => setReturnTarget(null)} className="btn-secondary text-sm">
              ยกเลิก
            </button>
            <button type="submit" form="hr-return-form" className="btn-primary text-sm">
              ยืนยันส่งกลับ
            </button>
          </>
        }
      >
        <form id="hr-return-form" onSubmit={handleConfirmReturn} className="space-y-3 text-sm">
          <label className="block space-y-1">
            <span className="text-xs font-bold text-slate-700">เหตุผลที่ส่งกลับ</span>
            <textarea
              rows={3}
              className="input-control"
              value={returnNote}
              onChange={(e) => {
                setReturnNote(e.target.value);
                setReturnError('');
              }}
              required
            />
          </label>
          {returnError && (
            <div role="alert" className="text-xs font-bold text-[#991b1b] bg-red-50 border border-red-200 p-2.5 rounded-xl">
              {returnError}
            </div>
          )}
        </form>
      </AccessibleModal>
    </div>
  );
};
