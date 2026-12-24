import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { getPaintedMaterial, addSelectiveInkOutline } from '../materials/painted.js';
import { mulberry32 } from '../timeline.js';

function createSapphireSkyTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 1024);
  g.addColorStop(0, '#101b3d');
  g.addColorStop(0.38, '#1e3e8a');
  g.addColorStop(0.72, '#3563c4');
  g.addColorStop(1, '#588cf0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 1024);

  // Soft swirling dream brush streaks
  const rng = mulberry32(4411);
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 180, 255, 0.08)' : 'rgba(255, 240, 190, 0.05)';
    ctx.beginPath();
    ctx.ellipse(rng() * 512, rng() * 1024, 40 + rng() * 90, 8 + rng() * 18, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dream stars
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = `rgba(255, 248, 214, ${0.45 + rng() * 0.5})`;
    ctx.beginPath();
    ctx.arc(rng() * 512, rng() * 680, 1.5 + rng() * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildFluffyCloud(seed = 1, scale = 1) {
  const rng = mulberry32(seed);
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: seed % 2 === 0 ? '#eef4ff' : '#dce8ff',
    emissive: '#385aa6',
    emissiveIntensity: 0.14,
    roughness: 0.92,
    metalness: 0.0,
  });
  const count = 4 + (seed % 3);
  for (let i = 0; i < count; i++) {
    const r = (0.45 + rng() * 0.42) * scale;
    const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
    puff.scale.set(1.25, 0.68, 0.85);
    puff.position.set((i - count * 0.5) * 0.52 * scale, (rng() - 0.5) * 0.25 * scale, (rng() - 0.5) * 0.28 * scale);
    g.add(puff);
  }
  return g;
}

/**
 * Bright surreal sapphire-blue Dream Void (`dreamVoid`):
 * - ZERO pure black! Vibrant #101b3d -> #588cf0 gradient sky dome
 * - Glowing moon high above
 * - Animated rushing white clouds & vertical wind speed streaks rising past the falling hero
 * - Tumbling wooden bed receding far above
 */
export function buildDreamVoid() {
  const group = new THREE.Group();
  group.name = 'set_dreamVoid';

  // Huge illuminated sky dome
  const skyGeo = new THREE.SphereGeometry(40, 28, 20);
  const skyMat = new THREE.MeshBasicMaterial({
    map: createSapphireSkyTexture(),
    side: THREE.BackSide,
    depthWrite: false,
  });
  group.add(new THREE.Mesh(skyGeo, skyMat));

  // Luminous full moon
  const moonHalo = new THREE.Mesh(
    new THREE.CircleGeometry(4.2, 28),
    new THREE.MeshBasicMaterial({ color: '#c4dcff', transparent: true, opacity: 0.22, depthWrite: false })
  );
  moonHalo.position.set(1.8, 7.6, -18);
  group.add(moonHalo);

  const moon = new THREE.Mesh(
    new THREE.CircleGeometry(1.9, 28),
    new THREE.MeshBasicMaterial({ color: '#fff3c4' })
  );
  moon.position.set(1.8, 7.6, -17.8);
  group.add(moon);

  // Tumbling vanished bed far above so Part 1.2 reads unmistakably!
  const bed = new THREE.Group();
  bed.name = 'tumbling_bed';
  const woodMat = getPaintedMaterial({ baseColor: '#8f5f36', accentColor: '#5c3a1d', pattern: 'wood-planks', seed: 4420, roughness: 0.92, metalness: 0.0 });
  const frame = new THREE.Mesh(new RoundedBoxGeometry(2.1, 0.36, 2.5, 2, 0.05), woodMat);
  const blanket = new THREE.Mesh(
    new RoundedBoxGeometry(1.95, 0.24, 1.7, 2, 0.08),
    new THREE.MeshStandardMaterial({ color: '#5c93d9', roughness: 0.92, metalness: 0.0 })
  );
  blanket.position.set(0, 0.22, 0.22);
  const pillow = new THREE.Mesh(
    new RoundedBoxGeometry(1.3, 0.22, 0.54, 2, 0.08),
    new THREE.MeshStandardMaterial({ color: '#f5f2e9', roughness: 0.92, metalness: 0.0 })
  );
  pillow.position.set(0, 0.25, -0.82);
  addSelectiveInkOutline(frame, 1.024, 0x11131a);
  bed.add(frame, blanket, pillow);
  bed.position.set(-0.35, 3.8, -1.8);
  bed.rotation.set(0.55, 0.2, 0.38);
  group.add(bed);

  // Fast-rising cloud canyon STRICTLY on flanks & behind hero (NEVER crossing in front of lens!)
  const cloudsGroup = new THREE.Group();
  cloudsGroup.name = 'clouds_group';
  const rng = mulberry32(4499);
  for (let i = 0; i < 24; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const isBack = i % 3 === 0;
    const cx = isBack ? (rng() - 0.5) * 9.0 : side * (3.6 + rng() * 3.8);
    const cz = isBack ? -4.5 - rng() * 5.0 : -1.8 - rng() * 4.5;
    const c = buildFluffyCloud(4500 + i, 0.78 + rng() * 0.65);
    c.position.set(cx, -12 + (i / 24) * 26, cz);
    c.userData._baseCloudY = c.position.y;
    cloudsGroup.add(c);
  }
  group.add(cloudsGroup);

  // Shooting stars streaking diagonally across the sapphire backdrop
  const starsGroup = new THREE.Group();
  starsGroup.name = 'shooting_stars_group';
  const starMat = new THREE.MeshBasicMaterial({
    color: '#fff6c4',
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (let i = 0; i < 12; i++) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 2.2 + rng() * 1.4), starMat);
    s.position.set(-7 + rng() * 14, -6 + rng() * 14, -6.5 - rng() * 8.0);
    s.rotation.z = 0.55;
    s.userData._baseX = s.position.x;
    s.userData._baseY = s.position.y;
    s.userData._speed = 8 + rng() * 7;
    starsGroup.add(s);
  }
  group.add(starsGroup);

  // High-speed vertical wind lines (`wind_lines_group`) framing flanks & behind hero
  const windGroup = new THREE.Group();
  windGroup.name = 'wind_lines_group';
  const streakMat = new THREE.MeshBasicMaterial({
    color: '#dff0ff',
    transparent: true,
    opacity: 0.68,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (let i = 0; i < 58; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const isBack = i % 4 === 0;
    const wx = isBack ? (rng() - 0.5) * 6.0 : side * (1.85 + rng() * 3.8);
    const wz = isBack ? -2.2 - rng() * 3.0 : -0.6 - rng() * 2.8;
    const h = 1.4 + rng() * 2.4;
    const streak = new THREE.Mesh(new THREE.PlaneGeometry(0.036 + rng() * 0.025, h), streakMat);
    streak.position.set(wx, -10 + rng() * 22, wz);
    streak.userData._baseWindY = streak.position.y;
    streak.userData._windSpeed = 16 + rng() * 12;
    windGroup.add(streak);
  }
  group.add(windGroup);

  return group;
}
