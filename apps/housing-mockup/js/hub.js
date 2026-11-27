import { ROLES, RESIDENT_DEMO_UNIT_ID, computeDepartmentUsage, sortRepairsByPriority, getInspectionDueStatus } from './domain.js';
import {
  escapeHtml,
  formatThaiDate,
  SHIFT_LABELS,
  DEPT_LABELS,
  renderOccupancyBadge,
  renderMaintenanceBadge,
  renderUrgencyBadge,
  renderRepairStatusBadge
} from './ui-helpers.js';

export function renderHubView(snapshot) {
  const { data, role, referenceDate } = snapshot;

  const totalUnits = data.units.length;
  const occupiedUnits = data.units.filter((u) => u.occupancyStatus === 'OCCUPIED');
  const readyVacantUnits = data.units.filter((u) => u.occupancyStatus === 'VACANT' && u.maintenanceStatus !== 'MAJOR_REPAIR');
  const vacantHouses = readyVacantUnits.filter((u) => u.type === 'HOUSE').length;
  const vacantDorms = readyVacantUnits.filter((u) => u.type === 'DORM').length;
  const occPct = Math.round((occupiedUnits.length / totalUnits) * 100);

  const openRepairs = sortRepairsByPriority(data.repairs).filter((r) => r.status !== 'COMPLETED');
  const hazardRepairs = openRepairs.filter((r) => r.urgency === 'HAZARDOUS');
  const urgentRepairs = openRepairs.filter((r) => r.urgency === 'URGENT');
  const normalRepairs = openRepairs.filter((r) => r.urgency === 'NORMAL');

  const overdueInspections = data.inspections.filter((i) => getInspectionDueStatus(i.nextDueDate, referenceDate) === 'OVERDUE');
  const okInspections = data.inspections.filter((i) => getInspectionDueStatus(i.nextDueDate, referenceDate) === 'OK').length;

  const usageMap = computeDepartmentUsage(data.units, data.households, data.departments);

  if (role === ROLES.RESIDENT) {
    const myRepairs = sortRepairsByPriority(data.repairs.filter((r) => r.unitId === RESIDENT_DEMO_UNIT_ID));
    const myOpen = myRepairs.filter((r) => r.status !== 'COMPLETED');

    return `
      <div class="space-y-6">
        <section class="app-card p-6 flex flex-wrap items-center justify-between gap-4 border-l-4 border-l-emerald-600">
          <div>
            <div class="text-xs font-bold text-emerald-800 uppercase">บริการพนักงานผู้พักอาศัย</div>
            <h1 class="text-2xl font-bold text-slate-900 mt-0.5">สวัสดีครับ คุณสมชาย ใจดี</h1>
            <p class="text-sm sm:text-base text-slate-700 mt-1">
              ห้องพักของคุณ: <strong class="text-slate-900">ห้อง ${RESIDENT_DEMO_UNIT_ID}</strong> (หอพักชาย อาคาร 1 ชั้น 2 • ฝ่ายผลิต • กะดึก)
            </p>
          </div>
          <div class="flex flex-wrap gap-3">
            <button type="button" data-nav="repair-submit" class="btn-primary">ส่งคำร้องแจ้งซ่อมใหม่</button>
            <button type="button" data-nav="my-housing" class="btn-secondary">ข้อมูลห้องพักของฉัน</button>
          </div>
        </section>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <button type="button" data-nav="my-housing" class="kpi-card-btn">
            <div class="text-sm text-slate-600 font-medium">ห้องพักปัจจุบัน</div>
            <div class="text-2xl font-bold text-slate-900">${RESIDENT_DEMO_UNIT_ID}</div>
            <div class="text-xs text-slate-600">หอพักชาย อาคาร 1 ชั้น 2 • กดดูรายละเอียด</div>
          </button>
          <button type="button" data-nav="repair-manage" data-nav-filter="OPEN" class="kpi-card-btn">
            <div class="text-sm text-slate-600 font-medium">คำร้องซ่อมที่กำลังดำเนินการ</div>
            <div class="text-2xl font-bold text-blue-800 tabular-nums">${myOpen.length} รายการ</div>
            <div class="text-xs text-slate-600">กดเพื่อติดตามความคืบหน้า</div>
          </button>
          <button type="button" data-nav="repair-manage" data-nav-filter="COMPLETED" class="kpi-card-btn">
            <div class="text-sm text-slate-600 font-medium">คำร้องที่เสร็จสิ้นแล้ว</div>
            <div class="text-2xl font-bold text-emerald-700 tabular-nums">${myRepairs.length - myOpen.length} รายการ</div>
            <div class="text-xs text-slate-600">แสดงเฉพาะคำร้องของห้องคุณ</div>
          </button>
        </div>

        <section class="app-card p-5 sm:p-6 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <h2 class="text-lg font-bold text-slate-900">คำร้องแจ้งซ่อมล่าสุดของห้อง ${RESIDENT_DEMO_UNIT_ID}</h2>
            <button type="button" data-nav="repair-manage" class="btn-link">ดูทั้งหมด (${myRepairs.length}) →</button>
          </div>
          <div class="space-y-3">
            ${myRepairs.slice(0, 3).map((r) => `
              <div class="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
                <div class="space-y-1 min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="font-bold text-slate-900">${escapeHtml(r.id)} • ${escapeHtml(r.category)}</span>
                    ${renderUrgencyBadge(r.urgency)}
                    ${renderRepairStatusBadge(r.status)}
                  </div>
                  <div class="text-sm text-slate-700">${escapeHtml(r.summary)}</div>
                </div>
                <button type="button" data-nav="repair-manage" data-nav-repair="${escapeHtml(r.id)}" class="btn-secondary text-sm shrink-0">ดูสถานะ</button>
              </div>
            `).join('')}
          </div>
        </section>
      </div>
    `;
  }

  // Separate House vs Dorm accessible progress bars so 100% full house quota is never masked by vacant dorm rooms
  const quotaBarsHtml = data.departments.map((dept) => {
    const u = usageMap[dept.code];
    const housePct = dept.houseQuota > 0 ? Math.min(100, Math.round((u.usedHouses / dept.houseQuota) * 100)) : 0;
    const dormPct = dept.dormQuota > 0 ? Math.min(100, Math.round((u.usedDormRooms / dept.dormQuota) * 100)) : 0;
    const houseFull = dept.houseQuota > 0 && u.usedHouses >= dept.houseQuota;
    const dormFull = dept.dormQuota > 0 && u.usedDormRooms >= dept.dormQuota;

    return `
      <div class="p-3.5 rounded-xl border ${houseFull || dormFull ? 'border-amber-200 bg-amber-50/30' : 'border-slate-200 bg-slate-50/60'} space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <span class="font-bold text-slate-900 text-sm">${escapeHtml(dept.name)}</span>
            ${houseFull ? '<span class="text-xs font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-900 border border-red-200">เต็มโควตาบ้านเดี่ยว</span>' : ''}
            ${dormFull ? '<span class="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200">เต็มโควตาหอพัก</span>' : ''}
          </div>
          <span class="text-xs font-semibold text-slate-700 tabular-nums">
            ผู้พักรวม ${u.usedPeople}/${dept.headcountQuota} คน
          </span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs tabular-nums">
          <div class="space-y-1">
            <div class="flex items-center justify-between">
              <span class="text-slate-700 font-medium">บ้านพักเดี่ยว</span>
              <span class="font-bold ${houseFull ? 'text-red-700' : 'text-slate-900'}">${u.usedHouses}/${dept.houseQuota} หลัง (${housePct}%)</span>
            </div>
            <div class="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden"
                 role="progressbar"
                 aria-label="โควตาบ้านพักเดี่ยว ${escapeHtml(dept.name)}"
                 aria-valuenow="${u.usedHouses}"
                 aria-valuemin="0"
                 aria-valuemax="${dept.houseQuota}"
                 title="บ้านพักเดี่ยว ${u.usedHouses} จาก ${dept.houseQuota} หลัง (${housePct}%)">
              <div class="h-full rounded-full ${houseFull ? 'bg-red-600' : 'bg-blue-700'}" style="width: ${housePct}%"></div>
            </div>
          </div>

          <div class="space-y-1">
            <div class="flex items-center justify-between">
              <span class="text-slate-700 font-medium">ห้องหอพัก</span>
              <span class="font-bold ${dormFull ? 'text-amber-800' : 'text-slate-900'}">${u.usedDormRooms}/${dept.dormQuota} ห้อง (${dormPct}%)</span>
            </div>
            <div class="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden"
                 role="progressbar"
                 aria-label="โควตาห้องหอพัก ${escapeHtml(dept.name)}"
                 aria-valuenow="${u.usedDormRooms}"
                 aria-valuemin="0"
                 aria-valuemax="${dept.dormQuota}"
                 title="ห้องหอพัก ${u.usedDormRooms} จาก ${dept.dormQuota} ห้อง (${dormPct}%)">
              <div class="h-full rounded-full ${dormFull ? 'bg-amber-600' : 'bg-emerald-600'}" style="width: ${dormPct}%"></div>
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');

  if (role === ROLES.VIEWER) {
    return `
      <div class="space-y-6">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 class="text-2xl font-bold text-slate-900">รายงานภาพรวมที่พักอาศัยและงานซ่อมบำรุง</h1>
            <p class="text-slate-600">สรุปตัวเลขการใช้งานจริงเทียบโควตาและรายการค้างติดตาม (สิทธิ์อ่านอย่างเดียว)</p>
          </div>
          <div class="flex flex-wrap gap-2 no-print">
            <button type="button" data-nav="map" class="btn-primary text-sm">เปิดแผนผังที่พัก</button>
            <button type="button" onclick="window.print()" class="hidden sm:inline-flex btn-secondary text-sm">พิมพ์รายงานสรุป</button>
          </div>
        </div>

        ${renderDashboardKpis({ totalUnits, occupiedCount: occupiedUnits.length, occPct, readyVacant: readyVacantUnits.length, vacantHouses, vacantDorms, openRepairs, hazardRepairs, urgentRepairs, normalRepairs, okInspections, totalInspections: data.inspections.length, overdueInspections })}

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section class="lg:col-span-7 app-card p-5 sm:p-6 space-y-4">
            <div class="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 class="text-lg font-bold text-slate-900">อัตราการใช้โควตาแยกตามแผนก</h2>
              <button type="button" data-nav="master-data" class="btn-link no-print">ดูตารางละเอียด →</button>
            </div>
            <div class="space-y-3">${quotaBarsHtml}</div>
          </section>

          <section class="lg:col-span-5 app-card p-5 sm:p-6 space-y-4">
            <div class="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 class="text-lg font-bold text-slate-900">สรุปงานซ่อมค้างและรอบตรวจ</h2>
              <button type="button" data-nav="repair-manage" class="btn-link no-print">เปิดดูทั้งหมด →</button>
            </div>
            <div class="space-y-2.5">
              ${openRepairs.slice(0, 4).map((r) => `
                <button type="button" data-nav="repair-manage" data-nav-repair="${escapeHtml(r.id)}" class="w-full text-left p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50/40 hover:border-blue-300 text-sm flex items-center justify-between gap-2 min-h-[44px]">
                  <div class="min-w-0">
                    <div class="font-bold text-slate-900">${escapeHtml(r.id)} (${escapeHtml(r.unitId)}) • ${escapeHtml(r.category)}</div>
                    <div class="text-xs text-slate-600 mt-0.5">${escapeHtml(r.summary)}</div>
                  </div>
                  ${renderUrgencyBadge(r.urgency)}
                </button>
              `).join('')}
            </div>
          </section>
        </div>
      </div>
    `;
  }

  // ADMIN Operational Dashboard
  return `
    <div class="space-y-6">
      <!-- Page Header (Primary CTA first on mobile, desktop Print hidden on narrow phones) -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">ภาพรวมการปฏิบัติงานประจำวัน</h1>
          <p class="text-sm sm:text-base text-slate-600">ติดตามสถานะบ้านพัก คำขอรอจัดสรร คิวงานซ่อมเร่งด่วน และรายการตรวจตามรอบ</p>
        </div>
        <div class="flex flex-wrap gap-2.5 no-print">
          <button type="button" data-nav="map" class="btn-primary text-sm">เปิดแผนผังที่พัก</button>
          <button type="button" data-nav="repair-submit" class="btn-secondary text-sm">รับแจ้งซ่อมใหม่</button>
          <button type="button" onclick="window.print()" class="hidden sm:inline-flex btn-secondary text-sm">พิมพ์สรุปประจำวัน</button>
        </div>
      </div>

      <!-- Urgent Action Banner -->
      ${(hazardRepairs.length > 0 || overdueInspections.length > 0)
        ? `<section class="app-card p-4 border-l-4 border-l-red-600 bg-red-50/60 flex flex-wrap items-center justify-between gap-3">
             <div class="text-sm text-red-950">
               <strong>รายการที่ต้องติดตามด่วนวันนี้:</strong>
               พบคำร้องระดับอันตราย <strong>${hazardRepairs.length} รายการ</strong>
               ${overdueInspections.length > 0 ? `และรายการตรวจเกินกำหนด <strong>${overdueInspections.length} รายการ</strong>` : ''}
             </div>
             <div class="flex flex-wrap gap-2 no-print">
               ${hazardRepairs.length > 0 ? '<button type="button" data-nav="repair-manage" data-nav-filter="HAZARDOUS" class="btn-danger text-sm">จัดการเคสอันตราย</button>' : ''}
               ${overdueInspections.length > 0 ? '<button type="button" data-nav="preventive" class="btn-secondary text-sm">ดูรายการตรวจเกินกำหนด</button>' : ''}
             </div>
           </section>`
        : ''}

      <!-- 4 Clickable Operational KPI Cards -->
      ${renderDashboardKpis({ totalUnits, occupiedCount: occupiedUnits.length, occPct, readyVacant: readyVacantUnits.length, vacantHouses, vacantDorms, openRepairs, hazardRepairs, urgentRepairs, normalRepairs, okInspections, totalInspections: data.inspections.length, overdueInspections })}

      <!-- Two Core Live Queues (System 1 & System 2) -->
      <div class="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <!-- System 1: Pending Allocation Queue -->
        <section class="app-card p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div class="space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h2 class="text-lg font-bold text-slate-900">คิวคำขอจัดสรรที่พักล่าสุด</h2>
                <p class="text-xs text-slate-600">เลือกคำขอเพื่อคำนวณ 3 ทางเลือกและตรวจเพื่อนบ้าน</p>
              </div>
              <span class="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-900 tabular-nums">
                รอพิจารณา ${data.pendingRequests.length} รายการ
              </span>
            </div>

            ${data.pendingRequests.length > 0
              ? `<div class="space-y-2.5">
                   ${data.pendingRequests.slice(0, 4).map((req) => `
                     <div class="p-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                       <div class="min-w-0 flex-1 space-y-1">
                         <div class="font-bold text-slate-900 text-sm sm:text-base">
                           ${escapeHtml(req.applicantName)}
                           <span class="text-xs font-normal text-slate-600">(${escapeHtml(req.id)})</span>
                         </div>
                         <div class="text-xs text-slate-700 leading-relaxed">
                           ${escapeHtml(DEPT_LABELS[req.originDepartment])} • ${escapeHtml(SHIFT_LABELS[req.shift])} • <strong>${req.requestedType === 'HOUSE' ? 'ขอบ้านเดี่ยว' : 'ขอห้องหอพัก'} (${req.householdSize} คน)</strong>
                         </div>
                       </div>
                       <button type="button" data-nav="allocation" data-nav-req="${escapeHtml(req.id)}" class="btn-secondary text-sm shrink-0">
                         พิจารณาจัดสรร
                       </button>
                     </div>
                   `).join('')}
                 </div>`
              : '<div class="p-6 text-center text-sm text-slate-600 bg-slate-50 rounded-xl">ไม่มีคำขอรอจัดสรรในขณะนี้</div>'}
          </div>

          <div class="pt-2 border-t border-slate-100 flex justify-end no-print">
            <button type="button" data-nav="allocation" class="btn-link">
              ไปหน้าแนะนำการจัดสรรทั้งหมด →
            </button>
          </div>
        </section>

        <!-- System 2: Priority Repair Queue -->
        <section class="app-card p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div class="space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h2 class="text-lg font-bold text-slate-900">คิวงานซ่อมล่าสุด (เรียงเคสอันตรายก่อน)</h2>
                <p class="text-xs text-slate-600">คลิกเพื่อไปที่ใบงานโดยตรงและอัปเดตสถานะ 4 ขั้น</p>
              </div>
              <span class="px-2.5 py-1 rounded-full text-xs font-bold ${hazardRepairs.length > 0 ? 'bg-red-100 text-red-900' : 'bg-slate-100 text-slate-800'} tabular-nums">
                เปิดค้าง ${openRepairs.length} รายการ
              </span>
            </div>

            ${openRepairs.length > 0
              ? `<div class="space-y-2.5">
                   ${openRepairs.slice(0, 4).map((rep) => `
                     <div class="p-3.5 rounded-xl border ${rep.urgency === 'HAZARDOUS' ? 'border-red-300 bg-red-50/40' : 'border-slate-200 hover:bg-slate-50'} flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                       <div class="min-w-0 flex-1 space-y-1">
                         <div class="flex flex-wrap items-center gap-2">
                           <span class="font-bold text-slate-900 text-sm">${escapeHtml(rep.id)} (${escapeHtml(rep.unitId)})</span>
                           ${renderUrgencyBadge(rep.urgency)}
                           ${renderRepairStatusBadge(rep.status)}
                         </div>
                         <div class="text-xs text-slate-700 leading-relaxed">${escapeHtml(rep.summary)}</div>
                       </div>
                       <button type="button" data-nav="repair-manage" data-nav-repair="${escapeHtml(rep.id)}" class="btn-secondary text-sm shrink-0">
                         จัดการสถานะ
                       </button>
                     </div>
                   `).join('')}
                 </div>`
              : '<div class="p-6 text-center text-sm text-slate-600 bg-slate-50 rounded-xl">ไม่มีงานซ่อมค้างในขณะนี้</div>'}
          </div>

          <div class="pt-2 border-t border-slate-100 flex justify-end no-print">
            <button type="button" data-nav="repair-manage" class="btn-link">
              เปิดรายการงานซ่อมทั้งหมด →
            </button>
          </div>
        </section>
      </div>

      <!-- Bottom Analytics & Preventive Strip -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section class="lg:col-span-7 app-card p-5 sm:p-6 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <h2 class="text-lg font-bold text-slate-900">สัดส่วนการใช้โควตาที่พักรายแผนก</h2>
              <p class="text-xs text-slate-600">แยกแถบบ้านเดี่ยวกับหอพักชัดเจน (นับสิทธิ์ตามแผนกต้นทาง)</p>
            </div>
            <button type="button" data-nav="master-data" class="btn-link no-print">
              ดูตารางโควตาและย้ายสังกัด →
            </button>
          </div>
          <div class="space-y-3">${quotaBarsHtml}</div>
        </section>

        <section class="lg:col-span-5 app-card p-5 sm:p-6 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <h2 class="text-lg font-bold text-slate-900">กำหนดตรวจอาคารและอีเมลล่าสุด</h2>
              <p class="text-xs text-slate-600">รายการที่ถึงกำหนดและสรุปการส่งอีเมลอัตโนมัติ</p>
            </div>
            <button type="button" data-nav="preventive" class="btn-link no-print">
              เปิดตารางตรวจ →
            </button>
          </div>

          <div class="space-y-2.5 text-sm">
            ${data.inspections.slice(0, 2).map((ins) => {
              const st = getInspectionDueStatus(ins.nextDueDate, referenceDate);
              return `
                <div class="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <div class="font-semibold text-slate-900">${escapeHtml(ins.title)}</div>
                    <div class="text-xs text-slate-600">ครบกำหนด ${escapeHtml(formatThaiDate(ins.nextDueDate))}</div>
                  </div>
                  <span class="status-pill ${st === 'OVERDUE' ? 'badge-maint-hazard' : st === 'DUE_SOON' ? 'badge-maint-urgent' : 'badge-vacant'}">
                    ${st === 'OVERDUE' ? 'เกินกำหนด' : st === 'DUE_SOON' ? 'ใกล้กำหนด' : 'ปกติ'}
                  </span>
                </div>
              `;
            }).join('')}

            ${data.emails[0]
              ? `<div class="p-3 rounded-xl border border-blue-200 bg-blue-50/60">
                   <div class="text-xs font-bold text-blue-900">อีเมลแจ้งเตือนล่าสุด: ${escapeHtml(data.emails[0].typeLabel)}</div>
                   <div class="text-xs text-slate-700 mt-0.5">${escapeHtml(data.emails[0].subject)}</div>
                 </div>`
              : ''}
          </div>
        </section>
      </div>
    </div>
  `;
}

function renderDashboardKpis({ totalUnits, occupiedCount, occPct, readyVacant, vacantHouses, vacantDorms, openRepairs, hazardRepairs, urgentRepairs, normalRepairs, okInspections, totalInspections, overdueInspections }) {
  const inspPct = Math.round((okInspections / Math.max(1, totalInspections)) * 100);
  const vacantPct = Math.round((readyVacant / Math.max(1, totalUnits)) * 100);

  const openTotal = openRepairs.length;
  const hazShare = openTotal > 0 ? Math.round((hazardRepairs.length / openTotal) * 100) : 0;
  const urgShare = openTotal > 0 ? Math.round((urgentRepairs.length / openTotal) * 100) : 0;
  const normShare = openTotal > 0 ? Math.max(0, 100 - hazShare - urgShare) : 0;

  return `
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <button type="button" data-nav="master-data" data-nav-tab="units" data-nav-occ="OCCUPIED" class="kpi-card-btn">
        <div class="text-sm text-slate-600 font-medium">อัตราการเข้าพักปัจจุบัน</div>
        <div class="flex items-baseline justify-between w-full">
          <span class="text-2xl font-bold text-slate-900 tabular-nums">${occupiedCount} / ${totalUnits} หน่วย</span>
          <span class="text-sm font-bold text-blue-800 tabular-nums">${occPct}%</span>
        </div>
        <div class="w-full h-2 rounded-full bg-slate-200 overflow-hidden" role="progressbar" aria-label="อัตราการเข้าพัก" aria-valuenow="${occPct}" aria-valuemin="0" aria-valuemax="100">
          <div class="h-full bg-blue-700 rounded-full" style="width:${occPct}%"></div>
        </div>
        <div class="text-xs text-slate-600">รวมบ้านเดี่ยวและห้องหอพัก • กดดูรายชื่อ</div>
      </button>

      <button type="button" data-nav="master-data" data-nav-tab="units" data-nav-occ="VACANT_READY" class="kpi-card-btn">
        <div class="text-sm text-slate-600 font-medium">ว่างพร้อมจัดสรรทันที</div>
        <div class="flex items-baseline justify-between w-full">
          <span class="text-2xl font-bold text-emerald-700 tabular-nums">${readyVacant} หน่วย</span>
          <span class="text-xs font-semibold text-emerald-800 tabular-nums">${vacantPct}% ของทั้งหมด</span>
        </div>
        <div class="w-full h-2 rounded-full bg-slate-200 overflow-hidden" role="progressbar" aria-label="สัดส่วนห้องว่างพร้อมจัดสรร" aria-valuenow="${vacantPct}" aria-valuemin="0" aria-valuemax="100">
          <div class="h-full bg-emerald-600 rounded-full" style="width:${vacantPct}%"></div>
        </div>
        <div class="text-xs text-slate-600">บ้านเดี่ยว ${vacantHouses} หลัง • หอพัก ${vacantDorms} ห้อง</div>
      </button>

      <button type="button" data-nav="repair-manage" data-nav-filter="OPEN" class="kpi-card-btn ${hazardRepairs.length > 0 ? 'border-red-300' : ''}">
        <div class="text-sm text-slate-600 font-medium">งานซ่อมที่ยังไม่ปิด</div>
        <div class="flex items-baseline justify-between w-full">
          <span class="text-2xl font-bold ${hazardRepairs.length > 0 ? 'text-red-700' : 'text-slate-900'} tabular-nums">${openTotal} รายการ</span>
          <span class="text-xs font-bold ${hazardRepairs.length > 0 ? 'text-red-700' : 'text-slate-600'} tabular-nums">อันตราย ${hazardRepairs.length}</span>
        </div>
        <div class="w-full h-2 rounded-full bg-slate-200 overflow-hidden flex" role="img" aria-label="สัดส่วนความเร่งด่วนของงานซ่อมค้าง: อันตราย ${hazardRepairs.length}, ด่วน ${urgentRepairs.length}, ปกติ ${normalRepairs.length}">
          ${openTotal > 0
            ? `<div class="h-full bg-red-600" style="width:${hazShare}%" title="อันตราย ${hazardRepairs.length} รายการ"></div>
               <div class="h-full bg-orange-500" style="width:${urgShare}%" title="งานด่วน ${urgentRepairs.length} รายการ"></div>
               <div class="h-full bg-amber-400" style="width:${normShare}%" title="งานปกติ ${normalRepairs.length} รายการ"></div>`
            : ''}
        </div>
        <div class="text-xs text-slate-600">
          ${openTotal > 0 ? `อันตราย ${hazardRepairs.length} • ด่วน ${urgentRepairs.length} • ปกติ ${normalRepairs.length}` : 'ไม่มีงานซ่อมค้างในระบบ'}
        </div>
      </button>

      <button type="button" data-nav="preventive" class="kpi-card-btn">
        <div class="text-sm text-slate-600 font-medium">สถานะการตรวจอาคารตามรอบ</div>
        <div class="flex items-baseline justify-between w-full">
          <span class="text-2xl font-bold text-slate-900 tabular-nums">${okInspections} / ${totalInspections} รายการ</span>
          <span class="text-xs font-semibold ${overdueInspections.length > 0 ? 'text-red-700' : 'text-emerald-700'} tabular-nums">เกินกำหนด ${overdueInspections.length}</span>
        </div>
        <div class="w-full h-2 rounded-full bg-slate-200 overflow-hidden" role="progressbar" aria-label="รายการตรวจที่ยังไม่ถึงรอบ" aria-valuenow="${inspPct}" aria-valuemin="0" aria-valuemax="100">
          <div class="h-full bg-slate-700 rounded-full" style="width:${inspPct}%"></div>
        </div>
        <div class="text-xs text-slate-600">คำนวณรอบถัดไปอัตโนมัติ • กดดูตารางตรวจ</div>
      </button>
    </div>
  `;
}

export function renderMyHousingView(snapshot) {
  const { data } = snapshot;
  const unit = data.units.find((u) => u.id === RESIDENT_DEMO_UNIT_ID);
  const hh = data.households.find((h) => h.unitId === RESIDENT_DEMO_UNIT_ID);
  const myRepairs = data.repairs.filter((r) => r.unitId === RESIDENT_DEMO_UNIT_ID);

  if (!unit || !hh) {
    return `<div class="app-card p-6">ไม่พบข้อมูลที่พักของคุณ</div>`;
  }

  return `
    <div class="space-y-6 max-w-4xl">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">ข้อมูลที่พักของฉัน</h1>
        <p class="text-slate-600">รายละเอียดห้องพัก สิทธิ์แผนก และประวัติการเข้าพักเฉพาะของคุณ</p>
      </div>

      <section class="app-card p-6 space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <div class="text-sm text-slate-600">${escapeHtml(unit.zone)} • ชั้น ${unit.floor}</div>
            <h2 class="text-2xl font-bold text-slate-900">ห้อง ${escapeHtml(unit.id)} (${escapeHtml(unit.typeLabel)})</h2>
          </div>
          <div class="flex flex-wrap gap-2">
            ${renderOccupancyBadge(unit.occupancyStatus)}
            ${renderMaintenanceBadge(unit.maintenanceStatus)}
          </div>
        </div>

        <dl class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm sm:text-base">
          <div class="bg-slate-50 p-4 rounded-xl border border-slate-200">
            <dt class="text-slate-600 text-sm">ชื่อผู้ถือสิทธิ์</dt>
            <dd class="font-bold text-slate-900 mt-0.5">${escapeHtml(hh.residentName)} (${escapeHtml(hh.employeeId)})</dd>
          </div>
          <div class="bg-slate-50 p-4 rounded-xl border border-slate-200">
            <dt class="text-slate-600 text-sm">แผนกและกะการทำงาน</dt>
            <dd class="font-bold text-slate-900 mt-0.5">${escapeHtml(DEPT_LABELS[hh.currentDepartment] || hh.currentDepartment)} • ${escapeHtml(SHIFT_LABELS[hh.shift] || hh.shift)}</dd>
          </div>
          <div class="bg-slate-50 p-4 rounded-xl border border-slate-200">
            <dt class="text-slate-600 text-sm">ความจุห้องพัก / จำนวนสมาชิก</dt>
            <dd class="font-bold text-slate-900 mt-0.5 tabular-nums">${hh.householdSize} / ${unit.capacity} คน</dd>
          </div>
          <div class="bg-slate-50 p-4 rounded-xl border border-slate-200">
            <dt class="text-slate-600 text-sm">ระยะทางไปยังจุดปฏิบัติงาน</dt>
            <dd class="font-bold text-slate-900 mt-0.5 tabular-nums">ประมาณ ${unit.distanceMeters} เมตร</dd>
          </div>
        </dl>

        <div class="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm text-blue-950">
          <strong>หมายเหตุการคุ้มครองข้อมูลส่วนบุคคล:</strong> หน้าจอพนักงานจะไม่แสดงชื่อ ข้อมูลครอบครัว หรือคำร้องแจ้งซ่อมของห้องข้างเคียง
        </div>

        <div class="flex flex-wrap gap-3 pt-2">
          <button type="button" data-nav="repair-submit" class="btn-primary">แจ้งซ่อมสำหรับห้อง ${escapeHtml(unit.id)}</button>
          <button type="button" data-nav="repair-manage" class="btn-secondary">ดูคำร้องแจ้งซ่อมของฉัน (${myRepairs.length} รายการ)</button>
        </div>
      </section>
    </div>
  `;
}
