import { ROLES, canMutate, computeDepartmentUsage } from './domain.js';
import { store } from './store.js';
import {
  escapeHtml,
  formatThaiDate,
  DEPT_LABELS,
  renderOccupancyBadge,
  renderMaintenanceBadge,
  openModal,
  closeModal,
  showFieldError,
  clearFieldError,
  showToast
} from './ui-helpers.js';

const masterLocalState = {
  tab: 'quotas',
  searchQuery: '',
  typeFilter: 'ALL',
  occupancyFilter: 'ALL',
  lastAppliedParamSig: ''
};

export function renderMasterDataView(snapshot) {
  const { data, role, params } = snapshot;
  const isAdmin = canMutate(role);
  const isViewer = role === ROLES.VIEWER;

  const paramSig = JSON.stringify({ t: params?.tab || '', o: params?.occupancyFilter || '' });
  if (paramSig !== masterLocalState.lastAppliedParamSig) {
    masterLocalState.lastAppliedParamSig = paramSig;
    if (params?.tab && ['quotas', 'units', 'clusters'].includes(params.tab)) {
      masterLocalState.tab = params.tab;
    }
    if (params?.occupancyFilter) {
      masterLocalState.occupancyFilter = params.occupancyFilter;
      masterLocalState.typeFilter = 'ALL';
      masterLocalState.searchQuery = '';
    }
  }

  return `
    <div class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">
            ${isViewer ? 'รายงานโควตาและสรุปสถานะที่พัก' : 'ข้อมูลที่พัก โควตาแผนก และกลุ่มรูปแบบการพักอาศัย'}
          </h1>
          <p class="text-slate-600">
            ${isViewer
              ? 'ดูยอดการใช้งานจริงเทียบโควตาตามแผนกและภาพรวมหน่วยที่พัก (ซ่อนชื่อส่วนบุคคลตามสิทธิ์ผู้บริหารและผู้กำกับดูแล)'
              : 'จัดการทะเบียนบ้านพัก ประวัติเข้าอยู่-ย้ายออก ตรวจสอบโควตาแยกแผนกต้นทาง และตกลงเกณฑ์ความเข้ากันได้ของเพื่อนบ้าน'}
          </p>
        </div>
        <button type="button" onclick="window.print()" class="hidden sm:inline-flex btn-secondary text-sm no-print">พิมพ์รายงาน</button>
      </div>

      <!-- Accessible Tabs (Subordinate tonal tab-pill style) -->
      <div class="flex flex-wrap gap-2 border-b border-slate-200 pb-3" role="tablist" aria-label="หมวดหมู่ข้อมูลหลัก">
        <button type="button" role="tab" aria-selected="${masterLocalState.tab === 'quotas'}" data-master-tab="quotas" class="tab-pill ${masterLocalState.tab === 'quotas' ? 'is-active' : ''}">
          โควตาตามแผนกและการย้ายสังกัด
        </button>
        <button type="button" role="tab" aria-selected="${masterLocalState.tab === 'units'}" data-master-tab="units" class="tab-pill ${masterLocalState.tab === 'units' ? 'is-active' : ''}">
          ทะเบียนที่พักและประวัติเข้าอยู่-ย้ายออก
        </button>
        <button type="button" role="tab" aria-selected="${masterLocalState.tab === 'clusters'}" data-master-tab="clusters" class="tab-pill ${masterLocalState.tab === 'clusters' ? 'is-active' : ''}">
          กลุ่มรูปแบบการพักและความเข้ากันได้
        </button>
      </div>

      ${masterLocalState.tab === 'quotas' ? renderQuotasTab(data, isAdmin, isViewer) : ''}
      ${masterLocalState.tab === 'units' ? renderUnitsTab(data, isAdmin, isViewer) : ''}
      ${masterLocalState.tab === 'clusters' ? renderClustersTab(data) : ''}
    </div>
  `;
}

function renderQuotasTab(data, isAdmin, isViewer) {
  const usageMap = computeDepartmentUsage(data.units, data.households, data.departments);

  const rows = data.departments.map((dept) => {
    const u = usageMap[dept.code];
    const houseRem = dept.houseQuota - u.usedHouses;
    const dormRem = dept.dormQuota - u.usedDormRooms;
    const pplRem = dept.headcountQuota - u.usedPeople;

    return `
      <tr class="border-b border-slate-200 hover:bg-slate-50">
        <td class="px-4 py-3.5 font-bold text-slate-900">
          ${escapeHtml(dept.name)} <span class="text-xs font-normal text-slate-600">(${escapeHtml(dept.code)})</span>
          <div class="text-xs font-normal text-slate-600 mt-0.5">${escapeHtml(dept.note)}</div>
        </td>
        <td class="px-4 py-3.5 tabular-nums whitespace-nowrap">
          <span class="font-bold">${u.usedHouses} / ${dept.houseQuota}</span> หลัง
          <div class="text-xs ${houseRem <= 0 ? 'text-red-700 font-semibold' : 'text-emerald-700'}">คงเหลือ ${houseRem} หลัง</div>
        </td>
        <td class="px-4 py-3.5 tabular-nums whitespace-nowrap">
          <span class="font-bold">${u.usedDormRooms} / ${dept.dormQuota}</span> ห้อง
          <div class="text-xs ${dormRem <= 0 ? 'text-red-700 font-semibold' : 'text-emerald-700'}">คงเหลือ ${dormRem} ห้อง</div>
        </td>
        <td class="px-4 py-3.5 tabular-nums whitespace-nowrap">
          <span class="font-bold">${u.usedPeople} / ${dept.headcountQuota}</span> คน
          <div class="text-xs text-slate-600">เหลือสิทธิ์ ${pplRem} คน</div>
        </td>
        <td class="px-4 py-3.5 text-sm">
          ${u.transferOutCount > 0
            ? `<span class="inline-block px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-semibold">ย้ายออก ${u.transferOutCount} สิทธิ์ (ยังนับโควตาเดิม)</span>`
            : '<span class="text-slate-600 text-xs">ไม่มีรายการข้ามแผนก</span>'}
        </td>
      </tr>
    `;
  }).join('');

  const transferredHouseholds = data.households.filter((h) => h.originDepartment !== h.currentDepartment);

  return `
    <div class="space-y-6">
      <section class="app-card overflow-hidden">
        <div class="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-lg font-bold text-slate-900">ตารางโควตาเทียบการพักอาศัยจริงตามแผนก</h2>
            <p class="text-sm text-slate-600">นับการใช้สิทธิ์จาก "แผนกต้นทางของสิทธิ์" แยกหน่วยนับบ้านเดี่ยว ห้องหอพัก และจำนวนคน</p>
          </div>
        </div>
        <div class="sm:hidden px-4 py-2 bg-slate-50 border-b border-slate-200 text-xs text-slate-600 no-print">
          เลื่อนตารางซ้าย-ขวาเพื่อดูคอลัมน์โควตาเพิ่มเติม →
        </div>
        <div class="table-scroll-wrap">
          <table class="w-full text-left text-sm sm:text-base">
            <thead class="bg-slate-50 text-slate-700 border-b border-slate-200 text-sm">
              <tr>
                <th class="px-4 py-3 font-semibold">แผนก</th>
                <th class="px-4 py-3 font-semibold">บ้านเดี่ยว (ใช้/โควตา)</th>
                <th class="px-4 py-3 font-semibold">ห้องหอพัก (ใช้/โควตา)</th>
                <th class="px-4 py-3 font-semibold">จำนวนคน (ใช้/เพดาน)</th>
                <th class="px-4 py-3 font-semibold">การโอนย้ายแผนก</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </section>

      <section class="app-card p-5 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="text-lg font-bold text-slate-900">ตัวอย่างการแยกแผนกต้นทางของสิทธิ์กับแผนกปัจจุบัน</h3>
            <p class="text-sm text-slate-600">เมื่อพนักงานย้ายแผนก ระบบจะบันทึกวันที่และเหตุผล โดยไม่ทำให้โควตาแผนกใหม่คลาดเคลื่อนโดยอัตโนมัติ</p>
          </div>
          ${isAdmin
            ? `<button type="button" id="open-transfer-modal" class="btn-secondary text-sm">บันทึกโอนย้ายแผนกพนักงาน</button>`
            : ''}
        </div>
        ${transferredHouseholds.length > 0
          ? `<div class="space-y-2">
               ${transferredHouseholds.map((h) => `
                 <div class="p-4 rounded-xl border border-amber-200 bg-amber-50/50 text-sm flex flex-wrap items-center justify-between gap-3">
                   <div>
                     <div class="font-bold text-slate-900">
                       ที่พัก ${escapeHtml(h.unitId)} ${isViewer ? '(ซ่อนชื่อส่วนบุคคล)' : `— ${escapeHtml(h.residentName)}`}
                     </div>
                     <div class="text-slate-700 mt-0.5">
                       แผนกต้นทางของสิทธิ์: <strong>${escapeHtml(DEPT_LABELS[h.originDepartment])}</strong> → สังกัดปัจจุบัน: <strong>${escapeHtml(DEPT_LABELS[h.currentDepartment])}</strong>
                     </div>
                   </div>
                   <span class="text-xs font-semibold px-2.5 py-1 rounded-full bg-white border border-amber-300 text-amber-900">
                     ยังคงตัดโควตา ${escapeHtml(h.originDepartment)}
                   </span>
                 </div>
               `).join('')}
             </div>`
          : '<div class="text-sm text-slate-600">ยังไม่มีรายการโอนย้ายแผนก</div>'}
      </section>
    </div>
  `;
}

function getFilteredUnits(data, isViewer) {
  const hhByUnit = new Map(data.households.map((h) => [h.unitId, h]));
  const query = masterLocalState.searchQuery.trim().toLowerCase();

  const filtered = data.units.filter((u) => {
    if (masterLocalState.typeFilter !== 'ALL' && u.type !== masterLocalState.typeFilter) return false;
    if (masterLocalState.occupancyFilter === 'VACANT_READY' && !(u.occupancyStatus === 'VACANT' && u.maintenanceStatus !== 'MAJOR_REPAIR')) return false;
    if (masterLocalState.occupancyFilter === 'OCCUPIED' && u.occupancyStatus !== 'OCCUPIED') return false;
    if (masterLocalState.occupancyFilter === 'MAJOR_REPAIR' && u.maintenanceStatus !== 'MAJOR_REPAIR') return false;
    if (!query) return true;
    const hh = hhByUnit.get(u.id);
    return (
      u.id.toLowerCase().includes(query) ||
      u.zone.toLowerCase().includes(query) ||
      (!isViewer && hh && hh.residentName.toLowerCase().includes(query))
    );
  });

  return { filtered, hhByUnit };
}

function renderUnitRowsHtml(data, isAdmin, isViewer) {
  const { filtered, hhByUnit } = getFilteredUnits(data, isViewer);

  if (filtered.length === 0) {
    return {
      count: 0,
      html: `
        <tr>
          <td colspan="6" class="px-6 py-10 text-center space-y-3">
            <div class="text-base font-semibold text-slate-800">ไม่พบหน่วยที่พักที่ตรงกับเงื่อนไขหรือคำค้นหา</div>
            <button type="button" id="empty-reset-unit-filters" class="btn-secondary text-sm">ล้างคำค้นหาและตัวกรอง</button>
          </td>
        </tr>
      `
    };
  }

  const html = filtered.map((u) => {
    const hh = hhByUnit.get(u.id);
    const occCount = hh ? hh.householdSize : 0;
    const residentCell = !hh
      ? '<span class="text-slate-600 font-medium">ไม่มีผู้พัก</span>'
      : isViewer
        ? `<span class="text-slate-700">มีผู้พัก (${occCount} คน • ${escapeHtml(DEPT_LABELS[hh.originDepartment])})</span>`
        : `<div><span class="font-semibold text-slate-900">${escapeHtml(hh.residentName)}</span></div>
           <div class="text-xs text-slate-600">${escapeHtml(DEPT_LABELS[hh.originDepartment])} • เข้าอยู่ ${escapeHtml(formatThaiDate(hh.checkInDate))}</div>`;

    let actionCell = `
      <div class="flex items-center gap-2 whitespace-nowrap">
        <button type="button" data-unit-history="${escapeHtml(u.id)}" class="btn-secondary text-xs px-3">ดูประวัติ</button>
        <button type="button" data-jump-map="${escapeHtml(u.id)}" class="btn-secondary text-xs px-3">ดูผัง</button>
      </div>
    `;
    if (isAdmin) {
      if (u.occupancyStatus === 'VACANT' && u.maintenanceStatus !== 'MAJOR_REPAIR') {
        actionCell = `
          <div class="flex items-center gap-2 whitespace-nowrap">
            <button type="button" data-checkin-unit="${escapeHtml(u.id)}" class="btn-primary text-xs px-3">บันทึกเข้าพัก</button>
            <button type="button" data-unit-history="${escapeHtml(u.id)}" class="btn-secondary text-xs px-3">ดูประวัติ</button>
            <button type="button" data-jump-map="${escapeHtml(u.id)}" class="btn-secondary text-xs px-3">ดูผัง</button>
          </div>
        `;
      } else if (hh) {
        actionCell = `
          <div class="flex items-center gap-2 whitespace-nowrap">
            <button type="button" data-checkout-hh="${escapeHtml(hh.id)}" class="btn-secondary text-xs px-3">บันทึกย้ายออก</button>
            <button type="button" data-unit-history="${escapeHtml(u.id)}" class="btn-secondary text-xs px-3">ดูประวัติ</button>
            <button type="button" data-jump-map="${escapeHtml(u.id)}" class="btn-secondary text-xs px-3">ดูผัง</button>
          </div>
        `;
      }
    }

    return `
      <tr class="border-b border-slate-200 hover:bg-slate-50">
        <td class="px-4 py-3 font-bold text-slate-900 whitespace-nowrap">
          ${escapeHtml(u.id)}
          <div class="text-xs font-normal text-slate-600">${escapeHtml(u.typeLabel)}</div>
        </td>
        <td class="px-4 py-3 text-sm text-slate-700">${escapeHtml(u.zone)}</td>
        <td class="px-4 py-3 tabular-nums text-sm font-semibold whitespace-nowrap">${occCount} / ${u.capacity} คน</td>
        <td class="px-4 py-3">
          <div class="flex flex-wrap gap-1.5">
            ${renderOccupancyBadge(u.occupancyStatus)}
            ${renderMaintenanceBadge(u.maintenanceStatus)}
          </div>
        </td>
        <td class="px-4 py-3 text-sm">${residentCell}</td>
        <td class="px-4 py-3">${actionCell}</td>
      </tr>
    `;
  }).join('');

  return { count: filtered.length, html };
}

function renderUnitsTab(data, isAdmin, isViewer) {
  const { count, html: rowsHtml } = renderUnitRowsHtml(data, isAdmin, isViewer);

  return `
    <div class="space-y-4">
      <div class="app-card p-4 flex flex-wrap items-center gap-3 no-print">
        <div class="flex-1 min-w-[220px]">
          <label for="unit-search" class="sr-only">ค้นหาบ้านพักหรือผู้พัก</label>
          <input id="unit-search"
                 type="search"
                 value="${escapeHtml(masterLocalState.searchQuery)}"
                 placeholder="${isViewer ? 'ค้นหารหัสบ้าน/ห้อง หรือโซน...' : 'ค้นหารหัสห้อง โซน หรือชื่อผู้พัก...'}"
                 class="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm">
        </div>
        <select id="unit-type-filter" aria-label="กรองตามประเภทที่พัก" class="min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm bg-white">
          <option value="ALL" ${masterLocalState.typeFilter === 'ALL' ? 'selected' : ''}>ทุกประเภทที่พัก</option>
          <option value="HOUSE" ${masterLocalState.typeFilter === 'HOUSE' ? 'selected' : ''}>บ้านพักเดี่ยว</option>
          <option value="DORM" ${masterLocalState.typeFilter === 'DORM' ? 'selected' : ''}>ห้องหอพัก</option>
        </select>
        <select id="unit-occupancy-filter" aria-label="กรองตามสถานะห้อง" class="min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm bg-white">
          <option value="ALL" ${masterLocalState.occupancyFilter === 'ALL' ? 'selected' : ''}>ทุกสถานะห้อง</option>
          <option value="VACANT_READY" ${masterLocalState.occupancyFilter === 'VACANT_READY' ? 'selected' : ''}>เฉพาะว่างพร้อมอยู่</option>
          <option value="OCCUPIED" ${masterLocalState.occupancyFilter === 'OCCUPIED' ? 'selected' : ''}>เฉพาะที่มีผู้พัก</option>
          <option value="MAJOR_REPAIR" ${masterLocalState.occupancyFilter === 'MAJOR_REPAIR' ? 'selected' : ''}>ชำรุดหนัก (งดจัดสรร)</option>
        </select>
        <div id="units-result-meta" class="text-xs font-medium text-slate-600 tabular-nums">
          แสดง <strong>${count}</strong> / ${data.units.length} หน่วย
        </div>
      </div>

      <section class="app-card overflow-hidden">
        <div class="sm:hidden px-4 py-2 bg-slate-50 border-b border-slate-200 text-xs text-slate-600 no-print">
          เลื่อนตารางซ้าย-ขวาเพื่อดูคอลัมน์ผู้พักและปุ่มจัดการ →
        </div>
        <div class="table-scroll-wrap">
          <table class="w-full text-left text-sm">
            <thead class="bg-slate-50 border-b border-slate-200 text-slate-700">
              <tr>
                <th class="px-4 py-3 font-semibold">รหัสที่พัก</th>
                <th class="px-4 py-3 font-semibold">โซน / อาคาร</th>
                <th class="px-4 py-3 font-semibold">จำนวนพัก / ความจุ</th>
                <th class="px-4 py-3 font-semibold">สถานะ 2 แกน</th>
                <th class="px-4 py-3 font-semibold">ผู้พักปัจจุบัน</th>
                <th class="px-4 py-3 font-semibold">จัดการ</th>
              </tr>
            </thead>
            <tbody id="units-table-body">${rowsHtml}</tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

function renderClustersTab(data) {
  const clusterCards = data.clusters.map((c) => `
    <article class="app-card p-5 space-y-2">
      <div class="text-xs font-bold text-blue-800 uppercase">รหัสกลุ่ม ${escapeHtml(c.id)}</div>
      <h3 class="text-lg font-bold text-slate-900">${escapeHtml(c.name)}</h3>
      <p class="text-sm text-slate-700">${escapeHtml(c.summary)}</p>
      <div class="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-2.5">
        <strong>เกณฑ์จำแนก:</strong> ${escapeHtml(c.criteria)}
      </div>
    </article>
  `).join('');

  const matrixRows = data.clusters.map((rowCluster) => {
    const cells = data.clusters.map((colCluster) => {
      const score = data.compatibilityMatrix?.[rowCluster.id]?.[colCluster.id] ?? 0;
      const cellClass = score >= 5
        ? 'bg-emerald-50 text-emerald-900 font-bold'
        : score < 0
          ? 'bg-red-50 text-red-900 font-bold'
          : 'bg-slate-50 text-slate-800';
      const label = score >= 5 ? 'เข้ากันดีมาก' : score < 0 ? 'ควรหลีกเลี่ยง' : 'ปกติ';
      return `<td class="px-3 py-3 border border-slate-200 text-center tabular-nums ${cellClass}">${score > 0 ? `+${score}` : score}<div class="text-xs font-normal">${label}</div></td>`;
    }).join('');
    return `
      <tr>
        <th class="px-4 py-3 border border-slate-200 bg-slate-50 text-left font-bold text-slate-900 text-sm">${escapeHtml(rowCluster.name)}</th>
        ${cells}
      </tr>
    `;
  }).join('');

  return `
    <div class="space-y-6">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        ${clusterCards}
      </div>

      <section class="app-card p-5 space-y-3">
        <div>
          <h2 class="text-lg font-bold text-slate-900">ตารางคะแนนความเข้ากันได้ระหว่างกลุ่มเพื่อนบ้าน (-10 ถึง +10)</h2>
          <p class="text-sm text-slate-600">ใช้สำหรับตกลงค่าน้ำหนักร่วมกับคณะกรรมการบ้านพัก SCG ทุ่งสง เพื่อประกอบการจัดสรรที่พัก (ค่าลบหมายถึงไม่ควรอยู่ห้องหรือรั้วติดกัน)</p>
        </div>
        <div class="sm:hidden text-xs text-slate-600 no-print">เลื่อนตารางซ้าย-ขวาเพื่อดูทุกกลุ่ม →</div>
        <div class="table-scroll-wrap">
          <table class="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th class="px-4 py-3 border border-slate-200 bg-slate-100 text-left">กลุ่มรูปแบบการพัก</th>
                ${data.clusters.map((c) => `<th class="px-3 py-3 border border-slate-200 bg-slate-100 text-center font-semibold">${escapeHtml(c.name)}</th>`).join('')}
              </tr>
            </thead>
            <tbody>${matrixRows}</tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

function bindUnitRowActions(snapshot) {
  document.getElementById('empty-reset-unit-filters')?.addEventListener('click', () => {
    masterLocalState.searchQuery = '';
    masterLocalState.typeFilter = 'ALL';
    masterLocalState.occupancyFilter = 'ALL';
    store.notify(false);
  });

  document.querySelectorAll('[data-unit-history]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const unitId = btn.getAttribute('data-unit-history');
      const unit = snapshot.data.units.find((u) => u.id === unitId);
      const logs = snapshot.data.unitLogs?.[unitId] || [];
      const isViewer = snapshot.role === ROLES.VIEWER;
      if (!unit) return;

      // Single close button in modal header (removed duplicate footer Close button)
      openModal({
        title: `ประวัติการเข้าพักอาศัย — ${unit.id}`,
        bodyHtml: logs.length > 0
          ? `<div class="space-y-2.5 text-sm">
               ${logs.slice().reverse().map((log) => `
                 <div class="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1">
                   <div class="flex items-center justify-between gap-2">
                     <span class="font-bold text-slate-900">${escapeHtml(log.action)}</span>
                     <span class="text-xs text-slate-600 tabular-nums">${escapeHtml(formatThaiDate(log.date))}</span>
                   </div>
                   <div class="text-slate-800">
                     ผู้พัก: <strong>${isViewer ? 'ซ่อนชื่อส่วนบุคคลตามสิทธิ์ผู้บริหารและผู้กำกับดูแล' : escapeHtml(log.residentName || '-')}</strong>
                     ${log.originDepartment ? ` (${escapeHtml(DEPT_LABELS[log.originDepartment] || log.originDepartment)})` : ''}
                   </div>
                   <div class="text-xs text-slate-600">${escapeHtml(log.note || '')}</div>
                 </div>
               `).join('')}
             </div>`
          : '<div class="text-sm text-slate-600 p-4 bg-slate-50 rounded-xl text-center">ยังไม่มีประวัติการเข้าอยู่-ย้ายออกที่บันทึกไว้สำหรับห้องนี้</div>'
      });
    });
  });

  document.querySelectorAll('[data-jump-map]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.navigate('map', { selectedUnitId: btn.getAttribute('data-jump-map') });
    });
  });

  document.querySelectorAll('[data-checkout-hh]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const hhId = btn.getAttribute('data-checkout-hh');
      const hh = snapshot.data.households.find((h) => h.id === hhId);
      if (!hh) return;
      openModal({
        title: `ยืนยันบันทึกการย้ายออกจาก ${hh.unitId}`,
        bodyHtml: `<p class="text-slate-700">ต้องการบันทึกย้ายออกของ <strong>${escapeHtml(hh.residentName)}</strong> เพื่อคืนสถานะ <strong>${escapeHtml(hh.unitId)}</strong> เป็นว่างพร้อมจัดสรรใช่หรือไม่?</p>`,
        footerHtml: `
          <button type="button" id="cancel-out" class="btn-secondary">ยกเลิก</button>
          <button type="button" id="confirm-out" class="btn-danger">ยืนยันบันทึกย้ายออก</button>
        `,
        onMount: () => {
          document.getElementById('cancel-out')?.addEventListener('click', closeModal);
          document.getElementById('confirm-out')?.addEventListener('click', () => {
            const res = store.checkOutHousehold(hh.id);
            closeModal();
            if (res.ok) showToast(`บันทึกย้ายออกจาก ${res.unitId} เรียบร้อยแล้ว`, 'success');
          });
        }
      });
    });
  });

  document.querySelectorAll('[data-checkin-unit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const unitId = btn.getAttribute('data-checkin-unit');
      const unit = snapshot.data.units.find((u) => u.id === unitId);
      if (!unit) return;
      const defaultGender = unit.genderPolicy === 'FEMALE' ? 'FEMALE' : 'MALE';
      const genderHint = unit.genderPolicy === 'MALE'
        ? 'หอพักชายล้วน'
        : unit.genderPolicy === 'FEMALE'
          ? 'หอพักหญิงล้วน'
          : 'บ้านเดี่ยว (ไม่จำกัดเพศ)';

      openModal({
        title: `บันทึกผู้เข้าพักใหม่ — ${unit.id}`,
        bodyHtml: `
          <form id="checkin-form" class="space-y-3.5 text-sm" novalidate>
            <div>
              <label for="ci-name" class="block font-semibold text-slate-800 mb-1">ชื่อ-นามสกุลพนักงาน *</label>
              <input id="ci-name" type="text" required placeholder="เช่น นายวิชัย บุญมี" class="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2">
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label for="ci-gender" class="block font-semibold text-slate-800 mb-1">เพศผู้เข้าพัก (${genderHint})</label>
                <select id="ci-gender" class="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 bg-white">
                  <option value="MALE" ${defaultGender === 'MALE' ? 'selected' : ''}>ชาย</option>
                  <option value="FEMALE" ${defaultGender === 'FEMALE' ? 'selected' : ''}>หญิง</option>
                </select>
              </div>
              <div>
                <label for="ci-dept" class="block font-semibold text-slate-800 mb-1">แผนกต้นทางสิทธิ์</label>
                <select id="ci-dept" class="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 bg-white">
                  ${snapshot.data.departments.map((d) => `<option value="${d.code}">${escapeHtml(d.name)}</option>`).join('')}
                </select>
              </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label for="ci-size" class="block font-semibold text-slate-800 mb-1">จำนวนสมาชิก (ไม่เกิน ${unit.capacity} คน)</label>
                <input id="ci-size" type="number" inputmode="numeric" min="1" max="${unit.capacity}" value="1" class="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2">
              </div>
              <div>
                <label for="ci-shift" class="block font-semibold text-slate-800 mb-1">กะการทำงาน</label>
                <select id="ci-shift" class="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 bg-white">
                  <option value="DAY">กะเช้า</option>
                  <option value="NIGHT">กะดึก</option>
                  <option value="ROTATING">กะหมุนเวียน</option>
                </select>
              </div>
              <div>
                <label for="ci-date" class="block font-semibold text-slate-800 mb-1">วันที่เข้าพัก</label>
                <input id="ci-date" type="date" value="${snapshot.referenceDate}" class="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2">
              </div>
            </div>
            <div id="ci-error" class="hidden p-3 rounded-lg bg-red-50 border border-red-300 text-red-900 font-medium"></div>
          </form>
        `,
        footerHtml: `
          <button type="button" id="cancel-ci" class="btn-secondary">ยกเลิก</button>
          <button type="button" id="submit-ci" class="btn-primary">บันทึกเข้าพัก</button>
        `,
        onMount: () => {
          const nameEl = document.getElementById('ci-name');
          const genderEl = document.getElementById('ci-gender');
          const sizeEl = document.getElementById('ci-size');
          const errEl = document.getElementById('ci-error');

          [nameEl, genderEl, sizeEl].forEach((el) => {
            el?.addEventListener('input', () => clearFieldError(errEl, el));
            el?.addEventListener('change', () => clearFieldError(errEl, el));
          });

          document.getElementById('cancel-ci')?.addEventListener('click', closeModal);
          document.getElementById('submit-ci')?.addEventListener('click', () => {
            const name = nameEl?.value.trim() || '';
            if (!name) {
              showFieldError(errEl, 'กรุณาระบุชื่อ-นามสกุลพนักงาน', nameEl);
              return;
            }
            const res = store.checkInHousehold({
              unitId: unit.id,
              residentName: name,
              gender: genderEl?.value,
              originDepartment: document.getElementById('ci-dept')?.value,
              householdSize: Number(sizeEl?.value || 1),
              shift: document.getElementById('ci-shift')?.value,
              checkInDate: document.getElementById('ci-date')?.value
            });
            if (!res.ok) {
              const targetField = res.error.includes('เพศ') ? genderEl : res.error.includes('สมาชิก') ? sizeEl : null;
              showFieldError(errEl, res.error, targetField);
              return;
            }
            closeModal();
            showToast(`บันทึกการเข้าพักที่ ${unit.id} เรียบร้อยแล้ว`, 'success');
          });
        }
      });
    });
  });
}

export function bindMasterDataEvents(snapshot) {
  document.querySelectorAll('[data-master-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      masterLocalState.tab = btn.getAttribute('data-master-tab');
      store.notify(false);
    });
  });

  // In-place table body update on search: preserves input DOM node, caret position, and Thai IME composition!
  const searchInput = document.getElementById('unit-search');
  let composing = false;
  let searchTimer = null;

  const refreshUnitsInPlace = () => {
    const currentSnap = store.getSnapshot();
    const isAdmin = canMutate(currentSnap.role);
    const isViewer = currentSnap.role === ROLES.VIEWER;
    const { count, html } = renderUnitRowsHtml(currentSnap.data, isAdmin, isViewer);
    const tbody = document.getElementById('units-table-body');
    const meta = document.getElementById('units-result-meta');
    if (tbody) {
      tbody.innerHTML = html;
      bindUnitRowActions(currentSnap);
    }
    if (meta) {
      meta.innerHTML = `แสดง <strong>${count}</strong> / ${currentSnap.data.units.length} หน่วย`;
    }
  };

  searchInput?.addEventListener('compositionstart', () => { composing = true; });
  searchInput?.addEventListener('compositionend', (e) => {
    composing = false;
    masterLocalState.searchQuery = e.target.value;
    clearTimeout(searchTimer);
    refreshUnitsInPlace();
  });
  searchInput?.addEventListener('input', (e) => {
    if (composing || e.isComposing) return;
    masterLocalState.searchQuery = e.target.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(refreshUnitsInPlace, 120);
  });

  document.getElementById('unit-type-filter')?.addEventListener('change', (e) => {
    masterLocalState.typeFilter = e.target.value;
    store.notify(false);
  });

  document.getElementById('unit-occupancy-filter')?.addEventListener('change', (e) => {
    masterLocalState.occupancyFilter = e.target.value;
    store.notify(false);
  });

  bindUnitRowActions(snapshot);

  document.getElementById('open-transfer-modal')?.addEventListener('click', () => {
    const firstHh = snapshot.data.households[0];
    const defaultTargetDept = snapshot.data.departments.find((d) => d.code !== firstHh?.currentDepartment)?.code || snapshot.data.departments[0]?.code;

    openModal({
      title: 'บันทึกโอนย้ายแผนกพนักงาน (แยกสิทธิ์ต้นทาง)',
      bodyHtml: `
        <div class="space-y-3.5 text-sm">
          <div>
            <label for="tr-hh" class="block font-semibold text-slate-800 mb-1">เลือกผู้พักอาศัย</label>
            <select id="tr-hh" class="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 bg-white">
              ${snapshot.data.households.map((h) => `<option value="${h.id}">${escapeHtml(h.unitId)} — ${escapeHtml(h.residentName)} (ปัจจุบัน: ${escapeHtml(DEPT_LABELS[h.currentDepartment])})</option>`).join('')}
            </select>
          </div>
          <div>
            <label for="tr-dept" class="block font-semibold text-slate-800 mb-1">ย้ายไปสังกัดแผนกใหม่</label>
            <select id="tr-dept" class="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 bg-white">
              ${snapshot.data.departments.map((d) => `<option value="${d.code}" ${d.code === defaultTargetDept ? 'selected' : ''}>${escapeHtml(d.name)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label for="tr-reason" class="block font-semibold text-slate-800 mb-1">เหตุผลการโอนย้าย *</label>
            <input id="tr-reason" type="text" placeholder="เช่น คำสั่งหมุนเวียนสายงานประจำปี 2569" class="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2">
          </div>
          <div id="tr-error" class="hidden p-3 rounded-lg bg-red-50 border border-red-300 text-red-900 font-medium"></div>
        </div>
      `,
      footerHtml: `
        <button type="button" id="cancel-tr" class="btn-secondary">ยกเลิก</button>
        <button type="button" id="save-tr" class="btn-primary">บันทึกโอนย้ายแผนก</button>
      `,
      onMount: () => {
        const hhSelect = document.getElementById('tr-hh');
        const deptSelect = document.getElementById('tr-dept');
        const reasonInput = document.getElementById('tr-reason');
        const errEl = document.getElementById('tr-error');

        hhSelect?.addEventListener('change', () => {
          clearFieldError(errEl, deptSelect);
          const picked = snapshot.data.households.find((h) => h.id === hhSelect.value);
          const diffDept = snapshot.data.departments.find((d) => d.code !== picked?.currentDepartment);
          if (diffDept && deptSelect) deptSelect.value = diffDept.code;
        });
        deptSelect?.addEventListener('change', () => clearFieldError(errEl, deptSelect));
        reasonInput?.addEventListener('input', () => clearFieldError(errEl, reasonInput));

        document.getElementById('cancel-tr')?.addEventListener('click', closeModal);
        document.getElementById('save-tr')?.addEventListener('click', () => {
          const hhId = hhSelect?.value;
          const dept = deptSelect?.value;
          const reason = reasonInput?.value || '';
          const res = store.transferDepartment(hhId, dept, reason);
          if (!res.ok) {
            const target = res.error.includes('สังกัดแผนกนี้อยู่แล้ว') ? deptSelect : reasonInput;
            showFieldError(errEl, res.error, target);
            return;
          }
          closeModal();
          showToast('บันทึกการโอนย้ายแผนกโดยคงสิทธิ์ต้นทางเรียบร้อยแล้ว', 'success');
        });
      }
    });
  });
}
