import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { getPaintedMaterial, addSelectiveInkOutline } from '../materials/painted.js';
import { mulberry32 } from '../timeline.js';

/**
 * Helper to create a canvas-painted 3D sign with short readable text.
 */
export function buildSignboard(
  text,
  { width = 1.6, height = 0.55, bg = '#382417', ink = '#f0e2c4', subtext = '', subtextColor = '#f2c144', outlined = true } = {}
) {
  const group = new THREE.Group();
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#18110c';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 172);

  ctx.fillStyle = ink;
  ctx.font = '800 52px Poppins, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, subtext ? 76 : 96, 460);

  if (subtext) {
    ctx.font = '700 28px Poppins, sans-serif';
    ctx.fillStyle = subtextColor;
    ctx.fillText(subtext, 256, 134, 460);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const board = new THREE.Mesh(
    new RoundedBoxGeometry(width, height, 0.08, 2, 0.02),
    [
      getPaintedMaterial({ baseColor: '#4a2e1b', pattern: 'wood-planks', seed: 11, roughness: 0.92, metalness: 0.0 }),
      getPaintedMaterial({ baseColor: '#4a2e1b', pattern: 'wood-planks', seed: 12, roughness: 0.92, metalness: 0.0 }),
      getPaintedMaterial({ baseColor: '#4a2e1b', pattern: 'wood-planks', seed: 13, roughness: 0.92, metalness: 0.0 }),
      getPaintedMaterial({ baseColor: '#4a2e1b', pattern: 'wood-planks', seed: 14, roughness: 0.92, metalness: 0.0 }),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0.0 }),
      getPaintedMaterial({ baseColor: '#4a2e1b', pattern: 'wood-planks', seed: 15, roughness: 0.92, metalness: 0.0 }),
    ]
  );
  board.castShadow = true;
  board.receiveShadow = true;
  if (outlined) addSelectiveInkOutline(board, 1.024, 0x11131a);
  group.add(board);
  return group;
}

/**
 * Hero Story Prop: 1788 Oak Schnapps Barrel with iron hoops + selective ink outline.
 * Bottom-center grounded at y = 0.
 */
export function buildSchnappsBarrel({ scale = 1, outlined = true } = {}) {
  const group = new THREE.Group();
  const woodMat = getPaintedMaterial({ baseColor: '#82522d', accentColor: '#543319', pattern: 'wood-planks', seed: 404, roughness: 0.92, metalness: 0.0 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#272b34', roughness: 0.92, metalness: 0.0 });

  // Lathe barrel profile
  const pts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.24, 0.0),
    new THREE.Vector2(0.31, 0.28),
    new THREE.Vector2(0.32, 0.42),
    new THREE.Vector2(0.31, 0.56),
    new THREE.Vector2(0.24, 0.84),
    new THREE.Vector2(0.01, 0.84),
  ];
  const bodyGeo = new THREE.LatheGeometry(pts, 18);
  const body = new THREE.Mesh(bodyGeo, woodMat);
  body.castShadow = true;
  body.receiveShadow = true;
  if (outlined) addSelectiveInkOutline(body, 1.026, 0x11131a);
  group.add(body);

  // Iron hoops
  for (const [hy, hr] of [[0.14, 0.278], [0.42, 0.326], [0.70, 0.278]]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(hr, 0.02, 8, 22), ironMat);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = hy;
    group.add(hoop);
  }

  // Brass tap spigot (matte bronze, zero white specular blowout)
  const spigot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 0.14, 10),
    new THREE.MeshStandardMaterial({ color: '#b5892e', metalness: 0.0, roughness: 0.88 })
  );
  spigot.rotation.x = Math.PI / 2;
  spigot.position.set(0, 0.24, 0.33);
  group.add(spigot);

  // Label badge "AGUARDIENTE" on dark matte wood
  const badge = buildSignboard('AGUARDIENTE', { width: 0.44, height: 0.17, bg: '#332014', ink: '#f2e2c4', outlined: true });
  badge.position.set(0, 0.52, 0.32);
  group.add(badge);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Hero Story Prop: Wooden Campfire + Stone Ring + Burning Logs + Glowing Embers.
 */
export function buildCampfire({ seed = 77 } = {}) {
  const group = new THREE.Group();
  const rng = mulberry32(seed);
  const stoneMat = getPaintedMaterial({ baseColor: '#696662', pattern: 'brush', seed: 221, roughness: 0.9 });
  const logMat = getPaintedMaterial({ baseColor: '#4f3321', pattern: 'wood-planks', seed: 222, roughness: 0.88 });

  // Stone ring (8 beveled stones)
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const stone = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.14, 0.18, 2, 0.04), stoneMat);
    stone.position.set(Math.cos(ang) * 0.44, 0.06, Math.sin(ang) * 0.44);
    stone.rotation.y = ang + rng() * 0.4;
    stone.castShadow = true;
    stone.receiveShadow = true;
    group.add(stone);
  }

  // Crossed logs
  for (let i = 0; i < 4; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.68, 8), logMat);
    log.position.y = 0.12;
    log.rotation.z = Math.PI / 2 - 0.32;
    log.rotation.y = (i / 4) * Math.PI * 2;
    log.castShadow = true;
    group.add(log);
  }

  // Emissive flame tongues (bloomable!)
  const flameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff8c2b').multiplyScalar(2.2) });
  const coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe47a').multiplyScalar(2.6) });

  const flames = new THREE.Group();
  flames.name = 'campfire_flames';
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.14 - i * 0.02, 0.48 - i * 0.05, 7), i % 2 === 0 ? flameMat : coreMat);
    f.position.set((rng() - 0.5) * 0.14, 0.28 + i * 0.04, (rng() - 0.5) * 0.14);
    flames.add(f);
  }
  group.add(flames);
  return group;
}

/**
 * Torch post with iron bracket and glowing flame.
 */
export function buildTorchPost({ height = 2.0 } = {}) {
  const group = new THREE.Group();
  const woodMat = getPaintedMaterial({ baseColor: '#593b25', pattern: 'wood-planks', seed: 301 });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, height, 10), woodMat);
  post.position.y = height * 0.5;
  post.castShadow = true;
  group.add(post);

  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.06, 0.16, 10),
    new THREE.MeshStandardMaterial({ color: '#272a32', metalness: 0.0, roughness: 0.92 })
  );
  cup.position.y = height + 0.04;
  group.add(cup);

  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.1, 0.32, 8),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff9d3b').multiplyScalar(2.4) })
  );
  flame.position.y = height + 0.24;
  flame.name = 'torch_flame';
  group.add(flame);

  return group;
}

/**
 * 1788 Military Canvas A-Frame Tent (composite multi-part group).
 */
export function buildMilitaryTent({ color = '#c4bba5', accent = '#8f302c', scale = 1 } = {}) {
  const group = new THREE.Group();
  const tentMat = getPaintedMaterial({ baseColor: color, accentColor: accent, pattern: 'tent-canvas', seed: 505, roughness: 0.92, metalness: 0.0 });
  const poleMat = getPaintedMaterial({ baseColor: '#5c3c24', pattern: 'wood-planks', seed: 506, roughness: 0.92, metalness: 0.0 });

  const shape = new THREE.Shape();
  shape.moveTo(-1.15, 0);
  shape.lineTo(1.15, 0);
  shape.lineTo(0, 1.65);
  shape.closePath();

  const tentGeo = new THREE.ExtrudeGeometry(shape, { depth: 2.4, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 });
  tentGeo.translate(0, 0, -1.2);
  const tentBody = new THREE.Mesh(tentGeo, tentMat);
  tentBody.castShadow = true;
  tentBody.receiveShadow = true;
  group.add(tentBody);

  // Dark interior entrance flap
  const flap = new THREE.Mesh(
    new THREE.ConeGeometry(0.48, 1.15, 3),
    new THREE.MeshStandardMaterial({ color: '#17151a', roughness: 0.95, metalness: 0.0 })
  );
  flap.rotation.y = Math.PI;
  flap.position.set(0, 0.58, 1.22);
  group.add(flap);

  // Ridge pole + finials
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.75, 8), poleMat);
  pole.rotation.x = Math.PI / 2;
  pole.position.y = 1.65;
  group.add(pole);

  // Pennant flag on top
  const flag = new THREE.Mesh(
    new THREE.PlaneGeometry(0.36, 0.2),
    new THREE.MeshStandardMaterial({ color: accent, side: THREE.DoubleSide, roughness: 0.92, metalness: 0.0 })
  );
  flag.position.set(0.18, 1.85, 1.22);
  group.add(flag);

  group.scale.setScalar(scale);
  return group;
}

/**
 * 1788 Wooden Supply Wagon with spoked wheels.
 */
export function buildSupplyWagon({ outlined = true } = {}) {
  const group = new THREE.Group();
  const woodMat = getPaintedMaterial({ baseColor: '#7a4d2c', accentColor: '#4e2f19', pattern: 'wood-planks', seed: 601, roughness: 0.92, metalness: 0.0 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#272b33', metalness: 0.0, roughness: 0.92 });

  // Bed
  const bed = new THREE.Mesh(new RoundedBoxGeometry(1.4, 0.45, 2.3, 2, 0.04), woodMat);
  bed.position.y = 0.68;
  bed.castShadow = true;
  bed.receiveShadow = true;
  if (outlined) addSelectiveInkOutline(bed, 1.022, 0x11131a);
  group.add(bed);

  // 4 Spoked Wheels
  for (const [wx, wz] of [[-0.78, 0.72], [0.78, 0.72], [-0.78, -0.72], [0.78, -0.72]]) {
    const wheel = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.045, 8, 18), woodMat);
    rim.rotation.y = Math.PI / 2;
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.40, 0.02, 6, 18), ironMat);
    tire.rotation.y = Math.PI / 2;
    wheel.add(rim, tire);
    for (let s = 0; s < 4; s++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.72, 6), woodMat);
      spoke.rotation.x = (s / 4) * Math.PI;
      wheel.add(spoke);
    }
    wheel.position.set(wx, 0.42, wz);
    wheel.castShadow = true;
    group.add(wheel);
  }

  return group;
}

/**
 * Hero Story Prop: 1788 Field Cannon on wooden carriage with selective ink outline.
 */
export function buildFieldCannon({ outlined = true } = {}) {
  const group = new THREE.Group();
  const brassMat = new THREE.MeshStandardMaterial({ color: '#a88332', metalness: 0.0, roughness: 0.90 });
  const woodMat = getPaintedMaterial({ baseColor: '#694126', pattern: 'wood-planks', seed: 707, roughness: 0.92, metalness: 0.0 });

  // Carriage trail
  const trail = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.22, 1.6, 2, 0.03), woodMat);
  trail.position.set(0, 0.42, -0.35);
  trail.rotation.x = 0.16;
  trail.castShadow = true;
  group.add(trail);

  // Barrel (Lathe)
  const pts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.16, 0.04),
    new THREE.Vector2(0.14, 0.75),
    new THREE.Vector2(0.11, 1.35),
    new THREE.Vector2(0.14, 1.48),
    new THREE.Vector2(0.06, 1.48),
  ];
  const barrel = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), brassMat);
  barrel.rotation.x = Math.PI / 2 - 0.12;
  barrel.position.set(0, 0.64, -0.25);
  barrel.castShadow = true;
  if (outlined) addSelectiveInkOutline(barrel, 1.028, 0x11131a);
  group.add(barrel);

  // Wheels
  for (const wx of [-0.46, 0.46]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 8, 18), woodMat);
    rim.rotation.y = Math.PI / 2;
    rim.position.set(wx, 0.45, 0.18);
    rim.castShadow = true;
    group.add(rim);
  }
  return group;
}

/**
 * Rounded Wooden Crate
 */
export function buildCrate(size = 0.58, seed = 88) {
  const mat = getPaintedMaterial({ baseColor: '#8d5f37', accentColor: '#5c3a1e', pattern: 'wood-planks', seed });
  const crate = new THREE.Mesh(new RoundedBoxGeometry(size, size, size, 2, size * 0.06), mat);
  crate.position.y = size * 0.5;
  crate.castShadow = true;
  crate.receiveShadow = true;
  return crate;
}

/**
 * Stylized Painted Autumn / Pine Tree (3-5 part composite, bottom-center grounded)
 */
export function buildStylizedTree({ height = 3.2, foliageColor = '#2a3b2e', seed = 91 } = {}) {
  const group = new THREE.Group();
  const trunkMat = getPaintedMaterial({ baseColor: '#4a3222', pattern: 'wood-planks', seed });
  const leafMat = getPaintedMaterial({ baseColor: foliageColor, pattern: 'brush', seed: seed + 5, roughness: 0.88 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.18, height * 0.42, 8), trunkMat);
  trunk.position.y = height * 0.21;
  trunk.castShadow = true;
  group.add(trunk);

  for (let i = 0; i < 3; i++) {
    const r = (0.85 - i * 0.2) * (height * 0.34);
    const h = height * 0.34;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), leafMat);
    cone.position.y = height * 0.42 + i * (h * 0.52);
    cone.castShadow = true;
    group.add(cone);
  }
  return group;
}
