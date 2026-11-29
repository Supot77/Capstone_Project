import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUp,
  CheckCircle2,
  Lock,
  PhoneCall,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2
} from 'lucide-react';
import { RESIDENT_DEMO_UNIT_ID } from '../domain/housingRules';
import {
  REPAIR_CATEGORIES,
  REPAIR_LOCATIONS,
  REPAIR_PRESETS,
  extractRepairFields,
  maskThaiPii
} from '../domain/nlpSimulator';
import type { RepairAiOriginal, RepairUrgency } from '../domain/types';
import { useHousing } from '../context/HousingContext';
import { AccessibleModal } from '../components/AccessibleModal';
import { ProgressBar, Spinner } from '../components/ProgressIndicators';
import { UrgencyBadge } from '../components/StatusBadges';

export const RepairSubmitPage: React.FC<{ mode: 'resident' | 'admin' }> = ({ mode }) => {
  const { data, currentUser, submitRepair, showToast } = useHousing();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const paramUnit = searchParams.get('unit');
  const isResident = mode === 'resident';

  const [unitId, setUnitId] = useState<string>(
    isResident ? RESIDENT_DEMO_UNIT_ID : paramUnit || 'D1-203'
  );
  const [manualFallback, setManualFallback] = useState(false);
  const [rawText, setRawText] = useState('');
  const [extractError, setExtractError] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [hasExtracted, setHasExtracted] = useState(false);
  const [highlightStep2, setHighlightStep2] = useState(false);

  // Extracted / editable 4 fields
  const [category, setCategory] = useState<string>(REPAIR_CATEGORIES[0]);
  const [locationInUnit, setLocationInUnit] = useState<string>(REPAIR_LOCATIONS[0]);
  const [urgency, setUrgency] = useState<RepairUrgency>('NORMAL');
  const [summary, setSummary] = useState('');
  const [maskedPreview, setMaskedPreview] = useState('');
  const [maskedCount, setMaskedCount] = useState(0);
  const [aiOriginal, setAiOriginal] = useState<RepairAiOriginal | null>(null);

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);

  const step1Ref = useRef<HTMLElement>(null);
  const step2Ref = useRef<HTMLElement>(null);
  const step2HeadingRef = useRef<HTMLHeadingElement>(null);
  const highlightTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (isResident) {
      setUnitId(RESIDENT_DEMO_UNIT_ID);
    } else if (paramUnit && data?.units.some((u) => u.id === paramUnit)) {
      setUnitId(paramUnit);
    }
  }, [isResident, paramUnit, data]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    };
  }, []);

  if (!data || !currentUser) return null;

  const activeStep = manualFallback || hasExtracted ? 2 : 1;

  const scrollToReviewForm = () => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.setTimeout(() => {
      step2Ref.current?.scrollIntoView({
        behavior: reduced ? 'auto' : 'smooth',
        block: 'start'
      });
      step2HeadingRef.current?.focus({ preventScroll: true });
      setHighlightStep2(true);
      if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = window.setTimeout(() => setHighlightStep2(false), 1500);
    }, 60);
  };

  const runExtraction = (sourceText: string) => {
    const trimmed = sourceText.trim();
    if (!trimmed) {
      setExtractError('กรุณาพิมพ์รายละเอียดอาการชำรุดก่อนกดให้ระบบช่วยกรอกข้อมูล');
      return;
    }
    setExtractError(null);
    setSubmitError(null);
    setExtracting(true);

    window.setTimeout(() => {
      const extracted = extractRepairFields(trimmed);
      setCategory(extracted.category);
      setLocationInUnit(extracted.locationInUnit);
      setUrgency(extracted.urgency);
      setSummary(extracted.summary);
      setMaskedPreview(extracted.maskedText);
      setMaskedCount(extracted.maskedCount);
      setAiOriginal({
        category: extracted.category,
        locationInUnit: extracted.locationInUnit,
        urgency: extracted.urgency,
        summary: extracted.summary
      });
      setHasExtracted(true);
      setExtracting(false);
      scrollToReviewForm();
    }, 240);
  };

  const handlePresetClick = (text: string) => {
    setRawText(text);
    setExtractError(null);
    if (!manualFallback) {
      runExtraction(text);
    }
  };

  const handleConfirmClear = () => {
    setRawText('');
    setExtractError(null);
    setSubmitError(null);
    setHasExtracted(false);
    setAiOriginal(null);
    setMaskedPreview('');
    setMaskedCount(0);
    setSummary('');
    setUrgency('NORMAL');
    setClearModalOpen(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!manualFallback && !hasExtracted) {
      setSubmitError('กรุณากดให้ระบบช่วยกรอกข้อมูลก่อน หรือเลือกกรอกแบบฟอร์มด้วยตนเอง');
      return;
    }
    if (!summary.trim()) {
      setSubmitError('กรุณาระบุสรุปอาการปัญหา');
      return;
    }

    setConfirmSubmitOpen(true);
  };

  const handleConfirmedRepairSubmit = () => {
    setConfirmSubmitOpen(false);
    const fallbackMasked = maskThaiPii(rawText || summary).maskedText;
    const edited = Boolean(
      aiOriginal &&
        (aiOriginal.category !== category ||
          aiOriginal.locationInUnit !== locationInUnit ||
          aiOriginal.urgency !== urgency ||
          aiOriginal.summary.trim() !== summary.trim())
    );

    const res = submitRepair({
      unitId,
      reporterName: isResident ? currentUser.fullName : `${currentUser.fullName} (รับแจ้งแทน)`,
      category,
      locationInUnit,
      urgency,
      summary: summary.trim(),
      rawText: rawText.trim() || summary.trim(),
      maskedText: maskedPreview || fallbackMasked,
      aiOriginal: manualFallback ? null : aiOriginal,
      userEdited: edited,
      isFallbackManual: manualFallback
    });

    if (!res.ok) {
      setSubmitError(res.error);
      return;
    }

    showToast(
      res.emailTriggered
        ? `ส่งคำร้อง ${res.repair.id} (อันตรายเร่งด่วน) และส่งอีเมลแจ้งผู้ดูแลแล้ว`
        : `ส่งคำร้องแจ้งซ่อม ${res.repair.id} เรียบร้อยแล้ว`,
      res.emailTriggered ? 'warning' : 'success'
    );

    const targetPath = isResident
      ? `/resident/repairs?ticket=${encodeURIComponent(res.repair.id)}`
      : `/admin/repairs?ticket=${encodeURIComponent(res.repair.id)}`;
    navigate(targetPath);
  };

  const showStep2Fields = manualFallback || hasExtracted;

  return (
    <div className="space-y-5 max-w-4xl mx-auto w-full">
      <h1 className="text-2xl font-bold text-slate-900">
        {isResident ? 'แจ้งซ่อมออนไลน์' : 'รับแจ้งซ่อมแทนพนักงาน'}
      </h1>

      <ProgressBar
        value={showStep2Fields ? 100 : 50}
        label={`ความคืบหน้าขั้นตอนแจ้งซ่อม (ขั้นที่ ${activeStep} จาก 2)`}
        valueLabel={`ขั้นที่ ${activeStep} / 2`}
        tone="brand"
        showHeader
      />

      {/* Compact 2-Step Indicator */}
      <ol aria-label="ขั้นตอนการแจ้งซ่อม" className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
        <li
          className={`p-3.5 rounded-xl border flex items-center gap-3 ${
            activeStep === 1
              ? 'bg-red-50/60 border-[#c8102e] text-slate-900 font-bold'
              : 'bg-white border-slate-200 text-slate-700'
          }`}
        >
          <span
            className={`w-7 h-7 rounded-full inline-flex items-center justify-center text-xs font-bold shrink-0 ${
              activeStep === 1 ? 'bg-[#c8102e] text-white' : 'bg-emerald-600 text-white'
            }`}
          >
            {activeStep > 1 ? <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> : '1'}
          </span>
          <span>1. ระบุห้องและอาการที่พบ</span>
        </li>
        <li
          className={`p-3.5 rounded-xl border flex items-center gap-3 ${
            activeStep === 2
              ? 'bg-red-50/60 border-[#c8102e] text-slate-900 font-bold'
              : 'bg-white border-slate-200 text-slate-600'
          }`}
        >
          <span
            className={`w-7 h-7 rounded-full inline-flex items-center justify-center text-xs font-bold shrink-0 ${
              activeStep === 2 ? 'bg-[#c8102e] text-white' : 'bg-slate-200 text-slate-700'
            }`}
          >
            2
          </span>
          <span>2. ตรวจสอบข้อมูลและยืนยันส่ง</span>
        </li>
      </ol>

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {/* Step 1 Card */}
        <section ref={step1Ref} className="app-card p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label htmlFor="repair-unit-select" className="block text-sm font-semibold text-slate-900 mb-1.5">
                บ้านพัก / ห้องพัก
              </label>
              {isResident ? (
                <div className="input-control bg-slate-100 text-slate-900 font-bold flex items-center">
                  ห้อง {RESIDENT_DEMO_UNIT_ID} (หอพักชาย อาคาร 1 ชั้น 2)
                </div>
              ) : (
                <select
                  id="repair-unit-select"
                  value={unitId}
                  onChange={(e) => setUnitId(e.target.value)}
                  className="input-control"
                >
                  {data.units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.id} — {u.zone}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer min-h-[44px]">
              <input
                type="checkbox"
                checked={manualFallback}
                onChange={(e) => {
                  const next = e.target.checked;
                  setManualFallback(next);
                  setExtractError(null);
                  setSubmitError(null);
                  if (next) scrollToReviewForm();
                }}
                className="w-4 h-4 accent-[#c8102e]"
              />
              <span className="text-sm font-semibold text-slate-800">กรอกแบบฟอร์มด้วยตนเอง</span>
            </label>
          </div>

          {!manualFallback && (
            <>
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-600">ข้อความตัวอย่างด่วน</div>
                <div className="flex flex-wrap gap-2">
                  {REPAIR_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handlePresetClick(preset.text)}
                      className="tab-pill text-xs sm:text-sm"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="repair-raw-text" className="text-sm font-semibold text-slate-900">
                    อาการชำรุดที่พบ <span className="text-[#c8102e]">*</span>
                  </label>
                  {rawText.trim().length > 0 && (
                    <button
                      type="button"
                      onClick={() => setClearModalOpen(true)}
                      className="btn-link text-xs"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>ล้างข้อความ</span>
                    </button>
                  )}
                </div>
                <textarea
                  id="repair-raw-text"
                  rows={4}
                  value={rawText}
                  onChange={(e) => {
                    setRawText(e.target.value);
                    if (extractError) setExtractError(null);
                  }}
                  placeholder="พิมพ์อาการเป็นภาษาไทย เช่น ปลั๊กไฟในห้องน้ำมีกลิ่นไหม้และไฟแลบ หรือ แอร์ไม่เย็นน้ำหยด"
                  className={`input-control py-3 leading-relaxed ${extractError ? 'input-invalid' : ''}`}
                />
                {extractError && (
                  <div
                    role="alert"
                    className="mt-2 p-3 rounded-xl bg-orange-50 border border-orange-300 text-orange-950 text-sm font-medium"
                  >
                    {extractError}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  {extracting && (
                    <Spinner size="sm" label="กำลังอ่านข้อความและช่วยกรอกข้อมูลให้..." />
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => runExtraction(rawText)}
                  disabled={extracting}
                  className="btn-primary text-sm"
                >
                  {extracting ? (
                    <Spinner size="sm" tone="white" />
                  ) : (
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{extracting ? 'กำลังกรอกข้อมูล...' : 'ให้ระบบช่วยกรอกข้อมูล'}</span>
                </button>
              </div>
            </>
          )}
        </section>

        {/* Step 2: Review & Edit 4 Structured Fields (Auto-scroll target!) */}
        {showStep2Fields && (
          <section
            ref={step2Ref}
            id="repair-review-section"
            className={`app-card p-5 sm:p-6 space-y-5 border-t-4 border-t-[#c8102e] transition-shadow ${
              highlightStep2 ? 'target-highlight' : ''
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2
                  ref={step2HeadingRef}
                  tabIndex={-1}
                  className="text-lg font-bold text-slate-900 focus:outline-none"
                >
                  {manualFallback ? 'รายละเอียดคำร้องแจ้งซ่อม' : 'ตรวจสอบและแก้ไขก่อนส่งคำร้อง'}
                </h2>
                {!manualFallback && (
                  <span className="status-pill bg-emerald-50 text-emerald-900 border border-emerald-200">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    ซ่อนข้อมูลส่วนตัว {maskedCount} จุด
                  </span>
                )}
              </div>

              {!manualFallback && (
                <button
                  type="button"
                  onClick={() =>
                    step1Ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                  className="btn-link text-xs"
                >
                  <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>แก้ข้อความเดิม</span>
                </button>
              )}
            </div>

            {!manualFallback && maskedPreview && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-700">
                <strong className="text-slate-900">ข้อความที่บันทึก:</strong> {maskedPreview}
              </div>
            )}

            {/* Dynamic Real-Time Synced Hazard Safety Banner */}
            {urgency === 'HAZARDOUS' && (
              <div
                id="hazard-alert-box"
                role="alert"
                className="rounded-xl p-4 hazard-surface space-y-1.5 text-orange-950"
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-6 h-6 text-orange-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-1 text-sm">
                    <div className="font-bold text-base">ระดับอันตรายเร่งด่วน — แจ้งเตือนผู้ดูแลทางอีเมลทันที</div>
                    <div className="flex items-center gap-1.5 font-bold text-orange-900">
                      <PhoneCall className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>เหตุฉุกเฉินไฟฟ้า/แก๊ส สับเบรกเกอร์หรือปิดวาล์ว และโทร รปภ. 1199 ทันที</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="field-category" className="block text-sm font-semibold text-slate-900 mb-1.5">
                  หมวดงาน <span className="text-[#c8102e]">*</span>
                </label>
                <select
                  id="field-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="input-control"
                >
                  {REPAIR_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="field-location" className="block text-sm font-semibold text-slate-900 mb-1.5">
                  ตำแหน่ง <span className="text-[#c8102e]">*</span>
                </label>
                <select
                  id="field-location"
                  value={locationInUnit}
                  onChange={(e) => setLocationInUnit(e.target.value)}
                  className="input-control"
                >
                  {REPAIR_LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 text-sm font-semibold text-slate-900 mb-1.5">
                  <span>ความเร่งด่วน</span>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600">
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>แก้ไขไม่ได้</span>
                  </span>
                </div>
                <div
                  id="field-urgency"
                  aria-readonly="true"
                  className="input-control bg-slate-100 border-slate-300 flex items-center justify-between gap-2 cursor-not-allowed select-none"
                >
                  <UrgencyBadge urgency={urgency} />
                  <span className="text-xs font-medium text-slate-600">ประเมินจากอาการอัตโนมัติ</span>
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="field-summary" className="block text-sm font-semibold text-slate-900 mb-1.5">
                สรุปอาการปัญหา <span className="text-[#c8102e]">*</span>
              </label>
              <textarea
                id="field-summary"
                rows={3}
                value={summary}
                onChange={(e) => {
                  const nextSummary = e.target.value;
                  setSummary(nextSummary);
                  if (manualFallback) {
                    setUrgency(extractRepairFields(nextSummary).urgency);
                  }
                  if (submitError) setSubmitError(null);
                }}
                placeholder="สรุปอาการสำคัญสั้นๆ"
                className={`input-control py-2.5 ${submitError ? 'input-invalid' : ''}`}
              />
            </div>

            {submitError && (
              <div role="alert" className="p-3.5 rounded-xl bg-orange-50 border border-orange-300 text-orange-950 text-sm font-medium">
                {submitError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => navigate(isResident ? '/resident/repairs' : '/admin/repairs')}
                className="btn-secondary text-sm"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className={urgency === 'HAZARDOUS' ? 'btn-hazard text-sm' : 'btn-primary text-sm'}
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>
                  {urgency === 'HAZARDOUS' ? 'ยืนยันส่งเคสอันตรายทันที' : 'ยืนยันส่งคำร้อง'}
                </span>
              </button>
            </div>
          </section>
        )}
      </form>

      <AccessibleModal
        open={clearModalOpen}
        onClose={() => setClearModalOpen(false)}
        title="ล้างข้อความแจ้งซ่อม"
        footer={
          <>
            <button type="button" onClick={() => setClearModalOpen(false)} className="btn-secondary text-sm">
              ยกเลิก
            </button>
            <button type="button" onClick={handleConfirmClear} className="btn-primary text-sm">
              ยืนยันล้างข้อความ
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-700">ต้องการล้างข้อความและผลการวิเคราะห์ที่กรอกไว้ใช่หรือไม่?</p>
      </AccessibleModal>

      <AccessibleModal
        open={confirmSubmitOpen}
        onClose={() => setConfirmSubmitOpen(false)}
        title={`ยืนยันส่งคำร้องแจ้งซ่อม — ห้อง ${unitId}`}
        footer={
          <>
            <button type="button" onClick={() => setConfirmSubmitOpen(false)} className="btn-secondary text-sm">
              กลับไปแก้ไข
            </button>
            <button
              type="button"
              onClick={handleConfirmedRepairSubmit}
              className={urgency === 'HAZARDOUS' ? 'btn-hazard text-sm' : 'btn-primary text-sm'}
            >
              ยืนยันส่งคำร้อง
            </button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-slate-800">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-slate-900">
                ห้อง {unitId} • {category} ({locationInUnit})
              </span>
              <UrgencyBadge urgency={urgency} />
            </div>
            <div className="text-slate-700">{summary}</div>
          </div>
          {urgency === 'HAZARDOUS' && (
            <div role="status" className="p-3 rounded-xl bg-orange-50 border border-orange-300 text-xs font-bold text-orange-950">
              ระดับอันตรายเร่งด่วน: ระบบจะแจ้งเตือนอีเมลผู้ดูแลบ้านพักทันทีหลังกดยืนยัน
            </div>
          )}
        </div>
      </AccessibleModal>
    </div>
  );
};
