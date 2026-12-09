import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CAFE_ZONES, CafeZoneId, TABLES, TableItem, TimeSlotId } from '../data/cafeData';
import { createCafeTextures, CafeTextures } from './textures';
import { createMaterials, CafeMaterials } from './materials';
import { buildCafeProps, ScenePropHandles } from './props';

export interface DebugStats {
  fps: number;
  calls: number;
  triangles: number;
  tier: 'high' | 'low';
}

export interface CafeSceneCallbacks {
  onSelectTable: (table: TableItem | null) => void;
  onHoverChange: (tableId: string | null) => void;
  onReady: () => void;
  onError: () => void;
  onDebugStats?: (stats: DebugStats) => void;
}

interface HaloRuntime {
  table: TableItem;
  mesh: THREE.Mesh;
  uniforms: {
    uTime: { value: number };
    uColor: { value: THREE.Color };
    uOpacity: { value: number };
    uPulse: { value: number };
  };
}

const HALO_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const HALO_FRAGMENT = `
  uniform float uTime;
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uPulse;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float d = length(p);
    // Soft outer & inner ring annulus around r = 0.85..0.98
    float ring = smoothstep(0.76, 0.84, d) * (1.0 - smoothstep(0.93, 0.99, d));
    float angle = atan(p.y, p.x);
    float dash = 0.72 + 0.28 * sin(angle * 12.0 - uTime * 1.4);
    float innerFill = smoothstep(0.84, 0.1, d) * (0.14 + uPulse * 0.18);
    float glow = ring * mix(1.0, dash, 1.0 - uPulse * 0.65) + innerFill;
    gl_FragColor = vec4(uColor, clamp(glow * uOpacity, 0.0, 0.95));
  }
`;

const SKY_VERTEX = `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAGMENT = `
  uniform vec3 uTopColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uGroundColor;
  varying vec3 vWorldDir;

  void main() {
    float y = vWorldDir.y;
    vec3 skyCol = mix(uHorizonColor, uTopColor, pow(clamp(y * 1.15, 0.0, 1.0), 0.65));
    float horizonBlend = smoothstep(-0.08, 0.06, y);
    vec3 col = mix(uGroundColor, skyCol, horizonBlend);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const SHAFT_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SHAFT_FRAGMENT = `
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float across = sin(vUv.x * 3.14159265);
    float fadeY = smoothstep(0.0, 0.45, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
    gl_FragColor = vec4(1.0, 0.88, 0.66, across * fadeY * uOpacity);
  }
`;

interface TimeLightingPreset {
  skyTop: THREE.Color;
  skyHorizon: THREE.Color;
  skyGround: THREE.Color;
  sunPos: THREE.Vector3;
  sunColor: THREE.Color;
  sunIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  envIntensity: number;
  bulbEmissive: number;
  sconceEmissive: number;
  windowGlow: number;
  pointIntensity: number;
  bloomStrength: number;
  shaftOpacity: number;
}

export class CafeScene {
  private container: HTMLElement;
  private callbacks: CafeSceneCallbacks;
  private tier: 'high' | 'low';
  private reducedMotion: boolean;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private pmremGenerator!: THREE.PMREMGenerator;
  private envRT!: THREE.WebGLRenderTarget;

  private textures!: CafeTextures;
  private mats!: CafeMaterials;
  private props!: ScenePropHandles;

  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private salonLights: THREE.PointLight[] = [];
  private hallLights: THREE.PointLight[] = [];
  private barLight!: THREE.PointLight;
  private vitrineLight!: THREE.PointLight;
  private selectedSpotLight!: THREE.SpotLight;
  private spotTarget = new THREE.Object3D();

  private skyUniforms = {
    uTopColor: { value: new THREE.Color('#233C4A') },
    uHorizonColor: { value: new THREE.Color('#CFA074') },
    uGroundColor: { value: new THREE.Color('#101914') },
  };
  private shaftUniforms = { uOpacity: { value: 0.045 } };
  private dustMat!: THREE.PointsMaterial;
  private dustGeo!: THREE.BufferGeometry;
  private dustPhases!: Float32Array;
  private steamMat!: THREE.PointsMaterial;
  private steamGeo!: THREE.BufferGeometry;
  private steamMeta!: { anchorIdx: number; speed: number; offset: number; driftX: number; driftZ: number }[];

  private halos: HaloRuntime[] = [];
  private labelEls = new Map<string, HTMLElement>();

  // State
  private timeSlot: TimeSlotId = 'morning';
  private activeZone: CafeZoneId = 'all';
  private partySize = 2;
  private selectedTable: TableItem | null = null;
  private hoveredId: string | null = null;
  private seatPov = false;

  // Camera state (no wheel zoom per plan!)
  private yaw = 0.42;
  private pitch = 0.62;
  private dist = 13.6;
  private targetYaw = 0.42;
  private targetPitch = 0.62;
  private targetDist = 13.6;
  private targetLook = new THREE.Vector3(0, 0.45, 0);
  private currentLook = new THREE.Vector3(0, 0.45, 0);
  private targetFov = 38;
  private dragging = false;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private lastX = 0;
  private lastY = 0;
  private activePointerType = 'mouse';
  private lastInteractAt = 0;
  private idleDriftDir = 1;

  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private resizeObserver!: ResizeObserver;
  private frameId = 0;
  private readyFired = false;
  private disposed = false;
  private lastTimeMs = performance.now();
  private elapsedSec = 0;

  // Debug FPS tracking
  private debugFrames = 0;
  private debugAccum = 0;
  private debugMode = false;

  // Pre-allocated scratch objects (zero GC inside animation loop!)
  private tmpVecA = new THREE.Vector3();
  private tmpVecB = new THREE.Vector3();
  private tmpColor = new THREE.Color();
  private tmpMat = new THREE.Matrix4();
  private tmpPos = new THREE.Vector3();
  private tmpQuat = new THREE.Quaternion();
  private tmpScale = new THREE.Vector3();

  private presets: Record<TimeSlotId, TimeLightingPreset> = {
    morning: {
      skyTop: new THREE.Color('#274456'),
      skyHorizon: new THREE.Color('#D4A373'),
      skyGround: new THREE.Color('#101914'),
      sunPos: new THREE.Vector3(-8.5, 6.4, -11.5),
      sunColor: new THREE.Color('#FFD9A0'),
      sunIntensity: 1.55,
      hemiSky: new THREE.Color('#FBEED8'),
      hemiGround: new THREE.Color('#243228'),
      hemiIntensity: 0.56,
      envIntensity: 0.42,
      bulbEmissive: 0.85,
      sconceEmissive: 0.65,
      windowGlow: 0.18,
      pointIntensity: 0.72,
      bloomStrength: 0.14,
      shaftOpacity: 0.04,
    },
    noon: {
      skyTop: new THREE.Color('#295C7E'),
      skyHorizon: new THREE.Color('#9EC1D6'),
      skyGround: new THREE.Color('#101914'),
      sunPos: new THREE.Vector3(-1.5, 13.5, -6.8),
      sunColor: new THREE.Color('#FFF9EE'),
      sunIntensity: 1.68,
      hemiSky: new THREE.Color('#F7FAFC'),
      hemiGround: new THREE.Color('#2B382E'),
      hemiIntensity: 0.66,
      envIntensity: 0.46,
      bulbEmissive: 0.55,
      sconceEmissive: 0.42,
      windowGlow: 0.12,
      pointIntensity: 0.45,
      bloomStrength: 0.12,
      shaftOpacity: 0.0,
    },
    evening: {
      skyTop: new THREE.Color('#050914'),
      skyHorizon: new THREE.Color('#12203A'),
      skyGround: new THREE.Color('#090E0C'),
      sunPos: new THREE.Vector3(6.5, 6.5, -11.0),
      sunColor: new THREE.Color('#89A8E0'),
      sunIntensity: 0.48,
      hemiSky: new THREE.Color('#687FA8'),
      hemiGround: new THREE.Color('#38291F'),
      hemiIntensity: 0.62,
      envIntensity: 0.34,
      bulbEmissive: 1.0,
      sconceEmissive: 1.15,
      windowGlow: 0.9,
      pointIntensity: 1.55,
      bloomStrength: 0.14,
      shaftOpacity: 0.0,
    },
  };

  constructor(container: HTMLElement, callbacks: CafeSceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.tier =
      window.matchMedia('(max-width: 768px)').matches ||
      (typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4)
        ? 'low'
        : 'high';
    this.debugMode = window.location.search.includes('debug');

    try {
      const w = container.clientWidth || 760;
      const h = container.clientHeight || 580;

      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.tier === 'high' ? 2 : 1.5));
      this.renderer.setSize(w, h);
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.0;
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      if (this.debugMode) this.renderer.info.autoReset = false;
      this.renderer.domElement.style.display = 'block';
      this.renderer.domElement.style.width = '100%';
      this.renderer.domElement.style.height = '100%';
      this.renderer.domElement.style.touchAction = 'pan-y';
      container.appendChild(this.renderer.domElement);

      this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

      this.scene = new THREE.Scene();
      this.scene.fog = new THREE.Fog('#101914', 46, 130);

      this.camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 180);
      this.dist = w / h < 1.0 ? 15.0 : 13.6;
      this.targetDist = this.dist;
      this.camera.position.set(5.5, 8.2, 11.2);

      // PMREM Studio RoomEnvironment
      this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
      this.envRT = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
      this.scene.environment = this.envRT.texture;
      this.scene.environmentIntensity = 0.68;

      // Sky dome
      const skyGeo = new THREE.SphereGeometry(95, 32, 20);
      const skyMat = new THREE.ShaderMaterial({
        uniforms: this.skyUniforms,
        vertexShader: SKY_VERTEX,
        fragmentShader: SKY_FRAGMENT,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      });
      this.scene.add(new THREE.Mesh(skyGeo, skyMat));

      // Textures, Materials, Props
      this.textures = createCafeTextures(this.renderer);
      this.mats = createMaterials(this.textures, this.tier);
      this.props = buildCafeProps(this.mats, this.textures, this.tier);
      this.scene.add(this.props.root);

      // Lights (Sun + Hemi + max 6 PointLights + 1 reusable selection SpotLight)
      this.setupLights();

      // Morning Light Shafts + Dust Motes + Steam Particles
      this.setupAtmospherics();

      // Custom GLSL Floor Halos per Table
      this.setupHalos();

      // High-tier Post-processing (EffectComposer + UnrealBloomPass + OutputPass)
      if (this.tier === 'high') {
        this.composer = new EffectComposer(this.renderer);
        this.composer.addPass(new RenderPass(this.scene, this.camera));
        this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.14, 0.36, 1.48);
        this.composer.addPass(this.bloomPass);
        this.composer.addPass(new OutputPass());
      }

      // Listeners & ResizeObserver
      const dom = this.renderer.domElement;
      dom.addEventListener('pointerdown', this.onPointerDown);
      dom.addEventListener('pointermove', this.onPointerMove);
      dom.addEventListener('pointerup', this.onPointerUp);
      dom.addEventListener('pointercancel', this.onPointerUp);

      this.resizeObserver = new ResizeObserver(this.handleResize);
      this.resizeObserver.observe(container);

      this.lastInteractAt = performance.now();
      this.frameId = requestAnimationFrame(this.animate);
    } catch {
      this.callbacks.onError();
    }
  }

  private setupLights() {
    this.hemiLight = new THREE.HemisphereLight('#FFF4DE', '#2B3A2F', 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#FFDDA8', 2.35);
    this.sunLight.position.set(-8.5, 6.2, -11.5);
    this.sunLight.castShadow = true;
    const mapSz = this.tier === 'high' ? 2048 : 1024;
    this.sunLight.shadow.mapSize.set(mapSz, mapSz);
    this.sunLight.shadow.camera.left = -7;
    this.sunLight.shadow.camera.right = 7;
    this.sunLight.shadow.camera.top = 7;
    this.sunLight.shadow.camera.bottom = -7;
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 32;
    this.sunLight.shadow.normalBias = 0.02;
    this.sunLight.shadow.bias = -0.0004;
    this.scene.add(this.sunLight);

    // Max 6 PointLights total across interior fixtures (no shadows on PointLights)
    for (const pos of this.props.lightPositions.salonSconces) {
      const pl = new THREE.PointLight('#FFB275', 0.9, 13.0, 1.35);
      pl.position.copy(pos);
      this.scene.add(pl);
      this.salonLights.push(pl);
    }
    for (const pos of this.props.lightPositions.hallPendants) {
      const pl = new THREE.PointLight('#FFE8C4', 0.9, 16.0, 1.25);
      pl.position.copy(pos);
      this.scene.add(pl);
      this.hallLights.push(pl);
    }
    this.barLight = new THREE.PointLight('#FFD498', 0.9, 14.0, 1.3);
    this.barLight.position.copy(this.props.lightPositions.barPendant);
    this.scene.add(this.barLight);

    this.vitrineLight = new THREE.PointLight('#FFF0D4', 0.4, 5.0, 1.8);
    this.vitrineLight.position.copy(this.props.lightPositions.vitrine);
    this.scene.add(this.vitrineLight);

    // 1 Reusable SpotLight highlighting the active selected table
    this.scene.add(this.spotTarget);
    this.selectedSpotLight = new THREE.SpotLight('#FFF0D0', 0, 7.5, Math.PI / 6.5, 0.75, 1.5);
    this.selectedSpotLight.target = this.spotTarget;
    this.selectedSpotLight.position.set(0, 3.6, 0);
    this.scene.add(this.selectedSpotLight);
  }

  private setupAtmospherics() {
    // 5 Additive Light Shaft Planes slanting through North Wintergarten glass
    const shaftGeo = new THREE.PlaneGeometry(1.5, 4.6);
    const shaftMat = new THREE.ShaderMaterial({
      uniforms: this.shaftUniforms,
      vertexShader: SHAFT_VERTEX,
      fragmentShader: SHAFT_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 5; i++) {
      const plane = new THREE.Mesh(shaftGeo, shaftMat);
      plane.position.set(-4.2 + i * 1.45, 1.38, -2.55);
      plane.rotation.x = -0.82;
      plane.rotation.z = -0.22;
      this.scene.add(plane);
    }

    // 150 Morning Sunbeam Dust Motes
    const dustCount = this.tier === 'high' ? 150 : 75;
    const dustPos = new Float32Array(dustCount * 3);
    this.dustPhases = new Float32Array(dustCount);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3] = -5.0 + Math.random() * 6.8;
      dustPos[i * 3 + 1] = 0.4 + Math.random() * 2.1;
      dustPos[i * 3 + 2] = -4.2 + Math.random() * 3.4;
      this.dustPhases[i] = Math.random() * Math.PI * 2;
    }
    this.dustGeo = new THREE.BufferGeometry();
    this.dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    this.dustMat = new THREE.PointsMaterial({
      map: this.textures.softParticle,
      color: '#FFE5B2',
      size: 0.065,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.scene.add(new THREE.Points(this.dustGeo, this.dustMat));

    // ~60 Rising Steam Particles above Espresso Machine + 3 Signature Cups
    const steamCount = 60;
    const steamPos = new Float32Array(steamCount * 3);
    this.steamMeta = [];
    const anchors = this.props.steamAnchors;
    for (let i = 0; i < steamCount; i++) {
      const aIdx = i % anchors.length;
      const a = anchors[aIdx];
      const off = Math.random();
      steamPos[i * 3] = a.x;
      steamPos[i * 3 + 1] = a.y + off * 0.48;
      steamPos[i * 3 + 2] = a.z;
      this.steamMeta.push({
        anchorIdx: aIdx,
        speed: 0.24 + Math.random() * 0.22,
        offset: off,
        driftX: (Math.random() - 0.5) * 0.09,
        driftZ: (Math.random() - 0.5) * 0.09,
      });
    }
    this.steamGeo = new THREE.BufferGeometry();
    this.steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3));
    this.steamMat = new THREE.PointsMaterial({
      map: this.textures.softParticle,
      color: '#FFFFFF',
      size: 0.08,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    this.scene.add(new THREE.Points(this.steamGeo, this.steamMat));
  }

  private setupHalos() {
    this.halos = TABLES.map((table) => {
      const r = table.shape === 'rect' || table.shape === 'booth' ? 1.24 : 0.84;
      const geo = new THREE.PlaneGeometry(r * 2, r * 2);
      const uniforms = {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color('#4ADE80') },
        uOpacity: { value: 0.55 },
        uPulse: { value: 0 },
      };
      const mat = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: HALO_VERTEX,
        fragmentShader: HALO_FRAGMENT,
        transparent: true,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(table.position[0], 0.039, table.position[1]);
      this.scene.add(mesh);
      return { table, mesh, uniforms };
    });
  }

  // === PUBLIC API ===
  registerLabel = (tableId: string, el: HTMLElement | null) => {
    if (el) this.labelEls.set(tableId, el);
    else this.labelEls.delete(tableId);
  };

  setTimeSlot(slot: TimeSlotId) {
    this.timeSlot = slot;
  }

  setFilters(filters: { activeZone: CafeZoneId; partySize: number }) {
    this.activeZone = filters.activeZone;
    this.partySize = filters.partySize;
  }

  setSelected(table: TableItem | null) {
    this.selectedTable = table;
    if (table) {
      this.selectedSpotLight.position.set(table.position[0], 3.7, table.position[1]);
      this.spotTarget.position.set(table.position[0], 0.72, table.position[1]);
    }
  }

  focusZone(zoneId: CafeZoneId) {
    this.seatPov = false;
    this.targetFov = 38;
    if (zoneId === 'all') {
      this.resetView();
      return;
    }
    const zInfo = CAFE_ZONES.find((z) => z.id === zoneId);
    if (zInfo) {
      this.targetYaw = zInfo.cameraFocus.yaw;
      this.targetPitch = zInfo.cameraFocus.pitch;
      this.targetDist = zInfo.cameraFocus.dist;
      this.targetLook.set(...zInfo.cameraFocus.target);
    }
  }

  focusTable(table: TableItem) {
    if (this.seatPov) return;
    this.targetYaw = table.zone === 'bar' ? -0.72 : table.zone === 'salon' ? -0.46 : 0.34;
    this.targetLook.set(table.position[0], 0.55, table.position[1]);
    this.targetDist = 7.8;
    this.targetPitch = 0.54;
  }

  resetView() {
    this.seatPov = false;
    this.targetFov = 38;
    this.targetYaw = 0.42;
    this.targetPitch = 0.62;
    const w = this.container.clientWidth || 760;
    const h = this.container.clientHeight || 580;
    this.targetDist = w / h < 1.0 ? 15.0 : 13.6;
    this.targetLook.set(0, 0.45, 0);
  }

  enterSeatPov(table: TableItem) {
    this.selectedTable = table;
    this.seatPov = true;
    this.targetFov = 55;
  }

  exitSeatPov() {
    this.seatPov = false;
    this.targetFov = 38;
    if (this.selectedTable) {
      this.focusTable(this.selectedTable);
    } else {
      this.resetView();
    }
  }

  zoomBy(delta: number) {
    if (this.seatPov) return;
    this.targetDist = Math.max(6.0, Math.min(15.0, this.targetDist + delta));
    this.lastInteractAt = performance.now();
  }

  // === POINTER / RESIZE HANDLERS ===
  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onError();
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || 760;
    const h = this.container.clientHeight || 580;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) this.composer.setSize(w, h);
    if (this.bloomPass) this.bloomPass.setSize(w, h);
  };

  private getHitTable(clientX: number, clientY: number): TableItem | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.props.hitMeshes, false);
    if (hits.length > 0) {
      const tid = hits[0].object.userData.tableId as string;
      return TABLES.find((t) => t.id === tid) ?? null;
    }
    return null;
  }

  private onPointerDown = (e: PointerEvent) => {
    this.dragging = true;
    this.activePointerType = e.pointerType || 'mouse';
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;
    this.lastInteractAt = performance.now();
    if (this.activePointerType === 'mouse') {
      this.renderer.domElement.setPointerCapture(e.pointerId);
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.dragging && !this.seatPov) {
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.targetYaw -= dx * 0.007;
      // On touch devices, only horizontal drag changes yaw so page vertical pan-y scroll works naturally!
      if (this.activePointerType !== 'touch') {
        this.targetPitch = Math.max(0.3, Math.min(1.2, this.targetPitch + dy * 0.006));
      }
      this.lastInteractAt = performance.now();
    } else if (!this.dragging && this.activePointerType !== 'touch') {
      const hit = this.getHitTable(e.clientX, e.clientY);
      const nextId = hit ? hit.id : null;
      if (nextId !== this.hoveredId) {
        this.hoveredId = nextId;
        this.callbacks.onHoverChange(nextId);
      }
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    const moved = Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY);
    this.dragging = false;
    if (this.renderer.domElement.hasPointerCapture(e.pointerId)) {
      this.renderer.domElement.releasePointerCapture(e.pointerId);
    }
    if (moved < 6) {
      const hit = this.getHitTable(e.clientX, e.clientY);
      if (hit) {
        this.callbacks.onSelectTable(hit);
      }
    }
  };

  // === MAIN ANIMATION LOOP ===
  private animate = (nowMs: number) => {
    if (this.disposed) return;
    this.frameId = requestAnimationFrame(this.animate);

    const rawDt = Math.min((nowMs - this.lastTimeMs) * 0.001, 0.05);
    this.lastTimeMs = nowMs;
    this.elapsedSec += rawDt;
    const t = this.elapsedSec;

    const kLight = 1 - Math.exp(-rawDt * 3);
    const kCam = 1 - Math.exp(-rawDt * 5);

    // 1. Time-of-Day Atmospheric Lighting Lerp (zero allocations!)
    const preset = this.presets[this.timeSlot];
    this.skyUniforms.uTopColor.value.lerp(preset.skyTop, kLight);
    this.skyUniforms.uHorizonColor.value.lerp(preset.skyHorizon, kLight);
    this.skyUniforms.uGroundColor.value.lerp(preset.skyGround, kLight);
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.copy(this.skyUniforms.uGroundColor.value).lerp(this.skyUniforms.uHorizonColor.value, 0.35);
    }

    this.sunLight.position.lerp(preset.sunPos, kLight);
    this.sunLight.color.lerp(preset.sunColor, kLight);
    this.sunLight.intensity += (preset.sunIntensity - this.sunLight.intensity) * kLight;

    this.hemiLight.color.lerp(preset.hemiSky, kLight);
    this.hemiLight.groundColor.lerp(preset.hemiGround, kLight);
    this.hemiLight.intensity += (preset.hemiIntensity - this.hemiLight.intensity) * kLight;

    this.scene.environmentIntensity += (preset.envIntensity - this.scene.environmentIntensity) * kLight;

    // Gentle candle & filament breath
    const bulbPulse = this.reducedMotion ? 0 : Math.sin(t * 2.2) * 0.14;
    this.mats.bulb.emissiveIntensity +=
      (preset.bulbEmissive + bulbPulse - this.mats.bulb.emissiveIntensity) * kLight;
    this.mats.sconceShade.emissiveIntensity +=
      (preset.sconceEmissive - this.mats.sconceShade.emissiveIntensity) * kLight;
    this.mats.windowGlow.emissiveIntensity +=
      (preset.windowGlow - this.mats.windowGlow.emissiveIntensity) * kLight;

    for (const pl of this.salonLights) pl.intensity += (preset.pointIntensity - pl.intensity) * kLight;
    for (const pl of this.hallLights) pl.intensity += (preset.pointIntensity * 0.72 - pl.intensity) * kLight;
    this.barLight.intensity += (preset.pointIntensity * 0.85 - this.barLight.intensity) * kLight;
    this.vitrineLight.intensity += (preset.pointIntensity * 0.28 - this.vitrineLight.intensity) * kLight;

    // Selected table warm spotlight fade (gentle cap so marble tops never clip white)
    const spotTargetIntensity = this.selectedTable && !this.seatPov ? 1.6 : 0;
    this.selectedSpotLight.intensity += (spotTargetIntensity - this.selectedSpotLight.intensity) * kCam;

    if (this.bloomPass) {
      this.bloomPass.strength += (preset.bloomStrength - this.bloomPass.strength) * kLight;
    }

    // Light shafts & dust motes (Morning only)
    this.shaftUniforms.uOpacity.value += (preset.shaftOpacity - this.shaftUniforms.uOpacity.value) * kLight;
    const targetDustOp = this.timeSlot === 'morning' ? 0.55 : 0.0;
    this.dustMat.opacity += (targetDustOp - this.dustMat.opacity) * kLight;
    if (this.dustMat.opacity > 0.02 && !this.reducedMotion) {
      const posAttr = this.dustGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const y = posAttr.getY(i) + Math.sin(t * 0.9 + this.dustPhases[i]) * 0.0008;
        const x = posAttr.getX(i) + Math.cos(t * 0.6 + this.dustPhases[i]) * 0.0006;
        posAttr.setXY(i, x, y);
      }
      posAttr.needsUpdate = true;
    }

    // 2. Glockenspiel Balcony Turntable (Rotates ONLY in 'noon' Glockenspiel Show!)
    if (this.timeSlot === 'noon' && !this.reducedMotion) {
      this.props.glockenspielRing.rotation.y += rawDt * 0.55;
    }

    // 3. Steam Particles & Candle Flame Flicker
    const steamPosAttr = this.steamGeo.getAttribute('position') as THREE.BufferAttribute;
    const speedFactor = this.reducedMotion ? 0.35 : 1.0;
    for (let i = 0; i < this.steamMeta.length; i++) {
      const m = this.steamMeta[i];
      m.offset = (m.offset + rawDt * m.speed * speedFactor) % 1.0;
      const anchor = this.props.steamAnchors[m.anchorIdx];
      const wobble = Math.sin(t * 2.5 + i) * 0.028 * m.offset;
      steamPosAttr.setXYZ(
        i,
        anchor.x + m.driftX * m.offset + wobble,
        anchor.y + m.offset * 0.52,
        anchor.z + m.driftZ * m.offset
      );
    }
    steamPosAttr.needsUpdate = true;

    const baseFlameScale = this.timeSlot === 'evening' ? 1.32 : 0.78;
    for (let i = 0; i < this.props.candleBaseMatrices.length; i++) {
      const bm = this.props.candleBaseMatrices[i];
      bm.decompose(this.tmpPos, this.tmpQuat, this.tmpScale);
      const flick = this.reducedMotion
        ? baseFlameScale
        : baseFlameScale + Math.sin(t * 9.0 + i * 1.9) * 0.14;
      this.tmpScale.set(flick * 0.85, flick * 1.25, flick * 0.85);
      this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.props.candleFlames.setMatrixAt(i, this.tmpMat);
    }
    this.props.candleFlames.instanceMatrix.needsUpdate = true;

    // 4. Table Halos Update
    for (const h of this.halos) {
      h.mesh.visible = !this.seatPov;
      if (!h.mesh.visible) continue;
      h.uniforms.uTime.value = t;

      const isReserved = h.table.reservedSlots.includes(this.timeSlot);
      const fitsParty = h.table.seats >= this.partySize;
      const inZone = this.activeZone === 'all' || h.table.zone === this.activeZone;
      const isSelected = this.selectedTable?.id === h.table.id;
      const isHovered = this.hoveredId === h.table.id;

      if (isSelected) {
        this.tmpColor.set('#F5EFE4');
        h.uniforms.uOpacity.value += (0.92 - h.uniforms.uOpacity.value) * kCam;
        h.uniforms.uPulse.value += (0.5 + 0.5 * Math.sin(t * 4.0) - h.uniforms.uPulse.value) * kCam;
      } else if (isReserved) {
        this.tmpColor.set('#B83A47');
        h.uniforms.uOpacity.value += ((inZone ? 0.55 : 0.15) - h.uniforms.uOpacity.value) * kCam;
        h.uniforms.uPulse.value += (0 - h.uniforms.uPulse.value) * kCam;
      } else if (!fitsParty || !inZone) {
        this.tmpColor.set('#64748B');
        h.uniforms.uOpacity.value += (0.12 - h.uniforms.uOpacity.value) * kCam;
        h.uniforms.uPulse.value += (0 - h.uniforms.uPulse.value) * kCam;
      } else {
        this.tmpColor.set(isHovered ? '#F5C469' : '#4ADE80');
        h.uniforms.uOpacity.value += ((isHovered ? 0.9 : 0.58) - h.uniforms.uOpacity.value) * kCam;
        h.uniforms.uPulse.value += ((isHovered ? 0.4 : 0) - h.uniforms.uPulse.value) * kCam;
      }
      h.uniforms.uColor.value.lerp(this.tmpColor, kCam);
    }

    // 5. Camera Choreography & FOV Animation (Zero GC allocations!)
    if (Math.abs(this.camera.fov - this.targetFov) > 0.05) {
      this.camera.fov += (this.targetFov - this.camera.fov) * kCam;
      this.camera.updateProjectionMatrix();
    }

    if (this.seatPov && this.selectedTable) {
      this.tmpVecA.set(...this.selectedTable.povPosition);
      this.tmpVecB.set(...this.selectedTable.povLookAt);
      this.camera.position.lerp(this.tmpVecA, kCam);
      this.currentLook.lerp(this.tmpVecB, kCam);
      this.camera.lookAt(this.currentLook);
    } else {
      // Gentle hero-arc idle sway after 4s of inactivity (never spins behind back walls automatically!)
      if (
        !this.dragging &&
        !this.selectedTable &&
        this.activeZone === 'all' &&
        !this.reducedMotion &&
        nowMs - this.lastInteractAt > 4000 &&
        Math.abs(this.targetYaw) <= 1.1
      ) {
        if (this.targetYaw > 0.78) this.idleDriftDir = -1;
        else if (this.targetYaw < -0.78) this.idleDriftDir = 1;
        this.targetYaw += rawDt * 0.045 * this.idleDriftDir;
      }
      this.yaw += (this.targetYaw - this.yaw) * kCam;
      this.pitch += (this.targetPitch - this.pitch) * kCam;
      this.dist += (this.targetDist - this.dist) * kCam;
      this.currentLook.lerp(this.targetLook, kCam);

      this.tmpVecA.set(
        this.currentLook.x + Math.sin(this.yaw) * Math.cos(this.pitch) * this.dist,
        this.currentLook.y + Math.sin(this.pitch) * this.dist,
        this.currentLook.z + Math.cos(this.yaw) * Math.cos(this.pitch) * this.dist
      );
      this.camera.position.lerp(this.tmpVecA, Math.min(1, kCam * 1.4));
      this.camera.lookAt(this.currentLook);
    }

    // Dynamic 360° cutaway: hide whichever perimeter wall stands between the camera and interior tables,
    // and show north conservatory skylight rafters/glass ONLY in Seat POV
    const lookingFromNorth = !this.seatPov && this.camera.position.z < -2.2;
    const lookingFromWest = !this.seatPov && this.camera.position.x < -3.8;
    const lookingFromEast = !this.seatPov && this.camera.position.x > 4.4;
    this.props.northConservatoryGroup.visible = !lookingFromNorth;
    this.props.northRoofGroup.visible = this.seatPov;
    this.props.westWallGroup.visible = !lookingFromWest;
    this.props.eastWallGroup.visible = !lookingFromEast;
    const targetNorthGlassOp = lookingFromNorth ? 0 : this.seatPov ? 0.065 : 0.035;
    const targetRoofGlassOp = this.seatPov ? 0.06 : 0.0;
    this.mats.northGlass.opacity += (targetNorthGlassOp - this.mats.northGlass.opacity) * kCam;
    this.mats.roofGlass.opacity += (targetRoofGlassOp - this.mats.roofGlass.opacity) * kCam;

    // 6. Render Frame
    if (this.debugMode) this.renderer.info.reset();
    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    // Fire ready callback right after first rendered frame
    if (!this.readyFired) {
      this.readyFired = true;
      this.callbacks.onReady();
    }

    // 7. Direct DOM Label Positioning (Zero React setState at 60fps!)
    const cw = this.container.clientWidth || 760;
    const ch = this.container.clientHeight || 580;
    for (const table of TABLES) {
      const el = this.labelEls.get(table.id);
      if (!el) continue;
      if (this.seatPov) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        continue;
      }
      this.tmpVecB.set(table.position[0], 1.28, table.position[1]).project(this.camera);
      const sx = (this.tmpVecB.x * 0.5 + 0.5) * cw;
      const sy = (-this.tmpVecB.y * 0.5 + 0.5) * ch;
      const lw = el.offsetWidth || 56;
      const inBounds = this.tmpVecB.z < 1 && sx > 28 && sx < cw - 28 && sy > 52 && sy < ch - 46;
      if (inBounds) {
        const clampedX = Math.max(10, Math.min(cw - lw - 10, sx - lw * 0.5));
        el.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${(sy - 14).toFixed(1)}px, 0)`;
        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';
      } else {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
      }
    }

    // 8. ?debug Performance Stats
    if (this.debugMode && this.callbacks.onDebugStats) {
      this.debugFrames++;
      this.debugAccum += rawDt;
      if (this.debugAccum >= 0.4) {
        this.callbacks.onDebugStats({
          fps: Math.round(this.debugFrames / this.debugAccum),
          calls: this.renderer.info.render.calls,
          triangles: this.renderer.info.render.triangles,
          tier: this.tier,
        });
        this.debugFrames = 0;
        this.debugAccum = 0;
      }
    }
  };

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    this.resizeObserver?.disconnect();

    const dom = this.renderer?.domElement;
    if (dom) {
      dom.removeEventListener('webglcontextlost', this.handleContextLost);
      dom.removeEventListener('pointerdown', this.onPointerDown);
      dom.removeEventListener('pointermove', this.onPointerMove);
      dom.removeEventListener('pointerup', this.onPointerUp);
      dom.removeEventListener('pointercancel', this.onPointerUp);
    }

    this.scene?.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material?.dispose();
        }
      }
    });

    this.mats?.disposeAll();
    this.textures?.disposeAll();
    this.envRT?.dispose();
    this.pmremGenerator?.dispose();
    this.composer?.dispose();
    this.renderer?.dispose();

    if (dom && dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
