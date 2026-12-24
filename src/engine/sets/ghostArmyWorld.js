import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { getPaintedMaterial, addSelectiveInkOutline } from '../materials/painted.js';
import { mulberry32 } from '../timeline.js';

/**
 * Helper to create a painted 2D star decal texture (for Allied tanks & decoy planes).
 */
function makeStarDecalTexture(color = '#f4f0e4', bg = null) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (bg) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 256);
  }
  ctx.save();
  ctx.translate(128, 128);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 86 : 36;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Helper to build a stylized painted tree (matte roughness 0.92).
 */
function buildTree(rng, scale = 1.0) {
  const g = new THREE.Group();
  const trunkMat = getPaintedMaterial({
    baseColor: '#5c402b',
    accentColor: '#3d291a',
    pattern: 'wood-planks',
    seed: Math.floor(rng() * 1000) + 50,
    roughness: 0.92,
    metalness: 0.0,
    size: 512,
  });
  const leafPalette = ['#426334', '#4d7339', '#38572c', '#5b7c3c'];
  const leafColor = leafPalette[Math.floor(rng() * leafPalette.length)];
  const leafMat = getPaintedMaterial({
    baseColor: leafColor,
    pattern: 'brush',
    seed: Math.floor(rng() * 1000) + 200,
    roughness: 0.92,
    metalness: 0.0,
    size: 256,
    inkLines: false,
  });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.9, 7), trunkMat);
  trunk.position.y = 0.95;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.35, 2.4, 8), leafMat);
  c1.position.y = 2.6;
  c1.castShadow = true;
  g.add(c1);

  const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.0, 2.0, 8), leafMat);
  c2.position.y = 3.7;
  c2.castShadow = true;
  g.add(c2);

  g.scale.setScalar(scale * (0.85 + rng() * 0.35));
  return g;
}

/**
 * Inflatable Sherman-style rubber tank.
 * Outer shell meshes turn translucent holographic blue (#2da9ff) when xray: true,
 * revealing the hollow air interior (cyan air ribs + yellow air hose + pump core)!
 */
function buildInflatableTank(name, { seed = 101, outlined = true } = {}) {
  const group = new THREE.Group();
  group.name = name;

  const rubberMat = getPaintedMaterial({
    baseColor: '#4a543c',
    accentColor: '#363f2c',
    pattern: 'tent-canvas',
    seed,
    roughness: 0.92,
    metalness: 0.0,
    size: 512,
    inkLines: false,
  });
  const trackMat = new THREE.MeshStandardMaterial({ color: '#26292e', roughness: 0.92, metalness: 0.0 });
  const starTex = makeStarDecalTexture('#ede7d5');

  // --- OUTER INFLATABLE SHELL (turns X-ray blue in xray mode) ---
  const hull = new THREE.Mesh(new RoundedBoxGeometry(2.55, 0.92, 4.1, 4, 0.24), rubberMat);
  hull.position.y = 0.78;
  hull.castShadow = true;
  hull.receiveShadow = true;
  hull.name = 'rubber_hull';
  if (outlined) addSelectiveInkOutline(hull, 1.022, 0x11131a);
  group.add(hull);

  // Left & right puffy track skirts
  for (const side of [-1, 1]) {
    const skirt = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.64, 4.35, 3, 0.18), trackMat);
    skirt.position.set(side * 1.18, 0.42, 0);
    skirt.castShadow = true;
    skirt.receiveShadow = true;
    skirt.name = side < 0 ? 'track_left' : 'track_right';
    group.add(skirt);

    // 4 rubber road wheels per side
    for (let i = 0; i < 4; i++) {
      const wz = -1.38 + i * 0.92;
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.24, 12), trackMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(side * 1.38, 0.29, wz);
      wheel.name = `wheel_${side < 0 ? 'l' : 'r'}${i + 1}`;
      group.add(wheel);
    }
  }

  // Puffy rubber turret
  const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.04, 0.78, 12), rubberMat);
  turret.position.set(0, 1.56, -0.15);
  turret.castShadow = true;
  turret.name = 'rubber_turret';
  if (outlined) addSelectiveInkOutline(turret, 1.024, 0x11131a);
  group.add(turret);

  // Inflatable hatch dome
  const hatch = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), rubberMat);
  hatch.scale.set(1, 0.55, 1);
  hatch.position.set(0.24, 1.97, -0.2);
  hatch.name = 'rubber_hatch';
  group.add(hatch);

  // Rubber cannon barrel (pointing +Z)
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.13, 2.35, 10), rubberMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 1.58, 1.48);
  barrel.castShadow = true;
  barrel.name = 'rubber_barrel';
  if (outlined) addSelectiveInkOutline(barrel, 1.03, 0x11131a);
  group.add(barrel);

  // Allied white star decals on both sides of hull
  const starMat = new THREE.MeshBasicMaterial({ map: starTex, transparent: true, depthWrite: false });
  for (const side of [-1, 1]) {
    const star = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.68), starMat);
    star.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    star.position.set(side * 1.29, 0.88, 0.25);
    star.name = 'star_decal';
    group.add(star);
  }

  // --- INTERNAL HOLLOW AIR MECHANISM (stays SOLID & glowing when xray: true!) ---
  const airCoreMat = new THREE.MeshStandardMaterial({
    color: '#9ee9ff',
    emissive: '#38cfff',
    emissiveIntensity: 0.75,
    roughness: 0.4,
    metalness: 0.0,
  });
  const valveMat = new THREE.MeshStandardMaterial({
    color: '#ffd84a',
    emissive: '#d19800',
    emissiveIntensity: 0.55,
    roughness: 0.5,
    metalness: 0.1,
  });

  // Hollow rib rings inside showing it's just air chamber ribs!
  for (const rz of [-1.1, 0.0, 1.1]) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 8, 16), airCoreMat);
    rib.position.set(0, 0.82, rz);
    rib.name = `internal_air_rib_${rz}`;
    rib.userData.isInternal = true;
    group.add(rib);
  }

  // Bright yellow air pump valve & hose nozzle sitting alone inside empty shell
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.42, 10), valveMat);
  nozzle.position.set(0, 0.52, -0.35);
  nozzle.name = 'internal_air_valve';
  nozzle.userData.isInternal = true;
  group.add(nozzle);

  const hose = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.65, 8), valveMat);
  hose.rotation.x = Math.PI / 2;
  hose.position.set(0, 0.45, 0.42);
  hose.name = 'internal_air_hose';
  hose.userData.isInternal = true;
  group.add(hose);

  // Subtle glowing air bubbles floating inside empty tank
  for (const [bx, by, bz] of [[-0.4, 0.92, 0.65], [0.42, 0.88, -0.55], [0.0, 1.56, -0.15]]) {
    const bubble = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), airCoreMat);
    bubble.position.set(bx, by, bz);
    bubble.name = 'internal_air_bubble';
    bubble.userData.isInternal = true;
    group.add(bubble);
  }

  return group;
}

/**
 * Heavy real German Panzer tank (matte dark steel grey, wheels named for spinWheels).
 */
function buildPanzerTank(name, { seed = 301 } = {}) {
  const group = new THREE.Group();
  group.name = name;

  const steelMat = getPaintedMaterial({
    baseColor: '#5c626d',
    accentColor: '#3d424a',
    pattern: 'metal-panels',
    seed,
    roughness: 0.92,
    metalness: 0.0,
    size: 512,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#2b2e35', roughness: 0.92, metalness: 0.0 });
  const crossMat = new THREE.MeshBasicMaterial({ color: '#f0eee8' });

  const hull = new THREE.Mesh(new RoundedBoxGeometry(2.6, 0.85, 4.4, 2, 0.06), steelMat);
  hull.position.y = 0.78;
  hull.castShadow = true;
  hull.receiveShadow = true;
  addSelectiveInkOutline(hull, 1.022, 0x11131a);
  group.add(hull);

  // Glacis front armor plate
  const glacis = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.5, 0.9), steelMat);
  glacis.position.set(0, 0.7, 2.2);
  glacis.rotation.x = 0.55;
  group.add(glacis);

  // Side tracks + 4 road wheels each side (axis X when moving along Z!)
  for (const side of [-1, 1]) {
    const tread = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 4.6), darkMat);
    tread.position.set(side * 1.24, 0.36, 0);
    tread.castShadow = true;
    group.add(tread);

    for (let i = 0; i < 4; i++) {
      const wz = -1.5 + i * 1.0;
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12), steelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(side * 1.44, 0.32, wz);
      wheel.name = `wheel_${side < 0 ? 'l' : 'r'}${i + 1}`;
      group.add(wheel);

      const hub = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.14, 0.42), darkMat);
      hub.position.set(0, 0, 0);
      wheel.add(hub);
    }
  }

  // Angular armored turret
  const turret = new THREE.Mesh(new RoundedBoxGeometry(1.72, 0.74, 2.0, 2, 0.06), steelMat);
  turret.position.set(0, 1.56, -0.1);
  turret.castShadow = true;
  addSelectiveInkOutline(turret, 1.024, 0x11131a);
  group.add(turret);

  // Long steel barrel
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 2.85, 10), darkMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 1.56, 2.1);
  barrel.castShadow = true;
  group.add(barrel);

  // Painted white Balkenkreuz silhouette bars on turret flanks
  for (const side of [-1, 1]) {
    const barH = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.09), crossMat);
    barH.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    barH.position.set(side * 0.87, 1.56, -0.1);
    const barV = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.42), crossMat);
    barV.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    barV.position.set(side * 0.87, 1.56, -0.1);
    group.add(barH, barV);
  }

  return group;
}

/**
 * Painted wooden decoy airplane for Zone A.
 */
function buildWoodenDecoyPlane(name, seed = 401) {
  const g = new THREE.Group();
  g.name = name;
  const woodMat = getPaintedMaterial({
    baseColor: '#a88354',
    accentColor: '#755632',
    pattern: 'wood-planks',
    seed,
    roughness: 0.92,
    metalness: 0.0,
    size: 512,
  });
  const oliveMat = getPaintedMaterial({
    baseColor: '#5d6b47',
    pattern: 'brush',
    seed: seed + 1,
    roughness: 0.92,
    metalness: 0.0,
    size: 256,
    inkLines: false,
  });

  // Fuselage box
  const fuse = new THREE.Mesh(new RoundedBoxGeometry(0.75, 0.82, 4.6, 2, 0.05), woodMat);
  fuse.position.y = 0.85;
  fuse.castShadow = true;
  addSelectiveInkOutline(fuse, 1.022, 0x11131a);
  g.add(fuse);

  // Flat plywood wings
  const wings = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.14, 1.35), oliveMat);
  wings.position.set(0, 0.82, 0.35);
  wings.castShadow = true;
  g.add(wings);

  // Tail fin & stabilizer
  const tailV = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 0.95), woodMat);
  tailV.position.set(0, 1.4, -1.9);
  g.add(tailV);
  const tailH = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.72), oliveMat);
  tailH.position.set(0, 1.02, -1.95);
  g.add(tailH);

  // Painted RAF roundels on wings
  const blueMat = new THREE.MeshBasicMaterial({ color: '#2b4d8a' });
  const redMat = new THREE.MeshBasicMaterial({ color: '#b8322a' });
  for (const sx of [-2.2, 2.2]) {
    const r1 = new THREE.Mesh(new THREE.CircleGeometry(0.42, 16), blueMat);
    r1.rotation.x = -Math.PI / 2;
    r1.position.set(sx, 0.90, 0.35);
    const r2 = new THREE.Mesh(new THREE.CircleGeometry(0.2, 14), redMat);
    r2.rotation.x = -Math.PI / 2;
    r2.position.set(sx, 0.91, 0.35);
    g.add(r1, r2);
  }

  // Wooden strut supports holding fuselage off ground
  for (const [sx, sz] of [[-0.6, 1.1], [0.6, 1.1], [0, -1.7]]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.65, 0.12), woodMat);
    strut.position.set(sx, 0.32, sz);
    g.add(strut);
  }

  // Flat painted propeller
  const prop = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.16, 0.08), new THREE.MeshStandardMaterial({ color: '#33281d', roughness: 0.92 }));
  prop.position.set(0, 0.85, 2.38);
  g.add(prop);

  return g;
}

/**
 * Sound deception truck with giant vibrating loudspeaker horns.
 */
function buildSoundTruck(name = 'soundTruck') {
  const g = new THREE.Group();
  g.name = name;

  const oliveMat = getPaintedMaterial({ baseColor: '#566142', pattern: 'metal-panels', seed: 501, roughness: 0.92, metalness: 0.0, size: 512 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#24272e', roughness: 0.92, metalness: 0.0 });
  const hornMat = getPaintedMaterial({ baseColor: '#9c927d', pattern: 'brush', seed: 502, roughness: 0.88, metalness: 0.0, size: 256, inkLines: false });

  // Chassis bed
  const bed = new THREE.Mesh(new RoundedBoxGeometry(2.05, 0.55, 4.1, 2, 0.05), oliveMat);
  bed.position.y = 0.72;
  bed.castShadow = true;
  bed.receiveShadow = true;
  addSelectiveInkOutline(bed, 1.022, 0x11131a);
  g.add(bed);

  // Cab
  const cab = new THREE.Mesh(new RoundedBoxGeometry(1.92, 1.28, 1.55, 2, 0.08), oliveMat);
  cab.position.set(0, 1.48, 1.22);
  cab.castShadow = true;
  g.add(cab);

  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.52), new THREE.MeshBasicMaterial({ color: '#26384a' }));
  glass.position.set(0, 1.66, 2.01);
  g.add(glass);

  // Wheels
  for (const [wx, wz, id] of [[-1.08, 1.28, 'fl'], [1.08, 1.28, 'fr'], [-1.08, -1.25, 'rl'], [1.08, -1.25, 'rr']]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 14), darkMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.42, wz);
    w.castShadow = true;
    w.name = `wheel_${id}`;
    g.add(w);
  }

  // Giant twin loudspeaker horns mounted on wooden rack!
  const rack = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.85, 0.45), darkMat);
  rack.position.set(0, 1.42, -0.75);
  g.add(rack);

  for (const [hx, hy, ry] of [[-0.52, 2.15, 0.24], [0.52, 2.15, -0.24], [0, 2.68, 0]]) {
    const hornGroup = new THREE.Group();
    hornGroup.position.set(hx, hy, -0.72);
    hornGroup.rotation.y = ry;
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.14, 0.92, 14, 1, true), hornMat);
    cone.rotation.x = Math.PI / 2;
    cone.position.z = 0.35;
    cone.castShadow = true;
    addSelectiveInkOutline(cone, 1.03, 0x11131a);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.045, 8, 16), darkMat);
    rim.position.z = 0.8;
    const throat = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.28, 10), darkMat);
    throat.rotation.x = Math.PI / 2;
    throat.position.z = -0.14;
    hornGroup.add(cone, rim, throat);
    g.add(hornGroup);
  }

  return g;
}

/**
 * Hand/foot air pump prop sitting next to inflatableTank2.
 */
function buildAirPump(name = 'airPump1') {
  const g = new THREE.Group();
  g.name = name;
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.12, 0.45), new THREE.MeshStandardMaterial({ color: '#3b4048', roughness: 0.92 }));
  base.position.y = 0.06;
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.72, 12), new THREE.MeshStandardMaterial({ color: '#d93c2e', roughness: 0.88 }));
  cyl.position.y = 0.44;
  cyl.castShadow = true;
  addSelectiveInkOutline(cyl, 1.04, 0x11131a);
  const plunger = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.45, 8), new THREE.MeshStandardMaterial({ color: '#b0b8c4', roughness: 0.85 }));
  plunger.position.y = 0.92;
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.09, 0.09), new THREE.MeshStandardMaterial({ color: '#5c3c24', roughness: 0.92 }));
  handle.position.y = 1.12;
  const hose = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 2.3, 8), new THREE.MeshStandardMaterial({ color: '#f2c144', roughness: 0.9 }));
  hose.rotation.x = Math.PI / 2;
  hose.rotation.z = -0.55;
  hose.position.set(-0.72, 0.12, -0.78);
  g.add(base, cyl, plunger, handle, hose);
  return g;
}

/**
 * German aerial spy plane patrolling Zone B.
 */
function buildSpyPlane(name = 'spyPlane') {
  const g = new THREE.Group();
  g.name = name;
  const mat = getPaintedMaterial({ baseColor: '#565c66', pattern: 'metal-panels', seed: 601, roughness: 0.92, metalness: 0.0, size: 512 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#20242c', roughness: 0.92 });
  const crossMat = new THREE.MeshBasicMaterial({ color: '#eceae2' });

  const body = new THREE.Mesh(new RoundedBoxGeometry(0.95, 0.9, 5.2, 3, 0.18), mat);
  body.castShadow = true;
  addSelectiveInkOutline(body, 1.024, 0x11131a);
  g.add(body);

  const wings = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.16, 1.5), mat);
  wings.position.set(0, 0.05, 0.35);
  wings.castShadow = true;
  g.add(wings);

  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), new THREE.MeshStandardMaterial({ color: '#2d4660', roughness: 0.35 }));
  cockpit.scale.set(0.9, 0.72, 1.4);
  cockpit.position.set(0, 0.56, 0.25);
  g.add(cockpit);

  const tailV = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.35, 1.0), mat);
  tailV.position.set(0, 0.78, -2.1);
  g.add(tailV);
  const tailH = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.78), mat);
  tailH.position.set(0, 0.25, -2.15);
  g.add(tailH);

  // Belly reconnaissance camera lens!
  const camPod = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.35, 12), darkMat);
  camPod.position.set(0, -0.52, -0.2);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.18, 12), new THREE.MeshBasicMaterial({ color: '#9ee9ff' }));
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0, -0.71, -0.2);
  g.add(camPod, lens);

  // Cross markings on underside of wings
  for (const sx of [-2.8, 2.8]) {
    const ch = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.16), crossMat);
    ch.rotation.x = Math.PI / 2;
    ch.position.set(sx, -0.04, 0.35);
    const cv = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.65), crossMat);
    cv.rotation.x = Math.PI / 2;
    cv.position.set(sx, -0.04, 0.35);
    g.add(ch, cv);
  }

  // Spinning nose propeller
  const prop = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.18, 0.08), darkMat);
  prop.position.set(0, 0, 2.66);
  prop.name = 'wheel_prop';
  g.add(prop);

  return g;
}

/**
 * Coastal artillery cannon for Zone D (Normandy beach).
 */
function buildCoastalCannon(name) {
  const g = new THREE.Group();
  g.name = name;
  const mat = getPaintedMaterial({ baseColor: '#484d54', pattern: 'metal-panels', seed: 701, roughness: 0.92, metalness: 0.0, size: 256 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 0.48, 12), mat);
  base.position.y = 0.24;
  base.castShadow = true;
  const shield = new THREE.Mesh(new RoundedBoxGeometry(1.65, 1.2, 0.22, 2, 0.04), mat);
  shield.position.set(0, 0.95, 0.35);
  shield.castShadow = true;
  addSelectiveInkOutline(shield, 1.028, 0x11131a);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.19, 3.1, 10), mat);
  barrel.rotation.x = Math.PI / 2 - 0.12;
  barrel.position.set(0, 1.05, 1.65);
  barrel.castShadow = true;
  g.add(base, shield, barrel);
  return g;
}

/**
 * Normandy Higgins landing craft boat.
 */
function buildLandingCraft(name) {
  const g = new THREE.Group();
  g.name = name;
  const mat = getPaintedMaterial({ baseColor: '#6d7569', pattern: 'metal-panels', seed: 801, roughness: 0.92, metalness: 0.0, size: 512 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#3b403a', roughness: 0.92 });
  const hull = new THREE.Mesh(new RoundedBoxGeometry(2.6, 0.85, 5.4, 2, 0.05), mat);
  hull.position.y = 0.42;
  hull.castShadow = true;
  addSelectiveInkOutline(hull, 1.02, 0x11131a);
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.14, 1.45), darkMat);
  ramp.position.set(0, 0.55, -3.1);
  ramp.rotation.x = 0.55;
  g.add(hull, ramp);
  return g;
}

/**
 * Giant continuous 180m x 180m painted 3D diorama world for Operation Fortitude (1944).
 * Connects 4 real zones on the same map with NO signs on sticks:
 *  - Zone A (x:0, z:0): Fake English camp with inflatable tanks, wooden decoy planes, pump & sound truck
 *  - Zone B (x:38, y:18, z:-25): High sky corridor with German spy plane & painted clouds
 *  - Zone C (x:-42, z:-32): German command post with live screenReveal monitor & Panzer column on road
 *  - Zone D (x:0, z:62): Sunny/golden Normandy beach with waves, coastal bunkers, cannons & landing craft
 */
export function buildGhostArmyWorld(opts = {}) {
  const group = new THREE.Group();
  group.name = 'set_ghostArmyWorld';
  const rng = mulberry32(opts.seed || 1944);

  // --- 180m x 180m Painted Terrain ---
  const grassMat = getPaintedMaterial({
    baseColor: '#5c753f',
    accentColor: '#485e31',
    pattern: 'grass-mud',
    repeat: [22, 22],
    seed: 1944,
    roughness: 0.92,
    metalness: 0.0,
    inkLines: false,
    grimeBottom: false,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), grassMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // --- Rolling horizon hills ringing the 180m world ---
  const hillMat = getPaintedMaterial({
    baseColor: '#4e6738',
    accentColor: '#3f542c',
    pattern: 'brush',
    repeat: [4, 2],
    seed: 1945,
    roughness: 0.92,
    metalness: 0.0,
    size: 512,
    inkLines: false,
  });
  for (let i = 0; i < 20; i++) {
    const ang = (i / 20) * Math.PI * 2;
    if (Math.sin(ang) > 0.45) continue; // Keep ocean horizon open south (+Z)
    const dist = 76 + rng() * 14;
    const hill = new THREE.Mesh(
      new THREE.SphereGeometry(14 + rng() * 12, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      hillMat
    );
    hill.scale.set(1.4 + rng() * 0.6, 0.42 + rng() * 0.35, 1.0);
    hill.position.set(Math.cos(ang) * dist, -0.8, Math.sin(ang) * dist);
    group.add(hill);
  }

  // --- Long Asphalt Road (road-asphalt 1024px) connecting Zone A and Zone C ---
  const roadMat = getPaintedMaterial({
    baseColor: '#353842',
    pattern: 'road-asphalt',
    repeat: [1, 14],
    seed: 1946,
    roughness: 0.92,
    metalness: 0.0,
    inkLines: false,
    grimeBottom: false,
  });
  roadMat.polygonOffset = true;
  roadMat.polygonOffsetFactor = -1;
  roadMat.polygonOffsetUnits = -1;

  // Main horizontal road through Zone A (x:-68..40, z:3.0)
  const roadA = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 112), roadMat);
  roadA.rotation.x = -Math.PI / 2;
  roadA.rotation.z = Math.PI / 2;
  roadA.position.set(-14, 0.04, 3.0);
  roadA.receiveShadow = true;
  group.add(roadA);

  // Branch road leading past German Command Post (Zone C) away into the wrong direction!
  const roadC = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 66), roadMat);
  roadC.rotation.x = -Math.PI / 2;
  roadC.rotation.z = Math.PI / 2;
  roadC.position.set(-46, 0.04, -24.5);
  roadC.receiveShadow = true;
  group.add(roadC);

  // Connector north-south road
  const roadLink = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 32), roadMat);
  roadLink.rotation.x = -Math.PI / 2;
  roadLink.position.set(-28, 0.035, -11);
  roadLink.receiveShadow = true;
  group.add(roadLink);

  // =========================================================================
  // ZONE A (x: 0, z: 0): Fake Allied Inflatable Tank Camp
  // =========================================================================
  const tank1 = buildInflatableTank('inflatableTank1', { seed: 101, outlined: true });
  tank1.position.set(0, 0, 0);
  group.add(tank1);

  const tank2 = buildInflatableTank('inflatableTank2', { seed: 102, outlined: true });
  tank2.position.set(-4.8, 0, -2.8);
  tank2.rotation.y = 0.18;
  group.add(tank2);

  const tank3 = buildInflatableTank('inflatableTank3', { seed: 103, outlined: true });
  tank3.position.set(5.4, 0, -3.5);
  tank3.rotation.y = -0.15;
  group.add(tank3);

  const tank4 = buildInflatableTank('inflatableTank4', { seed: 104, outlined: false });
  tank4.position.set(-9.2, 0, -7.2);
  group.add(tank4);

  const tank5 = buildInflatableTank('inflatableTank5', { seed: 105, outlined: false });
  tank5.position.set(9.8, 0, -7.4);
  group.add(tank5);

  const tank6 = buildInflatableTank('inflatableTank6', { seed: 106, outlined: false });
  tank6.position.set(0.4, 0, -9.8);
  group.add(tank6);

  // Air pump next to inflatableTank2
  const pump = buildAirPump('airPump1');
  pump.position.set(-2.3, 0, -1.3);
  group.add(pump);

  // Wooden decoy airplanes
  const dp1 = buildWoodenDecoyPlane('decoyPlane1', 411);
  dp1.position.set(-10.5, 0, -1.2);
  dp1.rotation.y = 0.35;
  group.add(dp1);

  const dp2 = buildWoodenDecoyPlane('decoyPlane2', 412);
  dp2.position.set(11.6, 0, -1.8);
  dp2.rotation.y = -0.45;
  group.add(dp2);

  // Sound deception truck parked right on the road edge
  const soundTruck = buildSoundTruck('soundTruck');
  soundTruck.position.set(6.2, 0, 2.2);
  soundTruck.rotation.y = -Math.PI * 0.48;
  group.add(soundTruck);

  // Painted olive canvas camp tents & crates (no signs!)
  const tentMat = getPaintedMaterial({ baseColor: '#78725a', accentColor: '#5c5743', pattern: 'tent-canvas', seed: 901, roughness: 0.92, metalness: 0.0, size: 512 });
  for (const [tx, tz, ry] of [[-7.2, 5.2, 0.2], [8.5, 5.6, -0.35], [-14.0, -5.0, 0.1]]) {
    const tent = new THREE.Mesh(new THREE.ConeGeometry(2.1, 2.2, 4), tentMat);
    tent.rotation.y = Math.PI / 4 + ry;
    tent.position.set(tx, 1.1, tz);
    tent.castShadow = true;
    tent.receiveShadow = true;
    group.add(tent);
  }

  // Scattered trees around Zone A and roadside
  for (let i = 0; i < 42; i++) {
    const tx = (rng() - 0.5) * 145;
    const tz = (rng() - 0.5) * 105 - 12;
    // Keep clear of Zone A center, road corridors, Zone C command post, and Zone D beach
    if (Math.hypot(tx, tz) < 15.5) continue;
    if (Math.abs(tz - 3.0) < 6.5) continue;
    if (Math.hypot(tx + 42, tz + 28) < 13) continue;
    if (tz > 38) continue;
    const tree = buildTree(rng, 1.0 + rng() * 0.55);
    tree.position.set(tx, 0, tz);
    group.add(tree);
  }

  // =========================================================================
  // ZONE B (x: 38, y: 18, z: -25): High Sky & German Spy Plane
  // =========================================================================
  const spyPlane = buildSpyPlane('spyPlane');
  spyPlane.position.set(38, 18, -25);
  spyPlane.rotation.y = -0.85;
  group.add(spyPlane);

  // Stylized painted clouds distributed across upper sky
  const cloudMat = new THREE.MeshStandardMaterial({ color: '#f2f0eb', roughness: 0.96, metalness: 0.0 });
  for (let i = 0; i < 18; i++) {
    const cg = new THREE.Group();
    const cx = -55 + rng() * 130;
    const cy = 15 + rng() * 12;
    const cz = -55 + rng() * 95;
    const puffs = 3 + Math.floor(rng() * 3);
    for (let p = 0; p < puffs; p++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(2.2 + rng() * 1.8, 10, 8), cloudMat);
      m.position.set((p - puffs * 0.5) * 2.4, rng() * 0.9, (rng() - 0.5) * 1.8);
      m.scale.set(1.2, 0.55, 1.0);
      cg.add(m);
    }
    cg.position.set(cx, cy, cz);
    group.add(cg);
  }

  // =========================================================================
  // ZONE C (x: -42, z: -32): German Command Bunker + screenReveal + Panzers
  // =========================================================================
  const concreteMat = getPaintedMaterial({
    baseColor: '#7a7d80',
    accentColor: '#56595e',
    pattern: 'cinder-blocks',
    seed: 1201,
    repeat: [2, 1],
    roughness: 0.92,
    metalness: 0.0,
    size: 512,
  });
  const commandBack = new THREE.Mesh(new RoundedBoxGeometry(9.6, 4.8, 0.6, 2, 0.08), concreteMat);
  commandBack.position.set(-42, 2.4, -35.2);
  commandBack.castShadow = true;
  commandBack.receiveShadow = true;
  group.add(commandBack);

  const commandRoof = new THREE.Mesh(new RoundedBoxGeometry(10.2, 0.65, 5.2, 2, 0.08), concreteMat);
  commandRoof.position.set(-42, 4.85, -33.0);
  commandRoof.castShadow = true;
  group.add(commandRoof);

  for (const sx of [-46.6, -37.4]) {
    const sideWall = new THREE.Mesh(new RoundedBoxGeometry(0.6, 4.8, 4.6, 2, 0.08), concreteMat);
    sideWall.position.set(sx, 2.4, -33.0);
    group.add(sideWall);
  }

  // Tactical Monitor Frame & Live `screen_target` for screenReveal!
  const bezel = new THREE.Mesh(
    new RoundedBoxGeometry(3.4, 2.25, 0.22, 2, 0.04),
    new THREE.MeshStandardMaterial({ color: '#181c26', roughness: 0.92, metalness: 0.0 })
  );
  bezel.position.set(-42, 2.35, -34.72);
  addSelectiveInkOutline(bezel, 1.02, 0x11131a);
  group.add(bezel);

  const screenTarget = new THREE.Mesh(
    new THREE.PlaneGeometry(3.05, 1.92),
    new THREE.MeshBasicMaterial({ color: '#153a5e' })
  );
  screenTarget.position.set(-42, 2.35, -34.58);
  screenTarget.name = 'screen_target';
  group.add(screenTarget);

  // Command desk inside bunker
  const desk = new THREE.Mesh(
    new RoundedBoxGeometry(4.2, 0.92, 1.05, 2, 0.04),
    getPaintedMaterial({ baseColor: '#40454f', pattern: 'metal-panels', seed: 1205, roughness: 0.92, metalness: 0.0, size: 256 })
  );
  desk.position.set(-42, 0.46, -33.1);
  desk.castShadow = true;
  group.add(desk);

  // Real steel German Panzer column rolling along Zone C road!
  const panzer1 = buildPanzerTank('panzerTank', { seed: 301 });
  panzer1.position.set(-42, 0, -24.5);
  panzer1.rotation.y = -Math.PI / 2;
  group.add(panzer1);

  const panzer2 = buildPanzerTank('panzerTank2', { seed: 302 });
  panzer2.position.set(-35.5, 0, -24.5);
  panzer2.rotation.y = -Math.PI / 2;
  group.add(panzer2);

  const panzer3 = buildPanzerTank('panzerTank3', { seed: 303 });
  panzer3.position.set(-29.0, 0, -24.5);
  panzer3.rotation.y = -Math.PI / 2;
  group.add(panzer3);

  // =========================================================================
  // ZONE D (x: 0, z: 62): Normandy Beach, Bunkers, Cannons & Landing Craft
  // =========================================================================
  const sandMat = getPaintedMaterial({
    baseColor: '#d9c08a',
    accentColor: '#bfa268',
    pattern: 'brush',
    repeat: [14, 5],
    seed: 1401,
    roughness: 0.94,
    metalness: 0.0,
    inkLines: false,
    grimeBottom: false,
  });
  const beach = new THREE.Mesh(new THREE.PlaneGeometry(180, 30), sandMat);
  beach.rotation.x = -Math.PI / 2;
  beach.position.set(0, 0.02, 57);
  beach.receiveShadow = true;
  group.add(beach);

  // Blue painted ocean stretching to horizon
  const waterMat = getPaintedMaterial({
    baseColor: '#2c6c9c',
    accentColor: '#1f537a',
    pattern: 'brush',
    repeat: [18, 10],
    seed: 1402,
    roughness: 0.85,
    metalness: 0.0,
    inkLines: false,
    grimeBottom: false,
  });
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(180, 68), waterMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(0, 0.05, 98);
  group.add(ocean);

  // Animated sea foam wave ridge
  const wavesGroup = new THREE.Group();
  wavesGroup.name = 'oceanWaves';
  const foamMat = new THREE.MeshBasicMaterial({ color: '#e6f4fa', transparent: true, opacity: 0.78 });
  for (let w = 0; w < 3; w++) {
    const foam = new THREE.Mesh(new THREE.PlaneGeometry(140, 1.4), foamMat);
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(0, 0.08, 65.2 + w * 4.5);
    wavesGroup.add(foam);
  }
  group.add(wavesGroup);

  // Coastal concrete bunkers + cannons aiming toward sea (+Z)
  for (const [bx, cName] of [[-4.2, 'coastalCannon1'], [4.2, 'coastalCannon2']]) {
    const bunker = new THREE.Mesh(new RoundedBoxGeometry(4.4, 2.3, 3.6, 2, 0.08), concreteMat);
    bunker.position.set(bx, 1.15, 47.0);
    bunker.castShadow = true;
    bunker.receiveShadow = true;
    group.add(bunker);

    const cannon = buildCoastalCannon(cName);
    cannon.position.set(bx, 0.0, 49.4);
    group.add(cannon);
  }

  // Iron Czech hedgehog beach obstacles
  const ironMat = new THREE.MeshStandardMaterial({ color: '#2b2d30', roughness: 0.92, metalness: 0.0 });
  for (const [hx, hz] of [[-6.5, 57.5], [-1.8, 59.0], [2.4, 58.0], [7.2, 57.2], [-4.0, 61.5], [5.1, 61.2]]) {
    const hog = new THREE.Group();
    for (const rot of [[0.6, 0, 0], [-0.6, 0, 0.7], [0.2, 0.5, -0.7]]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.85, 0.16), ironMat);
      beam.rotation.set(rot[0], rot[1], rot[2]);
      beam.castShadow = true;
      hog.add(beam);
    }
    hog.position.set(hx, 0.65, hz);
    group.add(hog);
  }

  // Allied landing craft approaching the beach
  const lc1 = buildLandingCraft('landingCraft1');
  lc1.position.set(-2.5, 0, 66.5);
  group.add(lc1);

  const lc2 = buildLandingCraft('landingCraft2');
  lc2.position.set(3.8, 0, 68.0);
  lc2.rotation.y = -0.14;
  group.add(lc2);

  // Subtle golden horizon sun sphere far over Normandy ocean (adds magic under vault-gold!)
  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(7.5, 18, 14),
    new THREE.MeshBasicMaterial({ color: '#ffe5a3' })
  );
  sun.position.set(0, 12, 138);
  group.add(sun);

  return group;
}
