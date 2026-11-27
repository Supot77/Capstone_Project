import { ROLES, RESIDENT_DEMO_UNIT_ID } from './domain.js';
import { REPAIR_PRESETS, extractRepairFields } from './nlp-simulator.js';
import { store } from './store.js';
import {
  escapeHtml,
  openModal,
  closeModal,
  showFieldError,
  clearFieldError,
  showToast
} from './ui-helpers.js';

const submitLocalState = {
  selectedUnitId: RESIDENT_DEMO_UNIT_ID,
  rawText: '',
  simulateOutage: false,
  extracted: null,
  draftFields: null, // preserves user edits even when changing unit selector
  isExtracting: false,
  scrollToReviewNextRender: false
};

const CATEGORIES = ['ไฟฟ้า', 'แก๊สและเชื้อเพลิง', 'ประปา', 'เครื่องปรับอากาศ', 'โครงสร้าง/ประตูหน้าต่าง', 'อื่นๆ'];
const LOCATIONS = ['ห้องน้ำ', 'ห้องครัว', 'ห้องนอน', 'ระเบียง/บริเวณรอบบ้าน', 'ประตู/หน้าต่าง', 'ห้องพักทั่วไป'];

export function renderRepairSubmitView(snapshot) {
  const { data, role } = snapshot;
  const isResident = role === ROLES.RESIDENT;
  if (isResident) {
    submitLocalState.selectedUnitId = RESIDENT_DEMO_UNIT_ID;
  }

  const hhByUnit = new Map(data.households.map((h) => [h.unitId, h]));
  const selectedUnit = data.units.find((u) => u.id === submitLocalState.selectedUnitId) || data.units[0];
  const selectedHh = hhByUnit.get(selectedUnit.id);
  const defaultReporter = isResident
    ? 'นายสมชาย ใจดี'
    : (selectedHh ? selectedHh.residentName : 'เจ้าหน้าที่ผู้ดูแลบ้านพัก (รับแจ้งแทน)');

  const showFormFields = submitLocalState.simulateOutage || Boolean(submitLocalState.extracted);
  const baseFields = submitLocalState.simulateOutage
    ? {
        category: 'ประปา',
        locationInUnit: 'ห้องน้ำ',
        urgency: 'NORMAL',
        summary: submitLocalState.rawText.trim() || ''
      }
    : submitLocalState.extracted;

  const currentFields = showFormFields
    ? {
        ...baseFields,
        ...(submitLocalState.draftFields || {})
      }
    : null;

  const reporterValue = submitLocalState.draftFields?.reporterName || defaultReporter;

  return `
    <div class="space-y-6 max-w-4xl">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">ส่งคำร้องแจ้งซ่อม</h1>
        <p class="text-slate-600">
          พิมพ์อาการเสียด้วยภาษาพูดสั้นๆ ระบบจะช่วยแยกประเภท ตำแหน่ง และความเร่งด่วนให้ตรวจสอบก่อนส่ง หรือเลือกกรอกเองได้
        </p>
      </div>

      <!-- Clear 2-Step Guide Bar -->
      <div class="app-card p-3.5 sm:px-5 bg-slate-50 flex flex-wrap items-center gap-3 text-sm" aria-label="ขั้นตอนการส่งคำร้อง">
        <div class="flex items-center gap-2 font-bold ${!showFormFields ? 'text-blue-800' : 'text-emerald-800'}">
          <span class="w-6 h-6 rounded-full inline-flex items-center justify-center text-xs ${!showFormFields ? 'bg-blue-800 text-white' : 'bg-emerald-600 text-white'}">1</span>
          <span>ขั้นที่ 1: ระบุที่พักและอาการเสีย</span>
        </div>
        <span class="text-slate-500 font-bold" aria-hidden="true">→</span>
        <div class="flex items-center gap-2 font-bold ${showFormFields ? 'text-blue-800' : 'text-slate-600'}">
          <span class="w-6 h-6 rounded-full inline-flex items-center justify-center text-xs ${showFormFields ? 'bg-blue-800 text-white' : 'bg-slate-300 text-slate-800'}">2</span>
          <span>ขั้นที่ 2: ตรวจข้อมูล 4 ช่องแล้วกด "ยืนยันส่งคำร้อง"</span>
        </div>
      </div>

      <section class="app-card p-5 sm:p-6 space-y-5">
        <!-- Unit & Fallback Outage Controls -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 items-end border-b border-slate-200 pb-4">
          <div>
            <label for="repair-unit-select" class="block text-sm font-semibold text-slate-800 mb-1">ที่พักที่พบปัญหา</label>
            ${isResident
              ? `<div class="rounded-lg border border-slate-300 bg-slate-100 px-3.5 py-2.5 text-sm font-bold text-slate-900 min-h-[44px] flex items-center">
                   ห้อง ${escapeHtml(RESIDENT_DEMO_UNIT_ID)} — หอพักชาย อาคาร 1 ชั้น 2 (ของคุณ)
                 </div>`
              : `<select id="repair-unit-select" class="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm bg-white">
                   ${data.units.map((u) => `<option value="${escapeHtml(u.id)}" ${u.id === submitLocalState.selectedUnitId ? 'selected' : ''}>${escapeHtml(u.id)} — ${escapeHtml(u.zone)}</option>`).join('')}
                 </select>`}
          </div>

          <label class="flex items-start gap-2.5 p-3 rounded-xl border border-amber-300 bg-amber-50 cursor-pointer text-sm">
            <input type="checkbox" id="toggle-llm-outage" class="mt-0.5 w-4 h-4" ${submitLocalState.simulateOutage ? 'checked' : ''}>
            <span>
              <strong class="text-amber-950">กรอกข้อมูลเอง (กรณีระบบช่วยกรอกอัตโนมัติขัดข้อง)</strong>
              <span class="block text-xs text-amber-900">เปิดสลับเป็นแบบฟอร์มเลือกข้อมูลเองโดยคำร้องยังส่งถึงผู้ดูแลตามปกติ</span>
            </span>
          </label>
        </div>

        ${submitLocalState.simulateOutage
          ? `<div class="p-4 rounded-xl border border-amber-300 bg-amber-50 text-amber-950 text-sm">
               <strong>โหมดสำรอง (กรอกแบบฟอร์มเอง):</strong> ขณะนี้ระบบช่วยวิเคราะห์ข้อความอัตโนมัติไม่พร้อมใช้งาน กรุณาเลือกประเภทปัญหา ตำแหน่ง และความเร่งด่วนในขั้นที่ 2 ด้านล่างแล้วกดยืนยันส่งคำร้อง
             </div>`
          : `<div class="space-y-3">
               <div class="text-sm font-semibold text-slate-800">ตัวอย่างข้อความแจ้งซ่อม (กดเลือกเพื่อทดลองได้ทันที):</div>
               <div class="flex flex-wrap gap-2">
                 ${REPAIR_PRESETS.map((p) => `
                   <button type="button" data-preset-id="${escapeHtml(p.id)}" class="btn-secondary text-xs sm:text-sm py-2 px-3">
                     ${escapeHtml(p.label)}
                   </button>
                 `).join('')}
               </div>
             </div>`}

        <!-- Natural Language Textarea -->
        <div class="space-y-2">
          <label for="repair-raw-text" class="block text-sm font-semibold text-slate-800">
            พิมพ์รายละเอียดปัญหาที่พบ (ภาษาพูดทั่วไป) ${submitLocalState.simulateOutage ? '(ไม่บังคับในโหมดกรอกเอง)' : '*'}
          </label>
          <textarea id="repair-raw-text"
                    rows="3"
                    placeholder="เช่น ปลั๊กไฟในห้องน้ำมีกลิ่นไหม้ หรือ แอร์ไม่เย็นมีน้ำหยด"
                    class="w-full rounded-xl border border-slate-300 px-4 py-3 text-base focus:border-blue-600">${escapeHtml(submitLocalState.rawText)}</textarea>
          <p id="repair-raw-error" class="hidden text-sm font-medium text-red-700"></p>
          ${!submitLocalState.simulateOutage
            ? `<div class="flex flex-wrap items-center justify-between gap-3 pt-1">
                 <span class="text-xs text-slate-600">
                   ระบบตัดชื่อ-เบอร์โทรออกก่อนวิเคราะห์ • <strong>กดถอดข้อมูลแล้วกรุณาตรวจยืนยันในขั้นที่ 2 ด้านล่าง</strong>
                 </span>
                 <button type="button"
                         id="extract-nlp-btn"
                         class="${showFormFields ? 'btn-secondary' : 'btn-primary'}"
                         ${submitLocalState.isExtracting ? 'disabled aria-busy="true"' : ''}>
                   ${submitLocalState.isExtracting
                     ? '<span class="btn-spinner" aria-hidden="true"></span> กำลังวิเคราะห์ข้อความ...'
                     : (showFormFields ? 'ถอดข้อมูลใหม่จากข้อความ' : 'ถอดข้อมูลเพื่อตรวจสอบ (ขั้นที่ 1/2)')}
                 </button>
               </div>`
            : ''}
        </div>
      </section>

      <!-- Step 2: Review Extracted Fields (or Direct Manual Fallback) -->
      ${showFormFields ? renderReviewSection(currentFields, reporterValue, submitLocalState.simulateOutage) : ''}
    </div>
  `;
}

function renderReviewSection(fields, reporterValue, isFallbackManual) {
  const isHazard = fields.urgency === 'HAZARDOUS';

  return `
    <section id="repair-review-section" tabindex="-1" class="app-card p-5 sm:p-6 space-y-5 border-t-4 ${isHazard ? 'border-t-red-600' : 'border-t-blue-700'} focus:outline-none" aria-live="polite">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span class="text-xs font-bold text-blue-800 uppercase">ขั้นที่ 2 จาก 2 (ขั้นตอนสุดท้าย)</span>
          <h2 class="text-lg font-bold text-slate-900">
            ${isFallbackManual ? 'เลือกข้อมูลคำร้องและกดยืนยันส่ง' : 'ตรวจสอบข้อมูลที่ถอดได้ แล้วกด "ยืนยันส่งคำร้อง"'}
          </h2>
        </div>
        <span class="text-xs font-semibold px-2.5 py-1 rounded-full ${isFallbackManual ? 'bg-amber-100 text-amber-900' : 'bg-blue-100 text-blue-900'}">
          ${isFallbackManual ? 'แบบฟอร์มกรอกเอง' : 'ผู้แจ้งแก้ไขได้ทุกช่อง'}
        </span>
      </div>

      ${!isFallbackManual
        ? `<div class="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm space-y-1">
             <div class="font-semibold text-slate-800">
               การคุ้มครองข้อมูลส่วนบุคคล: ${fields.maskedCount > 0 ? `ตัดข้อมูลส่วนบุคคลออกแล้ว ${fields.maskedCount} จุด ก่อนวิเคราะห์` : 'ไม่พบข้อมูลส่วนบุคคลในข้อความ'}
             </div>
             <div class="text-slate-700">ข้อความที่ใช้ประมวลผล: <span class="font-medium text-slate-900">"${escapeHtml(fields.maskedText)}"</span></div>
           </div>`
        : ''}

      <!-- Always mounted in DOM so manually switching urgency to HAZARDOUS immediately displays critical safety advice -->
      <div id="hazard-alert-box" role="alert" class="${isHazard ? '' : 'hidden'} p-4 rounded-xl border border-red-300 bg-red-50 text-red-950 text-sm space-y-1">
        <div><strong>แจ้งเตือนระดับอันตรายเร่งด่วน:</strong> เมื่อกดยืนยัน ระบบจะจัดลำดับขึ้นบนสุดและส่งอีเมลแจ้งผู้ดูแลบ้านพักทันที</div>
        <div class="text-xs text-red-900">คำแนะนำความปลอดภัยเบื้องต้น: หากพบประกายไฟหรือกลิ่นแก๊ส งดเปิด-ปิดสวิตช์ไฟ ออกจากบริเวณเสี่ยง และแจ้งป้อม รปภ. ทันที</div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label for="rf-category" class="block text-sm font-semibold text-slate-800 mb-1">1. ประเภทปัญหา</label>
          <select id="rf-category" class="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm bg-white">
            ${CATEGORIES.map((c) => `<option value="${escapeHtml(c)}" ${fields.category === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
          </select>
        </div>

        <div>
          <label for="rf-location" class="block text-sm font-semibold text-slate-800 mb-1">2. ตำแหน่งภายในที่พัก</label>
          <select id="rf-location" class="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm bg-white">
            ${LOCATIONS.map((loc) => `<option value="${escapeHtml(loc)}" ${fields.locationInUnit === loc ? 'selected' : ''}>${escapeHtml(loc)}</option>`).join('')}
          </select>
        </div>

        <div>
          <label for="rf-urgency" class="block text-sm font-semibold text-slate-800 mb-1">3. ระดับความเร่งด่วน</label>
          <select id="rf-urgency" class="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm bg-white">
            <option value="HAZARDOUS" ${fields.urgency === 'HAZARDOUS' ? 'selected' : ''}>อันตรายเร่งด่วน (ไฟรั่ว/แก๊ส/ไฟไหม้)</option>
            <option value="URGENT" ${fields.urgency === 'URGENT' ? 'selected' : ''}>ด่วน (น้ำรั่วหนัก/แอร์เสีย/ล็อกไม่ได้)</option>
            <option value="NORMAL" ${fields.urgency === 'NORMAL' ? 'selected' : ''}>ปกติ (ซ่อมทั่วไป)</option>
          </select>
        </div>

        <div>
          <label for="rf-reporter" class="block text-sm font-semibold text-slate-800 mb-1">ผู้แจ้งคำร้อง</label>
          <input id="rf-reporter" type="text" value="${escapeHtml(reporterValue)}" class="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm">
        </div>

        <div class="sm:col-span-2">
          <label for="rf-summary" class="block text-sm font-semibold text-slate-800 mb-1">4. สรุปรายละเอียดปัญหา *</label>
          <input id="rf-summary" type="text" value="${escapeHtml(fields.summary || '')}" placeholder="สรุปอาการเสียสั้นๆ ให้ช่างเข้าใจง่าย" class="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm">
          <p id="rf-summary-error" class="hidden mt-1.5 text-sm font-medium text-red-700"></p>
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-slate-200">
        <button type="button" id="clear-repair-btn" class="btn-secondary">ล้างข้อความ</button>
        <button type="button" id="submit-repair-confirm" class="${isHazard ? 'btn-danger' : 'btn-primary'}">
          ยืนยันส่งคำร้อง (บันทึกเข้าระบบ)
        </button>
      </div>
    </section>
  `;
}

function captureStep2Draft() {
  const cat = document.getElementById('rf-category');
  if (!cat) return;
  submitLocalState.draftFields = {
    category: cat.value,
    locationInUnit: document.getElementById('rf-location')?.value || 'ห้องพักทั่วไป',
    urgency: document.getElementById('rf-urgency')?.value || 'NORMAL',
    reporterName: document.getElementById('rf-reporter')?.value || '',
    summary: document.getElementById('rf-summary')?.value || ''
  };
}

export function bindRepairSubmitEvents(snapshot) {
  if (submitLocalState.scrollToReviewNextRender) {
    submitLocalState.scrollToReviewNextRender = false;
    const revEl = document.getElementById('repair-review-section');
    revEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  document.getElementById('repair-unit-select')?.addEventListener('change', (e) => {
    captureStep2Draft();
    submitLocalState.selectedUnitId = e.target.value;
    store.notify(false);
  });

  document.getElementById('toggle-llm-outage')?.addEventListener('change', (e) => {
    captureStep2Draft();
    submitLocalState.simulateOutage = e.target.checked;
    if (submitLocalState.simulateOutage) {
      submitLocalState.extracted = null;
      submitLocalState.scrollToReviewNextRender = true;
    }
    store.notify(false);
  });

  const rawTextEl = document.getElementById('repair-raw-text');
  const rawErrEl = document.getElementById('repair-raw-error');
  rawTextEl?.addEventListener('input', (e) => {
    submitLocalState.rawText = e.target.value;
    clearFieldError(rawErrEl, rawTextEl);
  });

  document.querySelectorAll('[data-preset-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = REPAIR_PRESETS.find((p) => p.id === btn.getAttribute('data-preset-id'));
      if (!preset) return;
      submitLocalState.rawText = preset.text;
      submitLocalState.draftFields = null;
      if (snapshot.role === ROLES.ADMIN) {
        if (preset.text.includes('A-102')) submitLocalState.selectedUnitId = 'A-102';
        else if (preset.text.includes('D1-203')) submitLocalState.selectedUnitId = 'D1-203';
      }
      submitLocalState.extracted = extractRepairFields(preset.text);
      submitLocalState.scrollToReviewNextRender = true;
      store.notify(false);
      showToast('ถอดข้อมูลแล้ว กรุณาตรวจยืนยันในขั้นที่ 2 ด้านล่าง', 'info');
    });
  });

  document.getElementById('extract-nlp-btn')?.addEventListener('click', () => {
    if (submitLocalState.isExtracting) return;
    const text = rawTextEl?.value.trim() || '';
    if (!text) {
      showFieldError(rawErrEl, 'กรุณาพิมพ์รายละเอียดปัญหาที่พบก่อนกดถอดข้อมูล', rawTextEl);
      return;
    }
    clearFieldError(rawErrEl, rawTextEl);
    submitLocalState.rawText = text;
    submitLocalState.isExtracting = true;
    store.notify(false);

    setTimeout(() => {
      submitLocalState.isExtracting = false;
      submitLocalState.draftFields = null;
      submitLocalState.extracted = extractRepairFields(text);
      submitLocalState.scrollToReviewNextRender = true;
      store.notify(false);
    }, 260);
  });

  // Preserve draft edits cleanly when changing Step 2 fields
  ['rf-category', 'rf-location', 'rf-reporter'].forEach((id) => {
    document.getElementById(id)?.addEventListener('change', captureStep2Draft);
  });
  const summaryEl = document.getElementById('rf-summary');
  const summaryErrEl = document.getElementById('rf-summary-error');
  summaryEl?.addEventListener('input', () => {
    clearFieldError(summaryErrEl, summaryEl);
    captureStep2Draft();
  });

  // Dynamic Safety Alert Banner synchronization when user changes urgency level
  document.getElementById('rf-urgency')?.addEventListener('change', (e) => {
    const val = e.target.value;
    const isHazard = val === 'HAZARDOUS';
    captureStep2Draft();

    const alertBox = document.getElementById('hazard-alert-box');
    const reviewSec = document.getElementById('repair-review-section');
    const submitBtn = document.getElementById('submit-repair-confirm');

    if (alertBox) {
      alertBox.classList.toggle('hidden', !isHazard);
    }
    if (reviewSec) {
      reviewSec.classList.toggle('border-t-red-600', isHazard);
      reviewSec.classList.toggle('border-t-blue-700', !isHazard);
    }
    if (submitBtn) {
      submitBtn.className = isHazard ? 'btn-danger' : 'btn-primary';
    }
  });

  document.getElementById('clear-repair-btn')?.addEventListener('click', () => {
    const hasContent = Boolean(submitLocalState.rawText.trim() || submitLocalState.extracted || document.getElementById('rf-summary')?.value.trim());
    if (!hasContent) {
      submitLocalState.rawText = '';
      submitLocalState.extracted = null;
      submitLocalState.draftFields = null;
      store.notify(false);
      return;
    }
    openModal({
      title: 'ยืนยันล้างข้อความที่กรอกไว้',
      bodyHtml: '<p class="text-sm text-slate-700">ข้อความอาการเสียและข้อมูลที่ตรวจสอบไว้ในหน้านี้จะถูกล้างทั้งหมด ต้องการดำเนินการต่อหรือไม่?</p>',
      footerHtml: `
        <button type="button" id="cancel-clear-rep" class="btn-secondary">ยกเลิก</button>
        <button type="button" id="confirm-clear-rep" class="btn-danger">ล้างข้อความทั้งหมด</button>
      `,
      onMount: () => {
        document.getElementById('cancel-clear-rep')?.addEventListener('click', closeModal);
        document.getElementById('confirm-clear-rep')?.addEventListener('click', () => {
          submitLocalState.rawText = '';
          submitLocalState.extracted = null;
          submitLocalState.draftFields = null;
          closeModal();
          store.notify(false);
        });
      }
    });
  });

  document.getElementById('submit-repair-confirm')?.addEventListener('click', () => {
    const category = document.getElementById('rf-category')?.value;
    const locationInUnit = document.getElementById('rf-location')?.value;
    const urgency = document.getElementById('rf-urgency')?.value;
    const reporterName = document.getElementById('rf-reporter')?.value.trim() || 'พนักงานผู้พักอาศัย';
    const summary = summaryEl?.value.trim() || '';
    const rawText = rawTextEl?.value.trim() || summary;

    if (!summary) {
      showFieldError(summaryErrEl, 'กรุณาระบุสรุปรายละเอียดปัญหาสั้นๆ เพื่อให้ช่างทราบอาการ', summaryEl);
      return;
    }

    const orig = submitLocalState.extracted;
    const userEdited = Boolean(
      orig &&
      (orig.category !== category ||
        orig.locationInUnit !== locationInUnit ||
        orig.urgency !== urgency ||
        orig.summary !== summary)
    );

    const res = store.submitRepair({
      unitId: submitLocalState.selectedUnitId,
      reporterName,
      category,
      locationInUnit,
      urgency,
      summary,
      rawText,
      maskedText: orig ? orig.maskedText : rawText,
      aiOriginal: orig
        ? {
            category: orig.category,
            locationInUnit: orig.locationInUnit,
            urgency: orig.urgency,
            summary: orig.summary
          }
        : null,
      userEdited,
      isFallbackManual: submitLocalState.simulateOutage
    });

    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }

    submitLocalState.rawText = '';
    submitLocalState.extracted = null;
    submitLocalState.draftFields = null;
    submitLocalState.simulateOutage = false;

    showToast(
      res.emailTriggered
        ? `ส่งคำร้อง ${res.repair.id} สำเร็จ (ระดับอันตราย: ส่งอีเมลแจ้งเตือนผู้ดูแลทันทีแล้ว)`
        : `ส่งคำร้อง ${res.repair.id} เข้าระบบสำเร็จแล้ว`,
      res.emailTriggered ? 'warning' : 'success'
    );
    store.navigate('repair-manage', { highlightRepairId: res.repair.id });
  });
}
