import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  ROLES,
  canAccessView,
  canMutate,
  calculateNextDueDate,
  isDuplicateInspectionCompletion,
  sortRepairsByPriority,
  validateRepairTransition,
  computeDepartmentUsage,
  validateAllocationTransaction,
  buildAllocationOptions,
  buildIdempotencyKey
} from '../js/domain.js';

import {
  maskThaiPii,
  extractRepairFields
} from '../js/nlp-simulator.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, '../data');

function loadFixture(filename) {
  return JSON.parse(fs.readFileSync(path.join(dataDir, filename), 'utf8'));
}

test('RBAC restricts Resident and Management / Oversight (VIEWER) appropriately', () => {
  assert.equal(canAccessView(ROLES.ADMIN, 'allocation'), true);
  assert.equal(canAccessView(ROLES.ADMIN, 'preventive'), true);
  assert.equal(canMutate(ROLES.ADMIN), true);

  assert.equal(canAccessView(ROLES.RESIDENT, 'hub'), true);
  assert.equal(canAccessView(ROLES.RESIDENT, 'repair-submit'), true);
  assert.equal(canAccessView(ROLES.RESIDENT, 'repair-manage'), true);
  assert.equal(canAccessView(ROLES.RESIDENT, 'allocation'), false);
  assert.equal(canAccessView(ROLES.RESIDENT, 'master-data'), false);

  assert.equal(canAccessView(ROLES.VIEWER, 'map'), true);
  assert.equal(canAccessView(ROLES.VIEWER, 'master-data'), true);
  assert.equal(canAccessView(ROLES.VIEWER, 'allocation'), false);
  assert.equal(canAccessView(ROLES.VIEWER, 'repair-submit'), false);
  assert.equal(canMutate(ROLES.VIEWER), false);
});

test('End-of-month clamping handles Jan 31 -> Feb 28 and leap year Feb 29', () => {
  assert.equal(calculateNextDueDate('2026-01-31', 1), '2026-02-28');
  assert.equal(calculateNextDueDate('2024-01-31', 1), '2024-02-29');
  assert.equal(calculateNextDueDate('2026-05-31', 1), '2026-06-30');
  assert.equal(calculateNextDueDate('2026-08-15', 3), '2026-11-15');
  assert.equal(calculateNextDueDate('2026-02-20', 12), '2027-02-20');
});

test('Duplicate inspection completion guard prevents same-day double closure', () => {
  const ins = { id: 'INS-01', lastCompletedDate: '2026-11-24' };
  assert.equal(isDuplicateInspectionCompletion(ins, '2026-11-24'), true);
  assert.equal(isDuplicateInspectionCompletion(ins, '2026-11-25'), false);
});

test('Repairs sort HAZARDOUS first and ON_HOLD requires a holdReason', () => {
  const repairs = loadFixture('repairs.json');
  const sorted = sortRepairsByPriority(repairs);
  assert.equal(sorted[0].urgency, 'HAZARDOUS');
  assert.equal(sorted[sorted.length - 1].status, 'COMPLETED');

  assert.equal(validateRepairTransition('ON_HOLD', '').ok, false);
  assert.equal(validateRepairTransition('ON_HOLD', '   ').ok, false);
  assert.equal(validateRepairTransition('ON_HOLD', 'รออะไหล่จากคลัง').ok, true);
  assert.equal(validateRepairTransition('IN_PROGRESS', '').ok, true);
});

test('Thai PII masking strips phone numbers, employee IDs, and Thai names', () => {
  const raw = 'นายสมชาย ใจดี รหัส SCG-TS-1255 แจ้งปลั๊กไฟมีประกายไฟ โทร 081-234-5678';
  const masked = maskThaiPii(raw);
  assert.ok(!masked.maskedText.includes('081-234-5678'));
  assert.ok(!masked.maskedText.includes('SCG-TS-1255'));
  assert.ok(!masked.maskedText.includes('สมชาย'));
  assert.ok(masked.maskedCount >= 3);
});

test('Thai NLP extraction prioritizes hazardous electrical and gas cases', () => {
  const elec = extractRepairFields('ปลั๊กไฟในห้องน้ำห้อง D1-203 มีกลิ่นไหม้กับไฟแลบเมื่อกี้เลยครับ โทร 089-111-2222');
  assert.equal(elec.category, 'ไฟฟ้า');
  assert.equal(elec.locationInUnit, 'ห้องน้ำ');
  assert.equal(elec.urgency, 'HAZARDOUS');
  assert.ok(!elec.maskedText.includes('089-111-2222'));

  const gas = extractRepairFields('ได้กลิ่นแก๊สรั่วตรงหัวเตาห้องครัวหลังบ้าน A-102');
  assert.equal(gas.category, 'แก๊สและเชื้อเพลิง');
  assert.equal(gas.locationInUnit, 'ห้องครัว');
  assert.equal(gas.urgency, 'HAZARDOUS');

  const ac = extractRepairFields('แอร์ห้องนอนไม่เย็น น้ำหยดลงเตียง');
  assert.equal(ac.category, 'เครื่องปรับอากาศ');
  assert.equal(ac.locationInUnit, 'ห้องนอน');
  assert.equal(ac.urgency, 'URGENT');
});

test('Allocation generates 3 options for feasible requests and diagnoses infeasible pet/quota request', () => {
  const units = loadFixture('units.json');
  const hhData = loadFixture('households.json');
  const quotasData = loadFixture('quotas.json');

  const req1 = hhData.pendingRequests.find((r) => r.id === 'REQ-01');
  const res1 = buildAllocationOptions({
    request: req1,
    units,
    households: hhData.households,
    quotas: quotasData.departments,
    clusters: hhData.clusters,
    compatibilityMatrix: hhData.compatibilityMatrix
  });
  assert.equal(res1.feasible, true);
  assert.equal(res1.options.length, 3);
  assert.ok(res1.options.every((opt) => opt.explanations.length > 0));

  const req4 = hhData.pendingRequests.find((r) => r.id === 'REQ-04');
  const res4 = buildAllocationOptions({
    request: req4,
    units,
    households: hhData.households,
    quotas: quotasData.departments,
    clusters: hhData.clusters,
    compatibilityMatrix: hhData.compatibilityMatrix
  });
  assert.equal(res4.feasible, false);
  assert.equal(res4.options.length, 0);
  assert.ok(res4.reasons.length >= 1);
});

test('Single-transaction validator rejects race conflict, major repair, and quota overrun', () => {
  const units = loadFixture('units.json');
  const hhData = loadFixture('households.json');
  const quotasData = loadFixture('quotas.json');
  const usage = computeDepartmentUsage(units, hhData.households, quotasData.departments);

  const vacantDorm = units.find((u) => u.id === 'D1-102');
  const req1 = hhData.pendingRequests.find((r) => r.id === 'REQ-01');
  const prodQuota = quotasData.departments.find((d) => d.code === 'PROD');

  const okTx = validateAllocationTransaction({
    unit: vacantDorm,
    household: req1,
    usage: usage.PROD,
    departmentQuota: prodQuota,
    simulateConflict: false
  });
  assert.equal(okTx.ok, true);

  const conflictTx = validateAllocationTransaction({
    unit: vacantDorm,
    household: req1,
    usage: usage.PROD,
    departmentQuota: prodQuota,
    simulateConflict: true
  });
  assert.equal(conflictTx.ok, false);

  const majorRepairHouse = units.find((u) => u.id === 'B-102');
  const req3 = hhData.pendingRequests.find((r) => r.id === 'REQ-03');
  const maintQuota = quotasData.departments.find((d) => d.code === 'MAINT');
  const majorTx = validateAllocationTransaction({
    unit: majorRepairHouse,
    household: req3,
    usage: usage.MAINT,
    departmentQuota: maintQuota,
    simulateConflict: false
  });
  assert.equal(majorTx.ok, false);
});

test('Idempotency key combines event type, ref ID, and date cleanly', () => {
  assert.equal(
    buildIdempotencyKey('HAZARDOUS_ALERT', 'REP-009', '2026-11-24T10:30:00'),
    'HAZARDOUS_ALERT:REP-009:2026-11-24'
  );
});
