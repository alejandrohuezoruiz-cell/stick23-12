import * as THREE from 'three';
import { getPaintedMaterial, addSelectiveInkOutline } from '../materials/painted.js';
import { mulberry32 } from '../timeline.js';

function createSunsetSkyTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 1024);
  g.addColorStop(0, '#5a62a8');
  g.addColorStop(0.28, '#c77c6e');
  g.addColorStop(0.54, '#f2ab61');
  g.addColorStop(0.75, '#f7d288');
  g.addColorStop(1, '#e8b974');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 1024);

  // Soft warm sunset cloud bands
  const rng = mulberry32(5521);
  for (let i = 0; i < 36; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 224, 168, 0.25)' : 'rgba(220, 118, 92, 0.16)';
    ctx.beginPath();
    ctx.ellipse(rng() * 512, 220 + rng() * 420, 55 + rng() * 110, 12 + rng() * 20, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Giant prehistoric tree branch towering WAY above a sunlit sunset jungle canopy (`ancientTree`):
 * - Hero branch top surface sits cleanly at y = 0.0 so `ancestro` sleeps directly on top
 * - Massive gnarled trunk on the left
 * - Vast layered jungle canopy far below (y = -11 to -16) to sell dizzying height!
 */
export function buildAncientTree() {
  const group = new THREE.Group();
  group.name = 'set_ancientTree';

  // Golden sunset sky dome
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(52, 28, 18),
    new THREE.MeshBasicMaterial({ map: createSunsetSkyTexture(), side: THREE.BackSide, depthWrite: false })
  );
  group.add(skyDome);

  // Warm low sun disc
  const sunGlow = new THREE.Mesh(
    new THREE.CircleGeometry(6.5, 28),
    new THREE.MeshBasicMaterial({ color: '#ffe5a3', transparent: true, opacity: 0.35, depthWrite: false })
  );
  sunGlow.position.set(6.5, 1.5, -34);
  group.add(sunGlow);
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(2.6, 28),
    new THREE.MeshBasicMaterial({ color: '#fff3c4' })
  );
  sun.position.set(6.5, 1.5, -33.5);
  group.add(sun);

  // Bark & foliage painted matte materials (roughness 0.92, metalness 0.0)
  const barkMat = getPaintedMaterial({
    baseColor: '#694328',
    accentColor: '#422817',
    pattern: 'wood-planks',
    repeat: [3, 2],
    seed: 5530,
    roughness: 0.92,
    metalness: 0.0,
  });
  const leafDark = getPaintedMaterial({
    baseColor: '#2d5c3e',
    accentColor: '#1f422b',
    pattern: 'brush',
    seed: 5531,
    roughness: 0.92,
    metalness: 0.0,
    inkLines: false,
  });
  const leafWarm = getPaintedMaterial({
    baseColor: '#508242',
    accentColor: '#366131',
    pattern: 'brush',
    seed: 5532,
    roughness: 0.92,
    metalness: 0.0,
    inkLines: false,
  });

  // --- MASSIVE MAIN TRUNK (far left, towering high & dropping into abyss) ---
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 2.25, 30, 14), barkMat);
  trunk.position.set(-3.6, -2.5, -0.8);
  trunk.rotation.z = -0.05;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  addSelectiveInkOutline(trunk, 1.02, 0x11131a);
  group.add(trunk);

  // --- HERO GIANT BRANCH (`hero_branch`) top surface at y ≈ 0.0 ---
  const branchGroup = new THREE.Group();
  branchGroup.name = 'hero_branch';
  const branchCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-3.3, -0.52, -0.4),
    new THREE.Vector3(-1.2, -0.46, 0.0),
    new THREE.Vector3(0.8, -0.52, 0.05),
    new THREE.Vector3(2.8, -0.62, -0.15),
    new THREE.Vector3(4.6, -0.48, -0.4),
  ]);
  const branchGeo = new THREE.TubeGeometry(branchCurve, 26, 0.52, 12, false);
  const branchMesh = new THREE.Mesh(branchGeo, barkMat);
  branchMesh.castShadow = true;
  branchMesh.receiveShadow = true;
  addSelectiveInkOutline(branchMesh, 1.028, 0x11131a);
  branchGroup.add(branchMesh);

  // Moss cushion strip along top of branch for visual warmth
  const mossMat = getPaintedMaterial({ baseColor: '#6b9444', accentColor: '#4c7031', pattern: 'brush', seed: 5535, roughness: 0.92, metalness: 0.0, inkLines: false });
  for (let i = 0; i < 6; i++) {
    const moss = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), mossMat);
    moss.scale.set(1.5, 0.25, 0.85);
    moss.position.set(-1.8 + i * 0.92, -0.04, 0.0);
    moss.receiveShadow = true;
    branchGroup.add(moss);
  }

  // Secondary twig shooting right-up with warm sunset leaf cluster
  const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.22, 2.2, 8), barkMat);
  twig.position.set(3.2, 0.35, -0.35);
  twig.rotation.z = -0.65;
  branchGroup.add(twig);

  group.add(branchGroup);

  // Canopy leaf clusters overhead framing top corners (never blocking hero!)
  const swayGroup = new THREE.Group();
  swayGroup.name = 'branch_foliage_sway';
  const rng = mulberry32(5544);
  for (const [lx, ly, lz, sc] of [
    [-2.4, 3.3, -1.2, 1.4],
    [-0.9, 3.8, -1.6, 1.2],
    [2.8, 3.2, -1.3, 1.35],
    [4.1, 1.1, -0.6, 1.2],
  ]) {
    for (let j = 0; j < 4; j++) {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry((0.72 + rng() * 0.35) * sc, 10, 8),
        j % 2 === 0 ? leafWarm : leafDark
      );
      puff.scale.set(1.3, 0.72, 0.9);
      puff.position.set(lx + (rng() - 0.5) * 1.4, ly + (rng() - 0.5) * 0.7, lz + (rng() - 0.5) * 0.8);
      swayGroup.add(puff);
    }
  }
  group.add(swayGroup);

  // --- VAST DISTANT JUNGLE CANOPY WAY BELOW (y = -11 .. -16) ---
  const canopyBase = new THREE.Mesh(
    new THREE.CircleGeometry(46, 28),
    new THREE.MeshStandardMaterial({ color: '#3b6138', roughness: 0.92, metalness: 0.0 })
  );
  canopyBase.rotation.x = -Math.PI / 2;
  canopyBase.position.y = -13.5;
  group.add(canopyBase);

  for (let i = 0; i < 65; i++) {
    const ang = rng() * Math.PI * 2;
    const dist = 4 + rng() * 28;
    const r = 1.6 + rng() * 2.8;
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(r, 9, 7),
      i % 3 === 0 ? leafWarm : leafDark
    );
    crown.scale.set(1.25, 0.65, 1.15);
    crown.position.set(Math.cos(ang) * dist, -12.6 + rng() * 2.2, Math.sin(ang) * dist - 4);
    group.add(crown);
  }

  // Warm atmospheric mist ring separating tree branch from deep ground below
  const mistRing = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.MeshBasicMaterial({ color: '#f2c483', transparent: true, opacity: 0.18, depthWrite: false })
  );
  mistRing.rotation.x = -Math.PI / 2;
  mistRing.position.y = -7.5;
  group.add(mistRing);

  return group;
}
