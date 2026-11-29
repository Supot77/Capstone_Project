import React from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Box, Printer, Wrench } from 'lucide-react';
import { computeDepartmentUsage, getInspectionDueStatus, sortRepairsByPriority } from '../domain/housingRules';
import { DEPT_LABELS, SHIFT_LABELS, formatThaiDate } from '../domain/formatters';
import { useHousing } from '../context/HousingContext';
import { RepairStatusBadge, UrgencyBadge } from '../components/StatusBadges';

export const OverviewPage: React.FC = () => {
  const { data, referenceDate } = useHousing();
  const navigate = useNavigate();

  if (!data) return null;

  const totalUnits = data.units.length;
  const occupiedCount = data.units.filter((u) => u.occupancyStatus === 'OCCUPIED').length;
  const readyVacant = data.units.filter(
    (u) => u.occupancyStatus === 'VACANT' && u.maintenanceStatus !== 'MAJOR_REPAIR'
  );
  const vacantHouses = readyVacant.filter((u) => u.type === 'HOUSE').length;
  const vacantDorms = readyVacant.filter((u) => u.type === 'DORM').length;
  const occPct = Math.round((occupiedCount / Math.max(1, totalUnits)) * 100);
  const vacantPct = Math.round((readyVacant.length / Math.max(1, totalUnits)) * 100);

  const openRepairs = sortRepairsByPriority(data.repairs).filter((r) => r.status !== 'COMPLETED');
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

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">ภาพรวมปฏิบัติงาน</h1>
        <div className="flex flex-wrap gap-2.5 no-print">
          <button type="button" onClick={() => navigate('/admin/map')} className="btn-primary text-sm">
            <Box className="w-4 h-4" aria-hidden="true" />
            <span>แผนผัง 3 มิติ</span>
          </button>
          <button type="button" onClick={() => navigate('/admin/repairs/new')} className="btn-dark text-sm">
            <Wrench className="w-4 h-4" aria-hidden="true" />
            <span>รับแจ้งซ่อมใหม่</span>
          </button>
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
              <div className="font-bold text-sm sm:text-base text-orange-950">รายการเร่งด่วนด้านความปลอดภัย</div>
              <div>
                เคสอันตราย <strong>{hazardRepairs.length} รายการ</strong>
                {overdueInspections.length > 0 && (
                  <>
                    {' '}
                    • ตรวจอาคารเกินกำหนด <strong>{overdueInspections.length} รายการ</strong>
                  </>
                )}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 no-print">
            {hazardRepairs.length > 0 && (
              <button
                type="button"
                onClick={() => navigate('/admin/repairs?filter=HAZARDOUS')}
                className="btn-hazard text-sm"
              >
                <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                <span>จัดการเคสอันตราย</span>
              </button>
            )}
            {overdueInspections.length > 0 && (
              <button
                type="button"
                onClick={() => navigate('/admin/preventive')}
                className="btn-secondary text-sm"
              >
                ตรวจรอบเกินกำหนด
              </button>
            )}
          </div>
        </section>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => navigate('/admin/registry?tab=units&occ=OCCUPIED')}
          className="kpi-card-btn"
        >
          <div className="text-sm text-slate-600 font-medium">อัตราการเข้าพัก</div>
          <div className="flex items-baseline justify-between w-full">
            <span className="text-2xl font-bold text-slate-900 tabular-nums">
              {occupiedCount} / {totalUnits} หน่วย
            </span>
            <span className="text-sm font-bold text-[#c8102e] tabular-nums">{occPct}%</span>
          </div>
          <div
            className="w-full h-2 rounded-full bg-slate-200 overflow-hidden"
            role="progressbar"
            aria-label="อัตราการเข้าพัก"
            aria-valuenow={occPct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="h-full bg-[#c8102e] rounded-full" style={{ width: `${occPct}%` }} />
          </div>
          <div className="text-xs text-slate-600">บ้านเดี่ยวและหอพัก 1–2</div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/admin/registry?tab=units&occ=VACANT_READY')}
          className="kpi-card-btn"
        >
          <div className="text-sm text-slate-600 font-medium">ว่างพร้อมจัดสรร</div>
          <div className="flex items-baseline justify-between w-full">
            <span className="text-2xl font-bold text-emerald-700 tabular-nums">
              {readyVacant.length} หน่วย
            </span>
            <span className="text-xs font-semibold text-emerald-800 tabular-nums">{vacantPct}%</span>
          </div>
          <div
            className="w-full h-2 rounded-full bg-slate-200 overflow-hidden"
            role="progressbar"
            aria-label="สัดส่วนห้องว่างพร้อมจัดสรร"
            aria-valuenow={vacantPct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${vacantPct}%` }} />
          </div>
          <div className="text-xs text-slate-600">
            บ้านเดี่ยว {vacantHouses} • หอพัก {vacantDorms}
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/admin/repairs?filter=OPEN')}
          className={`kpi-card-btn ${hazardRepairs.length > 0 ? 'border-orange-300' : ''}`}
        >
          <div className="text-sm text-slate-600 font-medium">งานซ่อมค้าง</div>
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
        </button>

        <button type="button" onClick={() => navigate('/admin/preventive')} className="kpi-card-btn">
          <div className="text-sm text-slate-600 font-medium">ตรวจอาคารตามรอบ</div>
          <div className="flex items-baseline justify-between w-full">
            <span className="text-2xl font-bold text-slate-900 tabular-nums">
              {okInspections} / {data.inspections.length} รายการ
            </span>
            <span
              className={`text-xs font-semibold tabular-nums ${
                overdueInspections.length > 0 ? 'text-[#c8102e]' : 'text-emerald-700'
              }`}
            >
              เกินกำหนด {overdueInspections.length}
            </span>
          </div>
          <div
            className="w-full h-2 rounded-full bg-slate-200 overflow-hidden"
            role="progressbar"
            aria-label="รายการตรวจที่ปกติ"
            aria-valuenow={inspPct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="h-full bg-slate-800 rounded-full" style={{ width: `${inspPct}%` }} />
          </div>
          <div className="text-xs text-slate-600">ปกติ {okInspections} รายการ</div>
        </button>
      </div>

      {/* Live Queues */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <section className="app-card p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <h2 className="text-lg font-bold text-slate-900">คิวคำขอจัดสรร</h2>
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-red-50 text-[#991b1b] border border-red-200 tabular-nums">
                รอ {data.pendingRequests.length} รายการ
              </span>
            </div>

            {data.pendingRequests.length > 0 ? (
              <div className="space-y-2.5">
                {data.pendingRequests.slice(0, 4).map((req) => (
                  <div
                    key={req.id}
                    className="p-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="font-bold text-slate-900 text-sm sm:text-base">
                        {req.applicantName}{' '}
                        <span className="text-xs font-normal text-slate-600">({req.id})</span>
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
                ไม่มีคำขอค้าง
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-slate-100 flex justify-end no-print">
            <button type="button" onClick={() => navigate('/admin/allocation')} className="btn-link">
              <span>ดูทั้งหมด</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </section>

        <section className="app-card p-5 flex flex-col justify-between gap-4">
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

      {/* Bottom Quotas & Preventive */}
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
              const housePct = dept.houseQuota > 0 ? Math.min(100, Math.round((u.usedHouses / dept.houseQuota) * 100)) : 0;
              const dormPct = dept.dormQuota > 0 ? Math.min(100, Math.round((u.usedDormRooms / dept.dormQuota) * 100)) : 0;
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

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs tabular-nums">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-700 font-medium">บ้านเดี่ยว</span>
                        <span className={`font-bold ${houseFull ? 'text-[#c8102e]' : 'text-slate-900'}`}>
                          {u.usedHouses}/{dept.houseQuota} ({housePct}%)
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${houseFull ? 'bg-[#c8102e]' : 'bg-slate-800'}`}
                          style={{ width: `${housePct}%` }}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-700 font-medium">หอพัก</span>
                        <span className={`font-bold ${dormFull ? 'text-amber-800' : 'text-slate-900'}`}>
                          {u.usedDormRooms}/{dept.dormQuota} ({dormPct}%)
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${dormFull ? 'bg-amber-600' : 'bg-emerald-600'}`}
                          style={{ width: `${dormPct}%` }}
                        />
                      </div>
                    </div>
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
  );
};
