import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, KeyRound, Wrench } from 'lucide-react';
import { RESIDENT_DEMO_UNIT_ID, sortRepairsByPriority } from '../domain/housingRules';
import { DEPT_LABELS, SHIFT_LABELS } from '../domain/formatters';
import { useHousing } from '../context/HousingContext';
import {
  MaintenanceBadge,
  OccupancyBadge,
  RepairStatusBadge,
  UrgencyBadge
} from '../components/StatusBadges';

export const ResidentHomePage: React.FC<{ mode: 'home' | 'housing' }> = ({ mode }) => {
  const { data } = useHousing();
  const navigate = useNavigate();

  if (!data) return null;

  const unit = data.units.find((u) => u.id === RESIDENT_DEMO_UNIT_ID);
  const hh = data.households.find((h) => h.unitId === RESIDENT_DEMO_UNIT_ID);
  const myRepairs = sortRepairsByPriority(data.repairs.filter((r) => r.unitId === RESIDENT_DEMO_UNIT_ID));
  const myOpen = myRepairs.filter((r) => r.status !== 'COMPLETED');

  if (mode === 'housing') {
    if (!unit || !hh) {
      return <div className="app-card p-6 text-slate-700">ไม่พบข้อมูลห้องพัก</div>;
    }

    return (
      <div className="space-y-5 max-w-4xl">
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
          </dl>

          <div className="flex flex-wrap gap-3 pt-1">
            <button type="button" onClick={() => navigate('/resident/repair-new')} className="btn-primary">
              <Wrench className="w-4 h-4" aria-hidden="true" />
              <span>แจ้งซ่อมห้อง {unit.id}</span>
            </button>
            <button type="button" onClick={() => navigate('/resident/repairs')} className="btn-secondary">
              คำร้องของฉัน ({myRepairs.length})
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
          <button type="button" onClick={() => navigate('/resident/housing')} className="btn-secondary">
            <KeyRound className="w-4 h-4" aria-hidden="true" />
            <span>ข้อมูลห้องพัก</span>
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button type="button" onClick={() => navigate('/resident/housing')} className="kpi-card-btn">
          <div className="text-sm text-slate-600 font-medium">ห้องพักปัจจุบัน</div>
          <div className="text-2xl font-bold text-slate-900">{RESIDENT_DEMO_UNIT_ID}</div>
          <div className="text-xs text-slate-600">หอพักชาย อาคาร 1 ชั้น 2</div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/resident/repairs?filter=OPEN')}
          className="kpi-card-btn"
        >
          <div className="text-sm text-slate-600 font-medium">กำลังดำเนินการ</div>
          <div className="text-2xl font-bold text-[#c8102e] tabular-nums">{myOpen.length} รายการ</div>
          <div className="text-xs text-slate-600">คำร้องที่ยังไม่ปิด</div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/resident/repairs?filter=COMPLETED')}
          className="kpi-card-btn"
        >
          <div className="text-sm text-slate-600 font-medium">เสร็จสิ้นแล้ว</div>
          <div className="text-2xl font-bold text-emerald-700 tabular-nums">
            {myRepairs.length - myOpen.length} รายการ
          </div>
          <div className="text-xs text-slate-600">ปิดงานเรียบร้อย</div>
        </button>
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
