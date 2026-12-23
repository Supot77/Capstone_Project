import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Baby,
  Banknote,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileCheck2,
  Flame,
  Hammer,
  MapPin,
  PawPrint,
  ShieldAlert,
  Sparkles,
  Star,
  Users
} from 'lucide-react';
import { DEPT_LABELS, formatThaiDate } from '../domain/formatters';
import type {
  ExecutiveCostAnalytics,
  ExecutiveHousingModelSummary,
  ExecutiveZoneContextSummary,
  PreMoveInOverview,
  PreventiveLifecycleOverview,
  SatisfactionAnalytics
} from '../domain/executiveAnalytics';
import { ProgressRing } from './ProgressIndicators';

export function formatThb(amount: number): string {
  return `${Math.round(amount).toLocaleString('th-TH')}\u00a0฿`;
}

// ============================================================
// 0. EXECUTIVE ATTENTION STRIP (SPOTLIGHT WHAT NEEDS FOCUS NOW)
// ============================================================
export interface AttentionSignal {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  metric: string;
  detail: string;
  actionLabel: string;
  onAction: () => void;
}

export const ExecutiveAttentionStrip: React.FC<{ signals: AttentionSignal[] }> = ({ signals }) => {
  if (signals.length === 0) return null;

  return (
    <section
      aria-label="จุดที่ควรเน้นและต้องจับตาสำหรับผู้บริหาร"
      className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs space-y-3"
    >
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#c8102e]/10 text-[#c8102e]">
          <AlertTriangle className="w-4 h-4" aria-hidden="true" />
        </span>
        <h2 className="text-base font-bold text-slate-900">จุดที่ต้องจับตาตอนนี้</h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {signals.map((sig) => {
          const styleMap =
            sig.severity === 'critical'
              ? {
                  card: 'border-red-200 bg-red-50/70 hover:border-[#c8102e]',
                  badge: 'bg-[#c8102e] text-white',
                  metric: 'text-[#991b1b]',
                  cta: 'text-[#c8102e]'
                }
              : sig.severity === 'warning'
                ? {
                    card: 'border-amber-200 bg-amber-50/70 hover:border-amber-400',
                    badge: 'bg-amber-600 text-white',
                    metric: 'text-amber-950',
                    cta: 'text-amber-900'
                  }
                : {
                    card: 'border-emerald-200 bg-emerald-50/60 hover:border-emerald-400',
                    badge: 'bg-emerald-700 text-white',
                    metric: 'text-emerald-900',
                    cta: 'text-emerald-800'
                  };

          return (
            <button
              key={sig.id}
              type="button"
              onClick={sig.onAction}
              className={`text-left rounded-xl border p-3.5 transition-all flex flex-col justify-between gap-2.5 min-h-[112px] cursor-pointer ${styleMap.card}`}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800">{sig.title}</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${styleMap.badge}`}>
                    {sig.severity === 'critical' ? 'เร่งด่วน' : sig.severity === 'warning' ? 'ติดตาม' : 'พร้อมใช้'}
                  </span>
                </div>
                <div className={`text-xl font-extrabold tabular-nums leading-tight ${styleMap.metric}`}>
                  {sig.metric}
                </div>
                <div className="text-xs text-slate-700 leading-snug">{sig.detail}</div>
              </div>
              <div className={`inline-flex items-center gap-1 text-xs font-bold ${styleMap.cta}`}>
                <span>{sig.actionLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};

// ============================================================
// 1. PLAN VS ACTUAL BULLET VISUAL + SPECIAL OVER-QUOTA MODELS
// ============================================================
export const PlanVsActualVisual: React.FC<{
  model: ExecutiveHousingModelSummary;
  compact?: boolean;
  onViewAll?: () => void;
}> = ({ model, compact = false, onViewAll }) => {
  return (
    <section className="app-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 className="text-base sm:text-lg font-bold text-slate-900 inline-flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#c8102e]" aria-hidden="true" />
            <span>โควตา Plan vs Actual</span>
          </h2>
          <div className="flex items-center gap-2.5 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-slate-700" aria-hidden="true" />
              พักจริง
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-0.5 h-3 bg-slate-900 inline-block" aria-hidden="true" />
              แผนโควตา
            </span>
          </div>
        </div>
        {onViewAll && (
          <button type="button" onClick={onViewAll} className="btn-link text-xs sm:text-sm no-print">
            <span>ดูทั้งหมด</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Model Split Summary Pills */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-1">
          <div className="text-xs font-semibold text-slate-600">โมเดลบ้านพักเดี่ยว (โซน A–B)</div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xl font-extrabold text-slate-900 tabular-nums">
              {model.houseModelActual} / {model.houseModelPlan}
            </span>
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
              ว่างพร้อมอยู่ {model.houseModelVacantReady} หลัง
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-1">
          <div className="text-xs font-semibold text-slate-600">โมเดลหอพัก (อาคาร 1–2)</div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xl font-extrabold text-slate-900 tabular-nums">
              {model.dormModelActual} / {model.dormModelPlan}
            </span>
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
              ว่างพร้อมอยู่ {model.dormModelVacantReady} ห้อง
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 space-y-1">
          <div className="text-xs font-semibold text-amber-950 inline-flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
            <span>โมเดลพิเศษเกินโควตา</span>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
            <span className={`${compact ? 'text-lg' : 'text-xl'} font-extrabold text-amber-950 tabular-nums whitespace-nowrap`}>
              {model.specialModels.length} กรณี
            </span>
            <span className="text-[11px] font-semibold text-amber-900 whitespace-nowrap">
              ใช้งาน {model.specialModels.filter((s) => s.status === 'ACTIVE').length} • รอ{' '}
              {model.specialModels.filter((s) => s.status === 'PENDING_REVIEW').length}
            </span>
          </div>
        </div>
      </div>

      {/* Bullet Bars per Department */}
      <div className="space-y-3">
        {model.departments.map((d) => {
          const totalPlan = Math.max(1, d.housePlan + d.dormPlan);
          const totalActual = d.houseActual + d.dormActual + d.specialExtraSlots;
          const scaleMax = Math.max(totalPlan + 1, totalActual + 1);
          const planMarkerPct = Math.round((totalPlan / scaleMax) * 100);
          const actualFillPct = Math.min(100, Math.round(((d.houseActual + d.dormActual) / scaleMax) * 100));
          const specialFillPct = Math.min(
            100 - actualFillPct,
            Math.round((d.specialExtraSlots / scaleMax) * 100)
          );

          const barColor =
            d.alertLevel === 'FULL'
              ? '#c8102e'
              : d.alertLevel === 'HIGH'
                ? '#d97706'
                : '#334155';

          return (
            <div
              key={d.code}
              className={`rounded-xl border p-3 space-y-2 ${
                d.alertLevel === 'FULL'
                  ? 'border-red-200 bg-red-50/35'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="font-bold text-slate-900">{d.name}</span>
                  {d.alertLevel === 'FULL' && (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#c8102e] text-white">
                      เต็มโควตา
                    </span>
                  )}
                  {d.specialExtraSlots > 0 && (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-300">
                      +{d.specialExtraSlots} โมเดลพิเศษ
                    </span>
                  )}
                </div>
                <div className="text-xs font-semibold text-slate-700 tabular-nums">
                  พักจริง <strong className="text-slate-900">{d.houseActual + d.dormActual}</strong> / แผน{' '}
                  <strong>{totalPlan}</strong> หน่วย ({d.utilizationPct}%)
                </div>
              </div>

              {/* Bullet Bar with vertical Plan target tick */}
              <div className="relative h-5 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden">
                <div
                  className="h-full transition-all duration-300"
                  style={{ width: `${actualFillPct}%`, backgroundColor: barColor }}
                />
                {d.specialExtraSlots > 0 && (
                  <div
                    className="absolute top-0 bottom-0"
                    style={{
                      left: `${actualFillPct}%`,
                      width: `${specialFillPct}%`,
                      backgroundColor: '#f59e0b'
                    }}
                    title="โควตาโมเดลพิเศษ"
                  />
                )}
                {/* Plan target line */}
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-slate-900"
                  style={{ left: `${planMarkerPct}%` }}
                  title={`แผนโควตา ${totalPlan} หน่วย`}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 tabular-nums">
                <span>
                  บ้านเดี่ยว: <strong className="text-slate-800">{d.houseActual}/{d.housePlan}</strong> • หอพัก:{' '}
                  <strong className="text-slate-800">{d.dormActual}/{d.dormPlan}</strong>
                </span>
                <span>
                  กำลังคน: <strong className="text-slate-800">{d.headcountActual}/{d.headcountPlan} คน</strong>
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Special Over-Quota Model Details (shown fully in non-compact mode) */}
      {!compact && model.specialModels.length > 0 && (
        <div className="pt-2 space-y-2.5">
          <div className="text-xs font-bold text-slate-800">โมเดลพิเศษเกินโควตา</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {model.specialModels.map((sp) => (
              <div
                key={sp.id}
                className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    {sp.id} • {sp.departmentName} ({sp.unitId})
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      sp.status === 'ACTIVE'
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-amber-200 text-amber-950'
                    }`}
                  >
                    {sp.status === 'ACTIVE' ? 'อนุมัติใช้งานแล้ว' : 'รอพิจารณาในที่ประชุม'}
                  </span>
                </div>
                <div className="text-xs font-semibold text-amber-950">{sp.housingModelLabel}</div>
                <div className="text-xs text-slate-700">เหตุผล: {sp.reason}</div>
                <div className="text-[11px] text-slate-600">ระยะเวลา: {sp.effectivePeriod}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};

// ============================================================
// 2. REPAIR COST (ESTIMATED VS ACTUAL) + JR PIPELINE VISUAL
// ============================================================
export const CostAndJrVisual: React.FC<{
  cost: ExecutiveCostAnalytics;
  compact?: boolean;
  onInspectUnit?: (unitId: string) => void;
  onViewAll?: () => void;
}> = ({ cost, compact = false, onInspectUnit, onViewAll }) => {
  const totalTickets = Math.max(1, cost.noJrCount + cost.jrPendingCount + cost.jrApprovedCount);
  const noJrPct = Math.round((cost.noJrCount / totalTickets) * 100);
  const jrApprovedPct = Math.round((cost.jrApprovedCount / totalTickets) * 100);
  const jrPendingPct = Math.max(0, 100 - noJrPct - jrApprovedPct);
  const maxUnitCost = Math.max(1, ...cost.topCostUnits.map((u) => Math.max(u.estimatedTotal, u.actualTotal)));
  const maxTechCost = Math.max(1, ...cost.byTechGroup.map((t) => Math.max(t.estimatedTotal, t.actualTotal)));

  return (
    <section className="app-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-base sm:text-lg font-bold text-slate-900 inline-flex items-center gap-2">
            <Banknote className="w-5 h-5 text-[#c8102e]" aria-hidden="true" />
            <span>งบซ่อมบำรุง &amp; ใบ JR</span>
          </h2>
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 tabular-nums">
            ใบ JR ≥ {formatThb(cost.jrThresholdThb)}
          </span>
        </div>
        {onViewAll && (
          <button type="button" onClick={onViewAll} className="btn-link text-xs sm:text-sm no-print">
            <span>ดูทั้งหมด</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Top 3 Financial KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3">
          <div className="text-xs font-semibold text-slate-600">งบประเมินรวม</div>
          <div className={`${compact ? 'text-lg' : 'text-xl'} font-extrabold text-slate-900 tabular-nums whitespace-nowrap mt-0.5`}>
            {formatThb(cost.totalEstimatedThb)}
          </div>
          <div className="text-[11px] text-slate-600 tabular-nums">{cost.items.length} ใบงาน</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3">
          <div className="text-xs font-semibold text-slate-600">จ่ายจริง (ปิดงานแล้ว)</div>
          <div className="flex flex-wrap items-baseline gap-1.5 mt-0.5">
            <span className={`${compact ? 'text-lg' : 'text-xl'} font-extrabold text-slate-900 tabular-nums whitespace-nowrap`}>
              {formatThb(cost.totalActualCompletedThb)}
            </span>
            <span
              className={`text-[11px] font-bold px-2 py-0.5 rounded-full tabular-nums whitespace-nowrap ${
                cost.varianceThb > 0
                  ? 'bg-red-100 text-[#991b1b]'
                  : 'bg-emerald-100 text-emerald-900'
              }`}
            >
              {cost.varianceThb > 0 ? '+' : ''}
              {cost.variancePct}%
            </span>
          </div>
          <div className="text-[11px] text-slate-600 tabular-nums">
            ประเมิน {formatThb(cost.completedEstimatedThb)}
          </div>
        </div>

        <div
          className={`rounded-xl border p-3 ${
            cost.jrPendingCount > 0
              ? 'border-amber-300 bg-amber-50/70'
              : 'border-slate-200 bg-slate-50/80'
          }`}
        >
          <div className="text-xs font-semibold text-amber-950 inline-flex items-center gap-1">
            <FileCheck2 className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
            <span>ใบ JR</span>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 mt-0.5">
            <span className={`${compact ? 'text-lg' : 'text-xl'} font-extrabold text-amber-950 tabular-nums whitespace-nowrap`}>
              {cost.jrPendingCount} รออนุมัติ
            </span>
            <span className="text-xs font-bold text-slate-700 tabular-nums whitespace-nowrap">
              ผ่าน {cost.jrApprovedCount}
            </span>
          </div>
          <div className="text-[11px] text-amber-900 tabular-nums">
            รอ {formatThb(cost.jrPendingBudgetThb)}
          </div>
        </div>
      </div>

      {/* JR Pipeline Stacked Proportion Bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
          <span>สัดส่วนงานซ่อมทั่วไป vs เคสออกใบ JR</span>
          <span className="tabular-nums">รวม {totalTickets} ใบงาน</span>
        </div>
        <div
          className="h-4 w-full rounded-full overflow-hidden flex bg-slate-100 border border-slate-200"
          role="img"
          aria-label={`งานทั่วไป ${cost.noJrCount} รายการ, อนุมัติใบ JR แล้ว ${cost.jrApprovedCount} รายการ, รออนุมัติใบ JR ${cost.jrPendingCount} รายการ`}
        >
          <div style={{ width: `${noJrPct}%` }} className="bg-slate-600 h-full" />
          <div style={{ width: `${jrApprovedPct}%` }} className="bg-emerald-600 h-full" />
          <div style={{ width: `${jrPendingPct}%` }} className="bg-amber-500 h-full" />
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-700">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-slate-600" aria-hidden="true" />
            ซ่อมทั่วไปไม่ต้องขอ JR: <strong>{cost.noJrCount}</strong> ({noJrPct}%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600" aria-hidden="true" />
            อนุมัติใบ JR แล้ว: <strong>{cost.jrApprovedCount}</strong> ({jrApprovedPct}%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" aria-hidden="true" />
            รออนุมัติใบ JR: <strong className="text-amber-900">{cost.jrPendingCount}</strong> ({jrPendingPct}%)
          </span>
        </div>
      </div>

      {/* Top-5 Highest Cost Units (Paired Estimated vs Actual Horizontal Bars) */}
      <div className="space-y-2.5 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold text-slate-900">5 อันดับต้นทุนซ่อมสูงสุด</div>
          <div className="flex items-center gap-3 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-slate-300" aria-hidden="true" />
              ประเมิน
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#c8102e]" aria-hidden="true" />
              จ่ายจริง
            </span>
          </div>
        </div>

        <div className="space-y-2.5">
          {cost.topCostUnits.slice(0, compact ? 4 : 5).map((u, idx) => {
            const estW = Math.max(8, Math.round((u.estimatedTotal / maxUnitCost) * 100));
            const actW = Math.max(8, Math.round((u.actualTotal / maxUnitCost) * 100));
            const overBudget = u.actualTotal > u.estimatedTotal;

            return (
              <button
                key={u.unitId}
                type="button"
                onClick={() => onInspectUnit?.(u.unitId)}
                className="w-full text-left rounded-xl border border-slate-200 bg-slate-50/70 hover:border-red-300 hover:bg-white p-2.5 transition-colors space-y-1.5 cursor-pointer"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-md bg-slate-900 text-white font-bold inline-flex items-center justify-center text-[11px]">
                      {idx + 1}
                    </span>
                    <strong className="text-slate-900">{u.unitId}</strong>
                    <span className="text-slate-600">
                      ({u.building} • {u.repairCount} ครั้ง • เด่น: {u.topCategory})
                    </span>
                    {u.jrCount > 0 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-950">
                        ใบ JR {u.jrCount}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 tabular-nums">
                    <span className="text-slate-500">ประเมิน {formatThb(u.estimatedTotal)}</span>
                    <strong className={overBudget ? 'text-[#c8102e]' : 'text-emerald-800'}>
                      จริง {formatThb(u.actualTotal)}
                    </strong>
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="h-2 rounded-full bg-slate-200/70 overflow-hidden">
                    <div className="h-full rounded-full bg-slate-400" style={{ width: `${estW}%` }} />
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-200/70 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${actW}%`,
                        backgroundColor: overBudget ? '#c8102e' : '#059669'
                      }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3 Technician Groups Cost Split (shown in full mode) */}
      {!compact && (
        <div className="pt-2 border-t border-slate-200 space-y-2.5">
          <div className="text-xs font-bold text-slate-900">งบซ่อมแยกตาม 3 กลุ่มช่าง</div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {cost.byTechGroup.map((tg) => {
              const wPct = Math.max(10, Math.round((tg.actualTotal / maxTechCost) * 100));
              return (
                <div key={tg.code} className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">{tg.label}</span>
                    <span className="text-[11px] font-semibold text-slate-600 tabular-nums">
                      {tg.ticketCount} งาน
                    </span>
                  </div>
                  <div className="text-lg font-extrabold text-slate-900 tabular-nums">
                    {formatThb(tg.actualTotal)}
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${wPct}%`, backgroundColor: tg.color }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-600 tabular-nums">
                    <span>ประเมิน {formatThb(tg.estimatedTotal)}</span>
                    <span>ใบ JR {tg.jrCount} เคส</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};

// ============================================================
// 3. PRE-MOVE-IN MAJOR REPAIR HANDOVER TRACKER
// ============================================================
const STAGE_LABELS = ['ประเมินราคา', 'รออนุมัติงบ HR', 'กำลังซ่อม', 'ส่งมอบแล้ว'] as const;

export const PreMoveInHandoverVisual: React.FC<{
  overview: PreMoveInOverview;
  onInspectUnit?: (unitId: string) => void;
}> = ({ overview, onInspectUnit }) => {
  return (
    <section className="app-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <h2 className="text-base sm:text-lg font-bold text-slate-900 inline-flex items-center gap-2">
          <Hammer className="w-5 h-5 text-[#c8102e]" aria-hidden="true" />
          <span>ซ่อมใหญ่ก่อนเข้าพัก</span>
        </h2>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 font-bold tabular-nums">
            กำลังซ่อม {overview.activeCount} หลัง
          </span>
          {overview.delayedCount > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-[#c8102e] text-white font-bold tabular-nums">
              ล่าช้า {overview.delayedCount} หลัง
            </span>
          )}
        </div>
      </div>

      <div className="space-y-3">
        {overview.cases.map((c) => {
          const isDelayed = c.stage !== 'HANDED_OVER' && c.delayDays > 0;
          const isDone = c.stage === 'HANDED_OVER';

          return (
            <div
              key={c.id}
              className={`rounded-xl border p-3.5 space-y-2.5 ${
                isDelayed
                  ? 'border-red-300 bg-red-50/50'
                  : isDone
                    ? 'border-emerald-200 bg-emerald-50/35'
                    : 'border-slate-200 bg-slate-50/60'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onInspectUnit?.(c.unitId)}
                      className="text-sm font-extrabold text-slate-900 hover:text-[#c8102e] underline-offset-2 hover:underline cursor-pointer"
                    >
                      {c.unitId} ({c.building})
                    </button>
                    <span className="text-xs font-medium text-slate-600">{c.departmentLabel}</span>
                    {isDelayed ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#c8102e] text-white">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        ล่าช้า {c.delayDays} วัน
                      </span>
                    ) : isDone ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-700 text-white">
                        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                        ส่งมอบตรงเวลา
                      </span>
                    ) : (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-300">
                        {STAGE_LABELS[c.stageStep - 1]}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-700">{c.scopeSummary}</div>
                </div>

                <div className="text-right text-xs tabular-nums shrink-0">
                  <div className="font-bold text-slate-900">งบประเมิน {formatThb(c.estimatedCostThb)}</div>
                  {c.actualCostThb !== null && (
                    <div className="text-emerald-800 font-semibold">จ่ายจริง {formatThb(c.actualCostThb)}</div>
                  )}
                </div>
              </div>

              {/* 4-Stage Visual Progress Strip */}
              <div className="grid grid-cols-4 gap-1.5">
                {STAGE_LABELS.map((lbl, idx) => {
                  const stepNum = idx + 1;
                  const done = stepNum <= c.stageStep;
                  const active = stepNum === c.stageStep && !isDone;
                  return (
                    <div key={lbl} className="space-y-1">
                      <div
                        className={`h-2 rounded-full ${
                          done
                            ? isDelayed && active
                              ? 'bg-[#c8102e]'
                              : isDone
                                ? 'bg-emerald-600'
                                : 'bg-slate-800'
                            : 'bg-slate-200'
                        }`}
                      />
                      <div
                        className={`text-[10px] sm:text-[11px] leading-tight truncate ${
                          done ? 'font-bold text-slate-900' : 'text-slate-500'
                        }`}
                      >
                        {stepNum}. {lbl}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-700 pt-0.5">
                <span>
                  คาดการณ์ส่งมอบ: <strong>{formatThaiDate(c.expectedHandoverDate)}</strong>
                  {c.actualHandoverDate && (
                    <>
                      {' '}
                      • เสร็จจริง: <strong className="text-emerald-800">{formatThaiDate(c.actualHandoverDate)}</strong>
                    </>
                  )}
                </span>
                {c.bottleneckNote && (
                  <span className="font-semibold text-[#991b1b]">จุดติดขัด: {c.bottleneckNote}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

// ============================================================
// 4. RESIDENT CONFIRMATION & 3–5 STAR SATISFACTION VISUAL
// ============================================================
export const SatisfactionVisual: React.FC<{
  satisfaction: SatisfactionAnalytics;
}> = ({ satisfaction }) => {
  return (
    <section className="app-card p-5 space-y-4">
      <div className="border-b border-slate-200 pb-3">
        <h2 className="text-base sm:text-lg font-bold text-slate-900 inline-flex items-center gap-2">
          <Star className="w-5 h-5 text-amber-500 fill-amber-400" aria-hidden="true" />
          <span>ความพึงพอใจและปิดงาน</span>
        </h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
        {/* Average Star Hero */}
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 flex items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-amber-950">คะแนนพึงพอใจเฉลี่ย</div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-extrabold text-slate-900 tabular-nums">
                {satisfaction.avgRating.toFixed(1)}
              </span>
              <span className="text-sm font-semibold text-slate-600">/ 5.0</span>
            </div>
            <div className="flex items-center gap-0.5" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((n) => (
                <Star
                  key={n}
                  className={`w-4 h-4 ${
                    n <= Math.round(satisfaction.avgRating)
                      ? 'text-amber-500 fill-amber-400'
                      : 'text-slate-300'
                  }`}
                />
              ))}
            </div>
            <div className="text-[11px] text-slate-600">จากผู้พักที่กดประเมิน {satisfaction.ratedCount} งาน</div>
          </div>

          <ProgressRing
            value={satisfaction.confirmationRatePct}
            size={68}
            strokeWidth={6}
            tone="success"
            label="อัตรากดรับงาน"
          />
        </div>

        {/* 5-star to <=2-star horizontal bars */}
        <div className="space-y-2">
          {satisfaction.starDistribution.map((b) => {
            const barCol =
              b.stars >= 5
                ? '#059669'
                : b.stars === 4
                  ? '#10b981'
                  : b.stars === 3
                    ? '#f59e0b'
                    : '#c8102e';
            return (
              <div key={b.stars} className="flex items-center gap-2 text-xs">
                <span className="w-28 font-semibold text-slate-700 shrink-0">{b.label}</span>
                <div className="flex-1 h-3 rounded-full bg-slate-100 border border-slate-200 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${Math.max(b.count > 0 ? 6 : 0, b.sharePct)}%`, backgroundColor: barCol }}
                  />
                </div>
                <span className="w-16 text-right font-bold text-slate-900 tabular-nums shrink-0">
                  {b.count} ({b.sharePct}%)
                </span>
              </div>
            );
          })}
          <div className="text-[11px] text-slate-600 pt-1">
            ยืนยันรับงานแล้ว <strong>{satisfaction.confirmedByResidentCount}/{satisfaction.completedTotal}</strong> งาน
            {satisfaction.awaitingResidentConfirmCount > 0 && (
              <>
                {' '}
                • <span className="text-amber-900 font-semibold">รอผู้พักกดรับงาน {satisfaction.awaitingResidentConfirmCount} งาน</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* 3 Tech Groups Score Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
        {satisfaction.byTechGroup.map((tg) => (
          <div
            key={tg.code}
            className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 flex items-center justify-between gap-2"
          >
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 truncate">{tg.label}</div>
              <div className="text-[11px] text-slate-600">{tg.ratedCount} รีวิว</div>
            </div>
            <span className="inline-flex items-center gap-1 text-sm font-extrabold text-slate-900 tabular-nums shrink-0">
              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" aria-hidden="true" />
              {tg.avgRating.toFixed(1)}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
};

// ============================================================
// 5. RESIDENTIAL ZONE CONTEXT MATRIX (KIDS / PETS / EXTERNAL)
// ============================================================
export const ZoneContextVisual: React.FC<{
  summary: ExecutiveZoneContextSummary;
  onOpenMap: (preset?: string) => void;
}> = ({ summary, onOpenMap }) => {
  return (
    <section className="app-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <h2 className="text-base sm:text-lg font-bold text-slate-900 inline-flex items-center gap-2">
          <MapPin className="w-5 h-5 text-[#c8102e]" aria-hidden="true" />
          <span>บริบทโซนที่พัก</span>
        </h2>
        <button type="button" onClick={() => onOpenMap()} className="btn-primary text-xs sm:text-sm no-print">
          <span>ผัง 3 มิติ</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Aggregate Context Strip */}
      <div className="grid grid-cols-3 gap-2.5 text-center">
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5">
          <div className="inline-flex items-center gap-1 text-xs font-semibold text-amber-950">
            <Baby className="w-3.5 h-3.5" aria-hidden="true" />
            <span>ครอบครัวเด็กเล็ก</span>
          </div>
          <div className="text-xl font-extrabold text-amber-950 tabular-nums mt-0.5">
            {summary.totalKidsHouseholds} หลัง
          </div>
        </div>
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5">
          <div className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-900">
            <PawPrint className="w-3.5 h-3.5" aria-hidden="true" />
            <span>เลี้ยงหมา/แมว</span>
          </div>
          <div className="text-xl font-extrabold text-emerald-900 tabular-nums mt-0.5">
            {summary.totalPetHouseholds} หลัง
          </div>
        </div>
        <div className="rounded-xl bg-sky-50 border border-sky-200 p-2.5">
          <div className="inline-flex items-center gap-1 text-xs font-semibold text-sky-900">
            <Users className="w-3.5 h-3.5" aria-hidden="true" />
            <span>ขอพักบุคคลภายนอก</span>
          </div>
          <div className="text-xl font-extrabold text-sky-900 tabular-nums mt-0.5">
            {summary.totalExternalRelatives} กรณี
          </div>
        </div>
      </div>

      {/* 4 Zone Matrix Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {summary.zones.map((z) => {
          const occPct = z.totalUnits > 0 ? Math.round((z.occupiedUnits / z.totalUnits) * 100) : 0;
          return (
            <div
              key={z.building}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-slate-900">{z.displayLabel}</div>
                  <div className="text-[11px] text-slate-600">
                    พักอยู่ {z.occupiedUnits}/{z.totalUnits} หน่วย ({occPct}%)
                  </div>
                </div>
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                    z.vacantReadyUnits > 0
                      ? 'bg-emerald-100 text-emerald-900'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  ว่างพร้อมอยู่ {z.vacantReadyUnits}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border ${
                    z.kidsHouseholds > 0
                      ? 'bg-amber-50 text-amber-950 border-amber-200'
                      : 'bg-white text-slate-500 border-slate-200'
                  }`}
                >
                  <Baby className="w-3 h-3" aria-hidden="true" />
                  เด็กเล็ก {z.kidsHouseholds}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border ${
                    z.petHouseholds > 0
                      ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                      : 'bg-white text-slate-500 border-slate-200'
                  }`}
                >
                  <PawPrint className="w-3 h-3" aria-hidden="true" />
                  สัตว์เลี้ยง {z.petHouseholds}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border ${
                    z.externalRelativeCases > 0
                      ? 'bg-sky-50 text-sky-900 border-sky-200'
                      : 'bg-white text-slate-500 border-slate-200'
                  }`}
                >
                  <Users className="w-3 h-3" aria-hidden="true" />
                  บุคคลภายนอก {z.externalRelativeCases}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1 text-[11px] text-slate-600">
                <span className="font-semibold text-slate-700">แผนก:</span>
                {z.departments.length > 0 ? (
                  z.departments.map((code) => (
                    <span
                      key={code}
                      className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-700"
                    >
                      {(DEPT_LABELS[code] || code).replace('ฝ่าย', '')}
                    </span>
                  ))
                ) : (
                  <span>—</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

// ============================================================
// 6. PREVENTIVE EQUIPMENT-AGE LIFECYCLE VISUAL
// ============================================================
export const PreventiveLifecycleVisual: React.FC<{
  preventive: PreventiveLifecycleOverview;
  onViewMaintenance?: () => void;
}> = ({ preventive, onViewMaintenance }) => {
  const total = Math.max(1, preventive.total);
  const overduePct = Math.round((preventive.overdueCount / total) * 100);
  const dueSoonPct = Math.round((preventive.dueSoonCount / total) * 100);
  const okPct = Math.max(0, 100 - overduePct - dueSoonPct);

  return (
    <section className="app-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <h2 className="text-base sm:text-lg font-bold text-slate-900 inline-flex items-center gap-2">
          <CalendarClock className="w-5 h-5 text-[#c8102e]" aria-hidden="true" />
          <span>บำรุงรักษาเชิงรุกตามรอบ</span>
        </h2>
        {onViewMaintenance && (
          <button type="button" onClick={onViewMaintenance} className="btn-link text-xs sm:text-sm no-print">
            <span>ดูทั้งหมด</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Stacked Status Bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="text-slate-700">สถานะความตรงรอบบำรุงรักษา</span>
          <span className="text-slate-900 tabular-nums">ตรงรอบ {preventive.compliancePct}%</span>
        </div>
        <div
          className="h-4 w-full rounded-full overflow-hidden flex bg-slate-100 border border-slate-200"
          role="img"
          aria-label={`เลยกำหนด ${preventive.overdueCount} รายการ, ใกล้ครบกำหนด ${preventive.dueSoonCount} รายการ, ปกติ ${preventive.onTrackCount} รายการ`}
        >
          <div style={{ width: `${overduePct}%` }} className="bg-[#c8102e] h-full" />
          <div style={{ width: `${dueSoonPct}%` }} className="bg-amber-500 h-full" />
          <div style={{ width: `${okPct}%` }} className="bg-emerald-600 h-full" />
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-700">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#c8102e]" aria-hidden="true" />
            เลยกำหนด: <strong className="text-[#991b1b]">{preventive.overdueCount}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" aria-hidden="true" />
            ใกล้ครบกำหนด (≤30 วัน): <strong className="text-amber-900">{preventive.dueSoonCount}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600" aria-hidden="true" />
            อยู่ในรอบปกติ: <strong className="text-emerald-800">{preventive.onTrackCount}</strong>
          </span>
        </div>
      </div>

      {/* Sorted Equipment Schedule Rows */}
      <div className="space-y-2">
        {preventive.items.map((item) => {
          const isOverdue = item.dueStatus === 'OVERDUE';
          const isSoon = item.dueStatus === 'DUE_SOON';
          return (
            <div
              key={item.id}
              className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2 ${
                isOverdue
                  ? 'border-red-300 bg-red-50/55'
                  : isSoon
                    ? 'border-amber-200 bg-amber-50/50'
                    : 'border-slate-200 bg-slate-50/60'
              }`}
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                    {item.equipmentGroup}
                  </span>
                  <span className="text-xs font-bold text-slate-900">{item.title}</span>
                </div>
                <div className="text-[11px] text-slate-600">
                  พื้นที่: {item.area} • รอบทุก {item.intervalMonths} เดือน • กำหนดถัดไป {formatThaiDate(item.nextDueDate)}
                </div>
              </div>

              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-full shrink-0 tabular-nums inline-flex items-center gap-1 ${
                  isOverdue
                    ? 'bg-[#c8102e] text-white'
                    : isSoon
                      ? 'bg-amber-600 text-white'
                      : 'bg-emerald-100 text-emerald-900'
                }`}
              >
                {isOverdue ? (
                  <>
                    <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                    เลยกำหนด {Math.abs(item.daysUntilDue)} วัน
                  </>
                ) : isSoon ? (
                  <>
                    <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                    อีก {item.daysUntilDue} วัน
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    อีก {item.daysUntilDue} วัน
                  </>
                )}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
};
