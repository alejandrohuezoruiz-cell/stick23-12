import * as THREE from 'three';

const faceTextureCache = new Map();

/**
 * Draws a crisp 512x512 character face layer.
 * For Mister Stick (#11131a), eyes are proportioned (~26% of face width)
 * with clean white sclera, sharp pupils, expressive brows & mouth.
 */
export function getFaceTexture({
  eyes = 'dot',
  brows = 'flat',
  mouth = 'line',
  extras = [],
  skinTone = '#11131a',
  sweatFrame = 0,
} = {}) {
  const isDarkSkin = isHexDark(skinTone);
  const hasSweat = extras.includes('sweat-drop');
  const sweatStep = hasSweat ? sweatFrame % 24 : 0;
  const extrasKey = extras.slice().sort().join(',');
  const key = `${eyes}|${brows}|${mouth}|${extrasKey}|${isDarkSkin ? 'd' : 'l'}|${sweatStep}`;

  if (faceTextureCache.has(key)) return faceTextureCache.get(key);

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.5;
  const inkCol = isDarkSkin ? '#f4f6fb' : '#231a17';
  const strokeCol = '#090a0f';

  // Blush
  if (extras.includes('blush')) {
    ctx.fillStyle = 'rgba(240, 108, 128, 0.45)';
    ctx.beginPath();
    ctx.ellipse(cx - 115, cy + 36, 30, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 115, cy + 36, 30, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyes: proportioned ~26% of head width (radius ~54px on 512px head => ~108px width vs 410px face = ~26%)
  const eyeY = cy - 16;
  const eyeSep = 66;
  const eyeW = 52;
  const eyeH = 60;

  const drawEye = (ex, sideSign) => {
    if (eyes === 'sleep') {
      ctx.strokeStyle = inkCol;
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(ex, eyeY + 8, 36, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      return;
    }

    if (eyes === 'happy') {
      ctx.strokeStyle = inkCol;
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(ex, eyeY + 20, 36, 1.15 * Math.PI, 1.85 * Math.PI);
      ctx.stroke();
      return;
    }

    if (eyes === 'squint') {
      ctx.strokeStyle = inkCol;
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      if (sideSign < 0) {
        ctx.moveTo(ex - 26, eyeY - 18);
        ctx.lineTo(ex + 22, eyeY);
        ctx.lineTo(ex - 26, eyeY + 18);
      } else {
        ctx.moveTo(ex + 26, eyeY - 18);
        ctx.lineTo(ex - 22, eyeY);
        ctx.lineTo(ex + 26, eyeY + 18);
      }
      ctx.stroke();
      return;
    }

    // Standard / wide / smug / side / determined: clean proportioned white sclera
    const scale = eyes === 'wide' ? 1.14 : 1.0;
    const w = eyeW * scale;
    const h = eyeH * scale;

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, w, h, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = strokeCol;
    ctx.stroke();
    ctx.clip();

    // Pupil
    let px = ex;
    let py = eyeY + 2;
    let pr = eyes === 'wide' ? 14 : 21;
    if (eyes === 'side') {
      px += 20;
    } else if (eyes === 'smug') {
      py += 6;
    }
    ctx.fillStyle = '#0a0b10';
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();

    // Tiny crisp eye catchlight
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px - pr * 0.35, py - pr * 0.35, Math.max(4, pr * 0.28), 0, Math.PI * 2);
    ctx.fill();

    // Smug eyelid
    if (eyes === 'smug') {
      ctx.fillStyle = isDarkSkin ? '#11131a' : '#fbfbf9';
      ctx.fillRect(ex - w - 5, eyeY - h - 5, w * 2 + 10, h * 0.85);
      ctx.strokeStyle = inkCol;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(ex - w, eyeY - h * 0.15);
      ctx.lineTo(ex + w, eyeY - h * 0.15);
      ctx.stroke();
    }

    ctx.restore();
  };

  drawEye(cx - eyeSep, -1);
  drawEye(cx + eyeSep, 1);

  // Sunglasses extra
  if (extras.includes('sunglasses')) {
    for (const sx of [cx - eyeSep, cx + eyeSep]) {
      const grad = ctx.createLinearGradient(sx, eyeY - 46, sx, eyeY + 42);
      grad.addColorStop(0, '#ff8d3b');
      grad.addColorStop(0.55, '#3b78ff');
      grad.addColorStop(1, '#141c38');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#0b0c10';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.roundRect(sx - 58, eyeY - 42, 116, 78, 16);
      ctx.fill();
      ctx.stroke();
    }
    ctx.strokeStyle = '#0b0c10';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(cx - 12, eyeY - 12);
    ctx.lineTo(cx + 12, eyeY - 12);
    ctx.stroke();
  }

  // Brows
  const browY = eyeY - 78;
  ctx.strokeStyle = inkCol;
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  const drawBrow = (bx, side) => {
    ctx.beginPath();
    if (brows === 'flat') {
      ctx.moveTo(bx - 36, browY);
      ctx.lineTo(bx + 36, browY);
    } else if (brows === 'raised') {
      ctx.moveTo(bx - 36, browY - 10);
      ctx.quadraticCurveTo(bx, browY - 26, bx + 36, browY - 10);
    } else if (brows === 'angry') {
      if (side < 0) {
        ctx.moveTo(bx - 38, browY - 16);
        ctx.lineTo(bx + 34, browY + 12);
      } else {
        ctx.moveTo(bx - 34, browY + 12);
        ctx.lineTo(bx + 38, browY - 16);
      }
    } else if (brows === 'worried') {
      if (side < 0) {
        ctx.moveTo(bx - 36, browY + 12);
        ctx.lineTo(bx + 32, browY - 14);
      } else {
        ctx.moveTo(bx - 32, browY - 14);
        ctx.lineTo(bx + 36, browY + 12);
      }
    } else if (brows === 'one-up') {
      if (side < 0) {
        ctx.moveTo(bx - 34, browY + 4);
        ctx.lineTo(bx + 34, browY + 4);
      } else {
        ctx.moveTo(bx - 34, browY - 18);
        ctx.quadraticCurveTo(bx, browY - 32, bx + 34, browY - 14);
      }
    }
    ctx.stroke();
  };
  drawBrow(cx - eyeSep, -1);
  drawBrow(cx + eyeSep, 1);

  // Mustache extra (period 1788 officer)
  const mouthY = cy + 94;
  if (extras.includes('mustache')) {
    ctx.fillStyle = isDarkSkin ? '#2c3140' : '#2a1d17';
    ctx.strokeStyle = '#08090d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, mouthY - 22);
    ctx.quadraticCurveTo(cx - 46, mouthY - 34, cx - 72, mouthY - 6);
    ctx.quadraticCurveTo(cx - 35, mouthY - 2, cx, mouthY - 14);
    ctx.quadraticCurveTo(cx + 35, mouthY - 2, cx + 72, mouthY - 6);
    ctx.quadraticCurveTo(cx + 46, mouthY - 34, cx, mouthY - 22);
    ctx.fill();
    ctx.stroke();
  }

  // Mouth shapes
  ctx.strokeStyle = inkCol;
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (mouth === 'line' || mouth === 'talk-closed') {
    ctx.beginPath();
    ctx.moveTo(cx - 34, mouthY);
    ctx.lineTo(cx + 34, mouthY);
    ctx.stroke();
  } else if (mouth === 'smirk') {
    ctx.beginPath();
    ctx.moveTo(cx - 32, mouthY + 4);
    ctx.quadraticCurveTo(cx + 6, mouthY + 12, cx + 38, mouthY - 14);
    ctx.stroke();
  } else if (mouth === 'o' || mouth === 'talk-o') {
    ctx.fillStyle = '#1d0d12';
    ctx.beginPath();
    ctx.ellipse(cx, mouthY + 4, mouth === 'o' ? 22 : 18, mouth === 'o' ? 28 : 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (mouth === 'open-shout' || mouth === 'talk-a') {
    const mh = mouth === 'open-shout' ? 46 : 30;
    const mw = mouth === 'open-shout' ? 48 : 38;
    ctx.fillStyle = '#2b0d14';
    ctx.beginPath();
    ctx.moveTo(cx - mw, mouthY - 10);
    ctx.lineTo(cx + mw, mouthY - 10);
    ctx.quadraticCurveTo(cx + mw, mouthY + mh, cx, mouthY + mh);
    ctx.quadraticCurveTo(cx - mw, mouthY + mh, cx - mw, mouthY - 10);
    ctx.closePath();
    ctx.fill();
    // Red tongue
    ctx.fillStyle = '#d94854';
    ctx.beginPath();
    ctx.ellipse(cx, mouthY + mh * 0.68, mw * 0.52, mh * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (mouth === 'talk-e') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(cx - 36, mouthY - 12, 72, 24, 10);
    ctx.fill();
    ctx.stroke();
  } else if (mouth === 'grin-teeth') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(cx - 44, mouthY - 16, 88, 34, 12);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 4;
    for (const tx of [-22, 0, 22]) {
      ctx.beginPath();
      ctx.moveTo(cx + tx, mouthY - 14);
      ctx.lineTo(cx + tx, mouthY + 16);
      ctx.stroke();
    }
  } else if (mouth === 'grimace') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx - 44, mouthY + 10);
    ctx.quadraticCurveTo(cx, mouthY - 14, cx + 44, mouthY + 10);
    ctx.lineTo(cx + 40, mouthY + 26);
    ctx.quadraticCurveTo(cx, mouthY + 4, cx - 40, mouthY + 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Sweat-drop (slides down deterministically)
  if (hasSweat) {
    const sy = cy - 90 + sweatStep * 4;
    const sx = cx + 146;
    ctx.fillStyle = '#7ad4ff';
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 22);
    ctx.quadraticCurveTo(sx + 20, sy + 6, sx, sy + 20);
    ctx.quadraticCurveTo(sx - 20, sy + 6, sx, sy - 22);
    ctx.fill();
    ctx.stroke();
  }

  // Stress lines
  if (extras.includes('stress-lines')) {
    ctx.strokeStyle = '#ff6b57';
    ctx.lineWidth = 7;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(cx - 175, cy - 110 + i * 24);
      ctx.lineTo(cx - 135, cy - 102 + i * 24);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  faceTextureCache.set(key, tex);
  return tex;
}

export function isHexDark(hex) {
  const c = hex.replace('#', '');
  const n = parseInt(c.length === 3 ? c.replace(/(.)/g, '$1$1') : c, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 90;
}
