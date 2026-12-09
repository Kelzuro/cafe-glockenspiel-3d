import * as THREE from 'three';
import { CafeTextures } from './textures';

export interface CafeMaterials {
  oakFloor: THREE.MeshStandardMaterial;
  winterFloor: THREE.MeshStandardMaterial;
  terrazzoFloor: THREE.MeshStandardMaterial;
  salonCarpet: THREE.MeshStandardMaterial;
  plasterWall: THREE.MeshStandardMaterial;
  damaskWall: THREE.MeshStandardMaterial;
  walnut: THREE.MeshStandardMaterial;
  sectionCutCap: THREE.MeshStandardMaterial;
  marble: THREE.MeshPhysicalMaterial;
  velvet: THREE.MeshPhysicalMaterial;
  brass: THREE.MeshStandardMaterial;
  chromeSteel: THREE.MeshStandardMaterial;
  chairWood: THREE.MeshStandardMaterial;
  mirror: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  terracotta: THREE.MeshStandardMaterial;
  leaf: THREE.MeshStandardMaterial;
  bulb: THREE.MeshStandardMaterial;
  sconceShade: THREE.MeshStandardMaterial;
  candleWax: THREE.MeshStandardMaterial;
  candleFlame: THREE.MeshBasicMaterial;
  porcelain: THREE.MeshStandardMaterial;
  pastry: THREE.MeshStandardMaterial;
  bottleGlass: THREE.MeshPhysicalMaterial;
  gothicStone: THREE.MeshStandardMaterial;
  copperRoof: THREE.MeshStandardMaterial;
  windowGlow: THREE.MeshStandardMaterial;
  clockDial: THREE.MeshBasicMaterial;
  disposeAll: () => void;
}

export function createMaterials(tex: CafeTextures, tier: 'high' | 'low'): CafeMaterials {
  const created: THREE.Material[] = [];
  const track = <T extends THREE.Material>(m: T): T => {
    created.push(m);
    return m;
  };

  const oakFloor = track(
    new THREE.MeshStandardMaterial({
      map: tex.oakAlbedo,
      roughnessMap: tex.oakRoughness,
      roughness: 0.72,
      metalness: 0.04,
    })
  );

  const winterFloor = track(
    new THREE.MeshStandardMaterial({
      map: tex.marbleAlbedo,
      color: '#E5DCCB',
      roughness: 0.42,
      metalness: 0.05,
    })
  );

  const terrazzoFloor = track(
    new THREE.MeshStandardMaterial({
      map: tex.terrazzoAlbedo,
      roughness: 0.36,
      metalness: 0.08,
    })
  );

  const salonCarpet = track(
    new THREE.MeshStandardMaterial({
      map: tex.carpetAlbedo,
      roughness: 0.92,
      metalness: 0.02,
    })
  );

  const plasterWall = track(
    new THREE.MeshStandardMaterial({
      map: tex.plasterAlbedo,
      roughness: 0.84,
      metalness: 0.02,
    })
  );

  const damaskWall = track(
    new THREE.MeshStandardMaterial({
      map: tex.damaskAlbedo,
      roughness: 0.78,
      metalness: 0.04,
    })
  );

  const walnut = track(
    new THREE.MeshStandardMaterial({
      map: tex.walnutAlbedo,
      roughness: 0.42,
      metalness: 0.08,
    })
  );

  const sectionCutCap = track(
    new THREE.MeshStandardMaterial({
      color: '#1A1F1C',
      roughness: 0.92,
      metalness: 0.02,
    })
  );

  const marble = track(
    new THREE.MeshPhysicalMaterial({
      map: tex.marbleAlbedo,
      color: '#EAE2D6',
      roughness: 0.24,
      metalness: 0.04,
      clearcoat: tier === 'high' ? 0.36 : 0.14,
      clearcoatRoughness: 0.18,
    })
  );

  const velvet = track(
    new THREE.MeshPhysicalMaterial({
      map: tex.velvetAlbedo,
      bumpMap: tex.velvetBump,
      bumpScale: 0.022,
      roughness: 0.85,
      metalness: 0.02,
      sheen: 1.0,
      sheenRoughness: 0.48,
      sheenColor: new THREE.Color('#D97A88'),
    })
  );

  const brass = track(
    new THREE.MeshStandardMaterial({
      color: '#D4A558',
      roughness: 0.28,
      metalness: 1.0,
    })
  );

  const chromeSteel = track(
    new THREE.MeshStandardMaterial({
      color: '#D5DBE3',
      roughness: 0.18,
      metalness: 0.95,
    })
  );

  const chairWood = track(
    new THREE.MeshStandardMaterial({
      color: '#342015',
      roughness: 0.46,
      metalness: 0.06,
    })
  );

  const mirror = track(
    new THREE.MeshStandardMaterial({
      color: '#B8C5CE',
      roughness: 0.04,
      metalness: 1.0,
    })
  );

  const glass = track(
    new THREE.MeshPhysicalMaterial({
      color: '#D4ECFF',
      transparent: true,
      opacity: 0.1,
      roughness: 0.18,
      metalness: 0.04,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  const terracotta = track(
    new THREE.MeshStandardMaterial({
      color: '#B86647',
      roughness: 0.72,
      metalness: 0.02,
    })
  );

  const leaf = track(
    new THREE.MeshStandardMaterial({
      map: tex.leafSprite,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.62,
      metalness: 0.02,
    })
  );

  const bulb = track(
    new THREE.MeshStandardMaterial({
      color: '#FFF4DC',
      emissive: new THREE.Color('#FFD9A0'),
      emissiveIntensity: 1.6,
      roughness: 0.2,
    })
  );

  const sconceShade = track(
    new THREE.MeshStandardMaterial({
      color: '#F5E8CE',
      emissive: new THREE.Color('#FFB96A'),
      emissiveIntensity: 1.4,
      roughness: 0.65,
      side: THREE.DoubleSide,
    })
  );

  const candleWax = track(
    new THREE.MeshStandardMaterial({
      color: '#FAF3E6',
      roughness: 0.55,
    })
  );

  const candleFlame = track(
    new THREE.MeshBasicMaterial({
      color: '#FFE08A',
    })
  );

  const porcelain = track(
    new THREE.MeshStandardMaterial({
      color: '#F8F5EE',
      roughness: 0.18,
      metalness: 0.04,
    })
  );

  const pastry = track(
    new THREE.MeshStandardMaterial({
      color: '#D79554',
      roughness: 0.65,
    })
  );

  const bottleGlass = track(
    new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF', // modulated via instanceColor
      roughness: 0.14,
      metalness: 0.12,
      clearcoat: 0.6,
    })
  );

  const gothicStone = track(
    new THREE.MeshStandardMaterial({
      color: '#736A5C',
      roughness: 0.86,
      metalness: 0.02,
    })
  );

  const copperRoof = track(
    new THREE.MeshStandardMaterial({
      color: '#4F7E6B',
      roughness: 0.52,
      metalness: 0.18,
    })
  );

  const windowGlow = track(
    new THREE.MeshStandardMaterial({
      color: '#2B3646',
      emissive: new THREE.Color('#FFD27D'),
      emissiveIntensity: 0.15,
      roughness: 0.3,
    })
  );

  const clockDial = track(
    new THREE.MeshBasicMaterial({
      map: tex.clockFace,
    })
  );

  return {
    oakFloor,
    winterFloor,
    terrazzoFloor,
    salonCarpet,
    plasterWall,
    damaskWall,
    walnut,
    sectionCutCap,
    marble,
    velvet,
    brass,
    chromeSteel,
    chairWood,
    mirror,
    glass,
    terracotta,
    leaf,
    bulb,
    sconceShade,
    candleWax,
    candleFlame,
    porcelain,
    pastry,
    bottleGlass,
    gothicStone,
    copperRoof,
    windowGlow,
    clockDial,
    disposeAll: () => {
      created.forEach((m) => m.dispose());
    },
  };
}
