import { ROLES, RESIDENT_DEMO_UNIT_ID, canAccessView, sortRepairsByPriority, getInspectionDueStatus } from './domain.js';
import { store } from './store.js';
import { ROLE_META, escapeHtml, formatThaiDate, formatThaiFullDate, openModal, closeModal, showToast } from './ui-helpers.js';
import { renderHubView, renderMyHousingView } from './hub.js';
import { renderMapView, bindMapEvents } from './map-view.js';
import { renderAllocationView, bindAllocationEvents } from './allocation-view.js';
import { renderMasterDataView, bindMasterDataEvents } from './master-data-view.js';
import { renderRepairSubmitView, bindRepairSubmitEvents } from './repair-submit-view.js';
import { renderRepairManageView, bindRepairManageEvents } from './repair-manage-view.js';
import { renderPreventiveView, bindPreventiveEvents } from './preventive-view.js';

const NAV_SECTIONS = [
  {
    sectionTitle: 'ภาพรวมประจำวัน',
    items: [
      { id: 'hub', label: 'หน้าหลักภาพรวม', subtitle: 'สรุปสถานะและคิวงานประจำวัน', icon: 'home' }
    ]
  },
  {
    sectionTitle: 'ระบบจัดสรรและข้อมูลที่พัก',
    items: [
      { id: 'map', label: 'แผนผังที่พัก', subtitle: 'ดูบ้าน/ห้องว่าง เพื่อนบ้าน และงานซ่อม', icon: 'map' },
      { id: 'allocation', label: 'จัดสรรที่พัก', subtitle: 'เปรียบเทียบ 3 ทางเลือกและยืนยัน', icon: 'sparkles', badgeKey: 'pendingAlloc' },
      { id: 'master-data', label: 'ทะเบียนที่พักและโควตา', subtitle: 'รายชื่อห้อง โควตาแผนก และเกณฑ์กลุ่ม', icon: 'table' },
      { id: 'my-housing', label: 'ที่พักของฉัน', subtitle: 'รายละเอียดห้องพักและสิทธิ์ของคุณ', icon: 'home' }
    ]
  },
  {
    sectionTitle: 'ระบบแจ้งซ่อมและตรวจตามรอบ',
    items: [
      { id: 'repair-submit', label: 'ส่งคำร้องแจ้งซ่อม', subtitle: 'พิมพ์ข้อความหรือกรอกแบบฟอร์ม', icon: 'wrench' },
      { id: 'repair-manage', label: 'รายการงานซ่อม', subtitle: 'ติดตามและอัปเดตสถานะ 4 ขั้น', icon: 'list', badgeKey: 'openRepairs' },
      { id: 'preventive', label: 'ตรวจตามรอบและอีเมล', subtitle: 'รอบตรวจอาคารและประวัติอีเมล', icon: 'mail', badgeKey: 'overdueInspections' }
    ]
  }
];

const BREADCRUMB_NAMES = {
  hub: ['หน้าหลักภาพรวม'],
  map: ['ระบบจัดสรรและข้อมูลที่พัก', 'แผนผังที่พัก'],
  allocation: ['ระบบจัดสรรและข้อมูลที่พัก', 'จัดสรรที่พัก'],
  'master-data': ['ระบบจัดสรรและข้อมูลที่พัก', 'ทะเบียนที่พักและโควตา'],
  'my-housing': ['ที่พักของฉัน'],
  'repair-submit': ['ระบบแจ้งซ่อมและตรวจตามรอบ', 'ส่งคำร้องแจ้งซ่อม'],
  'repair-manage': ['ระบบแจ้งซ่อมและตรวจตามรอบ', 'รายการงานซ่อม'],
  preventive: ['ระบบแจ้งซ่อมและตรวจตามรอบ', 'ตรวจตามรอบและอีเมล']
};

function getIconSvg(name) {
  const icons = {
    home: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-4 0a1 1 0 01-1-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 01-1 1h-2z"/>',
    map: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l5.447-2.724A1 1 0 0021 18.382V7.618a1 1 0 00-1.447-.894L15 9m0 8V9m0 0L9 7"/>',
    sparkles: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"/>',
    table: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"/>',
    wrench: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>',
    list: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 10h16M4 14h16M4 18h16"/>',
    mail: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>'
  };
  return `<svg class="w-5 h-5 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">${icons[name] || icons.home}</svg>`;
}

function getNavBadges(snapshot) {
  const { data, role, referenceDate } = snapshot;
  const openRepairsList = role === ROLES.RESIDENT
    ? data.repairs.filter((r) => r.unitId === RESIDENT_DEMO_UNIT_ID && r.status !== 'COMPLETED')
    : data.repairs.filter((r) => r.status !== 'COMPLETED');
  const hazardCount = openRepairsList.filter((r) => r.urgency === 'HAZARDOUS').length;
  const overdueCount = data.inspections.filter((i) => getInspectionDueStatus(i.nextDueDate, referenceDate) !== 'OK').length;

  return {
    pendingAlloc: { count: data.pendingRequests.length, tone: 'bg-blue-100 text-blue-900', label: 'คำขอรอจัดสรร' },
    openRepairs: {
      count: openRepairsList.length,
      tone: hazardCount > 0 ? 'bg-red-100 text-red-900' : 'bg-slate-200 text-slate-800',
      label: 'งานซ่อมเปิดค้าง'
    },
    overdueInspections: {
      count: overdueCount,
      tone: overdueCount > 0 ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-700',
      label: 'รอบตรวจถึงกำหนด'
    }
  };
}

function renderNavigation(snapshot) {
  const navContainer = document.getElementById('nav-container');
  if (!navContainer) return;

  const { role, view } = snapshot;
  const badges = getNavBadges(snapshot);

  const html = NAV_SECTIONS.map((section) => {
    const visibleItems = section.items.filter((item) => canAccessView(role, item.id));
    if (visibleItems.length === 0) return '';

    const itemsHtml = visibleItems.map((item) => {
      const isActive = item.id === view;
      let displayLabel = item.label;
      let displaySub = item.subtitle;
      if (role === ROLES.VIEWER && item.id === 'master-data') {
        displayLabel = 'รายงานโควตาแผนก';
        displaySub = 'ดูสรุปตามแผนก (อ่านอย่างเดียว)';
      } else if (role === ROLES.RESIDENT && item.id === 'repair-manage') {
        displayLabel = 'คำร้องแจ้งซ่อมของฉัน';
        displaySub = 'ติดตามความคืบหน้าห้องของคุณ';
      }

      const badge = item.badgeKey ? badges[item.badgeKey] : null;
      const badgeHtml = badge && badge.count > 0
        ? `<span class="shrink-0 px-2 py-0.5 rounded-full text-xs font-bold tabular-nums ${badge.tone}" aria-label="${badge.count} ${badge.label}">${badge.count}</span>`
        : '';

      return `
        <button type="button"
                data-nav="${item.id}"
                class="nav-item ${isActive ? 'active' : ''}"
                ${isActive ? 'aria-current="page"' : ''}>
          <span class="flex items-start gap-2.5 min-w-0">
            ${getIconSvg(item.icon)}
            <span class="block min-w-0">
              <span class="block font-semibold text-sm leading-snug">${escapeHtml(displayLabel)}</span>
              <span class="block text-xs text-slate-600 mt-0.5 leading-snug">${escapeHtml(displaySub)}</span>
            </span>
          </span>
          ${badgeHtml}
        </button>
      `;
    }).join('');

    return `
      <div>
        <div class="px-2.5 mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-600">
          ${escapeHtml(section.sectionTitle)}
        </div>
        <div class="space-y-1">${itemsHtml}</div>
      </div>
    `;
  }).join('');

  navContainer.innerHTML = html;

  const footerCard = document.getElementById('sidebar-footer-card');
  if (footerCard) {
    if (role === ROLES.RESIDENT) {
      footerCard.innerHTML = `
        <div class="font-semibold text-slate-900">ติดต่อเหตุฉุกเฉิน 24 ชม.</div>
        <div>ป้อม รปภ. หมู่บ้านพัก: โทรภายใน 1199</div>
        <div class="text-slate-600">ห้องพักของคุณ: <strong>${escapeHtml(RESIDENT_DEMO_UNIT_ID)}</strong></div>
      `;
    } else {
      footerCard.innerHTML = `
        <div class="flex items-center justify-between">
          <span class="font-semibold text-slate-900">สถานะระบบอัตโนมัติ</span>
          <span class="inline-flex items-center gap-1.5 text-emerald-800 font-semibold">
            <span class="w-2 h-2 rounded-full bg-emerald-600" aria-hidden="true"></span> พร้อมใช้งาน
          </span>
        </div>
        <div>ส่งอีเมลสรุปรายวันอัตโนมัติ: 07:00 น.</div>
        <div class="text-slate-600">หน่วยพักทั้งหมด ${snapshot.data.units.length} แห่ง • SCG ทุ่งสง</div>
      `;
    }
  }
}

function renderTopBarState(snapshot) {
  const { role, data, referenceDate } = snapshot;
  const meta = ROLE_META[role];

  const avatarEl = document.getElementById('account-avatar');
  const nameEl = document.getElementById('account-name');
  const roleEl = document.getElementById('account-role-label');
  const searchEl = document.getElementById('global-search-input');
  if (avatarEl) avatarEl.textContent = meta.initials;
  if (nameEl) nameEl.textContent = meta.shortName;
  if (roleEl) roleEl.textContent = meta.label;
  if (searchEl) searchEl.placeholder = meta.searchPlaceholder;

  document.querySelectorAll('.account-role-opt').forEach((opt) => {
    const isCurrent = opt.getAttribute('data-role-switch') === role;
    opt.setAttribute('aria-checked', String(isCurrent));
    opt.className = isCurrent
      ? 'account-role-opt w-full text-left px-3 py-2.5 rounded-xl border border-blue-600 bg-blue-50 transition-colors min-h-[44px]'
      : 'account-role-opt w-full text-left px-3 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition-colors min-h-[44px]';
  });

  document.querySelectorAll('.quick-role-btn').forEach((btn) => {
    const isCurrent = btn.getAttribute('data-role-switch') === role;
    btn.className = isCurrent
      ? 'quick-role-btn min-h-[44px] px-3 rounded-lg text-xs font-bold bg-blue-800 text-white shadow-sm'
      : 'quick-role-btn min-h-[44px] px-3 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-200';
    btn.setAttribute('aria-pressed', String(isCurrent));
  });

  const banner = document.getElementById('role-banner');
  if (banner) {
    if (meta.notice) {
      banner.textContent = meta.notice;
      banner.className = role === ROLES.RESIDENT
        ? 'border-t border-emerald-200 bg-emerald-50 text-emerald-950 px-4 sm:px-6 py-1.5 text-xs sm:text-sm font-medium'
        : 'border-t border-amber-200 bg-amber-50 text-amber-950 px-4 sm:px-6 py-1.5 text-xs sm:text-sm font-medium';
    } else {
      banner.className = 'hidden';
      banner.textContent = '';
    }
  }

  // Build live notification items with transparent breakdown
  const notifications = buildNotifications(data, role, referenceDate);
  const badgeEl = document.getElementById('notif-badge');
  const toggleBtn = document.getElementById('notif-toggle-btn');
  if (badgeEl) {
    if (notifications.length > 0) {
      badgeEl.textContent = String(notifications.length);
      badgeEl.classList.remove('hidden');
      toggleBtn?.setAttribute('aria-label', `การแจ้งเตือนด่วน ${notifications.length} รายการ`);
    } else {
      badgeEl.classList.add('hidden');
      toggleBtn?.setAttribute('aria-label', 'ไม่มีการแจ้งเตือนด่วน');
    }
  }

  const notifSubtitle = role === ROLES.RESIDENT
    ? 'แสดงเฉพาะคำร้องของห้องคุณที่ยังไม่เสร็จ'
    : 'รวมงานซ่อมอันตราย/ด่วน และรอบตรวจถึงกำหนด';

  const notifPopover = document.getElementById('notif-popover');
  if (notifPopover) {
    notifPopover.innerHTML = `
      <div class="border-b border-slate-200 pb-2 mb-2 px-1">
        <div class="flex items-center justify-between gap-2">
          <span class="font-bold text-sm text-slate-900">รายการแจ้งเตือนด่วน (${notifications.length})</span>
          <span class="text-xs text-slate-600">คลิกเพื่อไปที่รายการ</span>
        </div>
        <div class="text-xs text-slate-600 mt-0.5">${escapeHtml(notifSubtitle)}</div>
      </div>
      <div class="space-y-1.5 max-h-80 overflow-y-auto custom-scroll">
        ${notifications.length > 0
          ? notifications.map((n) => `
              <button type="button"
                      data-notif-nav="${escapeHtml(n.targetView)}"
                      data-notif-repair="${escapeHtml(n.repairId || '')}"
                      data-notif-ins="${escapeHtml(n.inspectionId || '')}"
                      class="w-full text-left p-2.5 rounded-xl border min-h-[44px] ${n.toneClass} hover:brightness-95 transition-all">
                <div class="text-xs font-bold">${escapeHtml(n.title)}</div>
                <div class="text-xs mt-0.5 text-slate-700">${escapeHtml(n.detail)}</div>
              </button>
            `).join('')
          : '<div class="text-sm text-slate-600 p-4 text-center">ไม่มีการแจ้งเตือนเร่งด่วนในขณะนี้</div>'}
      </div>
    `;
  }
}

function buildNotifications(data, role, referenceDate) {
  const items = [];
  if (role === ROLES.RESIDENT) {
    const myOpen = sortRepairsByPriority(
      data.repairs.filter((r) => r.unitId === RESIDENT_DEMO_UNIT_ID && r.status !== 'COMPLETED')
    );
    for (const r of myOpen) {
      items.push({
        title: `คำร้อง ${r.id} (${r.unitId})`,
        detail: `${r.category}: ${r.summary}`,
        targetView: 'repair-manage',
        repairId: r.id,
        toneClass: r.urgency === 'HAZARDOUS' ? 'border-red-200 bg-red-50 text-red-900' : 'border-blue-200 bg-blue-50 text-blue-900'
      });
    }
    return items;
  }

  const urgentRepairs = sortRepairsByPriority(data.repairs).filter(
    (r) => r.status !== 'COMPLETED' && (r.urgency === 'HAZARDOUS' || r.urgency === 'URGENT')
  );
  for (const r of urgentRepairs) {
    items.push({
      title: r.urgency === 'HAZARDOUS' ? `[อันตราย] ${r.id} ห้อง ${r.unitId}` : `[ด่วน] ${r.id} ห้อง ${r.unitId}`,
      detail: r.summary,
      targetView: 'repair-manage',
      repairId: r.id,
      toneClass: r.urgency === 'HAZARDOUS' ? 'border-red-300 bg-red-50 text-red-900' : 'border-amber-300 bg-amber-50 text-amber-900'
    });
  }

  const dueItems = data.inspections.filter((i) => getInspectionDueStatus(i.nextDueDate, referenceDate) !== 'OK');
  for (const ins of dueItems) {
    items.push({
      title: `รายการตรวจ ${ins.id} (${getInspectionDueStatus(ins.nextDueDate, referenceDate) === 'OVERDUE' ? 'เกินกำหนด' : 'ใกล้ถึงกำหนด'})`,
      detail: `${ins.title} — ครบกำหนด ${formatThaiDate(ins.nextDueDate)}`,
      targetView: 'preventive',
      inspectionId: ins.id,
      toneClass: 'border-slate-200 bg-slate-50 text-slate-900'
    });
  }
  return items;
}

function renderBreadcrumbs(snapshot) {
  const trailEl = document.getElementById('breadcrumb-trail');
  if (trailEl) {
    const parts = BREADCRUMB_NAMES[snapshot.view] || ['หน้าหลักภาพรวม'];
    const crumbs = ['<button type="button" data-nav="hub" class="btn-link px-1.5">หน้าหลัก</button>'];
    if (snapshot.view !== 'hub') {
      for (let i = 0; i < parts.length; i += 1) {
        crumbs.push('<span class="text-slate-500" aria-hidden="true">/</span>');
        const isLast = i === parts.length - 1;
        crumbs.push(`<span class="${isLast ? 'font-semibold text-slate-900' : 'text-slate-700'}">${escapeHtml(parts[i])}</span>`);
      }
    }
    trailEl.innerHTML = crumbs.join('');
    const titleSuffix = parts[parts.length - 1] || 'หน้าหลักภาพรวม';
    document.title = `${titleSuffix} • ระบบบริหารที่พักอาศัย SCG ทุ่งสง`;
  }

  const dateEl = document.getElementById('breadcrumb-date');
  if (dateEl) {
    dateEl.textContent = `ข้อมูล ณ ${formatThaiFullDate(snapshot.referenceDate)}`;
  }
}

function runGlobalSearch(query, snapshot) {
  const q = query.trim().toLowerCase();
  const box = document.getElementById('global-search-results');
  if (!box) return;
  if (!q) {
    box.classList.add('hidden');
    box.innerHTML = '';
    return;
  }

  const { data, role } = snapshot;
  const results = [];

  if (role === ROLES.RESIDENT) {
    if (RESIDENT_DEMO_UNIT_ID.toLowerCase().includes(q) || 'ห้องของฉัน'.includes(q) || 'd1'.includes(q)) {
      results.push({
        badge: 'ที่พักของฉัน',
        title: `ห้อง ${RESIDENT_DEMO_UNIT_ID}`,
        sub: 'เปิดดูข้อมูลห้องพักของคุณ',
        view: 'my-housing'
      });
    }
    data.repairs
      .filter((r) => r.unitId === RESIDENT_DEMO_UNIT_ID)
      .filter((r) => r.id.toLowerCase().includes(q) || r.summary.toLowerCase().includes(q) || r.category.toLowerCase().includes(q))
      .slice(0, 4)
      .forEach((r) => {
        results.push({
          badge: 'คำร้องของฉัน',
          title: `${r.id} • ${r.category}`,
          sub: r.summary,
          view: 'repair-manage',
          params: { highlightRepairId: r.id }
        });
      });
  } else {
    data.units
      .filter((u) => u.id.toLowerCase().includes(q) || u.zone.toLowerCase().includes(q))
      .slice(0, 4)
      .forEach((u) => {
        results.push({
          badge: 'ที่พักบนผัง',
          title: `${u.id} — ${u.zone}`,
          sub: `${u.typeLabel} • ความจุ ${u.capacity} คน`,
          view: 'map',
          params: { selectedUnitId: u.id, highlightUnitIds: [u.id] }
        });
      });

    if (role === ROLES.ADMIN) {
      data.households
        .filter((h) => h.residentName.toLowerCase().includes(q) || h.employeeId.toLowerCase().includes(q))
        .slice(0, 3)
        .forEach((h) => {
          results.push({
            badge: 'ผู้พักอาศัย',
            title: `${h.residentName} (${h.unitId})`,
            sub: `${h.employeeId} • คลิกดูบนแผนผัง`,
            view: 'map',
            params: { selectedUnitId: h.unitId, highlightUnitIds: [h.unitId] }
          });
        });
    }

    data.repairs
      .filter((r) => r.id.toLowerCase().includes(q) || r.unitId.toLowerCase().includes(q) || r.summary.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((r) => {
        results.push({
          badge: 'งานซ่อม',
          title: `${r.id} (${r.unitId}) • ${r.category}`,
          sub: r.summary,
          view: 'repair-manage',
          params: { highlightRepairId: r.id }
        });
      });
  }

  box.innerHTML = results.length > 0
    ? results.map((res, idx) => `
        <button type="button" data-search-idx="${idx}" class="w-full text-left px-3 py-2.5 rounded-xl hover:bg-slate-50 flex items-start justify-between gap-2 min-h-[44px]">
          <div>
            <div class="text-sm font-bold text-slate-900">${escapeHtml(res.title)}</div>
            <div class="text-xs text-slate-600">${escapeHtml(res.sub)}</div>
          </div>
          <span class="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 shrink-0">${escapeHtml(res.badge)}</span>
        </button>
      `).join('')
    : '<div class="p-3 text-sm text-slate-600 text-center">ไม่พบรายการที่ตรงกับคำค้นหา</div>';

  box.classList.remove('hidden');
  box.querySelectorAll('[data-search-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const picked = results[Number(btn.getAttribute('data-search-idx'))];
      if (!picked) return;
      box.classList.add('hidden');
      const input = document.getElementById('global-search-input');
      if (input) input.value = '';
      store.navigate(picked.view, picked.params || {});
    });
  });
}

function renderActiveView(snapshot) {
  const main = document.getElementById('main-content');
  if (!main) return;

  renderTopBarState(snapshot);
  renderNavigation(snapshot);
  renderBreadcrumbs(snapshot);

  switch (snapshot.view) {
    case 'hub':
      main.innerHTML = renderHubView(snapshot);
      break;
    case 'my-housing':
      main.innerHTML = renderMyHousingView(snapshot);
      break;
    case 'map':
      main.innerHTML = renderMapView(snapshot);
      bindMapEvents(snapshot);
      break;
    case 'allocation':
      main.innerHTML = renderAllocationView(snapshot);
      bindAllocationEvents(snapshot);
      break;
    case 'master-data':
      main.innerHTML = renderMasterDataView(snapshot);
      bindMasterDataEvents(snapshot);
      break;
    case 'repair-submit':
      main.innerHTML = renderRepairSubmitView(snapshot);
      bindRepairSubmitEvents(snapshot);
      break;
    case 'repair-manage':
      main.innerHTML = renderRepairManageView(snapshot);
      bindRepairManageEvents(snapshot);
      break;
    case 'preventive':
      main.innerHTML = renderPreventiveView(snapshot);
      bindPreventiveEvents(snapshot);
      break;
    default:
      main.innerHTML = renderHubView(snapshot);
  }

  // Move focus logically to main region on route transitions for keyboard/screen-reader users
  if (snapshot.routeChanged) {
    main.focus({ preventScroll: true });
  }
}

function openMobileSidebar() {
  const aside = document.getElementById('sidebar-nav');
  const backdrop = document.getElementById('mobile-sidebar-backdrop');
  const toggle = document.getElementById('mobile-menu-toggle');
  aside?.classList.remove('hidden');
  aside?.classList.add('fixed', 'inset-y-0', 'left-0', 'z-40', 'shadow-xl', 'flex', 'flex-col');
  backdrop?.classList.remove('hidden');
  toggle?.setAttribute('aria-expanded', 'true');
  document.body.classList.add('overflow-hidden');
  document.getElementById('mobile-sidebar-close')?.focus();
}

function closeMobileSidebar(restoreFocus = false) {
  const aside = document.getElementById('sidebar-nav');
  const backdrop = document.getElementById('mobile-sidebar-backdrop');
  const toggle = document.getElementById('mobile-menu-toggle');
  if (!aside) return;
  const wasOpen = aside.classList.contains('fixed');
  if (window.innerWidth < 1024) {
    aside.classList.add('hidden');
  }
  aside.classList.remove('fixed', 'inset-y-0', 'left-0', 'z-40', 'shadow-xl', 'flex', 'flex-col');
  backdrop?.classList.add('hidden');
  toggle?.setAttribute('aria-expanded', 'false');
  document.body.classList.remove('overflow-hidden');
  if (restoreFocus && wasOpen) {
    toggle?.focus();
  }
}

function closeAllPopovers() {
  document.getElementById('account-dropdown')?.classList.add('hidden');
  document.getElementById('account-menu-btn')?.setAttribute('aria-expanded', 'false');
  document.getElementById('notif-popover')?.classList.add('hidden');
  document.getElementById('notif-toggle-btn')?.setAttribute('aria-expanded', 'false');
  document.getElementById('global-search-results')?.classList.add('hidden');
}

async function bootstrap() {
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const accountOpen = !document.getElementById('account-dropdown')?.classList.contains('hidden');
      const notifOpen = !document.getElementById('notif-popover')?.classList.contains('hidden');
      const searchOpen = !document.getElementById('global-search-results')?.classList.contains('hidden');
      if (accountOpen || notifOpen || searchOpen) {
        closeAllPopovers();
        if (accountOpen) document.getElementById('account-menu-btn')?.focus();
        else if (notifOpen) document.getElementById('notif-toggle-btn')?.focus();
        else if (searchOpen) document.getElementById('global-search-input')?.focus();
      }
      closeMobileSidebar(true);
    }
  });

  document.addEventListener('click', (e) => {
    const navBtn = e.target.closest?.('[data-nav]');
    if (navBtn) {
      const target = navBtn.getAttribute('data-nav');
      const params = {};
      if (navBtn.getAttribute('data-nav-req')) params.selectedRequestId = navBtn.getAttribute('data-nav-req');
      if (navBtn.getAttribute('data-nav-repair')) params.highlightRepairId = navBtn.getAttribute('data-nav-repair');
      if (navBtn.getAttribute('data-nav-tab')) params.tab = navBtn.getAttribute('data-nav-tab');
      if (navBtn.getAttribute('data-nav-occ')) params.occupancyFilter = navBtn.getAttribute('data-nav-occ');
      if (navBtn.getAttribute('data-nav-filter')) params.filter = navBtn.getAttribute('data-nav-filter');

      if (store.navigate(target, params)) {
        closeMobileSidebar(false);
        closeAllPopovers();
        if (!params.highlightRepairId) {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }
      return;
    }

    const notifBtn = e.target.closest?.('[data-notif-nav]');
    if (notifBtn) {
      const target = notifBtn.getAttribute('data-notif-nav');
      const params = {};
      if (notifBtn.getAttribute('data-notif-repair')) params.highlightRepairId = notifBtn.getAttribute('data-notif-repair');
      if (notifBtn.getAttribute('data-notif-ins')) params.highlightInspectionId = notifBtn.getAttribute('data-notif-ins');
      store.navigate(target, params);
      closeAllPopovers();
      return;
    }

    if (!e.target.closest?.('#account-dropdown') && !e.target.closest?.('#account-menu-btn')) {
      document.getElementById('account-dropdown')?.classList.add('hidden');
      document.getElementById('account-menu-btn')?.setAttribute('aria-expanded', 'false');
    }
    if (!e.target.closest?.('#notif-popover') && !e.target.closest?.('#notif-toggle-btn')) {
      document.getElementById('notif-popover')?.classList.add('hidden');
      document.getElementById('notif-toggle-btn')?.setAttribute('aria-expanded', 'false');
    }
    if (!e.target.closest?.('#global-search-results') && !e.target.closest?.('#global-search-input')) {
      document.getElementById('global-search-results')?.classList.add('hidden');
    }
  });

  document.getElementById('account-menu-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const dd = document.getElementById('account-dropdown');
    const willOpen = dd?.classList.contains('hidden');
    closeAllPopovers();
    if (willOpen) {
      dd.classList.remove('hidden');
      e.currentTarget.setAttribute('aria-expanded', 'true');
    }
  });

  document.getElementById('notif-toggle-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const pop = document.getElementById('notif-popover');
    const willOpen = pop?.classList.contains('hidden');
    closeAllPopovers();
    if (willOpen) {
      pop.classList.remove('hidden');
      e.currentTarget.setAttribute('aria-expanded', 'true');
    }
  });

  document.getElementById('global-search-input')?.addEventListener('input', (e) => {
    runGlobalSearch(e.target.value, store.getSnapshot());
  });

  document.querySelectorAll('[data-role-switch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextRole = btn.getAttribute('data-role-switch');
      store.setRole(nextRole);
      closeAllPopovers();
      showToast(`สลับบัญชีเป็น "${ROLE_META[nextRole].label}" แล้ว`, 'info');
    });
  });

  document.getElementById('reset-demo-btn')?.addEventListener('click', () => {
    closeAllPopovers();
    openModal({
      title: 'ยืนยันคืนค่าข้อมูลตัวอย่างเริ่มต้น',
      bodyHtml: '<p class="text-slate-700 text-sm sm:text-base">การดำเนินการนี้จะล้างข้อมูลการจัดสรร คำร้องแจ้งซ่อม และบันทึกการตรวจที่คุณทดลองแก้ไขไว้ทั้งหมด กลับสู่ข้อมูลเริ่มต้นใช่หรือไม่?</p>',
      footerHtml: `
        <button type="button" id="cancel-reset-demo" class="btn-secondary">ยกเลิก</button>
        <button type="button" id="confirm-reset-demo" class="btn-danger">ยืนยันคืนค่าข้อมูลตัวอย่าง</button>
      `,
      onMount: () => {
        document.getElementById('cancel-reset-demo')?.addEventListener('click', closeModal);
        document.getElementById('confirm-reset-demo')?.addEventListener('click', async () => {
          await store.resetDemo();
          closeModal();
          showToast('คืนค่าข้อมูลตัวอย่างทั้งหมดเรียบร้อยแล้ว', 'success');
        });
      }
    });
  });

  document.getElementById('mobile-menu-toggle')?.addEventListener('click', () => {
    const aside = document.getElementById('sidebar-nav');
    if (aside?.classList.contains('hidden')) openMobileSidebar();
    else closeMobileSidebar(true);
  });
  document.getElementById('mobile-sidebar-close')?.addEventListener('click', () => closeMobileSidebar(true));
  document.getElementById('mobile-sidebar-backdrop')?.addEventListener('click', () => closeMobileSidebar(true));

  try {
    await store.init();
    store.subscribe(renderActiveView);
    renderActiveView(store.getSnapshot());
  } catch (err) {
    const main = document.getElementById('main-content');
    const isFileProtocol = window.location.protocol === 'file:';
    if (main) {
      main.innerHTML = `
        <div class="app-card p-8 max-w-2xl mx-auto border-l-4 border-l-red-600 space-y-4">
          <h1 class="text-xl font-bold text-red-800">ไม่สามารถโหลดไฟล์ข้อมูลจำลองได้</h1>
          <p class="text-slate-700">
            ${isFileProtocol
              ? 'คุณกำลังเปิดไฟล์ผ่าน <code>file://</code> โดยตรง ซึ่งเบราว์เซอร์จะบล็อกการอ่านไฟล์ข้อมูล JSON แยก'
              : escapeHtml(err.message)}
          </p>
          <div class="bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm text-slate-800 space-y-2">
            <div class="font-bold">วิธีเปิดใช้งานที่ถูกต้อง:</div>
            <p>1. เปิดโฟลเดอร์ <code>housing-mockup</code> ในโปรแกรม VS Code แล้วกด <strong>Go Live (Live Server)</strong></p>
            <p>2. หรือเปิดเทอร์มินัลในโฟลเดอร์ <code>housing-mockup</code> แล้วรันคำสั่ง <code>python -m http.server 8080</code> จากนั้นเข้าที่ <code>http://localhost:8080</code></p>
          </div>
        </div>
      `;
    }
  }
}

bootstrap();
