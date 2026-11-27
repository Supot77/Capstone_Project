import { canMutate, calculateNextDueDate, getInspectionDueStatus } from './domain.js';
import { store } from './store.js';
import {
  escapeHtml,
  formatThaiDate,
  formatThaiDateTime,
  openModal,
  closeModal,
  showFieldError,
  clearFieldError,
  showToast
} from './ui-helpers.js';

export function renderPreventiveView(snapshot) {
  const { data, role, referenceDate, params } = snapshot;
  const isAdmin = canMutate(role);
  const highlightInsId = params?.highlightInspectionId || '';

  const dueBadge = (dueDate) => {
    const st = getInspectionDueStatus(dueDate, referenceDate);
    if (st === 'OVERDUE') {
      return '<span class="status-pill badge-maint-hazard">เกินกำหนดตรวจ</span>';
    }
    if (st === 'DUE_SOON') {
      return '<span class="status-pill badge-maint-urgent">ใกล้ถึงกำหนด</span>';
    }
    return '<span class="status-pill badge-vacant">ปกติ (ยังไม่ถึงรอบ)</span>';
  };

  const rows = data.inspections.map((item) => {
    const isTarget = item.id === highlightInsId;
    return `
      <tr id="ins-row-${escapeHtml(item.id)}" class="border-b border-slate-200 hover:bg-slate-50 ${isTarget ? 'bg-blue-50/70' : ''}">
        <td class="px-4 py-3.5">
          <div class="font-bold text-slate-900">${escapeHtml(item.id)}: ${escapeHtml(item.title)}</div>
          <div class="text-xs text-slate-600 mt-0.5">${escapeHtml(item.area)} • หมายเหตุล่าสุด: ${escapeHtml(item.lastNote)}</div>
          ${item.adjustmentHistory.length > 0
            ? `<div class="text-xs text-blue-800 mt-1">เคยปรับวันตรวจ: ${escapeHtml(item.adjustmentHistory[0].reason)}</div>`
            : ''}
        </td>
        <td class="px-4 py-3.5 text-sm font-semibold tabular-nums whitespace-nowrap">ทุก ${item.intervalMonths} เดือน</td>
        <td class="px-4 py-3.5 text-sm tabular-nums whitespace-nowrap">${escapeHtml(formatThaiDate(item.lastCompletedDate))}</td>
        <td class="px-4 py-3.5 text-sm font-bold tabular-nums whitespace-nowrap">${escapeHtml(formatThaiDate(item.nextDueDate))}</td>
        <td class="px-4 py-3.5">${dueBadge(item.nextDueDate)}</td>
        <td class="px-4 py-3.5">
          ${isAdmin
            ? `<div class="flex items-center gap-2 whitespace-nowrap">
                 <button type="button" data-complete-ins="${escapeHtml(item.id)}" class="btn-primary text-xs px-3">บันทึกผลตรวจรอบนี้</button>
                 <button type="button" data-adjust-ins="${escapeHtml(item.id)}" class="btn-secondary text-xs px-3">ปรับวันกำหนด</button>
               </div>`
            : '<span class="text-xs text-slate-600">ดูข้อมูลอย่างเดียว</span>'}
        </td>
      </tr>
    `;
  }).join('');

  const emailCards = data.emails.map((mail) => `
    <article class="app-card p-5 space-y-3 border-l-4 ${mail.type === 'HAZARDOUS_ALERT' ? 'border-l-red-600' : 'border-l-blue-700'}">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs font-bold px-2.5 py-1 rounded-full ${mail.type === 'HAZARDOUS_ALERT' ? 'bg-red-100 text-red-900' : 'bg-blue-100 text-blue-900'}">
            ${escapeHtml(mail.typeLabel)}
          </span>
          <span class="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900">
            ส่งสำเร็จ (ลองซ้ำ ${mail.retryCount}/2)
          </span>
        </div>
        <span class="text-xs text-slate-600">${escapeHtml(formatThaiDateTime(mail.sentAt))}</span>
      </div>

      <div class="text-sm space-y-1">
        <div><span class="text-slate-600">ถึง:</span> <span class="font-medium text-slate-800">${escapeHtml(mail.recipient)}</span></div>
        <div class="font-bold text-slate-900 text-base">${escapeHtml(mail.subject)}</div>
      </div>

      <div class="bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm text-slate-800 space-y-1">
        ${mail.bodyLines.map((line) => `<div>${escapeHtml(line)}</div>`).join('')}
      </div>

      <div class="text-xs text-slate-600">
        รหัสป้องกันการส่งอีเมลซ้ำ: <code class="bg-slate-100 px-1.5 py-0.5 rounded text-slate-800">${escapeHtml(mail.idempotencyKey)}</code>
      </div>
    </article>
  `).join('');

  return `
    <div class="space-y-8">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">รายการตรวจบำรุงรักษาตามรอบและตัวอย่างอีเมลแจ้งเตือน</h1>
          <p class="text-slate-600">
            จัดการตารางตรวจอาคารตามรอบเดือน (รองรับการคำนวณวันสิ้นเดือนและป้องกันปิดตรวจซ้ำ) พร้อมดูอีเมลแจ้งเตือนเคสอันตรายและสรุปรายวัน
          </p>
        </div>
        <button type="button" onclick="window.print()" class="hidden sm:inline-flex btn-secondary text-sm no-print">พิมพ์ตารางตรวจ</button>
      </div>

      <!-- Section 1: Preventive Maintenance Checklist -->
      <section class="app-card overflow-hidden">
        <div class="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-lg font-bold text-slate-900">รายการตรวจบำรุงรักษาเชิงป้องกัน</h2>
            <p class="text-sm text-slate-600">คำนวณกำหนดตรวจครั้งถัดไปจากวันที่ตรวจเสร็จจริง (เช่น ตรวจ 31 ม.ค. รอบ 1 เดือน → นัดถัดไป 28 ก.พ.)</p>
          </div>
        </div>
        <div class="sm:hidden px-4 py-2 bg-slate-50 border-b border-slate-200 text-xs text-slate-600 no-print">
          เลื่อนตารางซ้าย-ขวาเพื่อดูวันครบกำหนดและปุ่มบันทึกผล →
        </div>
        <div class="table-scroll-wrap">
          <table class="w-full text-left text-sm">
            <thead class="bg-slate-50 border-b border-slate-200 text-slate-700">
              <tr>
                <th class="px-4 py-3 font-semibold">รายการตรวจและพื้นที่</th>
                <th class="px-4 py-3 font-semibold">รอบตรวจ</th>
                <th class="px-4 py-3 font-semibold">ตรวจล่าสุด</th>
                <th class="px-4 py-3 font-semibold">กำหนดครั้งถัดไป</th>
                <th class="px-4 py-3 font-semibold">สถานะ</th>
                <th class="px-4 py-3 font-semibold">การดำเนินการ</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </section>

      <!-- Section 2: Automated Email Logs & Previews -->
      <section class="space-y-4">
        <div>
          <h2 class="text-xl font-bold text-slate-900">ตัวอย่างอีเมลแจ้งเตือนและบันทึกการส่งอัตโนมัติ (${data.emails.length} ฉบับ)</h2>
          <p class="text-sm text-slate-600">
            ทดลองส่งคำร้องระดับ "อันตรายเร่งด่วน" ในหน้าส่งคำร้องแจ้งซ่อม เพื่อดูอีเมลเตือนฉบับใหม่ปรากฏขึ้นที่นี่ทันที
          </p>
        </div>
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
          ${emailCards}
        </div>
      </section>
    </div>
  `;
}

export function bindPreventiveEvents(snapshot) {
  if (snapshot.params?.highlightInspectionId) {
    document.getElementById(`ins-row-${snapshot.params.highlightInspectionId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  document.querySelectorAll('[data-complete-ins]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-complete-ins');
      const item = snapshot.data.inspections.find((i) => i.id === id);
      if (!item) return;

      const defaultDate = id === 'INS-05' ? '2026-01-31' : snapshot.referenceDate;
      const previewNext = calculateNextDueDate(defaultDate, item.intervalMonths);

      openModal({
        title: `บันทึกผลตรวจรอบนี้ — ${item.id}`,
        bodyHtml: `
          <div class="space-y-4 text-sm">
            <div class="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <div class="font-bold text-slate-900">${escapeHtml(item.title)}</div>
              <div class="text-slate-600">รอบตรวจทุก ${item.intervalMonths} เดือน • ตรวจล่าสุดเมื่อ ${escapeHtml(formatThaiDate(item.lastCompletedDate))}</div>
            </div>

            <div>
              <label for="ins-completed-date" class="block font-semibold text-slate-800 mb-1">วันที่ตรวจเสร็จจริง *</label>
              <input id="ins-completed-date" type="date" value="${defaultDate}" class="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2">
              <div class="flex flex-wrap gap-2 mt-2">
                <button type="button" data-eom-sample="2026-01-31" class="btn-secondary text-xs px-3">ทดลองใส่วันที่ 31 ม.ค. 2569</button>
                <button type="button" data-eom-sample="2024-01-31" class="btn-secondary text-xs px-3">ทดลองใส่วันที่ 31 ม.ค. 2567 (ปี 29 ก.พ.)</button>
              </div>
            </div>

            <div class="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-950">
              วันกำหนดตรวจครั้งถัดไปที่จะถูกคำนวณ: <strong id="ins-next-preview">${escapeHtml(formatThaiDate(previewNext))}</strong>
            </div>

            <div>
              <label for="ins-note" class="block font-semibold text-slate-800 mb-1">บันทึกผลการตรวจ</label>
              <input id="ins-note" type="text" placeholder="เช่น ตรวจสอบสภาพเรียบร้อย ผ่านเกณฑ์ความปลอดภัย" class="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2">
            </div>

            <div id="ins-error" class="hidden p-3 rounded-lg bg-red-50 border border-red-300 text-red-900 font-medium"></div>
          </div>
        `,
        footerHtml: `
          <button type="button" id="cancel-ins" class="btn-secondary">ยกเลิก</button>
          <button type="button" id="save-ins" class="btn-primary">ยืนยันบันทึกผลตรวจ</button>
        `,
        onMount: () => {
          const dateInput = document.getElementById('ins-completed-date');
          const previewEl = document.getElementById('ins-next-preview');
          const errEl = document.getElementById('ins-error');
          const refreshPreview = () => {
            clearFieldError(errEl, dateInput);
            if (!dateInput?.value || !previewEl) return;
            try {
              const nextIso = calculateNextDueDate(dateInput.value, item.intervalMonths);
              previewEl.textContent = formatThaiDate(nextIso);
            } catch {
              previewEl.textContent = '-';
            }
          };
          dateInput?.addEventListener('change', refreshPreview);
          document.querySelectorAll('[data-eom-sample]').forEach((chip) => {
            chip.addEventListener('click', () => {
              if (dateInput) {
                dateInput.value = chip.getAttribute('data-eom-sample');
                refreshPreview();
              }
            });
          });
          document.getElementById('cancel-ins')?.addEventListener('click', closeModal);
          document.getElementById('save-ins')?.addEventListener('click', () => {
            const res = store.completeInspection(
              item.id,
              dateInput?.value,
              document.getElementById('ins-note')?.value || ''
            );
            if (!res.ok) {
              showFieldError(errEl, res.error, dateInput);
              return;
            }
            closeModal();
            showToast(`บันทึกผลตรวจ ${item.id} เรียบร้อย รอบถัดไป: ${formatThaiDate(res.nextDueDate)}`, 'success');
          });
        }
      });
    });
  });

  document.querySelectorAll('[data-adjust-ins]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-adjust-ins');
      const item = snapshot.data.inspections.find((i) => i.id === id);
      if (!item) return;

      openModal({
        title: `ปรับวันกำหนดตรวจ — ${item.id}`,
        bodyHtml: `
          <div class="space-y-4 text-sm">
            <div>
              <label for="adj-due-date" class="block font-semibold text-slate-800 mb-1">วันกำหนดตรวจใหม่ *</label>
              <input id="adj-due-date" type="date" value="${item.nextDueDate}" class="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2">
            </div>
            <div>
              <label for="adj-reason" class="block font-semibold text-slate-800 mb-1">เหตุผลในการเลื่อน/ปรับวันตรวจ *</label>
              <input id="adj-reason" type="text" placeholder="เช่น เลื่อนตรวจเนื่องจากปิดซ่อมบำรุงพื้นที่ชั่วคราว" class="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2">
            </div>
            <div id="adj-error" class="hidden p-3 rounded-lg bg-red-50 border border-red-300 text-red-900 font-medium"></div>
          </div>
        `,
        footerHtml: `
          <button type="button" id="cancel-adj" class="btn-secondary">ยกเลิก</button>
          <button type="button" id="save-adj" class="btn-primary">บันทึกการปรับวัน</button>
        `,
        onMount: () => {
          const dateEl = document.getElementById('adj-due-date');
          const reasonEl = document.getElementById('adj-reason');
          const errEl = document.getElementById('adj-error');
          dateEl?.addEventListener('change', () => clearFieldError(errEl, dateEl));
          reasonEl?.addEventListener('input', () => clearFieldError(errEl, reasonEl));
          document.getElementById('cancel-adj')?.addEventListener('click', closeModal);
          document.getElementById('save-adj')?.addEventListener('click', () => {
            const nextDate = dateEl?.value;
            const reason = reasonEl?.value || '';
            const res = store.adjustInspectionDueDate(item.id, nextDate, reason);
            if (!res.ok) {
              showFieldError(errEl, res.error, !nextDate ? dateEl : reasonEl);
              return;
            }
            closeModal();
            showToast(`ปรับวันกำหนดตรวจ ${item.id} เรียบร้อยแล้ว`, 'success');
          });
        }
      });
    });
  });
}
