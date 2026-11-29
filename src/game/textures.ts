import * as THREE from 'three';

export interface FloorTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureRepeat(
  tex: THREE.CanvasTexture,
  repX: number,
  repY: number,
  anisotropy: number,
  isColor: boolean
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createFloorTextures(
  theme: 'cobble' | 'rooftop' | 'market' | 'garage' | 'neon' | 'highway',
  anisotropy: number
): FloorTextureSet {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);

  if (theme === 'cobble' || theme === 'market') {
    const warm = theme === 'cobble';
    ctx.fillStyle = warm ? '#5b4331' : '#654935';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#303030';
    bctx.fillRect(0, 0, 512, 512);

    const rows = 8;
    const cols = 4;
    const rh = 512 / rows;
    const cw = 512 / cols;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const x = col * cw + offset;
        const y = r * rh;
        const shade = ((r * 7 + col * 13) % 5) * 7;
        ctx.fillStyle = warm
          ? `rgb(${152 + shade}, ${116 + shade}, ${84 + shade})`
          : `rgb(${164 + shade}, ${126 + shade}, ${88 + shade})`;
        ctx.fillRect(x + 4, y + 4, cw - 8, rh - 8);
        ctx.strokeStyle = 'rgba(66, 44, 28, 0.48)';
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 5, y + 5, cw - 10, rh - 10);

        bctx.fillStyle = `rgb(${180 + shade}, ${180 + shade}, ${180 + shade})`;
        bctx.fillRect(x + 5, y + 5, cw - 10, rh - 10);
      }
    }
  } else if (theme === 'rooftop') {
    ctx.fillStyle = '#5a5360';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#606060';
    bctx.fillRect(0, 0, 512, 512);
    const step = 128;
    for (let y = 0; y < 512; y += step) {
      for (let x = 0; x < 512; x += step) {
        const v = ((x / step + y / step) % 2) * 10;
        ctx.fillStyle = `rgb(${112 + v}, ${102 + v}, ${116 + v})`;
        ctx.fillRect(x + 4, y + 4, step - 8, step - 8);
        bctx.fillStyle = '#bcbcbc';
        bctx.fillRect(x + 5, y + 5, step - 10, step - 10);
      }
    }
    // Subtle sun-baked dust speckles
    ctx.fillStyle = 'rgba(255, 196, 148, 0.08)';
    for (let i = 0; i < 160; i++) {
      ctx.fillRect((i * 73) % 512, (i * 137) % 512, 10, 10);
    }
  } else if (theme === 'garage') {
    ctx.fillStyle = '#3f4754';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 512, 512);
    // Expansion joints
    ctx.strokeStyle = '#28303b';
    ctx.lineWidth = 5;
    ctx.strokeRect(2, 2, 508, 508);
    ctx.beginPath();
    ctx.moveTo(256, 0);
    ctx.lineTo(256, 512);
    ctx.moveTo(0, 256);
    ctx.lineTo(512, 256);
    ctx.stroke();
    // Painted parking bay yellow stripes
    ctx.fillStyle = '#eab308';
    ctx.fillRect(18, 22, 14, 180);
    ctx.fillRect(480, 22, 14, 180);
    bctx.fillStyle = '#c8c8c8';
    bctx.fillRect(8, 8, 240, 240);
    bctx.fillRect(264, 264, 240, 240);
  } else if (theme === 'neon') {
    ctx.fillStyle = '#18102b';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#707070';
    bctx.fillRect(0, 0, 512, 512);
    // Sleek dark obsidian tiles with cyan/magenta grid lines
    const step = 128;
    for (let y = 0; y < 512; y += step) {
      for (let x = 0; x < 512; x += step) {
        ctx.fillStyle = (x + y) % 256 === 0 ? '#21153b' : '#1b1233';
        ctx.fillRect(x + 3, y + 3, step - 6, step - 6);
        bctx.fillStyle = '#c2c2c2';
        bctx.fillRect(x + 4, y + 4, step - 8, step - 8);
      }
    }
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, 508, 508);
    ctx.strokeStyle = 'rgba(217, 70, 239, 0.35)';
    ctx.beginPath();
    ctx.moveTo(256, 0);
    ctx.lineTo(256, 512);
    ctx.moveTo(0, 256);
    ctx.lineTo(512, 256);
    ctx.stroke();
  } else {
    // Highway asphalt with crisp lane dashes & yellow shoulder lines
    ctx.fillStyle = '#2d333d';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#909090';
    bctx.fillRect(0, 0, 512, 512);
    // Subtle asphalt grain
    for (let i = 0; i < 420; i++) {
      const gx = (i * 97) % 512;
      const gy = (i * 53) % 512;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(gx, gy, 6, 6);
    }
    // Outer yellow edges
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(18, 0, 14, 512);
    ctx.fillRect(480, 0, 14, 512);
    // Two dashed lane dividers
    ctx.fillStyle = '#f8fafc';
    for (let y = 24; y < 512; y += 128) {
      ctx.fillRect(172, y, 10, 68);
      ctx.fillRect(330, y, 10, 68);
    }
  }

  const rep = theme === 'highway' ? 1 : 9;
  const repY = theme === 'highway' ? 12 : 7;
  return {
    map: configureRepeat(new THREE.CanvasTexture(c), rep, repY, anisotropy, true),
    bumpMap: configureRepeat(new THREE.CanvasTexture(bc), rep, repY, anisotropy, false),
  };
}

export function createCrateTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#b97b43';
  ctx.fillRect(0, 0, 256, 256);
  // Horizontal planks
  ctx.fillStyle = '#a36834';
  for (let y = 0; y < 256; y += 64) {
    ctx.fillRect(0, y, 256, 58);
  }
  // Frame borders & diagonal brace
  ctx.strokeStyle = '#6f421d';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, 238, 238);
  ctx.beginPath();
  ctx.moveTo(20, 20);
  ctx.lineTo(236, 236);
  ctx.stroke();
  ctx.strokeStyle = '#d49a5d';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, 216, 216);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createHazardPillarTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, 0, 256, 256);
  // Lower yellow/black hazard band
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 148, 256, 86);
  ctx.fillStyle = '#111827';
  for (let i = -256; i < 512; i += 44) {
    ctx.beginPath();
    ctx.moveTo(i, 234);
    ctx.lineTo(i + 22, 234);
    ctx.lineTo(i + 62, 148);
    ctx.lineTo(i + 40, 148);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(6, 10, 18, 0.65)');
  grad.addColorStop(0.6, 'rgba(6, 10, 18, 0.3)');
  grad.addColorStop(1, 'rgba(6, 10, 18, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTelegraphRingTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.clearRect(0, 0, 128, 128);
  ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
  ctx.beginPath();
  ctx.arc(64, 64, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 110, 90, 0.95)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(64, 64, 54, 0, Math.PI * 2);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
