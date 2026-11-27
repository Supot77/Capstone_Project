import { ROLES, canMutate, sortRepairsByPriority } from './domain.js';
import { store } from './store.js';
import {
  escapeHtml,
  formatThaiDateTime,
  DEPT_LABELS,
  SHIFT_LABELS,
  renderOccupancyBadge,
  renderMaintenanceBadge,
  renderUrgencyBadge,
  renderRepairStatusBadge,
  openModal,
  closeModal,
  showFieldError,
  clearFieldError,
  showToast
} from './ui-helpers.js';

const mapLocalState = {
  zone: 'ALL',
  department: 'ALL',
  occupancy: 'ALL',
  maintenance: 'ALL',
  floorFocus: 'ALL',
  displayMode: 'MAP', // 'MAP' | 'LIST' (accessible text alternative)
  selectedUnitId: 'D1-103',
  mobileFiltersOpen: false,
  scrollToDetailNextRender: false
};

const FLOOR_FOCUS_OPTIONS = [
  { id: 'ALL', label: 'ผังรวมทั้งหมด', viewBox: '0 0 1015 395' },
  { id: 'HOUSES', label: 'บ้านเดี่ยว A–B', viewBox: '8 8 528 380' },
  { id: 'D1_F2', label: 'หอ 1 ชั้น 2', viewBox: '540 8 464 208', building: 'หอพัก 1', floor: 2 },
  { id: 'D1_F1', label: 'หอ 1 ชั้น 1', viewBox: '540 8 464 208', building: 'หอพัก 1', floor: 1 },
  { id: 'D2_F2', label: 'หอ 2 ชั้น 2', viewBox: '540 214 464 174', building: 'หอพัก 2', floor: 2 },
  { id: 'D2_F1', label: 'หอ 2 ชั้น 1', viewBox: '540 214 464 174', building: 'หอพัก 2', floor: 1 }
];

function getOccupancySvgTokens(status) {
  if (status === 'VACANT') {
    return { fill: 'var(--map-vacant-fill)', stroke: 'var(--map-vacant-stroke)', text: 'var(--map-vacant-text)', short: 'ว่าง' };
  }
  if (status === 'RESERVED') {
    return { fill: 'var(--map-reserved-fill)', stroke: 'var(--map-reserved-stroke)', text: 'var(--map-reserved-text)', short: 'จอง' };
  }
  return { fill: 'var(--map-occupied-fill)', stroke: 'var(--map-occupied-stroke)', text: 'var(--map-occupied-text)', short: 'มีผู้พัก' };
}

function getMaintenanceMarkerMeta(status) {
  if (status === 'HAZARDOUS') return { color: 'var(--map-marker-hazard)', symbol: '!' };
  if (status === 'URGENT') return { color: 'var(--map-marker-urgent)', symbol: 'ด' };
  if (status === 'MINOR_REPAIR') return { color: 'var(--map-marker-minor)', symbol: 'ซ' };
  return null;
}

export function renderMapView(snapshot) {
  const { data, role, params } = snapshot;
  if (params?.selectedUnitId && data.units.some((u) => u.id === params.selectedUnitId)) {
    mapLocalState.selectedUnitId = params.selectedUnitId;
  }

  const returnToAlloc = params?.returnToAllocation || null;
  const hhByUnit = new Map(data.households.map((h) => [h.unitId, h]));
  const clustersById = new Map(data.clusters.map((c) => [c.id, c]));
  const highlightSet = new Set(params?.highlightUnitIds || []);

  const totalUnits = data.units.length;
  const readyVacant = data.units.filter((u) => u.occupancyStatus === 'VACANT' && u.maintenanceStatus !== 'MAJOR_REPAIR').length;
  const occupiedOrReserved = data.units.filter((u) => u.occupancyStatus !== 'VACANT').length;
  const openRepairs = sortRepairsByPriority(data.repairs).filter((r) => r.status !== 'COMPLETED');
  const openHazard = openRepairs.filter((r) => r.urgency === 'HAZARDOUS').length;

  const activeFocusObj = FLOOR_FOCUS_OPTIONS.find((f) => f.id === mapLocalState.floorFocus) || FLOOR_FOCUS_OPTIONS[0];

  const matchesFilter = (unit) => {
    if (mapLocalState.floorFocus === 'HOUSES' && unit.type !== 'HOUSE') return false;
    if (activeFocusObj.building && (unit.building !== activeFocusObj.building || unit.floor !== activeFocusObj.floor)) {
      return false;
    }
    if (mapLocalState.zone !== 'ALL' && unit.zone !== mapLocalState.zone) return false;
    if (mapLocalState.occupancy !== 'ALL' && unit.occupancyStatus !== mapLocalState.occupancy) return false;
    if (mapLocalState.maintenance !== 'ALL' && unit.maintenanceStatus !== mapLocalState.maintenance) return false;
    if (mapLocalState.department !== 'ALL') {
      const hh = hhByUnit.get(unit.id);
      if (!hh || hh.originDepartment !== mapLocalState.department) return false;
    }
    return true;
  };

  const matchedUnits = data.units.filter(matchesFilter);
  const matchedVacant = matchedUnits.filter((u) => u.occupancyStatus === 'VACANT' && u.maintenanceStatus !== 'MAJOR_REPAIR').length;

  const zones = [...new Set(data.units.map((u) => u.zone))];
  const selectedUnit = data.units.find((u) => u.id === mapLocalState.selectedUnitId) || data.units[0];
  const selectedHh = hhByUnit.get(selectedUnit.id);
  const unitRepairs = sortRepairsByPriority(data.repairs.filter((r) => r.unitId === selectedUnit.id));

  const d1FloorLabel = mapLocalState.floorFocus === 'D1_F2'
    ? 'กำลังแสดง: ชั้น 2'
    : mapLocalState.floorFocus === 'D1_F1'
      ? 'กำลังแสดง: ชั้น 1'
      : 'ชั้น 2 / ชั้น 1';
  const d2FloorLabel = mapLocalState.floorFocus === 'D2_F2'
    ? 'กำลังแสดง: ชั้น 2'
    : mapLocalState.floorFocus === 'D2_F1'
      ? 'กำลังแสดง: ชั้น 1'
      : 'ชั้น 2 / ชั้น 1';

  const svgUnitsMarkup = data.units.map((unit) => {
    const colors = getOccupancySvgTokens(unit.occupancyStatus);
    const marker = getMaintenanceMarkerMeta(unit.maintenanceStatus);
    const isDimmed = !matchesFilter(unit);
    const isSelected = unit.id === selectedUnit.id;
    const isHighlighted = highlightSet.has(unit.id);
    const hh = hhByUnit.get(unit.id);

    const deptLabel = hh
      ? (role === ROLES.VIEWER ? colors.short : `${hh.originDepartment} • ${colors.short}`)
      : (unit.maintenanceStatus === 'MAJOR_REPAIR' ? 'งดจัดสรร (ซ่อมหนัก)' : colors.short);

    const cx = unit.svg.x + unit.svg.w - 15;
    const cy = unit.svg.y + 16;

    return `
      <g class="map-unit-group ${isSelected ? 'is-selected' : ''} ${isHighlighted ? 'is-highlighted' : ''} ${isDimmed ? 'is-dimmed' : ''}"
         ${isDimmed ? 'aria-hidden="true" tabindex="-1"' : `data-unit-select="${escapeHtml(unit.id)}" role="button" tabindex="0" aria-pressed="${isSelected}" aria-label="ที่พัก ${escapeHtml(unit.id)} ${escapeHtml(unit.zone)} ชั้น ${unit.floor} สถานะ ${escapeHtml(colors.short)}"`}>
        <rect class="unit-box"
              x="${unit.svg.x}" y="${unit.svg.y}"
              width="${unit.svg.w}" height="${unit.svg.h}"
              rx="10"
              fill="${unit.maintenanceStatus === 'MAJOR_REPAIR' ? 'var(--map-major-fill)' : colors.fill}"
              stroke="${unit.maintenanceStatus === 'MAJOR_REPAIR' ? 'var(--map-major-stroke)' : colors.stroke}"
              stroke-width="${unit.maintenanceStatus === 'MAJOR_REPAIR' ? '2.25' : '1.75'}"
              ${unit.maintenanceStatus === 'MAJOR_REPAIR' ? 'stroke-dasharray="5 3"' : ''}></rect>
        <text x="${unit.svg.x + 10}" y="${unit.svg.y + 24}" font-size="14" font-weight="700" fill="var(--text-main)">${escapeHtml(unit.id)}</text>
        <text x="${unit.svg.x + 10}" y="${unit.svg.y + 44}" font-size="11.5" font-weight="600" fill="${unit.maintenanceStatus === 'MAJOR_REPAIR' ? 'var(--map-major-text)' : colors.text}">${escapeHtml(deptLabel)}</text>
        ${unit.type === 'HOUSE' && unit.petsAllowed
          ? `<text x="${unit.svg.x + 10}" y="${unit.svg.y + 60}" font-size="11" fill="var(--map-vacant-text)">เลี้ยงสัตว์ได้</text>`
          : ''}
        ${marker
          ? `<circle cx="${cx}" cy="${cy}" r="9.5" fill="${marker.color}" stroke="#ffffff" stroke-width="1.75"></circle>
             <text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="#ffffff">${marker.symbol}</text>`
          : ''}
        ${isHighlighted
          ? `<rect x="${unit.svg.x + unit.svg.w - 48}" y="${unit.svg.y + unit.svg.h - 18}" width="44" height="15" rx="4" fill="var(--brand-red)"></rect>
             <text x="${unit.svg.x + unit.svg.w - 26}" y="${unit.svg.y + unit.svg.h - 7}" text-anchor="middle" font-size="10" font-weight="700" fill="#ffffff">แนะนำ</text>`
          : ''}
      </g>
    `;
  }).join('');

  const listAlternativeMarkup = matchedUnits.length > 0
    ? `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5" role="list" aria-label="รายการหน่วยที่พักที่ตรงตามตัวกรอง">
         ${matchedUnits.map((u) => {
           const hh = hhByUnit.get(u.id);
           const isSel = u.id === selectedUnit.id;
           return `
             <button type="button"
                     data-unit-select="${escapeHtml(u.id)}"
                     aria-pressed="${isSel}"
                     class="text-left p-3.5 rounded-xl border transition-colors min-h-[44px] ${isSel ? 'border-blue-700 bg-blue-50/70 ring-1 ring-blue-700' : 'border-slate-200 bg-white hover:bg-slate-50'}">
               <div class="flex items-center justify-between gap-2">
                 <span class="font-bold text-slate-900">${escapeHtml(u.id)} — ${escapeHtml(u.typeLabel)}</span>
                 <span class="text-xs font-semibold text-slate-600 tabular-nums">ชั้น ${u.floor} • ${u.distanceMeters} ม.</span>
               </div>
               <div class="text-xs text-slate-600 mt-0.5">${escapeHtml(u.zone)}</div>
               <div class="flex flex-wrap items-center gap-1.5 mt-2">
                 ${renderOccupancyBadge(u.occupancyStatus)}
                 ${renderMaintenanceBadge(u.maintenanceStatus)}
                 ${hh && role !== ROLES.VIEWER ? `<span class="text-xs text-slate-700 font-medium">${escapeHtml(DEPT_LABELS[hh.originDepartment])}</span>` : ''}
               </div>
             </button>
           `;
         }).join('')}
       </div>`
    : `<div class="p-6 text-center text-sm text-slate-600 bg-slate-50 rounded-xl border border-slate-200">
         ไม่พบหน่วยที่พักที่ตรงตามเงื่อนไขที่เลือก
       </div>`;

  const neighborCards = (selectedUnit.adjacencies || []).map((adj) => {
    const nUnit = data.units.find((u) => u.id === adj.unitId);
    const nHh = hhByUnit.get(adj.unitId);
    const nCluster = nHh ? clustersById.get(nHh.lifestyleClusterId) : null;
    let compatNote = 'ไม่มีเสียงรบกวน';
    if (nHh && selectedHh) {
      const score = data.compatibilityMatrix?.[selectedHh.lifestyleClusterId]?.[nHh.lifestyleClusterId] ?? 0;
      compatNote = score >= 5 ? 'เข้ากันได้ดีมาก' : score >= 0 ? 'อยู่ร่วมกันได้ปกติ' : 'ควรระวังเวลาพักผ่อนต่างกัน';
    } else if (nHh) {
      compatNote = `กลุ่ม: ${nCluster?.name || '-'}`;
    }

    return `
      <button type="button" data-unit-select="${escapeHtml(adj.unitId)}" class="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/50 transition-colors min-h-[44px]">
        <div class="flex items-center justify-between gap-2">
          <span class="font-bold text-slate-900">${escapeHtml(adj.unitId)} (${escapeHtml(adj.relation)})</span>
          <span class="text-xs font-semibold text-blue-800">คลิกดูรายละเอียด</span>
        </div>
        <div class="flex flex-wrap items-center gap-1.5 text-xs text-slate-700 mt-1.5">
          ${nUnit ? renderOccupancyBadge(nUnit.occupancyStatus) : ''}
          <span>${escapeHtml(compatNote)}</span>
        </div>
      </button>
    `;
  }).join('');

  return `
    <div class="space-y-5">
      ${returnToAlloc
        ? `<div class="app-card p-4 border-l-4 border-l-blue-700 bg-blue-50/80 flex flex-wrap items-center justify-between gap-3 no-print">
             <div class="text-sm text-blue-950">
               กำลังตรวจสอบตำแหน่งที่พักแนะนำ <strong>${escapeHtml(returnToAlloc.unitId)}</strong> สำหรับคำขอของ <strong>${escapeHtml(returnToAlloc.applicantName)} (${escapeHtml(returnToAlloc.requestId)})</strong>
             </div>
             <button type="button" id="return-to-alloc-btn" class="btn-primary text-sm">
               ← กลับไปยืนยันการจัดสรรคำขอนี้
             </button>
           </div>`
        : ''}

      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">แผนผังที่พักและภาพรวมสถานะ</h1>
          <p class="text-slate-600">คลิกที่บ้านหรือห้องพักบนแผนผังเพื่อดูความจุ เพื่อนบ้านข้างเคียง และประวัติงานซ่อม</p>
        </div>
        <div class="flex flex-wrap gap-2 no-print">
          <button type="button" onclick="window.print()" class="hidden sm:inline-flex btn-secondary text-sm">พิมพ์แผนผัง</button>
          ${highlightSet.size > 0
            ? `<button type="button" id="clear-map-highlight" class="btn-secondary text-sm">ล้างกรอบแนะนำการจัดสรร</button>`
            : ''}
        </div>
      </div>

      <!-- Summary KPI Cards -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="app-card p-4">
          <div class="text-sm text-slate-600">หน่วยที่พักทั้งหมด</div>
          <div class="text-2xl font-bold text-slate-900 tabular-nums mt-1">${totalUnits} หน่วย</div>
          <div class="text-xs text-slate-600 mt-1">บ้านเดี่ยว 10 หลัง • หอพัก 14 ห้อง</div>
        </div>
        <div class="app-card p-4">
          <div class="text-sm text-slate-600">ว่างพร้อมจัดสรร</div>
          <div class="text-2xl font-bold text-emerald-700 tabular-nums mt-1">${readyVacant} หน่วย</div>
          <div class="text-xs text-slate-600 mt-1">ไม่รวมหน่วยที่งดซ่อมหนัก</div>
        </div>
        <div class="app-card p-4">
          <div class="text-sm text-slate-600">มีผู้พัก / จองรอเข้าพัก</div>
          <div class="text-2xl font-bold text-blue-800 tabular-nums mt-1">${occupiedOrReserved} หน่วย</div>
          <div class="text-xs text-slate-600 mt-1">แยกนับสิทธิ์ตามแผนกต้นทาง</div>
        </div>
        <div class="app-card p-4 ${openHazard > 0 ? 'border-red-300 bg-red-50/40' : ''}">
          <div class="text-sm text-slate-600">งานซ่อมที่ยังไม่ปิด</div>
          <div class="text-2xl font-bold ${openHazard > 0 ? 'text-red-700' : 'text-slate-900'} tabular-nums mt-1">${openRepairs.length} รายการ</div>
          <div class="text-xs font-semibold ${openHazard > 0 ? 'text-red-700' : 'text-slate-600'} mt-1">เคสอันตรายเร่งด่วน ${openHazard} รายการ</div>
        </div>
      </div>

      <!-- Filter Bar (Collapsible on mobile) -->
      <section class="app-card p-3 sm:p-4 space-y-3 no-print" aria-label="ตัวกรองแผนผังที่พัก">
        <div class="sm:hidden flex items-center justify-between">
          <span class="text-sm font-bold text-slate-800">กรองข้อมูลบนแผนผัง</span>
          <button type="button" id="toggle-mobile-filters" class="btn-secondary text-xs px-3" aria-expanded="${mapLocalState.mobileFiltersOpen}">
            ${mapLocalState.mobileFiltersOpen ? 'ซ่อนตัวกรอง' : 'แสดงตัวกรอง'}
          </button>
        </div>
        <div class="${mapLocalState.mobileFiltersOpen ? 'grid' : 'hidden sm:grid'} grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label for="filter-zone" class="block text-xs font-semibold text-slate-700 mb-1">โซน / อาคาร</label>
            <select id="filter-zone" class="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
              <option value="ALL">ทุกโซนและอาคาร</option>
              ${zones.map((z) => `<option value="${escapeHtml(z)}" ${mapLocalState.zone === z ? 'selected' : ''}>${escapeHtml(z)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label for="filter-dept" class="block text-xs font-semibold text-slate-700 mb-1">แผนกผู้พักอาศัย</label>
            <select id="filter-dept" class="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
              <option value="ALL">ทุกแผนก</option>
              ${data.departments.map((d) => `<option value="${d.code}" ${mapLocalState.department === d.code ? 'selected' : ''}>${escapeHtml(d.name)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label for="filter-occupancy" class="block text-xs font-semibold text-slate-700 mb-1">สถานะการพัก (แกนที่ 1)</label>
            <select id="filter-occupancy" class="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
              <option value="ALL">ทั้งหมด</option>
              <option value="VACANT" ${mapLocalState.occupancy === 'VACANT' ? 'selected' : ''}>ว่างพร้อมอยู่</option>
              <option value="OCCUPIED" ${mapLocalState.occupancy === 'OCCUPIED' ? 'selected' : ''}>มีผู้พัก</option>
              <option value="RESERVED" ${mapLocalState.occupancy === 'RESERVED' ? 'selected' : ''}>จองรอเข้าพัก</option>
            </select>
          </div>
          <div>
            <label for="filter-maint" class="block text-xs font-semibold text-slate-700 mb-1">สถานะงานซ่อม (แกนที่ 2)</label>
            <select id="filter-maint" class="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
              <option value="ALL">ทั้งหมด</option>
              <option value="HAZARDOUS" ${mapLocalState.maintenance === 'HAZARDOUS' ? 'selected' : ''}>อันตรายเร่งด่วน</option>
              <option value="URGENT" ${mapLocalState.maintenance === 'URGENT' ? 'selected' : ''}>งานด่วน</option>
              <option value="MINOR_REPAIR" ${mapLocalState.maintenance === 'MINOR_REPAIR' ? 'selected' : ''}>ซ่อมทั่วไป</option>
              <option value="MAJOR_REPAIR" ${mapLocalState.maintenance === 'MAJOR_REPAIR' ? 'selected' : ''}>ชำรุดหนัก (งดจัดสรร)</option>
              <option value="NORMAL" ${mapLocalState.maintenance === 'NORMAL' ? 'selected' : ''}>สภาพปกติ</option>
            </select>
          </div>
          <div>
            <button type="button" id="reset-map-filters" class="btn-secondary w-full text-sm">ล้างตัวกรอง</button>
          </div>
        </div>
      </section>

      <!-- Map Canvas (or Accessible List Alternative) + Right Detail Panel -->
      <div id="map-canvas-section" class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section class="xl:col-span-8 app-card p-4 sm:p-5 space-y-4" role="region" aria-label="แผนผังบริเวณบ้านพัก SCG ทุ่งสง">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 class="text-lg font-bold text-slate-900">ผังบริเวณบ้านพัก SCG ทุ่งสง (ผังคงที่)</h2>
              <p class="text-xs text-slate-600 tabular-nums">แสดงที่พักที่ตรงเงื่อนไข ${matchedUnits.length} จาก ${totalUnits} หน่วย • ว่างพร้อมอยู่ ${matchedVacant} หน่วย</p>
            </div>
            <!-- Accessible Map / List Mode Toggle -->
            <div class="flex items-center gap-1.5 no-print" role="tablist" aria-label="รูปแบบการแสดงแผนผัง">
              <button type="button" role="tab" aria-selected="${mapLocalState.displayMode === 'MAP'}" data-map-mode="MAP" class="tab-pill text-xs ${mapLocalState.displayMode === 'MAP' ? 'is-active' : ''}">
                มุมมองแผนผัง
              </button>
              <button type="button" role="tab" aria-selected="${mapLocalState.displayMode === 'LIST'}" data-map-mode="LIST" class="tab-pill text-xs ${mapLocalState.displayMode === 'LIST' ? 'is-active' : ''}">
                มุมมองรายการ (${matchedUnits.length})
              </button>
            </div>
          </div>

          <!-- Complete Projector-Safe Legend -->
          <div class="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-700 pt-1">
            <span class="inline-flex items-center gap-1.5"><span class="w-3.5 h-3.5 rounded bg-emerald-200 border border-emerald-700"></span> ว่าง</span>
            <span class="inline-flex items-center gap-1.5"><span class="w-3.5 h-3.5 rounded bg-blue-200 border border-blue-700"></span> มีผู้พัก</span>
            <span class="inline-flex items-center gap-1.5"><span class="w-3.5 h-3.5 rounded bg-purple-200 border border-purple-700"></span> จอง</span>
            <span class="inline-flex items-center gap-1.5"><span class="w-4 h-4 rounded-full bg-red-600 text-white text-[10px] inline-flex items-center justify-center font-bold">!</span> อันตราย</span>
            <span class="inline-flex items-center gap-1.5"><span class="w-4 h-4 rounded-full bg-orange-700 text-white text-[10px] inline-flex items-center justify-center font-bold">ด</span> งานด่วน</span>
            <span class="inline-flex items-center gap-1.5"><span class="w-4 h-4 rounded-full bg-amber-800 text-white text-[10px] inline-flex items-center justify-center font-bold">ซ</span> ซ่อมทั่วไป</span>
            <span class="inline-flex items-center gap-1.5"><span class="w-4 h-3.5 rounded bg-red-50 border border-dashed border-red-600"></span> ชำรุดหนัก (งดจัดสรร)</span>
          </div>

          <!-- Scalable Building / Floor Focus Tabs (compact single-row fit, subordinate tab-pill style) -->
          <div class="flex flex-wrap gap-1.5 no-print" role="tablist" aria-label="เลือกโซนหรือชั้นอาคารเพื่อขยายดูชัดเจน">
            ${FLOOR_FOCUS_OPTIONS.map((opt) => {
              const isAct = mapLocalState.floorFocus === opt.id;
              return `
                <button type="button"
                        role="tab"
                        aria-selected="${isAct}"
                        data-floor-focus="${opt.id}"
                        class="tab-pill text-xs px-3 ${isAct ? 'is-active' : ''}">
                  ${escapeHtml(opt.label)}
                </button>
              `;
            }).join('')}
          </div>

          ${mapLocalState.displayMode === 'MAP'
            ? `<div class="sm:hidden text-xs text-blue-900 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 no-print">
                 แนะนำบนมือถือ: แตะเลือกโซน/ชั้นด้านบนเพื่อขยายดูให้ชัด หรือสลับเป็น <strong>"มุมมองรายการ"</strong>
               </div>
               <div class="border border-slate-200 rounded-xl bg-slate-50 p-2">
                 <svg viewBox="${activeFocusObj.viewBox}" class="w-full h-auto select-none" role="img" aria-label="แผนผังที่พักบ้านเดี่ยวและหอพัก แสดง ${matchedUnits.length} หน่วยจากทั้งหมด ${totalUnits} หน่วย">
                   <!-- Single House Zone Backdrop -->
                   <rect x="14" y="14" width="516" height="256" rx="14" fill="#ffffff" stroke="#cbd5e1"></rect>
                   <text x="28" y="42" font-size="14" font-weight="700" fill="#1e3a8a">โซนบ้านพักเดี่ยว ซอย A (ครอบครัว / รับสัตว์เลี้ยงบางหลัง)</text>
                   <rect x="24" y="135" width="496" height="18" rx="6" fill="#cbd5e1"></rect>
                   <line x1="34" y1="144" x2="510" y2="144" stroke="#ffffff" stroke-width="1.5" stroke-dasharray="8 6"></line>
                   <text x="195" y="148" font-size="10" font-weight="700" fill="#1e293b">ถนนซอยหลักหมู่บ้านพัก (A–B)</text>
                   <text x="28" y="174" font-size="13" font-weight="700" fill="#334155">โซนบ้านพักเดี่ยว ซอย B (ทั่วไป / กะงาน)</text>

                   <!-- Green Tree Buffer Strip -->
                   <rect x="533" y="18" width="8" height="360" rx="4" fill="#bbf7d0" stroke="#86efac"></rect>

                   <!-- Dormitory 1 Backdrop -->
                   <rect x="546" y="14" width="452" height="196" rx="14" fill="#ffffff" stroke="#cbd5e1"></rect>
                   <text x="560" y="42" font-size="14" font-weight="700" fill="#1e3a8a">หอพักชาย อาคาร 1</text>
                   <text x="984" y="42" text-anchor="end" font-size="11.5" font-weight="700" fill="#475569">${d1FloorLabel}</text>

                   <!-- Dormitory 2 Backdrop -->
                   <rect x="546" y="220" width="452" height="162" rx="14" fill="#ffffff" stroke="#cbd5e1"></rect>
                   <text x="560" y="240" font-size="14" font-weight="700" fill="#1e3a8a">หอพักหญิง อาคาร 2</text>
                   <text x="984" y="240" text-anchor="end" font-size="11.5" font-weight="700" fill="#475569">${d2FloorLabel}</text>

                   <!-- Gate / Guardhouse / Plant Distance Indicator -->
                   <rect x="14" y="284" width="516" height="98" rx="12" fill="#eff6ff" stroke="#bfdbfe"></rect>
                   <rect x="28" y="298" width="112" height="70" rx="8" fill="#1e40af"></rect>
                   <text x="84" y="328" text-anchor="middle" font-size="12" font-weight="700" fill="#ffffff">ป้อม รปภ.</text>
                   <text x="84" y="348" text-anchor="middle" font-size="11" fill="#dbeafe">ประตูทางเข้าหลัก</text>
                   <text x="156" y="318" font-size="14" font-weight="700" fill="#1e3a8a">เส้นทางไปโรงงาน SCG ทุ่งสง →</text>
                   <text x="156" y="342" font-size="12" fill="#334155">• หอพัก 1–2 ห่างจุดปฏิบัติงาน 230–300 ม.</text>
                   <text x="156" y="362" font-size="12" fill="#334155">• บ้านเดี่ยวซอย A–B ห่าง 350–495 ม.</text>

                   ${svgUnitsMarkup}
                 </svg>
               </div>`
            : listAlternativeMarkup}
        </section>

        <!-- Right Side Detail Drawer -->
        <aside id="unit-detail-panel" class="xl:col-span-4 app-card p-5 space-y-5" aria-live="polite">
          <div class="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <div class="text-xs font-semibold text-slate-600">${escapeHtml(selectedUnit.zone)}</div>
              <h3 class="text-xl font-bold text-slate-900">ที่พัก ${escapeHtml(selectedUnit.id)}</h3>
              <div class="text-sm text-slate-600">${escapeHtml(selectedUnit.typeLabel)} • ชั้น ${selectedUnit.floor}</div>
            </div>
            <div class="text-right text-xs text-slate-700 tabular-nums">
              ความจุ <strong>${selectedHh ? selectedHh.householdSize : 0}/${selectedUnit.capacity} คน</strong><br>
              ห่างโรงงาน ${selectedUnit.distanceMeters} ม.
            </div>
          </div>

          <button type="button" id="back-to-svg-mobile" class="xl:hidden btn-secondary w-full text-xs no-print">
            ↑ เลื่อนกลับไปดูแผนผังด้านบน
          </button>

          <div class="space-y-2">
            <div class="text-xs font-bold text-slate-600 uppercase">สถานะ 2 แกน (แยกจากกัน)</div>
            <div class="flex flex-wrap gap-2">
              ${renderOccupancyBadge(selectedUnit.occupancyStatus)}
              ${renderMaintenanceBadge(selectedUnit.maintenanceStatus)}
            </div>
            ${selectedUnit.maintenanceNote
              ? `<p class="text-sm text-slate-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5 mt-1">${escapeHtml(selectedUnit.maintenanceNote)}</p>`
              : ''}
            ${selectedUnit.reservedNote
              ? `<p class="text-sm text-purple-900 bg-purple-50 border border-purple-200 rounded-lg p-2.5 mt-1">${escapeHtml(selectedUnit.reservedNote)}</p>`
              : ''}
          </div>

          <div class="space-y-2 border-t border-slate-200 pt-3">
            <div class="text-xs font-bold text-slate-600 uppercase">ข้อมูลผู้พักอาศัย</div>
            ${selectedHh
              ? (role === ROLES.VIEWER
                  ? `<div class="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm text-slate-700">
                       <div><strong>สถานะ:</strong> มีผู้พักอาศัย (${selectedHh.householdSize} คน)</div>
                       <div><strong>แผนกต้นทางสิทธิ์:</strong> ${escapeHtml(DEPT_LABELS[selectedHh.originDepartment] || selectedHh.originDepartment)}</div>
                       <div class="text-xs text-slate-600 mt-1">สิทธิ์ผู้บริหารและผู้กำกับดูแลไม่แสดงชื่อส่วนบุคคลรายครัวเรือน</div>
                     </div>`
                  : `<div class="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm space-y-1">
                       <div class="font-bold text-slate-900">${escapeHtml(selectedHh.residentName)} (${escapeHtml(selectedHh.employeeId)})</div>
                       <div>สิทธิ์ต้นทาง: <strong>${escapeHtml(DEPT_LABELS[selectedHh.originDepartment])}</strong> • สังกัดปัจจุบัน: <strong>${escapeHtml(DEPT_LABELS[selectedHh.currentDepartment])}</strong></div>
                       <div>กะงาน: ${escapeHtml(SHIFT_LABELS[selectedHh.shift])}</div>
                       <div>กลุ่มรูปแบบการพัก: ${escapeHtml(clustersById.get(selectedHh.lifestyleClusterId)?.name || '-')}</div>
                     </div>`)
              : `<div class="text-sm text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-200">
                   ยังไม่มีผู้พักอาศัยในขณะนี้ (${selectedUnit.petsAllowed ? 'อนุญาตให้เลี้ยงสัตว์' : 'ไม่อนุญาตให้เลี้ยงสัตว์'})
                 </div>`}
          </div>

          <div class="space-y-2 border-t border-slate-200 pt-3">
            <div class="text-xs font-bold text-slate-600 uppercase">หน่วยที่พักข้างเคียง (${(selectedUnit.adjacencies || []).length} จุด)</div>
            <div class="space-y-2">
              ${neighborCards || '<div class="text-sm text-slate-600">ไม่มีข้อมูลหน่วยข้างเคียง</div>'}
            </div>
          </div>

          <div class="space-y-2 border-t border-slate-200 pt-3">
            <div class="flex items-center justify-between gap-2">
              <div class="text-xs font-bold text-slate-600 uppercase">งานซ่อมของหน่วยนี้ (${unitRepairs.length})</div>
              ${canMutate(role)
                ? `<button type="button" id="toggle-major-repair-btn" class="btn-link text-xs px-2 no-print">
                     ${selectedUnit.maintenanceStatus === 'MAJOR_REPAIR' ? 'ปลดล็อกซ่อมหนัก' : 'ตั้งเป็นชำรุดหนัก'}
                   </button>`
                : ''}
            </div>
            ${unitRepairs.length > 0
              ? unitRepairs.map((r) => `
                  <div class="p-3 rounded-xl border border-slate-200 text-sm space-y-1">
                    <div class="flex flex-wrap items-center justify-between gap-1">
                      <span class="font-bold text-slate-900">${escapeHtml(r.id)} • ${escapeHtml(r.category)}</span>
                      ${renderUrgencyBadge(r.urgency)}
                    </div>
                    <div class="text-slate-700">${escapeHtml(r.summary)}</div>
                    <div class="flex items-center justify-between text-xs text-slate-600 pt-1">
                      ${renderRepairStatusBadge(r.status)}
                      <span>${escapeHtml(formatThaiDateTime(r.createdAt))}</span>
                    </div>
                  </div>
                `).join('')
              : `<div class="text-sm text-slate-600">ยังไม่มีรายการแจ้งซ่อมสำหรับหน่วยนี้</div>`}
          </div>
        </aside>
      </div>
    </div>
  `;
}

export function bindMapEvents(snapshot) {
  if (mapLocalState.scrollToDetailNextRender) {
    mapLocalState.scrollToDetailNextRender = false;
    if (window.innerWidth < 1280) {
      document.getElementById('unit-detail-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  document.getElementById('return-to-alloc-btn')?.addEventListener('click', () => {
    const ret = snapshot.params?.returnToAllocation;
    store.navigate('allocation', ret ? { selectedRequestId: ret.requestId } : {});
  });

  document.getElementById('back-to-svg-mobile')?.addEventListener('click', () => {
    document.getElementById('map-canvas-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  document.querySelectorAll('[data-map-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      mapLocalState.displayMode = btn.getAttribute('data-map-mode');
      store.notify(false);
    });
  });

  document.querySelectorAll('[data-floor-focus]').forEach((btn) => {
    btn.addEventListener('click', () => {
      mapLocalState.floorFocus = btn.getAttribute('data-floor-focus');
      store.notify(false);
    });
  });

  document.getElementById('toggle-mobile-filters')?.addEventListener('click', () => {
    mapLocalState.mobileFiltersOpen = !mapLocalState.mobileFiltersOpen;
    store.notify(false);
  });

  document.getElementById('filter-zone')?.addEventListener('change', (e) => {
    mapLocalState.zone = e.target.value;
    store.notify(false);
  });
  document.getElementById('filter-dept')?.addEventListener('change', (e) => {
    mapLocalState.department = e.target.value;
    store.notify(false);
  });
  document.getElementById('filter-occupancy')?.addEventListener('change', (e) => {
    mapLocalState.occupancy = e.target.value;
    store.notify(false);
  });
  document.getElementById('filter-maint')?.addEventListener('change', (e) => {
    mapLocalState.maintenance = e.target.value;
    store.notify(false);
  });
  document.getElementById('reset-map-filters')?.addEventListener('click', () => {
    mapLocalState.zone = 'ALL';
    mapLocalState.department = 'ALL';
    mapLocalState.occupancy = 'ALL';
    mapLocalState.maintenance = 'ALL';
    mapLocalState.floorFocus = 'ALL';
    store.notify(false);
  });

  document.getElementById('clear-map-highlight')?.addEventListener('click', () => {
    store.navigate('map', { selectedUnitId: mapLocalState.selectedUnitId }, { replace: true });
  });

  document.querySelectorAll('[data-unit-select]').forEach((el) => {
    const pick = () => {
      mapLocalState.selectedUnitId = el.getAttribute('data-unit-select');
      mapLocalState.scrollToDetailNextRender = true;
      store.navigate(
        'map',
        {
          selectedUnitId: mapLocalState.selectedUnitId,
          highlightUnitIds: snapshot.params?.highlightUnitIds || [],
          returnToAllocation: snapshot.params?.returnToAllocation || null
        },
        { replace: true }
      );
    };
    el.addEventListener('click', pick);
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        pick();
      }
    });
  });

  document.getElementById('toggle-major-repair-btn')?.addEventListener('click', () => {
    const unit = snapshot.data.units.find((u) => u.id === mapLocalState.selectedUnitId);
    if (!unit) return;
    const isMajor = unit.maintenanceStatus === 'MAJOR_REPAIR';

    if (isMajor) {
      openModal({
        title: `ยืนยันปลดล็อกสถานะชำรุดหนัก — ${unit.id}`,
        bodyHtml: `
          <div class="space-y-3 text-sm text-slate-700">
            <p>ต้องการปลดล็อก <strong>${escapeHtml(unit.id)}</strong> กลับสู่สถานะซ่อมบำรุงปกติ เพื่อให้พร้อมสำหรับการจัดสรรครั้งถัดไปใช่หรือไม่?</p>
          </div>
        `,
        footerHtml: `
          <button type="button" id="cancel-major-modal" class="btn-secondary">ยกเลิก</button>
          <button type="button" id="confirm-major-modal" class="btn-primary">ยืนยันปลดล็อก</button>
        `,
        onMount: () => {
          document.getElementById('cancel-major-modal')?.addEventListener('click', closeModal);
          document.getElementById('confirm-major-modal')?.addEventListener('click', () => {
            const res = store.setUnitMaintenanceStatus(unit.id, 'NORMAL', '');
            if (res.ok) {
              closeModal();
              showToast(`ปลดล็อก ${unit.id} กลับสู่สภาพปกติแล้ว`, 'success');
            }
          });
        }
      });
      return;
    }

    const isOccupied = unit.occupancyStatus === 'OCCUPIED';
    openModal({
      title: `ยืนยันตั้งเป็นชำรุดหนัก (งดจัดสรร) — ${unit.id}`,
      bodyHtml: `
        <div class="space-y-4 text-sm">
          ${isOccupied
            ? `<div class="p-3 rounded-xl border border-amber-300 bg-amber-50 text-amber-950 font-medium">
                 <strong>ข้อควรระวัง:</strong> ขณะนี้ ${escapeHtml(unit.id)} มีผู้พักอาศัยอยู่ การตั้งเป็นชำรุดหนักจะงดจัดสรรใหม่จนกว่าจะปลดล็อก กรุณาประสานเรื่องที่พักสำรองหากจำเป็น
               </div>`
            : `<p class="text-slate-700">หน่วยที่พัก <strong>${escapeHtml(unit.id)}</strong> จะถูกระงับไม่ให้นำไปแนะนำในระบบจัดสรรที่พักชั่วคราวจนกว่าจะซ่อมเสร็จและปลดล็อก</p>`}
          <div>
            <label for="major-repair-reason" class="block font-semibold text-slate-800 mb-1">สาเหตุ / รายละเอียดการซ่อมใหญ่ *</label>
            <input id="major-repair-reason"
                   type="text"
                   placeholder="เช่น หลังคารั่วหนักและต้องเดินสายไฟใหม่ทั้งหลัง"
                   class="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm">
            <p id="major-repair-error" class="hidden mt-1.5 text-sm font-medium text-red-700"></p>
          </div>
        </div>
      `,
      footerHtml: `
        <button type="button" id="cancel-major-modal" class="btn-secondary">ยกเลิก</button>
        <button type="button" id="confirm-major-modal" class="btn-danger">ยืนยันตั้งเป็นชำรุดหนัก</button>
      `,
      onMount: () => {
        const inputEl = document.getElementById('major-repair-reason');
        const errEl = document.getElementById('major-repair-error');
        inputEl?.addEventListener('input', () => clearFieldError(errEl, inputEl));
        document.getElementById('cancel-major-modal')?.addEventListener('click', closeModal);
        document.getElementById('confirm-major-modal')?.addEventListener('click', () => {
          const reason = inputEl?.value.trim() || '';
          const res = store.setUnitMaintenanceStatus(unit.id, 'MAJOR_REPAIR', reason);
          if (!res.ok) {
            showFieldError(errEl, res.error, inputEl);
            return;
          }
          closeModal();
          showToast(`ตั้ง ${unit.id} เป็นชำรุดหนัก (งดจัดสรร) แล้ว`, 'warning');
        });
      }
    });
  });
}
