import * as THREE from 'three';

export interface ProceduralTextures {
  asphaltMap: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  sidewalkBump: THREE.CanvasTexture;
  plazaTileMap: THREE.CanvasTexture;
  buildingWindowMap: THREE.CanvasTexture;
  buildingWindowEmissive: THREE.CanvasTexture;
  buildingRoughness: THREE.CanvasTexture;
  brickMap: THREE.CanvasTexture;
  brickBump: THREE.CanvasTexture;
  metalBump: THREE.CanvasTexture;
  woodDeckMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  createSignTexture: (text: string, colorHex: string, bgHex?: string) => THREE.CanvasTexture;
  dispose: () => void;
}

function hash2d(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextures {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const created: THREE.CanvasTexture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    created.push(t);
    return t;
  };

  // 1. Wet Asphalt Road (albedo + roughness puddle variation + bump grain)
  const [aCanvas, aCtx] = makeCanvas(512, 512);
  aCtx.fillStyle = '#20242c';
  aCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const x = Math.floor(hash2d(i, 1) * 512);
    const y = Math.floor(hash2d(i, 2) * 512);
    const v = 26 + Math.floor(hash2d(i, 3) * 28);
    aCtx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    aCtx.fillRect(x, y, 2, 2);
  }
  // Subtle damp streaks
  for (let i = 0; i < 18; i++) {
    const rx = hash2d(i, 11) * 512;
    const ry = hash2d(i, 12) * 512;
    const rw = 40 + hash2d(i, 13) * 90;
    const grad = aCtx.createRadialGradient(rx, ry, 2, rx, ry, rw);
    grad.addColorStop(0, 'rgba(10,14,22,0.52)');
    grad.addColorStop(1, 'rgba(10,14,22,0)');
    aCtx.fillStyle = grad;
    aCtx.fillRect(rx - rw, ry - rw, rw * 2, rw * 2);
  }
  // Asphalt lane lines
  aCtx.fillStyle = 'rgba(242, 186, 86, 0.78)';
  for (let y = 16; y < 512; y += 96) {
    aCtx.fillRect(250, y, 12, 52);
  }
  aCtx.fillStyle = 'rgba(220, 226, 238, 0.35)';
  aCtx.fillRect(14, 0, 6, 512);
  aCtx.fillRect(492, 0, 6, 512);

  const [arCanvas, arCtx] = makeCanvas(512, 512);
  arCtx.fillStyle = '#9c9c9c'; // damp matte asphalt baseline
  arCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 20; i++) {
    const rx = hash2d(i, 11) * 512;
    const ry = hash2d(i, 12) * 512;
    const rw = 36 + hash2d(i, 13) * 86;
    const grad = arCtx.createRadialGradient(rx, ry, 4, rx, ry, rw);
    grad.addColorStop(0, 'rgb(30,30,30)'); // glossy puddle mirror patches
    grad.addColorStop(1, 'rgba(156,156,156,0)');
    arCtx.fillStyle = grad;
    arCtx.fillRect(rx - rw, ry - rw, rw * 2, rw * 2);
  }

  const [abCanvas, abCtx] = makeCanvas(256, 256);
  abCtx.fillStyle = '#808080';
  abCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const v = 90 + Math.floor(hash2d(i, 5) * 90);
    abCtx.fillStyle = `rgb(${v},${v},${v})`;
    abCtx.fillRect(hash2d(i, 6) * 256, hash2d(i, 7) * 256, 2, 2);
  }

  // 2. Sidewalk Concrete Slabs
  const [swCanvas, swCtx] = makeCanvas(256, 256);
  swCtx.fillStyle = '#535861';
  swCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const v = 74 + Math.floor(hash2d(i, 9) * 28);
    swCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    swCtx.fillRect(hash2d(i, 10) * 256, hash2d(i, 14) * 256, 2, 2);
  }
  swCtx.strokeStyle = 'rgba(22, 26, 32, 0.72)';
  swCtx.lineWidth = 4;
  for (let p = 0; p <= 256; p += 64) {
    swCtx.beginPath();
    swCtx.moveTo(p, 0);
    swCtx.lineTo(p, 256);
    swCtx.stroke();
    swCtx.beginPath();
    swCtx.moveTo(0, p);
    swCtx.lineTo(256, p);
    swCtx.stroke();
  }

  const [swbCanvas, swbCtx] = makeCanvas(256, 256);
  swbCtx.fillStyle = '#c0c0c0';
  swbCtx.fillRect(0, 0, 256, 256);
  swbCtx.strokeStyle = '#303030';
  swbCtx.lineWidth = 5;
  for (let p = 0; p <= 256; p += 64) {
    swbCtx.beginPath();
    swbCtx.moveTo(p, 0);
    swbCtx.lineTo(p, 256);
    swbCtx.stroke();
    swbCtx.beginPath();
    swbCtx.moveTo(0, p);
    swbCtx.lineTo(256, p);
    swbCtx.stroke();
  }

  // 3. Plaza Warm Stone Tile
  const [ptCanvas, ptCtx] = makeCanvas(256, 256);
  ptCtx.fillStyle = '#5c554c';
  ptCtx.fillRect(0, 0, 256, 256);
  for (let gx = 0; gx < 4; gx++) {
    for (let gy = 0; gy < 4; gy++) {
      const shade = (gx + gy) % 2 === 0 ? '#665d52' : '#534b42';
      ptCtx.fillStyle = shade;
      ptCtx.fillRect(gx * 64 + 2, gy * 64 + 2, 60, 60);
    }
  }
  for (let i = 0; i < 1500; i++) {
    const v = 70 + Math.floor(hash2d(i, 21) * 40);
    ptCtx.fillStyle = `rgba(${v},${v - 4},${v - 10},0.35)`;
    ptCtx.fillRect(hash2d(i, 22) * 256, hash2d(i, 23) * 256, 2, 2);
  }

  // 4. Modern Skyscraper Windows (albedo + glowing warm/cool emissive + glossy roughness)
  const [bwCanvas, bwCtx] = makeCanvas(512, 512);
  const [beCanvas, beCtx] = makeCanvas(512, 512);
  const [brCanvas, brCtx] = makeCanvas(512, 512);
  bwCtx.fillStyle = '#2c3340';
  bwCtx.fillRect(0, 0, 512, 512);
  beCtx.fillStyle = '#000000';
  beCtx.fillRect(0, 0, 512, 512);
  brCtx.fillStyle = '#d0d0d0'; // matte concrete mullions
  brCtx.fillRect(0, 0, 512, 512);

  const cols = 8;
  const rows = 8;
  const cw = 512 / cols;
  const ch = 512 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = hash2d(c * 3 + 1, r * 5 + 2);
      const wx = c * cw + 9;
      const wy = r * ch + 10;
      const ww = cw - 18;
      const wh = ch - 20;
      // Glass pane roughness (low = glossy reflection)
      brCtx.fillStyle = '#262626';
      brCtx.fillRect(wx, wy, ww, wh);
      if (lit > 0.42) {
        const warm = lit > 0.62;
        const colStr = warm ? '#f2c179' : '#7cb8e8';
        bwCtx.fillStyle = colStr;
        bwCtx.fillRect(wx, wy, ww, wh);
        beCtx.fillStyle = warm ? '#e0a250' : '#5092cc';
        beCtx.fillRect(wx, wy, ww, wh);
        // Subtle curtain gradient bar
        beCtx.fillStyle = 'rgba(0,0,0,0.28)';
        beCtx.fillRect(wx, wy, ww, wh * 0.35);
      } else {
        bwCtx.fillStyle = '#141a24';
        bwCtx.fillRect(wx, wy, ww, wh);
      }
    }
  }

  // 5. Masonry Brick Texture + Bump
  const [bkCanvas, bkCtx] = makeCanvas(256, 256);
  const [bkbCanvas, bkbCtx] = makeCanvas(256, 256);
  bkCtx.fillStyle = '#2c2724';
  bkCtx.fillRect(0, 0, 256, 256);
  bkbCtx.fillStyle = '#303030';
  bkbCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 12; row++) {
    const offset = row % 2 === 0 ? 0 : 16;
    for (let col = -1; col < 9; col++) {
      const tone = 110 + Math.floor(hash2d(col + 3, row + 7) * 42);
      bkCtx.fillStyle = `rgb(${tone},${Math.round(tone * 0.62)},${Math.round(tone * 0.48)})`;
      bkCtx.fillRect(col * 32 + offset + 2, row * 21.3 + 2, 28, 17);
      const bVal = 170 + Math.floor(hash2d(col + 9, row + 12) * 55);
      bkbCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bkbCtx.fillRect(col * 32 + offset + 2, row * 21.3 + 2, 28, 17);
    }
  }

  // 6. Brushed Metal Bump
  const [mbCanvas, mbCtx] = makeCanvas(256, 256);
  mbCtx.fillStyle = '#808080';
  mbCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) {
    const v = 105 + Math.floor(hash2d(y, 44) * 50);
    mbCtx.fillStyle = `rgb(${v},${v},${v})`;
    mbCtx.fillRect(0, y, 256, 1);
  }

  // 7. Wood Dock Deck
  const [wdCanvas, wdCtx] = makeCanvas(256, 256);
  wdCtx.fillStyle = '#473628';
  wdCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) {
    const y = i * 32;
    const tone = 58 + Math.floor(hash2d(i, 31) * 24);
    wdCtx.fillStyle = `rgb(${tone + 18},${tone},${Math.round(tone * 0.72)})`;
    wdCtx.fillRect(0, y + 1, 256, 29);
    wdCtx.fillStyle = '#1f160f';
    wdCtx.fillRect(0, y, 256, 2);
  }

  // 8. Soft Radial Contact Shadow Disc
  const [csCanvas, csCtx] = makeCanvas(128, 128);
  const csGrad = csCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  csGrad.addColorStop(0, 'rgba(0,0,0,0.68)');
  csGrad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  csGrad.addColorStop(1, 'rgba(0,0,0,0)');
  csCtx.fillStyle = csGrad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = track(new THREE.CanvasTexture(csCanvas));
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;

  const createSignTexture = (text: string, colorHex: string, bgHex = '#101520') => {
    const [sc, sCtx] = makeCanvas(512, 128);
    sCtx.fillStyle = bgHex;
    sCtx.fillRect(0, 0, 512, 128);
    sCtx.strokeStyle = colorHex;
    sCtx.lineWidth = 8;
    sCtx.strokeRect(8, 8, 496, 112);
    sCtx.fillStyle = colorHex;
    sCtx.font = '700 44px "Barlow Condensed", "Anton", sans-serif';
    sCtx.textAlign = 'center';
    sCtx.textBaseline = 'middle';
    sCtx.shadowColor = colorHex;
    sCtx.shadowBlur = 12;
    sCtx.fillText(text, 256, 66);
    const tex = track(new THREE.CanvasTexture(sc));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.max(1, maxAniso);
    return tex;
  };

  return {
    asphaltMap: track(configureTexture(aCanvas, true, maxAniso, 1, 8)),
    asphaltRoughness: track(configureTexture(arCanvas, false, maxAniso, 1, 8)),
    asphaltBump: track(configureTexture(abCanvas, false, maxAniso, 2, 12)),
    sidewalkMap: track(configureTexture(swCanvas, true, maxAniso, 8, 8)),
    sidewalkBump: track(configureTexture(swbCanvas, false, maxAniso, 8, 8)),
    plazaTileMap: track(configureTexture(ptCanvas, true, maxAniso, 5, 5)),
    buildingWindowMap: track(configureTexture(bwCanvas, true, maxAniso, 1, 1)),
    buildingWindowEmissive: track(configureTexture(beCanvas, true, maxAniso, 1, 1)),
    buildingRoughness: track(configureTexture(brCanvas, false, maxAniso, 1, 1)),
    brickMap: track(configureTexture(bkCanvas, true, maxAniso, 2, 2)),
    brickBump: track(configureTexture(bkbCanvas, false, maxAniso, 2, 2)),
    metalBump: track(configureTexture(mbCanvas, false, maxAniso, 1, 1)),
    woodDeckMap: track(configureTexture(wdCanvas, true, maxAniso, 6, 2)),
    contactShadowMap,
    createSignTexture,
    dispose: () => {
      for (const t of created) t.dispose();
    },
  };
}
