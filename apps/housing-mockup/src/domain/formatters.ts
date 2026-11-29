import type { MaintenanceStatus, OccupancyStatus, RepairStatus, RepairUrgency, ShiftType } from './types';

const THAI_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const THAI_FULL_MONTHS = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม'
];

export function formatThaiDate(isoStr?: string): string {
  if (!isoStr) return '-';
  const datePart = String(isoStr).slice(0, 10);
  const [y, m, d] = datePart.split('-').map(Number);
  if (!y || !m || !d) return isoStr;
  return `${d} ${THAI_MONTHS[m - 1] || m} ${y + 543}`;
}

export function formatThaiFullDate(isoStr?: string): string {
  if (!isoStr) return '-';
  const datePart = String(isoStr).slice(0, 10);
  const [y, m, d] = datePart.split('-').map(Number);
  if (!y || !m || !d) return isoStr;
  return `${d} ${THAI_FULL_MONTHS[m - 1] || m} ${y + 543}`;
}

export function formatThaiDateTime(isoStr?: string): string {
  if (!isoStr) return '-';
  const dateLabel = formatThaiDate(isoStr);
  const timePart = String(isoStr).includes('T') ? String(isoStr).split('T')[1].slice(0, 5) : '';
  return timePart ? `${dateLabel} เวลา ${timePart} น.` : dateLabel;
}

export const SHIFT_LABELS: Record<ShiftType, string> = {
  DAY: 'กะเช้า (08:00–17:00 น.)',
  NIGHT: 'กะดึก (พักผ่อนกลางวัน)',
  ROTATING: 'กะหมุนเวียน'
};

export const DEPT_LABELS: Record<string, string> = {
  PROD: 'ฝ่ายผลิต',
  MAINT: 'ฝ่ายซ่อมบำรุง',
  QC: 'ฝ่ายควบคุมคุณภาพ',
  LOG: 'ฝ่ายจัดส่งและคลังสินค้า'
};

export const OCCUPANCY_META: Record<OccupancyStatus, { label: string; badgeClass: string }> = {
  VACANT: { label: 'ว่างพร้อมอยู่', badgeClass: 'badge-vacant' },
  OCCUPIED: { label: 'มีผู้พัก', badgeClass: 'badge-occupied' },
  RESERVED: { label: 'จองรอเข้าพัก', badgeClass: 'badge-reserved' }
};

export const MAINTENANCE_META: Record<MaintenanceStatus, { label: string; badgeClass: string; dotClass: string }> = {
  NORMAL: { label: 'สภาพปกติ', badgeClass: 'badge-maint-normal', dotClass: 'dot-normal' },
  MINOR_REPAIR: { label: 'ซ่อมทั่วไป (อยู่ได้ปกติ)', badgeClass: 'badge-maint-minor', dotClass: 'dot-minor' },
  URGENT: { label: 'มีงานซ่อมด่วน', badgeClass: 'badge-maint-urgent', dotClass: 'dot-urgent' },
  HAZARDOUS: { label: 'อันตรายเร่งด่วน', badgeClass: 'badge-maint-hazard', dotClass: 'dot-hazard' },
  MAJOR_REPAIR: { label: 'ชำรุดหนัก (งดจัดสรร)', badgeClass: 'badge-maint-major', dotClass: 'dot-major' }
};

export const URGENCY_META: Record<RepairUrgency, { label: string; badgeClass: string }> = {
  HAZARDOUS: { label: 'อันตรายเร่งด่วน', badgeClass: 'badge-maint-hazard' },
  URGENT: { label: 'ด่วน', badgeClass: 'badge-maint-urgent' },
  NORMAL: { label: 'ปกติ', badgeClass: 'badge-maint-minor' }
};

export const REPAIR_STATUS_META: Record<RepairStatus, { label: string; badgeClass: string }> = {
  RECEIVED: { label: 'รับเรื่อง', badgeClass: 'bg-slate-100 text-slate-800 border-slate-300' },
  IN_PROGRESS: { label: 'กำลังดำเนินการ', badgeClass: 'bg-slate-800 text-white border-slate-800' },
  ON_HOLD: { label: 'รอดำเนินการ', badgeClass: 'bg-amber-100 text-amber-950 border-amber-300' },
  COMPLETED: { label: 'เสร็จสิ้น', badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300' }
};
