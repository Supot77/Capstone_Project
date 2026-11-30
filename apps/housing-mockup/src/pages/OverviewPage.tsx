import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, BarChart3, LayoutGrid, Printer } from 'lucide-react';
import {
  buildRepairInspectUrl,
  computeDepartmentUsage,
  getInspectionDueStatus,
  sortRepairsByPriority
} from '../domain/housingRules';
import { DEPT_LABELS, SHIFT_LABELS, formatThaiDate } from '../domain/formatters';
import { useHousing } from '../context/HousingContext';
import { ProgressBar, ProgressRing } from '../components/ProgressIndicators';
import { RepairAnalyticsPanel } from '../components/RepairAnalyticsPanel';
import { DonutChart, HorizontalBarChart, VerticalColumnChart } from '../components/SummaryCharts';
import {
  HousingRequestStatusBadge,
  HousingRequestTypeBadge,
  RepairStatusBadge,
  UrgencyBadge
} from '../components/StatusBadges';

export const OverviewPage: React.FC = () => {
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
  const vacantHouses = readyVacant.filter((u) => u.type === 'HOUSE').length;
  const vacantDorms = readyVacant.filter((u) => u.type === 'DORM').length;
  const occPct = Math.round((occupiedCount / Math.max(1, totalUnits)) * 100);
  const vacantPct = Math.round((readyVacant.length / Math.max(1, totalUnits)) * 100);

  const openRepairs = sortRepairsByPriority(data.repairs).filter((r) => r.status !== 'COMPLETED');
  const completedRepairsCount = data.repairs.filter((r) => r.status === 'COMPLETED').length;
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

  const openTotal = openRepairs.length;
  const hazShare = openTotal > 0 ? Math.round((hazardRepairs.length / openTotal) * 100) : 0;
  const urgShare = openTotal > 0 ? Math.round((urgentRepairs.length / openTotal) * 100) : 0;
  const normShare = openTotal > 0 ? Math.max(0, 100 - hazShare - urgShare) : 0;

  const usageMap = computeDepartmentUsage(data.units, data.households, data.departments);
  const pendingReviewReqs = (data.housingRequests ?? []).filter((r) => r.status === 'PENDING_REVIEW').length;

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">ภาพรวมบ้านพักและงานซ่อม</h1>
        <div className="flex flex-wrap items-center gap-2.5 no-print">
          <div
            className="inline-flex rounded-xl border border-slate-300 bg-white p-1"
            role="group"
            aria-label="รูปแบบการแสดงผลสรุป"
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

          <button
            type="button"
            onClick={() => window.print()}
            className="hidden sm:inline-flex btn-secondary text-sm"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>พิมพ์สรุป</span>
          </button>
        </div>
      </div>

      {/* Safety Emergency Strip */}
      {(hazardRepairs.length > 0 || overdueInspections.length > 0) && (
        <section
          role="region"
          aria-label="รายการความปลอดภัยเร่งด่วน"
          className="rounded-2xl p-4 hazard-surface flex flex-wrap items-center justify-between gap-3 shadow-xs"
        >
          <div className="flex items-start sm:items-center gap-3 text-sm text-orange-950">
            <div className="w-10 h-10 rounded-xl bg-orange-700 text-white flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <div className="font-bold text-sm sm:text-base text-orange-950">เรื่องด่วนด้านความปลอดภัย</div>
              <div>
                เหตุอันตราย <strong>{hazardRepairs.length} รายการ</strong>
                {overdueInspections.length > 0 && (
                  <>
                    {' '}
                    • ตรวจอาคารเลยกำหนด <strong>{overdueInspections.length} รายการ</strong>
                  </>
                )}
              </div>
            </div>
          </div>
          {hazardRepairs.length > 0 && (
            <div className="flex flex-wrap gap-2 no-print">
              <button
                type="button"
                onClick={() => navigate('/admin/repairs?filter=HAZARDOUS')}
                className="btn-hazard text-sm"
              >
                <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                <span>จัดการเหตุอันตราย</span>
              </button>
            </div>
          )}
        </section>
      )}

      {summaryLayout === 'chart' ? (
        /* ANALYTICAL CHART VIEW */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="app-card p-5">
            <DonutChart
              title="สัดส่วนสถานะหน่วยพักอาศัยทั้งหมด"
              centerTop={`${totalUnits}`}
              centerSub="หน่วยทั้งหมด"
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
              title="การใช้โควตากำลังคนรายแผนก"
              subtitle="เทียบจำนวนคนพักจริงกับเพดานโควตาแผนกต้นทาง"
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
              title="สถิติงานซ่อมแยกตามระดับความเร่งด่วน"
              unitLabel="งาน"
              items={[
                { label: 'อันตราย', value: hazardRepairs.length, color: '#c2410c' },
                { label: 'ด่วน', value: urgentRepairs.length, color: '#ea580c' },
                { label: 'ปกติ (ค้าง)', value: normalRepairs.length, color: '#f59e0b' },
                { label: 'เสร็จสิ้น', value: completedRepairsCount, color: '#059669' }
              ]}
            />
          </section>

          <section className="app-card p-5 flex flex-col justify-between gap-4">
            <VerticalColumnChart
              title="ปริมาณคำร้องที่พักอาศัยแยกตามประเภท"
              unitLabel="คำร้อง"
              items={[
                {
                  label: 'เข้าพักใหม่',
                  value: data.housingRequests.filter((r) => r.requestType === 'NEW').length,
                  color: '#c8102e'
                },
                {
                  label: 'ย้ายห้อง/บ้าน',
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
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-slate-900">ความพร้อมตรวจอาคารตามรอบ</div>
                <div className="text-xs text-slate-600">
                  ปกติ {okInspections} / {data.inspections.length} รายการ (เกินกำหนด {overdueInspections.length})
                </div>
              </div>
              <ProgressRing value={inspPct} size={56} strokeWidth={6} tone="neutral" label="ความพร้อมตรวจอาคาร" />
            </div>
          </section>

          <div className="lg:col-span-2">
            <RepairAnalyticsPanel
              repairs={data.repairs}
              units={data.units}
              onInspectCategory={(cat, yr) =>
                navigate(buildRepairInspectUrl('/admin/repairs', { category: cat, year: yr }))
              }
              onInspectMonth={(yr, monthKey) =>
                navigate(buildRepairInspectUrl('/admin/repairs', { year: yr, monthKey }))
              }
            />
          </div>
        </div>
      ) : (
        /* DEFAULT BENTO GRID LAYOUT */
        <div className="space-y-5">
          {/* Bento KPI Tiles Row (with semantic Progress Rings & Segmented Bar) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="app-card p-4 flex items-center justify-between gap-3">
              <div className="space-y-1 text-left">
                <div className="text-sm text-slate-600 font-medium">คนเข้าพักแล้ว</div>
                <div className="text-2xl font-bold text-slate-900 tabular-nums">
                  {occupiedCount} / {totalUnits}
                </div>
                <div className="text-xs text-slate-600">บ้านเดี่ยวและหอพัก 1–2</div>
              </div>
              <ProgressRing value={occPct} size={64} strokeWidth={6} tone="brand" label="อัตราการเข้าพัก" />
            </div>

            <div className="app-card p-4 flex items-center justify-between gap-3">
              <div className="space-y-1 text-left">
                <div className="text-sm text-slate-600 font-medium">ว่างพร้อมเข้าอยู่</div>
                <div className="text-2xl font-bold text-emerald-700 tabular-nums">
                  {readyVacant.length} หน่วย
                </div>
                <div className="text-xs text-slate-600">
                  บ้าน {vacantHouses} • หอพัก {vacantDorms}
                </div>
              </div>
              <ProgressRing value={vacantPct} size={64} strokeWidth={6} tone="success" label="ว่างพร้อมเข้าอยู่" />
            </div>

            <div className={`app-card p-4 space-y-2 ${hazardRepairs.length > 0 ? 'border-orange-300' : ''}`}>
              <div className="text-sm text-slate-600 font-medium">งานซ่อมที่ยังไม่ปิด</div>
              <div className="flex items-baseline justify-between w-full">
                <span
                  className={`text-2xl font-bold tabular-nums ${
                    hazardRepairs.length > 0 ? 'text-orange-800' : 'text-slate-900'
                  }`}
                >
                  {openTotal} รายการ
                </span>
                <span
                  className={`text-xs font-bold tabular-nums ${
                    hazardRepairs.length > 0 ? 'text-orange-800' : 'text-slate-600'
                  }`}
                >
                  อันตราย {hazardRepairs.length}
                </span>
              </div>
              <div
                className="w-full h-2 rounded-full bg-slate-200 overflow-hidden flex"
                role="img"
                aria-label={`อันตราย ${hazardRepairs.length} ด่วน ${urgentRepairs.length} ปกติ ${normalRepairs.length}`}
              >
                {openTotal > 0 && (
                  <>
                    <div className="h-full bg-orange-800" style={{ width: `${hazShare}%` }} />
                    <div className="h-full bg-orange-500" style={{ width: `${urgShare}%` }} />
                    <div className="h-full bg-amber-400" style={{ width: `${normShare}%` }} />
                  </>
                )}
              </div>
              <div className="text-xs text-slate-600">
                อันตราย {hazardRepairs.length} • ด่วน {urgentRepairs.length} • ปกติ {normalRepairs.length}
              </div>
            </div>

            <div className="app-card p-4 flex items-center justify-between gap-3">
              <div className="space-y-1 text-left">
                <div className="text-sm text-slate-600 font-medium">ตรวจอาคารตามรอบ</div>
                <div className="text-2xl font-bold text-slate-900 tabular-nums">
                  {okInspections} / {data.inspections.length}
                </div>
                <div
                  className={`text-xs font-semibold tabular-nums ${
                    overdueInspections.length > 0 ? 'text-[#c8102e]' : 'text-emerald-700'
                  }`}
                >
                  เลยกำหนด {overdueInspections.length} รายการ
                </div>
              </div>
              <ProgressRing value={inspPct} size={64} strokeWidth={6} tone="neutral" label="รายการตรวจปกติ" />
            </div>
          </div>

          {/* Bento Middle Row (7 : 5) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <section className="xl:col-span-7 app-card p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <h2 className="text-lg font-bold text-slate-900">คิวคำขอจัดสรรและคำร้องที่พัก</h2>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-red-50 text-[#991b1b] border border-red-200 tabular-nums">
                      คิวจัดสรร {data.pendingRequests.length}
                    </span>
                    {pendingReviewReqs > 0 && (
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-950 border border-amber-300 tabular-nums">
                        รอตรวจสิทธิ์ {pendingReviewReqs}
                      </span>
                    )}
                  </div>
                </div>

                {data.pendingRequests.length > 0 ? (
                  <div className="space-y-2.5">
                    {data.pendingRequests.slice(0, 3).map((req) => (
                      <div
                        key={req.id}
                        className="p-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2 font-bold text-slate-900 text-sm">
                            <span>{req.applicantName}</span>
                            <span className="text-xs font-normal text-slate-600">({req.id})</span>
                            <HousingRequestTypeBadge
                              requestType={req.requestType || (req.isRelocation ? 'TRANSFER' : 'NEW')}
                            />
                          </div>
                          <div className="text-xs text-slate-700">
                            {DEPT_LABELS[req.originDepartment]} • {SHIFT_LABELS[req.shift]} •{' '}
                            <strong>
                              {req.requestedType === 'HOUSE' ? 'บ้านเดี่ยว' : 'หอพัก'} ({req.householdSize} คน)
                            </strong>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate(`/admin/allocation?req=${encodeURIComponent(req.id)}`)}
                          className="btn-secondary text-sm shrink-0"
                        >
                          จัดสรร
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-6 text-center text-sm text-slate-600 bg-slate-50 rounded-xl">
                    ไม่มีคำขอค้างในคิวจัดสรร
                  </div>
                )}

                {data.housingRequests.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <div className="text-xs font-bold text-slate-600">คำร้องเข้าพัก / ย้าย / พักต่อ ล่าสุด</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {data.housingRequests.slice(-2).reverse().map((hr) => (
                        <button
                          key={hr.id}
                          type="button"
                          onClick={() => navigate('/admin/allocation?tab=intake')}
                          className="text-left p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white min-h-[44px] cursor-pointer space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs min-w-0">
                            <span className="font-bold text-slate-900 truncate">{hr.applicantName}</span>
                            <HousingRequestStatusBadge status={hr.status} />
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-600 min-w-0">
                            <span className="shrink-0">{hr.id}</span>
                            <span className="shrink-0">•</span>
                            <span className="truncate">{hr.reason}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100 flex justify-end no-print">
                <button type="button" onClick={() => navigate('/admin/allocation')} className="btn-link">
                  <span>เปิดคิวทั้งหมด</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </section>

            <section className="xl:col-span-5 app-card p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <h2 className="text-lg font-bold text-slate-900">คิวงานซ่อมล่าสุด</h2>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold tabular-nums ${
                      hazardRepairs.length > 0 ? 'bg-orange-700 text-white' : 'bg-slate-100 text-slate-800'
                    }`}
                  >
                    ค้าง {openTotal} รายการ
                  </span>
                </div>

                {openRepairs.length > 0 ? (
                  <div className="space-y-2.5">
                    {openRepairs.slice(0, 4).map((rep) => (
                      <div
                        key={rep.id}
                        className={`p-3.5 rounded-xl border flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 ${
                          rep.urgency === 'HAZARDOUS'
                            ? 'border-orange-300 bg-orange-50/50'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-slate-900 text-sm">
                              {rep.id} ({rep.unitId})
                            </span>
                            <UrgencyBadge urgency={rep.urgency} />
                            <RepairStatusBadge status={rep.status} />
                          </div>
                          <div className="text-xs text-slate-700">{rep.summary}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate(`/admin/repairs?ticket=${encodeURIComponent(rep.id)}`)}
                          className="btn-secondary text-sm shrink-0"
                        >
                          จัดการ
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-6 text-center text-sm text-slate-600 bg-slate-50 rounded-xl">
                    ไม่มีงานซ่อมค้าง
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100 flex justify-end no-print">
                <button type="button" onClick={() => navigate('/admin/repairs')} className="btn-link">
                  <span>ดูทั้งหมด</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </section>
          </div>

          {/* Bento Bottom Row (Quotas + Preventive) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-7 app-card p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <h2 className="text-lg font-bold text-slate-900">โควตารายแผนก</h2>
                <button type="button" onClick={() => navigate('/admin/registry')} className="btn-link no-print">
                  <span>ตารางโควตา</span>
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
                  const houseFull = dept.houseQuota > 0 && u.usedHouses >= dept.houseQuota;
                  const dormFull = dept.dormQuota > 0 && u.usedDormRooms >= dept.dormQuota;

                  return (
                    <div
                      key={dept.code}
                      className={`p-3.5 rounded-xl border space-y-2.5 ${
                        houseFull || dormFull ? 'border-red-200 bg-red-50/25' : 'border-slate-200 bg-slate-50/60'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-slate-900 text-sm">{dept.name}</span>
                          {houseFull && (
                            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-red-100 text-[#991b1b] border border-red-200">
                              บ้านเดี่ยวเต็ม
                            </span>
                          )}
                          {dormFull && (
                            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-200">
                              หอพักเต็ม
                            </span>
                          )}
                        </div>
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
                          tone={dormFull ? 'warning' : 'success'}
                          showHeader
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="lg:col-span-5 app-card p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <h2 className="text-lg font-bold text-slate-900">รอบตรวจและอีเมลล่าสุด</h2>
                <button type="button" onClick={() => navigate('/admin/preventive')} className="btn-link no-print">
                  <span>ตารางตรวจ</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="space-y-2.5 text-sm">
                {data.inspections.slice(0, 2).map((ins) => {
                  const st = getInspectionDueStatus(ins.nextDueDate, referenceDate);
                  return (
                    <div
                      key={ins.id}
                      className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900">{ins.title}</div>
                        <div className="text-xs text-slate-600">ครบกำหนด {formatThaiDate(ins.nextDueDate)}</div>
                      </div>
                      <span
                        className={`status-pill ${
                          st === 'OVERDUE'
                            ? 'badge-maint-hazard'
                            : st === 'DUE_SOON'
                              ? 'badge-maint-urgent'
                              : 'badge-vacant'
                        }`}
                      >
                        {st === 'OVERDUE' ? 'เกินกำหนด' : st === 'DUE_SOON' ? 'ใกล้กำหนด' : 'ปกติ'}
                      </span>
                    </div>
                  );
                })}

                {data.emails[0] && (
                  <div className="p-3.5 rounded-xl border border-slate-300 bg-slate-50">
                    <div className="text-xs font-bold text-[#c8102e]">{data.emails[0].typeLabel}</div>
                    <div className="text-xs text-slate-800 mt-1 font-medium">{data.emails[0].subject}</div>
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
