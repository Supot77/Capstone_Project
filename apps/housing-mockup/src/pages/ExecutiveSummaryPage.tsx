import React, { useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Banknote,
  Box,
  Building2,
  CalendarClock,
  ClipboardCheck,
  Flame,
  LayoutGrid,
  Printer
} from 'lucide-react';
import {
  buildRepairInspectUrl,
  computeBuildingRepairSummary,
  sortRepairsByPriority
} from '../domain/housingRules';
import {
  computeRoleInboxCounts,
  deriveSpecialModelsForAnalytics,
  ensureOnboardingCases
} from '../domain/onboardingWorkflow';
import {
  computeExecutiveCostAnalytics,
  computeExecutiveHousingModels,
  computePreMoveInHandoverOverview,
  computePreventiveLifecycleOverview,
  computeSatisfactionAnalytics,
  computeZoneContextSummary
} from '../domain/executiveAnalytics';
import { useHousing } from '../context/HousingContext';
import { UrgencyBadge } from '../components/StatusBadges';
import { ProgressRing } from '../components/ProgressIndicators';
import { DonutChart, HorizontalBarChart, VerticalColumnChart } from '../components/SummaryCharts';
import { RepairAnalyticsPanel } from '../components/RepairAnalyticsPanel';
import {
  CostAndJrVisual,
  ExecutiveAttentionStrip,
  PlanVsActualVisual,
  PreMoveInHandoverVisual,
  PreventiveLifecycleVisual,
  SatisfactionVisual,
  ZoneContextVisual,
  formatThb,
  type AttentionSignal
} from '../components/ExecutiveVisualPanels';

type ExecutiveFocusTab = 'overview' | 'quota' | 'cost' | 'preventive';

const EXEC_TABS: Array<{ id: ExecutiveFocusTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'ภาพรวม & จุดต้องจับตา', icon: LayoutGrid },
  { id: 'quota', label: 'โควตา & บริบทโซน', icon: Building2 },
  { id: 'cost', label: 'งบซ่อม • ใบ JR • พึงพอใจ', icon: Banknote },
  { id: 'preventive', label: 'เชิงรุก & Heatmap', icon: CalendarClock }
];

export const ExecutiveSummaryPage: React.FC<{ portalBase?: '/executive' | '/hr-head' }> = ({
  portalBase = '/executive'
}) => {
  const { data, referenceDate } = useHousing();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const isHrHeadPortal = portalBase === '/hr-head';
  const mapRoute = isHrHeadPortal ? '/hr-head' : '/executive';
  const workflowRoute = isHrHeadPortal ? '/hr-head/approvals' : '/executive/cases';
  const maintRoute = isHrHeadPortal ? '/hr-head/approvals' : '/executive/maintenance';

  const rawTab = searchParams.get('tab');
  const activeTab: ExecutiveFocusTab =
    rawTab === 'quota' || rawTab === 'cost' || rawTab === 'preventive' ? rawTab : 'overview';

  const setActiveTab = (tab: ExecutiveFocusTab) => {
    const next = new URLSearchParams(searchParams);
    if (tab === 'overview') next.delete('tab');
    else next.set('tab', tab);
    setSearchParams(next, { replace: true });
  };

  const analytics = useMemo(() => {
    if (!data) return null;
    const cases = ensureOnboardingCases(data.onboardingCases);
    const housingModel = computeExecutiveHousingModels(
      data.units,
      data.households,
      data.departments,
      deriveSpecialModelsForAnalytics(cases)
    );
    const cost = computeExecutiveCostAnalytics(data.repairs, data.units);
    const handover = computePreMoveInHandoverOverview(data.units, referenceDate);
    const satisfaction = computeSatisfactionAnalytics(data.repairs);
    const zoneContext = computeZoneContextSummary(data.units, data.households);
    const preventive = computePreventiveLifecycleOverview(data.inspections, referenceDate);
    const buildingHeat = computeBuildingRepairSummary(data.units, data.repairs, {
      timeRange: 'ALL',
      category: 'ALL',
      referenceDate
    });
    return {
      housingModel,
      cost,
      handover,
      satisfaction,
      zoneContext,
      preventive,
      buildingHeat
    };
  }, [data, referenceDate]);

  if (!data || !analytics) return null;

  const { housingModel, cost, handover, satisfaction, zoneContext, preventive, buildingHeat } = analytics;

  const totalUnits = data.units.length;
  const occPct = Math.round((housingModel.totalActualUnits / Math.max(1, totalUnits)) * 100);
  const openRepairs = sortRepairsByPriority(data.repairs).filter((r) => r.status !== 'COMPLETED');
  const completedRepairs = data.repairs.filter((r) => r.status === 'COMPLETED').length;
  const hazardRepairs = openRepairs.filter((r) => r.urgency === 'HAZARDOUS');
  const urgentRepairs = openRepairs.filter((r) => r.urgency === 'URGENT');
  const normalRepairs = openRepairs.filter((r) => r.urgency === 'NORMAL');
  const maxBuildingRepairs = Math.max(1, ...buildingHeat.map((b) => b.totalRepairs));
  const totalRepairsAll = Math.max(1, data.repairs.length);

  // Executive Attention Signals — spotlight the highest-priority actionable issues first
  const attentionSignals: AttentionSignal[] = [
    {
      id: 'sig-hazard',
      severity: hazardRepairs.length > 0 ? 'critical' : 'info',
      title: 'งานซ่อมอันตราย',
      metric:
        hazardRepairs.length > 0
          ? `${hazardRepairs.length} เคสอันตราย`
          : `${openRepairs.length} งานค้าง`,
      detail: `ค้าง ${openRepairs.length} งาน • ใบ JR รอ ${cost.jrPendingCount}`,
      actionLabel: 'ดูงานซ่อม & JR',
      onAction: () => setActiveTab('cost')
    },
    {
      id: 'sig-handover',
      severity: handover.delayedCount > 0 ? 'critical' : 'warning',
      title: 'ซ่อมใหญ่ก่อนเข้าพัก',
      metric:
        handover.delayedCount > 0
          ? `ล่าช้า ${handover.delayedCount} หลัง`
          : `กำลังซ่อม ${handover.activeCount} หลัง`,
      detail: `กำลังซ่อม ${handover.activeCount} หลัง • งบ ${formatThb(handover.totalEstimatedBudgetThb)}`,
      actionLabel: 'ดูสถานะส่งมอบ',
      onAction: () => setActiveTab('cost')
    },
    {
      id: 'sig-quota',
      severity: housingModel.fullDepartmentsCount > 0 ? 'warning' : 'info',
      title: 'โควตา & โมเดลพิเศษ',
      metric: `ว่าง ${housingModel.totalVacantReady} หน่วย`,
      detail: `เต็มโควตา ${housingModel.fullDepartmentsCount} แผนก • พิเศษ ${housingModel.specialModels.length} กรณี`,
      actionLabel: 'ดูโควตา',
      onAction: () => setActiveTab('quota')
    },
    {
      id: 'sig-preventive',
      severity: preventive.overdueCount > 0 ? 'critical' : preventive.dueSoonCount > 0 ? 'warning' : 'info',
      title: 'ตรวจเชิงรุกตามรอบ',
      metric:
        preventive.overdueCount > 0
          ? `เลยกำหนด ${preventive.overdueCount} รอบ`
          : `ตรงรอบ ${preventive.compliancePct}%`,
      detail: `ใกล้ครบ ${preventive.dueSoonCount} รอบ • พึงพอใจ ${satisfaction.avgRating.toFixed(1)} ★`,
      actionLabel: 'ดูรอบตรวจ',
      onAction: () => setActiveTab('preventive')
    }
  ];

  const handleInspectUnitOnMap = (unitId: string) => {
    navigate(`${mapRoute}?layer=heatmap&unit=${encodeURIComponent(unitId)}`);
  };

  const pendingApprovalsTotal = computeRoleInboxCounts(
    ensureOnboardingCases(data.onboardingCases)
  ).hrTotal;

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">รายงานภาพรวมผู้บริหาร</h1>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <button type="button" onClick={() => navigate(mapRoute)} className="btn-primary text-sm">
            <Box className="w-4 h-4" aria-hidden="true" />
            <span>แผนผัง 3 มิติ</span>
          </button>
          <button
            type="button"
            onClick={() => navigate(workflowRoute)}
            className="btn-secondary text-sm"
          >
            <ClipboardCheck className="w-4 h-4 text-[#c8102e]" aria-hidden="true" />
            <span>
              {isHrHeadPortal
                ? `รออนุมัติ (${pendingApprovalsTotal})`
                : `ติดตามคำขอ (${pendingApprovalsTotal})`}
            </span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="hidden sm:inline-flex btn-secondary text-sm"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>พิมพ์รายงาน</span>
          </button>
        </div>
      </div>

      {/* 4 Focused Executive Lens Tabs */}
      <div
        role="tablist"
        aria-label="หมวดรายงานผู้บริหารระดับสูง"
        className="flex items-center gap-1.5 overflow-x-auto pb-1 no-print"
      >
        {EXEC_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#c8102e] text-white border-[#c8102e] shadow-sm'
                  : 'bg-white text-slate-800 border-slate-200 hover:border-red-300 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ============================================================
          TAB 1: EXECUTIVE OVERVIEW & ATTENTION SPOTLIGHT
         ============================================================ */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          <ExecutiveAttentionStrip signals={attentionSignals} />

          {/* 4 High-Signal KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="app-card p-4 flex items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-slate-600">อัตราเข้าพัก (Plan vs Actual)</div>
                <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
                  {housingModel.totalActualUnits} / {totalUnits}
                </div>
                <div className="text-xs text-emerald-700 font-semibold">
                  ว่างพร้อมอยู่ {housingModel.totalVacantReady} • จอง {housingModel.totalReserved}
                </div>
              </div>
              <ProgressRing value={occPct} size={62} strokeWidth={6} tone="brand" label="อัตราการเข้าพัก" />
            </div>

            <div className="app-card p-4 flex items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-slate-600">ค่าใช้จ่ายซ่อมจริง (ปิดงานแล้ว)</div>
                <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
                  {formatThb(cost.totalActualCompletedThb)}
                </div>
                <div className="text-xs font-semibold tabular-nums">
                  <span className={cost.varianceThb > 0 ? 'text-[#c8102e]' : 'text-emerald-700'}>
                    {cost.varianceThb > 0 ? '+' : ''}
                    {cost.variancePct}% เทียบประเมิน
                  </span>{' '}
                  • ใบ JR รอ {cost.jrPendingCount}
                </div>
              </div>
              <div className="w-12 h-12 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
                <Banknote className="w-6 h-6 text-[#c8102e]" aria-hidden="true" />
              </div>
            </div>

            <div className="app-card p-4 flex items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-slate-600">ความพึงพอใจและปิดงาน</div>
                <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
                  {satisfaction.avgRating.toFixed(1)} / 5.0 ★
                </div>
                <div className="text-xs text-slate-600 tabular-nums">
                  ผู้พักกดรับงานแล้ว {satisfaction.confirmedByResidentCount}/{satisfaction.completedTotal}
                </div>
              </div>
              <ProgressRing
                value={satisfaction.confirmationRatePct}
                size={62}
                strokeWidth={6}
                tone="success"
                label="อัตรากดรับงาน"
              />
            </div>

            <div
              className={`app-card p-4 flex items-center justify-between gap-3 ${
                preventive.overdueCount > 0 ? 'border-red-300' : ''
              }`}
            >
              <div className="space-y-1">
                <div className="text-xs font-semibold text-slate-600">บำรุงรักษาเชิงรุกตามรอบ</div>
                <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
                  {preventive.total - preventive.overdueCount} / {preventive.total}
                </div>
                <div className="text-xs font-bold text-[#c8102e] tabular-nums">
                  เลยกำหนด {preventive.overdueCount} • ใกล้ครบ {preventive.dueSoonCount}
                </div>
              </div>
              <ProgressRing
                value={preventive.compliancePct}
                size={62}
                strokeWidth={6}
                tone={preventive.overdueCount > 0 ? 'danger' : 'success'}
                label="ความตรงรอบตรวจ"
              />
            </div>
          </div>

          {/* Core 2-Column Visual Grid: Plan vs Actual + Cost/JR */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-6">
              <PlanVsActualVisual
                model={housingModel}
                compact
                onViewAll={() => setActiveTab('quota')}
              />
            </div>
            <div className="xl:col-span-6">
              <CostAndJrVisual
                cost={cost}
                compact
                onInspectUnit={handleInspectUnitOnMap}
                onViewAll={() => setActiveTab('cost')}
              />
            </div>
          </div>

          {/* Secondary 2-Column Visual Grid: Handover + Satisfaction */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-7">
              <PreMoveInHandoverVisual
                overview={handover}
                onInspectUnit={handleInspectUnitOnMap}
              />
            </div>
            <div className="xl:col-span-5">
              <SatisfactionVisual satisfaction={satisfaction} />
            </div>
          </div>

          {/* Zone Context + Latest Open Repairs */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-7">
              <ZoneContextVisual
                summary={zoneContext}
                onOpenMap={() => navigate(mapRoute)}
              />
            </div>
            <section className="xl:col-span-5 app-card p-5 space-y-3.5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h2 className="text-base sm:text-lg font-bold text-slate-900">งานซ่อมค้างเร่งด่วนล่าสุด</h2>
                <button
                  type="button"
                  onClick={() => navigate('/executive/maintenance')}
                  className="btn-link text-xs sm:text-sm no-print"
                >
                  <span>ทั้งหมด</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <div className="space-y-2.5">
                {openRepairs.slice(0, 5).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => navigate(`/executive/maintenance?ticket=${encodeURIComponent(r.id)}`)}
                    className="w-full text-left p-3 rounded-xl border border-slate-200 bg-slate-50/70 hover:border-red-300 hover:bg-white text-sm flex items-center justify-between gap-2 min-h-[44px] cursor-pointer transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 text-xs sm:text-sm">
                        {r.id} ({r.unitId}) • {r.category}
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5 truncate">{r.summary}</div>
                    </div>
                    <UrgencyBadge urgency={r.urgency} />
                  </button>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* ============================================================
          TAB 2: QUOTA & MODEL (PLAN VS ACTUAL + SPECIAL + ZONE CONTEXT)
         ============================================================ */}
      {activeTab === 'quota' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="app-card p-5">
              <DonutChart
                title="สัดส่วนสถานะบ้านพักและห้องพักทั้งหมด"
                centerTop={`${occPct}%`}
                centerSub="อัตราเข้าพัก"
                slices={[
                  { label: 'มีผู้พักอาศัย', value: housingModel.totalActualUnits, color: '#334155' },
                  { label: 'ว่างพร้อมจัดสรร', value: housingModel.totalVacantReady, color: '#059669' },
                  { label: 'จองรอเข้าพัก', value: housingModel.totalReserved, color: '#6d28d9' },
                  { label: 'ชำรุดหนัก (ซ่อมใหญ่)', value: housingModel.totalMajorRepair, color: '#c8102e' }
                ]}
              />
            </section>

            <section className="app-card p-5">
              <HorizontalBarChart
                title="โควตากำลังคนรายแผนก"
                data={housingModel.departments.map((d) => {
                  const pct = d.headcountPlan > 0 ? d.headcountActual / d.headcountPlan : 0;
                  return {
                    label: d.name,
                    value: d.headcountActual,
                    max: d.headcountPlan,
                    color: pct >= 0.9 ? '#c8102e' : pct >= 0.75 ? '#d97706' : '#059669',
                    suffix: 'คน'
                  };
                })}
              />
            </section>
          </div>

          <PlanVsActualVisual model={housingModel} />

          <ZoneContextVisual
            summary={zoneContext}
            onOpenMap={() => navigate(mapRoute)}
          />
        </div>
      )}

      {/* ============================================================
          TAB 3: REPAIR COSTS • JR PIPELINE • HANDOVER • SATISFACTION
         ============================================================ */}
      {activeTab === 'cost' && (
        <div className="space-y-5">
          <CostAndJrVisual cost={cost} onInspectUnit={handleInspectUnitOnMap} />

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-7">
              <PreMoveInHandoverVisual
                overview={handover}
                onInspectUnit={handleInspectUnitOnMap}
              />
            </div>
            <div className="xl:col-span-5">
              <SatisfactionVisual satisfaction={satisfaction} />
            </div>
          </div>

          <RepairAnalyticsPanel
            repairs={data.repairs}
            units={data.units}
            readOnly
            onInspectCategory={(cat, yr) =>
              navigate(buildRepairInspectUrl(maintRoute, { category: cat, year: yr }))
            }
            onInspectMonth={(yr, monthKey) =>
              navigate(buildRepairInspectUrl(maintRoute, { year: yr, monthKey }))
            }
          />
        </div>
      )}

      {/* ============================================================
          TAB 4: PREVENTIVE LIFECYCLE & BUILDING HEATMAP FREQUENCY
         ============================================================ */}
      {activeTab === 'preventive' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7">
              <PreventiveLifecycleVisual
                preventive={preventive}
                onViewMaintenance={() => navigate(maintRoute)}
              />
            </div>
            <section className="lg:col-span-5 app-card p-5 space-y-4">
              <VerticalColumnChart
                title="สรุปสถานะและความเร่งด่วนงานซ่อมปัจจุบัน"
                unitLabel="รายการ"
                items={[
                  { label: 'อันตราย', value: hazardRepairs.length, color: '#c2410c' },
                  { label: 'ด่วน', value: urgentRepairs.length, color: '#ea580c' },
                  { label: 'ปกติ (ค้าง)', value: normalRepairs.length, color: '#f59e0b' },
                  { label: 'เสร็จสิ้น', value: completedRepairs, color: '#059669' }
                ]}
              />
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-slate-900">อัตราการตรวจบำรุงรักษาตรงรอบ</div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    ตรงรอบ {preventive.total - preventive.overdueCount}/{preventive.total} รายการ • เลยกำหนด{' '}
                    <strong className="text-[#c8102e]">{preventive.overdueCount}</strong> รายการ
                  </div>
                </div>
                <ProgressRing
                  value={preventive.compliancePct}
                  size={58}
                  strokeWidth={6}
                  tone={preventive.overdueCount > 0 ? 'danger' : 'success'}
                  label="ความตรงรอบตรวจ"
                />
              </div>
            </section>
          </div>

          <section className="app-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 inline-flex items-center gap-2">
                <Flame className="w-5 h-5 text-[#991b1b]" aria-hidden="true" />
                <span>ความถี่งานซ่อมสะสมรายอาคาร</span>
              </h2>
              <button
                type="button"
                onClick={() => navigate(`${mapRoute}?layer=heatmap`)}
                className="btn-primary text-sm no-print shrink-0"
              >
                <Flame className="w-4 h-4" aria-hidden="true" />
                <span>เปิด Heatmap 3 มิติ</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {buildingHeat.map((b, idx) => {
                const widthPct = Math.round((b.totalRepairs / maxBuildingRepairs) * 100);
                return (
                  <div
                    key={b.building}
                    className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900">
                          อันดับ {idx + 1}: {b.building}
                        </div>
                        <div className="text-xs text-slate-600 truncate">{b.zoneLabel}</div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold tabular-nums shrink-0 ${b.tier.badgeClass}`}
                      >
                        {b.totalRepairs} ครั้ง
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${b.tier.barClass}`}
                        style={{ width: `${Math.max(8, widthPct)}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
                      <span>
                        เฉลี่ย {b.avgRepairsPerUnit} ครั้ง/หน่วย • ค้าง {b.openRepairs} งาน
                        {b.highTierUnits > 0 ? ` • ซ่อมถี่มาก ${b.highTierUnits} หน่วย` : ''}
                      </span>
                      {b.topCategory && (
                        <span className="font-semibold text-slate-900">พบมาก: {b.topCategory}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <HorizontalBarChart
              title="สัดส่วนปริมาณงานซ่อมรายอาคารเทียบทั้งหมด"
              data={buildingHeat.map((b) => ({
                label: `${b.building}${b.topCategory ? ` • เด่น: ${b.topCategory}` : ''}`,
                value: b.totalRepairs,
                max: totalRepairsAll,
                color: b.tier.strokeHex,
                suffix: 'ครั้ง'
              }))}
            />
          </section>
        </div>
      )}
    </div>
  );
};
