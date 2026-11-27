/**
 * Shared UI formatters, safe HTML escaping, accessible modal, inline field error,
 * and toast controls designed for working adults.
 */

const THAI_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const THAI_FULL_MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatThaiDate(isoStr) {
  if (!isoStr) return '-';
  const datePart = String(isoStr).slice(0, 10);
  const [y, m, d] = datePart.split('-').map(Number);
  if (!y || !m || !d) return escapeHtml(isoStr);
  const beYear = y + 543;
  return `${d} ${THAI_MONTHS[m - 1] || m} ${beYear}`;
}

export function formatThaiFullDate(isoStr) {
  if (!isoStr) return '-';
  const datePart = String(isoStr).slice(0, 10);
  const [y, m, d] = datePart.split('-').map(Number);
  if (!y || !m || !d) return escapeHtml(isoStr);
  return `${d} ${THAI_FULL_MONTHS[m - 1] || m} ${y + 543}`;
}

export function formatThaiDateTime(isoStr) {
  if (!isoStr) return '-';
  const dateLabel = formatThaiDate(isoStr);
  const timePart = String(isoStr).includes('T') ? String(isoStr).split('T')[1].slice(0, 5) : '';
  return timePart ? `${dateLabel} เวลา ${timePart} น.` : dateLabel;
}

export const ROLE_META = {
  ADMIN: {
    label: 'ผู้ดูแลบ้านพัก',
    shortName: 'คุณสุภาพร นาคพันธ์',
    initials: 'สพ',
    identity: 'คุณสุภาพร นาคพันธ์ (เจ้าหน้าที่สวัสดิการบ้านพัก)',
    badgeClass: 'bg-blue-100 text-blue-900 border-blue-300',
    searchPlaceholder: 'ค้นหาห้อง (D1-103), ใบซ่อม (REP-001), ชื่อ...',
    notice: ''
  },
  RESIDENT: {
    label: 'พนักงานผู้พักอาศัย',
    shortName: 'คุณสมชาย ใจดี',
    initials: 'สช',
    identity: 'คุณสมชาย ใจดี (ฝ่ายผลิต • กะดึก • ห้อง D1-203)',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    searchPlaceholder: 'ค้นหาห้อง D1-203 หรือคำร้องของคุณ...',
    notice: 'กำลังใช้งานในสิทธิ์พนักงานผู้พักอาศัย: แสดงเฉพาะข้อมูลที่พักและคำร้องแจ้งซ่อมของห้อง D1-203'
  },
  VIEWER: {
    label: 'ผู้บริหารและผู้กำกับดูแล',
    shortName: 'คุณวิชัย สุขสม',
    initials: 'วช',
    identity: 'คุณวิชัย สุขสม (หัวหน้าส่วนสวัสดิการ)',
    badgeClass: 'bg-slate-200 text-slate-900 border-slate-300',
    searchPlaceholder: 'ค้นหารหัสห้อง (D1-103) หรือใบซ่อม...',
    notice: 'กำลังใช้งานในสิทธิ์ผู้บริหารและผู้กำกับดูแล (อ่านอย่างเดียว): ปิดปุ่มแก้ไขทั้งหมดและซ่อนชื่อผู้พักอาศัยรายบุคคล'
  }
};

export const SHIFT_LABELS = {
  DAY: 'กะเช้า (08:00–17:00 น.)',
  NIGHT: 'กะดึก (พักผ่อนกลางวัน)',
  ROTATING: 'กะหมุนเวียน'
};

export const DEPT_LABELS = {
  PROD: 'ฝ่ายผลิต',
  MAINT: 'ฝ่ายซ่อมบำรุง',
  QC: 'ฝ่ายควบคุมคุณภาพ',
  LOG: 'ฝ่ายจัดส่งและคลังสินค้า'
};

export const OCCUPANCY_META = {
  VACANT: { label: 'ว่างพร้อมอยู่', badgeClass: 'badge-vacant' },
  OCCUPIED: { label: 'มีผู้พัก', badgeClass: 'badge-occupied' },
  RESERVED: { label: 'จองรอเข้าพัก', badgeClass: 'badge-reserved' }
};

export const MAINTENANCE_META = {
  NORMAL: { label: 'สภาพปกติ', badgeClass: 'badge-maint-normal', dotClass: 'dot-normal' },
  MINOR_REPAIR: { label: 'ซ่อมทั่วไป (อยู่ได้ปกติ)', badgeClass: 'badge-maint-minor', dotClass: 'dot-minor' },
  URGENT: { label: 'มีงานซ่อมด่วน', badgeClass: 'badge-maint-urgent', dotClass: 'dot-urgent' },
  HAZARDOUS: { label: 'อันตรายเร่งด่วน', badgeClass: 'badge-maint-hazard', dotClass: 'dot-hazard' },
  MAJOR_REPAIR: { label: 'ชำรุดหนัก (งดจัดสรร)', badgeClass: 'badge-maint-major', dotClass: 'dot-major' }
};

export const URGENCY_META = {
  HAZARDOUS: { label: 'อันตรายเร่งด่วน', badgeClass: 'badge-maint-hazard' },
  URGENT: { label: 'ด่วน', badgeClass: 'badge-maint-urgent' },
  NORMAL: { label: 'ปกติ', badgeClass: 'badge-maint-minor' }
};

export const REPAIR_STATUS_META = {
  RECEIVED: { label: 'รับเรื่อง', step: 1, badgeClass: 'bg-slate-100 text-slate-800 border-slate-300' },
  IN_PROGRESS: { label: 'กำลังดำเนินการ', step: 2, badgeClass: 'bg-blue-100 text-blue-900 border-blue-300' },
  ON_HOLD: { label: 'รอดำเนินการ', step: 2, badgeClass: 'bg-amber-100 text-amber-900 border-amber-300' },
  COMPLETED: { label: 'เสร็จสิ้น', step: 3, badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300' }
};

export function renderOccupancyBadge(status) {
  const m = OCCUPANCY_META[status] || { label: status, badgeClass: 'bg-slate-100 text-slate-800' };
  return `<span class="status-pill ${m.badgeClass}">${escapeHtml(m.label)}</span>`;
}

export function renderMaintenanceBadge(status) {
  const m = MAINTENANCE_META[status] || { label: status, badgeClass: 'bg-slate-100 text-slate-800', dotClass: 'dot-normal' };
  return `<span class="status-pill ${m.badgeClass}"><span class="status-dot ${m.dotClass}" aria-hidden="true"></span>${escapeHtml(m.label)}</span>`;
}

export function renderUrgencyBadge(urgency) {
  const m = URGENCY_META[urgency] || URGENCY_META.NORMAL;
  return `<span class="status-pill ${m.badgeClass}">${escapeHtml(m.label)}</span>`;
}

export function renderRepairStatusBadge(status) {
  const m = REPAIR_STATUS_META[status] || REPAIR_STATUS_META.RECEIVED;
  return `<span class="status-pill border ${m.badgeClass}">${escapeHtml(m.label)}</span>`;
}

/**
 * Shows an accessible inline error bound to a field (role=alert, aria-invalid, aria-describedby)
 * and moves focus to the failing input.
 */
export function showFieldError(errorEl, message, inputEl = null) {
  if (errorEl) {
    errorEl.setAttribute('role', 'alert');
    errorEl.setAttribute('aria-live', 'assertive');
    errorEl.textContent = message;
    errorEl.classList.remove('hidden');
  }
  if (inputEl) {
    inputEl.setAttribute('aria-invalid', 'true');
    if (errorEl?.id) {
      inputEl.setAttribute('aria-describedby', errorEl.id);
    }
    inputEl.classList.add('input-invalid');
    inputEl.focus();
  }
}

/**
 * Clears inline field error styling & ARIA flags as soon as user edits the field.
 */
export function clearFieldError(errorEl, inputEl = null) {
  if (errorEl) {
    errorEl.textContent = '';
    errorEl.classList.add('hidden');
  }
  if (inputEl) {
    inputEl.removeAttribute('aria-invalid');
    inputEl.removeAttribute('aria-describedby');
    inputEl.classList.remove('input-invalid');
  }
}

let lastTriggerEl = null;
let activeEscHandler = null;
let activeTrapHandler = null;

export function openModal({ title, bodyHtml, footerHtml = '', onMount = null }) {
  lastTriggerEl = document.activeElement;
  const root = document.getElementById('modal-root');
  root.innerHTML = `
    <div class="modal-backdrop" id="modal-backdrop" role="presentation">
      <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabindex="-1">
        <div class="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <h2 id="modal-title" class="text-lg font-bold text-slate-900">${escapeHtml(title)}</h2>
          <button type="button" id="modal-close-x" class="btn-secondary px-3 py-1.5 text-sm" aria-label="ปิดหน้าต่าง">ปิด</button>
        </div>
        <div class="px-6 py-5 max-h-[70dvh] overflow-y-auto custom-scroll">${bodyHtml}</div>
        ${footerHtml ? `<div class="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4 rounded-b-xl">${footerHtml}</div>` : ''}
      </div>
    </div>
  `;
  root.classList.remove('hidden');
  document.body.classList.add('overflow-hidden');

  const closeHandler = () => closeModal();
  document.getElementById('modal-close-x')?.addEventListener('click', closeHandler);
  document.getElementById('modal-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'modal-backdrop') closeModal();
  });

  if (activeEscHandler) document.removeEventListener('keydown', activeEscHandler);
  if (activeTrapHandler) document.removeEventListener('keydown', activeTrapHandler);

  const dialog = root.querySelector('[role="dialog"]');
  activeEscHandler = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      closeModal();
    }
  };
  activeTrapHandler = (e) => {
    if (e.key !== 'Tab' || !dialog) return;
    const focusables = [...dialog.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])')];
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  document.addEventListener('keydown', activeEscHandler);
  document.addEventListener('keydown', activeTrapHandler);

  if (typeof onMount === 'function') {
    onMount(root);
  }

  // Move focus cleanly to first form control inside body, or close button (avoids giant focus outline around card)
  const firstInput = dialog?.querySelector('.max-h-\\[70dvh\\] input:not([disabled]), .max-h-\\[70dvh\\] select:not([disabled]), .max-h-\\[70dvh\\] textarea:not([disabled])');
  if (firstInput) {
    firstInput.focus();
  } else {
    document.getElementById('modal-close-x')?.focus();
  }
}

export function closeModal() {
  const root = document.getElementById('modal-root');
  if (!root) return;
  if (activeEscHandler) {
    document.removeEventListener('keydown', activeEscHandler);
    activeEscHandler = null;
  }
  if (activeTrapHandler) {
    document.removeEventListener('keydown', activeTrapHandler);
    activeTrapHandler = null;
  }
  root.innerHTML = '';
  root.classList.add('hidden');
  document.body.classList.remove('overflow-hidden');

  // Restore focus to opener if still in DOM; otherwise move focus logically to main workspace
  if (lastTriggerEl && lastTriggerEl.isConnected && typeof lastTriggerEl.focus === 'function') {
    lastTriggerEl.focus();
  } else {
    document.getElementById('main-content')?.focus({ preventScroll: true });
  }
  lastTriggerEl = null;
}

let toastTimer = null;

export function showToast(message, tone = 'info') {
  const host = document.getElementById('toast-root');
  if (!host) return;
  const toneClasses = {
    success: 'border-emerald-300 bg-emerald-50 text-emerald-950',
    error: 'border-red-300 bg-red-50 text-red-950',
    warning: 'border-amber-300 bg-amber-50 text-amber-950',
    info: 'border-blue-300 bg-blue-50 text-blue-950'
  };
  host.innerHTML = `
    <div class="toast-card border ${toneClasses[tone] || toneClasses.info}" role="status" aria-live="polite">
      <div class="font-medium text-sm">${escapeHtml(message)}</div>
      <button type="button" id="toast-dismiss-btn" class="shrink-0 w-11 h-11 rounded-lg inline-flex items-center justify-center hover:bg-black/5 font-bold text-lg" aria-label="ปิดการแจ้งเตือน">×</button>
    </div>
  `;
  document.getElementById('toast-dismiss-btn')?.addEventListener('click', () => {
    clearTimeout(toastTimer);
    host.innerHTML = '';
  });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    host.innerHTML = '';
  }, 3500);
}
