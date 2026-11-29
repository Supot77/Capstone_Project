import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Box, Printer } from 'lucide-react';
import { computeDepartmentUsage, getInspectionDueStatus, sortRepairsByPriority } from '../domain/housingRules';
import { useHousing } from '../context/HousingContext';
import { UrgencyBadge } from '../components/StatusBadges';

export const ExecutiveSummaryPage: React.FC = () => {
  const { data, referenceDate } = useHousing();
  const navigate = useNavigate();

  if (!data) return null;

  const totalUnits = data.units.length;
  const occupiedCount = data.units.filter((u) => u.occupancyStatus === 'OCCUPIED').length;
  const readyVacant = data.units.filter(
    (u) => u.occupancyStatus === 'VACANT' && u.maintenanceStatus !== 'MAJOR_REPAIR'
  );
  const occPct = Math.round((occupiedCount / Math.max(1, totalUnits)) * 100);
  const vacantPct = Math.round((readyVacant.length / Math.max(1, totalUnits)) * 100);

  const openRepairs = sortRepairsByPriority(data.repairs).filter((r) => r.status !== 'COMPLETED');
  const hazardRepairs = openRepairs.filter((r) => r.urgency === 'HAZARDOUS');
  const urgentRepairs = openRepairs.filter((r) => r.urgency === 'URGENT');
  const overdueInspections = data.inspections.filter(
    (i) => getInspectionDueStatus(i.nextDueDate, referenceDate) === 'OVERDUE'
  );
  const okInspections = data.inspections.filter(
    (i) => getInspectionDueStatus(i.nextDueDate, referenceDate) === 'OK'
  ).length;
  const inspPct = Math.round((okInspections / Math.max(1, data.inspections.length)) * 100);
  const usageMap = computeDepartmentUsage(data.units, data.households, data.departments);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">รายงานภาพรวมผู้บริหาร</h1>
        <div className="flex flex-wrap gap-2 no-print">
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

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => navigate('/executive/quotas?tab=units&occ=OCCUPIED')}
          className="kpi-card-btn"
        >
          <div className="text-sm text-slate-600 font-medium">อัตราการเข้าพัก</div>
          <div className="flex items-baseline justify-between w-full">
            <span className="text-2xl font-bold text-slate-900 tabular-nums">
              {occupiedCount} / {totalUnits} หน่วย
            </span>
            <span className="text-sm font-bold text-[#c8102e] tabular-nums">{occPct}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
            <div className="h-full bg-[#c8102e] rounded-full" style={{ width: `${occPct}%` }} />
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/executive/quotas?tab=units&occ=VACANT_READY')}
          className="kpi-card-btn"
        >
          <div className="text-sm text-slate-600 font-medium">ว่างพร้อมจัดสรร</div>
          <div className="flex items-baseline justify-between w-full">
            <span className="text-2xl font-bold text-emerald-700 tabular-nums">
              {readyVacant.length} หน่วย
            </span>
            <span className="text-xs font-semibold text-emerald-800 tabular-nums">{vacantPct}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
            <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${vacantPct}%` }} />
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/executive/maintenance')}
          className={`kpi-card-btn ${hazardRepairs.length > 0 ? 'border-orange-300' : ''}`}
        >
          <div className="text-sm text-slate-600 font-medium">งานซ่อมค้าง</div>
          <div className="flex items-baseline justify-between w-full">
            <span className="text-2xl font-bold text-orange-800 tabular-nums">{openRepairs.length} รายการ</span>
            <span className="text-xs font-bold text-orange-800 tabular-nums">
              อันตราย {hazardRepairs.length}
            </span>
          </div>
          <div className="text-xs text-slate-600">
            อันตราย {hazardRepairs.length} • ด่วน {urgentRepairs.length}
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/executive/maintenance')}
          className="kpi-card-btn"
        >
          <div className="text-sm text-slate-600 font-medium">ตรวจอาคารตามรอบ</div>
          <div className="flex items-baseline justify-between w-full">
            <span className="text-2xl font-bold text-slate-900 tabular-nums">
              {okInspections} / {data.inspections.length} รายการ
            </span>
            <span className="text-xs font-semibold text-[#c8102e] tabular-nums">
              เกินกำหนด {overdueInspections.length}
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
            <div className="h-full bg-slate-800 rounded-full" style={{ width: `${inspPct}%` }} />
          </div>
        </button>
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
              const housePct = dept.houseQuota > 0 ? Math.min(100, Math.round((u.usedHouses / dept.houseQuota) * 100)) : 0;
              const dormPct = dept.dormQuota > 0 ? Math.min(100, Math.round((u.usedDormRooms / dept.dormQuota) * 100)) : 0;
              const houseFull = u.usedHouses >= dept.houseQuota;
              return (
                <div key={dept.code} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-bold text-slate-900">{dept.name}</span>
                    <span className="text-xs font-semibold text-slate-700 tabular-nums">
                      {u.usedPeople}/{dept.headcountQuota} คน
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs tabular-nums">
                    <div>
                      <div className="flex justify-between mb-1">
                        <span>บ้านเดี่ยว</span>
                        <strong className={houseFull ? 'text-[#c8102e]' : 'text-slate-900'}>
                          {u.usedHouses}/{dept.houseQuota} ({housePct}%)
                        </strong>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${houseFull ? 'bg-[#c8102e]' : 'bg-slate-800'}`}
                          style={{ width: `${housePct}%` }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between mb-1">
                        <span>หอพัก</span>
                        <strong className="text-slate-900">
                          {u.usedDormRooms}/{dept.dormQuota} ({dormPct}%)
                        </strong>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div className="h-full rounded-full bg-emerald-600" style={{ width: `${dormPct}%` }} />
                      </div>
                    </div>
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
    </div>
  );
};
