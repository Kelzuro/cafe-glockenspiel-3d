import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TABLES, TableItem } from '../data/cafeData';
import { CafeMaterials } from './materials';
import { CafeTextures } from './textures';

export interface ScenePropHandles {
  root: THREE.Group;
  northConservatoryGroup: THREE.Group;
  glockenspielRing: THREE.Group;
  candleFlames: THREE.InstancedMesh;
  candleBaseMatrices: THREE.Matrix4[];
  steamAnchors: THREE.Vector3[];
  lightPositions: {
    salonSconces: THREE.Vector3[];
    hallPendants: THREE.Vector3[];
    barPendant: THREE.Vector3;
    vitrine: THREE.Vector3;
  };
  shadowMesh: THREE.Group;
  /** Returns invisible raycast hit meshes (tableId stored in userData.tableId) */
  hitMeshes: THREE.Mesh[];
}

/** Normalize a BufferGeometry so mergeGeometries never fails due to index/attribute mismatches */
function norm(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src.clone();
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  if (!g.getAttribute('uv')) {
    const count = g.getAttribute('position').count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  // Remove extraneous attributes (like tangent) if present
  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv') {
      g.deleteAttribute(key);
    }
  }
  return g;
}

class GeoBatcher {
  private buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private tmpMat = new THREE.Matrix4();

  add(mat: THREE.Material, geo: THREE.BufferGeometry, matrix?: THREE.Matrix4) {
    const g = norm(geo);
    if (matrix) g.applyMatrix4(matrix);
    geo.dispose();
    const list = this.buckets.get(mat);
    if (list) list.push(g);
    else this.buckets.set(mat, [g]);
  }

  addTransformed(
    mat: THREE.Material,
    geo: THREE.BufferGeometry,
    pos: [number, number, number],
    rot: [number, number, number] = [0, 0, 0],
    scale: [number, number, number] = [1, 1, 1]
  ) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2]));
    this.tmpMat.compose(
      new THREE.Vector3(pos[0], pos[1], pos[2]),
      q,
      new THREE.Vector3(scale[0], scale[1], scale[2])
    );
    this.add(mat, geo, this.tmpMat);
  }

  flushInto(parent: THREE.Group, castShadowMats: Set<THREE.Material>, receiveShadowMats: Set<THREE.Material>) {
    for (const [mat, list] of this.buckets.entries()) {
      if (list.length === 0) continue;
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = castShadowMats.has(mat);
      mesh.receiveShadow = receiveShadowMats.has(mat);
      parent.add(mesh);
    }
    this.buckets.clear();
  }
}

/** Build master Thonet Vienna bentwood cafe chair geometry (merged wooden frame + seat disc) */
function createThonetChairGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const tmpM = new THREE.Matrix4();

  // Molded round seat disc
  const seat = norm(new THREE.CylinderGeometry(0.205, 0.195, 0.036, 20));
  seat.translate(0, 0.45, 0);
  parts.push(seat);

  // Curved Thonet backrest hoop along CatmullRomCurve3
  const backCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.16, 0.45, -0.13),
    new THREE.Vector3(-0.17, 0.72, -0.19),
    new THREE.Vector3(-0.09, 0.87, -0.21),
    new THREE.Vector3(0.0, 0.9, -0.215),
    new THREE.Vector3(0.09, 0.87, -0.21),
    new THREE.Vector3(0.17, 0.72, -0.19),
    new THREE.Vector3(0.16, 0.45, -0.13),
  ]);
  parts.push(norm(new THREE.TubeGeometry(backCurve, 28, 0.014, 8, false)));

  // Inner curved vertical splat support loop
  const innerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.075, 0.45, -0.16),
    new THREE.Vector3(-0.055, 0.74, -0.2),
    new THREE.Vector3(0, 0.79, -0.205),
    new THREE.Vector3(0.055, 0.74, -0.2),
    new THREE.Vector3(0.075, 0.45, -0.16),
  ]);
  parts.push(norm(new THREE.TubeGeometry(innerCurve, 20, 0.01, 7, false)));

  // Stretcher leg ring
  const legRing = norm(new THREE.TorusGeometry(0.155, 0.009, 8, 24));
  legRing.rotateX(Math.PI / 2);
  legRing.translate(0, 0.18, 0);
  parts.push(legRing);

  // 4 splayed turned wooden legs
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = norm(new THREE.CylinderGeometry(0.013, 0.009, 0.45, 8));
    tmpM.identity();
    const tilt = new THREE.Matrix4().makeRotationFromEuler(
      new THREE.Euler(Math.sin(ang) * 0.11, 0, -Math.cos(ang) * 0.11)
    );
    tmpM.makeTranslation(Math.cos(ang) * 0.155, 0.225, Math.sin(ang) * 0.155);
    tmpM.multiply(tilt);
    leg.applyMatrix4(tmpM);
    parts.push(leg);
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

/** Build bar stool geometries separated by material (brass frame vs velvet cushion) */
function createBarStoolGeometries(): { brass: THREE.BufferGeometry; velvet: THREE.BufferGeometry } {
  const bParts: THREE.BufferGeometry[] = [];
  const vParts: THREE.BufferGeometry[] = [];

  const base = norm(new THREE.CylinderGeometry(0.06, 0.21, 0.04, 24));
  base.translate(0, 0.02, 0);
  bParts.push(base);

  const pole = norm(new THREE.CylinderGeometry(0.026, 0.028, 0.71, 16));
  pole.translate(0, 0.375, 0);
  bParts.push(pole);

  const footRing = norm(new THREE.TorusGeometry(0.16, 0.011, 10, 28));
  footRing.rotateX(Math.PI / 2);
  footRing.translate(0, 0.27, 0);
  bParts.push(footRing);

  // Brass low-back bracket arms
  const railCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.16, 0.74, -0.02),
    new THREE.Vector3(-0.17, 0.89, -0.17),
    new THREE.Vector3(0, 0.92, -0.2),
    new THREE.Vector3(0.17, 0.89, -0.17),
    new THREE.Vector3(0.16, 0.74, -0.02),
  ]);
  bParts.push(norm(new THREE.TubeGeometry(railCurve, 22, 0.012, 8, false)));

  const seat = norm(new THREE.CylinderGeometry(0.195, 0.18, 0.07, 24));
  seat.translate(0, 0.755, 0);
  vParts.push(seat);

  const backPad = norm(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 20, 1, false, Math.PI * 0.65, Math.PI * 0.7));
  backPad.translate(0, 0.91, -0.03);
  vParts.push(backPad);

  const brass = mergeGeometries(bParts, false);
  const velvet = mergeGeometries(vParts, false);
  bParts.forEach((p) => p.dispose());
  vParts.forEach((p) => p.dispose());
  return { brass, velvet };
}

/** Build instanced bottle silhouettes (wine, spirit, liqueur) */
function createBottleGeometries(): [THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry] {
  const winePts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.042, 0),
    new THREE.Vector2(0.042, 0.19),
    new THREE.Vector2(0.018, 0.24),
    new THREE.Vector2(0.016, 0.31),
    new THREE.Vector2(0.02, 0.32),
  ];
  const spiritPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.048, 0),
    new THREE.Vector2(0.052, 0.16),
    new THREE.Vector2(0.02, 0.19),
    new THREE.Vector2(0.019, 0.25),
  ];
  const liqPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.055, 0),
    new THREE.Vector2(0.038, 0.14),
    new THREE.Vector2(0.017, 0.19),
    new THREE.Vector2(0.017, 0.27),
  ];
  return [
    new THREE.LatheGeometry(winePts, 14),
    new THREE.LatheGeometry(spiritPts, 14),
    new THREE.LatheGeometry(liqPts, 14),
  ];
}

function createRoundedShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function createGothicArchShape(w: number, h: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  s.moveTo(-hw, 0);
  s.lineTo(-hw, h * 0.62);
  s.quadraticCurveTo(-hw, h * 0.88, 0, h);
  s.quadraticCurveTo(hw, h * 0.88, hw, h * 0.62);
  s.lineTo(hw, 0);
  s.closePath();
  return s;
}

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildCafeProps(mats: CafeMaterials, tex: CafeTextures, tier: 'high' | 'low'): ScenePropHandles {
  const root = new THREE.Group();
  const batch = new GeoBatcher();

  const castShadowMats = new Set<THREE.Material>([
    mats.marble,
    mats.walnut,
    mats.velvet,
    mats.brass,
    mats.chairWood,
    mats.terracotta,
    mats.plasterWall,
    mats.damaskWall,
  ]);
  const receiveShadowMats = new Set<THREE.Material>([
    mats.oakFloor,
    mats.winterFloor,
    mats.terrazzoFloor,
    mats.salonCarpet,
    mats.marble,
    mats.walnut,
    mats.plasterWall,
    mats.damaskWall,
  ]);

  // =========================================================================
  // 1. ARCHITECTURAL SLABS & FLOOR ZONES
  // =========================================================================
  batch.addTransformed(mats.sectionCutCap, new THREE.BoxGeometry(11.3, 0.34, 9.3), [0, -0.18, 0]);
  batch.addTransformed(mats.oakFloor, new THREE.BoxGeometry(6.8, 0.04, 6.2), [-2.0, 0.01, 1.3]);
  batch.addTransformed(mats.winterFloor, new THREE.BoxGeometry(7.0, 0.045, 2.7), [-1.9, 0.012, -3.15]);
  batch.addTransformed(mats.salonCarpet, new THREE.BoxGeometry(3.8, 0.045, 4.4), [3.4, 0.014, 2.2]);
  batch.addTransformed(mats.terrazzoFloor, new THREE.BoxGeometry(3.8, 0.045, 4.4), [3.4, 0.014, -2.2]);

  // Subtle brass floor inlay divider strips between floor zones
  batch.addTransformed(mats.brass, new THREE.BoxGeometry(6.9, 0.05, 0.03), [-1.95, 0.014, -1.8]);
  batch.addTransformed(mats.brass, new THREE.BoxGeometry(0.03, 0.05, 8.85), [1.45, 0.014, 0]);
  batch.addTransformed(mats.brass, new THREE.BoxGeometry(3.85, 0.05, 0.03), [3.4, 0.014, 0]);

  // =========================================================================
  // 2. ARCHITECTURAL CUTAWAY WALLS, WAINSCOTING, BASEBOARDS & CONSERVATORY
  // =========================================================================
  // West Hauptraum wall + walnut wainscoting + baseboards + charcoal top section cut cap
  batch.addTransformed(mats.plasterWall, new THREE.BoxGeometry(0.18, 2.55, 8.92), [-5.38, 1.28, 0]);
  batch.addTransformed(mats.sectionCutCap, new THREE.BoxGeometry(0.19, 0.04, 8.94), [-5.38, 2.57, 0]);
  batch.addTransformed(mats.walnut, new THREE.BoxGeometry(0.05, 0.92, 8.75), [-5.27, 0.48, 0]);
  batch.addTransformed(mats.brass, new THREE.BoxGeometry(0.06, 0.035, 8.75), [-5.26, 0.94, 0]);
  for (let wz = -3.8; wz <= 3.8; wz += 1.52) {
    batch.addTransformed(mats.walnut, new THREE.BoxGeometry(0.025, 0.62, 1.18), [-5.245, 0.48, wz]);
  }

  // East Roter Salon wall (Damask + Walnut Wainscot + Cut Cap)
  batch.addTransformed(mats.damaskWall, new THREE.BoxGeometry(0.18, 2.68, 4.5), [5.38, 1.35, 2.2]);
  batch.addTransformed(mats.sectionCutCap, new THREE.BoxGeometry(0.19, 0.04, 4.52), [5.38, 2.71, 2.2]);
  batch.addTransformed(mats.walnut, new THREE.BoxGeometry(0.05, 0.95, 4.42), [5.27, 0.49, 2.2]);

  // East Bar wall + Cut Cap
  batch.addTransformed(mats.walnut, new THREE.BoxGeometry(0.18, 2.68, 4.44), [5.38, 1.35, -2.23]);
  batch.addTransformed(mats.sectionCutCap, new THREE.BoxGeometry(0.19, 0.04, 4.46), [5.38, 2.71, -2.23]);

  // Divider half-wall between Red Salon & Bar
  batch.addTransformed(mats.walnut, new THREE.BoxGeometry(2.38, 1.48, 0.16), [4.1, 0.75, 0.15]);
  batch.addTransformed(mats.brass, new THREE.BoxGeometry(2.42, 0.045, 0.2), [4.1, 1.5, 0.15]);

  // Framed Bauhaus / Blaue Reiter Oil Canvases along West Hauptraum wall
  const artZ = [-0.8, 1.0, 2.8];
  artZ.forEach((az, idx) => {
    batch.addTransformed(mats.walnut, new THREE.BoxGeometry(0.045, 1.04, 0.82), [-5.27, 1.72, az]);
    const artMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.72, 0.92),
      new THREE.MeshStandardMaterial({ map: tex.paintings[idx], roughness: 0.72 })
    );
    artMesh.rotation.y = Math.PI / 2;
    artMesh.position.set(-5.242, 1.72, az);
    root.add(artMesh);
  });

  // North Panoramic Conservatory Glass Wall + Jura Stone Window Sills + Sloped Conservatory Roof
  // Base wall & marble sill stay permanently anchored; upper mullions + glass auto-cutaway when camera orbits behind north wall
  batch.addTransformed(mats.walnut, new THREE.BoxGeometry(10.85, 0.42, 0.18), [0, 0.21, -4.46]);
  batch.addTransformed(mats.marble, new THREE.BoxGeometry(10.75, 0.06, 0.28), [0, 0.44, -4.42]);

  const northConservatoryGroup = new THREE.Group();
  const northBatch = new GeoBatcher();
  northBatch.addTransformed(mats.sectionCutCap, new THREE.BoxGeometry(10.85, 0.055, 0.14), [0, 2.84, -4.46]);
  // Slim upper transom rail near the top (never cuts across middle of tables)
  northBatch.addTransformed(mats.sectionCutCap, new THREE.BoxGeometry(10.72, 0.04, 0.09), [0, 2.48, -4.46]);
  // Vertical slim steel mullions framed to give W2 an unobstructed 3.4m panoramic view of Neues Rathaus
  for (const mx of [-5.25, -3.15, 0.25, 2.75, 5.25]) {
    northBatch.addTransformed(mats.sectionCutCap, new THREE.BoxGeometry(0.05, 2.42, 0.095), [mx, 1.64, -4.46]);
    // Sloped conservatory roof rafters angling gently up from north glass (-4.46) into Wintergarten (-1.9)
    const beamLen = 2.65;
    northBatch.addTransformed(
      mats.sectionCutCap,
      new THREE.BoxGeometry(0.048, 0.06, beamLen),
      [mx, 2.98, -3.18],
      [0.12, 0, 0]
    );
  }
  northBatch.flushInto(northConservatoryGroup, new Set(), new Set());

  // Single-plane conservatory glass panes (zero double-wall reflection haze; roof fades out during orbit)
  const northGlassMesh = new THREE.Mesh(new THREE.PlaneGeometry(10.65, 2.38), mats.northGlass);
  northGlassMesh.position.set(0, 1.64, -4.46);
  northConservatoryGroup.add(northGlassMesh);
  const roofGlass = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 2.62), mats.roofGlass);
  roofGlass.position.set(0, 3.01, -3.18);
  roofGlass.rotation.x = -Math.PI / 2 + 0.12;
  northConservatoryGroup.add(roofGlass);
  root.add(northConservatoryGroup);

  // =========================================================================
  // 3. DIE BAR — FLUTED WALNUT COUNTER, BULLNOSE MARBLE, BRASS FOOT RAIL,
  //    LA MARZOCCO ESPRESSO MACHINE, BACK BAR + 60 INSTANCED BOTTLES + HANGING STEMS
  // =========================================================================
  // Fluted walnut bar body
  batch.addTransformed(mats.walnut, new THREE.BoxGeometry(0.84, 1.02, 3.84), [3.62, 0.52, -1.78]);
  for (let fz = -3.62; fz <= 0.08; fz += 0.095) {
    batch.addTransformed(mats.walnut, new THREE.CylinderGeometry(0.034, 0.034, 0.96, 8), [3.2, 0.51, fz]);
  }
  // Bullnose Jura marble counter top (ExtrudeGeometry with rounded bevel)
  const barShape = createRoundedShape(1.06, 4.02, 0.14);
  const barTopGeo = new THREE.ExtrudeGeometry(barShape, {
    depth: 0.065,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 4,
  });
  barTopGeo.rotateX(Math.PI / 2);
  batch.addTransformed(mats.marble, barTopGeo, [3.6, 1.11, -1.78]);

  // Brass foot rail via TubeGeometry along bar front + supports
  const footRailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(3.04, 0.16, -3.72),
    new THREE.Vector3(3.02, 0.16, -1.78),
    new THREE.Vector3(3.04, 0.16, 0.12),
  ]);
  batch.add(mats.brass, new THREE.TubeGeometry(footRailCurve, 20, 0.02, 10, false));
  for (const rz of [-3.3, -2.25, -1.2, -0.25]) {
    batch.addTransformed(mats.brass, new THREE.CylinderGeometry(0.014, 0.014, 0.16, 8), [3.08, 0.08, rz]);
  }

  // La Marzocco style 2-group espresso machine
  const emX = 3.68;
  const emZ = -2.9;
  const emY = 1.13;
  batch.addTransformed(mats.chromeSteel, new THREE.BoxGeometry(0.46, 0.36, 0.68), [emX, emY + 0.18, emZ]);
  batch.addTransformed(mats.brass, new THREE.BoxGeometry(0.48, 0.06, 0.7), [emX, emY + 0.36, emZ]);
  // 2 Group heads + portafilter handles
  for (const gz of [-0.15, 0.15]) {
    batch.addTransformed(mats.chromeSteel, new THREE.CylinderGeometry(0.055, 0.05, 0.07, 14), [emX - 0.25, emY + 0.24, emZ + gz]);
    batch.addTransformed(mats.walnut, new THREE.CylinderGeometry(0.016, 0.02, 0.13, 10), [emX - 0.31, emY + 0.2, emZ + gz], [0, 0, 1.3]);
  }
  // Curved chrome steam wand
  const wandCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(emX - 0.22, emY + 0.26, emZ + 0.27),
    new THREE.Vector3(emX - 0.31, emY + 0.17, emZ + 0.31),
    new THREE.Vector3(emX - 0.33, emY + 0.08, emZ + 0.29),
  ]);
  batch.add(mats.chromeSteel, new THREE.TubeGeometry(wandCurve, 12, 0.009, 6, false));
  // Drip tray & 4 porcelain espresso cups stacked on machine warmer deck
  batch.addTransformed(mats.chromeSteel, new THREE.BoxGeometry(0.16, 0.035, 0.64), [emX - 0.28, emY + 0.02, emZ]);
  for (let c = 0; c < 4; c++) {
    batch.addTransformed(mats.porcelain, new THREE.CylinderGeometry(0.034, 0.024, 0.05, 12), [emX + 0.04, emY + 0.415, emZ - 0.22 + c * 0.145]);
  }

  // Steam particle anchor above espresso machine!
  const steamAnchors: THREE.Vector3[] = [new THREE.Vector3(emX - 0.3, emY + 0.15, emZ + 0.28)];

  // Illuminated Back Bar (Walnut frame + Mirror back + 3 Brass Shelves + LED Strips + Hanging Stems)
  batch.addTransformed(mats.walnut, new THREE.BoxGeometry(0.36, 2.55, 3.72), [5.14, 1.28, -1.85]);
  batch.addTransformed(mats.mirror, new THREE.BoxGeometry(0.03, 1.85, 3.45), [4.95, 1.65, -1.85]);
  for (let sy = 1.15; sy <= 2.1; sy += 0.46) {
    batch.addTransformed(mats.brass, new THREE.BoxGeometry(0.32, 0.04, 3.42), [4.94, sy, -1.85]);
    batch.addTransformed(mats.ledStrip, new THREE.BoxGeometry(0.035, 0.014, 3.36), [4.84, sy - 0.024, -1.85]);
  }
  // Hanging stemware rack under top shelf (inverted wine glasses)
  const stemCurvePts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.032, 0),
    new THREE.Vector2(0.005, 0.008),
    new THREE.Vector2(0.005, 0.08),
    new THREE.Vector2(0.036, 0.115),
    new THREE.Vector2(0.032, 0.17),
  ];
  const stemBaseGeo = new THREE.LatheGeometry(stemCurvePts, 12);
  for (let gz = -3.1; gz <= -0.6; gz += 0.32) {
    batch.addTransformed(mats.brass, new THREE.BoxGeometry(0.24, 0.012, 0.02), [4.92, 2.04, gz]);
    batch.addTransformed(mats.glass, stemBaseGeo.clone(), [4.88, 2.02, gz], [Math.PI, 0, 0]);
  }
  stemBaseGeo.dispose();

  // ~60 Instanced Bottles across 3 silhouettes with per-instance tinted bottle colors!
  const bottleGeos = createBottleGeometries();
  const bottleCols = [
    new THREE.Color('#276246'), // Mosel Riesling emerald
    new THREE.Color('#8E3422'), // Cognac / Bourbon amber
    new THREE.Color('#193A2B'), // Deep Bordeaux bottle
    new THREE.Color('#D89B38'), // Aperitivo gold
    new THREE.Color('#641F2F'), // Campari / Vermouth crimson
  ];
  const totalPerSil = 20;
  const randBot = seeded(707);
  bottleGeos.forEach((bGeo, silIdx) => {
    const inst = new THREE.InstancedMesh(bGeo, mats.bottleGlass, totalPerSil);
    const m = new THREE.Matrix4();
    let idx = 0;
    for (let i = 0; i < totalPerSil; i++) {
      const shelfIdx = i % 3;
      const sy = 1.17 + shelfIdx * 0.46;
      const bz = -3.38 + (Math.floor(i / 3) * 3 + silIdx) * 0.145 + (randBot() - 0.5) * 0.025;
      const bx = 4.92 - (i % 2) * 0.06 + (randBot() - 0.5) * 0.015;
      m.makeTranslation(bx, sy, bz);
      inst.setMatrixAt(idx, m);
      inst.setColorAt(idx, bottleCols[(i + silIdx) % bottleCols.length]);
      idx++;
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    root.add(inst);
  });

  // =========================================================================
  // 4. PATISSERIE VITRINE (Near M3 in Hauptraum)
  // =========================================================================
  const vx = -4.38;
  const vz = 3.1;
  batch.addTransformed(mats.walnut, new THREE.BoxGeometry(0.85, 0.72, 1.35), [vx, 0.36, vz]);
  batch.addTransformed(mats.chromeSteel, new THREE.BoxGeometry(0.87, 0.04, 1.37), [vx, 0.73, vz]);
  batch.addTransformed(mats.ledStrip, new THREE.BoxGeometry(0.05, 0.016, 1.18), [vx + 0.15, 1.38, vz]);
  // Slim brass vitrine frame corner posts & top rail
  for (const [cx, cz] of [[-0.41, -0.66], [0.41, -0.66], [-0.41, 0.66], [0.41, 0.66]]) {
    batch.addTransformed(mats.brass, new THREE.BoxGeometry(0.026, 0.7, 0.026), [vx + cx, 1.09, vz + cz]);
  }
  batch.addTransformed(mats.brass, new THREE.BoxGeometry(0.84, 0.028, 1.34), [vx, 1.43, vz]);
  // 3 Tier glass shelves + vibrant German cakes (Sacher chocolate, Pistachio, Raspberry)
  const cakePalette = [
    new THREE.MeshStandardMaterial({ color: '#4B281B', roughness: 0.55 }), // Sacher chocolate
    new THREE.MeshStandardMaterial({ color: '#8FB06A', roughness: 0.6 }),  // Pistachio torte
    new THREE.MeshStandardMaterial({ color: '#C44558', roughness: 0.55 }), // Raspberry cream
  ];
  for (let tierIdx = 0; tierIdx < 3; tierIdx++) {
    const sy = 0.78 + tierIdx * 0.22;
    batch.addTransformed(mats.chromeSteel, new THREE.BoxGeometry(0.68, 0.02, 1.2), [vx, sy, vz]);
    for (let ck = 0; ck < 3; ck++) {
      const cakeMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.085, 16),
        cakePalette[(tierIdx + ck) % cakePalette.length]
      );
      cakeMesh.position.set(vx, sy + 0.055, vz - 0.38 + ck * 0.38);
      root.add(cakeMesh);
    }
  }
  const vitrineGlass = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.68, 1.32), mats.vitrineGlass);
  vitrineGlass.position.set(vx, 1.09, vz);
  root.add(vitrineGlass);

  // =========================================================================
  // 5. TABLES, BOOTHS, PLACE SETTINGS, CONTACT SHADOWS & RAYCAST HIT CYLINDERS
  // =========================================================================
  const chairMatrices: THREE.Matrix4[] = [];
  const stoolMatrices: THREE.Matrix4[] = [];
  const candleBaseMatrices: THREE.Matrix4[] = [];
  const hitMeshes: THREE.Mesh[] = [];
  const tmpEuler = new THREE.Euler();
  const tmpQuat = new THREE.Quaternion();
  const tmpPos = new THREE.Vector3();
  const tmpScale = new THREE.Vector3(1, 1, 1);

  const cupProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.048, 0),
    new THREE.Vector2(0.052, 0.008),
    new THREE.Vector2(0.018, 0.01),
    new THREE.Vector2(0.032, 0.062),
    new THREE.Vector2(0.026, 0.062),
  ];
  const cupSetGeo = new THREE.LatheGeometry(cupProfile, 14);
  const glassProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.032, 0),
    new THREE.Vector2(0.005, 0.008),
    new THREE.Vector2(0.005, 0.09),
    new THREE.Vector2(0.038, 0.135),
    new THREE.Vector2(0.032, 0.19),
  ];
  const wineGlassGeo = new THREE.LatheGeometry(glassProfile, 14);

  const shadowGroup = new THREE.Group();
  const shadowGeo = new THREE.PlaneGeometry(1.8, 1.8);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: tex.contactShadow,
    transparent: true,
    depthWrite: false,
  });

  const roundTopProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.45, 0),
    new THREE.Vector2(0.465, 0.022),
    new THREE.Vector2(0.45, 0.048),
    new THREE.Vector2(0, 0.048),
  ];
  const roundSmallGeo = new THREE.LatheGeometry(roundTopProfile, 36);
  const roundLargeProfile = roundTopProfile.map((p) => new THREE.Vector2(p.x * 1.34, p.y));
  const roundLargeGeo = new THREE.LatheGeometry(roundLargeProfile, 40);

  TABLES.forEach((item, idx) => {
    const [tx, tz] = item.position;
    const rotY = item.rotationY ?? 0;

    // Contact shadow decal under every table
    const sh = new THREE.Mesh(shadowGeo, shadowMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(tx, 0.036, tz);
    if (item.shape === 'rect' || item.shape === 'booth') sh.scale.set(1.45, 1.25, 1);
    shadowGroup.add(sh);

    if (item.shape === 'round') {
      const radius = item.seats >= 4 ? 0.62 : 0.46;
      batch.addTransformed(mats.brass, new THREE.CylinderGeometry(0.05, 0.06, 0.71, 18), [tx, 0.37, tz]);
      // Crossed brass pedestal base feet
      batch.addTransformed(mats.brass, new THREE.BoxGeometry(0.54, 0.035, 0.075), [tx, 0.04, tz]);
      batch.addTransformed(mats.brass, new THREE.BoxGeometry(0.075, 0.035, 0.54), [tx, 0.04, tz]);
      batch.addTransformed(mats.marble, (item.seats >= 4 ? roundLargeGeo : roundSmallGeo).clone(), [tx, 0.72, tz]);

      // Chairs oriented smoothly around perimeter
      for (let c = 0; c < item.seats; c++) {
        const ang = (c / item.seats) * Math.PI * 2 + 0.52;
        const cDist = radius + 0.34;
        const cx = tx + Math.cos(ang) * cDist;
        const cz = tz + Math.sin(ang) * cDist;
        const cm = new THREE.Matrix4();
        tmpPos.set(cx, 0.03, cz);
        tmpEuler.set(0, Math.atan2(tx - cx, tz - cz), 0);
        tmpQuat.setFromEuler(tmpEuler);
        cm.compose(tmpPos, tmpQuat, tmpScale);
        chairMatrices.push(cm);
      }
    } else if (item.shape === 'rect') {
      const w = item.seats >= 6 ? 1.85 : 1.38;
      const d = 0.92;
      const rectShape = createRoundedShape(w, d, 0.14);
      const rectGeo = new THREE.ExtrudeGeometry(rectShape, {
        depth: 0.045,
        bevelEnabled: true,
        bevelThickness: 0.015,
        bevelSize: 0.015,
        bevelSegments: 4,
      });
      rectGeo.rotateX(Math.PI / 2);
      batch.addTransformed(mats.marble, rectGeo, [tx, 0.76, tz]);
      for (const lx of [-w / 2 + 0.3, w / 2 - 0.3]) {
        batch.addTransformed(mats.brass, new THREE.CylinderGeometry(0.048, 0.055, 0.71, 16), [tx + lx, 0.37, tz]);
        batch.addTransformed(mats.brass, new THREE.BoxGeometry(0.07, 0.035, 0.58), [tx + lx, 0.04, tz]);
      }

      const perSide = Math.ceil(item.seats / 2);
      for (let s = 0; s < perSide; s++) {
        const cx = tx - w / 2 + ((s + 0.5) * w) / perSide;
        for (const sz of [-0.74, 0.74]) {
          const cz = tz + sz;
          const cm = new THREE.Matrix4();
          tmpPos.set(cx, 0.03, cz);
          tmpEuler.set(0, Math.atan2(0, -sz), 0);
          tmpQuat.setFromEuler(tmpEuler);
          cm.compose(tmpPos, tmpQuat, tmpScale);
          chairMatrices.push(cm);
        }
      }
    } else if (item.shape === 'booth') {
      const w = item.seats >= 6 ? 1.72 : 1.36;
      const boothTblShape = createRoundedShape(w, 0.86, 0.12);
      const boothTblGeo = new THREE.ExtrudeGeometry(boothTblShape, {
        depth: 0.042,
        bevelEnabled: true,
        bevelThickness: 0.014,
        bevelSize: 0.014,
        bevelSegments: 4,
      });
      boothTblGeo.rotateX(Math.PI / 2);

      const tblMat = new THREE.Matrix4();
      const boothOrigin = new THREE.Vector3(tx, 0.03, tz);
      const boothQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, 0));

      const addLocalBooth = (mat: THREE.Material, g: THREE.BufferGeometry, lx: number, ly: number, lz: number) => {
        const m = new THREE.Matrix4().compose(
          new THREE.Vector3(lx, ly, lz),
          new THREE.Quaternion(),
          new THREE.Vector3(1, 1, 1)
        );
        tblMat.compose(boothOrigin, boothQuat, new THREE.Vector3(1, 1, 1)).multiply(m);
        batch.add(mat, g, tblMat);
      };

      addLocalBooth(mats.walnut, boothTblGeo, 0, 0.74, 0);
      addLocalBooth(mats.brass, new THREE.CylinderGeometry(0.06, 0.19, 0.71, 16), 0, 0.355, 0);
      // Tufted velvet banquette seat & angled back cushion
      const benchSeatShape = createRoundedShape(w + 0.3, 0.58, 0.12);
      const benchSeatGeo = new THREE.ExtrudeGeometry(benchSeatShape, {
        depth: 0.24,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.03,
        bevelSegments: 3,
      });
      benchSeatGeo.rotateX(Math.PI / 2);
      addLocalBooth(mats.velvet, benchSeatGeo, 0, 0.44, -0.78);
      addLocalBooth(mats.walnut, new THREE.BoxGeometry(w + 0.24, 0.22, 0.48), 0, 0.11, -0.78);

      const benchBackShape = createRoundedShape(w + 0.3, 0.56, 0.1);
      const benchBackGeo = new THREE.ExtrudeGeometry(benchBackShape, {
        depth: 0.15,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.03,
        bevelSegments: 3,
      });
      addLocalBooth(mats.velvet, benchBackGeo, 0, 0.75, -1.03);
      addLocalBooth(mats.brass, new THREE.BoxGeometry(w + 0.32, 0.03, 0.18), 0, 1.07, -0.96);

      // Front chairs facing the booth
      const frontXs = item.seats >= 6 ? [-0.52, 0, 0.52] : [-0.36, 0.36];
      for (const fx of frontXs) {
        const localPos = new THREE.Vector3(fx, 0.03, 0.74).applyQuaternion(boothQuat).add(new THREE.Vector3(tx, 0, tz));
        const cm = new THREE.Matrix4();
        tmpEuler.set(0, rotY + Math.PI, 0);
        tmpQuat.setFromEuler(tmpEuler);
        cm.compose(localPos, tmpQuat, tmpScale);
        chairMatrices.push(cm);
      }
    } else {
      // Bar stool pair facing +x bar counter
      for (const sz of [-0.34, 0.34]) {
        const sm = new THREE.Matrix4();
        tmpPos.set(tx, 0.03, tz + sz);
        tmpEuler.set(0, Math.PI / 2, 0);
        tmpQuat.setFromEuler(tmpEuler);
        sm.compose(tmpPos, tmpQuat, tmpScale);
        stoolMatrices.push(sm);
      }
    }

    // === PLACE SETTINGS, CANDLES, BUD VASES, PASTRIES & MENU CARDS ===
    const topY = item.shape === 'stool' ? 1.13 : 0.79;
    const baseX = item.shape === 'stool' ? tx + 0.88 : tx;
    const baseZ = tz;

    // Brass candle holder + wax candle (on every table)
    batch.addTransformed(mats.brass, new THREE.CylinderGeometry(0.042, 0.05, 0.025, 14), [baseX, topY + 0.012, baseZ]);
    batch.addTransformed(mats.candleWax, new THREE.CylinderGeometry(0.022, 0.024, 0.08, 12), [baseX, topY + 0.06, baseZ]);
    const fm = new THREE.Matrix4().makeTranslation(baseX, topY + 0.115, baseZ);
    candleBaseMatrices.push(fm);

    // Table accessories varied by zone & table index
    if (item.zone === 'wintergarten' || item.zone === 'hauptraum') {
      // Espresso cup & saucer (plus steam on 3 signature tables!)
      const cupPos: [number, number, number] = [baseX - 0.16, topY, baseZ + 0.14];
      batch.addTransformed(mats.porcelain, cupSetGeo.clone(), cupPos);
      if (idx === 1 || idx === 3 || idx === 5) {
        steamAnchors.push(new THREE.Vector3(cupPos[0], topY + 0.075, cupPos[2]));
      }
      // Second cup or porcelain dessert plate + pastry
      if (idx % 2 === 0) {
        batch.addTransformed(mats.porcelain, new THREE.CylinderGeometry(0.1, 0.075, 0.016, 16), [baseX + 0.17, topY + 0.008, baseZ - 0.11]);
        batch.addTransformed(mats.pastry, new THREE.BoxGeometry(0.075, 0.042, 0.045), [baseX + 0.17, topY + 0.036, baseZ - 0.11], [0, 0.4, 0]);
      } else {
        batch.addTransformed(mats.porcelain, cupSetGeo.clone(), [baseX + 0.17, topY, baseZ - 0.12]);
      }
      // Small ceramic bud vase with terracotta blossom
      batch.addTransformed(mats.porcelain, new THREE.CylinderGeometry(0.02, 0.034, 0.11, 12), [baseX + 0.05, topY + 0.055, baseZ + 0.16]);
      batch.addTransformed(mats.terracotta, new THREE.SphereGeometry(0.026, 8, 8), [baseX + 0.05, topY + 0.125, baseZ + 0.16]);
    } else {
      // Roter Salon & Bar: wine glasses + folded menu card
      batch.addTransformed(mats.glass, wineGlassGeo.clone(), [baseX - 0.16, topY, baseZ + 0.16]);
      batch.addTransformed(mats.glass, wineGlassGeo.clone(), [baseX + 0.16, topY, baseZ - 0.16]);
      batch.addTransformed(mats.walnut, new THREE.BoxGeometry(0.11, 0.012, 0.16), [baseX - 0.12, topY + 0.008, baseZ - 0.14], [0, 0.35, 0]);
    }

    // Raycast Hitbox Cylinder (zero draw calls)
    const ringRadius = item.shape === 'rect' || item.shape === 'booth' ? 1.18 : 0.78;
    const hit = new THREE.Mesh(
      new THREE.CylinderGeometry(ringRadius * 0.94, ringRadius * 0.94, 1.35, 14),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.set(tx, 0.68, tz);
    hit.userData.tableId = item.id;
    root.add(hit);
    hitMeshes.push(hit);
  });

  cupSetGeo.dispose();
  wineGlassGeo.dispose();
  roundSmallGeo.dispose();
  roundLargeGeo.dispose();

  // Instance ALL Thonet chairs in 1 draw call
  const thonetGeo = createThonetChairGeometry();
  const chairInst = new THREE.InstancedMesh(thonetGeo, mats.chairWood, chairMatrices.length);
  chairInst.castShadow = true;
  chairInst.receiveShadow = true;
  chairMatrices.forEach((m, i) => chairInst.setMatrixAt(i, m));
  chairInst.instanceMatrix.needsUpdate = true;
  root.add(chairInst);

  // Instance ALL bar stools in 2 draw calls
  const stoolGeos = createBarStoolGeometries();
  const stoolBrassInst = new THREE.InstancedMesh(stoolGeos.brass, mats.brass, stoolMatrices.length);
  const stoolVelvetInst = new THREE.InstancedMesh(stoolGeos.velvet, mats.velvet, stoolMatrices.length);
  stoolBrassInst.castShadow = true;
  stoolVelvetInst.castShadow = true;
  stoolMatrices.forEach((m, i) => {
    stoolBrassInst.setMatrixAt(i, m);
    stoolVelvetInst.setMatrixAt(i, m);
  });
  stoolBrassInst.instanceMatrix.needsUpdate = true;
  stoolVelvetInst.instanceMatrix.needsUpdate = true;
  root.add(stoolBrassInst, stoolVelvetInst);

  // Instance ALL candle flames in 1 draw call (animated gently in CafeScene!)
  const candleFlames = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.028, 10, 10),
    mats.candleFlame,
    candleBaseMatrices.length
  );
  candleBaseMatrices.forEach((m, i) => candleFlames.setMatrixAt(i, m));
  candleFlames.instanceMatrix.needsUpdate = true;
  root.add(candleFlames);

  // =========================================================================
  // 6. BOTANICAL PLANTS (Olive Trees, Fiddle-Leaf Fig, Monstera with ~220 instanced leaf planes!)
  // =========================================================================
  const leafPlaneMatrices: THREE.Matrix4[] = [];
  const randLeaf = seeded(552);

  const addPlant = (px: number, pz: number, kind: 'olive' | 'fig' | 'monstera', sc = 1) => {
    batch.addTransformed(mats.terracotta, new THREE.CylinderGeometry(0.25 * sc, 0.18 * sc, 0.42 * sc, 18), [px, 0.23 * sc, pz]);
    // Dark potting soil disc
    batch.addTransformed(mats.sectionCutCap, new THREE.CylinderGeometry(0.22 * sc, 0.22 * sc, 0.03, 14), [px, 0.42 * sc, pz]);

    // Twisted TubeGeometry trunk
    const trunkPts =
      kind === 'monstera'
        ? [
            new THREE.Vector3(px, 0.4 * sc, pz),
            new THREE.Vector3(px + 0.06, 0.72 * sc, pz - 0.04),
            new THREE.Vector3(px - 0.04, 1.0 * sc, pz + 0.05),
          ]
        : [
            new THREE.Vector3(px, 0.4 * sc, pz),
            new THREE.Vector3(px + 0.06, 0.85 * sc, pz + 0.04),
            new THREE.Vector3(px - 0.05, 1.25 * sc, pz - 0.03),
            new THREE.Vector3(px + 0.02, 1.55 * sc, pz + 0.02),
          ];
    batch.add(mats.chairWood, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(trunkPts), 12, 0.035 * sc, 7, false));

    const leafCount = tier === 'high' ? 62 : 34;
    const crownCenterY = kind === 'monstera' ? 0.92 * sc : 1.52 * sc;
    const crownRadius = kind === 'monstera' ? 0.44 * sc : 0.36 * sc;

    for (let l = 0; l < leafCount; l++) {
      const phi = Math.acos(2 * randLeaf() - 1);
      const theta = randLeaf() * Math.PI * 2;
      const r = (0.35 + randLeaf() * 0.65) * crownRadius;
      const lx = px + Math.sin(phi) * Math.cos(theta) * r;
      const ly = crownCenterY + Math.cos(phi) * r * (kind === 'monstera' ? 0.65 : 0.92);
      const lz = pz + Math.sin(phi) * Math.sin(theta) * r;

      const lm = new THREE.Matrix4();
      const lScale = (kind === 'olive' ? 0.14 : 0.22) * sc * (0.8 + randLeaf() * 0.45);
      tmpPos.set(lx, ly, lz);
      tmpEuler.set((randLeaf() - 0.5) * 1.4, randLeaf() * Math.PI * 2, (randLeaf() - 0.5) * 1.1);
      tmpQuat.setFromEuler(tmpEuler);
      lm.compose(tmpPos, tmpQuat, new THREE.Vector3(lScale, lScale, lScale));
      leafPlaneMatrices.push(lm);
    }
  };

  addPlant(-4.9, -3.95, 'olive', 1.05);
  addPlant(-0.35, -4.0, 'olive', 0.96);
  addPlant(1.82, -3.95, 'fig', 1.08);
  addPlant(-4.85, 3.88, 'monstera', 1.14);

  const leafGeo = new THREE.PlaneGeometry(1, 1);
  const leafInst = new THREE.InstancedMesh(leafGeo, mats.leaf, leafPlaneMatrices.length);
  leafInst.castShadow = true;
  leafPlaneMatrices.forEach((m, i) => leafInst.setMatrixAt(i, m));
  leafInst.instanceMatrix.needsUpdate = true;
  root.add(leafInst);

  // =========================================================================
  // 7. ARCHITECTURAL CEILING TRACK BEAMS, OPAL PENDANTS & ROTER SALON SCONCES
  // =========================================================================
  // Structural dark-iron & brass architectural beams anchored cleanly into West, East & North walls
  // (Eliminates any floating lamp stems while keeping the cutaway ceiling open!)
  const beamY = 2.58;
  // Main Hauptraum cross-beam spanning West wall (-5.38) -> East Salon wall (+5.38) at z = 0.3
  batch.addTransformed(mats.sectionCutCap, new THREE.BoxGeometry(10.76, 0.075, 0.085), [0, beamY, 0.3]);
  batch.addTransformed(mats.brass, new THREE.BoxGeometry(10.68, 0.016, 0.092), [0, beamY - 0.04, 0.3]);
  // Wall mounting plates at West and East ends
  batch.addTransformed(mats.brass, new THREE.BoxGeometry(0.04, 0.16, 0.14), [-5.27, beamY, 0.3]);
  batch.addTransformed(mats.brass, new THREE.BoxGeometry(0.04, 0.16, 0.14), [5.27, beamY, 0.3]);

  // Die Bar longitudinal suspension rail along x = 3.55 anchored from East Bar wall brackets into main beam
  batch.addTransformed(mats.sectionCutCap, new THREE.BoxGeometry(0.075, 0.075, 3.65), [3.55, beamY, -1.525]);
  batch.addTransformed(mats.brass, new THREE.BoxGeometry(0.082, 0.016, 3.6), [3.55, beamY - 0.04, -1.525]);
  // Horizontal wall-tie struts anchoring the bar beam rigidly into the East Bar wall (x = 5.38)
  for (const tz of [-2.55, -1.0]) {
    batch.addTransformed(mats.sectionCutCap, new THREE.BoxGeometry(1.82, 0.06, 0.06), [4.46, beamY, tz]);
    batch.addTransformed(mats.brass, new THREE.BoxGeometry(0.04, 0.14, 0.12), [5.27, beamY, tz]);
  }

  const hallPendants = [
    new THREE.Vector3(-3.7, 2.02, 0.3),
    new THREE.Vector3(-0.6, 2.02, 0.3),
  ];
  const barPendant = new THREE.Vector3(3.55, 2.04, -1.78);
  const allPendants: [number, number, number][] = [
    [-3.7, 2.12, 0.3],
    [-0.6, 2.12, 0.3],
    [3.55, 2.14, -2.55],
    [3.55, 2.14, -1.0],
  ];
  for (const [px, py, pz] of allPendants) {
    const rodLen = beamY - 0.04 - (py + 0.13);
    // Brass ceiling canopy rose bolted directly to underside of beam
    batch.addTransformed(mats.brass, new THREE.CylinderGeometry(0.055, 0.045, 0.035, 14), [px, beamY - 0.055, pz]);
    // Suspension brass rod running seamlessly from canopy to globe socket
    batch.addTransformed(mats.brass, new THREE.CylinderGeometry(0.011, 0.011, rodLen, 8), [px, py + 0.13 + rodLen * 0.5, pz]);
    // Art-Deco brushed brass top cap & socket collar above the opal globe
    batch.addTransformed(mats.brass, new THREE.CylinderGeometry(0.036, 0.095, 0.055, 16), [px, py + 0.115, pz]);
    // Warm opal glass globe
    batch.addTransformed(mats.bulb, new THREE.SphereGeometry(0.115, 16, 16), [px, py, pz]);
  }

  const salonSconces = [new THREE.Vector3(5.05, 1.95, 1.15), new THREE.Vector3(5.05, 1.95, 3.15)];
  for (const scPos of salonSconces) {
    const z = scPos.z;
    batch.addTransformed(mats.brass, new THREE.CylinderGeometry(0.065, 0.065, 0.025, 14), [5.27, 1.72, z], [0, 0, Math.PI / 2]);
    const arm = new THREE.CatmullRomCurve3([
      new THREE.Vector3(5.26, 1.72, z),
      new THREE.Vector3(5.12, 1.74, z),
      new THREE.Vector3(5.08, 1.88, z),
    ]);
    batch.add(mats.brass, new THREE.TubeGeometry(arm, 8, 0.012, 6, false));
    batch.addTransformed(mats.sconceShade, new THREE.CylinderGeometry(0.075, 0.125, 0.18, 16, 1, true), [5.08, 1.96, z]);
  }

  // =========================================================================
  // 8. GRAND NEUES RATHAUS & MUNICH SKYLINE (Placed across Marienplatz at z = -26.5 so camera can NEVER clip!)
  // =========================================================================
  const rz = -26.5;
  const rxCenter = -1.05;
  // Multi-bay neo-Gothic facade scaled proportionally for true Marienplatz square depth
  batch.addTransformed(mats.gothicStone, new THREE.BoxGeometry(26.5, 9.2, 3.4), [rxCenter, 1.8, rz]);
  // Steep extruded copper-green pitched roof
  const roofTri = new THREE.Shape();
  roofTri.moveTo(-1.85, 0);
  roofTri.lineTo(0, 2.9);
  roofTri.lineTo(1.85, 0);
  roofTri.closePath();
  const pitchedRoofGeo = new THREE.ExtrudeGeometry(roofTri, { depth: 26.5, bevelEnabled: false });
  pitchedRoofGeo.rotateY(Math.PI / 2);
  batch.addTransformed(mats.copperRoof, pitchedRoofGeo, [rxCenter - 13.25, 6.4, rz]);

  // Pointed-arch Gothic bays, vertical pilasters & warm interior glow panes
  const pinnacleBase = new THREE.CylinderGeometry(0, 0.19, 1.15, 6);
  for (let bx = rxCenter - 11.2; bx <= rxCenter + 11.2; bx += 2.24) {
    if (Math.abs(bx - rxCenter) < 2.2) continue;
    batch.addTransformed(mats.gothicStone, new THREE.BoxGeometry(0.32, 9.0, 0.38), [bx - 1.12, 1.9, rz + 1.72]);
    batch.addTransformed(mats.gothicStone, pinnacleBase.clone(), [bx - 1.12, 6.95, rz + 1.72]);

    const archShape = createGothicArchShape(1.12, 2.55);
    const archGeo = new THREE.ExtrudeGeometry(archShape, { depth: 0.08, bevelEnabled: false });
    batch.addTransformed(mats.windowGlow, archGeo, [bx, 2.75, rz + 1.68]);
    batch.addTransformed(mats.windowGlow, new THREE.PlaneGeometry(0.98, 1.85), [bx, 0.5, rz + 1.72]);
  }
  pinnacleBase.dispose();

  // Central Stepped Rathaus Tower (base -> belfry -> octagonal lantern -> tall copper spire)
  batch.addTransformed(mats.gothicStone, new THREE.BoxGeometry(4.0, 12.6, 4.0), [rxCenter, 4.6, rz + 0.25]);
  batch.addTransformed(mats.gothicStone, new THREE.BoxGeometry(3.1, 2.9, 3.1), [rxCenter, 12.2, rz + 0.25]);
  batch.addTransformed(mats.gothicStone, new THREE.CylinderGeometry(1.3, 1.5, 2.35, 8), [rxCenter, 14.6, rz + 0.25]);
  batch.addTransformed(mats.copperRoof, new THREE.ConeGeometry(1.55, 5.1, 8), [rxCenter, 18.1, rz + 0.25]);

  // Crisp 512x512 Illuminated Clock Dial facing Café Glockenspiel!
  const clockDialMesh = new THREE.Mesh(new THREE.CircleGeometry(1.15, 36), mats.clockDial);
  clockDialMesh.position.set(rxCenter, 8.9, rz + 2.3);
  root.add(clockDialMesh);

  // Interactive Animated Glockenspiel Balcony + 12 Painted Miniature Figures (Rotate at 12:00!)
  batch.addTransformed(mats.gothicStone, new THREE.BoxGeometry(3.4, 0.36, 1.55), [rxCenter, 6.0, rz + 2.0]);
  const glockenspielRing = new THREE.Group();
  glockenspielRing.position.set(rxCenter, 6.4, rz + 2.3);
  const figCols = ['#C93B3B', '#2864A8', '#D4A24E', '#3A825B'];
  const figGeo = new THREE.CylinderGeometry(0.08, 0.115, 0.5, 10);
  const figMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.45 });
  const figInst = new THREE.InstancedMesh(figGeo, figMat, 12);
  const fmTmp = new THREE.Matrix4();
  for (let f = 0; f < 12; f++) {
    const a = (f / 12) * Math.PI * 2;
    fmTmp.makeTranslation(Math.cos(a) * 0.85, 0.25, Math.sin(a) * 0.44);
    figInst.setMatrixAt(f, fmTmp);
    figInst.setColorAt(f, new THREE.Color(figCols[f % figCols.length]));
  }
  figInst.instanceMatrix.needsUpdate = true;
  if (figInst.instanceColor) figInst.instanceColor.needsUpdate = true;
  glockenspielRing.add(figInst);
  root.add(glockenspielRing);

  // Background Frauenkirche Twin Onion-Domed Towers & Distant Skyline Silhouettes (z = -38.5)
  for (const fx of [-15.2, -12.4]) {
    batch.addTransformed(mats.gothicStone, new THREE.BoxGeometry(2.05, 16.0, 2.05), [fx, 5.6, -38.5]);
    const onion = new THREE.SphereGeometry(1.12, 16, 16);
    onion.scale(1, 1.25, 1);
    batch.addTransformed(mats.copperRoof, onion, [fx, 14.3, -38.5]);
    batch.addTransformed(mats.copperRoof, new THREE.ConeGeometry(0.42, 1.6, 12), [fx, 16.0, -38.5]);
  }
  const skylineXs = [-24, -19.5, -8.5, 5.2, 11.4, 17.5, 22.8];
  skylineXs.forEach((sx, si) => {
    const h = 7.8 + (si % 3) * 2.4;
    const sz = -36.0 - (si % 2) * 3.5;
    batch.addTransformed(mats.gothicStone, new THREE.BoxGeometry(4.0, h, 3.8), [sx, h / 2 - 2.4, sz]);
    // Distant skyline lit window grid (glows warmly in Evening!)
    for (let wy = 0.8; wy < h - 2.0; wy += 1.55) {
      batch.addTransformed(mats.windowGlow, new THREE.PlaneGeometry(0.55, 0.72), [sx - 0.8, wy, sz + 1.92]);
      batch.addTransformed(mats.windowGlow, new THREE.PlaneGeometry(0.55, 0.72), [sx + 0.8, wy, sz + 1.92]);
    }
  });

  // Flush all batched static meshes into root
  batch.flushInto(root, castShadowMats, receiveShadowMats);
  root.add(shadowGroup);

  return {
    root,
    northConservatoryGroup,
    glockenspielRing,
    candleFlames,
    candleBaseMatrices,
    steamAnchors,
    lightPositions: {
      salonSconces,
      hallPendants,
      barPendant,
      vitrine: new THREE.Vector3(vx + 0.1, 1.35, vz),
    },
    shadowMesh: shadowGroup,
    hitMeshes,
  };
}
