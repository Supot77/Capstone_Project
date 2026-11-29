import type {
  ExitType,
  HousingRequestStatus,
  HousingRequestType,
  MaintenanceStatus,
  NotificationChannel,
  OccupancyStatus,
  PositionLevel,
  RepairStatus,
  RepairUrgency,
  ShiftType
} from './types';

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

export const POSITION_LABELS: Record<PositionLevel, string> = {
  OPERATOR: 'พนักงานปฏิบัติการ',
  SUPERVISOR: 'หัวหน้างาน',
  ENGINEER: 'วิศวกร / เจ้าหน้าที่อาวุโส'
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

export const HOUSING_REQ_TYPE_META: Record<HousingRequestType, { label: string; badgeClass: string }> = {
  NEW: { label: 'ขอเข้าพักใหม่', badgeClass: 'bg-red-50 text-[#991b1b] border-red-200' },
  TRANSFER: { label: 'ขอย้ายห้อง / เปลี่ยนบ้านพัก', badgeClass: 'bg-violet-50 text-violet-900 border-violet-200' },
  RENEWAL: { label: 'ยืนยันการพักต่อประจำปี', badgeClass: 'bg-sky-50 text-sky-900 border-sky-200' }
};

export const HOUSING_REQ_STATUS_META: Record<HousingRequestStatus, { label: string; badgeClass: string }> = {
  PENDING_REVIEW: { label: 'รอตรวจสิทธิ์', badgeClass: 'bg-amber-100 text-amber-950 border-amber-300' },
  IN_ALLOCATION_QUEUE: { label: 'เข้าคิวจัดสรร', badgeClass: 'bg-slate-800 text-white border-slate-800' },
  APPROVED: { label: 'อนุมัติแล้ว', badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300' },
  REJECTED: { label: 'ไม่อนุมัติ', badgeClass: 'bg-orange-100 text-orange-950 border-orange-300' }
};

export const EXIT_TYPE_LABELS: Record<ExitType, string> = {
  MOVE_OUT: 'แจ้งย้ายออกเอง',
  TERMINATION: 'ยกเลิกสิทธิ์พัก / พ้นสภาพพนักงาน'
};

export const NOTIFICATION_CHANNEL_META: Record<NotificationChannel, { label: string; badgeClass: string }> = {
  IN_APP: {
    label: 'แจ้งเตือนในระบบ',
    badgeClass: 'bg-slate-100 text-slate-800 border-slate-300'
  },
  IN_APP_AND_EMAIL: {
    label: 'แจ้งในระบบ + ส่งอีเมลกลาง',
    badgeClass: 'bg-red-50 text-[#991b1b] border-red-200'
  },
  IN_APP_CONFIRM_SCG: {
    label: 'แจ้งในระบบ (รอยืนยันส่งอีเมลเพิ่ม)',
    badgeClass: 'bg-amber-50 text-amber-950 border-amber-300'
  }
};
