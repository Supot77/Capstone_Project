import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Box, Compass, Maximize2, RotateCcw } from 'lucide-react';
import type { Household, HousingUnit, UnitRepairFrequencyStat } from '../domain/types';
import { HEATMAP_TIERS } from '../domain/housingRules';
import { DEPT_LABELS, MAINTENANCE_META, OCCUPANCY_META } from '../domain/formatters';
import {
  CONTEXT_BUILDINGS,
  DORM_BUILDING_SLOTS,
  INTERACTIVE_HOUSE_SLOTS,
  SITE_BOUNDARY_RING,
  SITE_PONDS,
  SITE_ROADS,
  SITE_SPORTS,
  SITE_TREE_CLUSTERS,
  SITE_WORLD,
  SITE_ZONE_LABELS,
  SITE_ZONE_META
} from '../domain/siteLayout';

export type FloorCameraPreset = 'ALL' | 'HOUSE' | 'D1_F2' | 'D1_F1' | 'D2_F2' | 'D2_F1';
export type MapLayerMode = 'STATUS' | 'HEATMAP' | 'DEPARTMENT' | 'COST' | 'CONTEXT';

export interface UnitCost3DSummary {
  estimatedTotal: number;
  actualTotal: number;
  jrPendingCount: number;
  jrApprovedCount: number;
}

export interface UnitAlertBeacon {
  label: string;
  colorHex: string;
  severity: 'critical' | 'warning' | 'approval';
}

export interface SiteHudState {
  azimuthDeg: number;
  scaleMeters: number;
  scalePx: number;
}

export interface VillageMap3DHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  topDown: () => void;
  focusSelected: (unitIdOverride?: string) => void;
  resetView: () => void;
}

interface VillageMap3DProps {
  units: HousingUnit[];
  householdsByUnit: Map<string, Household>;
  occupantsByUnit?: Map<string, Household[]>;
  matchedUnitIds: Set<string>;
  selectedUnitId: string | null;
  highlightUnitId?: string | null;
  candidateUnitIds?: Set<string>;
  cameraPreset: FloorCameraPreset;
  readOnly?: boolean;
  showResidentNames?: boolean;
  layerMode?: MapLayerMode;
  heatmapStatsByUnit?: Record<string, UnitRepairFrequencyStat>;
  costByUnit?: Record<string, UnitCost3DSummary>;
  alertBeaconsByUnit?: Record<string, UnitAlertBeacon>;
  explodedFloors?: boolean;
  smartLodLabels?: boolean;
  fullViewport?: boolean;
  showEmbeddedControls?: boolean;
  sidePanelOffset?: boolean;
  satelliteOpacity?: number;
  showTrees?: boolean;
  showContextBuildings?: boolean;
  showBoundaryGrid?: boolean;
  showZoneLabels?: boolean;
  onHudUpdate?: (hud: SiteHudState) => void;
  onSelectUnit: (unitId: string) => void;
  onFallback2D?: () => void;
}

interface Unit3DPos {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rotDeg: number;
  isHouse: boolean;
  isRowHouse: boolean;
}

/** Tight SE-elevated aerial presets focused on the 56.4-rai core housing zone so houses & dorms are prominent on first sight */
const CAMERA_PRESETS: Record<
  FloorCameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  ALL: { pos: [246, 202, 224], target: [122, 0, -44] },
  HOUSE: { pos: [215, 192, 178], target: [158, 0, -68] },
  D1_F2: { pos: [204, 62, -48], target: [110, 8, -44] },
  D1_F1: { pos: [216, 46, -54], target: [110, 3, -44] },
  D2_F2: { pos: [204, 60, 48], target: [115, 8, 46] },
  D2_F1: { pos: [214, 42, 46], target: [115, 3, 46] }
};

export const DEPT_3D_PALETTE: Record<string, { body: number; roof: number; border: string; label: string }> = {
  PROD: { body: 0xdbeafe, roof: 0x1d4ed8, border: '#1d4ed8', label: 'ฝ่ายผลิต' },
  ENG: { body: 0xccfbf1, roof: 0x0f766e, border: '#0f766e', label: 'ฝ่ายวิศวกรรม' },
  MAINT: { body: 0xfef3c7, roof: 0xd97706, border: '#d97706', label: 'ฝ่ายซ่อมบำรุง' },
  SUPPORT: { body: 0xf3e8ff, roof: 0x7c3aed, border: '#7c3aed', label: 'ฝ่ายสนับสนุน' }
};

function getDepartmentPalette(u: HousingUnit, hh?: Household): { body: number; roof: number; border: string } {
  if (u.maintenanceStatus === 'MAJOR_REPAIR') {
    return { body: 0xfee2e2, roof: 0xc8102e, border: '#c8102e' };
  }
  if (!hh) {
    return u.occupancyStatus === 'RESERVED'
      ? { body: 0xede9fe, roof: 0x6d28d9, border: '#6d28d9' }
      : { body: 0xf1f5f9, roof: 0x15803d, border: '#15803d' };
  }
  const p = DEPT_3D_PALETTE[hh.originDepartment];
  return p ? { body: p.body, roof: p.roof, border: p.border } : { body: 0xe2e8f0, roof: 0x475569, border: '#475569' };
}

function getCostPalette(cost?: UnitCost3DSummary): { body: number; roof: number; border: string; tierLabel: string } {
  const spend = Math.max(cost?.actualTotal ?? 0, cost?.estimatedTotal ?? 0);
  if ((cost?.jrPendingCount ?? 0) > 0 || spend >= 30000) {
    return { body: 0xfee2e2, roof: 0xc8102e, border: '#c8102e', tierLabel: 'สูง / ใบ JR' };
  }
  if (spend >= 12000) {
    return { body: 0xfef3c7, roof: 0xd97706, border: '#d97706', tierLabel: 'ปานกลาง' };
  }
  if (spend > 0) {
    return { body: 0xdcfce7, roof: 0x059669, border: '#059669', tierLabel: 'ต่ำ' };
  }
  return { body: 0xf1f5f9, roof: 0x64748b, border: '#64748b', tierLabel: 'ยังไม่มี' };
}

function getContextPalette(u: HousingUnit, occs: Household[]): { body: number; roof: number; border: string; sub: string } {
  if (occs.length === 0) {
    return { body: 0xf1f5f9, roof: 0x94a3b8, border: '#94a3b8', sub: u.occupancyStatus === 'VACANT' ? 'ว่าง' : 'จอง' };
  }
  const hasKids = occs.some((o) => o.hasYoungChildren);
  const hasPets = occs.some((o) => o.hasPets);
  if (hasKids && hasPets) {
    return { body: 0xe0f2fe, roof: 0x0284c7, border: '#0284c7', sub: 'เด็กเล็ก+สัตว์เลี้ยง' };
  }
  if (hasKids) {
    return { body: 0xfef3c7, roof: 0xd97706, border: '#d97706', sub: 'ครอบครัวเด็กเล็ก' };
  }
  if (hasPets) {
    return { body: 0xd1fae5, roof: 0x059669, border: '#059669', sub: 'เลี้ยงสัตว์เลี้ยง' };
  }
  return { body: 0xf1f5f9, roof: 0x64748b, border: '#64748b', sub: 'ครัวเรือนทั่วไป' };
}

/** Soft elliptical alpha-fade mask so the satellite plane blends smoothly into the park terrain with no harsh rectangular edge */
function createRadialFadeAlphaMap(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.28, size / 2, size / 2, size * 0.49);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.76, '#ffffff');
  grad.addColorStop(0.92, '#777777');
  grad.addColorStop(1, '#000000');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function makeBeaconPillTexture(text: string, bgHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 280;
  canvas.height = 76;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.beginPath();
  ctx.roundRect(8, 8, canvas.width - 16, canvas.height - 16, 30);
  ctx.fillStyle = bgHex;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 26px "Noto Sans Thai", "Sarabun", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function getUnit3DCoords(u: HousingUnit, allUnits: HousingUnit[]): Unit3DPos {
  const houseSlot = INTERACTIVE_HOUSE_SLOTS[u.id];
  if (houseSlot) {
    return {
      x: houseSlot.x,
      y: 0,
      z: houseSlot.z,
      w: houseSlot.w,
      h: houseSlot.h,
      d: houseSlot.d,
      rotDeg: houseSlot.rotDeg,
      isHouse: true,
      isRowHouse: u.id.startsWith('A-')
    };
  }

  const mD1 = /^D1-(\d+)$/.exec(u.id);
  if (mD1) {
    const num = Number(mD1[1]);
    const col = (num % 100) - 1; // 0..3
    const floor = Math.floor(num / 100); // 1 or 2
    if (col >= 0 && col < 4 && (floor === 1 || floor === 2)) {
      const slot = DORM_BUILDING_SLOTS.D1;
      const rad = (slot.rotDeg * Math.PI) / 180;
      const localZ = (col - 1.5) * slot.roomSpanZ;
      return {
        x: slot.anchorX + Math.sin(rad) * localZ,
        y: floor === 2 ? slot.floor2OffsetY : 0.35,
        z: slot.anchorZ + Math.cos(rad) * localZ,
        w: slot.roomDepthX,
        h: slot.roomHeight,
        d: slot.roomSpanZ - 1.1,
        rotDeg: slot.rotDeg,
        isHouse: false,
        isRowHouse: false
      };
    }
  }

  const mD2 = /^D2-(\d+)$/.exec(u.id);
  if (mD2) {
    const num = Number(mD2[1]);
    const col = (num % 100) - 1; // 0..2
    const floor = Math.floor(num / 100); // 1 or 2
    if (col >= 0 && col < 3 && (floor === 1 || floor === 2)) {
      const slot = DORM_BUILDING_SLOTS.D2;
      const rad = (slot.rotDeg * Math.PI) / 180;
      const localZ = (col - 1.0) * slot.roomSpanZ;
      return {
        x: slot.anchorX + Math.sin(rad) * localZ,
        y: floor === 2 ? slot.floor2OffsetY : 0.35,
        z: slot.anchorZ + Math.cos(rad) * localZ,
        w: slot.roomDepthX,
        h: slot.roomHeight,
        d: slot.roomSpanZ - 1.1,
        rotDeg: slot.rotDeg,
        isHouse: false,
        isRowHouse: false
      };
    }
  }

  // Dynamically registered / expansion units placed in the southern cul-de-sac expansion lot
  const customList = allUnits.filter((item) => {
    const isBaseHouse = Boolean(INTERACTIVE_HOUSE_SLOTS[item.id]);
    const isBaseD1 = /^D1-([12]0[1-4])$/.test(item.id);
    const isBaseD2 = /^D2-([12]0[1-3])$/.test(item.id);
    return !(isBaseHouse || isBaseD1 || isBaseD2);
  });
  const extraIdx = Math.max(
    0,
    customList.findIndex((item) => item.id === u.id)
  );
  const col = extraIdx % 4;
  const row = Math.floor(extraIdx / 4);
  return {
    x: 68 + col * 24,
    y: u.type === 'DORM' && u.floor >= 2 ? 5.5 : 0.3,
    z: 196 + row * 24,
    w: u.type === 'HOUSE' ? 16 : 16,
    h: u.type === 'HOUSE' ? 5.0 : 4.8,
    d: u.type === 'HOUSE' ? 15 : 18,
    rotDeg: 0,
    isHouse: u.type === 'HOUSE',
    isRowHouse: false
  };
}

function getStatusPalette(u: HousingUnit): { body: number; roof: number; border: string } {
  if (u.maintenanceStatus === 'MAJOR_REPAIR') {
    return { body: 0xfee2e2, roof: 0xc8102e, border: '#c8102e' };
  }
  if (u.occupancyStatus === 'VACANT') {
    return { body: 0xdcfce7, roof: 0x15803d, border: '#15803d' };
  }
  if (u.occupancyStatus === 'RESERVED') {
    return { body: 0xede9fe, roof: 0x6d28d9, border: '#6d28d9' };
  }
  return { body: 0xf1f5f9, roof: 0x475569, border: '#475569' };
}

function createGableRoofGeo(w: number, d: number, roofH: number): THREE.BufferGeometry {
  const geom = new THREE.BufferGeometry();
  const hw = w / 2;
  const hd = d / 2;
  const alongZ = d >= w;
  const verts = alongZ
    ? new Float32Array([
        -hw, 0, -hd, -hw, 0, hd, 0, roofH, hd,
        -hw, 0, -hd, 0, roofH, hd, 0, roofH, -hd,
        hw, 0, hd, hw, 0, -hd, 0, roofH, -hd,
        hw, 0, hd, 0, roofH, -hd, 0, roofH, hd,
        -hw, 0, -hd, 0, roofH, -hd, hw, 0, -hd,
        hw, 0, hd, 0, roofH, hd, -hw, 0, hd
      ])
    : new Float32Array([
        hw, 0, -hd, -hw, 0, -hd, -hw, roofH, 0,
        hw, 0, -hd, -hw, roofH, 0, hw, roofH, 0,
        -hw, 0, hd, hw, 0, hd, hw, roofH, 0,
        -hw, 0, hd, hw, roofH, 0, -hw, roofH, 0,
        -hw, 0, -hd, -hw, 0, hd, -hw, roofH, 0,
        hw, 0, hd, hw, 0, -hd, hw, roofH, 0
      ]);
  geom.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geom.computeVertexNormals();
  return geom;
}

function createHipRoofGeo(w: number, d: number, roofH: number): THREE.BufferGeometry {
  const geom = new THREE.BufferGeometry();
  const hw = w / 2;
  const hd = d / 2;
  const alongZ = d >= w;
  const ridgeHalf = Math.max(0.5, Math.abs(d - w) * 0.46);
  const r0: [number, number, number] = alongZ ? [0, roofH, -ridgeHalf] : [-ridgeHalf, roofH, 0];
  const r1: [number, number, number] = alongZ ? [0, roofH, ridgeHalf] : [ridgeHalf, roofH, 0];
  const c: [number, number, number][] = [
    [-hw, 0, -hd],
    [hw, 0, -hd],
    [hw, 0, hd],
    [-hw, 0, hd]
  ];
  const verts = alongZ
    ? new Float32Array([
        ...c[0], ...c[3], ...r1, ...c[0], ...r1, ...r0,
        ...c[2], ...c[1], ...r0, ...c[2], ...r0, ...r1,
        ...c[0], ...r0, ...c[1],
        ...c[2], ...r1, ...c[3]
      ])
    : new Float32Array([
        ...c[1], ...c[0], ...r0, ...c[1], ...r0, ...r1,
        ...c[3], ...c[2], ...r1, ...c[3], ...r1, ...r0,
        ...c[0], ...c[3], ...r0,
        ...c[2], ...c[1], ...r1
      ]);
  geom.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geom.computeVertexNormals();
  return geom;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface LabelCircleBadge {
  text: string;
  bgHex: string;
  textHex: string;
  ringHex?: string;
}

function makeLabelTexture(
  text: string,
  sub: string,
  borderHex: string,
  isSelected: boolean,
  hasHazard: boolean,
  badge?: LabelCircleBadge
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 124;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const pad = 10;
  ctx.beginPath();
  ctx.roundRect(pad, pad, canvas.width - pad * 2, canvas.height - pad * 2, 24);
  ctx.fillStyle = isSelected ? '#0f172a' : 'rgba(255, 255, 255, 0.97)';
  ctx.fill();
  ctx.lineWidth = isSelected ? 7 : 4.5;
  ctx.strokeStyle = hasHazard ? '#c2410c' : isSelected ? '#c8102e' : borderHex;
  ctx.stroke();

  const textCenterX = badge ? 124 : canvas.width / 2;
  ctx.fillStyle = isSelected ? '#ffffff' : '#0f172a';
  ctx.font = badge
    ? '700 37px "Noto Sans Thai", "Sarabun", sans-serif'
    : '700 40px "Noto Sans Thai", "Sarabun", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, textCenterX, 46);

  ctx.fillStyle = isSelected ? '#e2e8f0' : '#334155';
  ctx.font = badge
    ? '600 22px "Noto Sans Thai", "Sarabun", sans-serif'
    : '600 25px "Noto Sans Thai", "Sarabun", sans-serif';
  ctx.fillText(sub, textCenterX, 86, badge ? 196 : 272);

  if (badge) {
    ctx.beginPath();
    ctx.arc(262, canvas.height / 2, 28, 0, Math.PI * 2);
    ctx.fillStyle = badge.bgHex;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = badge.ringHex || '#ffffff';
    ctx.stroke();

    ctx.fillStyle = badge.textHex;
    ctx.font = '800 32px "Noto Sans Thai", "Sarabun", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badge.text, 262, canvas.height / 2 + 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeZoneSignTexture(title: string, accent = '#0f172a', dark = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 84;
  const ctx = canvas.getContext('2d')!;
  ctx.beginPath();
  ctx.roundRect(6, 8, 500, 68, 16);
  ctx.fillStyle = dark ? 'rgba(30, 41, 59, 0.88)' : 'rgba(255, 255, 255, 0.94)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.4)' : accent;
  ctx.stroke();

  ctx.fillStyle = dark ? '#f8fafc' : accent;
  ctx.font = '700 28px "Noto Sans Thai", "Sarabun", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 42);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface BuiltUnitNode {
  unitId: string;
  isHouse: boolean;
  isFloor1Dorm: boolean;
  isFloor2Dorm: boolean;
  baseLabelX: number;
  baseLabelY: number;
  baseLabelZ: number;
  group: THREE.Group;
  baseY: number;
  bodyMat: THREE.MeshStandardMaterial;
  roofMat: THREE.MeshStandardMaterial;
  labelSprite: THREE.Sprite;
  selectionRing: THREE.Mesh;
  heatHalo: THREE.Mesh;
  heatHaloMat: THREE.MeshStandardMaterial;
  beaconGroup: THREE.Group;
  beaconMat: THREE.MeshStandardMaterial;
  beaconSprite: THREE.Sprite;
  beaconBaseY: number;
  costTower: THREE.Mesh;
  costTowerMat: THREE.MeshStandardMaterial;
}

export const VillageMap3D = forwardRef<VillageMap3DHandle, VillageMap3DProps>(
  (
    {
      units,
      householdsByUnit,
      occupantsByUnit,
      matchedUnitIds,
      selectedUnitId,
      highlightUnitId,
      candidateUnitIds,
      cameraPreset,
      readOnly = false,
      showResidentNames,
      layerMode = 'STATUS',
      heatmapStatsByUnit,
      costByUnit,
      alertBeaconsByUnit,
      explodedFloors = false,
      smartLodLabels = true,
      fullViewport = false,
      showEmbeddedControls = false,
      sidePanelOffset = false,
      satelliteOpacity = 0.68,
      showTrees = true,
      showContextBuildings = true,
      showBoundaryGrid = true,
      showZoneLabels = true,
      onHudUpdate,
      onSelectUnit,
      onFallback2D
    },
    ref
  ) => {
    const canSeeNames = showResidentNames ?? !readOnly;
    const unitIdsKey = units.map((u) => u.id).join(',');
    const containerRef = useRef<HTMLDivElement>(null);
    const [webglError, setWebglError] = useState(false);
    const [hoveredInfo, setHoveredInfo] = useState<{
      unit: HousingUnit;
      x: number;
      y: number;
    } | null>(null);

    const onSelectRef = useRef(onSelectUnit);
    onSelectRef.current = onSelectUnit;
    const onHudRef = useRef(onHudUpdate);
    onHudRef.current = onHudUpdate;
    const unitsRef = useRef(units);
    unitsRef.current = units;
    const matchedRef = useRef(matchedUnitIds);
    matchedRef.current = matchedUnitIds;
    const selectedRef = useRef(selectedUnitId);
    selectedRef.current = selectedUnitId;
    const highlightRef = useRef(highlightUnitId ?? null);
    highlightRef.current = highlightUnitId ?? null;
    const candidateRef = useRef<Set<string>>(candidateUnitIds ?? new Set());
    candidateRef.current = candidateUnitIds ?? new Set();
    const explodedFloorsRef = useRef(explodedFloors);
    explodedFloorsRef.current = explodedFloors;
    const smartLodRef = useRef(smartLodLabels);
    smartLodRef.current = smartLodLabels;
    const cameraPresetRef = useRef<FloorCameraPreset>(cameraPreset);
    cameraPresetRef.current = cameraPreset;

    const sceneNodesRef = useRef<Map<string, BuiltUnitNode>>(new Map());
    const dormSlabsRef = useRef<THREE.Mesh[]>([]);
    const satMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
    const satPlaneRef = useRef<THREE.Mesh | null>(null);
    const grpTreesRef = useRef<THREE.Group | null>(null);
    const grpContextRef = useRef<THREE.Group | null>(null);
    const grpGridRef = useRef<THREE.Group | null>(null);
    const grpLabelsRef = useRef<THREE.Group | null>(null);

    const flyTargetRef = useRef<{
      pos: THREE.Vector3;
      lookAt: THREE.Vector3;
    } | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const controlsRef = useRef<OrbitControls | null>(null);
    const hoveredIdRef = useRef<string | null>(null);
    const reducedMotionRef = useRef(false);

    const triggerCamera = (pos: [number, number, number], target: [number, number, number]) => {
      const cam = cameraRef.current;
      const ctrl = controlsRef.current;
      if (!cam || !ctrl) return;
      if (reducedMotionRef.current) {
        cam.position.set(...pos);
        ctrl.target.set(...target);
        ctrl.update();
        flyTargetRef.current = null;
      } else {
        flyTargetRef.current = {
          pos: new THREE.Vector3(...pos),
          lookAt: new THREE.Vector3(...target)
        };
      }
    };

    useImperativeHandle(ref, () => ({
      zoomIn: () => {
        const cam = cameraRef.current;
        const ctrl = controlsRef.current;
        if (!cam || !ctrl) return;
        const offset = cam.position.clone().sub(ctrl.target);
        const nextDist = Math.max(45, offset.length() * 0.76);
        offset.setLength(nextDist);
        const nextPos = ctrl.target.clone().add(offset);
        triggerCamera([nextPos.x, nextPos.y, nextPos.z], [ctrl.target.x, ctrl.target.y, ctrl.target.z]);
      },
      zoomOut: () => {
        const cam = cameraRef.current;
        const ctrl = controlsRef.current;
        if (!cam || !ctrl) return;
        const offset = cam.position.clone().sub(ctrl.target);
        const nextDist = Math.min(860, offset.length() * 1.28);
        offset.setLength(nextDist);
        const nextPos = ctrl.target.clone().add(offset);
        triggerCamera([nextPos.x, nextPos.y, nextPos.z], [ctrl.target.x, ctrl.target.y, ctrl.target.z]);
      },
      topDown: () => {
        triggerCamera([82, 680, -48], [82, 0, -52]);
      },
      focusSelected: (unitIdOverride?: string) => {
        const id = unitIdOverride ?? selectedRef.current;
        if (!id) return;
        const targetUnit = unitsRef.current.find((u) => u.id === id);
        if (!targetUnit) return;
        const c = getUnit3DCoords(targetUnit, unitsRef.current);
        if (c.isHouse) {
          triggerCamera([c.x + 36, c.y + 52, c.z + 48], [c.x, c.y + 2, c.z]);
        } else {
          triggerCamera([c.x + 62, c.y + 34, c.z + 24], [c.x, c.y + 2.4, c.z]);
        }
      },
      resetView: () => {
        const preset = CAMERA_PRESETS[cameraPreset] || CAMERA_PRESETS.ALL;
        triggerCamera(preset.pos, preset.target);
      }
    }));

    // Mount Three.js Scene once per unit ID topology
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      reducedMotionRef.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: true,
          powerPreference: 'high-performance',
          alpha: false
        });
      } catch {
        setWebglError(true);
        return;
      }

      THREE.ColorManagement.enabled = true;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

      const initW = Math.max(container.clientWidth, 320);
      const initH = Math.max(container.clientHeight, 440);
      renderer.setSize(initW, initH);
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.outline = 'none';
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xdfe8f0);
      scene.fog = new THREE.Fog(0xdfe8f0, 780, 1480);

      const camera = new THREE.PerspectiveCamera(44, initW / initH, 1, 2600);
      camera.position.set(...CAMERA_PRESETS.ALL.pos);
      cameraRef.current = camera;

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.maxPolarAngle = Math.PI * 0.475;
      controls.minPolarAngle = 0.12;
      controls.minDistance = 42;
      controls.maxDistance = 880;
      controls.target.set(...CAMERA_PRESETS.ALL.target);
      controls.update();
      controlsRef.current = controls;

      const onControlStart = () => {
        flyTargetRef.current = null;
      };
      controls.addEventListener('start', onControlStart);

      const disposables: { dispose: () => void }[] = [];
      const track = <T extends { dispose: () => void }>(res: T): T => {
        disposables.push(res);
        return res;
      };

      // Lighting
      scene.add(new THREE.HemisphereLight(0xf8fbff, 0x5d7360, 0.96));
      const sun = new THREE.DirectionalLight(0xfff8eb, 1.4);
      sun.position.set(240, 380, 210);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.camera.near = 60;
      sun.shadow.camera.far = 1050;
      const shadowBound = 390;
      sun.shadow.camera.left = -shadowBound;
      sun.shadow.camera.right = shadowBound;
      sun.shadow.camera.top = shadowBound;
      sun.shadow.camera.bottom = -shadowBound;
      sun.shadow.bias = -0.0005;
      scene.add(sun);

      const rim = new THREE.DirectionalLight(0xdbeafe, 0.38);
      rim.position.set(-220, 140, -240);
      scene.add(rim);

      // Base surrounding park terrain (warm architectural sage green matching satellite foliage)
      const baseGround = new THREE.Mesh(
        track(new THREE.PlaneGeometry(SITE_WORLD.width + 1300, SITE_WORLD.depth + 1300)),
        track(new THREE.MeshStandardMaterial({ color: 0xc8d8c2, roughness: 0.96 }))
      );
      baseGround.rotation.x = -Math.PI / 2;
      baseGround.position.y = -0.6;
      baseGround.receiveShadow = true;
      scene.add(baseGround);

      // Clean architectural residential lawn turf under the 56.4-rai core housing polygon
      const lawnShape = new THREE.Shape();
      lawnShape.moveTo(SITE_BOUNDARY_RING[0][0], -SITE_BOUNDARY_RING[0][1]);
      for (let i = 1; i < SITE_BOUNDARY_RING.length; i++) {
        lawnShape.lineTo(SITE_BOUNDARY_RING[i][0], -SITE_BOUNDARY_RING[i][1]);
      }
      lawnShape.closePath();
      const coreLawn = new THREE.Mesh(
        track(new THREE.ShapeGeometry(lawnShape)),
        track(new THREE.MeshStandardMaterial({ color: 0xdbe6d5, roughness: 0.94 }))
      );
      coreLawn.rotation.x = -Math.PI / 2;
      coreLawn.position.y = -0.18;
      coreLawn.receiveShadow = true;
      scene.add(coreLawn);

      // Real calibrated satellite overlay plane with soft radial feathered edges (no harsh rectangle edge)
      const satTexUrl = `./${SITE_WORLD.satellitePath}`;
      const satLoader = new THREE.TextureLoader();
      const radialAlphaMap = track(createRadialFadeAlphaMap());
      const satMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.94,
          metalness: 0.0,
          transparent: true,
          alphaMap: radialAlphaMap,
          opacity: satelliteOpacity
        })
      );
      satMatRef.current = satMat;
      satLoader.load(
        satTexUrl,
        (tex) => {
          track(tex);
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = 4;
          satMat.map = tex;
          satMat.needsUpdate = true;
        },
        undefined,
        () => {
          satMat.color.setHex(0xd6e1d0);
          satMat.needsUpdate = true;
        }
      );
      const satPlane = new THREE.Mesh(
        track(new THREE.PlaneGeometry(SITE_WORLD.width, SITE_WORLD.depth)),
        satMat
      );
      satPlane.rotation.x = -Math.PI / 2;
      satPlane.position.y = 0.0;
      satPlane.receiveShadow = true;
      satPlane.visible = satelliteOpacity > 0;
      satPlaneRef.current = satPlane;
      scene.add(satPlane);

      // Layer groups
      const grpRoadsWater = new THREE.Group();
      const grpGrid = new THREE.Group();
      const grpTrees = new THREE.Group();
      const grpContext = new THREE.Group();
      const grpLabels = new THREE.Group();
      grpGrid.visible = showBoundaryGrid;
      grpTrees.visible = showTrees;
      grpContext.visible = showContextBuildings;
      grpLabels.visible = showZoneLabels;
      grpGridRef.current = grpGrid;
      grpTreesRef.current = grpTrees;
      grpContextRef.current = grpContext;
      grpLabelsRef.current = grpLabels;
      scene.add(grpRoadsWater, grpGrid, grpTrees, grpContext, grpLabels);

      // 50m measurement grid + red dashed estimated site boundary
      const gridHelper = new THREE.GridHelper(750, 15, 0x334155, 0x64748b);
      gridHelper.position.y = 0.14;
      const gridMat = gridHelper.material as THREE.Material;
      gridMat.transparent = true;
      gridMat.opacity = 0.2;
      track(gridHelper.geometry);
      track(gridMat);
      grpGrid.add(gridHelper);

      const borderPts = SITE_BOUNDARY_RING.map(([x, z]) => new THREE.Vector3(x, 0.5, z));
      const borderGeo = track(new THREE.BufferGeometry().setFromPoints(borderPts));
      const borderMat = track(
        new THREE.LineDashedMaterial({ color: 0xc8102e, dashSize: 10, gapSize: 6 })
      );
      const borderLine = new THREE.Line(borderGeo, borderMat);
      borderLine.computeLineDistances();
      grpGrid.add(borderLine);

      // Ponds
      const pondMat = track(
        new THREE.MeshStandardMaterial({
          color: 0x3b8296,
          roughness: 0.2,
          metalness: 0.2,
          transparent: true,
          opacity: 0.78
        })
      );
      for (const poly of SITE_PONDS) {
        const shape = new THREE.Shape();
        shape.moveTo(poly[0][0], -poly[0][1]);
        for (let i = 1; i < poly.length; i++) shape.lineTo(poly[i][0], -poly[i][1]);
        shape.closePath();
        const pMesh = new THREE.Mesh(track(new THREE.ShapeGeometry(shape)), pondMat);
        pMesh.rotation.x = -Math.PI / 2;
        pMesh.position.y = 0.18;
        grpRoadsWater.add(pMesh);
      }

      // Sports fields, tennis courts & swimming pool
      for (const s of SITE_SPORTS) {
        if (s.type === 'oval' && s.rx && s.rz) {
          const turf = new THREE.Mesh(
            track(new THREE.CircleGeometry(1, 48)),
            track(
              new THREE.MeshStandardMaterial({
                color: s.color,
                roughness: 0.9,
                transparent: true,
                opacity: 0.74
              })
            )
          );
          turf.rotation.x = -Math.PI / 2;
          turf.scale.set(s.rx, s.rz, 1);
          turf.position.set(s.x, 0.24, s.z);
          turf.rotation.z = THREE.MathUtils.degToRad(s.rotDeg);
          grpRoadsWater.add(turf);

          const trackRing = new THREE.Mesh(
            track(new THREE.RingGeometry(0.86, 0.98, 48)),
            track(
              new THREE.MeshStandardMaterial({
                color: 0xe2e8f0,
                roughness: 0.85,
                transparent: true,
                opacity: 0.68
              })
            )
          );
          trackRing.rotation.x = -Math.PI / 2;
          trackRing.scale.set(s.rx, s.rz, 1);
          trackRing.position.set(s.x, 0.28, s.z);
          trackRing.rotation.z = THREE.MathUtils.degToRad(s.rotDeg);
          grpRoadsWater.add(trackRing);
        } else if (s.type === 'pool' && s.w && s.d) {
          const deck = new THREE.Mesh(
            track(new THREE.BoxGeometry(s.w + 4.5, 0.35, s.d + 4.5)),
            track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.8 }))
          );
          deck.position.set(s.x, 0.18, s.z);
          deck.rotation.y = THREE.MathUtils.degToRad(s.rotDeg);
          const water = new THREE.Mesh(
            track(new THREE.BoxGeometry(s.w, 0.44, s.d)),
            track(
              new THREE.MeshStandardMaterial({
                color: s.color,
                roughness: 0.15,
                metalness: 0.25,
                transparent: true,
                opacity: 0.88
              })
            )
          );
          water.position.set(s.x, 0.22, s.z);
          water.rotation.y = THREE.MathUtils.degToRad(s.rotDeg);
          grpRoadsWater.add(deck, water);
        } else if (s.w && s.d) {
          const courtGeo = track(new THREE.BoxGeometry(s.w, 0.3, s.d));
          const court = new THREE.Mesh(
            courtGeo,
            track(
              new THREE.MeshStandardMaterial({
                color: s.color,
                roughness: 0.8,
                transparent: true,
                opacity: 0.82
              })
            )
          );
          court.position.set(s.x, 0.22, s.z);
          court.rotation.y = THREE.MathUtils.degToRad(s.rotDeg);
          const edge = new THREE.LineSegments(
            track(new THREE.EdgesGeometry(courtGeo)),
            track(new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 }))
          );
          edge.position.copy(court.position);
          edge.rotation.copy(court.rotation);
          grpRoadsWater.add(court, edge);
        }
      }

      // Roads & Hwy 403 / Railway corridor
      const railSteelMat = track(
        new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.55, roughness: 0.45 })
      );
      for (const r of SITE_ROADS) {
        const segMat = track(
          new THREE.MeshStandardMaterial({
            color: r.color,
            roughness: 0.9,
            transparent: true,
            opacity: r.rail ? 0.84 : 0.78
          })
        );
        for (let i = 0; i < r.pts.length - 1; i++) {
          const [x1, z1] = r.pts[i];
          const [x2, z2] = r.pts[i + 1];
          const len = Math.hypot(x2 - x1, z2 - z1);
          const ang = Math.atan2(x2 - x1, z2 - z1);
          const seg = new THREE.Mesh(
            track(new THREE.BoxGeometry(r.width, 0.22, len + r.width * 0.42)),
            segMat
          );
          seg.position.set((x1 + x2) / 2, 0.14, (z1 + z2) / 2);
          seg.rotation.y = ang;
          seg.receiveShadow = true;
          grpRoadsWater.add(seg);

          if (r.rail) {
            for (const offset of [-1.8, 1.8]) {
              const trackBar = new THREE.Mesh(
                track(new THREE.BoxGeometry(0.45, 0.34, len)),
                railSteelMat
              );
              trackBar.position.set(
                (x1 + x2) / 2 + Math.cos(ang) * offset,
                0.24,
                (z1 + z2) / 2 - Math.sin(ang) * offset
              );
              trackBar.rotation.y = ang;
              grpRoadsWater.add(trackBar);
            }
          }
        }
      }

      // Context non-interactive buildings (matte subtle architectural massing)
      const ctxWallMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xeef2f6,
          roughness: 0.85,
          transparent: true,
          opacity: 0.74
        })
      );
      const ctxEdgeMat = track(
        new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.24 })
      );
      for (const b of CONTEXT_BUILDINGS) {
        const meta = SITE_ZONE_META[b.zone];
        const g = new THREE.Group();
        g.position.set(b.x, 0, b.z);
        g.rotation.y = THREE.MathUtils.degToRad(b.rotDeg);
        const wallH = b.h * 0.66;
        const roofH = b.h * 0.34;
        const wGeo = track(new THREE.BoxGeometry(b.w, wallH, b.d));
        const wall = new THREE.Mesh(wGeo, ctxWallMat);
        wall.position.y = 0.2 + wallH / 2;
        wall.castShadow = true;
        wall.receiveShadow = true;
        const roofMat = track(
          new THREE.MeshStandardMaterial({
            color: meta.roofColor,
            roughness: 0.82,
            transparent: true,
            opacity: 0.56
          })
        );
        const rGeo = track(
          b.roof === 'hip'
            ? createHipRoofGeo(b.w + 1.4, b.d + 1.4, roofH)
            : createGableRoofGeo(b.w + 1.2, b.d + 1.2, roofH)
        );
        const roof = new THREE.Mesh(rGeo, roofMat);
        roof.position.y = 0.2 + wallH - 0.04;
        roof.receiveShadow = true;
        const edge = new THREE.LineSegments(track(new THREE.EdgesGeometry(wGeo)), ctxEdgeMat);
        edge.position.y = 0.2 + wallH / 2;
        g.add(wall, roof, edge);
        grpContext.add(g);
      }

      // Stylized instanced green buffer trees avoiding all buildings
      const rand = mulberry32(20261219);
      const treeCoords: [number, number, number][] = [];
      const interactiveFootprints = unitsRef.current.map((u) => getUnit3DCoords(u, unitsRef.current));
      for (const cl of SITE_TREE_CLUSTERS) {
        for (let i = 0; i < cl.n; i++) {
          const a = rand() * Math.PI * 2;
          const rad = Math.sqrt(rand());
          const tx = cl.cx + Math.cos(a) * cl.rx * rad;
          const tz = cl.cz + Math.sin(a) * cl.rz * rad;
          const hitCtx = CONTEXT_BUILDINGS.some(
            (b) => Math.hypot(tx - b.x, tz - b.z) < Math.max(b.w, b.d) * 0.58 + 5
          );
          const hitUnit = interactiveFootprints.some(
            (u) => Math.hypot(tx - u.x, tz - u.z) < Math.max(u.w, u.d) * 0.65 + 7
          );
          if (!hitCtx && !hitUnit && tx > -360 && tx < 365 && tz > -320 && tz < 320) {
            treeCoords.push([tx, tz, 0.72 + rand() * 0.6]);
          }
        }
      }
      if (treeCoords.length > 0) {
        const trunkGeo = track(new THREE.CylinderGeometry(0.42, 0.62, 3.6, 6));
        const trunkMat = track(new THREE.MeshStandardMaterial({ color: 0x6b4f3a, roughness: 0.95 }));
        const crownGeo = track(new THREE.DodecahedronGeometry(3.7, 0));
        const crownMat = track(new THREE.MeshStandardMaterial({ color: 0x3b7a4c, roughness: 0.88 }));
        const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
        const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCoords.length);
        crowns.castShadow = true;
        crowns.receiveShadow = true;
        const dummy = new THREE.Object3D();
        const cTmp = new THREE.Color();
        treeCoords.forEach(([x, z, s], i) => {
          dummy.position.set(x, 1.8 * s, z);
          dummy.scale.set(s, s, s);
          dummy.rotation.y = rand() * Math.PI;
          dummy.updateMatrix();
          trunks.setMatrixAt(i, dummy.matrix);

          dummy.position.set(x, 4.8 * s, z);
          dummy.scale.set(s * (0.9 + rand() * 0.35), s * (0.78 + rand() * 0.3), s * (0.9 + rand() * 0.35));
          dummy.updateMatrix();
          crowns.setMatrixAt(i, dummy.matrix);
          cTmp.setHSL(0.32 + (rand() - 0.5) * 0.05, 0.34 + rand() * 0.12, 0.28 + rand() * 0.1);
          crowns.setColorAt(i, cTmp);
        });
        if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
        grpTrees.add(trunks, crowns);
      }

      // Google Maps "บ้านพักพนักงาน" reference pin marker (positioned slightly east of Dorm 1 spine)
      const pinPole = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.35, 0.35, 16, 10)),
        track(new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.4 }))
      );
      pinPole.position.set(130, 8, -38);
      const pinHead = new THREE.Mesh(
        track(new THREE.SphereGeometry(2.1, 16, 16)),
        track(
          new THREE.MeshStandardMaterial({
            color: 0xef4444,
            emissive: 0x7f1d1d,
            emissiveIntensity: 0.3,
            roughness: 0.3
          })
        )
      );
      pinHead.position.set(130, 16.6, -38);
      grpLabels.add(pinPole, pinHead);

      // Zone Header Signs
      for (const lbl of SITE_ZONE_LABELS) {
        const tex = track(makeZoneSignTexture(lbl.text, lbl.accent, Boolean(lbl.isContext)));
        const sp = new THREE.Sprite(
          track(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true }))
        );
        sp.scale.set(lbl.isContext ? 62 : 52, lbl.isContext ? 10.2 : 8.5, 1);
        sp.position.set(lbl.x, lbl.y, lbl.z);
        sp.renderOrder = 8;
        grpLabels.add(sp);
      }

      // Dorm structural floor separator slabs + stairwell cores on D1 & D2
      const slabMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72 }));
      const stairCoreMat = track(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.65 }));
      const dormSlabs: THREE.Mesh[] = [];
      const addDormSlab = (
        anchorX: number,
        anchorZ: number,
        rotDeg: number,
        depthX: number,
        spanZ: number,
        count: number
      ) => {
        const slab = new THREE.Mesh(
          track(new THREE.BoxGeometry(depthX + 3.2, 0.55, spanZ * count + 1.4)),
          slabMat
        );
        slab.position.set(anchorX + 0.9, 5.2, anchorZ);
        slab.rotation.y = THREE.MathUtils.degToRad(rotDeg);
        scene.add(slab);
        dormSlabs.push(slab);

        // Architectural exterior stairwell core on south end of dorm block
        const rad = THREE.MathUtils.degToRad(rotDeg);
        const endOffset = (spanZ * count) / 2 + 2.4;
        const stairCore = new THREE.Mesh(
          track(new THREE.BoxGeometry(depthX * 0.55, 10.2, 4.4)),
          stairCoreMat
        );
        stairCore.position.set(
          anchorX + Math.sin(rad) * endOffset - Math.cos(rad) * 2.2,
          5.1,
          anchorZ + Math.cos(rad) * endOffset + Math.sin(rad) * 2.2
        );
        stairCore.rotation.y = rad;
        stairCore.castShadow = true;
        stairCore.receiveShadow = true;
        scene.add(stairCore);
      };
      addDormSlab(
        DORM_BUILDING_SLOTS.D1.anchorX,
        DORM_BUILDING_SLOTS.D1.anchorZ,
        DORM_BUILDING_SLOTS.D1.rotDeg,
        DORM_BUILDING_SLOTS.D1.roomDepthX,
        DORM_BUILDING_SLOTS.D1.roomSpanZ,
        4
      );
      addDormSlab(
        DORM_BUILDING_SLOTS.D2.anchorX,
        DORM_BUILDING_SLOTS.D2.anchorZ,
        DORM_BUILDING_SLOTS.D2.rotDeg,
        DORM_BUILDING_SLOTS.D2.roomDepthX,
        DORM_BUILDING_SLOTS.D2.roomSpanZ,
        3
      );
      dormSlabsRef.current = dormSlabs;

      // Shared architectural detail materials
      const windowMat = track(
        new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.2, metalness: 0.35 })
      );
      const doorMat = track(new THREE.MeshStandardMaterial({ color: 0x7c4a2d, roughness: 0.72 }));
      const awningMat = track(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6 }));
      const walkwayMat = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.88 }));
      const railMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.45, roughness: 0.4 }));
      const plinthMat = track(
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.9, transparent: true, opacity: 0.85 })
      );

      // Build all interactive housing unit nodes (24 seed + any dynamically registered units)
      const nodes = new Map<string, BuiltUnitNode>();
      for (const u of unitsRef.current) {
        const c = getUnit3DCoords(u, unitsRef.current);
        const pal = getStatusPalette(u);
        const group = new THREE.Group();
        group.position.set(c.x, c.y, c.z);
        group.rotation.y = THREE.MathUtils.degToRad(c.rotDeg);
        group.userData = { unitId: u.id };

        const bodyMat = track(
          new THREE.MeshStandardMaterial({
            color: pal.body,
            roughness: 0.56,
            metalness: 0.05,
            transparent: false,
            opacity: 1
          })
        );
        const roofMat = track(
          new THREE.MeshStandardMaterial({
            color: pal.roof,
            roughness: 0.48,
            metalness: 0.08,
            transparent: false,
            opacity: 1
          })
        );

        if (c.isHouse || u.floor === 1) {
          const pad = new THREE.Mesh(track(new THREE.BoxGeometry(c.w + 1.8, 0.45, c.d + 1.8)), plinthMat);
          pad.position.y = 0.22;
          pad.receiveShadow = true;
          group.add(pad);
        }

        const wallH = c.isHouse ? c.h * 0.68 : c.h;
        const bodyMesh = new THREE.Mesh(track(new THREE.BoxGeometry(c.w, wallH, c.d)), bodyMat);
        bodyMesh.position.y = wallH / 2 + (c.isHouse ? 0.35 : 0);
        bodyMesh.castShadow = true;
        bodyMesh.receiveShadow = true;
        bodyMesh.userData = { unitId: u.id };
        group.add(bodyMesh);

        if (c.isHouse) {
          const roofH = c.h * 0.56;
          const roofGeo = track(createHipRoofGeo(c.w + 2.2, c.d + 2.2, roofH));
          const roofMesh = new THREE.Mesh(roofGeo, roofMat);
          roofMesh.position.y = wallH + 0.32;
          roofMesh.castShadow = true;
          roofMesh.receiveShadow = true;
          roofMesh.userData = { unitId: u.id };
          group.add(roofMesh);

          // Architectural house facade details: entrance door, porch awning, sunlit windows & front walkway
          const door = new THREE.Mesh(track(new THREE.BoxGeometry(1.7, 2.3, 0.25)), doorMat);
          door.position.set(-c.w * 0.14, 1.5, c.d / 2 + 0.08);
          door.userData = { unitId: u.id };
          group.add(door);

          const porchAwning = new THREE.Mesh(track(new THREE.BoxGeometry(c.w * 0.42, 0.26, 2.4)), awningMat);
          porchAwning.position.set(-c.w * 0.14, 2.95, c.d / 2 + 1.15);
          porchAwning.castShadow = true;
          porchAwning.userData = { unitId: u.id };
          group.add(porchAwning);

          // Front & side windows
          for (const wx of [c.w * 0.22, -c.w * 0.36]) {
            const frontWin = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 1.35, 0.24)), windowMat);
            frontWin.position.set(wx, wallH * 0.58 + 0.25, c.d / 2 + 0.08);
            frontWin.userData = { unitId: u.id };
            group.add(frontWin);
          }
          const sideWin = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 1.35, Math.min(4.2, c.d * 0.34))), windowMat);
          sideWin.position.set(c.w / 2 + 0.08, wallH * 0.58 + 0.25, 0);
          sideWin.userData = { unitId: u.id };
          group.add(sideWin);

          // Entrance walkway & carport pad
          const walkway = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 0.16, 3.4)), walkwayMat);
          walkway.position.set(-c.w * 0.14, 0.12, c.d / 2 + 2.3);
          walkway.receiveShadow = true;
          group.add(walkway);
        } else {
          const capMesh = new THREE.Mesh(
            track(new THREE.BoxGeometry(c.w + 0.8, 0.55, c.d + 0.4)),
            roofMat
          );
          capMesh.position.y = wallH + 0.16;
          capMesh.castShadow = true;
          capMesh.userData = { unitId: u.id };
          group.add(capMesh);

          // East-facing corridor balcony slab + safety railing + recessed room windows
          const balconySlab = new THREE.Mesh(
            track(new THREE.BoxGeometry(2.4, 0.3, c.d + 0.2)),
            walkwayMat
          );
          balconySlab.position.set(c.w / 2 + 1.15, 0.22, 0);
          balconySlab.receiveShadow = true;
          balconySlab.userData = { unitId: u.id };
          group.add(balconySlab);

          const balconyRail = new THREE.Mesh(
            track(new THREE.BoxGeometry(0.18, 0.95, c.d)),
            railMat
          );
          balconyRail.position.set(c.w / 2 + 2.2, 0.85, 0);
          balconyRail.userData = { unitId: u.id };
          group.add(balconyRail);

          const winEast = new THREE.Mesh(
            track(new THREE.BoxGeometry(0.32, 1.35, c.d * 0.56)),
            windowMat
          );
          winEast.position.set(c.w / 2 + 0.12, wallH * 0.58, -c.d * 0.08);
          winEast.userData = { unitId: u.id };
          group.add(winEast);

          const dormDoor = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 2.15, 1.5)), doorMat);
          dormDoor.position.set(c.w / 2 + 0.12, 1.15, c.d * 0.32);
          dormDoor.userData = { unitId: u.id };
          group.add(dormDoor);
        }

        const ringRadius = Math.max(c.w, c.d) * 0.58;
        const ringGeo = track(new THREE.RingGeometry(ringRadius, ringRadius + 2.1, 4));
        ringGeo.rotateX(-Math.PI / 2);
        ringGeo.rotateY(Math.PI / 4);
        const selectionRing = new THREE.Mesh(
          ringGeo,
          track(
            new THREE.MeshBasicMaterial({
              color: 0xc8102e,
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.92
            })
          )
        );
        selectionRing.position.y = c.isHouse ? 0.6 : 0.35;
        selectionRing.visible = false;
        group.add(selectionRing);

        const heatHaloGeo = track(new THREE.BoxGeometry(c.w + 3.2, 0.65, c.d + 3.2));
        const heatHaloMat = track(
          new THREE.MeshStandardMaterial({
            color: 0xeab308,
            emissive: 0x991b1b,
            emissiveIntensity: 0.35,
            roughness: 0.35,
            transparent: true,
            opacity: 0.92
          })
        );
        const heatHalo = new THREE.Mesh(heatHaloGeo, heatHaloMat);
        heatHalo.position.set(0, 0.35, 0);
        heatHalo.visible = false;
        heatHalo.userData = { unitId: u.id };
        group.add(heatHalo);

        const isFloor1Dorm = !c.isHouse && u.floor === 1;
        const isFloor2Dorm = !c.isHouse && u.floor >= 2;
        const initAlertBadge: LabelCircleBadge | undefined =
          u.maintenanceStatus === 'HAZARDOUS'
            ? { text: '!', bgHex: '#c2410c', textHex: '#ffffff' }
            : u.maintenanceStatus === 'URGENT'
              ? { text: '!', bgHex: '#d97706', textHex: '#ffffff' }
              : undefined;
        const tex = makeLabelTexture(
          u.id,
          OCCUPANCY_META[u.occupancyStatus].label,
          pal.border,
          false,
          u.maintenanceStatus === 'HAZARDOUS',
          initAlertBadge
        );
        const labelSprite = new THREE.Sprite(
          track(
            new THREE.SpriteMaterial({
              map: tex,
              transparent: true,
              alphaTest: 0.08,
              depthTest: true
            })
          )
        );
        const baseLabelX = isFloor1Dorm ? c.w / 2 + 3.6 : 0;
        const baseLabelY = c.isHouse ? c.h + 7.2 : isFloor1Dorm ? 4.8 : c.h + 5.8;
        const baseLabelZ = 0;
        labelSprite.scale.set(c.isHouse ? 16.5 : 14.5, c.isHouse ? 6.5 : 5.7, 1);
        labelSprite.position.set(baseLabelX, baseLabelY, baseLabelZ);
        labelSprite.renderOrder = isFloor1Dorm ? 22 : 15;
        labelSprite.userData = { unitId: u.id };
        group.add(labelSprite);

        // 3D Floating Alert Beacon Pin (visible above roofs needing executive attention even at wide overview zoom)
        const beaconGroup = new THREE.Group();
        const beaconBaseY = c.isHouse ? c.h + 4.4 : isFloor1Dorm ? 6.2 : c.h + 4.8;
        beaconGroup.position.set(isFloor1Dorm ? c.w / 2 + 2.8 : 0, beaconBaseY, 0);
        const beaconMat = track(
          new THREE.MeshStandardMaterial({
            color: 0xc8102e,
            emissive: 0x7f1d1d,
            emissiveIntensity: 0.45,
            roughness: 0.25
          })
        );
        const beaconStem = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.28, 0.14, 6.2, 8)),
          beaconMat
        );
        beaconStem.position.y = 3.1;
        const beaconOrb = new THREE.Mesh(track(new THREE.OctahedronGeometry(2.1, 0)), beaconMat);
        beaconOrb.position.y = 7.4;
        beaconOrb.userData = { unitId: u.id };
        const beaconSprite = new THREE.Sprite(
          track(
            new THREE.SpriteMaterial({
              map: makeBeaconPillTexture('แจ้งเตือน', '#c8102e'),
              transparent: true,
              depthTest: false
            })
          )
        );
        beaconSprite.position.set(0, 12.6, 0);
        beaconSprite.scale.set(22, 6.0, 1);
        beaconSprite.renderOrder = 35;
        beaconSprite.userData = { unitId: u.id };
        beaconGroup.add(beaconStem, beaconOrb, beaconSprite);
        beaconGroup.visible = false;
        group.add(beaconGroup);

        // Translucent 3D Cost Tower (visible in COST lens proportional to repair spend)
        const costTowerMat = track(
          new THREE.MeshStandardMaterial({
            color: 0xc8102e,
            emissive: 0x7f1d1d,
            emissiveIntensity: 0.28,
            transparent: true,
            opacity: 0.78,
            roughness: 0.25
          })
        );
        const costTower = new THREE.Mesh(track(new THREE.BoxGeometry(4.4, 1, 4.4)), costTowerMat);
        costTower.position.set(0, c.h + 1, 0);
        costTower.visible = false;
        costTower.userData = { unitId: u.id };
        group.add(costTower);

        scene.add(group);
        nodes.set(u.id, {
          unitId: u.id,
          isHouse: c.isHouse,
          isFloor1Dorm,
          isFloor2Dorm,
          baseLabelX,
          baseLabelY,
          baseLabelZ,
          group,
          baseY: c.y,
          bodyMat,
          roofMat,
          labelSprite,
          selectionRing,
          heatHalo,
          heatHaloMat,
          beaconGroup,
          beaconMat,
          beaconSprite,
          beaconBaseY,
          costTower,
          costTowerMat
        });
      }
      sceneNodesRef.current = nodes;

      // Pointer raycasting
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let downX = 0;
      let downY = 0;

      const findUnitAtPointer = (ev: PointerEvent): string | null => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);

        const activeGroups: THREE.Object3D[] = [];
        for (const [id, node] of sceneNodesRef.current.entries()) {
          if (matchedRef.current.has(id)) {
            activeGroups.push(node.group);
          }
        }
        const hits = raycaster.intersectObjects(activeGroups, true);
        for (const hit of hits) {
          let obj: THREE.Object3D | null = hit.object;
          while (obj) {
            if (typeof obj.userData?.unitId === 'string') {
              return obj.userData.unitId;
            }
            obj = obj.parent;
          }
        }
        return null;
      };

      const onPointerDown = (ev: PointerEvent) => {
        downX = ev.clientX;
        downY = ev.clientY;
      };
      const onPointerUp = (ev: PointerEvent) => {
        if (Math.hypot(ev.clientX - downX, ev.clientY - downY) > 6) return;
        const hitId = findUnitAtPointer(ev);
        if (hitId) onSelectRef.current(hitId);
      };
      const onPointerMove = (ev: PointerEvent) => {
        const hitId = findUnitAtPointer(ev);
        hoveredIdRef.current = hitId;
        renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
        if (hitId) {
          const unit = unitsRef.current.find((u) => u.id === hitId);
          const rect = container.getBoundingClientRect();
          if (unit) {
            setHoveredInfo({ unit, x: ev.clientX - rect.left, y: ev.clientY - rect.top });
          }
        } else {
          setHoveredInfo(null);
        }
      };
      const onPointerLeave = () => {
        hoveredIdRef.current = null;
        setHoveredInfo(null);
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointerup', onPointerUp);
      renderer.domElement.addEventListener('pointermove', onPointerMove);
      renderer.domElement.addEventListener('pointerleave', onPointerLeave);

      const ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const w = Math.max(entry.contentRect.width, 280);
        const h = Math.max(entry.contentRect.height, 360);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      });
      ro.observe(container);

      // Throttled live Compass + Graphic Scale Bar telemetry
      const vDir = new THREE.Vector3();
      const vRight = new THREE.Vector3();
      const vA = new THREE.Vector3();
      const vB = new THREE.Vector3();
      let lastAz = -999;
      let lastScaleM = -1;
      let lastScalePx = -1;

      let rafId = 0;
      const animate = () => {
        rafId = window.requestAnimationFrame(animate);

        if (flyTargetRef.current) {
          camera.position.lerp(flyTargetRef.current.pos, 0.11);
          controls.target.lerp(flyTargetRef.current.lookAt, 0.11);
          if (
            camera.position.distanceTo(flyTargetRef.current.pos) < 0.8 &&
            controls.target.distanceTo(flyTargetRef.current.lookAt) < 0.8
          ) {
            flyTargetRef.current = null;
          }
        }

        const camDist = camera.position.distanceTo(controls.target);
        const isOverviewWide =
          smartLodRef.current && cameraPresetRef.current === 'ALL' && camDist > 265;
        const nowSec = performance.now() * 0.001;
        const explodeLift = explodedFloorsRef.current ? 12.5 : 0;

        // Smoothly lift Dorm 1 & Dorm 2 floor slabs when Exploded Floor mode is active
        for (const slab of dormSlabsRef.current) {
          const targetSlabY = 5.2 + explodeLift * 0.92;
          if (reducedMotionRef.current) slab.position.y = targetSlabY;
          else slab.position.y += (targetSlabY - slab.position.y) * 0.14;
        }

        let phaseIdx = 0;
        for (const [id, node] of sceneNodesRef.current.entries()) {
          phaseIdx += 1;
          const isMatched = matchedRef.current.has(id);
          const isHovered = hoveredIdRef.current === id && isMatched;
          const isSel = selectedRef.current === id;
          const isHigh = highlightRef.current === id;
          const isCand = candidateRef.current.has(id);
          const floorLift = node.isFloor2Dorm ? explodeLift : 0;
          const targetY = node.baseY + floorLift + (isSel ? 0.65 : isHovered ? 0.45 : 0);
          if (reducedMotionRef.current) {
            node.group.position.y = targetY;
          } else {
            node.group.position.y += (targetY - node.group.position.y) * 0.16;
          }

          // Smart distance-based LOD: hide dense normal unit labels when zoomed out far
          const shouldShowPlate =
            isMatched && (!isOverviewWide || isSel || isHovered || isHigh || isCand);
          node.labelSprite.visible = shouldShowPlate;

          if (node.beaconGroup.visible && !reducedMotionRef.current) {
            node.beaconGroup.position.y =
              node.beaconBaseY + Math.sin(nowSec * 2.8 + phaseIdx * 0.9) * 0.95;
          }
        }

        controls.update();
        renderer.render(scene, camera);

        if (onHudRef.current) {
          camera.getWorldDirection(vDir);
          const azDeg = Math.round(THREE.MathUtils.radToDeg(Math.atan2(vDir.x, -vDir.z)));
          vRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
          vA.copy(controls.target);
          vB.copy(controls.target).addScaledVector(vRight, 100);
          vA.project(camera);
          vB.project(camera);
          const pxPer100m = Math.abs(vB.x - vA.x) * 0.5 * renderer.domElement.clientWidth;
          const candidates = [20, 50, 100, 200, 300];
          let best = 100;
          for (const cand of candidates) {
            const px = pxPer100m * (cand / 100);
            if (px >= 56 && px <= 165) {
              best = cand;
              break;
            }
          }
          const barPx = Math.round(Math.max(44, Math.min(168, pxPer100m * (best / 100))));
          if (Math.abs(azDeg - lastAz) >= 2 || best !== lastScaleM || Math.abs(barPx - lastScalePx) >= 3) {
            lastAz = azDeg;
            lastScaleM = best;
            lastScalePx = barPx;
            onHudRef.current({ azimuthDeg: azDeg, scaleMeters: best, scalePx: barPx });
          }
        }
      };
      animate();

      return () => {
        window.cancelAnimationFrame(rafId);
        ro.disconnect();
        controls.removeEventListener('start', onControlStart);
        controls.dispose();
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('pointermove', onPointerMove);
        renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
        for (const node of sceneNodesRef.current.values()) {
          (node.labelSprite.material as THREE.SpriteMaterial).map?.dispose();
          (node.beaconSprite.material as THREE.SpriteMaterial).map?.dispose();
        }
        for (const res of disposables) res.dispose();
        renderer.dispose();
        sceneNodesRef.current.clear();
        dormSlabsRef.current = [];
        satMatRef.current = null;
        satPlaneRef.current = null;
        grpTreesRef.current = null;
        grpContextRef.current = null;
        grpGridRef.current = null;
        grpLabelsRef.current = null;
      };
    }, [unitIdsKey]);

    // Sync site-plan overlay layer controls dynamically without rebuilding scene
    useEffect(() => {
      if (satMatRef.current) satMatRef.current.opacity = satelliteOpacity;
      if (satPlaneRef.current) satPlaneRef.current.visible = satelliteOpacity > 0;
    }, [satelliteOpacity]);

    useEffect(() => {
      if (grpTreesRef.current) grpTreesRef.current.visible = showTrees;
    }, [showTrees]);

    useEffect(() => {
      if (grpContextRef.current) grpContextRef.current.visible = showContextBuildings;
    }, [showContextBuildings]);

    useEffect(() => {
      if (grpGridRef.current) grpGridRef.current.visible = showBoundaryGrid;
    }, [showBoundaryGrid]);

    useEffect(() => {
      if (grpLabelsRef.current) grpLabelsRef.current.visible = showZoneLabels;
    }, [showZoneLabels]);

    // Sync live 5-lens palettes, dimming, selection/candidate rings, 3D beacons, cost towers & badges
    useEffect(() => {
      const maxCostSpend = Math.max(
        10000,
        ...units.map((item) => {
          const cs = costByUnit?.[item.id];
          return Math.max(cs?.actualTotal ?? 0, cs?.estimatedTotal ?? 0);
        })
      );

      for (const u of units) {
        const node = sceneNodesRef.current.get(u.id);
        if (!node) continue;

        const matched = matchedUnitIds.has(u.id);
        const isSelected = u.id === selectedUnitId;
        const isHighlighted = u.id === highlightUnitId;
        const isCandidate = Boolean(candidateUnitIds?.has(u.id));
        const stat = heatmapStatsByUnit?.[u.id];
        const count = stat?.count ?? 0;
        const heatTier = stat?.tier ?? HEATMAP_TIERS.NONE;
        const unitCost = costByUnit?.[u.id];
        const beacon = alertBeaconsByUnit?.[u.id];

        const occs = occupantsByUnit?.get(u.id) || [];
        const hh = occs[0] || householdsByUnit.get(u.id);
        const usedBeds =
          occs.length > 0
            ? occs.reduce((s, o) => s + (Number(o.householdSize) || 1), 0)
            : hh
              ? hh.householdSize
              : 0;

        const isHeatmap = layerMode === 'HEATMAP';
        const isDept = layerMode === 'DEPARTMENT';
        const isCost = layerMode === 'COST';
        const isContext = layerMode === 'CONTEXT';

        const costInfo = getCostPalette(unitCost);
        const ctxInfo = getContextPalette(u, occs);
        const pal = isHeatmap
          ? { body: heatTier.threeBodyHex, roof: heatTier.threeRoofHex, border: heatTier.strokeHex }
          : isDept
            ? getDepartmentPalette(u, hh)
            : isCost
              ? costInfo
              : isContext
                ? ctxInfo
                : getStatusPalette(u);

        const nextTransparent = !matched;
        if (node.bodyMat.transparent !== nextTransparent) {
          node.bodyMat.transparent = nextTransparent;
          node.bodyMat.needsUpdate = true;
        }
        if (node.roofMat.transparent !== nextTransparent) {
          node.roofMat.transparent = nextTransparent;
          node.roofMat.needsUpdate = true;
        }

        node.bodyMat.color.setHex(pal.body);
        node.roofMat.color.setHex(pal.roof);
        node.bodyMat.opacity = matched ? 1 : 0.14;
        node.roofMat.opacity = matched ? 1 : 0.16;
        node.bodyMat.depthWrite = matched;
        node.roofMat.depthWrite = matched;

        node.selectionRing.visible = matched && (isSelected || isHighlighted || isCandidate);
        (node.selectionRing.material as THREE.MeshBasicMaterial).color.setHex(
          isHighlighted ? 0xc8102e : isCandidate ? 0x059669 : 0x0f172a
        );

        if (isHeatmap && matched && count > 0) {
          node.heatHalo.visible = true;
          const xzExpand = heatTier.level === 'HIGH' ? 1.05 : heatTier.level === 'MEDIUM' ? 1.02 : 1.0;
          const yExpand = heatTier.level === 'HIGH' ? 1.5 : heatTier.level === 'MEDIUM' ? 1.2 : 0.85;
          node.heatHalo.scale.set(xzExpand, yExpand, xzExpand);
          node.heatHaloMat.color.setHex(heatTier.threePillarHex);
          node.heatHaloMat.emissive.setHex(heatTier.level === 'HIGH' ? 0x7f1d1d : heatTier.threeRoofHex);
          node.heatHaloMat.emissiveIntensity =
            heatTier.level === 'HIGH' ? 0.55 : heatTier.level === 'MEDIUM' ? 0.32 : 0.18;
        } else {
          node.heatHalo.visible = false;
        }

        // 3D Cost Tower (shown in COST lens proportional to repair spend)
        const spend = Math.max(unitCost?.actualTotal ?? 0, unitCost?.estimatedTotal ?? 0);
        if (isCost && matched && spend > 0) {
          const towerH = Math.max(3.5, Math.round((spend / maxCostSpend) * 26));
          node.costTower.visible = true;
          node.costTower.scale.set(1, towerH, 1);
          node.costTower.position.y = (node.isHouse ? 6.4 : 5.4) + towerH / 2;
          node.costTowerMat.color.setHex(costInfo.roof);
          node.costTowerMat.emissive.setHex(costInfo.roof);
        } else {
          node.costTower.visible = false;
        }

        // 3D Floating Alert Beacon Pin
        if (beacon && matched) {
          node.beaconGroup.visible = true;
          node.beaconMat.color.set(beacon.colorHex);
          node.beaconMat.emissive.set(beacon.colorHex);
          const bMat = node.beaconSprite.material as THREE.SpriteMaterial;
          bMat.map?.dispose();
          bMat.map = makeBeaconPillTexture(beacon.label, beacon.colorHex);
          bMat.needsUpdate = true;
        } else {
          node.beaconGroup.visible = false;
        }

        const subText = isHeatmap
          ? heatTier.label
          : isCost
            ? spend > 0
              ? `${Math.round(spend).toLocaleString('th-TH')} ฿`
              : 'ไม่มีค่าซ่อม'
            : isContext
              ? ctxInfo.sub
              : isDept
                ? hh
                  ? (DEPT_LABELS[hh.originDepartment] || hh.originDepartment).replace('ฝ่าย', '')
                  : u.occupancyStatus === 'VACANT'
                    ? 'ว่าง'
                    : 'จองแล้ว'
                : u.maintenanceStatus === 'MAJOR_REPAIR'
                  ? 'ชำรุดหนัก'
                  : u.occupancyStatus === 'VACANT'
                    ? 'ว่าง'
                    : u.occupancyStatus === 'RESERVED'
                      ? 'จองแล้ว'
                      : canSeeNames && hh
                        ? hh.residentName.replace(/^(นาย|นางสาว|นาง|คุณ)/, '').split(' ')[0]
                        : u.type === 'DORM' && u.capacity > 1 && usedBeds > 0 && usedBeds < u.capacity
                          ? `แชร์ ${usedBeds}/${u.capacity} คน`
                          : hh
                            ? (DEPT_LABELS[hh.originDepartment] || hh.originDepartment).replace('ฝ่าย', '')
                            : 'มีผู้พัก';

        const badgeSpec: LabelCircleBadge | undefined = isHeatmap
          ? {
              text: String(count),
              bgHex: heatTier.pillBgHex,
              textHex: heatTier.pillTextHex,
              ringHex: heatTier.level === 'NONE' ? '#94a3b8' : '#ffffff'
            }
          : isCost && (unitCost?.jrPendingCount ?? 0) > 0
            ? { text: 'JR', bgHex: '#d97706', textHex: '#ffffff', ringHex: '#ffffff' }
            : u.maintenanceStatus === 'HAZARDOUS'
              ? { text: '!', bgHex: '#c2410c', textHex: '#ffffff', ringHex: '#ffffff' }
              : u.maintenanceStatus === 'URGENT'
                ? { text: '!', bgHex: '#d97706', textHex: '#ffffff', ringHex: '#ffffff' }
                : undefined;

        node.labelSprite.position.set(node.baseLabelX, node.baseLabelY, node.baseLabelZ);
        const scaleMult = isSelected || isHighlighted || isCandidate ? 1.12 : 1;
        node.labelSprite.scale.set(
          (node.isHouse ? 16.5 : 14.5) * scaleMult,
          (node.isHouse ? 6.5 : 5.7) * scaleMult,
          1
        );
        node.labelSprite.renderOrder = isSelected || isHighlighted ? 30 : node.isFloor1Dorm ? 22 : 15;

        const spMat = node.labelSprite.material as THREE.SpriteMaterial;
        spMat.depthTest = !(matched && node.isFloor1Dorm);
        spMat.map?.dispose();
        spMat.map = makeLabelTexture(
          u.id,
          subText,
          pal.border,
          isSelected || isHighlighted,
          isHeatmap ? heatTier.level === 'HIGH' : u.maintenanceStatus === 'HAZARDOUS',
          badgeSpec
        );
        spMat.opacity = matched ? 1 : 0.12;
        spMat.needsUpdate = true;
      }
    }, [
      units,
      householdsByUnit,
      occupantsByUnit,
      matchedUnitIds,
      selectedUnitId,
      highlightUnitId,
      candidateUnitIds,
      layerMode,
      heatmapStatsByUnit,
      costByUnit,
      alertBeaconsByUnit,
      canSeeNames
    ]);

    // Smooth camera preset focus (shifts East slightly when left side panel is open on desktop)
    useEffect(() => {
      const preset = CAMERA_PRESETS[cameraPreset] || CAMERA_PRESETS.ALL;
      const isDesktop = (containerRef.current?.clientWidth || window.innerWidth) >= 768;
      const xShift = sidePanelOffset && isDesktop ? -42 : 0;
      triggerCamera(
        [preset.pos[0] + xShift * 0.55, preset.pos[1], preset.pos[2]],
        [preset.target[0] + xShift, preset.target[1], preset.target[2]]
      );
    }, [cameraPreset, sidePanelOffset]);

    if (webglError) {
      return (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-8 text-center space-y-3">
          <div className="font-bold text-slate-900">เบราว์เซอร์นี้แสดงแผนผังแบบ 3 มิติไม่ได้</div>
          {onFallback2D && (
            <button type="button" onClick={onFallback2D} className="btn-primary text-sm">
              ดูแผนผัง 2 มิติแทน
            </button>
          )}
        </div>
      );
    }

    const hoveredOccupants = hoveredInfo
      ? occupantsByUnit?.get(hoveredInfo.unit.id) ||
        (householdsByUnit.get(hoveredInfo.unit.id) ? [householdsByUnit.get(hoveredInfo.unit.id)!] : [])
      : [];
    const hoveredHeatStat = hoveredInfo ? heatmapStatsByUnit?.[hoveredInfo.unit.id] : undefined;
    const containerWidth = containerRef.current?.clientWidth || 1000;

    return (
      <div
        className={
          fullViewport
            ? 'relative w-full h-full overflow-hidden bg-[#dfe8f0]'
            : 'relative rounded-xl border border-slate-200 overflow-hidden bg-[#dfe8f0]'
        }
      >
        {showEmbeddedControls && (
          <div className="absolute top-3 right-3 z-10 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => triggerCamera(CAMERA_PRESETS.ALL.pos, CAMERA_PRESETS.ALL.target)}
              aria-label="มุมมอง 3 มิติมาตรฐาน"
              className="inline-flex items-center gap-1 min-h-[44px] px-3 rounded-xl bg-white/95 border border-slate-300 text-slate-800 text-xs font-semibold shadow-xs hover:bg-white cursor-pointer"
            >
              <Box className="w-3.5 h-3.5 text-[#c8102e]" aria-hidden="true" />
              <span>3D</span>
            </button>
            <button
              type="button"
              onClick={() => triggerCamera([82, 680, -48], [82, 0, -52])}
              aria-label="มุมมองด้านบน"
              className="inline-flex items-center gap-1 min-h-[44px] px-3 rounded-xl bg-white/95 border border-slate-300 text-slate-800 text-xs font-semibold shadow-xs hover:bg-white cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5 text-slate-700" aria-hidden="true" />
              <span>มุมบน</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const targetUnit = units.find((u) => u.id === selectedUnitId);
                if (!targetUnit) return;
                const c = getUnit3DCoords(targetUnit, units);
                triggerCamera([c.x + 52, c.y + 42, c.z + 36], [c.x, c.y + 2, c.z]);
              }}
              aria-label="ซูมไปห้องที่เลือก"
              className="inline-flex items-center gap-1 min-h-[44px] px-3 rounded-xl bg-white/95 border border-slate-300 text-slate-800 text-xs font-semibold shadow-xs hover:bg-white cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5 text-slate-700" aria-hidden="true" />
              <span>ซูมห้องที่เลือก</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const preset = CAMERA_PRESETS[cameraPreset] || CAMERA_PRESETS.ALL;
                triggerCamera(preset.pos, preset.target);
              }}
              aria-label="รีเซ็ตมุมกล้อง"
              className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] px-2.5 rounded-xl bg-white/95 border border-slate-300 text-slate-800 shadow-xs hover:bg-white cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <div
          ref={containerRef}
          className={fullViewport ? 'w-full h-full min-h-[420px]' : 'w-full h-[420px] sm:h-[480px]'}
          role="img"
          aria-label={`แผนผัง 3 มิติ โซนบ้านพักพนักงาน SCG ทุ่งสง (ผังประมาณการจากภาพถ่ายดาวเทียม) ${units.length} หน่วย`}
        />

        {showEmbeddedControls && (
          <div className="absolute bottom-3 left-3 z-10 pointer-events-none px-3 py-1.5 rounded-lg bg-white/90 border border-slate-200 text-xs font-medium text-slate-700 shadow-xs">
            ลากเพื่อหมุน • เลื่อนล้อเมาส์เพื่อซูม • คลิกบ้าน/ห้องเพื่อดูรายละเอียด
          </div>
        )}

        {hoveredInfo && (
          <div
            className="absolute z-20 pointer-events-none px-3 py-2 rounded-xl bg-slate-900/95 text-white text-xs shadow-lg max-w-[240px]"
            style={{
              left: Math.min(hoveredInfo.x + 14, Math.max(24, containerWidth - 255)),
              top: Math.max(hoveredInfo.y - 64, 80)
            }}
          >
            <div className="font-bold text-sm">
              {hoveredInfo.unit.id} • {hoveredInfo.unit.typeLabel}
            </div>
            {layerMode === 'HEATMAP' && hoveredHeatStat ? (
              <>
                <div className="text-amber-200 font-semibold mt-0.5">
                  ความถี่รวม {hoveredHeatStat.count} ครั้ง ({hoveredHeatStat.tier.label})
                  {hoveredHeatStat.openCount > 0 ? ` • ค้าง ${hoveredHeatStat.openCount}` : ''}
                </div>
                <div className="text-slate-300 mt-0.5">คลิกเพื่อดูรายละเอียดซ่อมแยกตามหมวดหมู่</div>
              </>
            ) : (
              <>
                <div className="text-slate-200 mt-0.5">
                  {OCCUPANCY_META[hoveredInfo.unit.occupancyStatus].label} •{' '}
                  {MAINTENANCE_META[hoveredInfo.unit.maintenanceStatus].label}
                </div>
                {hoveredOccupants.map((occ) => (
                  <div key={occ.id} className="text-slate-300 mt-0.5">
                    {canSeeNames
                      ? `${occ.residentName} (${DEPT_LABELS[occ.originDepartment]})`
                      : DEPT_LABELS[occ.originDepartment]}
                  </div>
                ))}
              </>
            )}
          </div>
        )}
      </div>
    );
  }
);

VillageMap3D.displayName = 'VillageMap3D';
