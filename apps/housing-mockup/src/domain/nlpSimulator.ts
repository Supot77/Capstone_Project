import type { RepairUrgency } from './types';

export interface RepairPreset {
  id: string;
  label: string;
  text: string;
}

export interface ExtractedRepairFields {
  category: string;
  locationInUnit: string;
  urgency: RepairUrgency;
  summary: string;
  maskedText: string;
  maskedCount: number;
}

export const REPAIR_CATEGORIES = [
  'ไฟฟ้า',
  'แก๊สและเชื้อเพลิง',
  'ประปา',
  'เครื่องปรับอากาศ',
  'โครงสร้าง/ประตูหน้าต่าง',
  'อื่นๆ'
] as const;

export const REPAIR_LOCATIONS = [
  'ห้องน้ำ',
  'ห้องครัว',
  'ห้องนอน',
  'ระเบียง/บริเวณรอบบ้าน',
  'ประตู/หน้าต่าง',
  'ห้องพักทั่วไป'
] as const;

export const REPAIR_PRESETS: RepairPreset[] = [
  {
    id: 'preset-electric',
    label: 'ตัวอย่าง 1: ปลั๊กไฟแลบ/กลิ่นไหม้ (อันตราย)',
    text: 'ปลั๊กไฟในห้องน้ำห้อง D1-203 มีกลิ่นไหม้กับไฟแลบเมื่อกี้เลยครับ กลัวไฟช็อตมาก ติดต่อ นายสมชาย ใจดี 089-111-2222'
  },
  {
    id: 'preset-gas',
    label: 'ตัวอย่าง 2: ได้กลิ่นแก๊สรั่ว (อันตราย)',
    text: 'ได้กลิ่นแก๊สรั่วซึมตรงหัวเตาห้องครัวหลังบ้าน A-102 ตอนเปิดวาล์วค่ะ รหัสพนักงาน SCG-TS-1108'
  },
  {
    id: 'preset-ac',
    label: 'ตัวอย่าง 3: แอร์ไม่เย็น น้ำหยด (ด่วน)',
    text: 'แอร์ห้องนอนไม่เย็นเลยครับ มีน้ำหยดลงเตียงตั้งแต่เมื่อคืน รบกวนเข้ามาเช็กให้หน่อย'
  },
  {
    id: 'preset-plumbing',
    label: 'ตัวอย่าง 4: ก๊อกน้ำหยดซึม (ปกติ)',
    text: 'ก๊อกอ่างล้างหน้าในห้องน้ำมีน้ำหยดซึมเบาๆ ตลอดเวลา ยังใช้งานได้อยู่ครับ'
  }
];

export function maskThaiPii(rawText: string): { maskedText: string; maskedCount: number } {
  let maskedText = String(rawText || '');
  let maskedCount = 0;

  const phoneRegex = /(?:\+66|0)\d{1,2}[-\s]?\d{3}[-\s]?\d{3,4}/g;
  maskedText = maskedText.replace(phoneRegex, () => {
    maskedCount += 1;
    return '[เบอร์โทรศัพท์]';
  });

  const empRegex = /SCG-[A-Z]{2}-\d{3,6}/gi;
  maskedText = maskedText.replace(empRegex, () => {
    maskedCount += 1;
    return '[รหัสพนักงาน]';
  });

  const nameRegex = /(?:คุณ|นาย|นางสาว|นาง)\s*[ก-๙]+(?:\s+[ก-๙]+)?/g;
  maskedText = maskedText.replace(nameRegex, () => {
    maskedCount += 1;
    return '[ชื่อพนักงาน]';
  });

  return { maskedText: maskedText.trim(), maskedCount };
}

export function extractRepairFields(rawText: string): ExtractedRepairFields {
  const { maskedText, maskedCount } = maskThaiPii(rawText);
  const lower = maskedText.toLowerCase();

  let category = 'อื่นๆ';
  if (/แก๊ส|ก๊าซ|หัวเตา|ถังแก๊ส/.test(lower)) {
    category = 'แก๊สและเชื้อเพลิง';
  } else if (/ปลั๊ก|ไฟแลบ|ประกายไฟ|ไฟช็อต|ไฟดูด|ไฟรั่ว|เบรกเกอร์|สวิตช์|หลอดไฟ|สายไฟ|ไฟดับ/.test(lower)) {
    category = 'ไฟฟ้า';
  } else if (/แอร์|เครื่องปรับอากาศ|คอมเพรสเซอร์/.test(lower)) {
    category = 'เครื่องปรับอากาศ';
  } else if (/ก๊อก|ท่อ|ซิงค์|อ่าง|ชักโครก|ส้วม|น้ำรั่ว|น้ำซึม|น้ำท่วม|ปั๊มน้ำ|ฝักบัว/.test(lower)) {
    category = 'ประปา';
  } else if (/ประตู|กลอน|หน้าต่าง|หลังคา|ฝ้า|เพดาน|กระเบื้อง|ผนัง/.test(lower)) {
    category = 'โครงสร้าง/ประตูหน้าต่าง';
  }

  let locationInUnit = 'ห้องพักทั่วไป';
  if (/ห้องน้ำ|อ่างล้างหน้า|ชักโครก|ฝักบัว/.test(lower)) {
    locationInUnit = 'ห้องน้ำ';
  } else if (/ห้องครัว|ครัว|ซิงค์|หัวเตา|เตาแก๊ส/.test(lower)) {
    locationInUnit = 'ห้องครัว';
  } else if (/ห้องนอน|หัวเตียง|เตียง/.test(lower)) {
    locationInUnit = 'ห้องนอน';
  } else if (/ระเบียง|หลังบ้าน|หน้าบ้าน/.test(lower)) {
    locationInUnit = 'ระเบียง/บริเวณรอบบ้าน';
  } else if (/ประตู|กลอน|หน้าต่าง/.test(lower)) {
    locationInUnit = 'ประตู/หน้าต่าง';
  }

  let urgency: RepairUrgency = 'NORMAL';
  if (/ไฟแลบ|ประกายไฟ|ไฟช็อต|ไฟดูด|ไฟรั่ว|กลิ่นไหม้|ควัน|แก๊สรั่ว|ก๊าซรั่ว|ได้กลิ่นแก๊ส|ฝ้าถล่ม|งู|สัตว์มีพิษ/.test(lower)) {
    urgency = 'HAZARDOUS';
  } else if (/รั่ว|นอง|ท่วม|ไม่เย็น|ดับทั้งห้อง|ตัดบ่อย|ล็อกไม่ได้|ตัน/.test(lower)) {
    urgency = 'URGENT';
  }

  let summary = maskedText
    .replace(/\[ชื่อพนักงาน\]|\[เบอร์โทรศัพท์\]|\[รหัสพนักงาน\]/g, '')
    .replace(/ครับ|ค่ะ|นะคะ|นะค่ะ|เลยครับ|เลยค่ะ|รบกวนช่วยดูให้หน่อย|รบกวนส่งช่างด่วน|ติดต่อ/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (summary.length > 96) {
    summary = `${summary.slice(0, 93).trim()}...`;
  }
  if (!summary) {
    summary = `${category} บริเวณ${locationInUnit}`;
  }

  return {
    category,
    locationInUnit,
    urgency,
    summary,
    maskedText,
    maskedCount
  };
}
