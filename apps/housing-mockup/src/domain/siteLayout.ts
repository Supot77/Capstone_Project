export interface SiteBuildingDef {
  id: string;
  name: string;
  zone: 'A' | 'B' | 'C' | 'D';
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  rotDeg: number;
  roof: 'hip' | 'gable';
}

export interface SiteSportDef {
  id: string;
  type: 'oval' | 'rect' | 'court' | 'pool';
  name: string;
  x: number;
  z: number;
  w?: number;
  d?: number;
  rx?: number;
  rz?: number;
  rotDeg: number;
  color: number;
}

export interface SiteRoadDef {
  width: number;
  color: number;
  rail?: boolean;
  pts: [number, number][];
}

export interface SiteZoneLabelDef {
  text: string;
  x: number;
  y: number;
  z: number;
  accent: string;
  isContext?: boolean;
}

/**
 * Calibrated from Google Maps satellite screenshot (step_30_shot_1.png):
 *   Scale bar 100 m = 80 px => 1.25 m/px
 *   Cropped 600 × 530 px => 750 × 662.5 m (1 Three.js unit = 1 meter)
 *   Origin (0, 0) = center of cropped satellite texture; +X East, -X West, -Z North, +Z South
 */
export const SITE_WORLD = {
  width: 750,
  depth: 662.5,
  centerLatLng: '8.09771° N, 99.67169° E',
  attribution: 'ภาพถ่ายดาวเทียมอ้างอิง: Google Maps (©2026 AirbusCNES / AirbusMaxar Technologies)',
  satellitePath: 'assets/scg-thungsong-housing-sat.jpg',
  estimatedAreas: {
    coreHousingSqm: 90204,
    coreHousingRai: 56.4,
    housingWithSportsSqm: 219352,
    housingWithSportsRai: 137.1,
    plantMainSqm: 795353,
    plantMainRai: 497.1
  }
} as const;

export const SITE_ZONE_META: Record<
  'A' | 'B' | 'C' | 'D' | 'E' | 'F',
  { shortName: string; color: string; roofColor: number; wallColor: number }
> = {
  A: { shortName: 'A · บ้านแถวแนวโค้ง', color: '#c2410c', roofColor: 0x9b7f6e, wallColor: 0xf1ebe4 },
  B: { shortName: 'B · สโมสร/ส่วนกลาง', color: '#0284c7', roofColor: 0x6d7785, wallColor: 0xf8fafc },
  C: { shortName: 'C · แนวแฟลต/ตึกแถว', color: '#c8102e', roofColor: 0xc9cfd6, wallColor: 0xf3f4f6 },
  D: { shortName: 'D · บ้านเดี่ยวในสวน', color: '#7c2d12', roofColor: 0x8d6452, wallColor: 0xf5efe6 },
  E: { shortName: 'E · สนามกีฬา/เทนนิส', color: '#15803d', roofColor: 0x3f7d4d, wallColor: 0xd1fae5 },
  F: { shortName: 'F · บ่อน้ำ/กันชนสีเขียว', color: '#0d9488', roofColor: 0x2d6a4f, wallColor: 0x3b82f6 }
};

/**
 * Interactive unit footprint mapping onto the real satellite residential layout.
 * All 24 seed units (A-101..105, B-101..105, D1-101..204, D2-101..203) remain
 * mapped 1:1 with live occupancy, allocation, and repair heatmap interactions.
 * NOTE: Unit IDs and assignments are synthetic demo placeholders pending SCG confirmation.
 */
export const INTERACTIVE_HOUSE_SLOTS: Record<
  string,
  { x: number; z: number; w: number; d: number; h: number; rotDeg: number; labelOffsetZ?: number }
> = {
  // Zone A (houses A-101..105) mapped to curved waterfront row houses along north buffer pond
  'A-101': { x: 160, z: -128, w: 30, d: 14, h: 6.2, rotDeg: 5 },
  'A-102': { x: 217, z: -128, w: 30, d: 14, h: 6.2, rotDeg: 14 },
  'A-103': { x: 253, z: -135, w: 28, d: 14, h: 6.2, rotDeg: 3 },
  'A-104': { x: 286, z: -127, w: 28, d: 14, h: 6.2, rotDeg: -16 },
  'A-105': { x: 315, z: -111, w: 26, d: 13, h: 6.2, rotDeg: -24 },

  // Zone B (houses B-101..105) mapped to detached houses under western tree canopy
  'B-101': { x: 48, z: -116, w: 14, d: 15, h: 5.0, rotDeg: -12 },
  'B-102': { x: 54, z: -80, w: 15, d: 16, h: 5.0, rotDeg: -10 },
  'B-103': { x: 72, z: -52, w: 15, d: 16, h: 5.2, rotDeg: -8 },
  'B-104': { x: 52, z: -16, w: 15, d: 15, h: 5.0, rotDeg: -5 },
  'B-105': { x: 44, z: 46, w: 15, d: 15, h: 5.0, rotDeg: -20 }
};

/**
 * Central spine multi-story dorm blocks (D1 & D2) aligned over real linear white-roofed blocks.
 * Rooms are aligned along the north–south spine, facing East (+X) toward the internal road.
 */
export const DORM_BUILDING_SLOTS = {
  D1: {
    anchorX: 110,
    anchorZ: -44,
    rotDeg: 3,
    roomSpanZ: 20.5, // length along building spine per room (4 rooms ≈ 82 m total)
    roomDepthX: 17, // width across spine
    roomHeight: 4.8,
    floor2OffsetY: 5.5
  },
  D2: {
    anchorX: 115,
    anchorZ: 46,
    rotDeg: -4,
    roomSpanZ: 21.5, // length along building spine per room (3 rooms ≈ 64.5 m total)
    roomDepthX: 16,
    roomHeight: 4.8,
    floor2OffsetY: 5.5
  }
} as const;

/** Remaining digitized real-world buildings shown as subtle architectural context */
export const CONTEXT_BUILDINGS: SiteBuildingDef[] = [
  // Remaining Zone A blocks
  { id: 'A-02', name: 'อาคารแถว A-02', zone: 'A', x: 165, z: -88, w: 32, d: 14, h: 6.2, rotDeg: 3, roof: 'hip' },
  { id: 'A-07', name: 'ส่วนเสริม A-07', zone: 'A', x: 162, z: -108, w: 22, d: 9, h: 3.4, rotDeg: 4, roof: 'gable' },
  { id: 'A-08', name: 'อาคารแถว A-08', zone: 'A', x: 175, z: -58, w: 28, d: 12, h: 4.8, rotDeg: 2, roof: 'gable' },

  // Zone B — Clubhouse, courtyard hall, poolside hall & amenities
  { id: 'B-01N', name: 'อาคารคอร์ตกลาง (เหนือ)', zone: 'B', x: 135, z: -278, w: 34, d: 11, h: 7.0, rotDeg: 0, roof: 'hip' },
  { id: 'B-01S', name: 'อาคารคอร์ตกลาง (ใต้)', zone: 'B', x: 135, z: -246, w: 34, d: 11, h: 7.0, rotDeg: 0, roof: 'hip' },
  { id: 'B-01W', name: 'อาคารคอร์ตกลาง (ตะวันตก)', zone: 'B', x: 123, z: -262, w: 10, d: 22, h: 7.0, rotDeg: 0, roof: 'gable' },
  { id: 'B-01E', name: 'อาคารคอร์ตกลาง (ตะวันออก)', zone: 'B', x: 147, z: -262, w: 10, d: 22, h: 7.0, rotDeg: 0, roof: 'gable' },
  { id: 'B-02', name: 'อาคารส่วนกลางเหนือบ่อ', zone: 'B', x: 292, z: -176, w: 46, d: 17, h: 7.2, rotDeg: 0, roof: 'gable' },
  { id: 'B-03', name: 'เรือนรับรองกลาง', zone: 'B', x: 132, z: -182, w: 30, d: 16, h: 6.4, rotDeg: 0, roof: 'hip' },
  { id: 'B-04', name: 'อาคารอเนกประสงค์ริมสระ', zone: 'B', x: -18, z: -98, w: 38, d: 18, h: 6.6, rotDeg: -8, roof: 'gable' },
  { id: 'B-05', name: 'อาคารบริการใกล้สนาม', zone: 'B', x: 24, z: -115, w: 16, d: 12, h: 4.2, rotDeg: 8, roof: 'hip' },
  { id: 'B-06', name: 'อาคารย่อยฝั่งบ่อ', zone: 'B', x: 196, z: -162, w: 14, d: 12, h: 4.4, rotDeg: -25, roof: 'hip' },
  { id: 'B-07', name: 'อาคารข้างสนามฟุตบอล', zone: 'B', x: 242, z: -252, w: 18, d: 12, h: 4.4, rotDeg: 0, roof: 'gable' },

  // Remaining Zone C spine blocks (east side & southern cul-de-sac cluster)
  { id: 'C-E1', name: 'อาคารพักฝั่งตะวันออก C-E1', zone: 'C', x: 134, z: -84, w: 15, d: 28, h: 6.8, rotDeg: 6, roof: 'gable' },
  { id: 'C-E2', name: 'อาคารพักฝั่งตะวันออก C-E2', zone: 'C', x: 137, z: 8, w: 13, d: 24, h: 6.2, rotDeg: 5, roof: 'gable' },
  { id: 'C-E3', name: 'อาคารพักฝั่งตะวันออก C-E3', zone: 'C', x: 132, z: 58, w: 13, d: 26, h: 6.2, rotDeg: -8, roof: 'gable' },
  { id: 'C-E4', name: 'อาคารพักฝั่งตะวันออก C-E4', zone: 'C', x: 124, z: 98, w: 14, d: 34, h: 6.6, rotDeg: -12, roof: 'gable' },
  { id: 'C-E5', name: 'อาคารพักฝั่งตะวันออก C-E5', zone: 'C', x: 114, z: 138, w: 14, d: 32, h: 6.6, rotDeg: -8, roof: 'gable' },
  { id: 'C-S1', name: 'กลุ่มอาคารพักตอนล่าง C-S1', zone: 'C', x: 82, z: 108, w: 15, d: 26, h: 6.0, rotDeg: -22, roof: 'gable' },
  { id: 'C-S2', name: 'กลุ่มอาคารพักตอนล่าง C-S2', zone: 'C', x: 64, z: 136, w: 15, d: 36, h: 6.2, rotDeg: -18, roof: 'gable' },
  { id: 'C-S3', name: 'กลุ่มอาคารพักตอนล่าง C-S3', zone: 'C', x: 90, z: 166, w: 18, d: 28, h: 6.2, rotDeg: 5, roof: 'gable' },
  { id: 'C-S4', name: 'กลุ่มอาคารพักตอนล่าง C-S4', zone: 'C', x: 70, z: 178, w: 14, d: 24, h: 5.8, rotDeg: -10, roof: 'gable' },

  // Remaining Zone D detached cottages (not assigned to B-101..105 slots)
  { id: 'D-02', name: 'บ้านเดี่ยว D-02', zone: 'D', x: 64, z: -108, w: 12, d: 14, h: 4.6, rotDeg: -10, roof: 'hip' },
  { id: 'D-03', name: 'บ้านเดี่ยว D-03', zone: 'D', x: 84, z: -124, w: 14, d: 13, h: 4.8, rotDeg: -4, roof: 'hip' },
  { id: 'D-05', name: 'บ้านเดี่ยว D-05', zone: 'D', x: 74, z: -76, w: 12, d: 14, h: 4.6, rotDeg: 5, roof: 'hip' },
  { id: 'D-07', name: 'บ้านเดี่ยว D-07', zone: 'D', x: 48, z: -42, w: 12, d: 13, h: 4.5, rotDeg: -12, roof: 'hip' },
  { id: 'D-09', name: 'บ้านเดี่ยว D-09', zone: 'D', x: 72, z: -14, w: 13, d: 14, h: 4.6, rotDeg: -4, roof: 'hip' },
  { id: 'D-10', name: 'บ้านเดี่ยว D-10', zone: 'D', x: 64, z: 18, w: 12, d: 14, h: 4.6, rotDeg: -10, roof: 'hip' },
  { id: 'D-12', name: 'บ้านเดี่ยว D-12', zone: 'D', x: 60, z: 74, w: 14, d: 13, h: 4.6, rotDeg: -15, roof: 'hip' },
  { id: 'D-13', name: 'บ้านเดี่ยว D-13', zone: 'D', x: 26, z: 88, w: 14, d: 14, h: 4.6, rotDeg: 15, roof: 'hip' },
  { id: 'D-14', name: 'บ้านเดี่ยว D-14', zone: 'D', x: 38, z: 114, w: 13, d: 13, h: 4.5, rotDeg: -12, roof: 'hip' },
  { id: 'D-15', name: 'บ้านเดี่ยว D-15', zone: 'D', x: 18, z: 138, w: 12, d: 12, h: 4.4, rotDeg: -15, roof: 'hip' },
  { id: 'D-16', name: 'บ้านเดี่ยว D-16', zone: 'D', x: 26, z: 178, w: 14, d: 14, h: 4.6, rotDeg: 15, roof: 'hip' },
  { id: 'D-17', name: 'บ้านเดี่ยว D-17', zone: 'D', x: 36, z: 206, w: 15, d: 13, h: 4.6, rotDeg: -12, roof: 'hip' },
  { id: 'D-E1', name: 'บ้านพักตะวันออก D-E1', zone: 'D', x: 158, z: -32, w: 14, d: 12, h: 4.6, rotDeg: 4, roof: 'hip' },
  { id: 'D-E2', name: 'บ้านพักตะวันออก D-E2', zone: 'D', x: 166, z: 0, w: 14, d: 12, h: 4.6, rotDeg: 0, roof: 'hip' },
  { id: 'D-E3', name: 'บ้านพักตะวันออก D-E3', zone: 'D', x: 158, z: 36, w: 14, d: 12, h: 4.6, rotDeg: -5, roof: 'hip' }
];

export const SITE_SPORTS: SiteSportDef[] = [
  { id: 'oval', type: 'oval', name: 'สนามกีฬา SCG ทุ่งสง', x: -40, z: -245, rx: 52, rz: 92, rotDeg: 24, color: 0x4d9b56 },
  { id: 'pitch-ne', type: 'rect', name: 'สนามหญ้าอเนกประสงค์', x: 265, z: -295, w: 115, d: 62, rotDeg: 0, color: 0x5aa864 },
  { id: 'tennis-1', type: 'court', name: 'คอร์ตเทนนิส (3 คอร์ต)', x: -150, z: -138, w: 48, d: 32, rotDeg: -16, color: 0x2e7d6f },
  { id: 'tennis-2', type: 'court', name: 'ลานกีฬาฝั่งตะวันออก', x: -100, z: -124, w: 42, d: 28, rotDeg: -16, color: 0x8f9a9e },
  { id: 'court-n', type: 'court', name: 'สนามซ้อมย่อย', x: -125, z: -172, w: 26, d: 18, rotDeg: -16, color: 0x718096 },
  { id: 'pool', type: 'pool', name: 'สระว่ายน้ำกลางแจ้ง', x: -54, z: -114, w: 14, d: 26, rotDeg: 8, color: 0x22b8cf }
];

export const SITE_PONDS: [number, number][][] = [
  [
    [272, -158],
    [375, -158],
    [375, -118],
    [335, -124],
    [295, -140],
    [260, -148]
  ],
  [
    [24, -182],
    [62, -186],
    [116, -270],
    [82, -282],
    [38, -222]
  ]
];

export const SITE_ROADS: SiteRoadDef[] = [
  // Internal North-South spine road (just east of D1 & D2)
  {
    width: 7.5,
    color: 0xcbd5e1,
    pts: [
      [124, -162],
      [123, -95],
      [125, -25],
      [126, 35],
      [115, 90],
      [100, 145],
      [82, 195]
    ]
  },
  // Waterfront lane along Zone A
  {
    width: 6.5,
    color: 0xcbd5e1,
    pts: [
      [123, -145],
      [175, -144],
      [225, -148],
      [262, -152],
      [302, -142],
      [335, -126]
    ]
  },
  // Pool / Clubhouse / Sports lane
  {
    width: 6.5,
    color: 0xcbd5e1,
    pts: [
      [123, -145],
      [70, -138],
      [25, -130],
      [-25, -128],
      [-78, -140],
      [-125, -190],
      [-148, -245]
    ]
  },
  // North entry road
  {
    width: 6,
    color: 0xcbd5e1,
    pts: [
      [196, -330],
      [198, -245],
      [202, -185],
      [196, -146]
    ]
  },
  // Lower loop
  {
    width: 5,
    color: 0xcbd5e1,
    pts: [
      [115, 90],
      [82, 95],
      [58, 125],
      [46, 162],
      [62, 195]
    ]
  },
  // External Hwy 403
  {
    width: 16,
    color: 0x94a3b8,
    pts: [
      [-255, -331],
      [-285, -140],
      [-318, 60],
      [-358, 331]
    ]
  },
  // External Railway corridor
  {
    width: 9,
    color: 0x78716c,
    rail: true,
    pts: [
      [-196, -331],
      [-228, -140],
      [-264, 60],
      [-302, 331]
    ]
  }
];

export const SITE_BOUNDARY_RING: [number, number][] = [
  [-42, -162],
  [122, -160],
  [186, -148],
  [336, -128],
  [332, -82],
  [198, -46],
  [172, 72],
  [132, 210],
  [24, 216],
  [-2, 92],
  [-26, -44],
  [-42, -162]
];

export const SITE_ZONE_LABELS: SiteZoneLabelDef[] = [
  { text: 'โซน A · บ้านแถวริมน้ำ', x: 242, y: 29, z: -102, accent: '#c2410c' },
  { text: 'โซน B · บ้านเดี่ยวในสวน', x: 24, y: 18, z: -24, accent: '#7c2d12' },
  { text: 'หอพัก 1 (2 ชั้น)', x: 92, y: 26, z: -48, accent: '#0f172a' },
  { text: 'หอพัก 2 (2 ชั้น)', x: 98, y: 26, z: 46, accent: '#0f172a' },
  { text: 'สโมสร / ส่วนกลาง', x: 135, y: 16, z: -258, accent: '#0284c7' },
  { text: 'สนามกีฬา SCG ทุ่งสง', x: -40, y: 14, z: -245, accent: '#15803d' },
  { text: 'คอร์ตเทนนิส / สระว่ายน้ำ', x: -120, y: 13, z: -128, accent: '#15803d' },
  { text: 'บ่อน้ำกันชนฝั่งเหนือ', x: 325, y: 12, z: -148, accent: '#0d9488' },
  { text: '↑ เขตโรงงาน SCG ทุ่งสง', x: 205, y: 14, z: -312, accent: '#1e293b', isContext: true },
  { text: 'ทล.403 / รถไฟ (ที่วัง)', x: -248, y: 14, z: -82, accent: '#1e293b', isContext: true },
  { text: '↓ วัดชายคลอง (นอกโซน)', x: -45, y: 12, z: 238, accent: '#1e293b', isContext: true }
];

export const SITE_TREE_CLUSTERS = [
  { cx: -80, cz: 20, rx: 95, rz: 95, n: 85 },
  { cx: -45, cz: 125, rx: 75, rz: 75, n: 50 },
  { cx: 275, cz: 10, rx: 85, rz: 95, n: 80 },
  { cx: 255, cz: 145, rx: 95, rz: 75, n: 65 },
  { cx: 65, cz: -150, rx: 45, rz: 22, n: 18 },
  { cx: 215, cz: -75, rx: 36, rz: 28, n: 20 },
  { cx: 215, cz: -205, rx: 40, rz: 30, n: 22 },
  { cx: -135, cz: -235, rx: 36, rz: 45, n: 22 },
  { cx: 15, cz: -175, rx: 22, rz: 18, n: 12 },
  { cx: 178, cz: 105, rx: 28, rz: 60, n: 24 },
  { cx: 330, cz: -210, rx: 36, rz: 30, n: 18 }
] as const;
