import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, BarChart3, Box, Flame, LayoutGrid, Printer } from 'lucide-react';
import {
  buildRepairInspectUrl,
  computeBuildingRepairSummary,
  computeDepartmentUsage,
  computeRepairCategoryBreakdown,
  computeRepairMonthlyBreakdown,
  computeRepairYearlyBreakdown,
  getInspectionDueStatus,
  sortRepairsByPriority
} from '../domain/housingRules';
import { useHousing } from '../context/HousingContext';
import { UrgencyBadge } from '../components/StatusBadges';
import { ProgressBar, ProgressRing } from '../components/ProgressIndicators';
import { DonutChart, HorizontalBarChart, VerticalColumnChart } from '../components/SummaryCharts';
import { RepairAnalyticsPanel } from '../components/RepairAnalyticsPanel';

export const ExecutiveSummaryPage: React.FC = () => {
  const { data, referenceDate } = useHousing();
  const navigate = useNavigate();
  const [summaryLayout, setSummaryLayout] = useState<'bento' | 'chart'>('bento');

  if (!data) return null;

  const totalUnits = data.units.length;
  const occupiedCount = data.units.filter((u) => u.occupancyStatus === 'OCCUPIED').length;
  const reservedCount = data.units.filter((u) => u.occupancyStatus === 'RESERVED').length;
  const majorRepairCount = data.units.filter((u) => u.maintenanceStatus === 'MAJOR_REPAIR').length;
  const readyVacant = data.units.filter(
    (u) => u.occupancyStatus === 'VACANT' && u.maintenanceStatus !== 'MAJOR_REPAIR'
  );
  const occPct = Math.round((occupiedCount / Math.max(1, totalUnits)) * 100);
  const vacantPct = Math.round((readyVacant.length / Math.max(1, totalUnits)) * 100);

  const openRepairs = sortRepairsByPriority(data.repairs).filter((r) => r.status !== 'COMPLETED');
  const completedRepairs = data.repairs.filter((r) => r.status === 'COMPLETED').length;
  const hazardRepairs = openRepairs.filter((r) => r.urgency === 'HAZARDOUS');
  const urgentRepairs = openRepairs.filter((r) => r.urgency === 'URGENT');
  const normalRepairs = openRepairs.filter((r) => r.urgency === 'NORMAL');
  const overdueInspections = data.inspections.filter(
    (i) => getInspectionDueStatus(i.nextDueDate, referenceDate) === 'OVERDUE'
  );
  const okInspections = data.inspections.filter(
    (i) => getInspectionDueStatus(i.nextDueDate, referenceDate) === 'OK'
  ).length;
  const inspPct = Math.round((okInspections / Math.max(1, data.inspections.length)) * 100);
  const repairResolvePct = Math.round((completedRepairs / Math.max(1, data.repairs.length)) * 100);
  const usageMap = computeDepartmentUsage(data.units, data.households, data.departments);
  const buildingHeatSummary = computeBuildingRepairSummary(data.units, data.repairs, {
    timeRange: 'ALL',
    category: 'ALL',
    referenceDate
  });
  const totalRepairsAll = Math.max(1, data.repairs.length);
  const maxBuildingRepairs = Math.max(1, ...buildingHeatSummary.map((b) => b.totalRepairs));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">รายงานภาพรวมผู้บริหาร</h1>
        <div className="flex flex-wrap items-center gap-2 no-print">
          <div
            className="inline-flex rounded-xl border border-slate-300 bg-white p-1"
            role="group"
            aria-label="รูปแบบการแสดงผลรายงานผู้บริหาร"
          >
            <button
              type="button"
              aria-pressed={summaryLayout === 'bento'}
              onClick={() => setSummaryLayout('bento')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer transition-colors ${
                summaryLayout === 'bento' ? 'bg-[#c8102e] text-white' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <LayoutGrid className="w-4 h-4" aria-hidden="true" />
              <span>แบบการ์ด</span>
            </button>
            <button
              type="button"
              aria-pressed={summaryLayout === 'chart'}
              onClick={() => setSummaryLayout('chart')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer transition-colors ${
                summaryLayout === 'chart' ? 'bg-[#c8102e] text-white' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <BarChart3 className="w-4 h-4" aria-hidden="true" />
              <span>ดูเป็นกราฟ</span>
            </button>
          </div>

          <button type="button" onClick={() => navigate('/executive/map')} className="btn-primary text-sm">
            <Box className="w-4 h-4" aria-hidden="true" />
            <span>แผนผัง 3 มิติ</span>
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

      {summaryLayout === 'chart' ? (
        /* EXECUTIVE CHART VIEW (PDPA-SAFE AGGREGATES ONLY) */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="app-card p-5">
            <DonutChart
              title="สถานะหน่วยพักอาศัยภาพรวม"
              centerTop={`${occPct}%`}
              centerSub="อัตราเข้าพัก"
              slices={[
                { label: 'มีผู้พักอาศัย', value: occupiedCount, color: '#334155' },
                { label: 'ว่างพร้อมจัดสรร', value: readyVacant.length, color: '#059669' },
                { label: 'จองรอเข้าพัก', value: reservedCount, color: '#6d28d9' },
                { label: 'ชำรุดหนัก (งดจัดสรร)', value: majorRepairCount, color: '#c8102e' }
              ]}
            />
          </section>

          <section className="app-card p-5">
            <HorizontalBarChart
              title="อัตราการใช้โควตากำลังคนรายแผนก"
              subtitle="รายงานสรุประดับแผนก (ไม่แสดงข้อมูลส่วนบุคคล)"
              data={data.departments.map((d) => {
                const u = usageMap[d.code];
                const pct = d.headcountQuota > 0 ? u.usedPeople / d.headcountQuota : 0;
                return {
                  label: d.name,
                  value: u.usedPeople,
                  max: d.headcountQuota,
                  color: pct >= 0.9 ? '#c8102e' : '#059669',
                  suffix: 'คน'
                };
              })}
            />
          </section>

          <section className="app-card p-5">
            <VerticalColumnChart
              title="สรุปคำร้องที่พักอาศัยแยกตามประเภท (ซ่อนชื่อผู้พัก)"
              unitLabel="คำร้อง"
              items={[
                {
                  label: 'ขอเข้าพักใหม่',
                  value: data.housingRequests.filter((r) => r.requestType === 'NEW').length,
                  color: '#c8102e'
                },
                {
                  label: 'ขอย้ายห้อง/บ้าน',
                  value: data.housingRequests.filter((r) => r.requestType === 'TRANSFER').length,
                  color: '#7c3aed'
                },
                {
                  label: 'ยืนยันพักต่อ',
                  value: data.housingRequests.filter((r) => r.requestType === 'RENEWAL').length,
                  color: '#0284c7'
                }
              ]}
            />
          </section>

          <section className="app-card p-5 space-y-4">
            <VerticalColumnChart
              title="สรุปงานบำรุงรักษาและความเร่งด่วน"
              unitLabel="รายการ"
              items={[
                { label: 'อันตราย', value: hazardRepairs.length, color: '#c2410c' },
                { label: 'ด่วน', value: urgentRepairs.length, color: '#ea580c' },
                { label: 'ปกติ (ค้าง)', value: normalRepairs.length, color: '#f59e0b' },
                { label: 'เสร็จสิ้น', value: completedRepairs, color: '#059669' }
              ]}
            />
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-slate-900">อัตราการตรวจอาคารตรงรอบ</div>
                <div className="text-xs text-slate-600">
                  ผ่าน {okInspections} / {data.inspections.length} รายการ (เกินกำหนด {overdueInspections.length})
                </div>
              </div>
              <ProgressRing value={inspPct} size={56} strokeWidth={6} tone="neutral" label="การตรวจอาคารตามรอบ" />
            </div>
          </section>

          <section className="app-card p-5 lg:col-span-2 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-[#991b1b]" aria-hidden="true" />
                <span className="text-xs font-bold text-[#991b1b]">ภาพรวมความถี่รายอาคาร/โซน</span>
              </div>
              <button
                type="button"
                onClick={() => navigate('/executive/map?layer=heatmap')}
                className="btn-primary text-xs sm:text-sm"
              >
                <Flame className="w-4 h-4" aria-hidden="true" />
                <span>เปิด Heatmap แผนผัง</span>
              </button>
            </div>
            <HorizontalBarChart
              title="ความถี่งานซ่อมสะสมแยกตามอาคารและโซน (ไม่แสดงข้อมูลส่วนบุคคล)"
              subtitle={`เทียบจากประวัติแจ้งซ่อมทั้งหมด ${data.repairs.length} รายการ (รวมรายการที่ซ่อมเสร็จแล้ว)`}
              data={buildingHeatSummary.map((b) => ({
                label: `${b.building}${b.topCategory ? ` • เด่น: ${b.topCategory}` : ''}`,
                value: b.totalRepairs,
                max: totalRepairsAll,
                color: b.tier.strokeHex,
                suffix: 'ครั้ง'
              }))}
            />
          </section>

          <div className="lg:col-span-2">
            <RepairAnalyticsPanel
              repairs={data.repairs}
              units={data.units}
              readOnly
              onInspectCategory={(cat, yr) =>
                navigate(buildRepairInspectUrl('/executive/maintenance', { category: cat, year: yr }))
              }
              onInspectMonth={(yr, monthKey) =>
                navigate(buildRepairInspectUrl('/executive/maintenance', { year: yr, monthKey }))
              }
            />
          </div>
        </div>
      ) : (
        /* EXECUTIVE BENTO GRID (DEFAULT) */
        <div className="space-y-5">
          {/* Bento KPI Row with Progress Rings */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="app-card p-4 flex items-center justify-between gap-3">
              <div className="space-y-1 text-left">
                <div className="text-sm text-slate-600 font-medium">คนเข้าพักแล้ว</div>
                <div className="text-2xl font-bold text-slate-900 tabular-nums">
                  {occupiedCount} / {totalUnits}
                </div>
                <div className="text-xs text-slate-600">บ้านและห้องทั้งหมด</div>
              </div>
              <ProgressRing value={occPct} size={64} strokeWidth={6} tone="brand" label="อัตราการเข้าพัก" />
            </div>

            <div className="app-card p-4 flex items-center justify-between gap-3">
              <div className="space-y-1 text-left">
                <div className="text-sm text-slate-600 font-medium">ว่างพร้อมเข้าอยู่</div>
                <div className="text-2xl font-bold text-emerald-700 tabular-nums">
                  {readyVacant.length} หน่วย
                </div>
                <div className="text-xs text-slate-600">พร้อมรับพนักงานเข้าพัก</div>
              </div>
              <ProgressRing value={vacantPct} size={64} strokeWidth={6} tone="success" label="ว่างพร้อมเข้าอยู่" />
            </div>

            <div
              className={`app-card p-4 flex items-center justify-between gap-3 ${
                hazardRepairs.length > 0 ? 'border-orange-300' : ''
              }`}
            >
              <div className="space-y-1 text-left">
                <div className="text-sm text-slate-600 font-medium">งานซ่อมค้าง / เสร็จแล้ว</div>
                <div className="text-2xl font-bold text-orange-800 tabular-nums">{openRepairs.length} ค้าง</div>
                <div className="text-xs text-slate-600">
                  อันตราย {hazardRepairs.length} • ด่วน {urgentRepairs.length}
                </div>
              </div>
              <ProgressRing
                value={repairResolvePct}
                size={64}
                strokeWidth={6}
                tone={hazardRepairs.length > 0 ? 'danger' : 'success'}
                label="อัตราซ่อมเสร็จ"
              />
            </div>

            <div className="app-card p-4 flex items-center justify-between gap-3">
              <div className="space-y-1 text-left">
                <div className="text-sm text-slate-600 font-medium">ตรวจอาคารตามรอบ</div>
                <div className="text-2xl font-bold text-slate-900 tabular-nums">
                  {okInspections} / {data.inspections.length}
                </div>
                <div className="text-xs font-semibold text-[#c8102e] tabular-nums">
                  เลยกำหนด {overdueInspections.length} รายการ
                </div>
              </div>
              <ProgressRing value={inspPct} size={64} strokeWidth={6} tone="neutral" label="ตรวจอาคารตามรอบ" />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-7 app-card p-5 space-y-3.5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h2 className="text-lg font-bold text-slate-900">โควตารายแผนก</h2>
                <button type="button" onClick={() => navigate('/executive/quotas')} className="btn-link no-print">
                  <span>ดูตาราง</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <div className="space-y-3">
                {data.departments.map((dept) => {
                  const u = usageMap[dept.code];
                  const housePct =
                    dept.houseQuota > 0 ? Math.min(100, Math.round((u.usedHouses / dept.houseQuota) * 100)) : 0;
                  const dormPct =
                    dept.dormQuota > 0 ? Math.min(100, Math.round((u.usedDormRooms / dept.dormQuota) * 100)) : 0;
                  const houseFull = u.usedHouses >= dept.houseQuota;
                  return (
                    <div key={dept.code} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <span className="font-bold text-slate-900">{dept.name}</span>
                        <span className="text-xs font-semibold text-slate-700 tabular-nums">
                          {u.usedPeople}/{dept.headcountQuota} คน
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <ProgressBar
                          value={u.usedHouses}
                          max={dept.houseQuota}
                          label="บ้านเดี่ยว"
                          valueLabel={`${u.usedHouses}/${dept.houseQuota} (${housePct}%)`}
                          tone={houseFull ? 'brand' : 'neutral'}
                          showHeader
                        />
                        <ProgressBar
                          value={u.usedDormRooms}
                          max={dept.dormQuota}
                          label="หอพัก"
                          valueLabel={`${u.usedDormRooms}/${dept.dormQuota} (${dormPct}%)`}
                          tone="success"
                          showHeader
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="lg:col-span-5 app-card p-5 space-y-3.5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h2 className="text-lg font-bold text-slate-900">งานซ่อมค้างล่าสุด</h2>
                <button
                  type="button"
                  onClick={() => navigate('/executive/maintenance')}
                  className="btn-link no-print"
                >
                  <span>ทั้งหมด</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <div className="space-y-2.5">
                {openRepairs.slice(0, 4).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => navigate(`/executive/maintenance?ticket=${encodeURIComponent(r.id)}`)}
                    className="w-full text-left p-3 rounded-xl border border-slate-200 bg-slate-50 hover:border-red-300 text-sm flex items-center justify-between gap-2 min-h-[44px] cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900">
                        {r.id} ({r.unitId}) • {r.category}
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">{r.summary}</div>
                    </div>
                    <UrgencyBadge urgency={r.urgency} />
                  </button>
                ))}
              </div>
            </section>
          </div>

          {/* สรุปความถี่งานซ่อมรายอาคาร/โซน พร้อมทางลัดเปิด Heatmap (ซ่อนชื่อผู้พัก) */}
          <section className="app-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900 inline-flex items-center gap-2">
                  <Flame className="w-5 h-5 text-[#991b1b]" aria-hidden="true" />
                  <span>สรุปอาคารและโซนที่มีความถี่งานซ่อมสูงสุด (ซ่อนชื่อผู้พัก)</span>
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                  นับสถิติสะสมทั้งหมด {data.repairs.length} รายการ เพื่อดูจุดซ่อมบ่อยและเปิดแผนผัง Heatmap
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/executive/map?layer=heatmap')}
                className="btn-primary text-sm no-print shrink-0"
              >
                <Flame className="w-4 h-4" aria-hidden="true" />
                <span>เปิดแผนที่ความถี่งานซ่อม</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {buildingHeatSummary.map((b, idx) => {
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
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold tabular-nums shrink-0 ${b.tier.badgeClass}`}>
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
          </section>

          {/* สรุปย่องานซ่อมรายเดือน / รายปี และประเภทงานซ่อม (พร้อมปุ่มลัดไปหน้ากราฟละเอียด) */}
          <section className="app-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  แนวโน้มงานซ่อมรายปี รายเดือน และแยกตามประเภท
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  ข้อมูลรวมเชิงสถิติทั้งหมด {data.repairs.length} รายการ (ไม่แสดงข้อมูลส่วนบุคคลตาม PDPA)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 no-print">
                <button
                  type="button"
                  onClick={() => setSummaryLayout('chart')}
                  className="btn-secondary text-xs sm:text-sm min-h-[44px]"
                >
                  <BarChart3 className="w-4 h-4" aria-hidden="true" />
                  <span>ดูในโหมดกราฟ</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/executive/maintenance?tab=analytics')}
                  className="btn-primary text-xs sm:text-sm min-h-[44px]"
                >
                  <span>เปิดกราฟสถิติละเอียด</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {(() => {
              const yearlyStats = computeRepairYearlyBreakdown(data.repairs, data.units);
              const latestYear = yearlyStats[yearlyStats.length - 1];
              const latestMonths = latestYear
                ? computeRepairMonthlyBreakdown(data.repairs, data.units, { year: latestYear.year })
                : [];
              const peakMonth = latestMonths.reduce(
                (best, cur) => (cur.total > best.total ? cur : best),
                latestMonths[0]
              );
              const catAll = computeRepairCategoryBreakdown(data.repairs, data.units);
              const topCat = catAll.categories[0];
              return (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
                  <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1">
                    <div className="text-xs font-semibold text-slate-600">
                      เปรียบเทียบรายปี (
                      {yearlyStats.length > 1
                        ? `${yearlyStats[0].thaiYear}–${latestYear.thaiYear}`
                        : latestYear?.thaiYear ?? '-'}
                      )
                    </div>
                    <div className="text-xl font-bold text-slate-900 tabular-nums">
                      {latestYear ? `${latestYear.thaiYear}: ${latestYear.total} งาน` : '-'}
                    </div>
                    <div className="text-xs text-slate-600">
                      {yearlyStats.map((y) => `พ.ศ. ${y.thaiYear}: ${y.total}`).join(' • ')}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1">
                    <div className="text-xs font-semibold text-slate-600">
                      เดือนที่ซ่อมสูงสุด ({latestYear ? `ปี ${latestYear.thaiYear}` : ''})
                    </div>
                    <div className="text-xl font-bold text-[#991b1b] tabular-nums">
                      {peakMonth ? `${peakMonth.fullLabel} (${peakMonth.total} งาน)` : '-'}
                    </div>
                    <div className="text-xs text-slate-600">
                      บ้านเดี่ยว {peakMonth?.houseCount ?? 0} • หอพัก {peakMonth?.dormCount ?? 0}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1">
                    <div className="text-xs font-semibold text-slate-600">
                      หมวดที่ระบบรองรับและพบจริงทั้งหมด
                    </div>
                    <div className="text-xl font-bold text-slate-900 tabular-nums">
                      {topCat ? `${topCat.category} (${topCat.total} ครั้ง)` : '-'}
                    </div>
                    <div className="text-xs text-slate-600">
                      พบซ่อมจริง {catAll.supportedWithRepairsCount}/{catAll.supportedTotal} หมวดที่ระบบรองรับ
                    </div>
                  </div>
                </div>
              );
            })()}
          </section>

          {/* สรุปคำร้องที่พักแบบดูอย่างเดียว (ซ่อนชื่อผู้พัก) */}
          <section className="app-card p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <h2 className="text-lg font-bold text-slate-900">สรุปคำร้องเข้าพักและย้ายห้อง (ซ่อนชื่อผู้พัก)</h2>
              <span className="text-xs font-semibold text-slate-600 tabular-nums">
                ทั้งหมด {data.housingRequests.length} คำร้อง
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                <div className="text-xs text-amber-950 font-semibold">รอตรวจสิทธิ์</div>
                <div className="text-xl font-bold text-amber-950 tabular-nums mt-0.5">
                  {data.housingRequests.filter((r) => r.status === 'PENDING_REVIEW').length} รายการ
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-100 border border-slate-300">
                <div className="text-xs text-slate-700 font-semibold">รอจับคู่ห้องว่าง</div>
                <div className="text-xl font-bold text-slate-900 tabular-nums mt-0.5">
                  {data.housingRequests.filter((r) => r.status === 'IN_ALLOCATION_QUEUE').length} รายการ
                </div>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <div className="text-xs text-emerald-900 font-semibold">อนุมัติแล้ว</div>
                <div className="text-xl font-bold text-emerald-900 tabular-nums mt-0.5">
                  {data.housingRequests.filter((r) => r.status === 'APPROVED').length} รายการ
                </div>
              </div>
              <div className="p-3 rounded-xl bg-orange-50 border border-orange-200">
                <div className="text-xs text-orange-950 font-semibold">ไม่อนุมัติ</div>
                <div className="text-xl font-bold text-orange-950 tabular-nums mt-0.5">
                  {data.housingRequests.filter((r) => r.status === 'REJECTED').length} รายการ
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs sm:text-sm">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="text-slate-700 font-medium">ขอเข้าพักใหม่</span>
                <strong className="text-slate-900 tabular-nums">
                  {data.housingRequests.filter((r) => r.requestType === 'NEW').length} รายการ
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="text-slate-700 font-medium">ขอย้ายห้อง / เปลี่ยนบ้าน</span>
                <strong className="text-slate-900 tabular-nums">
                  {data.housingRequests.filter((r) => r.requestType === 'TRANSFER').length} รายการ
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="text-slate-700 font-medium">ยืนยันการพักต่อประจำปี</span>
                <strong className="text-slate-900 tabular-nums">
                  {data.housingRequests.filter((r) => r.requestType === 'RENEWAL').length} รายการ
                </strong>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
