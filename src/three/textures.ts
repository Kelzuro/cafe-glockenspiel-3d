import * as THREE from 'three';

export interface CafeTextures {
  oakAlbedo: THREE.CanvasTexture;
  oakRoughness: THREE.CanvasTexture;
  marbleAlbedo: THREE.CanvasTexture;
  walnutAlbedo: THREE.CanvasTexture;
  velvetAlbedo: THREE.CanvasTexture;
  velvetBump: THREE.CanvasTexture;
  damaskAlbedo: THREE.CanvasTexture;
  terrazzoAlbedo: THREE.CanvasTexture;
  plasterAlbedo: THREE.CanvasTexture;
  carpetAlbedo: THREE.CanvasTexture;
  clockFace: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  leafSprite: THREE.CanvasTexture;
  softParticle: THREE.CanvasTexture;
  paintings: [THREE.CanvasTexture, THREE.CanvasTexture, THREE.CanvasTexture];
  disposeAll: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createCafeTextures(renderer: THREE.WebGLRenderer): CafeTextures {
  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const all: THREE.Texture[] = [];

  const register = (
    canvas: HTMLCanvasElement,
    { srgb = true, repeat = [1, 1] }: { srgb?: boolean; repeat?: [number, number] } = {}
  ): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = maxAniso;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    all.push(tex);
    return tex;
  };

  // 1. Oak Herringbone Parquet (1024x1024 Albedo + Roughness)
  const oakColC = document.createElement('canvas');
  oakColC.width = 1024;
  oakColC.height = 1024;
  const oCtx = oakColC.getContext('2d')!;

  const oakRoughC = document.createElement('canvas');
  oakRoughC.width = 1024;
  oakRoughC.height = 1024;
  const rCtx = oakRoughC.getContext('2d')!;

  oCtx.fillStyle = '#9E774D';
  oCtx.fillRect(0, 0, 1024, 1024);
  rCtx.fillStyle = '#8C8C8C';
  rCtx.fillRect(0, 0, 1024, 1024);

  const randOak = seededRand(401);
  const cols = 8;
  const rows = 16;
  const stepX = 1024 / cols;
  const stepY = 1024 / rows;

  for (let row = -2; row < rows + 2; row++) {
    for (let col = -1; col < cols + 1; col++) {
      const horiz = (row + col) % 2 === 0;
      const x = col * stepX;
      const y = row * stepY;
      const w = horiz ? stepX * 2 : stepX;
      const h = horiz ? stepY : stepY * 2;
      const delta = (randOak() - 0.5) * 28;
      const baseR = Math.round(176 + delta);
      const baseG = Math.round(134 + delta * 0.85);
      const baseB = Math.round(88 + delta * 0.6);

      oCtx.fillStyle = `rgb(${baseR}, ${baseG}, ${baseB})`;
      oCtx.fillRect(x + 1.5, y + 1.5, w - 3, h - 3);

      // Grain streaks along plank length
      oCtx.strokeStyle = `rgba(92, 62, 32, 0.14)`;
      oCtx.lineWidth = 1.2;
      for (let g = 0; g < 10; g++) {
        oCtx.beginPath();
        if (horiz) {
          const gy = y + 5 + randOak() * (h - 10);
          oCtx.moveTo(x + 2, gy);
          oCtx.bezierCurveTo(x + w * 0.33, gy + (randOak() - 0.5) * 5, x + w * 0.66, gy + (randOak() - 0.5) * 5, x + w - 2, gy);
        } else {
          const gx = x + 5 + randOak() * (w - 10);
          oCtx.moveTo(gx, y + 2);
          oCtx.bezierCurveTo(gx + (randOak() - 0.5) * 5, y + h * 0.33, gx + (randOak() - 0.5) * 5, y + h * 0.66, gx, y + h - 2);
        }
        oCtx.stroke();
      }

      // Dark chamfer seam
      oCtx.strokeStyle = 'rgba(54, 34, 18, 0.45)';
      oCtx.lineWidth = 2;
      oCtx.strokeRect(x + 1, y + 1, w - 2, h - 2);

      // Roughness per plank (110..168 -> ~0.43..0.66)
      const roughVal = Math.round(122 + (randOak() - 0.5) * 44);
      rCtx.fillStyle = `rgb(${roughVal}, ${roughVal}, ${roughVal})`;
      rCtx.fillRect(x + 2, y + 2, w - 4, h - 4);
      rCtx.strokeStyle = 'rgb(220,220,220)';
      rCtx.lineWidth = 2;
      rCtx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    }
  }
  const oakAlbedo = register(oakColC, { srgb: true, repeat: [2.5, 2.5] });
  const oakRoughness = register(oakRoughC, { srgb: false, repeat: [2.5, 2.5] });

  // 2. Jura / Carrara Marble (512x512)
  const marbleC = document.createElement('canvas');
  marbleC.width = 512;
  marbleC.height = 512;
  const mCtx = marbleC.getContext('2d')!;
  mCtx.fillStyle = '#F2ECE1';
  mCtx.fillRect(0, 0, 512, 512);
  const randM = seededRand(88);
  // Soft warm mineral clouds
  for (let i = 0; i < 24; i++) {
    const gx = randM() * 512;
    const gy = randM() * 512;
    const gr = 55 + randM() * 110;
    const grad = mCtx.createRadialGradient(gx, gy, 5, gx, gy, gr);
    grad.addColorStop(0, 'rgba(218, 206, 188, 0.16)');
    grad.addColorStop(1, 'rgba(218, 206, 188, 0)');
    mCtx.fillStyle = grad;
    mCtx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
  }
  // Layered sine-noise mineral veins
  for (let v = 0; v < 14; v++) {
    const startY = randM() * 512;
    const freq = 0.012 + randM() * 0.018;
    const amp = 16 + randM() * 34;
    const phase = randM() * Math.PI * 2;
    mCtx.strokeStyle = v % 3 === 0 ? 'rgba(182, 152, 114, 0.24)' : 'rgba(148, 138, 128, 0.22)';
    mCtx.lineWidth = v % 4 === 0 ? 2.4 : 1.1;
    mCtx.beginPath();
    for (let x = 0; x <= 512; x += 6) {
      const y = startY + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 2.7) * (amp * 0.3);
      if (x === 0) mCtx.moveTo(x, y);
      else mCtx.lineTo(x, y);
    }
    mCtx.stroke();
  }
  const marbleAlbedo = register(marbleC, { srgb: true, repeat: [1, 1] });

  // 3. European Walnut Wood Grain (512x512)
  const walC = document.createElement('canvas');
  walC.width = 512;
  walC.height = 512;
  const wCtx = walC.getContext('2d')!;
  wCtx.fillStyle = '#4B2F20';
  wCtx.fillRect(0, 0, 512, 512);
  const randW = seededRand(77);
  for (let i = 0; i < 90; i++) {
    const y0 = (i / 90) * 512;
    wCtx.strokeStyle = i % 3 === 0 ? 'rgba(32, 18, 10, 0.36)' : 'rgba(104, 68, 46, 0.22)';
    wCtx.lineWidth = 1.5 + randW() * 3;
    wCtx.beginPath();
    for (let x = 0; x <= 512; x += 12) {
      const y = y0 + Math.sin(x * 0.02 + i * 0.4) * 5;
      if (x === 0) wCtx.moveTo(x, y);
      else wCtx.lineTo(x, y);
    }
    wCtx.stroke();
  }
  const walnutAlbedo = register(walC, { srgb: true, repeat: [1, 1] });

  // 4. Burgundy Diamond-Tufted Velvet (512x512 Albedo + Bump)
  const velColC = document.createElement('canvas');
  velColC.width = 512;
  velColC.height = 512;
  const vcCtx = velColC.getContext('2d')!;

  const velBmpC = document.createElement('canvas');
  velBmpC.width = 512;
  velBmpC.height = 512;
  const vbCtx = velBmpC.getContext('2d')!;

  vcCtx.fillStyle = '#892431';
  vcCtx.fillRect(0, 0, 512, 512);
  vbCtx.fillStyle = '#D8D8D8';
  vbCtx.fillRect(0, 0, 512, 512);

  const spacing = 64;
  for (let gy = 0; gy <= 512; gy += spacing) {
    for (let gx = 0; gx <= 512; gx += spacing) {
      const cx = gx + ((gy / spacing) % 2) * (spacing * 0.5);
      // Tuft button depression
      const colGrad = vcCtx.createRadialGradient(cx, gy, 1, cx, gy, 18);
      colGrad.addColorStop(0, 'rgba(54, 10, 16, 0.85)');
      colGrad.addColorStop(0.4, 'rgba(92, 20, 30, 0.45)');
      colGrad.addColorStop(1, 'rgba(137, 36, 49, 0)');
      vcCtx.fillStyle = colGrad;
      vcCtx.beginPath();
      vcCtx.arc(cx, gy, 18, 0, Math.PI * 2);
      vcCtx.fill();

      const bmpGrad = vbCtx.createRadialGradient(cx, gy, 1, cx, gy, 24);
      bmpGrad.addColorStop(0, 'rgb(30, 30, 30)');
      bmpGrad.addColorStop(0.55, 'rgb(145, 145, 145)');
      bmpGrad.addColorStop(1, 'rgb(216, 216, 216)');
      vbCtx.fillStyle = bmpGrad;
      vbCtx.beginPath();
      vbCtx.arc(cx, gy, 24, 0, Math.PI * 2);
      vbCtx.fill();

      // Diamond crease lines
      vbCtx.strokeStyle = 'rgba(135,135,135,0.55)';
      vbCtx.lineWidth = 2;
      vbCtx.beginPath();
      vbCtx.moveTo(cx, gy);
      vbCtx.lineTo(cx + spacing * 0.5, gy + spacing);
      vbCtx.moveTo(cx, gy);
      vbCtx.lineTo(cx - spacing * 0.5, gy + spacing);
      vbCtx.stroke();
    }
  }
  const velvetAlbedo = register(velColC, { srgb: true, repeat: [2, 2] });
  const velvetBump = register(velBmpC, { srgb: false, repeat: [2, 2] });

  // 5. Roter Salon Damask Wallpaper (512x512)
  const damC = document.createElement('canvas');
  damC.width = 512;
  damC.height = 512;
  const dCtx = damC.getContext('2d')!;
  dCtx.fillStyle = '#6A1D27';
  dCtx.fillRect(0, 0, 512, 512);
  dCtx.strokeStyle = 'rgba(165, 58, 70, 0.35)';
  dCtx.fillStyle = 'rgba(148, 46, 58, 0.32)';
  dCtx.lineWidth = 2;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const cx = col * 128 + (row % 2) * 64;
      const cy = row * 128 + 64;
      dCtx.beginPath();
      dCtx.ellipse(cx, cy, 24, 42, 0, 0, Math.PI * 2);
      dCtx.fill();
      dCtx.stroke();
      dCtx.beginPath();
      dCtx.ellipse(cx - 22, cy - 12, 10, 22, -0.5, 0, Math.PI * 2);
      dCtx.ellipse(cx + 22, cy - 12, 10, 22, 0.5, 0, Math.PI * 2);
      dCtx.stroke();
    }
  }
  const damaskAlbedo = register(damC, { srgb: true, repeat: [3, 2] });

  // 6. Dark Bar Terrazzo (512x512)
  const terC = document.createElement('canvas');
  terC.width = 512;
  terC.height = 512;
  const tCtx = terC.getContext('2d')!;
  tCtx.fillStyle = '#232D28';
  tCtx.fillRect(0, 0, 512, 512);
  const randT = seededRand(902);
  const chipCols = ['#E8DFCF', '#C97848', '#8FA893', '#495851', '#D4A86A'];
  for (let i = 0; i < 420; i++) {
    const cx = randT() * 512;
    const cy = randT() * 512;
    const sz = 2 + randT() * 6;
    tCtx.fillStyle = chipCols[Math.floor(randT() * chipCols.length)];
    tCtx.beginPath();
    tCtx.moveTo(cx, cy);
    tCtx.lineTo(cx + sz, cy + randT() * sz);
    tCtx.lineTo(cx + randT() * sz * 0.5, cy + sz * 1.2);
    tCtx.closePath();
    tCtx.fill();
  }
  const terrazzoAlbedo = register(terC, { srgb: true, repeat: [3, 3] });

  // 7. Linen Plaster Wall (512x512)
  const plC = document.createElement('canvas');
  plC.width = 512;
  plC.height = 512;
  const pCtx = plC.getContext('2d')!;
  pCtx.fillStyle = '#EAE1D0';
  pCtx.fillRect(0, 0, 512, 512);
  const randP = seededRand(515);
  for (let i = 0; i < 900; i++) {
    const x = randP() * 512;
    const y = randP() * 512;
    const r = 1 + randP() * 8;
    pCtx.fillStyle = randP() > 0.5 ? 'rgba(255,252,245,0.14)' : 'rgba(184,170,148,0.14)';
    pCtx.fillRect(x, y, r, 1.5);
  }
  const plasterAlbedo = register(plC, { srgb: true, repeat: [2, 1] });

  // 8. Woven Burgundy Carpet (512x512)
  const carC = document.createElement('canvas');
  carC.width = 512;
  carC.height = 512;
  const cCtx = carC.getContext('2d')!;
  cCtx.fillStyle = '#531820';
  cCtx.fillRect(0, 0, 512, 512);
  const randC = seededRand(312);
  for (let y = 0; y < 512; y += 4) {
    for (let x = 0; x < 512; x += 6) {
      if (randC() > 0.45) {
        cCtx.fillStyle = randC() > 0.5 ? 'rgba(128, 36, 48, 0.28)' : 'rgba(42, 10, 15, 0.3)';
        cCtx.fillRect(x, y, 4, 2);
      }
    }
  }
  const carpetAlbedo = register(carC, { srgb: true, repeat: [3, 3] });

  // 9. Crisp 512x512 Glockenspiel Clock Dial
  const clkC = document.createElement('canvas');
  clkC.width = 512;
  clkC.height = 512;
  const kCtx = clkC.getContext('2d')!;
  kCtx.fillStyle = '#1E1A16';
  kCtx.fillRect(0, 0, 512, 512);

  kCtx.beginPath();
  kCtx.arc(256, 256, 232, 0, Math.PI * 2);
  kCtx.fillStyle = '#FAF0DC';
  kCtx.fill();
  kCtx.lineWidth = 18;
  kCtx.strokeStyle = '#D4A24E';
  kCtx.stroke();

  kCtx.beginPath();
  kCtx.arc(256, 256, 178, 0, Math.PI * 2);
  kCtx.lineWidth = 3;
  kCtx.strokeStyle = '#9C7534';
  kCtx.stroke();

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    kCtx.beginPath();
    kCtx.moveTo(256 + Math.cos(a) * 184, 256 + Math.sin(a) * 184);
    kCtx.lineTo(256 + Math.cos(a) * 212, 256 + Math.sin(a) * 212);
    kCtx.lineWidth = i % 3 === 0 ? 11 : 5;
    kCtx.strokeStyle = '#221810';
    kCtx.stroke();
  }
  // Ornate clock hands (at 11:55 -> almost chimes!)
  kCtx.strokeStyle = '#19140E';
  kCtx.lineCap = 'round';
  kCtx.lineWidth = 12;
  kCtx.beginPath();
  kCtx.moveTo(256, 256);
  kCtx.lineTo(232, 126);
  kCtx.stroke();
  kCtx.lineWidth = 8;
  kCtx.beginPath();
  kCtx.moveTo(256, 256);
  kCtx.lineTo(350, 170);
  kCtx.stroke();
  kCtx.beginPath();
  kCtx.arc(256, 256, 16, 0, Math.PI * 2);
  kCtx.fillStyle = '#D4A24E';
  kCtx.fill();
  const clockFace = register(clkC, { srgb: true, repeat: [1, 1] });
  clockFace.wrapS = THREE.ClampToEdgeWrapping;
  clockFace.wrapT = THREE.ClampToEdgeWrapping;

  // 10. Soft Radial Contact Shadow Decal
  const shC = document.createElement('canvas');
  shC.width = 256;
  shC.height = 256;
  const sCtx = shC.getContext('2d')!;
  const sg = sCtx.createRadialGradient(128, 128, 10, 128, 128, 122);
  sg.addColorStop(0, 'rgba(10, 14, 12, 0.45)');
  sg.addColorStop(0.55, 'rgba(10, 14, 12, 0.18)');
  sg.addColorStop(1, 'rgba(10, 14, 12, 0)');
  sCtx.fillStyle = sg;
  sCtx.fillRect(0, 0, 256, 256);
  const contactShadow = register(shC, { srgb: false, repeat: [1, 1] });
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  // 11. Botanical Leaf Sprite with Alpha
  const lfC = document.createElement('canvas');
  lfC.width = 128;
  lfC.height = 128;
  const lCtx = lfC.getContext('2d')!;
  lCtx.clearRect(0, 0, 128, 128);
  const lg = lCtx.createLinearGradient(24, 16, 104, 112);
  lg.addColorStop(0, '#5A8F63');
  lg.addColorStop(0.5, '#3E6E49');
  lg.addColorStop(1, '#2D5236');
  lCtx.fillStyle = lg;
  lCtx.beginPath();
  lCtx.moveTo(64, 6);
  lCtx.quadraticCurveTo(106, 46, 64, 122);
  lCtx.quadraticCurveTo(22, 46, 64, 6);
  lCtx.fill();
  lCtx.strokeStyle = 'rgba(155, 200, 148, 0.45)';
  lCtx.lineWidth = 2;
  lCtx.beginPath();
  lCtx.moveTo(64, 14);
  lCtx.lineTo(64, 118);
  lCtx.stroke();
  const leafSprite = register(lfC, { srgb: true, repeat: [1, 1] });
  leafSprite.wrapS = THREE.ClampToEdgeWrapping;
  leafSprite.wrapT = THREE.ClampToEdgeWrapping;

  // 12. Soft Circular Particle Sprite
  const ptC = document.createElement('canvas');
  ptC.width = 64;
  ptC.height = 64;
  const ptCtx = ptC.getContext('2d')!;
  const ptG = ptCtx.createRadialGradient(32, 32, 1, 32, 32, 30);
  ptG.addColorStop(0, 'rgba(255, 252, 245, 0.9)');
  ptG.addColorStop(0.45, 'rgba(255, 245, 225, 0.38)');
  ptG.addColorStop(1, 'rgba(255, 245, 225, 0)');
  ptCtx.fillStyle = ptG;
  ptCtx.fillRect(0, 0, 64, 64);
  const softParticle = register(ptC, { srgb: true, repeat: [1, 1] });
  softParticle.wrapS = THREE.ClampToEdgeWrapping;
  softParticle.wrapT = THREE.ClampToEdgeWrapping;

  // 13. Three Munich Modernist Canvas Paintings (Bauhaus / Blaue Reiter inspired)
  const makePainting = (bg: string, c1: string, c2: string, mode: number): THREE.CanvasTexture => {
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 320;
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 320);

    if (mode === 0) {
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.arc(138, 128, 74, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c2;
      ctx.fillRect(42, 175, 132, 95);
      ctx.strokeStyle = '#15221B';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(36, 260);
      ctx.lineTo(220, 65);
      ctx.stroke();
    } else if (mode === 1) {
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.moveTo(40, 270);
      ctx.lineTo(130, 52);
      ctx.lineTo(216, 270);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.arc(172, 110, 42, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.ellipse(128, 160, 82, 110, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.arc(112, 135, 38, 0, Math.PI * 2);
      ctx.fill();
    }
    const t = register(cv, { srgb: true, repeat: [1, 1] });
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  };

  const paintings: [THREE.CanvasTexture, THREE.CanvasTexture, THREE.CanvasTexture] = [
    makePainting('#F0E6D2', '#C97848', '#1C3F33', 0),
    makePainting('#E9DFC9', '#8E2934', '#D4A24E', 1),
    makePainting('#1B3026', '#C97848', '#F2E7D3', 2),
  ];

  return {
    oakAlbedo,
    oakRoughness,
    marbleAlbedo,
    walnutAlbedo,
    velvetAlbedo,
    velvetBump,
    damaskAlbedo,
    terrazzoAlbedo,
    plasterAlbedo,
    carpetAlbedo,
    clockFace,
    contactShadow,
    leafSprite,
    softParticle,
    paintings,
    disposeAll: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
