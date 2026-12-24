import * as THREE from 'three';
import { getFaceTexture, isHexDark } from './faces.js';
import { evaluateRig } from './rig.js';

const _camPos = new THREE.Vector3();
const _charPos = new THREE.Vector3();
const _keyWorld = new THREE.Vector3();
const _camRight = new THREE.Vector3();

const outfitTexCache = new Map();

/**
 * Generates crisp hand-inked 512x512 period outfit texture for the torso bean/capsule.
 */
function getOutfitTexture(outfit = 'austrian-1788', color = '#e6dfd3', badge = '') {
  const key = `${outfit}|${color}|${badge}`;
  if (outfitTexCache.has(key)) return outfitTexCache.get(key);

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Base gradient (10% darker at bottom)
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, color);
  grad.addColorStop(1, darkenHex(color, 0.14));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const cx = size * 0.5;

  if (outfit === 'austrian-1788' || outfit === 'hussar-1788' || outfit === 'ottoman-1788') {
    const lapelCol = outfit === 'hussar-1788' ? '#d9a429' : outfit === 'ottoman-1788' ? '#d9a429' : '#c72c2c';
    const beltCol = outfit === 'ottoman-1788' ? '#b82525' : '#dcd5c7';

    // Tunic lapels
    ctx.fillStyle = lapelCol;
    ctx.strokeStyle = '#1b1412';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx - 88, 35);
    ctx.lineTo(cx - 22, 270);
    ctx.lineTo(cx + 22, 270);
    ctx.lineTo(cx + 88, 35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cross-belts (characteristic 1788 infantry)
    if (outfit === 'austrian-1788') {
      ctx.strokeStyle = '#0f0e12';
      ctx.lineWidth = 42;
      ctx.beginPath();
      ctx.moveTo(40, 20);
      ctx.lineTo(size - 40, size - 60);
      ctx.stroke();

      ctx.strokeStyle = beltCol;
      ctx.lineWidth = 30;
      ctx.beginPath();
      ctx.moveTo(40, 20);
      ctx.lineTo(size - 40, size - 60);
      ctx.stroke();
    } else if (outfit === 'hussar-1788') {
      // Gold horizontal frogs
      ctx.strokeStyle = '#f2c144';
      ctx.lineWidth = 10;
      for (const y of [110, 165, 220, 275]) {
        ctx.beginPath();
        ctx.moveTo(cx - 95, y);
        ctx.lineTo(cx + 95, y);
        ctx.stroke();
      }
    }

    // Waist belt + brass buckle
    ctx.fillStyle = '#201815';
    ctx.fillRect(0, 325, size, 48);
    ctx.fillStyle = '#f2c144';
    ctx.strokeStyle = '#14100e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(cx - 32, 319, 64, 60, 8);
    ctx.fill();
    ctx.stroke();

    // Brass buttons
    ctx.fillStyle = '#f5cb56';
    ctx.strokeStyle = '#1a1412';
    ctx.lineWidth = 4;
    for (const by of [115, 175, 235, 290]) {
      ctx.beginPath();
      ctx.arc(cx, by, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (outfit === 'suit-modern') {
    // Crisp shirt V + dark tie (matches Mister Stick reference sheet!)
    ctx.fillStyle = '#dfe3eb';
    ctx.beginPath();
    ctx.moveTo(cx - 72, 10);
    ctx.lineTo(cx, 240);
    ctx.lineTo(cx + 72, 10);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#262b38';
    ctx.strokeStyle = '#090a0e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - 18, 25);
    ctx.lineTo(cx + 18, 25);
    ctx.lineTo(cx + 22, 195);
    ctx.lineTo(cx, 242);
    ctx.lineTo(cx - 22, 195);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (outfit === 'hoodie-white') {
    // Hoodie kangaroo pocket + drawstrings
    ctx.strokeStyle = '#1b1d24';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(cx - 34, 24);
    ctx.lineTo(cx - 34, 155);
    ctx.moveTo(cx + 34, 24);
    ctx.lineTo(cx + 34, 155);
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(cx - 125, 295, 250, 125, 22);
    ctx.stroke();
  } else {
    // Collar V + 3 buttons + pocket
    ctx.strokeStyle = '#231a17';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx - 65, 20);
    ctx.lineTo(cx, 120);
    ctx.lineTo(cx + 65, 20);
    ctx.stroke();
    for (const by of [165, 230, 295]) {
      ctx.fillStyle = '#231a17';
      ctx.beginPath();
      ctx.arc(cx, by, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Optional nametag badge
  if (badge) {
    ctx.fillStyle = '#e8e2d5';
    ctx.strokeStyle = '#231a17';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(cx + 35, 115, 118, 46, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#231a17';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badge, cx + 94, 138);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  outfitTexCache.set(key, tex);
  return tex;
}

function darkenHex(hex, amount) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(1 - amount);
  return `#${c.getHexString()}`;
}

/**
 * Builds a quadratic Bézier thick-line ribbon BufferGeometry in the XY plane.
 */
function buildBezierRibbonGeometry(root, ctrl, end, halfWidth, segments = 12) {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const uvs = new Float32Array((segments + 1) * 2 * 2);
  const indices = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const inv = 1 - t;
    const x = inv * inv * root[0] + 2 * inv * t * ctrl[0] + t * t * end[0];
    const y = inv * inv * root[1] + 2 * inv * t * ctrl[1] + t * t * end[1];

    // Tangent
    const tx = 2 * inv * (ctrl[0] - root[0]) + 2 * t * (end[0] - ctrl[0]);
    const ty = 2 * inv * (ctrl[1] - root[1]) + 2 * t * (end[1] - ctrl[1]);
    const len = Math.hypot(tx, ty) || 1;
    const nx = -ty / len;
    const ny = tx / len;

    const vi = i * 2;
    positions[vi * 3 + 0] = x + nx * halfWidth;
    positions[vi * 3 + 1] = y + ny * halfWidth;
    positions[vi * 3 + 2] = 0;

    positions[(vi + 1) * 3 + 0] = x - nx * halfWidth;
    positions[(vi + 1) * 3 + 1] = y - ny * halfWidth;
    positions[(vi + 1) * 3 + 2] = 0;

    uvs[vi * 2 + 0] = 0;
    uvs[vi * 2 + 1] = t;
    uvs[(vi + 1) * 2 + 0] = 1;
    uvs[(vi + 1) * 2 + 1] = t;

    if (i < segments) {
      const a = vi;
      const b = vi + 1;
      const c = vi + 2;
      const d = vi + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function updateBezierRibbonGeometry(geo, root, ctrl, end, halfWidth, segments = 12) {
  const pos = geo.attributes.position;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const inv = 1 - t;
    const x = inv * inv * root[0] + 2 * inv * t * ctrl[0] + t * t * end[0];
    const y = inv * inv * root[1] + 2 * inv * t * ctrl[1] + t * t * end[1];
    const tx = 2 * inv * (ctrl[0] - root[0]) + 2 * t * (end[0] - ctrl[0]);
    const ty = 2 * inv * (ctrl[1] - root[1]) + 2 * t * (end[1] - ctrl[1]);
    const len = Math.hypot(tx, ty) || 1;
    const nx = -ty / len;
    const ny = tx / len;

    pos.setXYZ(i * 2, x + nx * halfWidth, y + ny * halfWidth, 0);
    pos.setXYZ(i * 2 + 1, x - nx * halfWidth, y - ny * halfWidth, 0);
  }
  pos.needsUpdate = true;
}

/**
 * Creates a rounded capsule / bean ShapeGeometry for the torso.
 */
function createBeanBodyGeometry(width, height) {
  const shape = new THREE.Shape();
  const hwTop = width * 0.44;
  const hwBot = width * 0.52;
  const hh = height * 0.5;
  shape.moveTo(0, -hh);
  shape.bezierCurveTo(hwBot * 1.05, -hh, hwBot, -hh * 0.25, hwTop, hh * 0.65);
  shape.bezierCurveTo(hwTop * 0.9, hh, 0, hh, 0, hh);
  shape.bezierCurveTo(0, hh, -hwTop * 0.9, hh, -hwTop, hh * 0.65);
  shape.bezierCurveTo(-hwBot, -hh * 0.25, -hwBot * 1.05, -hh, 0, -hh);
  const geo = new THREE.ShapeGeometry(shape, 20);
  // Normalize UVs 0..1 across bounding box so outfit texture maps cleanly
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const uv = geo.attributes.uv;
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getX(i) - bb.min.x) / (bb.max.x - bb.min.x || 1);
    const v = (pos.getY(i) - bb.min.y) / (bb.max.y - bb.min.y || 1);
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  return geo;
}

/**
 * Custom ShaderMaterial for flat-ink head & body with:
 * - Scene ambient color tinting
 * - Dynamic key-light shading crescent (computed from key light projected into screen space)
 * - Subtle rim light on edge facing practical light (plus subtle separation edge for #11131a on dark sets)
 */
function createCharacterSurfaceMaterial({ baseColor, map = null, isDark = false }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uBaseColor: { value: new THREE.Color(baseColor) },
      uMap: { value: map },
      uHasMap: { value: map ? 1.0 : 0.0 },
      uAmbientTint: { value: new THREE.Color('#ffffff') },
      uLightDir2D: { value: new THREE.Vector2(0.7, 0.7) },
      uRimColor: { value: new THREE.Color('#ffb347') },
      uRimStrength: { value: 0.45 },
      uIsDark: { value: isDark ? 1.0 : 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec2 vLocalPos;
      void main() {
        vUv = uv;
        vLocalPos = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uBaseColor;
      uniform sampler2D uMap;
      uniform float uHasMap;
      uniform vec3 uAmbientTint;
      uniform vec2 uLightDir2D;
      uniform vec3 uRimColor;
      uniform float uRimStrength;
      uniform float uIsDark;
      varying vec2 vUv;
      varying vec2 vLocalPos;

      void main() {
        vec3 col = uBaseColor;
        if (uHasMap > 0.5) {
          vec4 tex = texture2D(uMap, vUv);
          col = tex.rgb;
        }

        // Light-to-shadow dot across screen-projected silhouette
        float ndl = dot(normalize(vLocalPos + vec2(0.0001)), normalize(uLightDir2D));
        float dist = length(vLocalPos);

        if (uIsDark > 0.5) {
          // Mister Stick deep black (#11131a): keep rich deep black, add subtle lit-side crescent & rim separation
          float litCrescent = smoothstep(0.18, 0.75, ndl) * smoothstep(0.35, 0.92, dist);
          col = col + uAmbientTint * (litCrescent * 0.08);
        } else {
          // Lighter tones / coats: gentle shading crescent (never over-bright)
          float shadowCrescent = smoothstep(0.25, -0.55, ndl);
          col *= mix(0.88, 0.62, shadowCrescent);
          col *= mix(vec3(1.0), uAmbientTint, 0.34);
        }

        // Practical rim stroke on outer edge facing light
        float edgeMask = smoothstep(0.78, 0.98, dist);
        float rimDir = smoothstep(-0.1, 0.75, ndl);
        col += uRimColor * (edgeMask * rimDir * (uIsDark > 0.5 ? 0.28 : 0.16));

        gl_FragColor = vec4(clamp(col, 0.0, 0.88), 1.0);
      }
    `,
    side: THREE.DoubleSide,
  });
}

/**
 * Stylized 2D Flat Ink Character living in 3D space.
 * Mister Stick uses 4.5 H proportion (head diameter H = 0.36m, total ~1.62m),
 * deep black #11131a head & rubber-hose limbs, balanced 26%-width eyes,
 * cylindrical Y-billboarding, depth write for 3D occlusion, and real cast shadows.
 */
export class StickCharacter {
  constructor(id, config = {}) {
    this.id = id;
    this.config = {
      H: 0.36,
      skinTone: '#11131a',
      outfit: 'austrian-1788',
      color: '#e6dfd3',
      hat: 'shako-1788', // 'fedora-crown' | 'shako-1788' | 'bicorne' | 'hussar-busby' | 'turban' | 'none'
      badge: '',
      seed: 101,
      ...config,
    };

    this.H = this.config.H;
    this.isMisterStick = isHexDark(this.config.skinTone);
    this.group = new THREE.Group();
    this.group.name = `char_${id}`;

    // Billboard inner pivot (rotates around world Y only)
    this.billboard = new THREE.Group();
    this.group.add(this.billboard);

    this.bodyGroup = new THREE.Group();
    this.billboard.add(this.bodyGroup);

    const H = this.H;
    const isDark = this.isMisterStick;
    const skinHex = this.config.skinTone;
    const outlineHex = isDark ? 0x262b3a : 0x231a17;

    // Materials
    this.skinMat = createCharacterSurfaceMaterial({ baseColor: skinHex, isDark });
    const outfitTex = getOutfitTexture(this.config.outfit, this.config.color, this.config.badge);
    this.bodyMat = createCharacterSurfaceMaterial({ baseColor: this.config.color, map: outfitTex, isDark: false });
    this.limbMat = new THREE.MeshBasicMaterial({ color: skinHex, side: THREE.DoubleSide });
    this.outlineMat = new THREE.MeshBasicMaterial({ color: outlineHex, side: THREE.DoubleSide });
    this.sparkMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    this.bootMat = new THREE.MeshBasicMaterial({ color: 0x161820, side: THREE.DoubleSide });

    // --- Torso (Bean/Capsule ~0.95H wide x 1.54H tall) ---
    const torsoW = 0.96 * H;
    const torsoH = 1.54 * H;
    const torsoGeo = createBeanBodyGeometry(torsoW, torsoH);
    this.torsoMesh = new THREE.Mesh(torsoGeo, this.bodyMat);
    this.torsoMesh.position.set(0, 2.70 * H, 0);
    this.torsoMesh.renderOrder = 1;

    const torsoOutline = new THREE.Mesh(torsoGeo, this.outlineMat);
    torsoOutline.scale.set(1.07, 1.045, 1);
    torsoOutline.position.set(0, 2.70 * H, -0.004);
    this.bodyGroup.add(torsoOutline, this.torsoMesh);

    // --- Head (Proportioned 1.0H x 0.94H, centered at 3.98H) ---
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 3.98 * H, 0.012);
    this.bodyGroup.add(this.headGroup);

    const headRx = 0.50 * H;
    const headRy = 0.47 * H;
    const headShape = new THREE.Shape();
    headShape.absellipse(0, 0, headRx, headRy, 0, Math.PI * 2, false, 0);
    const headGeo = new THREE.ShapeGeometry(headShape, 32);
    // Normalize UVs 0..1 for shader crescent
    headGeo.computeBoundingBox();
    const hbb = headGeo.boundingBox;
    const huv = headGeo.attributes.uv;
    const hpos = headGeo.attributes.position;
    for (let i = 0; i < hpos.count; i++) {
      huv.setXY(
        i,
        (hpos.getX(i) - hbb.min.x) / (hbb.max.x - hbb.min.x || 1),
        (hpos.getY(i) - hbb.min.y) / (hbb.max.y - hbb.min.y || 1)
      );
    }
    huv.needsUpdate = true;

    this.headMesh = new THREE.Mesh(headGeo, this.skinMat);
    const headOutline = new THREE.Mesh(headGeo, this.outlineMat);
    headOutline.scale.set(1.055, 1.055, 1);
    headOutline.position.z = -0.004;
    this.headGroup.add(headOutline, this.headMesh);

    // Face plane (512x512 CanvasTexture)
    this.faceMat = new THREE.MeshBasicMaterial({
      map: getFaceTexture({ skinTone: skinHex }),
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.faceMesh = new THREE.Mesh(new THREE.PlaneGeometry(headRx * 1.92, headRy * 1.92), this.faceMat);
    this.faceMesh.position.z = 0.006;
    this.headGroup.add(this.faceMesh);

    // Hat / Hair silhouette
    this.buildHeadgear(this.config.hat, H, outlineHex);

    // --- Rubber-Hose Limbs (Bézier ribbons) ---
    const limbHalfW = 0.068 * H;
    this.leftArmGeo = buildBezierRibbonGeometry([-0.46 * H, 3.28 * H], [-0.7 * H, 2.6 * H], [-0.6 * H, 1.9 * H], limbHalfW);
    this.rightArmGeo = buildBezierRibbonGeometry([0.46 * H, 3.28 * H], [0.7 * H, 2.6 * H], [0.6 * H, 1.9 * H], limbHalfW);
    this.leftLegGeo = buildBezierRibbonGeometry([-0.24 * H, 1.98 * H], [-0.3 * H, 1.0 * H], [-0.28 * H, 0.06 * H], limbHalfW * 1.12);
    this.rightLegGeo = buildBezierRibbonGeometry([0.24 * H, 1.98 * H], [0.3 * H, 1.0 * H], [0.28 * H, 0.06 * H], limbHalfW * 1.12);

    this.leftArmMesh = new THREE.Mesh(this.leftArmGeo, this.limbMat);
    this.rightArmMesh = new THREE.Mesh(this.rightArmGeo, this.limbMat);
    this.leftLegMesh = new THREE.Mesh(this.leftLegGeo, this.limbMat);
    this.rightLegMesh = new THREE.Mesh(this.rightLegGeo, this.limbMat);

    // Subtle separation outline behind limbs for Mister Stick on dark nights
    this.leftArmOutline = new THREE.Mesh(this.leftArmGeo, this.outlineMat);
    this.rightArmOutline = new THREE.Mesh(this.rightArmGeo, this.outlineMat);
    this.leftLegOutline = new THREE.Mesh(this.leftLegGeo, this.outlineMat);
    this.rightLegOutline = new THREE.Mesh(this.rightLegGeo, this.outlineMat);
    for (const om of [this.leftArmOutline, this.rightArmOutline, this.leftLegOutline, this.rightLegOutline]) {
      om.position.z = -0.005;
      om.scale.set(1.03, 1.01, 1);
    }

    this.leftArmMesh.position.z = 0.015;
    this.rightArmMesh.position.z = 0.015;
    this.leftLegMesh.position.z = -0.002;
    this.rightLegMesh.position.z = -0.002;

    this.bodyGroup.add(
      this.leftLegOutline,
      this.rightLegOutline,
      this.leftLegMesh,
      this.rightLegMesh,
      this.leftArmOutline,
      this.rightArmOutline,
      this.leftArmMesh,
      this.rightArmMesh
    );

    // --- Hands (dot hands + signature 2px white highlight spark!) ---
    const handGeo = new THREE.CircleGeometry(0.082 * H, 16);
    const sparkGeo = new THREE.CircleGeometry(0.024 * H, 10);
    this.leftHand = new THREE.Mesh(handGeo, this.limbMat);
    this.rightHand = new THREE.Mesh(handGeo, this.limbMat);
    const leftSpark = new THREE.Mesh(sparkGeo, this.sparkMat);
    leftSpark.position.set(0.025 * H, 0.025 * H, 0.002);
    const rightSpark = new THREE.Mesh(sparkGeo, this.sparkMat);
    rightSpark.position.set(0.025 * H, 0.025 * H, 0.002);
    this.leftHand.add(leftSpark);
    this.rightHand.add(rightSpark);
    this.leftHand.position.z = 0.018;
    this.rightHand.position.z = 0.018;
    this.bodyGroup.add(this.leftHand, this.rightHand);

    // --- Feet / Boots ---
    const bootShape = new THREE.Shape();
    bootShape.moveTo(-0.08 * H, 0);
    bootShape.lineTo(0.22 * H, 0);
    bootShape.quadraticCurveTo(0.28 * H, 0.13 * H, 0.10 * H, 0.14 * H);
    bootShape.lineTo(-0.08 * H, 0.14 * H);
    bootShape.closePath();
    const bootGeo = new THREE.ShapeGeometry(bootShape, 12);
    this.leftFoot = new THREE.Mesh(bootGeo, this.bootMat);
    this.rightFoot = new THREE.Mesh(bootGeo, this.bootMat);
    this.leftFoot.scale.x = -1;
    this.leftFoot.position.z = 0.002;
    this.rightFoot.position.z = 0.002;
    this.bodyGroup.add(this.leftFoot, this.rightFoot);

    // --- Optional Held Prop (musket, lantern, flag, magnifying glass) ---
    this.propGroup = new THREE.Group();
    this.propGroup.position.z = 0.025;
    this.bodyGroup.add(this.propGroup);

    // --- Hidden Shadow Caster Proxy (casts real 2D silhouette shadow on floor/walls) ---
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide });
    this.shadowProxy = new THREE.Group();
    const shHead = new THREE.Mesh(headGeo, shadowMat);
    shHead.position.copy(this.headGroup.position);
    const shTorso = new THREE.Mesh(torsoGeo, shadowMat);
    shTorso.position.copy(this.torsoMesh.position);
    const shLArm = new THREE.Mesh(this.leftArmGeo, shadowMat);
    const shRArm = new THREE.Mesh(this.rightArmGeo, shadowMat);
    const shLLeg = new THREE.Mesh(this.leftLegGeo, shadowMat);
    const shRLeg = new THREE.Mesh(this.rightLegGeo, shadowMat);
    for (const m of [shHead, shTorso, shLArm, shRArm, shLLeg, shRLeg]) {
      m.castShadow = true;
      m.material.colorWrite = false;
      m.material.depthWrite = false;
      this.shadowProxy.add(m);
    }
    this.bodyGroup.add(this.shadowProxy);

    // Grounded soft radial contact shadow disc (never floating)
    const contactCanvas = document.createElement('canvas');
    contactCanvas.width = 128;
    contactCanvas.height = 128;
    const cctx = contactCanvas.getContext('2d');
    const cgrad = cctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    cgrad.addColorStop(0, 'rgba(0,0,0,0.52)');
    cgrad.addColorStop(1, 'rgba(0,0,0,0.0)');
    cctx.fillStyle = cgrad;
    cctx.fillRect(0, 0, 128, 128);
    const contactTex = new THREE.CanvasTexture(contactCanvas);
    this.contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(H * 2.2, H * 1.4),
      new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false })
    );
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.y = 0.012;
    this.group.add(this.contactShadow);
  }

  buildHeadgear(hat, H, outlineHex) {
    if (hat === 'none') return;
    const hg = new THREE.Group();
    hg.position.set(0, 0.36 * H, 0.008);
    const darkMat = new THREE.MeshBasicMaterial({ color: 0x181a22, side: THREE.DoubleSide });
    const rimMat = new THREE.MeshBasicMaterial({ color: outlineHex, side: THREE.DoubleSide });

    if (hat === 'fedora-crown') {
      // Matches Mister Stick character sheet: black fedora with white band + cyan crown!
      const brim = new THREE.Mesh(new THREE.PlaneGeometry(1.38 * H, 0.14 * H), darkMat);
      brim.position.y = 0.02 * H;
      const crown = new THREE.Mesh(new THREE.PlaneGeometry(0.82 * H, 0.38 * H), darkMat);
      crown.position.y = 0.22 * H;
      const band = new THREE.Mesh(new THREE.PlaneGeometry(0.83 * H, 0.08 * H), new THREE.MeshBasicMaterial({ color: 0xdcd7cc }));
      band.position.set(0, 0.10 * H, 0.002);

      // Tiny signature cyan crown perched on fedora
      const cShape = new THREE.Shape();
      cShape.moveTo(-0.16 * H, 0);
      cShape.lineTo(0.16 * H, 0);
      cShape.lineTo(0.22 * H, 0.24 * H);
      cShape.lineTo(0.08 * H, 0.11 * H);
      cShape.lineTo(0, 0.28 * H);
      cShape.lineTo(-0.08 * H, 0.11 * H);
      cShape.lineTo(-0.22 * H, 0.24 * H);
      cShape.closePath();
      const miniCrown = new THREE.Mesh(
        new THREE.ShapeGeometry(cShape),
        new THREE.MeshBasicMaterial({ color: 0x3ad8ff, side: THREE.DoubleSide })
      );
      miniCrown.position.set(0, 0.42 * H, 0.002);
      hg.add(brim, crown, band, miniCrown);
    } else if (hat === 'shako-1788' || hat === 'hussar-busby') {
      // Period 1788 Austrian shako or Hussar busby
      const bodyCol = hat === 'hussar-busby' ? 0x2c221b : 0x1b1d24;
      const shakoMat = new THREE.MeshBasicMaterial({ color: bodyCol, side: THREE.DoubleSide });
      const cap = new THREE.Mesh(new THREE.PlaneGeometry(0.86 * H, 0.54 * H), shakoMat);
      cap.position.y = 0.24 * H;
      const visor = new THREE.Mesh(new THREE.PlaneGeometry(1.06 * H, 0.11 * H), darkMat);
      visor.position.y = 0.0;
      const badge = new THREE.Mesh(
        new THREE.CircleGeometry(0.10 * H, 12),
        new THREE.MeshBasicMaterial({ color: 0xf2c144 })
      );
      badge.position.set(0, 0.26 * H, 0.003);
      const plume = new THREE.Mesh(
        new THREE.PlaneGeometry(0.14 * H, 0.26 * H),
        new THREE.MeshBasicMaterial({ color: hat === 'hussar-busby' ? 0xd9342b : 0xdcd7cc })
      );
      plume.position.set(-0.22 * H, 0.54 * H, 0.002);
      const outline = new THREE.Mesh(new THREE.PlaneGeometry(0.92 * H, 0.60 * H), rimMat);
      outline.position.set(0, 0.24 * H, -0.003);
      hg.add(outline, cap, visor, badge, plume);
    } else if (hat === 'bicorne') {
      const bShape = new THREE.Shape();
      bShape.moveTo(-0.78 * H, 0);
      bShape.quadraticCurveTo(0, 0.68 * H, 0.78 * H, 0);
      bShape.closePath();
      const bGeo = new THREE.ShapeGeometry(bShape, 16);
      const bMesh = new THREE.Mesh(bGeo, darkMat);
      const goldTrim = new THREE.Mesh(
        new THREE.CircleGeometry(0.11 * H, 12),
        new THREE.MeshBasicMaterial({ color: 0xf2c144 })
      );
      goldTrim.position.set(0, 0.22 * H, 0.003);
      const bOut = new THREE.Mesh(bGeo, rimMat);
      bOut.scale.set(1.06, 1.08, 1);
      bOut.position.z = -0.003;
      hg.add(bOut, bMesh, goldTrim);
    } else if (hat === 'turban') {
      const tGeo = new THREE.CircleGeometry(0.54 * H, 20);
      const tMesh = new THREE.Mesh(tGeo, new THREE.MeshBasicMaterial({ color: 0xd8d0c0 }));
      tMesh.scale.set(1.15, 0.72, 1);
      tMesh.position.y = 0.22 * H;
      const jewel = new THREE.Mesh(
        new THREE.CircleGeometry(0.08 * H, 10),
        new THREE.MeshBasicMaterial({ color: 0xe63946 })
      );
      jewel.position.set(0, 0.25 * H, 0.003);
      hg.add(tMesh, jewel);
    } else if (hat === 'helmet-modern') {
      // Tactical modern helmet with curved dome, dark visor & side rail
      const dShape = new THREE.Shape();
      dShape.moveTo(-0.56 * H, 0.02 * H);
      dShape.quadraticCurveTo(-0.58 * H, 0.56 * H, 0, 0.56 * H);
      dShape.quadraticCurveTo(0.58 * H, 0.56 * H, 0.56 * H, 0.02 * H);
      dShape.quadraticCurveTo(0, 0.14 * H, -0.56 * H, 0.02 * H);
      const domeGeo = new THREE.ShapeGeometry(dShape, 18);
      const domeOut = new THREE.Mesh(domeGeo, rimMat);
      domeOut.scale.set(1.06, 1.07, 1);
      domeOut.position.z = -0.003;
      const dome = new THREE.Mesh(
        domeGeo,
        new THREE.MeshBasicMaterial({ color: 0x3b4839, side: THREE.DoubleSide })
      );
      const strapBand = new THREE.Mesh(
        new THREE.PlaneGeometry(1.06 * H, 0.07 * H),
        new THREE.MeshBasicMaterial({ color: 0x1e241d, side: THREE.DoubleSide })
      );
      strapBand.position.set(0, 0.18 * H, 0.002);
      const visor = new THREE.Mesh(
        new THREE.PlaneGeometry(0.84 * H, 0.16 * H),
        new THREE.MeshBasicMaterial({ color: 0x1f7db8, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
      );
      visor.position.set(0, -0.04 * H, 0.004);
      const visorRim = new THREE.Mesh(
        new THREE.PlaneGeometry(0.88 * H, 0.04 * H),
        darkMat
      );
      visorRim.position.set(0, 0.04 * H, 0.005);
      hg.add(domeOut, dome, strapBand, visor, visorRim);
    } else if (hat === 'roman-crest') {
      // Bronze Roman galea helmet with sweeping red crest plume
      const cShape = new THREE.Shape();
      cShape.moveTo(-0.34 * H, 0.42 * H);
      cShape.quadraticCurveTo(0, 0.92 * H, 0.36 * H, 0.42 * H);
      cShape.quadraticCurveTo(0, 0.52 * H, -0.34 * H, 0.42 * H);
      const crest = new THREE.Mesh(
        new THREE.ShapeGeometry(cShape, 16),
        new THREE.MeshBasicMaterial({ color: 0xd92e2e, side: THREE.DoubleSide })
      );
      crest.position.z = -0.001;
      const domeGeo = new THREE.CircleGeometry(0.52 * H, 20, 0, Math.PI);
      const domeOut = new THREE.Mesh(domeGeo, rimMat);
      domeOut.scale.set(1.07, 1.04, 1);
      domeOut.position.set(0, 0.04 * H, -0.003);
      const dome = new THREE.Mesh(
        domeGeo,
        new THREE.MeshBasicMaterial({ color: 0xd4a448, side: THREE.DoubleSide })
      );
      dome.position.y = 0.04 * H;
      const brow = new THREE.Mesh(
        new THREE.PlaneGeometry(1.12 * H, 0.09 * H),
        new THREE.MeshBasicMaterial({ color: 0xf2c94c, side: THREE.DoubleSide })
      );
      brow.position.set(0, 0.06 * H, 0.003);
      const leftGuard = new THREE.Mesh(
        new THREE.PlaneGeometry(0.14 * H, 0.32 * H),
        new THREE.MeshBasicMaterial({ color: 0xb88934, side: THREE.DoubleSide })
      );
      leftGuard.position.set(-0.48 * H, -0.10 * H, 0.002);
      const rightGuard = leftGuard.clone();
      rightGuard.position.x = 0.48 * H;
      hg.add(crest, domeOut, dome, brow, leftGuard, rightGuard);
    } else if (hat === 'crown-gold') {
      // Classic multi-point golden crown with jewels
      const gShape = new THREE.Shape();
      gShape.moveTo(-0.42 * H, 0);
      gShape.lineTo(0.42 * H, 0);
      gShape.lineTo(0.50 * H, 0.42 * H);
      gShape.lineTo(0.22 * H, 0.20 * H);
      gShape.lineTo(0, 0.50 * H);
      gShape.lineTo(-0.22 * H, 0.20 * H);
      gShape.lineTo(-0.50 * H, 0.42 * H);
      gShape.closePath();
      const gGeo = new THREE.ShapeGeometry(gShape);
      const gOut = new THREE.Mesh(gGeo, rimMat);
      gOut.scale.set(1.08, 1.1, 1);
      gOut.position.z = -0.003;
      const gMesh = new THREE.Mesh(
        gGeo,
        new THREE.MeshBasicMaterial({ color: 0xffd23f, side: THREE.DoubleSide })
      );
      const band = new THREE.Mesh(
        new THREE.PlaneGeometry(0.84 * H, 0.09 * H),
        new THREE.MeshBasicMaterial({ color: 0xd99b1e, side: THREE.DoubleSide })
      );
      band.position.set(0, 0.05 * H, 0.002);
      const ruby = new THREE.Mesh(
        new THREE.CircleGeometry(0.055 * H, 10),
        new THREE.MeshBasicMaterial({ color: 0xe63946 })
      );
      ruby.position.set(0, 0.12 * H, 0.004);
      hg.add(gOut, gMesh, band, ruby);
    } else if (hat === 'cap-visor') {
      // Modern peaked cap with curved brim and front emblem
      const capGeo = new THREE.CircleGeometry(0.50 * H, 18, 0, Math.PI);
      const capOut = new THREE.Mesh(capGeo, rimMat);
      capOut.scale.set(1.08, 0.88, 1);
      capOut.position.set(0, 0.04 * H, -0.003);
      const capDome = new THREE.Mesh(
        capGeo,
        new THREE.MeshBasicMaterial({ color: 0x264b9c, side: THREE.DoubleSide })
      );
      capDome.scale.set(1.0, 0.82, 1);
      capDome.position.y = 0.04 * H;
      const brim = new THREE.Mesh(
        new THREE.PlaneGeometry(1.08 * H, 0.11 * H),
        new THREE.MeshBasicMaterial({ color: 0x162b5c, side: THREE.DoubleSide })
      );
      brim.position.set(0.14 * H, 0.03 * H, 0.003);
      const emblem = new THREE.Mesh(
        new THREE.CircleGeometry(0.08 * H, 10),
        new THREE.MeshBasicMaterial({ color: 0xffd84a })
      );
      emblem.position.set(0.06 * H, 0.24 * H, 0.004);
      hg.add(capOut, capDome, brim, emblem);
    } else if (hat === 'santa-hat') {
      // Flat-ink Christmas Santa hat: drooping crimson cone to the right, thick fluffy white band, white pom-pom, thin #231a17 outline
      const inkMat = new THREE.MeshBasicMaterial({ color: 0x231a17, side: THREE.DoubleSide });
      const redMat = new THREE.MeshBasicMaterial({ color: 0xd9342b, side: THREE.DoubleSide });
      const whiteMat = new THREE.MeshBasicMaterial({ color: 0xfbfbf9, side: THREE.DoubleSide });

      // Drooping red cone curving gracefully to the side (never covering eyes or brows)
      const coneShape = new THREE.Shape();
      coneShape.moveTo(-0.46 * H, 0.14 * H);
      coneShape.quadraticCurveTo(-0.34 * H, 0.72 * H, 0.08 * H, 0.80 * H);
      coneShape.quadraticCurveTo(0.46 * H, 0.84 * H, 0.68 * H, 0.42 * H);
      coneShape.lineTo(0.76 * H, 0.24 * H);
      coneShape.quadraticCurveTo(0.56 * H, 0.34 * H, 0.44 * H, 0.48 * H);
      coneShape.quadraticCurveTo(0.28 * H, 0.26 * H, 0.46 * H, 0.14 * H);
      coneShape.closePath();
      const coneGeo = new THREE.ShapeGeometry(coneShape, 20);
      const coneOut = new THREE.Mesh(coneGeo, inkMat);
      coneOut.scale.set(1.06, 1.07, 1);
      coneOut.position.set(0, -0.01 * H, -0.002);
      const coneMesh = new THREE.Mesh(coneGeo, redMat);
      coneMesh.position.z = 0.001;

      // Thick fluffy white fur band along forehead rim (above brows)
      const bandShape = new THREE.Shape();
      bandShape.absellipse(0, 0.12 * H, 0.54 * H, 0.135 * H, 0, Math.PI * 2, false, 0);
      const bandGeo = new THREE.ShapeGeometry(bandShape, 22);
      const bandOut = new THREE.Mesh(bandGeo, inkMat);
      bandOut.scale.set(1.06, 1.15, 1);
      bandOut.position.set(0, -0.01 * H, 0.002);
      const bandMesh = new THREE.Mesh(bandGeo, whiteMat);
      bandMesh.position.z = 0.004;

      // Round white pom-pom at the drooping tip
      const pomGeo = new THREE.CircleGeometry(0.155 * H, 18);
      const pomOut = new THREE.Mesh(pomGeo, inkMat);
      pomOut.scale.set(1.16, 1.16, 1);
      pomOut.position.set(0.75 * H, 0.22 * H, 0.003);
      const pomMesh = new THREE.Mesh(pomGeo, whiteMat);
      pomMesh.position.set(0.75 * H, 0.22 * H, 0.005);

      hg.add(coneOut, coneMesh, bandOut, bandMesh, pomOut, pomMesh);
    }
    this.headGroup.add(hg);
  }

  /**
   * Attaches a procedural 2D ink prop to the character's right hand (musket, lantern, mug).
   */
  setHeldProp(propType) {
    while (this.propGroup.children.length > 0) {
      this.propGroup.remove(this.propGroup.children[0]);
    }
    this.heldPropType = propType || null;
    if (!propType) return;

    const H = this.H;
    if (propType === 'musket') {
      const stock = new THREE.Mesh(
        new THREE.PlaneGeometry(2.3 * H, 0.10 * H),
        new THREE.MeshBasicMaterial({ color: 0x6b4427, side: THREE.DoubleSide })
      );
      const barrel = new THREE.Mesh(
        new THREE.PlaneGeometry(1.7 * H, 0.055 * H),
        new THREE.MeshBasicMaterial({ color: 0x9aa4b2, side: THREE.DoubleSide })
      );
      barrel.position.set(0.35 * H, 0.05 * H, 0.002);
      this.propGroup.add(stock, barrel);
    } else if (propType === 'lantern') {
      const handle = new THREE.Mesh(
        new THREE.RingGeometry(0.09 * H, 0.12 * H, 12),
        new THREE.MeshBasicMaterial({ color: 0x231a17, side: THREE.DoubleSide })
      );
      handle.position.y = -0.1 * H;
      const glow = new THREE.Mesh(
        new THREE.PlaneGeometry(0.22 * H, 0.30 * H),
        new THREE.MeshBasicMaterial({ color: 0xffb84d, side: THREE.DoubleSide })
      );
      glow.position.y = -0.3 * H;
      this.propGroup.add(handle, glow);
    } else if (propType === 'mug') {
      const mug = new THREE.Mesh(
        new THREE.PlaneGeometry(0.24 * H, 0.28 * H),
        new THREE.MeshBasicMaterial({ color: 0x9c6438, side: THREE.DoubleSide })
      );
      const foam = new THREE.Mesh(
        new THREE.PlaneGeometry(0.26 * H, 0.08 * H),
        new THREE.MeshBasicMaterial({ color: 0xe6d7b0, side: THREE.DoubleSide })
      );
      foam.position.y = 0.14 * H;
      this.propGroup.add(mug, foam);
    } else if (propType === 'sword') {
      const grip = new THREE.Mesh(
        new THREE.PlaneGeometry(0.08 * H, 0.30 * H),
        new THREE.MeshBasicMaterial({ color: 0x4b2f1d, side: THREE.DoubleSide })
      );
      const pommel = new THREE.Mesh(
        new THREE.CircleGeometry(0.065 * H, 10),
        new THREE.MeshBasicMaterial({ color: 0xd4a448, side: THREE.DoubleSide })
      );
      pommel.position.y = -0.17 * H;
      const guard = new THREE.Mesh(
        new THREE.PlaneGeometry(0.46 * H, 0.075 * H),
        new THREE.MeshBasicMaterial({ color: 0xd4a448, side: THREE.DoubleSide })
      );
      guard.position.set(0, 0.15 * H, 0.002);
      const bShape = new THREE.Shape();
      bShape.moveTo(-0.075 * H, 0.18 * H);
      bShape.lineTo(0.075 * H, 0.18 * H);
      bShape.lineTo(0.055 * H, 1.32 * H);
      bShape.lineTo(0, 1.56 * H);
      bShape.lineTo(-0.055 * H, 1.32 * H);
      bShape.closePath();
      const blade = new THREE.Mesh(
        new THREE.ShapeGeometry(bShape),
        new THREE.MeshBasicMaterial({ color: 0xcbd4e0, side: THREE.DoubleSide })
      );
      const fuller = new THREE.Mesh(
        new THREE.PlaneGeometry(0.03 * H, 1.05 * H),
        new THREE.MeshBasicMaterial({ color: 0x7a8599, side: THREE.DoubleSide })
      );
      fuller.position.set(0, 0.78 * H, 0.002);
      this.propGroup.add(grip, pommel, guard, blade, fuller);
    } else if (propType === 'shield') {
      const sShape = new THREE.Shape();
      sShape.moveTo(-0.46 * H, 0.42 * H);
      sShape.lineTo(0.46 * H, 0.42 * H);
      sShape.lineTo(0.42 * H, -0.18 * H);
      sShape.quadraticCurveTo(0, -0.68 * H, 0, -0.72 * H);
      sShape.quadraticCurveTo(0, -0.68 * H, -0.42 * H, -0.18 * H);
      sShape.closePath();
      const sGeo = new THREE.ShapeGeometry(sShape);
      const sRim = new THREE.Mesh(
        sGeo,
        new THREE.MeshBasicMaterial({ color: 0x22252e, side: THREE.DoubleSide })
      );
      sRim.scale.set(1.08, 1.08, 1);
      sRim.position.z = -0.003;
      const sBody = new THREE.Mesh(
        sGeo,
        new THREE.MeshBasicMaterial({ color: 0x9b2d2d, side: THREE.DoubleSide })
      );
      const stripeV = new THREE.Mesh(
        new THREE.PlaneGeometry(0.11 * H, 1.05 * H),
        new THREE.MeshBasicMaterial({ color: 0xd9a429, side: THREE.DoubleSide })
      );
      stripeV.position.set(0, -0.10 * H, 0.002);
      const boss = new THREE.Mesh(
        new THREE.CircleGeometry(0.14 * H, 14),
        new THREE.MeshBasicMaterial({ color: 0xcbd4e0, side: THREE.DoubleSide })
      );
      boss.position.set(0, -0.04 * H, 0.004);
      this.propGroup.add(sRim, sBody, stripeV, boss);
    } else if (propType === 'briefcase') {
      const body = new THREE.Mesh(
        new THREE.PlaneGeometry(0.68 * H, 0.48 * H),
        new THREE.MeshBasicMaterial({ color: 0x4b3121, side: THREE.DoubleSide })
      );
      body.position.set(0, -0.26 * H, 0);
      const trim = new THREE.Mesh(
        new THREE.PlaneGeometry(0.72 * H, 0.52 * H),
        new THREE.MeshBasicMaterial({ color: 0x1b1614, side: THREE.DoubleSide })
      );
      trim.position.set(0, -0.26 * H, -0.002);
      const handle = new THREE.Mesh(
        new THREE.RingGeometry(0.08 * H, 0.12 * H, 12, 1, 0, Math.PI),
        new THREE.MeshBasicMaterial({ color: 0x1b1614, side: THREE.DoubleSide })
      );
      handle.position.set(0, -0.02 * H, 0.002);
      const latchL = new THREE.Mesh(
        new THREE.PlaneGeometry(0.08 * H, 0.06 * H),
        new THREE.MeshBasicMaterial({ color: 0xe6b83c, side: THREE.DoubleSide })
      );
      latchL.position.set(-0.18 * H, -0.12 * H, 0.003);
      const latchR = latchL.clone();
      latchR.position.x = 0.18 * H;
      this.propGroup.add(trim, body, handle, latchL, latchR);
    } else if (propType === 'clipboard') {
      const board = new THREE.Mesh(
        new THREE.PlaneGeometry(0.46 * H, 0.62 * H),
        new THREE.MeshBasicMaterial({ color: 0x8d5b34, side: THREE.DoubleSide })
      );
      board.position.set(0.06 * H, 0.10 * H, 0);
      const paper = new THREE.Mesh(
        new THREE.PlaneGeometry(0.38 * H, 0.50 * H),
        new THREE.MeshBasicMaterial({ color: 0xf4efe4, side: THREE.DoubleSide })
      );
      paper.position.set(0.06 * H, 0.08 * H, 0.002);
      const clip = new THREE.Mesh(
        new THREE.PlaneGeometry(0.18 * H, 0.08 * H),
        new THREE.MeshBasicMaterial({ color: 0x9aa4b2, side: THREE.DoubleSide })
      );
      clip.position.set(0.06 * H, 0.36 * H, 0.004);
      const lineMat = new THREE.MeshBasicMaterial({ color: 0x5c6473, side: THREE.DoubleSide });
      for (let i = 0; i < 4; i++) {
        const ln = new THREE.Mesh(new THREE.PlaneGeometry(0.28 * H, 0.025 * H), lineMat);
        ln.position.set(0.06 * H, (0.20 - i * 0.10) * H, 0.004);
        this.propGroup.add(ln);
      }
      this.propGroup.add(board, paper, clip);
    } else if (propType === 'shovel') {
      const shaft = new THREE.Mesh(
        new THREE.PlaneGeometry(0.07 * H, 1.55 * H),
        new THREE.MeshBasicMaterial({ color: 0x7b4f2b, side: THREE.DoubleSide })
      );
      shaft.position.set(0, 0.15 * H, 0);
      const tHandle = new THREE.Mesh(
        new THREE.PlaneGeometry(0.24 * H, 0.07 * H),
        new THREE.MeshBasicMaterial({ color: 0x4b2f1d, side: THREE.DoubleSide })
      );
      tHandle.position.set(0, 0.92 * H, 0.002);
      const sShape = new THREE.Shape();
      sShape.moveTo(-0.18 * H, -0.58 * H);
      sShape.lineTo(0.18 * H, -0.58 * H);
      sShape.lineTo(0.15 * H, -0.96 * H);
      sShape.quadraticCurveTo(0, -1.08 * H, -0.15 * H, -0.96 * H);
      sShape.closePath();
      const blade = new THREE.Mesh(
        new THREE.ShapeGeometry(sShape),
        new THREE.MeshBasicMaterial({ color: 0x8f9aa8, side: THREE.DoubleSide })
      );
      this.propGroup.add(shaft, tHandle, blade);
    } else if (propType === 'binoculars') {
      const bodyMat = new THREE.MeshBasicMaterial({ color: 0x222631, side: THREE.DoubleSide });
      const lensMat = new THREE.MeshBasicMaterial({ color: 0x5cc9ff, side: THREE.DoubleSide });
      const barrelL = new THREE.Mesh(new THREE.PlaneGeometry(0.16 * H, 0.34 * H), bodyMat);
      barrelL.position.set(-0.12 * H, 0, 0);
      const barrelR = barrelL.clone();
      barrelR.position.x = 0.12 * H;
      const bridge = new THREE.Mesh(new THREE.PlaneGeometry(0.12 * H, 0.08 * H), bodyMat);
      bridge.position.set(0, 0.02 * H, 0.002);
      const lensL = new THREE.Mesh(new THREE.CircleGeometry(0.068 * H, 12), lensMat);
      lensL.position.set(-0.12 * H, -0.14 * H, 0.003);
      const lensR = lensL.clone();
      lensR.position.x = 0.12 * H;
      this.propGroup.add(barrelL, barrelR, bridge, lensL, lensR);
    }
  }

  /**
   * Updates pose, face, billboarding, and lighting tint deterministically for the current frame.
   */
  update({
    camera,
    lightingRig,
    frameIndex = 0,
    fps = 60,
    pose = 'stand',
    prevPose = null,
    poseAgeFrames = 10,
    cycle = null,
    face = 'dot',
    brows = 'flat',
    mouth = 'line',
    extras = [],
    isSpeaking = false,
    lipShape = 'talk-closed',
    facing = 1,
    heldProp = null,
  }) {
    const H = this.H;
    // Cylindrical billboard (Y-axis only)
    if (camera) {
      camera.getWorldPosition(_camPos);
      this.group.getWorldPosition(_charPos);
      const dx = _camPos.x - _charPos.x;
      const dz = _camPos.z - _charPos.z;
      this.billboard.rotation.y = Math.atan2(dx, dz);
    }

    // Rig evaluation
    const rig = evaluateRig({
      pose,
      prevPose,
      poseAgeFrames,
      frameIndex,
      fps,
      seed: this.config.seed,
      cycle,
    });

    this.bodyGroup.position.set(rig.bodyOffset[0] * H, rig.bodyOffset[1] * H, 0);
    this.bodyGroup.rotation.z = rig.bodyTilt * facing;
    this.bodyGroup.scale.set(rig.squashX * facing, rig.squashY, 1);

    this.headGroup.position.set(0, (3.98 + rig.headBobY) * H, 0.012);
    this.headGroup.rotation.z = rig.headTilt;

    const limbHalfW = 0.068 * H;
    const scalePt = (p) => [p[0] * H, p[1] * H];

    updateBezierRibbonGeometry(this.leftArmGeo, scalePt(rig.leftArm.root), scalePt(rig.leftArm.ctrl), scalePt(rig.leftArm.end), limbHalfW);
    updateBezierRibbonGeometry(this.rightArmGeo, scalePt(rig.rightArm.root), scalePt(rig.rightArm.ctrl), scalePt(rig.rightArm.end), limbHalfW);
    updateBezierRibbonGeometry(this.leftLegGeo, scalePt(rig.leftLeg.root), scalePt(rig.leftLeg.ctrl), scalePt(rig.leftLeg.end), limbHalfW * 1.12);
    updateBezierRibbonGeometry(this.rightLegGeo, scalePt(rig.rightLeg.root), scalePt(rig.rightLeg.ctrl), scalePt(rig.rightLeg.end), limbHalfW * 1.12);

    this.leftHand.position.set(rig.leftArm.end[0] * H, rig.leftArm.end[1] * H, 0.018);
    this.rightHand.position.set(rig.rightArm.end[0] * H, rig.rightArm.end[1] * H, 0.018);
    this.leftFoot.position.set(rig.leftLeg.end[0] * H, Math.max(0.01, (rig.leftLeg.end[1] - 0.06) * H), 0.002);
    this.rightFoot.position.set(rig.rightLeg.end[0] * H, Math.max(0.01, (rig.rightLeg.end[1] - 0.06) * H), 0.002);

    // Held prop follows right hand (never piercing head)
    if (heldProp !== this.heldPropType) {
      this.setHeldProp(heldProp);
    }
    if (this.heldPropType) {
      this.propGroup.position.set(rig.rightArm.end[0] * H, rig.rightArm.end[1] * H, 0.025);
      if (this.heldPropType === 'musket') {
        if (pose === 'aim-musket') this.propGroup.rotation.z = 0.08;
        else if (pose === 'shout-with-fist-up') this.propGroup.rotation.z = 1.18;
        else this.propGroup.rotation.z = 0.48;
      } else if (this.heldPropType === 'sword') {
        this.propGroup.position.x += 0.14 * H;
        this.propGroup.rotation.z = pose === 'shout-with-fist-up' ? -0.12 : -0.35;
      } else if (this.heldPropType === 'shield') {
        this.propGroup.position.x += 0.16 * H;
        this.propGroup.rotation.z = 0.04;
      } else if (this.heldPropType === 'shovel') {
        this.propGroup.position.x += 0.18 * H;
        this.propGroup.rotation.z = -0.22;
      } else if (this.heldPropType === 'briefcase') {
        this.propGroup.rotation.z = Math.sin(frameIndex * 0.06) * 0.04;
      } else if (this.heldPropType === 'binoculars') {
        this.propGroup.position.x += 0.12 * H;
        this.propGroup.rotation.z = -0.5;
      } else {
        this.propGroup.rotation.z = 0.05;
      }
    }

    // Face expression + deterministic blink + lip-flap
    const effectiveEyes = rig.isBlinking ? 'sleep' : face;
    const effectiveMouth = isSpeaking ? lipShape : mouth;
    this.faceMat.map = getFaceTexture({
      eyes: effectiveEyes,
      brows,
      mouth: effectiveMouth,
      extras,
      skinTone: this.config.skinTone,
      sweatFrame: frameIndex,
    });

    // Scene light tinting & screen-projected key light direction
    if (lightingRig && camera) {
      _keyWorld.copy(lightingRig.activeKeyDir);
      _camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
      const lx = _keyWorld.dot(_camRight);
      const ly = _keyWorld.y;

      for (const mat of [this.skinMat, this.bodyMat]) {
        mat.uniforms.uAmbientTint.value.copy(lightingRig.activeAmbientColor);
        mat.uniforms.uRimColor.value.copy(lightingRig.activeRimColor);
        mat.uniforms.uLightDir2D.value.set(lx * facing, ly);
      }
    }
  }
}
