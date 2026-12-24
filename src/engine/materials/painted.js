import * as THREE from 'three';
import { mulberry32, hashString, clamp } from '../timeline.js';

const materialCache = new Map();
const textureCache = new Map();

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  return {
    r: (n >> 16) & 255,
    g: (n >> 8) & 255,
    b: n & 255,
  };
}

function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
    }
    h /= 6;
  }
  return { h, s, l };
}

function hslCss(h, s, l, a = 1) {
  return `hsla(${Math.round(h * 360)}, ${Math.round(clamp(s, 0, 1) * 100)}%, ${Math.round(clamp(l, 0, 1) * 100)}%, ${a})`;
}

function drawWobblyLine(ctx, x0, y0, x1, y1, rng, segments = 8, jitter = 2.5) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const x = x0 + (x1 - x0) * t + (rng() - 0.5) * jitter * 2;
    const y = y0 + (y1 - y0) * t + (rng() - 0.5) * jitter * 2;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

const HIGH_RES_PATTERNS = new Set(['wood-planks', 'grass-mud', 'cobblestone', 'soil-strata', 'road-asphalt']);

/**
 * Generates a Canvas2D hand-painted albedo texture + matching bump map.
 */
export function createPaintedTextures({
  baseColor = '#7d7a72',
  accentColor = '#544d44',
  pattern = 'brush',
  size = undefined,
  seed = 101,
  brushCount = 240,
  inkLines = true,
  grimeBottom = true,
  repeat = [1, 1],
} = {}) {
  const resolvedSize = size ?? (HIGH_RES_PATTERNS.has(pattern) ? 1024 : 512);
  const key = `${baseColor}|${accentColor}|${pattern}|${resolvedSize}|${seed}|${brushCount}|${inkLines}|${grimeBottom}|${repeat[0]}x${repeat[1]}`;
  if (textureCache.has(key)) return textureCache.get(key);

  size = resolvedSize;
  const rng = mulberry32(typeof seed === 'string' ? hashString(seed) : seed);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');

  // 1. Base fill
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  const { r, g, b } = hexToRgb(baseColor);
  const baseHsl = rgbToHsl(r, g, b);

  // 2. Brush layer (hundreds of semi-transparent elliptical rotated dabs)
  for (let i = 0; i < brushCount; i++) {
    const cx = rng() * size;
    const cy = rng() * size;
    const rx = (0.02 + rng() * 0.08) * size;
    const ry = rx * (0.28 + rng() * 0.45);
    const angle = rng() * Math.PI * 2;
    const hueDelta = (rng() - 0.5) * 0.04;
    const lightDelta = (rng() - 0.5) * 0.14;
    const alpha = 0.03 + rng() * 0.06;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = hslCss(
      (baseHsl.h + hueDelta + 1) % 1,
      baseHsl.s * (0.9 + rng() * 0.2),
      baseHsl.l + lightDelta,
      alpha
    );
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Relief dab on bump map
    bctx.save();
    bctx.translate(cx, cy);
    bctx.rotate(angle);
    const bVal = Math.round(128 + lightDelta * 320);
    bctx.fillStyle = `rgba(${bVal},${bVal},${bVal},0.12)`;
    bctx.beginPath();
    bctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    bctx.fill();
    bctx.restore();
  }

  // 3. Pattern layer
  if (pattern === 'cinder-blocks') {
    const rows = 8;
    const cols = 4;
    const rh = size / rows;
    const cw = size / cols;
    ctx.strokeStyle = 'rgba(35, 26, 23, 0.28)';
    ctx.lineWidth = Math.max(2, size * 0.006);
    bctx.strokeStyle = 'rgba(40,40,40,0.45)';
    bctx.lineWidth = Math.max(3, size * 0.008);

    for (let row = 0; row < rows; row++) {
      const y = row * rh;
      drawWobblyLine(ctx, 0, y, size, y, rng, 10, 1.5);
      drawWobblyLine(bctx, 0, y, size, y, rng, 10, 1.5);
      const offset = (row % 2) * (cw * 0.5);
      for (let col = 0; col <= cols; col++) {
        const x = (col * cw + offset) % size;
        drawWobblyLine(ctx, x, y, x, y + rh, rng, 4, 1.2);
        drawWobblyLine(bctx, x, y, x, y + rh, rng, 4, 1.2);
      }
    }
  } else if (pattern === 'wood-planks') {
    const planks = 6;
    const pw = size / planks;
    for (let i = 0; i < planks; i++) {
      const x = i * pw;
      const shade = (rng() - 0.5) * 0.08;
      ctx.fillStyle = hslCss(baseHsl.h, baseHsl.s, baseHsl.l + shade, 0.16);
      ctx.fillRect(x, 0, pw, size);

      // Wood grain streaks
      ctx.strokeStyle = 'rgba(35, 26, 23, 0.18)';
      ctx.lineWidth = 1.5;
      for (let gIdx = 0; gIdx < 5; gIdx++) {
        const gx = x + (0.15 + rng() * 0.7) * pw;
        drawWobblyLine(ctx, gx, 0, gx + (rng() - 0.5) * 8, size, rng, 10, 3);
      }
      ctx.strokeStyle = 'rgba(28, 20, 16, 0.45)';
      ctx.lineWidth = Math.max(2, size * 0.005);
      drawWobblyLine(ctx, x, 0, x, size, rng, 12, 1.5);
      drawWobblyLine(bctx, x, 0, x, size, rng, 12, 1.5);
    }
  } else if (pattern === 'cobblestone' || pattern === 'grass-mud') {
    // Pure soft filled painterly brush dabs (no bubble/contour strokes)
    const count = pattern === 'cobblestone' ? 140 : 180;
    for (let i = 0; i < count; i++) {
      const cx = rng() * size;
      const cy = rng() * size;
      const rx = (0.03 + rng() * 0.065) * size;
      const ry = rx * (0.28 + rng() * 0.42);
      const hueShift = (rng() - 0.5) * 0.03;
      const lightShift = (rng() - 0.5) * 0.14;
      const alpha = 0.03 + rng() * 0.06;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rng() * Math.PI * 2);
      ctx.fillStyle = pattern === 'cobblestone'
        ? hslCss((baseHsl.h + hueShift + 1) % 1, baseHsl.s * 0.9, baseHsl.l + lightShift, alpha)
        : hslCss((baseHsl.h + hueShift + 1) % 1, baseHsl.s * (0.85 + rng() * 0.25), baseHsl.l + lightShift - 0.04, alpha);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (pattern === 'checker-tiles') {
    const tiles = 6;
    const ts = size / tiles;
    for (let rIdx = 0; rIdx < tiles; rIdx++) {
      for (let cIdx = 0; cIdx < tiles; cIdx++) {
        if ((rIdx + cIdx) % 2 === 1) {
          ctx.fillStyle = accentColor;
          ctx.globalAlpha = 0.72;
          ctx.fillRect(cIdx * ts, rIdx * ts, ts, ts);
          ctx.globalAlpha = 1;
        }
      }
    }
  } else if (pattern === 'tent-canvas') {
    const stripes = 8;
    const sw = size / stripes;
    for (let i = 0; i < stripes; i++) {
      if (i % 2 === 0) {
        ctx.fillStyle = accentColor;
        ctx.globalAlpha = 0.24;
        ctx.fillRect(i * sw, 0, sw, size);
        ctx.globalAlpha = 1;
      }
    }
  } else if (pattern === 'metal-panels') {
    const step = size / 4;
    ctx.strokeStyle = 'rgba(20, 22, 28, 0.35)';
    ctx.lineWidth = 2.5;
    for (let i = 1; i < 4; i++) {
      drawWobblyLine(ctx, i * step, 0, i * step, size, rng, 6, 0.8);
      drawWobblyLine(ctx, 0, i * step, size, i * step, rng, 6, 0.8);
    }
    // Rivets
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    for (let rIdx = 0; rIdx < 4; rIdx++) {
      for (let cIdx = 0; cIdx < 4; cIdx++) {
        const bx = cIdx * step;
        const by = rIdx * step;
        for (const [ox, oy] of [[12, 12], [step - 12, 12], [12, step - 12], [step - 12, step - 12]]) {
          ctx.beginPath();
          ctx.arc(bx + ox, by + oy, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  } else if (pattern === 'soil-strata') {
    const layers = [
      { y: 0.0, h: 0.18, col: '#4a5c33' },
      { y: 0.18, h: 0.25, col: '#6d4c33' },
      { y: 0.43, h: 0.28, col: '#543927' },
      { y: 0.71, h: 0.29, col: '#3a2a22' },
    ];
    for (const lay of layers) {
      ctx.fillStyle = lay.col;
      ctx.fillRect(0, lay.y * size, size, lay.h * size);
      // Pebbles
      for (let p = 0; p < 28; p++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(200,180,150,0.35)' : 'rgba(25,18,14,0.45)';
        ctx.beginPath();
        ctx.ellipse(
          rng() * size,
          (lay.y + rng() * lay.h) * size,
          3 + rng() * 8,
          2 + rng() * 5,
          rng() * Math.PI,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.strokeStyle = '#231a17';
      ctx.lineWidth = 3;
      drawWobblyLine(ctx, 0, lay.y * size, size, lay.y * size, rng, 14, 4);
    }
  } else if (pattern === 'road-asphalt') {
    // Painted dirt shoulders along outer left/right borders
    const shoulderW = size * 0.11;
    const dirtCol = '#7a6347';
    ctx.fillStyle = dirtCol;
    ctx.fillRect(0, 0, shoulderW, size);
    ctx.fillRect(size - shoulderW, 0, shoulderW, size);

    // Wobbly painted asphalt lane body
    ctx.fillStyle = '#33363f';
    ctx.fillRect(shoulderW, 0, size - shoulderW * 2, size);

    // Subtle aggregate/brush speckles across asphalt
    for (let i = 0; i < 360; i++) {
      const px = shoulderW + rng() * (size - shoulderW * 2);
      const py = rng() * size;
      const rad = 1.2 + rng() * 3.8;
      const shade = rng() > 0.5 ? 'rgba(220,225,235,0.06)' : 'rgba(15,17,22,0.14)';
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
      bctx.fillStyle = rng() > 0.5 ? 'rgba(155,155,155,0.18)' : 'rgba(95,95,95,0.18)';
      bctx.beginPath();
      bctx.arc(px, py, rad * 1.1, 0, Math.PI * 2);
      bctx.fill();
    }

    // Soft dirt edge bleed onto road shoulders
    for (let side of [0, 1]) {
      const edgeX = side === 0 ? shoulderW : size - shoulderW;
      const grad = ctx.createLinearGradient(
        edgeX + (side === 0 ? -18 : 18),
        0,
        edgeX + (side === 0 ? 22 : -22),
        0
      );
      grad.addColorStop(0, 'rgba(122, 99, 71, 0.72)');
      grad.addColorStop(1, 'rgba(51, 54, 63, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(side === 0 ? shoulderW - 18 : size - shoulderW - 22, 0, 40, size);
    }

    // Solid white painted outer road lines
    ctx.fillStyle = 'rgba(240, 236, 224, 0.85)';
    const edgeLineW = Math.max(8, size * 0.014);
    ctx.fillRect(shoulderW + size * 0.032, 0, edgeLineW, size);
    ctx.fillRect(size - shoulderW - size * 0.032 - edgeLineW, 0, edgeLineW, size);

    // Dashed white center lane divider
    const centerW = Math.max(10, size * 0.018);
    const dashCount = 4;
    const stepH = size / dashCount;
    for (let d = 0; d < dashCount; d++) {
      ctx.fillRect(size * 0.5 - centerW * 0.5, d * stepH + stepH * 0.16, centerW, stepH * 0.52);
    }
  }

  // 4. Grime / AO edge layer
  if (grimeBottom) {
    const grad = ctx.createLinearGradient(0, size * 0.55, 0, size);
    grad.addColorStop(0, 'rgba(18, 14, 14, 0)');
    grad.addColorStop(1, 'rgba(18, 14, 14, 0.34)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  // 5. Hand-wobbly ink crack accents (props & walls only, never soft ground)
  if (inkLines && pattern !== 'cobblestone' && pattern !== 'grass-mud' && pattern !== 'brush' && pattern !== 'road-asphalt') {
    ctx.strokeStyle = 'rgba(35, 26, 23, 0.28)';
    ctx.lineWidth = 1.6;
    for (let c = 0; c < 6; c++) {
      const sx = rng() * size;
      const sy = rng() * size;
      drawWobblyLine(ctx, sx, sy, sx + (rng() - 0.5) * 90, sy + (rng() - 0.5) * 90, rng, 5, 4);
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeat[0], repeat[1]);
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repeat[0], repeat[1]);

  const res = { map, bumpMap };
  textureCache.set(key, res);
  return res;
}

export function getPaintedMaterial(opts = {}) {
  const {
    baseColor = '#7d7a72',
    accentColor = '#544d44',
    pattern = 'brush',
    roughness = 0.92,
    metalness = 0.0,
    bumpScale = 0.014,
    seed = 101,
    repeat = [1, 1],
    size = undefined,
    inkLines = true,
    grimeBottom = true,
  } = opts;

  const resolvedSize = size ?? (HIGH_RES_PATTERNS.has(pattern) ? 1024 : 512);
  const key = JSON.stringify({ baseColor, accentColor, pattern, roughness, metalness, bumpScale, seed, repeat, size: resolvedSize, inkLines, grimeBottom });
  if (materialCache.has(key)) return materialCache.get(key);

  const { map, bumpMap } = createPaintedTextures({
    baseColor,
    accentColor,
    pattern,
    size: resolvedSize,
    seed,
    inkLines,
    grimeBottom,
    repeat,
  });

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map,
    bumpMap,
    bumpScale,
    roughness,
    metalness,
  });
  materialCache.set(key, mat);
  return mat;
}

const sharedInkOutlineMaterial = new THREE.MeshBasicMaterial({
  color: 0x11131a,
  side: THREE.BackSide,
  transparent: true,
  opacity: 0.92,
  depthWrite: true,
});

/**
 * Adds a selective inverted-hull ink outline ONLY to hero story props.
 * Never call on background walls or floors.
 */
export function addSelectiveInkOutline(mesh, scaleFactor = 1.024, color = 0x11131a) {
  const mat = color === 0x11131a || color === 0x231a17
    ? sharedInkOutlineMaterial
    : new THREE.MeshBasicMaterial({
        color,
        side: THREE.BackSide,
        transparent: true,
        opacity: 0.92,
      });
  const outline = new THREE.Mesh(mesh.geometry, mat);
  outline.scale.setScalar(scaleFactor);
  outline.userData.isInkOutline = true;
  outline.userData.baseScale = scaleFactor;
  outline.castShadow = false;
  outline.receiveShadow = false;
  mesh.add(outline);
  return outline;
}

/**
 * Signature house touch: 1-frame ink "boil" every 3 frames on hero props.
 */
export function applyInkBoil(root, frameIndex) {
  const step = Math.floor(frameIndex / 3);
  root.traverse((child) => {
    if (child.userData && child.userData.isInkOutline) {
      const s = child.userData.baseScale || 1.03;
      const rng = mulberry32((step * 9973) ^ hashString(child.uuid.slice(0, 8)));
      const jx = (rng() - 0.5) * 0.008;
      const jy = (rng() - 0.5) * 0.008;
      child.position.set(jx, jy, 0);
      child.scale.setScalar(s + (rng() - 0.5) * 0.006);
    }
  });
}
