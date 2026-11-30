import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Box, Compass, Maximize2, RotateCcw } from 'lucide-react';
import type { Household, HousingUnit, UnitRepairFrequencyStat } from '../domain/types';
import { HEATMAP_TIERS } from '../domain/housingRules';
import { DEPT_LABELS, MAINTENANCE_META, OCCUPANCY_META } from '../domain/formatters';

export type FloorCameraPreset = 'ALL' | 'HOUSE' | 'D1_F2' | 'D1_F1' | 'D2_F2' | 'D2_F1';
export type MapLayerMode = 'STATUS' | 'HEATMAP';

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
  cameraPreset: FloorCameraPreset;
  readOnly?: boolean;
  layerMode?: MapLayerMode;
  heatmapStatsByUnit?: Record<string, UnitRepairFrequencyStat>;
  fullViewport?: boolean;
  showEmbeddedControls?: boolean;
  sidePanelOffset?: boolean;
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
  isHouse: boolean;
}

const CAMERA_PRESETS: Record<
  FloorCameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  ALL: { pos: [0.5, 31.0, 29.0], target: [0.5, 0.5, 0.2] },
  HOUSE: { pos: [-5.5, 16, 17.5], target: [-5.5, 0.5, -1.8] },
  D1_F2: { pos: [10.5, 11.2, 6.5], target: [10.5, 2.8, -4.4] },
  D1_F1: { pos: [10.5, 7.6, 5.2], target: [10.5, 1.0, -3.4] },
  D2_F2: { pos: [10.5, 11.5, 15.8], target: [10.5, 2.8, 4.4] },
  D2_F1: { pos: [10.5, 8.2, 14.8], target: [10.5, 1.0, 5.4] }
};

function getUnit3DCoords(u: HousingUnit, allUnits: HousingUnit[]): Unit3DPos {
  const mA = /^A-(\d+)$/.exec(u.id);
  if (mA) {
    const idx = Number(mA[1]) - 101;
    if (idx >= 0 && idx < 5) {
      return { x: -12.5 + idx * 3.5, y: 0, z: -5.4, w: 2.5, h: 1.7, d: 2.4, isHouse: true };
    }
  }
  const mB = /^B-(\d+)$/.exec(u.id);
  if (mB) {
    const idx = Number(mB[1]) - 101;
    if (idx >= 0 && idx < 5) {
      return { x: -12.5 + idx * 3.5, y: 0, z: 0.8, w: 2.5, h: 1.7, d: 2.4, isHouse: true };
    }
  }
  const mD1 = /^D1-(\d+)$/.exec(u.id);
  if (mD1) {
    const num = Number(mD1[1]);
    const col = (num % 100) - 1; // 0..3
    const floor = Math.floor(num / 100); // 1 or 2
    if (col >= 0 && col < 4 && (floor === 1 || floor === 2)) {
      return {
        x: 6.4 + col * 2.75,
        y: floor === 2 ? 2.25 : 0.05,
        z: -4.4,
        w: 2.45,
        h: 1.95,
        d: 3.1,
        isHouse: false
      };
    }
  }
  const mD2 = /^D2-(\d+)$/.exec(u.id);
  if (mD2) {
    const num = Number(mD2[1]);
    const col = (num % 100) - 1; // 0..2
    const floor = Math.floor(num / 100); // 1 or 2
    if (col >= 0 && col < 3 && (floor === 1 || floor === 2)) {
      return {
        x: 7.2 + col * 3.3,
        y: floor === 2 ? 2.25 : 0.05,
        z: 4.4,
        w: 2.95,
        h: 1.95,
        d: 3.1,
        isHouse: false
      };
    }
  }

  // Dynamically registered / expansion units placed in a clean front expansion row
  const customList = allUnits.filter((item) => {
    const isBaseA = /^A-(10[1-5])$/.test(item.id);
    const isBaseB = /^B-(10[1-5])$/.test(item.id);
    const isBaseD1 = /^D1-([12]0[1-4])$/.test(item.id);
    const isBaseD2 = /^D2-([12]0[1-3])$/.test(item.id);
    return !(isBaseA || isBaseB || isBaseD1 || isBaseD2);
  });
  const extraIdx = Math.max(
    0,
    customList.findIndex((item) => item.id === u.id)
  );
  const col = extraIdx % 5;
  const row = Math.floor(extraIdx / 5);
  return {
    x: -11.5 + col * 4.4,
    y: u.type === 'DORM' && u.floor >= 2 ? 2.25 : 0,
    z: 9.8 + row * 4.0,
    w: u.type === 'HOUSE' ? 2.5 : 2.7,
    h: u.type === 'HOUSE' ? 1.7 : 1.95,
    d: u.type === 'HOUSE' ? 2.4 : 2.9,
    isHouse: u.type === 'HOUSE'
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
  return { body: 0xe2e8f0, roof: 0x475569, border: '#475569' };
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

  // Rounded badge pill
  const r = 24;
  const pad = 10;
  const w = canvas.width - pad * 2;
  const h = canvas.height - pad * 2;
  ctx.beginPath();
  ctx.roundRect(pad, pad, w, h, r);
  ctx.fillStyle = isSelected ? '#0f172a' : 'rgba(255, 255, 255, 0.97)';
  ctx.fill();
  ctx.lineWidth = isSelected ? 7 : 4.5;
  ctx.strokeStyle = hasHazard ? '#c2410c' : isSelected ? '#c8102e' : borderHex;
  ctx.stroke();

  const textCenterX = badge ? 124 : canvas.width / 2;

  // Unit ID
  ctx.fillStyle = isSelected ? '#ffffff' : '#0f172a';
  ctx.font = badge
    ? '700 37px "Noto Sans Thai", "Sarabun", sans-serif'
    : '700 40px "Noto Sans Thai", "Sarabun", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, textCenterX, 46);

  // Short sub status
  ctx.fillStyle = isSelected ? '#e2e8f0' : '#334155';
  ctx.font = badge
    ? '600 22px "Noto Sans Thai", "Sarabun", sans-serif'
    : '600 25px "Noto Sans Thai", "Sarabun", sans-serif';
  ctx.fillText(sub, textCenterX, 86, badge ? 196 : 272);

  // Right-side circular count or '!' alert badge
  if (badge) {
    const cx = 262;
    const cy = canvas.height / 2;
    const rad = 28;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fillStyle = badge.bgHex;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = badge.ringHex || '#ffffff';
    ctx.stroke();

    ctx.fillStyle = badge.textHex;
    ctx.font = '800 32px "Noto Sans Thai", "Sarabun", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badge.text, cx, cy + 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeZoneSignTexture(title: string, accent = '#0f172a'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 84;
  const ctx = canvas.getContext('2d')!;
  ctx.beginPath();
  ctx.roundRect(6, 8, 500, 68, 16);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = accent;
  ctx.stroke();

  ctx.fillStyle = accent;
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
  unitHeight: number;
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
      cameraPreset,
      readOnly = false,
      layerMode = 'STATUS',
      heatmapStatsByUnit,
      fullViewport = false,
      showEmbeddedControls = false,
      sidePanelOffset = false,
      onSelectUnit,
      onFallback2D
    },
    ref
  ) => {
  const unitIdsKey = units.map((u) => u.id).join(',');
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglError, setWebglError] = useState(false);
  const [hoveredInfo, setHoveredInfo] = useState<{
    unit: HousingUnit;
    x: number;
    y: number;
  } | null>(null);

  // Refs shared between React updates and Three.js render loop
  const onSelectRef = useRef(onSelectUnit);
  onSelectRef.current = onSelectUnit;
  const unitsRef = useRef(units);
  unitsRef.current = units;
  const matchedRef = useRef(matchedUnitIds);
  matchedRef.current = matchedUnitIds;
  const selectedRef = useRef(selectedUnitId);
  selectedRef.current = selectedUnitId;

  const sceneNodesRef = useRef<Map<string, BuiltUnitNode>>(new Map());
  const flyTargetRef = useRef<{
    pos: THREE.Vector3;
    lookAt: THREE.Vector3;
  } | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const hoveredIdRef = useRef<string | null>(null);
  const reducedMotionRef = useRef(false);

  // Trigger camera transition helper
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

  // Expose Google Maps camera controls to parent toolbar
  useImperativeHandle(ref, () => ({
    zoomIn: () => {
      const cam = cameraRef.current;
      const ctrl = controlsRef.current;
      if (!cam || !ctrl) return;
      const offset = cam.position.clone().sub(ctrl.target);
      const nextDist = Math.max(8.5, offset.length() * 0.78);
      offset.setLength(nextDist);
      const nextPos = ctrl.target.clone().add(offset);
      triggerCamera([nextPos.x, nextPos.y, nextPos.z], [ctrl.target.x, ctrl.target.y, ctrl.target.z]);
    },
    zoomOut: () => {
      const cam = cameraRef.current;
      const ctrl = controlsRef.current;
      if (!cam || !ctrl) return;
      const offset = cam.position.clone().sub(ctrl.target);
      const nextDist = Math.min(42, offset.length() * 1.28);
      offset.setLength(nextDist);
      const nextPos = ctrl.target.clone().add(offset);
      triggerCamera([nextPos.x, nextPos.y, nextPos.z], [ctrl.target.x, ctrl.target.y, ctrl.target.z]);
    },
    topDown: () => {
      triggerCamera([0.5, 34, 0.6], [0.5, 0, 0.2]);
    },
    focusSelected: (unitIdOverride?: string) => {
      const id = unitIdOverride ?? selectedRef.current;
      if (!id) return;
      const targetUnit = unitsRef.current.find((u) => u.id === id);
      if (!targetUnit) return;
      const c = getUnit3DCoords(targetUnit, unitsRef.current);
      triggerCamera([c.x + 5.5, c.y + 7.5, c.z + 8.5], [c.x, c.y + 1, c.z]);
    },
    resetView: () => {
      const preset = CAMERA_PRESETS[cameraPreset] || CAMERA_PRESETS.ALL;
      triggerCamera(preset.pos, preset.target);
    }
  }));

  // Mount Three.js Scene once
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
    renderer.toneMappingExposure = 1.04;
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
    scene.background = new THREE.Color(0xf1f5f9);
    scene.fog = new THREE.Fog(0xf1f5f9, 44, 88);

    const camera = new THREE.PerspectiveCamera(40, initW / initH, 0.5, 140);
    camera.position.set(...CAMERA_PRESETS.ALL.pos);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2.25;
    controls.minPolarAngle = 0.2;
    controls.minDistance = 8.5;
    controls.maxDistance = 42;
    controls.target.set(...CAMERA_PRESETS.ALL.target);
    controls.update();
    controlsRef.current = controls;

    // Cancel scripted fly-to if user drags/zooms manually
    const onControlStart = () => {
      flyTargetRef.current = null;
    };
    controls.addEventListener('start', onControlStart);

    // Track disposable GPU resources cleanly
    const disposables: { dispose: () => void }[] = [];
    const track = <T extends { dispose: () => void }>(res: T): T => {
      disposables.push(res);
      return res;
    };

    // Architectural studio lighting
    const hemi = new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 1.05);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffffff, 1.15);
    sun.position.set(16, 28, 18);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 4;
    sun.shadow.camera.far = 65;
    const d = 22;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    scene.add(sun);

    const fillLight = new THREE.DirectionalLight(0xe2e8f0, 0.45);
    fillLight.position.set(-18, 12, -14);
    scene.add(fillLight);

    // Campus Ground Plinth
    const groundGeo = track(new THREE.BoxGeometry(36, 0.5, 22));
    const groundMat = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.92 }));
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.set(0.5, -0.26, 0.2);
    ground.receiveShadow = true;
    scene.add(ground);

    // Subtle Campus Lawn Pads
    const lawnMat = track(new THREE.MeshStandardMaterial({ color: 0xdcece2, roughness: 0.95 }));
    const houseLawnA = new THREE.Mesh(track(new THREE.BoxGeometry(18.2, 0.08, 4.2)), lawnMat);
    houseLawnA.position.set(-5.5, 0.02, -5.4);
    houseLawnA.receiveShadow = true;
    scene.add(houseLawnA);

    const houseLawnB = new THREE.Mesh(track(new THREE.BoxGeometry(18.2, 0.08, 4.2)), lawnMat);
    houseLawnB.position.set(-5.5, 0.02, 0.8);
    houseLawnB.receiveShadow = true;
    scene.add(houseLawnB);

    const dormPadMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 }));
    const dormPad1 = new THREE.Mesh(track(new THREE.BoxGeometry(11.8, 0.1, 4.4)), dormPadMat);
    dormPad1.position.set(10.5, 0.03, -4.4);
    dormPad1.receiveShadow = true;
    scene.add(dormPad1);

    const dormPad2 = new THREE.Mesh(track(new THREE.BoxGeometry(11.8, 0.1, 4.4)), dormPadMat);
    dormPad2.position.set(10.5, 0.03, 4.4);
    dormPad2.receiveShadow = true;
    scene.add(dormPad2);

    // Internal Village Road + Dashed Lane Marking
    const roadMat = track(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88 }));
    const mainRoad = new THREE.Mesh(track(new THREE.BoxGeometry(20, 0.06, 2.0)), roadMat);
    mainRoad.position.set(-5.2, 0.02, -2.3);
    mainRoad.receiveShadow = true;
    scene.add(mainRoad);

    const crossRoad = new THREE.Mesh(track(new THREE.BoxGeometry(2.0, 0.06, 17.5)), roadMat);
    crossRoad.position.set(3.8, 0.02, 0.2);
    crossRoad.receiveShadow = true;
    scene.add(crossRoad);

    const dashMat = track(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const dashGeo = track(new THREE.BoxGeometry(1.1, 0.02, 0.12));
    for (let i = 0; i < 9; i++) {
      const dash = new THREE.Mesh(dashGeo, dashMat);
      dash.position.set(-13.5 + i * 2.1, 0.06, -2.3);
      scene.add(dash);
    }

    // SCG Security Gate & Factory Exit Landmark
    const gateGroup = new THREE.Group();
    const gateHouse = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.6, 1.35, 1.8)),
      track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }))
    );
    gateHouse.position.set(-7.5, 0.7, 6.6);
    gateHouse.castShadow = true;
    gateGroup.add(gateHouse);

    const gateRoof = new THREE.Mesh(
      track(new THREE.BoxGeometry(3.3, 0.28, 2.4)),
      track(new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.45 }))
    );
    gateRoof.position.set(-7.5, 1.5, 6.6);
    gateRoof.castShadow = true;
    gateGroup.add(gateRoof);

    const barrier = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.8, 0.12, 0.12)),
      track(new THREE.MeshStandardMaterial({ color: 0xef4444 }))
    );
    barrier.position.set(-4.6, 0.8, 6.6);
    gateGroup.add(barrier);

    const gateSignTex = track(makeZoneSignTexture('ป้อม รปภ. • ทางออกโรงงาน SCG', '#c8102e'));
    const gateSign = new THREE.Sprite(track(new THREE.SpriteMaterial({ map: gateSignTex, depthTest: false })));
    gateSign.scale.set(6.2, 1.05, 1);
    gateSign.position.set(-6.0, 2.6, 6.6);
    gateGroup.add(gateSign);
    scene.add(gateGroup);

    // Zone Header Signs
    const addZoneSign = (text: string, x: number, y: number, z: number, color = '#1e293b') => {
      const tex = track(makeZoneSignTexture(text, color));
      const sp = new THREE.Sprite(track(new THREE.SpriteMaterial({ map: tex, depthTest: true })));
      sp.scale.set(5.4, 0.9, 1);
      sp.position.set(x, y, z);
      sp.renderOrder = 8;
      scene.add(sp);
    };
    addZoneSign('โซนบ้านพักเดี่ยว (ซอย A–B)', -5.5, 3.8, -8.4);
    addZoneSign('หอพักชาย อาคาร 1 (2 ชั้น)', 10.5, 6.4, -4.4);
    addZoneSign('หอพักหญิง อาคาร 2 (2 ชั้น)', 10.5, 0.9, 9.2);

    // Stylized Architectural Trees around perimeter
    const trunkGeo = track(new THREE.CylinderGeometry(0.12, 0.16, 0.7, 6));
    const trunkMat = track(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 }));
    const crownGeo = track(new THREE.ConeGeometry(0.65, 1.55, 7));
    const crownMat = track(new THREE.MeshStandardMaterial({ color: 0x2f855a, roughness: 0.85 }));
    const treeSpots: [number, number][] = [
      [-15.5, -7.2],
      [-15.5, -2.3],
      [-15.5, 3.2],
      [-15.5, 6.8],
      [0.8, 6.8],
      [16.2, -7.2],
      [16.2, 0.0],
      [16.2, 7.2]
    ];
    for (const [tx, tz] of treeSpots) {
      const tGroup = new THREE.Group();
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 0.35;
      trunk.castShadow = true;
      const crown = new THREE.Mesh(crownGeo, crownMat);
      crown.position.y = 1.35;
      crown.castShadow = true;
      tGroup.add(trunk, crown);
      tGroup.position.set(tx, 0, tz);
      scene.add(tGroup);
    }

    // Dorm floor separator slabs (subtle structural clarity)
    const slabMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.7 }));
    const d1Slab = new THREE.Mesh(track(new THREE.BoxGeometry(11.1, 0.18, 3.3)), slabMat);
    d1Slab.position.set(10.52, 2.12, -4.4);
    scene.add(d1Slab);
    const d2Slab = new THREE.Mesh(track(new THREE.BoxGeometry(10.2, 0.18, 3.3)), slabMat);
    d2Slab.position.set(10.5, 2.12, 4.4);
    scene.add(d2Slab);

    // Shared materials for units
    const windowMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3 }));

    // Build all Interactive Unit Groups (including newly registered expansion units)
    const nodes = new Map<string, BuiltUnitNode>();
    for (const u of unitsRef.current) {
      const c = getUnit3DCoords(u, unitsRef.current);
      const pal = getStatusPalette(u);
      const group = new THREE.Group();
      group.position.set(c.x, c.y, c.z);
      group.userData = { unitId: u.id };

      const bodyMat = track(
        new THREE.MeshStandardMaterial({
          color: pal.body,
          roughness: 0.58,
          metalness: 0.05,
          transparent: false,
          opacity: 1
        })
      );
      const roofMat = track(
        new THREE.MeshStandardMaterial({
          color: pal.roof,
          roughness: 0.5,
          metalness: 0.08,
          transparent: false,
          opacity: 1
        })
      );

      // Main unit volume
      const bodyMesh = new THREE.Mesh(track(new THREE.BoxGeometry(c.w, c.h, c.d)), bodyMat);
      bodyMesh.position.y = c.h / 2;
      bodyMesh.castShadow = true;
      bodyMesh.receiveShadow = true;
      bodyMesh.userData = { unitId: u.id };
      group.add(bodyMesh);

      // Roof geometry (pitched pyramid for single houses, crisp cornice roof for dorm rooms)
      if (c.isHouse) {
        const roofMesh = new THREE.Mesh(track(new THREE.ConeGeometry(c.w * 0.78, 1.05, 4)), roofMat);
        roofMesh.rotation.y = Math.PI / 4;
        roofMesh.position.y = c.h + 0.52;
        roofMesh.castShadow = true;
        roofMesh.userData = { unitId: u.id };
        group.add(roofMesh);
      } else {
        const capMesh = new THREE.Mesh(track(new THREE.BoxGeometry(c.w + 0.1, 0.22, c.d + 0.1)), roofMat);
        capMesh.position.y = c.h + 0.06;
        capMesh.castShadow = true;
        capMesh.userData = { unitId: u.id };
        group.add(capMesh);
      }

      // Front architectural window band
      const winMesh = new THREE.Mesh(track(new THREE.BoxGeometry(c.w * 0.56, 0.42, 0.08)), windowMat);
      winMesh.position.set(0, c.h * 0.55, c.d / 2 + 0.02);
      winMesh.userData = { unitId: u.id };
      group.add(winMesh);

      // Selection highlight ground ring
      const ringGeo = track(new THREE.RingGeometry(Math.max(c.w, c.d) * 0.58, Math.max(c.w, c.d) * 0.72, 4));
      ringGeo.rotateX(-Math.PI / 2);
      ringGeo.rotateY(Math.PI / 4);
      const ringMat = track(
        new THREE.MeshBasicMaterial({
          color: 0xc8102e,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9
        })
      );
      const selectionRing = new THREE.Mesh(ringGeo, ringMat);
      selectionRing.position.y = 0.07;
      selectionRing.visible = false;
      group.add(selectionRing);

      // Glowing Ground Halo Frame for Heatmap mode (clean perimeter plinth at base, zero awkward roof/wall bars)
      const haloW = c.isHouse ? c.w + 0.52 : c.w + 0.22;
      const haloD = c.d + 0.42;
      const heatHaloGeo = track(new THREE.BoxGeometry(haloW, 0.09, haloD));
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
      heatHalo.position.set(0, 0.04, 0);
      heatHalo.visible = false;
      heatHalo.userData = { unitId: u.id };
      group.add(heatHalo);

      // Floating Unit Label Sprite (Floor 1 dorm labels mount outside in front of balcony so they never sit inside Floor 2!)
      const isFloor1Dorm = !c.isHouse && u.floor === 1;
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
      const spMat = track(
        new THREE.SpriteMaterial({
          map: tex,
          transparent: true,
          alphaTest: 0.08,
          depthTest: true
        })
      );
      const labelSprite = new THREE.Sprite(spMat);
      const baseLabelY = c.isHouse ? c.h + 1.55 : isFloor1Dorm ? 0.85 : c.h + 0.95;
      const baseLabelZ = isFloor1Dorm ? c.d / 2 + 1.15 : 0;
      labelSprite.scale.set(c.isHouse ? 2.15 : 1.95, c.isHouse ? 0.86 : 0.78, 1);
      labelSprite.position.set(0, baseLabelY, baseLabelZ);
      labelSprite.renderOrder = 15;
      labelSprite.userData = { unitId: u.id };
      group.add(labelSprite);

      scene.add(group);
      nodes.set(u.id, {
        unitId: u.id,
        isHouse: c.isHouse,
        isFloor1Dorm,
        unitHeight: c.h,
        baseLabelY,
        baseLabelZ,
        group,
        baseY: c.y,
        bodyMat,
        roofMat,
        labelSprite,
        selectionRing,
        heatHalo,
        heatHaloMat
      });
    }
    sceneNodesRef.current = nodes;

    // Pointer Raycasting (Recursive = true for Groups per ui-ux-pro-max)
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
      const dist = Math.hypot(ev.clientX - downX, ev.clientY - downY);
      if (dist > 6) return; // User was orbiting/panning, not clicking
      const hitId = findUnitAtPointer(ev);
      if (hitId) {
        onSelectRef.current(hitId);
      }
    };

    const onPointerMove = (ev: PointerEvent) => {
      const hitId = findUnitAtPointer(ev);
      hoveredIdRef.current = hitId;
      renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
      if (hitId) {
        const unit = unitsRef.current.find((u) => u.id === hitId);
        const rect = container.getBoundingClientRect();
        if (unit) {
          setHoveredInfo({
            unit,
            x: ev.clientX - rect.left,
            y: ev.clientY - rect.top
          });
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

    // Container-aware ResizeObserver (per ui-ux-pro-max)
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

    // Animation Loop
    let rafId = 0;
    const animate = () => {
      rafId = window.requestAnimationFrame(animate);

      // Smooth camera fly-to
      if (flyTargetRef.current) {
        camera.position.lerp(flyTargetRef.current.pos, 0.1);
        controls.target.lerp(flyTargetRef.current.lookAt, 0.1);
        if (
          camera.position.distanceTo(flyTargetRef.current.pos) < 0.08 &&
          controls.target.distanceTo(flyTargetRef.current.lookAt) < 0.08
        ) {
          flyTargetRef.current = null;
        }
      }

      // Smooth hover elevation
      for (const [id, node] of sceneNodesRef.current.entries()) {
        const isHovered = hoveredIdRef.current === id && matchedRef.current.has(id);
        const isSel = selectedRef.current === id;
        const targetY = node.baseY + (isSel ? 0.16 : isHovered ? 0.12 : 0);
        if (reducedMotionRef.current) {
          node.group.position.y = targetY;
        } else {
          node.group.position.y += (targetY - node.group.position.y) * 0.16;
        }
      }

      controls.update();
      renderer.render(scene, camera);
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
        const spMat = node.labelSprite.material as THREE.SpriteMaterial;
        spMat.map?.dispose();
      }
      for (const res of disposables) {
        res.dispose();
      }
      renderer.dispose();
      sceneNodesRef.current.clear();
    };
  }, [unitIdsKey]);

  // Sync live status or heatmap colors, dimming, pillars, selection rings, and floating labels whenever data/filters/selection change
  useEffect(() => {
    for (const u of units) {
      const node = sceneNodesRef.current.get(u.id);
      if (!node) continue;

      const matched = matchedUnitIds.has(u.id);
      const isSelected = u.id === selectedUnitId;
      const isHighlighted = u.id === highlightUnitId;
      const stat = heatmapStatsByUnit?.[u.id];
      const count = stat?.count ?? 0;
      const heatTier = stat?.tier ?? HEATMAP_TIERS.NONE;

      const isHeatmap = layerMode === 'HEATMAP';
      const pal = isHeatmap
        ? {
            body: heatTier.threeBodyHex,
            roof: heatTier.threeRoofHex,
            border: heatTier.strokeHex
          }
        : getStatusPalette(u);

      const occs = occupantsByUnit?.get(u.id) || [];
      const hh = occs[0] || householdsByUnit.get(u.id);
      const usedBeds =
        occs.length > 0
          ? occs.reduce((s, o) => s + (Number(o.householdSize) || 1), 0)
          : hh
            ? hh.householdSize
            : 0;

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

      node.selectionRing.visible = matched && (isSelected || isHighlighted);
      (node.selectionRing.material as THREE.MeshBasicMaterial).color.setHex(
        isHighlighted ? 0xc8102e : 0x0f172a
      );

      // Update Glowing Base Halo in Heatmap mode
      if (isHeatmap && matched && count > 0) {
        node.heatHalo.visible = true;
        const xzExpand = heatTier.level === 'HIGH' ? 1.04 : heatTier.level === 'MEDIUM' ? 1.02 : 1.0;
        const yExpand = heatTier.level === 'HIGH' ? 1.45 : heatTier.level === 'MEDIUM' ? 1.15 : 0.85;
        node.heatHalo.scale.set(xzExpand, yExpand, xzExpand);
        node.heatHaloMat.color.setHex(heatTier.threePillarHex);
        node.heatHaloMat.emissive.setHex(heatTier.level === 'HIGH' ? 0x7f1d1d : heatTier.threeRoofHex);
        node.heatHaloMat.emissiveIntensity =
          heatTier.level === 'HIGH' ? 0.55 : heatTier.level === 'MEDIUM' ? 0.32 : 0.18;
      } else {
        node.heatHalo.visible = false;
      }

      const subText = isHeatmap
        ? heatTier.label
        : u.maintenanceStatus === 'MAJOR_REPAIR'
          ? 'ชำรุดหนัก'
          : u.occupancyStatus === 'VACANT'
            ? 'ว่าง'
            : u.occupancyStatus === 'RESERVED'
              ? 'จองแล้ว'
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
        : u.maintenanceStatus === 'HAZARDOUS'
          ? { text: '!', bgHex: '#c2410c', textHex: '#ffffff', ringHex: '#ffffff' }
          : u.maintenanceStatus === 'URGENT'
            ? { text: '!', bgHex: '#d97706', textHex: '#ffffff', ringHex: '#ffffff' }
            : undefined;

      node.labelSprite.position.set(0, node.baseLabelY, node.baseLabelZ);
      const scaleMult = isSelected || isHighlighted ? 1.07 : 1;
      node.labelSprite.scale.set(
        (node.isHouse ? 2.15 : 1.95) * scaleMult,
        (node.isHouse ? 0.86 : 0.78) * scaleMult,
        1
      );
      node.labelSprite.renderOrder = isSelected || isHighlighted ? 30 : 15;

      const spMat = node.labelSprite.material as THREE.SpriteMaterial;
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
    layerMode,
    heatmapStatsByUnit
  ]);

  // Smooth camera focus when floor/zone tab or Google Maps left side-panel offset changes
  useEffect(() => {
    const preset = CAMERA_PRESETS[cameraPreset] || CAMERA_PRESETS.ALL;
    const isDesktopViewport = (containerRef.current?.clientWidth || window.innerWidth) >= 768;
    const xShift = sidePanelOffset && isDesktopViewport ? -4.2 : 0;
    triggerCamera(
      [preset.pos[0] + xShift * 0.65, preset.pos[1], preset.pos[2]],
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
    ? occupantsByUnit?.get(hoveredInfo.unit.id) || (householdsByUnit.get(hoveredInfo.unit.id) ? [householdsByUnit.get(hoveredInfo.unit.id)!] : [])
    : [];
  const hoveredHeatStat = hoveredInfo ? heatmapStatsByUnit?.[hoveredInfo.unit.id] : undefined;

  const containerWidth = containerRef.current?.clientWidth || 1000;

  return (
    <div
      className={
        fullViewport
          ? 'relative w-full h-full overflow-hidden bg-[#e8eef5]'
          : 'relative rounded-xl border border-slate-200 overflow-hidden bg-[#f1f5f9]'
      }
    >
      {/* Optional Top-right compact 3D Camera Controls (when used standalone) */}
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
            onClick={() => triggerCamera([0.5, 34, 0.6], [0.5, 0, 0.2])}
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
              triggerCamera([c.x + 5.5, c.y + 7.5, c.z + 8.5], [c.x, c.y + 1, c.z]);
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

      {/* Interactive WebGL Canvas Mount */}
      <div
        ref={containerRef}
        className={fullViewport ? 'w-full h-full min-h-[420px]' : 'w-full h-[420px] sm:h-[480px]'}
        role="img"
        aria-label={`แผนผัง 3 มิติ หมู่บ้านพักอาศัย SCG ทุ่งสง ${units.length} หน่วย`}
      />

      {showEmbeddedControls && (
        <div className="absolute bottom-3 left-3 z-10 pointer-events-none px-3 py-1.5 rounded-lg bg-white/90 border border-slate-200 text-xs font-medium text-slate-700 shadow-xs">
          ลากเพื่อหมุน • เลื่อนล้อเมาส์เพื่อซูม • คลิกบ้าน/ห้องเพื่อดูรายละเอียด
        </div>
      )}

      {/* Live Hover Tooltip */}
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
                  {readOnly
                    ? DEPT_LABELS[occ.originDepartment]
                    : `${occ.residentName} (${DEPT_LABELS[occ.originDepartment]})`}
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
});

VillageMap3D.displayName = 'VillageMap3D';
