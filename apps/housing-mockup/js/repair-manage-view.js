import { ROLES, RESIDENT_DEMO_UNIT_ID, canMutate, sortRepairsByPriority } from './domain.js';
import { store } from './store.js';
import {
  escapeHtml,
  formatThaiDateTime,
  REPAIR_STATUS_META,
  renderUrgencyBadge,
  renderRepairStatusBadge,
  openModal,
  closeModal,
  showFieldError,
  clearFieldError,
  showToast
} from './ui-helpers.js';

const manageLocalState = {
  filter: 'ALL',
  category: 'ALL',
  search: '',
  lastAppliedParamSig: ''
};

const REPAIR_CATEGORIES = ['ไฟฟ้า', 'แก๊สและเชื้อเพลิง', 'ประปา', 'เครื่องปรับอากาศ', 'โครงสร้าง/ประตูหน้าต่าง', 'อื่นๆ'];

function getFilteredRepairs(snapshot) {
  const { data, role } = snapshot;
  const isResident = role === ROLES.RESIDENT;
  const scoped = isResident
    ? data.repairs.filter((r) => r.unitId === RESIDENT_DEMO_UNIT_ID)
    : data.repairs;
  const sorted = sortRepairsByPriority(scoped);
  const q = manageLocalState.search.trim().toLowerCase();

  const filtered = sorted.filter((r) => {
    if (manageLocalState.filter === 'HAZARDOUS' && !(r.urgency === 'HAZARDOUS' && r.status !== 'COMPLETED')) return false;
    if (manageLocalState.filter === 'OPEN' && r.status === 'COMPLETED') return false;
    if (manageLocalState.filter === 'COMPLETED' && r.status !== 'COMPLETED') return false;
    if (manageLocalState.category !== 'ALL' && r.category !== manageLocalState.category) return false;
    if (q) {
      const hay = `${r.id} ${r.unitId} ${r.category} ${r.locationInUnit} ${r.summary}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return { sorted, filtered };
}

function renderRepairStepper(rep) {
  const isOnHold = rep.status === 'ON_HOLD';
  const isDone = rep.status === 'COMPLETED';
  const isInProgress = rep.status === 'IN_PROGRESS';

  const steps = [
    {
      n: 1,
      label: 'รับเรื่อง',
      done: isInProgress || isOnHold || isDone,
      current: rep.status === 'RECEIVED',
      paused: false
    },
    {
      n: 2,
      label: isOnHold ? 'พักรอดำเนินการ' : 'กำลังดำเนินการ',
      done: isDone,
      current: isInProgress || isOnHold,
      paused: isOnHold
    },
    {
      n: 3,
      label: 'เสร็จสิ้น',
      done: isDone,
      current: isDone,
      paused: false
    }
  ];

  return `
    <div class="bg-slate-50 rounded-xl px-4 py-3 border border-slate-200/80 space-y-2" aria-label="ความคืบหน้าสถานะงานซ่อม">
      <ol class="grid grid-cols-3 gap-2 text-center text-xs">
        ${steps.map((s, idx) => {
          const circleClass = s.paused
            ? 'bg-amber-600 text-white ring-4 ring-amber-100'
            : s.done && !s.current
              ? 'bg-emerald-600 text-white'
              : s.current
                ? (s.n === 3 ? 'bg-emerald-700 text-white ring-4 ring-emerald-100' : 'bg-blue-800 text-white ring-4 ring-blue-100')
                : 'bg-slate-200 text-slate-700';
          const lineDone = idx === 1 ? (isInProgress || isOnHold || isDone) : isDone;
          return `
            <li class="flex flex-col items-center gap-1 relative">
              ${idx > 0
                ? `<span class="hidden sm:block absolute top-3.5 -left-1/2 w-full h-0.5 ${lineDone ? (s.paused ? 'bg-amber-500' : 'bg-emerald-500') : 'bg-slate-300'}" aria-hidden="true"></span>`
                : ''}
              <span class="relative z-10 w-7 h-7 rounded-full inline-flex items-center justify-center font-bold text-xs ${circleClass}">
                ${s.done && !s.current ? '✓' : s.paused ? '!' : s.n}
              </span>
              <span class="${s.current ? 'font-bold text-slate-900' : s.done ? 'font-semibold text-slate-800' : 'font-medium text-slate-600'}">
                ${escapeHtml(s.label)}
              </span>
            </li>
          `;
        }).join('')}
      </ol>
      ${isOnHold && rep.holdReason
        ? `<div class="p-2.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-950 text-xs sm:text-sm">
             <strong>สถานะพักรอดำเนินการ (สาขาชั่วคราว):</strong> ${escapeHtml(rep.holdReason)}
           </div>`
        : ''}
    </div>
  `;
}

function renderRepairCardsHtml(filtered, snapshot) {
  const { role, params } = snapshot;
  const isResident = role === ROLES.RESIDENT;
  const isViewer = role === ROLES.VIEWER;
  const isAdmin = canMutate(role);
  const highlightId = params?.highlightRepairId || '';

  if (filtered.length === 0) {
    return `
      <div class="app-card p-8 text-center space-y-3">
        <div class="text-base font-semibold text-slate-800">ไม่พบรายการแจ้งซ่อมตามตัวกรองที่เลือก</div>
        <button type="button" id="empty-reset-rep-filters" class="btn-secondary text-sm">ล้างตัวกรองทั้งหมด</button>
      </div>
    `;
  }

  return filtered.map((rep) => {
    const isOpenHazard = rep.urgency === 'HAZARDOUS' && rep.status !== 'COMPLETED';
    const isTarget = rep.id === highlightId;

    return `
      <article id="repair-card-${escapeHtml(rep.id)}"
               class="app-card p-5 space-y-4 ${isOpenHazard ? 'border-2 border-red-500 bg-red-50/20' : ''} ${isTarget ? 'target-highlight' : ''}">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <span class="font-bold text-slate-900 text-lg">${escapeHtml(rep.id)} — ${escapeHtml(rep.unitId)}</span>
              ${renderUrgencyBadge(rep.urgency)}
              ${renderRepairStatusBadge(rep.status)}
              ${rep.userEdited ? '<span class="text-xs px-2 py-0.5 rounded bg-blue-50 text-blue-900 border border-blue-200 font-medium">ผู้แจ้งตรวจแก้ข้อมูลก่อนส่ง</span>' : ''}
              ${rep.isFallbackManual ? '<span class="text-xs px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200 font-medium">กรอกแบบฟอร์มเอง</span>' : ''}
            </div>
            <div class="text-sm text-slate-700">
              ประเภท: <strong class="text-slate-900">${escapeHtml(rep.category)}</strong> • ตำแหน่ง: <strong class="text-slate-900">${escapeHtml(rep.locationInUnit)}</strong> • ผู้แจ้ง: ${isViewer ? 'ซ่อนชื่อส่วนบุคคล' : escapeHtml(rep.reporterName)}
            </div>
          </div>

          <div class="text-right text-xs text-slate-600">
            แจ้งเมื่อ ${escapeHtml(formatThaiDateTime(rep.createdAt))}
          </div>
        </div>

        <p class="text-slate-900 font-medium bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm sm:text-base">
          ${escapeHtml(rep.summary)}
        </p>

        ${renderRepairStepper(rep)}

        <div class="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
          <details class="text-sm text-slate-700">
            <summary class="cursor-pointer font-semibold text-blue-800 hover:underline min-h-[44px] inline-flex items-center px-1 rounded-lg">
              ดูประวัติการปรับสถานะ (${rep.history.length} รายการ)
            </summary>
            <ul class="mt-2 space-y-1.5 text-xs text-slate-700 pl-3 border-l-2 border-slate-300">
              ${rep.history.map((h) => {
                const actor = isViewer && h.by !== 'เจ้าหน้าที่ผู้ดูแลบ้านพัก' ? 'ผู้พักอาศัย (ซ่อนชื่อ)' : h.by;
                return `
                <li>
                  <strong>${escapeHtml(REPAIR_STATUS_META[h.status]?.label || h.status)}</strong> — ${escapeHtml(h.note)}
                  <span class="text-slate-600">(${escapeHtml(actor)} • ${escapeHtml(formatThaiDateTime(h.at))})</span>
                </li>
              `;
              }).join('')}
            </ul>
          </details>

          <div class="flex flex-wrap gap-2">
            ${!isResident
              ? `<button type="button" data-repair-map="${escapeHtml(rep.unitId)}" class="btn-secondary text-sm">ดูตำแหน่งบนแผนผัง</button>`
              : ''}
            ${isAdmin
              ? `<button type="button" data-edit-repair="${escapeHtml(rep.id)}" class="${isOpenHazard ? 'btn-danger' : 'btn-secondary'} text-sm">เปลี่ยนสถานะงานซ่อม</button>`
              : ''}
          </div>
        </div>
      </article>
    `;
  }).join('');
}

export function renderRepairManageView(snapshot) {
  const { role, params } = snapshot;
  const isResident = role === ROLES.RESIDENT;

  // Apply incoming drill-down params cleanly once per navigation
  const paramSig = JSON.stringify({ f: params?.filter || '', hi: params?.highlightRepairId || '' });
  if (paramSig !== manageLocalState.lastAppliedParamSig) {
    manageLocalState.lastAppliedParamSig = paramSig;
    if (params?.filter) {
      manageLocalState.filter = params.filter;
      manageLocalState.category = 'ALL';
      manageLocalState.search = '';
    }
    if (params?.highlightRepairId) {
      // Ensure highlighted ticket is visible regardless of previous filters
      manageLocalState.filter = 'ALL';
      manageLocalState.category = 'ALL';
      manageLocalState.search = '';
    }
  }

  const { sorted, filtered } = getFilteredRepairs(snapshot);
  const openCount = sorted.filter((r) => r.status !== 'COMPLETED').length;
  const hazardOpenCount = sorted.filter((r) => r.urgency === 'HAZARDOUS' && r.status !== 'COMPLETED').length;
  const hasActiveFilters = manageLocalState.filter !== 'ALL' || manageLocalState.category !== 'ALL' || Boolean(manageLocalState.search.trim());

  return `
    <div class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">
            ${isResident ? `ติดตามคำร้องของฉัน (ห้อง ${RESIDENT_DEMO_UNIT_ID})` : 'คิวงานซ่อมและติดตามสถานะ'}
          </h1>
          <p class="text-slate-600">
            ${isResident
              ? 'ตรวจสอบความคืบหน้างานซ่อมของห้องพักตนเอง (รับเรื่อง → กำลังดำเนินการ → เสร็จสิ้น พร้อมแจ้งเหตุผลหากพักรอดำเนินการ)'
              : 'แสดงเคสอันตรายเร่งด่วนไว้บนสุดเสมอ พร้อมประวัติการปรับสถานะและเหตุผลเมื่อพักรอดำเนินการ'}
          </p>
        </div>
        ${role !== ROLES.VIEWER
          ? `<button type="button" data-nav="repair-submit" class="btn-primary">ส่งคำร้องแจ้งซ่อมใหม่</button>`
          : ''}
      </div>

      <!-- Status Tabs (Subordinate tonal tab-pill style so primary CTA stands alone) + Category Filter + Live Search -->
      <div class="app-card p-4 space-y-3 no-print">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap gap-2" role="tablist" aria-label="กรองตามสถานะงานซ่อม">
            <button type="button" role="tab" aria-selected="${manageLocalState.filter === 'ALL'}" data-rep-filter="ALL" class="tab-pill ${manageLocalState.filter === 'ALL' ? 'is-active' : ''}">
              ทั้งหมด (${sorted.length})
            </button>
            <button type="button" role="tab" aria-selected="${manageLocalState.filter === 'HAZARDOUS'}" data-rep-filter="HAZARDOUS" class="tab-pill ${manageLocalState.filter === 'HAZARDOUS' ? 'is-active-danger' : ''}">
              อันตรายเร่งด่วน (${hazardOpenCount})
            </button>
            <button type="button" role="tab" aria-selected="${manageLocalState.filter === 'OPEN'}" data-rep-filter="OPEN" class="tab-pill ${manageLocalState.filter === 'OPEN' ? 'is-active' : ''}">
              ยังไม่เสร็จสิ้น (${openCount})
            </button>
            <button type="button" role="tab" aria-selected="${manageLocalState.filter === 'COMPLETED'}" data-rep-filter="COMPLETED" class="tab-pill ${manageLocalState.filter === 'COMPLETED' ? 'is-active' : ''}">
              เสร็จสิ้นแล้ว (${sorted.length - openCount})
            </button>
          </div>

          <div id="repair-result-meta" class="flex items-center gap-2 text-xs text-slate-600 tabular-nums">
            <span>แสดง <strong>${filtered.length}</strong> จาก ${sorted.length} รายการ</span>
            ${hasActiveFilters ? '<button type="button" id="reset-rep-filters-btn" class="btn-link text-xs px-2">ล้างตัวกรอง</button>' : ''}
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2 border-t border-slate-200">
          <div class="sm:col-span-7">
            <label for="rep-search-input" class="sr-only">ค้นหาคำร้องในหน้านี้</label>
            <input id="rep-search-input"
                   type="search"
                   value="${escapeHtml(manageLocalState.search)}"
                   placeholder="ค้นหาเลขคำร้อง (REP-001), รหัสห้อง (D1-103) หรืออาการ..."
                   class="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm">
          </div>
          <div class="sm:col-span-5">
            <label for="rep-cat-filter" class="sr-only">กรองตามหมวดงานช่าง</label>
            <select id="rep-cat-filter" class="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm bg-white">
              <option value="ALL" ${manageLocalState.category === 'ALL' ? 'selected' : ''}>ทุกหมวดงานช่าง</option>
              ${REPAIR_CATEGORIES.map((c) => `<option value="${escapeHtml(c)}" ${manageLocalState.category === c ? 'selected' : ''}>หมวด: ${escapeHtml(c)}</option>`).join('')}
            </select>
          </div>
        </div>
      </div>

      <div id="repair-cards-list" class="space-y-4">
        ${renderRepairCardsHtml(filtered, snapshot)}
      </div>
    </div>
  `;
}

function bindRepairCardActions(snapshot) {
  document.getElementById('empty-reset-rep-filters')?.addEventListener('click', () => {
    manageLocalState.filter = 'ALL';
    manageLocalState.category = 'ALL';
    manageLocalState.search = '';
    store.notify(false);
  });

  document.querySelectorAll('[data-repair-map]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const unitId = btn.getAttribute('data-repair-map');
      store.navigate('map', { selectedUnitId: unitId, highlightUnitIds: [unitId] });
    });
  });

  document.querySelectorAll('[data-edit-repair]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const repId = btn.getAttribute('data-edit-repair');
      const rep = snapshot.data.repairs.find((r) => r.id === repId);
      if (!rep) return;

      openModal({
        title: `เปลี่ยนสถานะงานซ่อม ${rep.id} (${rep.unitId})`,
        bodyHtml: `
          <div class="space-y-4 text-sm">
            <div class="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <strong>อาการ:</strong> ${escapeHtml(rep.summary)}
            </div>
            <div>
              <label for="rep-next-status" class="block font-semibold text-slate-800 mb-1">เลือกสถานะใหม่ (4 สถานะ)</label>
              <select id="rep-next-status" class="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2.5 bg-white">
                <option value="RECEIVED" ${rep.status === 'RECEIVED' ? 'selected' : ''}>1. รับเรื่อง</option>
                <option value="IN_PROGRESS" ${rep.status === 'IN_PROGRESS' ? 'selected' : ''}>2. กำลังดำเนินการ</option>
                <option value="ON_HOLD" ${rep.status === 'ON_HOLD' ? 'selected' : ''}>3. รอดำเนินการ (พักงานชั่วคราว — ต้องระบุเหตุผล)</option>
                <option value="COMPLETED" ${rep.status === 'COMPLETED' ? 'selected' : ''}>4. เสร็จสิ้น</option>
              </select>
            </div>
            <div id="hold-reason-wrap" class="${rep.status === 'ON_HOLD' ? '' : 'hidden'} space-y-2">
              <label for="rep-hold-reason" class="block font-semibold text-amber-950">เหตุผลที่ต้องรอดำเนินการ *</label>
              <div class="flex flex-wrap gap-1.5">
                <button type="button" data-hold-chip="รออะไหล่จากคลังวัสดุ" class="btn-secondary text-xs px-3">รออะไหล่</button>
                <button type="button" data-hold-chip="รอช่างผู้รับเหมาภายนอก" class="btn-secondary text-xs px-3">รอช่างภายนอก</button>
                <button type="button" data-hold-chip="ผู้พักไม่สะดวกให้เข้าซ่อม นัดหมายใหม่" class="btn-secondary text-xs px-3">ผู้พักไม่อยู่</button>
              </div>
              <input id="rep-hold-reason" type="text" value="${escapeHtml(rep.holdReason || '')}" placeholder="ระบุเหตุผล เช่น รออะไหล่ข้อต่อท่อน้ำ" class="w-full min-h-[44px] rounded-lg border border-amber-300 px-3 py-2">
              <p id="rep-status-error" class="hidden text-sm font-medium text-red-700"></p>
            </div>
            <div>
              <label for="rep-status-note" class="block font-semibold text-slate-800 mb-1">บันทึกเพิ่มเติม (ถ้ามี)</label>
              <input id="rep-status-note" type="text" placeholder="เช่น หน่วยงานซ่อมบำรุงแจ้งซ่อมเสร็จแล้ว" class="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2">
            </div>
          </div>
        `,
        footerHtml: `
          <button type="button" id="cancel-rep-status" class="btn-secondary">ยกเลิก</button>
          <button type="button" id="save-rep-status" class="btn-primary">บันทึกสถานะใหม่</button>
        `,
        onMount: () => {
          const selectEl = document.getElementById('rep-next-status');
          const holdWrap = document.getElementById('hold-reason-wrap');
          const holdInput = document.getElementById('rep-hold-reason');
          const errEl = document.getElementById('rep-status-error');

          selectEl?.addEventListener('change', () => {
            clearFieldError(errEl, holdInput);
            if (selectEl.value === 'ON_HOLD') {
              holdWrap?.classList.remove('hidden');
              holdInput?.focus();
            } else {
              holdWrap?.classList.add('hidden');
            }
          });
          holdInput?.addEventListener('input', () => clearFieldError(errEl, holdInput));
          document.querySelectorAll('[data-hold-chip]').forEach((chip) => {
            chip.addEventListener('click', () => {
              if (holdInput) {
                holdInput.value = chip.getAttribute('data-hold-chip');
                clearFieldError(errEl, holdInput);
              }
            });
          });
          document.getElementById('cancel-rep-status')?.addEventListener('click', closeModal);
          document.getElementById('save-rep-status')?.addEventListener('click', () => {
            const nextStatus = selectEl?.value;
            const holdReason = holdInput?.value || '';
            const note = document.getElementById('rep-status-note')?.value || '';
            const res = store.updateRepairStatus(rep.id, nextStatus, holdReason, note);
            if (!res.ok) {
              showFieldError(errEl, res.error, nextStatus === 'ON_HOLD' ? holdInput : null);
              return;
            }
            closeModal();
            showToast(`อัปเดตสถานะ ${rep.id} เป็น "${REPAIR_STATUS_META[nextStatus].label}" แล้ว`, 'success');
          });
        }
      });
    });
  });
}

export function bindRepairManageEvents(snapshot) {
  if (snapshot.params?.highlightRepairId) {
    const targetCard = document.getElementById(`repair-card-${snapshot.params.highlightRepairId}`);
    targetCard?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  document.querySelectorAll('[data-rep-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      manageLocalState.filter = btn.getAttribute('data-rep-filter');
      store.notify(false);
    });
  });

  document.getElementById('rep-cat-filter')?.addEventListener('change', (e) => {
    manageLocalState.category = e.target.value;
    store.notify(false);
  });

  document.getElementById('reset-rep-filters-btn')?.addEventListener('click', () => {
    manageLocalState.filter = 'ALL';
    manageLocalState.category = 'ALL';
    manageLocalState.search = '';
    store.notify(false);
  });

  // In-place filtered cards update: preserves input DOM node, caret position, and Thai IME composition!
  const searchInput = document.getElementById('rep-search-input');
  let composing = false;
  let searchTimer = null;

  const refreshCardsInPlace = () => {
    const currentSnap = store.getSnapshot();
    const { sorted, filtered } = getFilteredRepairs(currentSnap);
    const listEl = document.getElementById('repair-cards-list');
    const metaEl = document.getElementById('repair-result-meta');
    if (listEl) {
      listEl.innerHTML = renderRepairCardsHtml(filtered, currentSnap);
      bindRepairCardActions(currentSnap);
    }
    if (metaEl) {
      const hasActive = manageLocalState.filter !== 'ALL' || manageLocalState.category !== 'ALL' || Boolean(manageLocalState.search.trim());
      metaEl.innerHTML = `
        <span>แสดง <strong>${filtered.length}</strong> จาก ${sorted.length} รายการ</span>
        ${hasActive ? '<button type="button" id="reset-rep-filters-btn" class="btn-link text-xs px-2">ล้างตัวกรอง</button>' : ''}
      `;
      document.getElementById('reset-rep-filters-btn')?.addEventListener('click', () => {
        manageLocalState.filter = 'ALL';
        manageLocalState.category = 'ALL';
        manageLocalState.search = '';
        store.notify(false);
      });
    }
  };

  searchInput?.addEventListener('compositionstart', () => { composing = true; });
  searchInput?.addEventListener('compositionend', (e) => {
    composing = false;
    manageLocalState.search = e.target.value;
    clearTimeout(searchTimer);
    refreshCardsInPlace();
  });
  searchInput?.addEventListener('input', (e) => {
    if (composing || e.isComposing) return;
    manageLocalState.search = e.target.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(refreshCardsInPlace, 120);
  });

  bindRepairCardActions(snapshot);
}
