import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, FileText, Wrench } from 'lucide-react';
import { RESIDENT_DEMO_UNIT_ID, formatRenewalDueLabel, getRenewalDueStatus, sortRepairsByPriority } from '../domain/housingRules';
import { findResidentPrepCase } from '../domain/onboardingWorkflow';
import { DEPT_LABELS, SHIFT_LABELS, formatThaiDate, formatThaiFullDate } from '../domain/formatters';
import { useHousing } from '../context/HousingContext';
import { ProgressBar, ProgressRing } from '../components/ProgressIndicators';
import { CaseStraightTimeline } from '../components/CaseProgressTracker';
import {
  MaintenanceBadge,
  OccupancyBadge,
  RepairStatusBadge,
  UrgencyBadge
} from '../components/StatusBadges';

export const ResidentHomePage: React.FC<{ mode: 'home' | 'housing' }> = ({ mode }) => {
  const { data, referenceDate } = useHousing();
  const navigate = useNavigate();

  if (!data) return null;

  const unit = data.units.find((u) => u.id === RESIDENT_DEMO_UNIT_ID);
  const hh = data.households.find((h) => h.unitId === RESIDENT_DEMO_UNIT_ID);
  const myRepairs = sortRepairsByPriority(data.repairs.filter((r) => r.unitId === RESIDENT_DEMO_UNIT_ID));
  const myOpen = myRepairs.filter((r) => r.status !== 'COMPLETED');
  const renewalMeta = getRenewalDueStatus(hh?.nextRenewalDate, referenceDate);
  const myHousingReqs = (data.housingRequests ?? []).filter((r) => hh && r.employeeId === hh.employeeId);
  const prepCase = hh ? findResidentPrepCase(data, hh.employeeId) : null;

  if (mode === 'housing') {
    if (!unit || !hh) {
      return <div className="app-card p-6 text-slate-700">ไม่พบข้อมูลห้องพัก</div>;
    }

    return (
      <div className="space-y-5 max-w-4xl mx-auto w-full">
        <h1 className="text-2xl font-bold text-slate-900">ข้อมูลห้อง {unit.id}</h1>

        <section className="app-card p-6 space-y-5 border-t-4 border-t-[#c8102e]">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <div className="text-sm text-slate-600">
                {unit.zone} • ชั้น {unit.floor}
              </div>
              <h2 className="text-2xl font-bold text-slate-900 mt-0.5">
                ห้อง {unit.id} ({unit.typeLabel})
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <OccupancyBadge status={unit.occupancyStatus} />
              <MaintenanceBadge status={unit.maintenanceStatus} />
            </div>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm sm:text-base">
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <dt className="text-slate-600 text-sm">ผู้ถือสิทธิ์</dt>
              <dd className="font-bold text-slate-900 mt-0.5">
                {hh.residentName} ({hh.employeeId})
              </dd>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <dt className="text-slate-600 text-sm">แผนกและกะงาน</dt>
              <dd className="font-bold text-slate-900 mt-0.5">
                {DEPT_LABELS[hh.currentDepartment] || hh.currentDepartment} • {SHIFT_LABELS[hh.shift]}
              </dd>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <dt className="text-slate-600 text-sm">สมาชิก / ความจุ</dt>
              <dd className="font-bold text-slate-900 mt-0.5 tabular-nums">
                {hh.householdSize} / {unit.capacity} คน
              </dd>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <dt className="text-slate-600 text-sm">ระยะทางไปโรงงาน</dt>
              <dd className="font-bold text-slate-900 mt-0.5 tabular-nums">
                {unit.distanceMeters} เมตร
              </dd>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 sm:col-span-2">
              <dt className="text-slate-600 text-sm">รอบยืนยันการพักต่อประจำปี</dt>
              <dd className="font-bold text-slate-900 mt-0.5 flex flex-wrap items-center gap-2">
                <span>{formatThaiFullDate(hh.nextRenewalDate)}</span>
                <span className="text-xs font-bold text-[#c8102e]">({formatRenewalDueLabel(renewalMeta)})</span>
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap gap-3 pt-1">
            <button type="button" onClick={() => navigate('/resident/housing-requests')} className="btn-primary">
              <FileText className="w-4 h-4" aria-hidden="true" />
              <span>ยื่นคำร้องย้าย / ยืนยันพักต่อ</span>
            </button>
            <button type="button" onClick={() => navigate('/resident/repair-new')} className="btn-secondary">
              <Wrench className="w-4 h-4" aria-hidden="true" />
              <span>แจ้งซ่อมห้อง {unit.id}</span>
            </button>
            <button type="button" onClick={() => navigate('/resident/repairs')} className="btn-secondary">
              งานซ่อมของฉัน ({myRepairs.length})
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <section className="app-card p-6 flex flex-wrap items-center justify-between gap-4 border-l-4 border-l-[#c8102e]">
        <div>
          <div className="text-xs font-bold text-[#c8102e]">ห้อง {RESIDENT_DEMO_UNIT_ID} • หอพักชาย อาคาร 1 ชั้น 2</div>
          <h1 className="text-2xl font-bold text-slate-900 mt-0.5">สวัสดีครับ นายสมชาย ใจดี</h1>
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => navigate('/resident/repair-new')} className="btn-primary">
            <Wrench className="w-4 h-4" aria-hidden="true" />
            <span>แจ้งซ่อมใหม่</span>
          </button>
        </div>
      </section>

      {prepCase && (
        <section className="app-card p-5 space-y-3 border-l-4 border-l-sky-600">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">
                เตรียมส่งมอบบ้าน {prepCase.proposedUnitId}
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-sky-100 text-sky-950 border border-sky-300">
                กำลังซ่อม
              </span>
            </div>
            <div className="text-sm font-bold text-slate-900">
              คาดเสร็จ {formatThaiDate(prepCase.repair?.expectedHandoverDate)}
            </div>
          </div>
          <CaseStraightTimeline item={prepCase} role="RESIDENT" showEvents={false} />
          <ProgressBar
            value={prepCase.repair?.progressPct ?? 0}
            max={100}
            label="ความคืบหน้า"
            valueLabel={`${prepCase.repair?.progressPct ?? 0}%`}
            tone="brand"
            showHeader
          />
          {prepCase.repair?.latestNote && (
            <div className="text-xs text-slate-700">{prepCase.repair.latestNote}</div>
          )}
        </section>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button type="button" onClick={() => navigate('/resident/housing')} className="kpi-card-btn">
          <div className="text-sm text-slate-600 font-medium">ห้องพักปัจจุบัน</div>
          <div className="text-2xl font-bold text-slate-900">{RESIDENT_DEMO_UNIT_ID}</div>
          <div className="text-xs text-slate-600">ดูข้อมูลห้องพักและเพื่อนบ้าน</div>
        </button>

        <button type="button" onClick={() => navigate('/resident/housing-requests')} className="kpi-card-btn">
          <div className="text-sm text-slate-600 font-medium">ยืนยันพักต่อ / คำร้องที่พัก</div>
          <div className="text-xl font-bold text-[#c8102e]">{formatRenewalDueLabel(renewalMeta)}</div>
          <div className="text-xs text-slate-600">
            คำร้องในระบบ {myHousingReqs.length} รายการ
          </div>
        </button>

        <div className="app-card p-4 space-y-1">
          <div className="text-sm text-slate-600 font-medium">กำลังดำเนินการซ่อม</div>
          <div className="text-2xl font-bold text-[#c8102e] tabular-nums">{myOpen.length} รายการ</div>
          <div className="text-xs text-slate-600">งานซ่อมที่ยังไม่ปิด</div>
        </div>

        <div className="app-card p-4 flex items-center justify-between gap-3">
          <div className="space-y-1 text-left">
            <div className="text-sm text-slate-600 font-medium">งานซ่อมเสร็จแล้ว</div>
            <div className="text-2xl font-bold text-emerald-700 tabular-nums">
              {myRepairs.length - myOpen.length} / {myRepairs.length}
            </div>
            <div className="text-xs text-slate-600">ซ่อมเสร็จเรียบร้อย</div>
          </div>
          <ProgressRing
            value={myRepairs.length > 0 ? Math.round(((myRepairs.length - myOpen.length) / myRepairs.length) * 100) : 100}
            size={56}
            strokeWidth={6}
            tone="success"
            label="อัตรางานซ่อมเสร็จ"
          />
        </div>
      </div>

      <section className="app-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <h2 className="text-lg font-bold text-slate-900">คำร้องล่าสุด</h2>
          <button type="button" onClick={() => navigate('/resident/repairs')} className="btn-link">
            <span>ทั้งหมด ({myRepairs.length})</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <div className="space-y-3">
          {myRepairs.slice(0, 3).map((r) => (
            <div
              key={r.id}
              className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-slate-900">
                    {r.id} • {r.category}
                  </span>
                  <UrgencyBadge urgency={r.urgency} />
                  <RepairStatusBadge status={r.status} />
                </div>
                <div className="text-sm text-slate-700">{r.summary}</div>
              </div>
              <button
                type="button"
                onClick={() => navigate(`/resident/repairs?ticket=${encodeURIComponent(r.id)}`)}
                className="btn-secondary text-sm shrink-0"
              >
                ดูสถานะ
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
