import * as THREE from 'three';
import {
  createEngineRenderer,
  attachStudioEnvironment,
  detectSoftwareWebGL,
} from './renderer.js';
import { LightingRig } from './lighting.js';
import { PostChain } from './post.js';
import { StickCharacter } from './characters/Character.js';
import { getOrBuildSet } from './sets/index.js';
import { evaluateCamera } from './camera.js';
import { TransitionController } from './transitions.js';
import { ProceduralFXManager } from './fx.js';
import { CaptionOverlay } from './captions.js';
import {
  parseFilmTimeline,
  evaluateTimelineAtFrame,
  hashString,
  clamp,
  lerp,
  easeInOutSine,
  easeOutBack,
} from './timeline.js';
import { applyInkBoil } from './materials/painted.js';

const XRAY_SHELL_MAT = new THREE.MeshStandardMaterial({
  color: '#2da9ff',
  emissive: '#1478ff',
  emissiveIntensity: 0.65,
  transparent: true,
  opacity: 0.36,
  roughness: 0.25,
  metalness: 0.1,
  depthWrite: false,
  side: THREE.DoubleSide,
});

const INTERNAL_NAME_RE = /inner|core|gear|engine|motor|piston|internal|heart|axis|axle|shaft|rotor/i;
const WHEEL_NAME_RE = /wheel|rueda|tyre|tire/i;

const ACTOR_XRAY_CACHE = new WeakMap();
const ACTOR_PHONE_CACHE = new WeakMap();

let _cachedBrainTex = null;
function getStylizedPinkBrainTexture() {
  if (_cachedBrainTex) return _cachedBrainTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  // Soft pink outer glow
  const glow = ctx.createRadialGradient(128, 122, 24, 128, 122, 118);
  glow.addColorStop(0, 'rgba(255, 110, 175, 0.48)');
  glow.addColorStop(1, 'rgba(255, 110, 175, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 256, 256);

  // Brain stem
  ctx.fillStyle = '#f28bb8';
  ctx.strokeStyle = '#5c1438';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.roundRect(110, 166, 36, 46, 12);
  ctx.fill();
  ctx.stroke();

  // Left & Right rounded cerebral hemispheres (clean unmistakable brain silhouette!)
  const drawLobe = (cx, cy, rx, ry) => {
    ctx.fillStyle = '#ff80b5';
    ctx.strokeStyle = '#5c1438';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };
  drawLobe(92, 122, 54, 62);
  drawLobe(164, 122, 54, 62);

  // Upper frontal puffs to unify brain crown
  ctx.fillStyle = '#ff94c2';
  ctx.beginPath();
  ctx.ellipse(98, 92, 42, 34, -0.2, 0, Math.PI * 2);
  ctx.ellipse(158, 92, 42, 34, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Center sulcus dividing hemispheres
  ctx.strokeStyle = '#801c4b';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(128, 64);
  ctx.lineTo(128, 178);
  ctx.stroke();

  // Curved stylized brain folds (gyri) — zero eyes, zero owl circle!
  ctx.strokeStyle = '#8f1f54';
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'round';
  const folds = [
    [62, 102, 86, 86, 108, 104],
    [56, 134, 82, 122, 108, 140],
    [72, 162, 94, 152, 114, 166],
    [194, 102, 170, 86, 148, 104],
    [200, 134, 174, 122, 148, 140],
    [184, 162, 162, 152, 142, 166],
  ];
  for (const [x1, y1, cx1, cy1, x2, y2] of folds) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx1, cy1, x2, y2);
    ctx.stroke();
  }

  // Glossy soft highlight on upper-left curve
  ctx.strokeStyle = 'rgba(255, 232, 244, 0.72)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(92, 98, 28, Math.PI * 1.15, Math.PI * 1.65);
  ctx.stroke();

  _cachedBrainTex = new THREE.CanvasTexture(c);
  _cachedBrainTex.colorSpace = THREE.SRGBColorSpace;
  return _cachedBrainTex;
}

function getOrCreateActorXrayOverlay(char) {
  let overlay = ACTOR_XRAY_CACHE.get(char);
  if (overlay) return overlay;

  const H = char.H || 0.36;
  const origMats = {
    head: char.headMesh.material,
    torso: char.torsoMesh.material,
    leftArm: char.leftArmMesh.material,
    rightArm: char.rightArmMesh.material,
    leftLeg: char.leftLegMesh.material,
    rightLeg: char.rightLegMesh.material,
    leftHand: char.leftHand.material,
    rightHand: char.rightHand.material,
  };

  // --- Clean Stylized Pink Folded Brain inside char.headGroup (NO owl eyes, NO yellow disc!) ---
  const brainGroup = new THREE.Group();
  brainGroup.name = 'xray_brain';
  brainGroup.position.set(0, 0.04 * H, 0.022);

  const brainMat = new THREE.MeshBasicMaterial({
    map: getStylizedPinkBrainTexture(),
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const brainPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.82 * H, 0.80 * H), brainMat);
  brainGroup.add(brainPlane);

  // Subtle alert glow ring behind brain (flashes softly on alarm)
  const alertRingMat = new THREE.MeshBasicMaterial({
    color: '#ffe14d',
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const alertRing = new THREE.Mesh(new THREE.RingGeometry(0.36 * H, 0.44 * H, 24), alertRingMat);
  alertRing.position.z = -0.002;
  brainGroup.add(alertRing);

  brainGroup.visible = false;
  char.headGroup.add(brainGroup);

  // --- Branching Yellow/Cyan Electric Spine-to-Feet Bolts inside char.bodyGroup ---
  const boltGroup = new THREE.Group();
  boltGroup.name = 'xray_lightning';
  boltGroup.position.set(0, 0, 0.026);

  const makeBoltPts = (pts, outerHex = '#ffe14d', innerHex = '#7cf5ff') => {
    const grp = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: outerHex, side: THREE.DoubleSide });
    const glowMat = new THREE.MeshBasicMaterial({ color: innerHex, side: THREE.DoubleSide });
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[i + 1];
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      const seg = new THREE.Mesh(new THREE.PlaneGeometry(len + 0.02, 0.072 * H), mat);
      seg.position.set((x1 + x2) * 0.5, (y1 + y2) * 0.5, 0);
      seg.rotation.z = ang;
      const core = new THREE.Mesh(new THREE.PlaneGeometry(len + 0.008, 0.032 * H), glowMat);
      core.position.set((x1 + x2) * 0.5, (y1 + y2) * 0.5, 0.002);
      core.rotation.z = ang;
      grp.add(seg, core);
    }
    return grp;
  };

  const spineBolt = makeBoltPts([
    [0, 3.82 * H],
    [-0.12 * H, 3.42 * H],
    [0.12 * H, 2.98 * H],
    [-0.10 * H, 2.52 * H],
    [0.09 * H, 2.16 * H],
    [0, 1.92 * H],
  ], '#ffe14d', '#ffffff');
  const legBoltL = makeBoltPts([
    [0, 1.92 * H],
    [-0.24 * H, 1.48 * H],
    [-0.14 * H, 1.02 * H],
    [-0.34 * H, 0.54 * H],
    [-0.26 * H, 0.12 * H],
  ], '#66f0ff', '#ffe14d');
  const legBoltR = makeBoltPts([
    [0, 1.92 * H],
    [0.24 * H, 1.48 * H],
    [0.14 * H, 1.02 * H],
    [0.34 * H, 0.54 * H],
    [0.26 * H, 0.12 * H],
  ], '#66f0ff', '#ffe14d');

  // Traveling yellow/cyan spark orbs rushing from brain down to BOTH feet
  const sparkOrbs = [];
  for (let i = 0; i < 8; i++) {
    const orbMat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? '#ffe85c' : '#70f5ff' });
    const orb = new THREE.Mesh(new THREE.CircleGeometry(0.088 * H, 10), orbMat);
    orb.position.z = 0.006;
    sparkOrbs.push(orb);
    boltGroup.add(orb);
  }

  boltGroup.add(spineBolt, legBoltL, legBoltR);
  boltGroup.visible = false;
  char.bodyGroup.add(boltGroup);

  overlay = { origMats, brainGroup, alertRingMat, brainMat, boltGroup, sparkOrbs, H };
  ACTOR_XRAY_CACHE.set(char, overlay);
  return overlay;
}

function getOrCreatePhoneOverlay(char) {
  let phone = ACTOR_PHONE_CACHE.get(char);
  if (phone) return phone;
  const H = char.H || 0.36;
  phone = new THREE.Group();
  phone.name = 'held_phone_glow';
  const caseMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.22 * H, 0.38 * H),
    new THREE.MeshBasicMaterial({ color: '#1b2438', side: THREE.DoubleSide })
  );
  const screenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.17 * H, 0.31 * H),
    new THREE.MeshBasicMaterial({ color: '#8ae8ff', side: THREE.DoubleSide })
  );
  screenMesh.position.z = 0.002;
  // Clean compact handset ONLY (zero giant cyan circle covering character's face!)
  phone.add(caseMesh, screenMesh);
  phone.position.set(0.22 * H, -0.02 * H, 0.032);
  phone.rotation.z = -0.22;
  phone.visible = false;
  char.propGroup.add(phone);
  ACTOR_PHONE_CACHE.set(char, phone);
  return phone;
}

function resolveAnimProgress(localTime, localProgress, spec) {
  if (spec.at != null && spec.duration != null && spec.duration > 0) {
    return clamp((localTime - spec.at) / spec.duration, 0, 1);
  }
  if (spec.t0 != null && spec.t1 != null && spec.t1 > spec.t0) {
    return clamp((localTime - spec.t0) / (spec.t1 - spec.t0), 0, 1);
  }
  return localProgress;
}

function snapshotObjectBaseline(obj) {
  if (!obj || (obj.userData && obj.userData._base)) return;
  if (!obj.userData) obj.userData = {};
  obj.userData._base = {
    pos: obj.position.clone(),
    rot: obj.rotation.clone(),
    scale: obj.scale.clone(),
    visible: obj.visible,
    material: obj.isMesh ? obj.material : null,
  };
}

function snapshotAllBaselines(root) {
  if (!root) return;
  root.traverse((obj) => {
    snapshotObjectBaseline(obj);
  });
}

function restoreSetBaselines(root) {
  if (!root) return;
  root.traverse((obj) => {
    const base = obj.userData && obj.userData._base;
    if (!base) return;
    obj.position.copy(base.pos);
    obj.rotation.copy(base.rot);
    obj.scale.copy(base.scale);
    obj.visible = base.visible;
    if (obj.isMesh && base.material && obj.material !== base.material) {
      obj.material = base.material;
    }
  });
}

function buildXrayTestProp() {
  const g = new THREE.Group();
  g.name = 'cinema_test_machine';

  // Outer armored shell (becomes translucent #2da9ff blue in X-ray mode)
  const housingMat = new THREE.MeshStandardMaterial({ color: '#4c566a', roughness: 0.55, metalness: 0.25 });
  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 0.72), housingMat);
  housing.position.y = 0.36;
  housing.castShadow = true;
  housing.receiveShadow = true;
  housing.name = 'shell_housing';
  g.add(housing);

  const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 0.62), new THREE.MeshStandardMaterial({ color: '#3b4252', roughness: 0.5, metalness: 0.3 }));
  topCap.position.y = 0.79;
  topCap.castShadow = true;
  topCap.name = 'shell_top_cap';
  g.add(topCap);

  // Internal mechanism (kept solid & bright so X-ray reveals inner parts!)
  const gearMat = new THREE.MeshStandardMaterial({ color: '#ffd84a', roughness: 0.28, metalness: 0.72, emissive: '#594200', emissiveIntensity: 0.35 });
  const gear1 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 12), gearMat);
  gear1.rotation.x = Math.PI / 2;
  gear1.position.set(-0.14, 0.42, 0);
  gear1.name = 'internal_gear_a';
  gear1.userData.isInternal = true;
  g.add(gear1);

  const gear2 = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.14, 10), new THREE.MeshStandardMaterial({ color: '#ff6b35', roughness: 0.3, metalness: 0.65, emissive: '#4d1400', emissiveIntensity: 0.3 }));
  gear2.rotation.x = Math.PI / 2;
  gear2.position.set(0.16, 0.34, 0.04);
  gear2.name = 'internal_gear_b';
  gear2.userData.isInternal = true;
  g.add(gear2);

  const core = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 12), new THREE.MeshStandardMaterial({ color: '#58f0ff', emissive: '#10b8ff', emissiveIntensity: 1.0, roughness: 0.15 }));
  core.position.set(0, 0.56, 0);
  core.name = 'internal_core';
  core.userData.isInternal = true;
  g.add(core);

  // Four wheels so spinWheels can be tested too
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#1b1d24', roughness: 0.85, metalness: 0.05 });
  for (const [wx, wz, id] of [[-0.36, 0.38, 'fl'], [0.36, 0.38, 'fr'], [-0.36, -0.38, 'rl'], [0.36, -0.38, 'rr']]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 14), wheelMat);
    w.rotation.x = Math.PI / 2;
    w.position.set(wx, 0.14, wz);
    w.castShadow = true;
    w.name = `wheel_${id}`;
    g.add(w);
  }

  return g;
}

export class FilmEngine {
  constructor(canvas, { width = 540, height = 960, preserveDrawingBuffer = false } = {}) {
    this.canvas = canvas;
    this.width = width;
    this.height = height;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = createEngineRenderer(canvas, width, height, {
      preserveDrawingBuffer,
      isSoftwareGl: this.isSoftwareGl,
    });

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, 9 / 16, 0.1, 450);
    this.envTex = attachStudioEnvironment(this.renderer, this.scene);

    this.lightingRig = new LightingRig(this.scene, this.isSoftwareGl);
    this.postChain = new PostChain(this.renderer, this.scene, this.camera, width, height, this.isSoftwareGl);
    this.fx = new ProceduralFXManager(this.scene);

    this.captions = new CaptionOverlay(1080, 1920);
    this.transitions = new TransitionController(this.captions.scene, 1080, 1920);

    // Secondary render target & scene for live screenReveal shots
    this.screenRenderTarget = new THREE.WebGLRenderTarget(512, 512);
    this.screenScene = new THREE.Scene();
    this.screenCamera = new THREE.PerspectiveCamera(45, 1.6, 0.1, 200);
    this.screenLightingRig = new LightingRig(this.screenScene, true);
    this.screenSetContainer = new THREE.Group();
    this.screenActorsContainer = new THREE.Group();
    this.screenScene.add(this.screenSetContainer, this.screenActorsContainer);
    this.screenCastCache = new Map();
    this.screenSetKey = null;

    this.setContainer = new THREE.Group();
    this.actorsContainer = new THREE.Group();
    this.scene.add(this.setContainer, this.actorsContainer);

    this.setCache = new Map();
    this.screenSetCache = new Map();
    this.castMap = new Map();
    this.activeSetName = null;
    this.activeSetKey = null;
    this.currentSetGroup = null;
    this.film = null;
    this.timeline = null;
    this.showCaptions = true;
    this.cameraDistanceScale = 1.0;

    this.calibTestProp = null;
  }

  setResolution(width, height) {
    if (this.width === width && this.height === height) return;
    this.width = width;
    this.height = height;
    this.renderer.setSize(width, height, false);
    this.postChain.setSize(width, height);
  }

  loadFilm(filmData) {
    this.film = filmData;
    this.timeline = parseFilmTimeline(filmData);

    // Rebuild cast
    this.castMap.clear();
    while (this.actorsContainer.children.length > 0) {
      this.actorsContainer.remove(this.actorsContainer.children[0]);
    }

    const castCfg = filmData.cast || {};
    for (const [id, cfg] of Object.entries(castCfg)) {
      const char = new StickCharacter(id, {
        ...cfg,
        seed: hashString(id),
      });
      char.group.visible = false;
      this.castMap.set(id, char);
      this.actorsContainer.add(char.group);
    }
    return this.timeline;
  }

  mountSet(setName, setOpts = {}) {
    const key = `${setName}|${JSON.stringify(setOpts)}`;
    if (
      this.activeSetKey === key &&
      this.currentSetGroup &&
      this.currentSetGroup.parent === this.setContainer
    ) {
      return this.currentSetGroup;
    }
    while (this.setContainer.children.length > 0) {
      this.setContainer.remove(this.setContainer.children[0]);
    }
    const setGroup = getOrBuildSet(setName, setOpts, this.setCache);
    snapshotAllBaselines(setGroup);
    this.setContainer.add(setGroup);
    this.activeSetKey = key;
    this.currentSetGroup = setGroup;
    return setGroup;
  }

  /**
   * Deterministically applies shot.propAnims (or shot.props) to named objects inside setGroup:
   * supports moveTo, rotateTo, scaleTo, spinWheels, bounce, exploded / explodeProgress, and xray.
   */
  applyPropAnims(setGroup, specs = [], localTime = 0, localProgress = 0) {
    if (!setGroup || !Array.isArray(specs) || specs.length === 0) return;

    for (const spec of specs) {
      const targetName = spec.name || spec.target;
      if (!targetName) continue;
      const obj = setGroup.getObjectByName(targetName);
      if (!obj) continue;

      snapshotObjectBaseline(obj);
      const basePos = obj.userData._base.pos;
      const baseRot = obj.userData._base.rot;
      const baseScale = obj.userData._base.scale;

      if (spec.visible === false) {
        obj.visible = false;
      } else if (spec.visible === true) {
        obj.visible = true;
      }

      const p = resolveAnimProgress(localTime, localProgress, spec);
      const easedP = easeInOutSine(p);

      // Track traveled distance for automatic spinWheels
      let travelDist = 0;
      const startArr = spec.from || [basePos.x, basePos.y, basePos.z];
      let curX = startArr[0];
      let curY = startArr[1];
      let curZ = startArr[2];

      if (Array.isArray(spec.moveTo)) {
        curX = lerp(startArr[0], spec.moveTo[0], easedP);
        curY = lerp(startArr[1], spec.moveTo[1], easedP);
        curZ = lerp(startArr[2], spec.moveTo[2], easedP);
        travelDist = Math.hypot(curX - startArr[0], curY - startArr[1], curZ - startArr[2]);
        obj.position.set(curX, curY, curZ);
      }

      if (spec.bounce) {
        const amp = typeof spec.bounce === 'object' ? (spec.bounce.amp ?? 0.18) : 0.18;
        const freq = typeof spec.bounce === 'object' ? (spec.bounce.freq ?? 2.2) : 2.2;
        obj.position.y += Math.abs(Math.sin(localTime * freq * Math.PI)) * amp;
      }

      if (Array.isArray(spec.rotateTo)) {
        const rFrom = spec.rotateFrom || [baseRot.x, baseRot.y, baseRot.z];
        obj.rotation.set(
          lerp(rFrom[0], spec.rotateTo[0], easedP),
          lerp(rFrom[1], spec.rotateTo[1], easedP),
          lerp(rFrom[2], spec.rotateTo[2], easedP)
        );
      }

      if (spec.scaleTo != null) {
        const sTo = Array.isArray(spec.scaleTo)
          ? spec.scaleTo
          : [spec.scaleTo, spec.scaleTo, spec.scaleTo];
        const sFrom = Array.isArray(spec.scaleFrom)
          ? spec.scaleFrom
          : [baseScale.x, baseScale.y, baseScale.z];
        obj.scale.set(
          lerp(sFrom[0], sTo[0], easedP),
          lerp(sFrom[1], sTo[1], easedP),
          lerp(sFrom[2], sTo[2], easedP)
        );
      }

      if (spec.spinWheels) {
        const wheelCfg = typeof spec.spinWheels === 'object' ? spec.spinWheels : {};
        const radius = wheelCfg.radius || 0.25;
        const axis = wheelCfg.axis || 'z';
        const matchRe = wheelCfg.wheelMatch ? new RegExp(wheelCfg.wheelMatch, 'i') : WHEEL_NAME_RE;
        const wheelAngle = (travelDist > 0 ? travelDist / radius : localTime * 4.5);
        obj.traverse((child) => {
          if (child !== obj && matchRe.test(child.name || '')) {
            snapshotObjectBaseline(child);
            if (axis === 'x') child.rotation.x = child.userData._base.rot.x + wheelAngle;
            else if (axis === 'y') child.rotation.y = child.userData._base.rot.y + wheelAngle;
            else child.rotation.z = child.userData._base.rot.z - wheelAngle;
          }
        });
      }

      // Exploded view: separate children radially using easeOutBack
      const rawExplode = spec.explodeProgress != null
        ? clamp(spec.explodeProgress, 0, 1)
        : spec.exploded
          ? clamp(p * 1.4, 0, 1)
          : 0;
      if (rawExplode > 0.001 && obj.children.length > 0) {
        const explodeFactor = easeOutBack(rawExplode, 1.45) * (spec.explodeAmount ?? 0.55);
        obj.children.forEach((child, idx) => {
          if (child.userData && child.userData.isInkOutline) return;
          snapshotObjectBaseline(child);
          const bp = child.userData._base.pos;
          const dirLen = Math.hypot(bp.x, bp.y, bp.z);
          let dx = bp.x;
          let dy = bp.y;
          let dz = bp.z;
          if (dirLen < 0.05) {
            const ang = (idx / Math.max(1, obj.children.length)) * Math.PI * 2;
            dx = Math.cos(ang);
            dy = 0.5 + (idx % 2) * 0.4;
            dz = Math.sin(ang);
          } else {
            dx /= dirLen;
            dy = (dy / dirLen) + 0.25;
            dz /= dirLen;
          }
          child.position.set(
            bp.x + dx * explodeFactor,
            bp.y + dy * explodeFactor,
            bp.z + dz * explodeFactor
          );
        });
      }

      // Blue holographic X-ray mode: turns outer shell meshes translucent #2da9ff while preserving internal parts
      if (spec.xray) {
        const childMeshes = [];
        obj.traverse((child) => {
          if (child.isMesh && !child.userData?.isInkOutline) childMeshes.push(child);
        });
        for (const mesh of childMeshes) {
          const isInternal = Boolean(
            mesh.userData?.isInternal || INTERNAL_NAME_RE.test(mesh.name || '')
          );
          if (isInternal) continue;
          snapshotObjectBaseline(mesh);
          mesh.material = XRAY_SHELL_MAT;
        }
      }
    }
  }

  /**
   * Renders a secondary live scene into this.screenRenderTarget and binds it onto shot.screenReveal.targetMesh.
   */
  renderScreenReveal(setGroup, revealSpec, frameIndex, fps, localTime, localProgress) {
    if (!revealSpec || !setGroup) return;
    const targetName = revealSpec.targetMesh || 'screen_target';
    const targetMesh = setGroup.getObjectByName(targetName);
    if (!targetMesh || !targetMesh.isMesh) return;

    snapshotObjectBaseline(targetMesh);

    const prevTarget = this.renderer.getRenderTarget();
    try {
      const setName = revealSpec.set || 'camp1788';
      const setOpts = revealSpec.setOpts || {};
      const sKey = `${setName}|${JSON.stringify(setOpts)}`;
      if (
        this.screenSetKey !== sKey ||
        !this.screenSetContainer.children[0] ||
        this.screenSetContainer.children[0].parent !== this.screenSetContainer
      ) {
        while (this.screenSetContainer.children.length > 0) {
          this.screenSetContainer.remove(this.screenSetContainer.children[0]);
        }
        const subSet = getOrBuildSet(setName, setOpts, this.screenSetCache);
        const mountedSub = subSet === setGroup ? subSet.clone(true) : subSet;
        snapshotAllBaselines(mountedSub);
        this.screenSetContainer.add(mountedSub);
        this.screenSetKey = sKey;
      }

      if (this.screenSetContainer.children[0]) {
        restoreSetBaselines(this.screenSetContainer.children[0]);
      }

      const subPreset = this.screenLightingRig.applyPreset(
        revealSpec.lighting || 'exterior-sunny',
        frameIndex,
        localTime,
        []
      );
      const safeCam = revealSpec.camera || {
        move: 'pushIn',
        from: [0, 1.8, 5.5],
        to: [0, 1.6, 4.4],
        lookAt: [0, 1.0, 0],
        lens: 38,
      };
      const camState = evaluateCamera(
        this.screenCamera,
        safeCam,
        localProgress,
        frameIndex,
        hashString(targetName),
        1.0
      );
      this.screenLightingRig.updateShadowTarget(camState.lookAt);

      for (const c of this.screenCastCache.values()) {
        c.group.visible = false;
      }
      const castCfg = this.film?.cast || {};
      for (const actorSpec of revealSpec.actors || []) {
        const id = actorSpec.id;
        let char = this.screenCastCache.get(id);
        if (!char) {
          const cfg = castCfg[id] || actorSpec;
          char = new StickCharacter(`scr_${id}`, { ...cfg, seed: hashString(`scr_${id}`) });
          this.screenCastCache.set(id, char);
          this.screenActorsContainer.add(char.group);
        }
        char.group.visible = true;
        const p0 = actorSpec.pos || [0, 0, 0];
        char.group.position.set(p0[0], p0[1], p0[2]);
        char.update({
          camera: this.screenCamera,
          lightingRig: this.screenLightingRig,
          frameIndex,
          fps,
          pose: actorSpec.pose || 'stand',
          face: actorSpec.face || 'dot',
          brows: actorSpec.brows || 'flat',
          mouth: actorSpec.mouth || 'line',
          facing: actorSpec.facing ?? 1,
          heldProp: actorSpec.heldProp || null,
        });
      }

      this.renderer.setRenderTarget(this.screenRenderTarget);
      this.renderer.setViewport(0, 0, this.screenRenderTarget.width, this.screenRenderTarget.height);
      this.renderer.setScissorTest(false);
      this.renderer.clear();
      this.renderer.render(this.screenScene, this.screenCamera);

      if (!targetMesh.userData.__screenRevealMat) {
        targetMesh.userData.__screenRevealMat = new THREE.MeshBasicMaterial({
          map: this.screenRenderTarget.texture,
          color: 0xffffff,
        });
      } else {
        targetMesh.userData.__screenRevealMat.map = this.screenRenderTarget.texture;
      }
      targetMesh.material = targetMesh.userData.__screenRevealMat;
      void subPreset;
    } catch {
      // Never leave a black screen texture or corrupt main canvas render target
      if (targetMesh.userData._base?.material) {
        targetMesh.material = targetMesh.userData._base.material;
      }
    } finally {
      this.renderer.setRenderTarget(prevTarget || null);
      this.renderer.setViewport(0, 0, this.width, this.height);
      this.renderer.setScissorTest(false);
    }
  }

  /**
   * Pure deterministic renderFrame(frameIndex) — identical output for any frame seek.
   */
  renderFrame(frameIndex) {
    if (!this.timeline) return null;
    const state = evaluateTimelineAtFrame(this.timeline, frameIndex);
    const {
      shot,
      prevShot,
      localTime,
      localFrame,
      localProgress,
      fps,
      activeWord,
      wordLocalFrame,
      activeChunk,
      chunkLocalFrame,
      lipShape,
      endIrisProgress,
    } = state;
    if (!shot) return state;

    const setGroup = this.mountSet(shot.set || 'camp1788', shot.setOpts || {});

    // Always restore prior shot mutations on cached sets before applying this frame's state
    restoreSetBaselines(setGroup);

    // Ink boil on hero props every 3 frames
    applyInkBoil(setGroup, frameIndex);

    // Animate flickering torch flames, campfires, clouds, wind streaks, coffee steam, heart & neighbor jumpers deterministically
    setGroup.traverse((obj) => {
      if (obj.name === 'campfire_flames' || obj.name === 'torch_flame') {
        const s = 0.88 + 0.24 * Math.abs(Math.sin(frameIndex * 0.45 + obj.id));
        obj.scale.set(1, s, 1);
      } else if (obj.name === 'clouds_group') {
        for (const child of obj.children) {
          const baseY = child.userData._baseCloudY ?? child.position.y;
          child.position.y = ((baseY + frameIndex * 0.26 + 13) % 26) - 13;
        }
      } else if (obj.name === 'wind_lines_group') {
        for (const child of obj.children) {
          const baseY = child.userData._baseWindY ?? child.position.y;
          const spd = child.userData._windSpeed ?? 16;
          child.position.y = ((baseY + (frameIndex / fps) * spd + 11) % 22) - 11;
        }
      } else if (obj.name === 'tumbling_bed') {
        obj.position.y = 3.8 + localProgress * 3.6;
        obj.rotation.x = 0.55 + localProgress * 2.2;
        obj.rotation.z = 0.38 - localProgress * 1.4;
      } else if (obj.name === 'coffee_steam') {
        obj.children.forEach((puff, idx) => {
          const cyc = ((frameIndex * 0.02 + idx * 0.25) % 1);
          puff.position.y = 0.28 + cyc * 0.58;
          puff.position.x = Math.sin(cyc * Math.PI * 2 + idx) * 0.05;
          puff.scale.setScalar(0.65 + cyc * 0.85);
        });
      } else if (obj.name === 'shooting_stars_group') {
        for (const child of obj.children) {
          const bx = child.userData._baseX ?? child.position.x;
          const by = child.userData._baseY ?? child.position.y;
          const spd = child.userData._speed ?? 10;
          const cyc = ((frameIndex / fps) * spd * 0.14 + Math.abs(bx) * 0.1) % 1;
          child.position.x = bx + (0.5 - cyc) * 5.0;
          child.position.y = by + (0.5 - cyc) * 8.0;
        }
      } else if (obj.name === 'branch_foliage_sway') {
        obj.rotation.z = Math.sin(frameIndex * 0.035) * 0.032;
      } else if (obj.name === 'cartoon_heart' && obj.visible) {
        const baseS = obj.userData._baseHeartScale ?? 0.45;
        const beat = baseS * (1.0 + 0.18 * Math.pow(Math.abs(Math.sin(frameIndex * 0.28)), 3));
        obj.scale.setScalar(beat);
      } else if (obj.name && obj.name.startsWith('neighbor_jumper_')) {
        const idx = parseInt(obj.name.split('_')[2] || '0', 10);
        const hop = Math.max(0, Math.sin(frameIndex * 0.22 + idx * 1.35));
        obj.position.y = -0.22 + hop * 0.34;
        obj.scale.set(1 - hop * 0.08, 1 + hop * 0.14, 1);
      }
    });

    // Apply deterministic prop animations (moveTo, rotateTo, scaleTo, spinWheels, bounce, exploded, xray)
    const propSpecs = [
      ...(Array.isArray(shot.props) ? shot.props : []),
      ...(Array.isArray(shot.propAnims) ? shot.propAnims : []),
    ];
    if (propSpecs.length > 0) {
      this.applyPropAnims(setGroup, propSpecs, localTime, localProgress);
    }

    // Apply lighting preset + intra-shot events
    const preset = this.lightingRig.applyPreset(
      shot.lighting || 'fire-disaster',
      frameIndex,
      localTime,
      shot.lightEvents || []
    );

    // Camera choreography (always enforces 1.20x safety pullback when actors are in shot, + optional followActor!)
    const activeActors = Array.isArray(shot.actors) ? shot.actors : [];
    const hasActors = activeActors.length > 0;
    let effectiveCam = shot.camera;
    if (shot.camera?.followActor) {
      const targetSpec = activeActors.find((a) => a.id === shot.camera.followActor);
      if (targetSpec) {
        const sP = targetSpec.pos || [0, 0, 0];
        const eP = targetSpec.moveTo || sP;
        const mP = targetSpec.cycle ? localProgress : clamp(localProgress * 1.2, 0, 1);
        const aY = targetSpec.jumpArc ? Math.sin(localProgress * Math.PI) * targetSpec.jumpArc : 0;
        const tx = sP[0] + (eP[0] - sP[0]) * mP;
        const ty = sP[1] + (eP[1] - sP[1]) * mP + aY + 0.78;
        const tz = sP[2] + (eP[2] - sP[2]) * mP;
        effectiveCam = {
          ...shot.camera,
          lookAt: [tx, ty, tz],
          lookAtTo: [tx, ty, tz],
        };
      }
    }

    const shotSeed = hashString(shot.id || 's01');
    const prevShotSeed = prevShot ? hashString(prevShot.id || 's00') : 101;
    const camState = evaluateCamera(
      this.camera,
      effectiveCam,
      localProgress,
      frameIndex,
      shotSeed,
      this.cameraDistanceScale,
      {
        prevShotCamera: prevShot ? prevShot.camera : null,
        prevShotSeed,
        transitionIn: shot.transitionIn || 'cut',
        localFrame,
        fps,
        hasActors,
      }
    );

    // Keep directional shadow frustum locked onto camera lookAt (crisp shadows even 80m+ away!)
    this.lightingRig.updateShadowTarget(camState.lookAt);

    // Live screenReveal render-to-texture pass if configured for this shot
    if (shot.screenReveal) {
      this.renderScreenReveal(setGroup, shot.screenReveal, frameIndex, fps, localTime, localProgress);
    }

    // Hide all actors then configure active shot actors
    for (const char of this.castMap.values()) {
      char.group.visible = false;
    }

    for (const actorSpec of shot.actors || []) {
      const char = this.castMap.get(actorSpec.id);
      if (!char) continue;
      char.group.visible = true;
      char.contactShadow.visible = shot.set !== 'dreamVoid';

      // Interpolate movement if actor has moveTo (+ optional jumpArc lift)
      const startPos = actorSpec.pos || [0, 0, 0];
      const endPos = actorSpec.moveTo || startPos;
      const moveP = actorSpec.cycle ? localProgress : clamp(localProgress * 1.2, 0, 1);
      const arcY = actorSpec.jumpArc ? Math.sin(localProgress * Math.PI) * actorSpec.jumpArc : 0;
      char.group.position.set(
        startPos[0] + (endPos[0] - startPos[0]) * moveP,
        startPos[1] + (endPos[1] - startPos[1]) * moveP + arcY,
        startPos[2] + (endPos[2] - startPos[2]) * moveP
      );

      // Resolve keyframed face expression at localTime
      let activeFace = { face: 'dot', brows: 'flat', mouth: 'line', extras: [] };
      let poseName = actorSpec.pose || 'stand';
      let prevPoseName = null;
      let poseAgeFrames = localFrame;

      if (Array.isArray(actorSpec.poses) && actorSpec.poses.length > 0) {
        for (let pi = 0; pi < actorSpec.poses.length; pi++) {
          if (localTime >= actorSpec.poses[pi].at) {
            prevPoseName = pi > 0 ? actorSpec.poses[pi - 1].pose : poseName;
            poseName = actorSpec.poses[pi].pose;
            poseAgeFrames = Math.floor((localTime - actorSpec.poses[pi].at) * fps);
          }
        }
      }

      if (Array.isArray(actorSpec.faces)) {
        for (const kf of actorSpec.faces) {
          if (localTime >= kf.at) {
            activeFace = { ...activeFace, ...kf };
          }
        }
      }

      const safeHeldProp = actorSpec.heldProp === 'phone' ? null : (actorSpec.heldProp || null);

      char.update({
        camera: this.camera,
        lightingRig: this.lightingRig,
        frameIndex,
        fps,
        pose: poseName,
        prevPose: prevPoseName,
        poseAgeFrames,
        cycle: actorSpec.cycle || null,
        face: activeFace.face,
        brows: activeFace.brows || 'flat',
        mouth: activeFace.mouth || 'line',
        extras: activeFace.extras || [],
        isSpeaking: Boolean(actorSpec.speaking),
        lipShape,
        facing: actorSpec.facing ?? 1,
        heldProp: safeHeldProp,
      });

      // Apply optional non-breaking actor rotation (lying flat, spinning in freefall, slipping on branch)
      let rotZ = 0;
      if (actorSpec.rotZ != null || actorSpec.rotZTo != null) {
        const r0 = actorSpec.rotZ ?? 0;
        const r1 = actorSpec.rotZTo ?? r0;
        rotZ = lerp(r0, r1, easeInOutSine(localProgress));
      }
      if (actorSpec.spinRate) {
        rotZ += localTime * actorSpec.spinRate;
      }
      char.billboard.rotation.z = rotZ;

      // Apply optional stretch/squash multipliers (volume-preserving cartoon bounce)
      let sYMult = 1.0;
      if (actorSpec.stretch != null || actorSpec.stretchTo != null) {
        const a0 = actorSpec.stretch ?? 1.0;
        const a1 = actorSpec.stretchTo ?? a0;
        sYMult = lerp(a0, a1, easeInOutSine(localProgress));
      } else if (actorSpec.squash != null || actorSpec.squashTo != null) {
        const a0 = actorSpec.squash ?? 1.0;
        const a1 = actorSpec.squashTo ?? a0;
        sYMult = lerp(a0, a1, easeInOutSine(localProgress));
      }
      if (Math.abs(sYMult - 1.0) > 0.001) {
        const sXMult = 1 / Math.sqrt(Math.max(0.35, sYMult));
        char.bodyGroup.scale.x *= sXMult;
        char.bodyGroup.scale.y *= sYMult;
      }

      // Optional glowing phone heldProp overlay
      const existingPhone = ACTOR_PHONE_CACHE.get(char);
      if (actorSpec.heldProp === 'phone') {
        const phone = getOrCreatePhoneOverlay(char);
        if (phone.parent !== char.propGroup) char.propGroup.add(phone);
        char.propGroup.position.set(char.rightHand.position.x, char.rightHand.position.y, 0.028);
        phone.visible = true;
      } else if (existingPhone) {
        existingPhone.visible = false;
      }

      // Optional actor blue holographic X-ray mode + glowing pink/gold brain + electric spine/leg sparks
      if (actorSpec.xray) {
        const ov = getOrCreateActorXrayOverlay(char);
        char.headMesh.material = XRAY_SHELL_MAT;
        char.torsoMesh.material = XRAY_SHELL_MAT;
        char.leftArmMesh.material = XRAY_SHELL_MAT;
        char.rightArmMesh.material = XRAY_SHELL_MAT;
        char.leftLegMesh.material = XRAY_SHELL_MAT;
        char.rightLegMesh.material = XRAY_SHELL_MAT;
        char.leftHand.material = XRAY_SHELL_MAT;
        char.rightHand.material = XRAY_SHELL_MAT;
        char.faceMesh.visible = false;

        ov.brainGroup.visible = true;
        const pulse = 0.94 + 0.08 * Math.sin(frameIndex * 0.25);
        ov.brainGroup.scale.setScalar(pulse);
        ov.alertRingMat.opacity = actorSpec.brainAlert
          ? 0.45 + 0.4 * Math.abs(Math.sin(frameIndex * 0.42))
          : 0.0;

        ov.boltGroup.visible = Boolean(actorSpec.xrayPulse);
        if (actorSpec.xrayPulse) {
          const flashOn = Math.sin(frameIndex * 0.95) > -0.35;
          ov.boltGroup.scale.setScalar(flashOn ? 1.02 : 0.96);
          ov.sparkOrbs.forEach((orb, idx) => {
            const p = ((frameIndex * 0.06 + idx * 0.125) % 1);
            const side = idx % 2 === 0 ? -1 : 1;
            const y = lerp(3.85 * ov.H, 0.14 * ov.H, p);
            const x = p < 0.52 ? Math.sin(p * 18) * 0.11 * ov.H : side * lerp(0.05 * ov.H, 0.30 * ov.H, (p - 0.52) / 0.48);
            orb.position.set(x, y, 0.006);
            orb.scale.setScalar(0.75 + 0.55 * Math.sin(p * Math.PI));
          });
        }
      } else {
        const ov = ACTOR_XRAY_CACHE.get(char);
        if (ov) {
          char.headMesh.material = ov.origMats.head;
          char.torsoMesh.material = ov.origMats.torso;
          char.leftArmMesh.material = ov.origMats.leftArm;
          char.rightArmMesh.material = ov.origMats.rightArm;
          char.leftLegMesh.material = ov.origMats.leftLeg;
          char.rightLegMesh.material = ov.origMats.rightLeg;
          char.leftHand.material = ov.origMats.leftHand;
          char.rightHand.material = ov.origMats.rightHand;
          ov.brainGroup.visible = false;
          ov.boltGroup.visible = false;
        }
        char.faceMesh.visible = true;
      }
    }

    // FX
    this.fx.update({
      fxList: shot.fx || [],
      preset,
      frameIndex,
      fps,
      localTime,
      camera: this.camera,
    });

    // Transitions & Flash
    const shotDurFrames = Math.max(1, Math.round((shot.t1 - shot.t0) * fps));
    const { flashAlpha, flashColor, motionBlurWeight } = this.transitions.evaluate({
      transitionIn: shot.transitionIn || 'cut',
      localFrame,
      fps,
      shotDurationFrames: shotDurFrames,
    });

    // Directional GPU motion blur for whipPan, flyTo, and fast snapZoom
    const isBlurMove =
      camState.isFlying ||
      shot.camera?.move === 'snapZoom' ||
      shot.camera?.move === 'whipPan';
    const blurVec = isBlurMove
      ? [
          camState.screenVelocity2D[0] * (camState.isFlying ? Math.max(0.35, motionBlurWeight) : 1.0),
          camState.screenVelocity2D[1] * (camState.isFlying ? Math.max(0.35, motionBlurWeight) : 1.0),
        ]
      : [0, 0];

    // Captions (2-3 word chunks @ 74px) & End-Frame Iris
    this.captions.update({
      activeWord,
      wordLocalFrame,
      activeChunk,
      chunkLocalFrame,
      fps,
      showCaptions: this.showCaptions,
      endIrisProgress,
    });

    // Post-processing + Final Orthographic Overlay Render (1:1 parity between preview & export)
    this.postChain.configureFromPreset(preset, frameIndex, flashAlpha, flashColor, blurVec);

    this.renderer.setRenderTarget(null);
    this.renderer.setViewport(0, 0, this.width, this.height);
    this.renderer.setScissorTest(false);
    this.renderer.clear();
    this.postChain.render(true);

    // Always render captions & transitions AFTER post-processing so text stays razor sharp
    this.renderer.clearDepth();
    this.renderer.render(this.captions.scene, this.captions.camera);

    return state;
  }

  /**
   * Renders Character Calibration Mode (Mister Stick turnaround/pose/expression + mini cinema tests).
   * @param {object} [opts]
   * @param {number} [opts.frameIndex]
   * @param {string} [opts.pose]
   * @param {string} [opts.face]
   * @param {string} [opts.brows]
   * @param {string} [opts.mouth]
   * @param {string[]} [opts.extras]
   * @param {string} [opts.outfit]
   * @param {string} [opts.hat]
   * @param {string|null} [opts.heldProp]
   * @param {string} [opts.skinTone]
   * @param {string} [opts.outfitColor]
   * @param {string} [opts.lighting]
   * @param {number} [opts.cameraYaw]
   * @param {string} [opts.captionText]
   * @param {string} [opts.cinemaTest]
   */
  renderCalibrationFrame({
    frameIndex = 0,
    pose = 'hand-on-hip',
    face = 'dot',
    brows = 'one-up',
    mouth = 'smirk',
    extras = [],
    outfit = 'suit-modern',
    hat = 'fedora-crown',
    heldProp = null,
    skinTone = '#11131a',
    outfitColor = '#252936',
    lighting = 'day-interior-window',
    cameraYaw = 0,
    captionText = 'CALIBRACIÓN',
    cinemaTest = 'none',
  } = {}) {
    const setGroup = this.mountSet('calibrationRoom', {});
    restoreSetBaselines(setGroup);
    applyInkBoil(setGroup, frameIndex);

    // Attach optional test machine inside calibrationRoom for X-ray / exploded / wheel tests
    if (!this.calibTestProp) {
      this.calibTestProp = buildXrayTestProp();
      this.calibTestProp.position.set(1.05, 0, -0.35);
      snapshotAllBaselines(this.calibTestProp);
    }
    if (this.calibTestProp.parent !== setGroup) {
      setGroup.add(this.calibTestProp);
    }
    restoreSetBaselines(this.calibTestProp);
    this.calibTestProp.visible = cinemaTest === 'xray' || cinemaTest === 'shadowMove';

    const preset = this.lightingRig.applyPreset(lighting, frameIndex, frameIndex / 60, []);

    const radius = 3.2;
    const camX = Math.sin(cameraYaw) * radius;
    const camZ = Math.cos(cameraYaw) * radius;

    let camConfig = {
      move: 'pushIn',
      from: [camX, 1.32, camZ],
      to: [camX * 0.96, 1.32, camZ * 0.96],
      lookAt: [0, 1.05, 0],
      lens: 44,
    };
    let flightOpts = {};
    let motionBlurVec = [0, 0];

    if (cinemaTest === 'whipPan') {
      const cycleFrame = frameIndex % 90;
      const prevCam = { move: 'pushIn', from: [-2.8, 1.45, 2.2], to: [-2.5, 1.42, 2.1], lookAt: [-0.4, 1.1, 0], lens: 38 };
      camConfig = { move: 'pushIn', from: [camX + 0.35, 1.25, 2.9], to: [camX, 1.28, 2.75], lookAt: [0.1, 1.05, 0], lens: 42 };
      flightOpts = { prevShotCamera: prevCam, prevShotSeed: 700, transitionIn: 'whipPan', localFrame: cycleFrame, fps: 60 };
    } else if (cinemaTest === 'shadowMove') {
      const panX = Math.sin(frameIndex * 0.04) * 2.2;
      camConfig = { move: 'pushIn', from: [panX + 0.6, 1.55, 3.6], to: [panX + 0.6, 1.55, 3.6], lookAt: [panX * 0.5, 0.9, -0.2], lens: 40 };
    } else if (cinemaTest === 'xray') {
      camConfig = { move: 'pushIn', from: [1.35, 1.15, 1.95], to: [1.25, 1.1, 1.85], lookAt: [0.95, 0.52, -0.35], lens: 50, exact: true };
      const pulse = 0.5 + 0.5 * Math.sin(frameIndex * 0.05);
      this.applyPropAnims(
        setGroup,
        [{ name: 'cinema_test_machine', xray: true, explodeProgress: pulse * 0.65, spinWheels: true }],
        frameIndex / 60,
        pulse
      );
    }

    const camState = evaluateCamera(
      this.camera,
      camConfig,
      0.5,
      frameIndex,
      777,
      this.cameraDistanceScale,
      flightOpts
    );
    this.lightingRig.updateShadowTarget(camState.lookAt);

    if (cinemaTest === 'whipPan' && camState.isFlying) {
      motionBlurVec = [
        camState.screenVelocity2D[0] * 1.15,
        camState.screenVelocity2D[1] * 1.15,
      ];
    }

    // Rotate internal gears continuously in xray/shadow test so mechanism reads alive
    if (this.calibTestProp.visible) {
      const ga = this.calibTestProp.getObjectByName('internal_gear_a');
      const gb = this.calibTestProp.getObjectByName('internal_gear_b');
      if (ga) ga.rotation.y = frameIndex * 0.06;
      if (gb) gb.rotation.y = -frameIndex * 0.08;
    }

    for (const char of this.castMap.values()) {
      char.group.visible = false;
    }

    const key = `calib|${outfit}|${hat}|${skinTone}|${outfitColor}`;
    if (!this.calibChar || this.calibCharKey !== key) {
      if (this.calibChar) this.actorsContainer.remove(this.calibChar.group);
      this.calibChar = new StickCharacter('calib_hero', {
        skinTone,
        outfit,
        color: outfitColor,
        hat,
        seed: 777,
      });
      this.calibCharKey = key;
      this.actorsContainer.add(this.calibChar.group);
    }

    this.calibChar.group.visible = true;
    this.calibChar.group.position.set(cinemaTest === 'shadowMove' ? Math.sin(frameIndex * 0.04) * 0.9 : 0, 0, 0);
    this.calibChar.update({
      camera: this.camera,
      lightingRig: this.lightingRig,
      frameIndex,
      fps: 60,
      pose,
      face,
      brows,
      mouth,
      extras,
      facing: 1,
      heldProp,
    });

    const effectiveLabel =
      cinemaTest === 'whipPan'
        ? 'WHIP PAN · MOTION BLUR'
        : cinemaTest === 'shadowMove'
          ? 'SOMBRAS EN MOVIMIENTO'
          : cinemaTest === 'xray'
            ? 'RAYOS X · EXPLODED'
            : captionText;

    this.fx.update({ fxList: [{ type: 'dust', count: 55 }], preset, frameIndex, fps: 60, localTime: frameIndex / 60, camera: this.camera });
    this.transitions.evaluate({ transitionIn: 'cut', localFrame: 10, fps: 60 });
    this.captions.update({
      activeWord: effectiveLabel ? { w: effectiveLabel, emphasis: cinemaTest !== 'none' } : null,
      wordLocalFrame: 12,
      fps: 60,
      showCaptions: this.showCaptions && Boolean(effectiveLabel),
      endIrisProgress: 0,
    });

    this.postChain.configureFromPreset(preset, frameIndex, 0, [1, 1, 1], motionBlurVec);
    this.renderer.setRenderTarget(null);
    this.renderer.clear();
    this.postChain.render(true);
    this.renderer.clearDepth();
    this.renderer.render(this.captions.scene, this.captions.camera);
  }

  dispose() {
    this.setCache.clear();
    this.screenSetCache.clear();
    this.postChain.dispose();
    this.screenRenderTarget.dispose();
    if (this.envTex) this.envTex.dispose();
    this.renderer.dispose();
  }
}
