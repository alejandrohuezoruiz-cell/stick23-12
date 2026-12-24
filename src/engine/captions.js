import * as THREE from 'three';
import { clamp, easeOutBack } from './timeline.js';

/**
 * Orthographic post-FX overlay scene for:
 * 1. Exact 1-word captions (Poppins ExtraBold 800, 78px at 1080w, white with 10px black stroke, y=70% height ~1344px, pop easeOutBack).
 * 2. Subtle end-frame ink-circle border framing the final shot (never covers screen to pure black).
 * Rendered AFTER post-processing so captions are never bloomed, blurred, or graded.
 */
export class CaptionOverlay {
  constructor(logicalWidth = 1080, logicalHeight = 1920) {
    this.width = logicalWidth;
    this.height = logicalHeight;

    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(0, logicalWidth, logicalHeight, 0, -100, 100);
    this.camera.position.z = 10;

    // Caption sprite plane (1:1 logical pixels on 1080px width)
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1080;
    this.canvas.height = 280;
    this.ctx = this.canvas.getContext('2d');

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;

    this.captionMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1080, 280),
      new THREE.MeshBasicMaterial({
        map: this.texture,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      })
    );
    // 62% from top (y ≈ 1190px) => 38% from bottom (729.6px) in Orthographic (0 bottom, 1920 top)
    this.captionMesh.position.set(logicalWidth * 0.5, logicalHeight * 0.38, 1);
    this.scene.add(this.captionMesh);

    this.lastRenderedWordKey = '';

    // End-frame ink-circle iris overlay
    this.irisCanvas = document.createElement('canvas');
    this.irisCanvas.width = 540;
    this.irisCanvas.height = 960;
    this.irisCtx = this.irisCanvas.getContext('2d');
    this.irisTexture = new THREE.CanvasTexture(this.irisCanvas);
    this.irisTexture.colorSpace = THREE.SRGBColorSpace;
    this.irisMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(logicalWidth, logicalHeight),
      new THREE.MeshBasicMaterial({
        map: this.irisTexture,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      })
    );
    this.irisMesh.position.set(logicalWidth * 0.5, logicalHeight * 0.5, 2);
    this.irisMesh.visible = false;
    this.scene.add(this.irisMesh);
  }

  drawChunkOrWord(chunkObj, fallbackWordObj = null) {
    const wordsList = chunkObj && Array.isArray(chunkObj.words) && chunkObj.words.length > 0
      ? chunkObj.words
      : fallbackWordObj
        ? [fallbackWordObj]
        : [];
    const key = wordsList.map((w) => `${w.w}:${w.emphasis ? 1 : 0}`).join('|');
    if (key === this.lastRenderedWordKey) return;
    this.lastRenderedWordKey = key;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (wordsList.length === 0) {
      this.texture.needsUpdate = true;
      return;
    }

    const cx = this.canvas.width * 0.5;
    const cy = this.canvas.height * 0.5;
    const maxLineWidth = 980;

    ctx.save();
    ctx.font = '800 74px "Poppins", "Plus Jakarta Sans", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;

    // Measure full single line so 2-3 words stay centered and shrink slightly only if very long
    const spaceW = ctx.measureText(' ').width;
    const widths = wordsList.map((w) => ctx.measureText(w.w).width);
    const totalW = widths.reduce((sum, w) => sum + w, 0) + spaceW * Math.max(0, wordsList.length - 1);
    const fitScale = totalW > maxLineWidth ? maxLineWidth / totalW : 1.0;

    ctx.translate(cx, cy);
    ctx.scale(fitScale, fitScale);

    // Draw centered word-by-word so individual emphasis words render in #ffd84a
    let cursorX = -totalW * 0.5;
    ctx.textAlign = 'left';

    // Pass 1: drop shadow + 10px black stroke (lineWidth = 20 because stroke centers on path)
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 6;
    ctx.shadowBlur = 9;
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 20;
    for (let i = 0; i < wordsList.length; i++) {
      ctx.strokeText(wordsList[i].w, cursorX, 0);
      cursorX += widths[i] + spaceW;
    }

    // Pass 2: crisp fills (#ffd84a for emphasis, #ffffff otherwise)
    ctx.shadowColor = 'transparent';
    cursorX = -totalW * 0.5;
    for (let i = 0; i < wordsList.length; i++) {
      ctx.fillStyle = wordsList[i].emphasis ? '#ffd84a' : '#ffffff';
      ctx.fillText(wordsList[i].w, cursorX, 0);
      cursorX += widths[i] + spaceW;
    }

    ctx.restore();
    this.texture.needsUpdate = true;
  }

  update({
    activeWord = null,
    wordLocalFrame = 0,
    activeChunk = null,
    chunkLocalFrame = null,
    fps = 60,
    showCaptions = true,
    endIrisProgress = 0,
  }) {
    const hasContent = Boolean(activeChunk || activeWord);
    if (!showCaptions || !hasContent) {
      this.captionMesh.visible = false;
    } else {
      this.captionMesh.visible = true;
      this.drawChunkOrWord(activeChunk, activeWord);

      // Pop-in animation on new 2-3 word block: scale 0.72 -> 1.06 -> 1.0 over ~0.13s (easeOutBack)
      const localF = chunkLocalFrame != null ? chunkLocalFrame : wordLocalFrame;
      const popFrames = Math.max(4, Math.round(fps * 0.13));
      const t = clamp(localF / popFrames, 0, 1);
      const pop = localF >= popFrames ? 1.0 : 0.72 + 0.28 * easeOutBack(t, 1.9);
      const hasEmphasis = Boolean(activeChunk ? activeChunk.emphasis : activeWord?.emphasis);
      const emphScale = hasEmphasis ? 1.06 : 1.0;
      this.captionMesh.scale.setScalar(pop * emphScale);
    }

    // Subtle end-frame ink-circle border (leaves final wide shot cleanly visible up to last frame)
    if (endIrisProgress > 0.001) {
      this.irisMesh.visible = true;
      const ictx = this.irisCtx;
      const w = this.irisCanvas.width;
      const h = this.irisCanvas.height;
      ictx.clearRect(0, 0, w, h);
      ictx.fillStyle = 'rgba(7, 8, 12, 0.78)';
      ictx.fillRect(0, 0, w, h);

      const maxR = Math.hypot(w * 0.5, h * 0.5) * 1.05;
      const minR = w * 0.47;
      const r = maxR - (maxR - minR) * clamp(endIrisProgress, 0, 1);

      ictx.save();
      ictx.globalCompositeOperation = 'destination-out';
      ictx.beginPath();
      ictx.arc(w * 0.5, h * 0.5, r, 0, Math.PI * 2);
      ictx.fill();
      ictx.restore();

      // Subtle dark ink ring border around frame
      ictx.strokeStyle = '#231a17';
      ictx.lineWidth = 5;
      ictx.beginPath();
      ictx.arc(w * 0.5, h * 0.5, r, 0, Math.PI * 2);
      ictx.stroke();

      this.irisTexture.needsUpdate = true;
    } else {
      this.irisMesh.visible = false;
    }
  }
}
