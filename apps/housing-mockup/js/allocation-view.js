import { buildAllocationOptions, computeDepartmentUsage } from './domain.js';
import { store } from './store.js';
import {
  escapeHtml,
  formatThaiDate,
  DEPT_LABELS,
  SHIFT_LABELS,
  openModal,
  closeModal,
  showFieldError,
  showToast
} from './ui-helpers.js';

const allocLocalState = {
  selectedRequestId: null,
  computedForRequestId: null,
  isComputing: false
};

export function renderAllocationView(snapshot) {
  const { data, params } = snapshot;
  const requests = data.pendingRequests;
  if (params?.selectedRequestId && requests.some((r) => r.id === params.selectedRequestId)) {
    allocLocalState.selectedRequestId = params.selectedRequestId;
  }

  if (requests.length === 0) {
    return `
      <div class="space-y-6">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">แนะนำการจัดสรรที่พัก (3 ทางเลือก)</h1>
          <p class="text-slate-600">จัดกลุ่มรูปแบบการใช้ชีวิตและคำนวณทางเลือกที่เข้ากันได้และเป็นธรรมสำหรับผู้ดูแลพิจารณาก่อนยืนยัน</p>
        </div>
        <div class="app-card p-8 text-center space-y-4">
          <h2 class="text-xl font-bold text-emerald-800">จัดสรรคำขอตัวอย่างครบทุกรายการแล้ว</h2>
          <p class="text-slate-600">คุณสามารถดูผลการจัดสรรล่าสุดบนแผนผังที่พัก หรือกดที่ชื่อบัญชีด้านบนขวาเพื่อรีเซ็ตข้อมูลตัวอย่างสำหรับสาธิตรอบถัดไป</p>
          <div class="flex justify-center gap-3">
            <button type="button" data-nav="map" class="btn-primary">เปิดแผนผังที่พัก</button>
          </div>
        </div>
      </div>
    `;
  }

  if (!requests.some((r) => r.id === allocLocalState.selectedRequestId)) {
    allocLocalState.selectedRequestId = requests[0].id;
  }

  const activeReq = requests.find((r) => r.id === allocLocalState.selectedRequestId);
  const clustersById = new Map(data.clusters.map((c) => [c.id, c]));
  const activeCluster = clustersById.get(activeReq.lifestyleClusterId);
  const usageMap = computeDepartmentUsage(data.units, data.households, data.departments);
  const deptQuota = data.departments.find((d) => d.code === activeReq.originDepartment);
  const deptUsage = usageMap[activeReq.originDepartment];
  const houseFull = deptUsage.usedHouses >= deptQuota.houseQuota;
  const dormFull = deptUsage.usedDormRooms >= deptQuota.dormQuota;

  const isComputed = allocLocalState.computedForRequestId === activeReq.id;
  const result = isComputed
    ? buildAllocationOptions({
        request: activeReq,
        units: data.units,
        households: data.households,
        quotas: data.departments,
        clusters: data.clusters,
        compatibilityMatrix: data.compatibilityMatrix
      })
    : null;

  const queueCards = requests.map((req) => {
    const isSelected = req.id === activeReq.id;
    const isHardCase = req.hasPets && req.originDepartment === 'PROD';
    return `
      <button type="button"
              data-select-req="${escapeHtml(req.id)}"
              aria-pressed="${isSelected}"
              class="w-full text-left p-4 rounded-xl border transition-colors min-h-[44px] ${isSelected ? 'border-blue-700 bg-blue-50/70 ring-1 ring-blue-700' : 'border-slate-200 bg-white hover:bg-slate-50'}">
        <div class="flex items-start justify-between gap-2">
          <div class="font-bold text-slate-900">${escapeHtml(req.applicantName)}</div>
          <span class="text-xs font-semibold px-2 py-0.5 rounded-full shrink-0 ${isHardCase ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-700'}">
            ${isHardCase ? 'เงื่อนไขขัดแย้ง' : escapeHtml(req.id)}
          </span>
        </div>
        <div class="text-sm text-slate-700 mt-1">
          ${escapeHtml(DEPT_LABELS[req.originDepartment])} • ${escapeHtml(SHIFT_LABELS[req.shift])}
        </div>
        <div class="flex flex-wrap gap-1.5 mt-2 text-xs">
          <span class="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-medium">${req.requestedType === 'HOUSE' ? 'ขอบ้านเดี่ยว' : 'ขอห้องหอพัก'}</span>
          <span class="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-medium">${req.householdSize} คน</span>
          ${req.hasYoungChildren ? '<span class="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-medium">มีเด็กเล็ก</span>' : ''}
          ${req.hasPets ? '<span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-medium">มีสัตว์เลี้ยง</span>' : ''}
        </div>
      </button>
    `;
  }).join('');

  return `
    <div class="space-y-6">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">แนะนำการจัดสรรที่พัก (เปรียบเทียบ 3 ทางเลือก)</h1>
        <p class="text-slate-600">
          เลือกคำขอเพื่อดูกลุ่มการใช้ชีวิต เปรียบเทียบทางเลือก 3 แบบ และตรวจสอบเหตุผลก่อนยืนยันจัดสรร
        </p>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <!-- Left Queue -->
        <section class="lg:col-span-4 app-card p-4 space-y-2.5">
          <div class="flex items-center justify-between">
            <h2 class="text-base font-bold text-slate-900">คิวคำขอรอจัดสรร (${requests.length})</h2>
          </div>
          <div class="space-y-2">
            ${queueCards}
          </div>
        </section>

        <!-- Right Workspace -->
        <section class="lg:col-span-8 space-y-4">
          <!-- Compact Applicant & Cluster Summary Bar -->
          <div class="app-card p-4 sm:p-5 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div class="min-w-0">
                <div class="text-xs font-semibold text-blue-800">คำขอ ${escapeHtml(activeReq.id)} • ยื่น ${escapeHtml(formatThaiDate(activeReq.submittedAt))}</div>
                <h2 class="text-lg sm:text-xl font-bold text-slate-900">${escapeHtml(activeReq.applicantName)} (${escapeHtml(activeReq.employeeId)})</h2>
                <p class="text-xs sm:text-sm text-slate-700">${escapeHtml(activeReq.preference)}</p>
              </div>
              <button type="button"
                      id="compute-options-btn"
                      class="${isComputed ? 'btn-secondary' : 'btn-primary'} shrink-0"
                      ${allocLocalState.isComputing ? 'disabled aria-busy="true"' : ''}>
                ${allocLocalState.isComputing
                  ? '<span class="btn-spinner" aria-hidden="true"></span> กำลังคำนวณทางเลือก...'
                  : (isComputed ? 'คำนวณทางเลือกใหม่' : 'คำนวณทางเลือกจัดสรร')}
              </button>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
              <div class="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
                <span class="font-bold text-slate-600">กลุ่มรูปแบบการพัก:</span>
                <strong class="text-slate-900 ml-1">${escapeHtml(activeCluster?.name || '-')}</strong>
                <div class="text-xs text-slate-600 mt-0.5">${escapeHtml(activeCluster?.summary || '')}</div>
              </div>
              <div class="bg-slate-50 border ${houseFull || dormFull ? 'border-amber-300' : 'border-slate-200'} rounded-xl px-3.5 py-2.5 tabular-nums space-y-1">
                <div class="font-bold text-slate-600">โควตา${escapeHtml(deptQuota?.name || activeReq.originDepartment)}</div>
                <div class="flex flex-wrap items-center gap-2 text-xs">
                  <span class="${houseFull ? 'text-red-800 font-bold bg-red-50 px-2 py-0.5 rounded border border-red-200' : 'text-slate-800 font-semibold'}">
                    บ้าน ${deptUsage.usedHouses}/${deptQuota.houseQuota}${houseFull ? ' (เต็มแล้ว)' : ''}
                  </span>
                  <span class="${dormFull ? 'text-amber-900 font-bold bg-amber-50 px-2 py-0.5 rounded border border-amber-200' : 'text-slate-800 font-semibold'}">
                    หอพัก ${deptUsage.usedDormRooms}/${deptQuota.dormQuota}${dormFull ? ' (เต็มแล้ว)' : ''}
                  </span>
                </div>
                <div class="text-xs text-slate-600">ผู้พักรวม ${deptUsage.usedPeople}/${deptQuota.headcountQuota} คน</div>
              </div>
            </div>
          </div>

          ${!isComputed
            ? `<div class="app-card p-8 text-center space-y-2 border-dashed border-2 border-slate-300">
                 <div class="text-lg font-bold text-slate-800">พร้อมคำนวณทางเลือกสำหรับ ${escapeHtml(activeReq.applicantName)}</div>
                 <p class="text-slate-600 text-sm">กดปุ่ม <strong>"คำนวณทางเลือกจัดสรร"</strong> ด้านบนขวา เพื่อให้ระบบคัดกรองข้อจำกัดและแสดงทางเลือกสูงสุด 3 แบบ</p>
               </div>`
            : renderComputedResult(result, activeReq)}
        </section>
      </div>
    </div>
  `;
}

function renderComputedResult(result, activeReq) {
  if (!result.feasible) {
    return `
      <div class="app-card p-6 border-l-4 border-l-red-600 bg-red-50/40 space-y-4" role="region" aria-live="polite" aria-label="ผลตรวจสอบข้อจำกัดการจัดสรร">
        <div>
          <span class="inline-block text-xs font-bold px-2.5 py-1 rounded-full bg-red-100 text-red-900 mb-2">
            ไม่พบที่พักที่ผ่านเงื่อนไขบังคับ
          </span>
          <h3 class="text-xl font-bold text-slate-900">สาเหตุที่ไม่สามารถจัดสรรให้ ${escapeHtml(activeReq.applicantName)} ได้</h3>
          <p class="text-sm text-slate-700 mt-1">ระบบตรวจสอบข้อจำกัดบังคับทั้งหมดแล้ว พบรายการที่ขัดแย้งดังนี้:</p>
        </div>
        <ul class="space-y-2 text-sm text-red-950 bg-white border border-red-200 rounded-xl p-4">
          ${result.reasons.map((reason) => `<li class="flex items-start gap-2"><span class="font-bold">•</span><span>${escapeHtml(reason)}</span></li>`).join('')}
        </ul>
        <div class="text-sm text-slate-700 bg-white border border-slate-200 rounded-xl p-4">
          <strong>แนวทางพิจารณาสำหรับผู้ดูแล:</strong> สามารถพิจารณารับเรื่องไว้ในคิวรอบถัดไป ปลดล็อกบ้านที่ซ่อมเสร็จแล้ว หรือสอบถามลูกค้าเรื่องนโยบายขอยกเว้นโควตาเป็นรายกรณี
        </div>
      </div>
    `;
  }

  const optionsHtml = result.options.map((opt, idx) => `
    <article class="app-card p-5 flex flex-col justify-between gap-4 ${idx === 0 ? 'border-2 border-blue-600' : ''}">
      <div class="space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-xs font-bold px-2.5 py-1 rounded-full ${idx === 0 ? 'bg-blue-800 text-white' : 'bg-slate-100 text-slate-800'}">
            ${escapeHtml(opt.highlightBadge)}
          </span>
          <span class="text-sm font-bold text-blue-900 tabular-nums">
            คะแนนรวม ${opt.overallScore}/100
          </span>
        </div>

        <div>
          <div class="text-xs font-semibold text-slate-600 leading-snug">${escapeHtml(opt.strategyLabel)}</div>
          <h3 class="text-xl font-bold text-slate-900 mt-1">ที่พัก ${escapeHtml(opt.unitId)}</h3>
          <div class="text-sm text-slate-600">${escapeHtml(opt.zone)} • ${escapeHtml(opt.typeLabel)}</div>
        </div>

        <!-- Horizontal key-value metric rows prevent cramped 4-line Thai wrapping -->
        <div class="space-y-1.5 text-xs bg-slate-50 p-3 rounded-xl border border-slate-200 tabular-nums">
          <div class="flex items-center justify-between gap-2">
            <span class="text-slate-700">ความเข้ากันได้เพื่อนบ้าน</span>
            <strong class="text-sm text-emerald-800">${opt.compatibilityPct}%</strong>
          </div>
          <div class="flex items-center justify-between gap-2 border-t border-slate-200 pt-1.5">
            <span class="text-slate-700">ระยะทางถึงโรงงาน</span>
            <strong class="text-sm text-slate-900">${opt.distanceMeters} ม.</strong>
          </div>
        </div>

        <div class="space-y-1.5">
          <div class="text-xs font-bold text-slate-600 uppercase">คำอธิบายผลจากข้อมูลจริง</div>
          <ul class="text-sm text-slate-700 space-y-1.5">
            ${opt.explanations.map((line) => `<li class="flex items-start gap-1.5"><span class="text-blue-700 font-bold">•</span><span>${escapeHtml(line)}</span></li>`).join('')}
          </ul>
        </div>
      </div>

      <div class="flex flex-col gap-2 pt-2 border-t border-slate-200">
        <button type="button" data-confirm-unit="${escapeHtml(opt.unitId)}" class="${idx === 0 ? 'btn-primary' : 'btn-secondary'} w-full">
          ${idx === 0 ? `ยืนยันจัดสรรห้องนี้ (${escapeHtml(opt.unitId)})` : `เลือกจัดสรรห้องนี้ (${escapeHtml(opt.unitId)})`}
        </button>
        <button type="button" data-view-on-map="${escapeHtml(opt.unitId)}" class="btn-link justify-center w-full text-sm">
          ดูตำแหน่งบนแผนผัง →
        </button>
      </div>
    </article>
  `).join('');

  return `
    <div class="space-y-3" aria-live="polite">
      <div class="app-card px-4 py-3 ${result.fairnessSummary.isWithinTarget ? 'bg-emerald-50/70 border-emerald-200' : 'bg-amber-50/70 border-amber-200'} flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
        <span class="${result.fairnessSummary.isWithinTarget ? 'text-emerald-950' : 'text-amber-950'}">
          <strong>ความเป็นธรรมระหว่างกลุ่มกะงาน:</strong> ${escapeHtml(result.fairnessSummary.shiftBalanceNote)}
        </span>
        <span class="font-bold px-2.5 py-0.5 rounded-full shrink-0 ${result.fairnessSummary.isWithinTarget ? 'bg-emerald-100 text-emerald-900 border border-emerald-300' : 'bg-amber-100 text-amber-900 border border-amber-300'}">
          ${result.fairnessSummary.isWithinTarget ? 'ผ่านเกณฑ์จำลอง' : 'ควรติดตามสมดุล'}
        </span>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        ${optionsHtml}
      </div>
    </div>
  `;
}

export function bindAllocationEvents(snapshot) {
  document.querySelectorAll('[data-select-req]').forEach((btn) => {
    btn.addEventListener('click', () => {
      allocLocalState.selectedRequestId = btn.getAttribute('data-select-req');
      store.notify(false);
    });
  });

  document.getElementById('compute-options-btn')?.addEventListener('click', () => {
    if (allocLocalState.isComputing) return;
    allocLocalState.isComputing = true;
    store.notify(false);
    setTimeout(() => {
      allocLocalState.isComputing = false;
      allocLocalState.computedForRequestId = allocLocalState.selectedRequestId;
      store.notify(false);
      showToast('คำนวณทางเลือกการจัดสรรจากข้อมูลปัจจุบันแล้ว', 'info');
    }, 260);
  });

  document.querySelectorAll('[data-view-on-map]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const unitId = btn.getAttribute('data-view-on-map');
      const req = snapshot.data.pendingRequests.find((r) => r.id === allocLocalState.selectedRequestId);
      store.navigate('map', {
        selectedUnitId: unitId,
        highlightUnitIds: [unitId],
        returnToAllocation: req
          ? { requestId: req.id, applicantName: req.applicantName, unitId }
          : null
      });
    });
  });

  document.querySelectorAll('[data-confirm-unit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const unitId = btn.getAttribute('data-confirm-unit');
      const req = snapshot.data.pendingRequests.find((r) => r.id === allocLocalState.selectedRequestId);
      const unit = snapshot.data.units.find((u) => u.id === unitId);
      if (!req || !unit) return;

      openModal({
        title: `ยืนยันการจัดสรรที่พัก ${unit.id}`,
        bodyHtml: `
          <div class="space-y-4 text-sm sm:text-base">
            <p class="text-slate-700">
              กรุณาตรวจสอบข้อมูลอีกครั้ง ระบบจะตรวจสอบสิทธิ์ โควตา ความจุ และสถานะล่าสุดของห้อง <strong>${escapeHtml(unit.id)}</strong> ในธุรกรรมเดียวก่อนบันทึก
            </p>
            <div class="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5 text-sm">
              <div><strong>ผู้เข้าพัก:</strong> ${escapeHtml(req.applicantName)} (${escapeHtml(req.employeeId)})</div>
              <div><strong>แผนกต้นทางสิทธิ์:</strong> ${escapeHtml(DEPT_LABELS[req.originDepartment])}</div>
              <div><strong>ที่พักที่เลือก:</strong> ${escapeHtml(unit.id)} — ${escapeHtml(unit.zone)}</div>
              <div><strong>ความจุ:</strong> ${req.householdSize} / ${unit.capacity} คน</div>
            </div>

            <label class="flex items-start gap-2.5 p-3 rounded-xl border border-amber-300 bg-amber-50 cursor-pointer text-sm">
              <input type="checkbox" id="simulate-race-conflict" class="mt-1 w-4 h-4">
              <span>
                <strong class="text-amber-950">ทดสอบกรณีเจ้าหน้าที่ท่านอื่นเพิ่งจองห้องนี้ตัดหน้า</strong><br>
                <span class="text-amber-900">ติ๊กช่องนี้เพื่อสาธิตให้ลูกค้าเห็นว่าระบบจะยกเลิกการบันทึกและไม่จัดสรรซ้อนทับ</span>
              </span>
            </label>

            <div id="confirm-alloc-error" role="alert" aria-live="assertive" class="hidden p-3 rounded-xl border border-red-300 bg-red-50 text-red-900 text-sm font-medium"></div>
          </div>
        `,
        footerHtml: `
          <button type="button" id="cancel-alloc-modal" class="btn-secondary">ยกเลิก</button>
          <button type="button" id="execute-alloc-btn" class="btn-primary">ยืนยันบันทึกการจัดสรร</button>
        `,
        onMount: () => {
          document.getElementById('cancel-alloc-modal')?.addEventListener('click', closeModal);
          document.getElementById('execute-alloc-btn')?.addEventListener('click', () => {
            const simulateConflict = Boolean(document.getElementById('simulate-race-conflict')?.checked);
            const res = store.confirmAllocation(req.id, unit.id, simulateConflict);
            if (!res.ok) {
              showFieldError(document.getElementById('confirm-alloc-error'), res.reason);
              return;
            }
            closeModal();
            allocLocalState.computedForRequestId = null;
            showToast(`บันทึกการจัดสรร ${req.applicantName} เข้าที่พัก ${unit.id} สำเร็จแล้ว`, 'success');
          });
        }
      });
    });
  });
}
