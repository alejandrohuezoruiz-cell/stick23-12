import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { getPaintedMaterial, addSelectiveInkOutline } from '../materials/painted.js';
import { mulberry32 } from '../timeline.js';

/**
 * Generates a Czech Republic tricolor flag CanvasTexture (white top, red bottom, blue hoist triangle).
 */
function makeCzechFlagTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 170;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f2efe9';
  ctx.fillRect(0, 0, 256, 85);
  ctx.fillStyle = '#c4322b';
  ctx.fillRect(0, 85, 256, 85);
  ctx.fillStyle = '#1f4788';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(128, 85);
  ctx.lineTo(0, 170);
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a hero riveted steel Czech hedgehog (3 crossed steel I-beams + gusset plates).
 * Rests solidly on the ground at y = 0 regardless of scale.
 */
function buildCzechHedgehog(name, { scale = 1.0, outlined = true, steelColor = '#3f454e' } = {}) {
  const group = new THREE.Group();
  group.name = name;

  const steelMat = getPaintedMaterial({
    baseColor: steelColor,
    accentColor: '#252930',
    pattern: 'metal-panels',
    seed: 1938,
    roughness: 0.90,
    metalness: 0.0,
    size: 512,
  });
  const rivetMat = new THREE.MeshStandardMaterial({ color: '#6b727d', roughness: 0.88, metalness: 0.0 });

  // Inner pivot centered so rotation spins around the star's center of mass
  const core = new THREE.Group();
  core.position.y = 0.72 * scale;
  group.add(core);

  const beamLen = 1.85 * scale;
  const beamW = 0.16 * scale;
  const flangeW = 0.24 * scale;
  const flangeT = 0.04 * scale;

  const angles = [
    [0.62, 0.0, 0.62],
    [-0.62, 0.0, -0.62],
    [0.0, 0.78, 0.0],
  ];

  for (let i = 0; i < 3; i++) {
    const beamGroup = new THREE.Group();
    const web = new THREE.Mesh(new RoundedBoxGeometry(beamW * 0.55, beamLen, flangeW, 1, 0.015 * scale), steelMat);
    web.castShadow = true;
    web.receiveShadow = true;
    if (outlined) addSelectiveInkOutline(web, 1.03, 0x11131a);
    beamGroup.add(web);

    const flangeA = new THREE.Mesh(new THREE.BoxGeometry(flangeW, beamLen, flangeT), steelMat);
    flangeA.position.z = flangeW * 0.5 - flangeT * 0.5;
    flangeA.castShadow = true;
    const flangeB = flangeA.clone();
    flangeB.position.z = -flangeW * 0.5 + flangeT * 0.5;
    beamGroup.add(flangeA, flangeB);

    // Subtle square base foot caps on ends
    for (const ey of [-beamLen * 0.49, beamLen * 0.49]) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(flangeW * 1.15, 0.045 * scale, flangeW * 1.15), rivetMat);
      cap.position.y = ey;
      beamGroup.add(cap);
    }

    if (i === 0) beamGroup.rotation.set(0.62, 0.2, 0.58);
    else if (i === 1) beamGroup.rotation.set(-0.62, 0.2, -0.58);
    else beamGroup.rotation.set(0.55, -0.82, -0.45);
    void angles;
    core.add(beamGroup);
  }

  // Central riveted steel gusset plate cube
  const gusset = new THREE.Mesh(new RoundedBoxGeometry(0.36 * scale, 0.36 * scale, 0.36 * scale, 2, 0.03 * scale), rivetMat);
  gusset.castShadow = true;
  if (outlined) addSelectiveInkOutline(gusset, 1.03, 0x11131a);
  core.add(gusset);

  return group;
}

/**
 * Heavy German Panzer tank (facing +Z in local space; rotated -PI/2 to drive toward -X).
 * All outer armor meshes turn translucent blue #2da9ff in xray: true mode,
 * while internal steel engine/axle blocks stay solid!
 * Road wheels use pivot Groups named wheel_l1..4 / wheel_r1..4 with axis 'x'.
 */
function buildPanzerTank(name, { seed = 301 } = {}) {
  const group = new THREE.Group();
  group.name = name;
  group.rotation.order = 'YXZ';

  const steelMat = getPaintedMaterial({
    baseColor: '#565c66',
    accentColor: '#3a3f47',
    pattern: 'metal-panels',
    seed,
    roughness: 0.92,
    metalness: 0.0,
    size: 512,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#272a30', roughness: 0.92, metalness: 0.0 });
  const crossMat = new THREE.MeshBasicMaterial({ color: '#eeece5' });

  // Outer armored hull
  const hull = new THREE.Mesh(new RoundedBoxGeometry(2.65, 0.88, 4.45, 2, 0.06), steelMat);
  hull.position.y = 0.84;
  hull.castShadow = true;
  hull.receiveShadow = true;
  hull.name = 'panzer_hull';
  addSelectiveInkOutline(hull, 1.022, 0x11131a);
  group.add(hull);

  // Sloped glacis armor plate (+Z front)
  const glacis = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.52, 0.92), steelMat);
  glacis.position.set(0, 0.74, 2.25);
  glacis.rotation.x = 0.55;
  glacis.castShadow = true;
  glacis.name = 'panzer_glacis';
  group.add(glacis);

  // Left & right armored track housings + 4 rotating road wheels each
  for (const side of [-1, 1]) {
    const tread = new THREE.Mesh(new RoundedBoxGeometry(0.58, 0.64, 4.7, 2, 0.08), darkMat);
    tread.position.set(side * 1.24, 0.36, 0);
    tread.castShadow = true;
    tread.receiveShadow = true;
    tread.name = side < 0 ? 'panzer_track_l' : 'panzer_track_r';
    group.add(tread);

    for (let i = 0; i < 4; i++) {
      const wz = -1.52 + i * 1.02;
      const wheelPivot = new THREE.Group();
      wheelPivot.position.set(side * 1.48, 0.33, wz);
      wheelPivot.name = `wheel_${side < 0 ? 'l' : 'r'}${i + 1}`;

      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.22, 12), steelMat);
      rim.rotation.z = Math.PI / 2;
      rim.castShadow = true;
      wheelPivot.add(rim);

      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.54), darkMat);
      wheelPivot.add(spoke);
      const spoke2 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.54, 0.14), darkMat);
      wheelPivot.add(spoke2);

      group.add(wheelPivot);
    }
  }

  // Angular armored turret
  const turret = new THREE.Mesh(new RoundedBoxGeometry(1.78, 0.78, 2.08, 2, 0.06), steelMat);
  turret.position.set(0, 1.62, -0.08);
  turret.castShadow = true;
  turret.name = 'panzer_turret';
  addSelectiveInkOutline(turret, 1.024, 0x11131a);
  group.add(turret);

  // Commander cupola hatch
  const cupola = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.22, 12), darkMat);
  cupola.position.set(0.22, 2.08, -0.25);
  cupola.name = 'panzer_cupola';
  group.add(cupola);

  // Main cannon barrel (+Z front)
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.115, 2.95, 10), darkMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 1.62, 2.12);
  barrel.castShadow = true;
  barrel.name = 'panzer_barrel';
  addSelectiveInkOutline(barrel, 1.03, 0x11131a);
  group.add(barrel);

  // White Balkenkreuz markings on turret sides
  for (const side of [-1, 1]) {
    const barH = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.095), crossMat);
    barH.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    barH.position.set(side * 0.90, 1.62, -0.08);
    barH.name = 'panzer_cross_h';
    const barV = new THREE.Mesh(new THREE.PlaneGeometry(0.095, 0.44), crossMat);
    barV.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    barV.position.set(side * 0.90, 1.62, -0.08);
    barV.name = 'panzer_cross_v';
    group.add(barH, barV);
  }

  // --- Internal solid drivetrain (stays opaque inside translucent blue X-ray hull!) ---
  const internalMat = new THREE.MeshStandardMaterial({
    color: '#ffd84a',
    emissive: '#8f6200',
    emissiveIntensity: 0.45,
    roughness: 0.6,
    metalness: 0.0,
  });
  const engineBlock = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.52, 1.25, 2, 0.04), internalMat);
  engineBlock.position.set(0, 0.88, -1.1);
  engineBlock.name = 'internal_engine';
  engineBlock.userData.isInternal = true;
  group.add(engineBlock);

  const driveShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.8, 8), internalMat);
  driveShaft.rotation.x = Math.PI / 2;
  driveShaft.position.set(0, 0.72, 0.25);
  driveShaft.name = 'internal_shaft';
  driveShaft.userData.isInternal = true;
  group.add(driveShaft);

  return group;
}

/**
 * Painted matte upright wooden piano (visual weight comparison for the hedgehog!).
 */
function buildUprightPiano(name = 'uprightPiano') {
  const g = new THREE.Group();
  g.name = name;
  const woodMat = getPaintedMaterial({
    baseColor: '#4c2c1a',
    accentColor: '#301a0e',
    pattern: 'wood-planks',
    seed: 711,
    roughness: 0.92,
    metalness: 0.0,
    size: 512,
  });
  const ivoryMat = new THREE.MeshStandardMaterial({ color: '#f2eee4', roughness: 0.85, metalness: 0.0 });
  const ebonyMat = new THREE.MeshStandardMaterial({ color: '#17191f', roughness: 0.88, metalness: 0.0 });

  const body = new THREE.Mesh(new RoundedBoxGeometry(1.52, 1.28, 0.54, 2, 0.03), woodMat);
  body.position.y = 0.64;
  body.castShadow = true;
  body.receiveShadow = true;
  addSelectiveInkOutline(body, 1.022, 0x11131a);
  g.add(body);

  const keybed = new THREE.Mesh(new RoundedBoxGeometry(1.48, 0.14, 0.34, 2, 0.02), woodMat);
  keybed.position.set(0, 0.70, 0.34);
  keybed.castShadow = true;
  g.add(keybed);

  const whiteKeys = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.06, 0.24), ivoryMat);
  whiteKeys.position.set(0, 0.79, 0.36);
  g.add(whiteKeys);

  for (let i = -5; i <= 5; i++) {
    if (i === -1 || i === 3) continue;
    const blackKey = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.08, 0.13), ebonyMat);
    blackKey.position.set(i * 0.115, 0.815, 0.30);
    g.add(blackKey);
  }

  for (const px of [-0.58, 0.58]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.65, 0.12), woodMat);
    leg.position.set(px, 0.325, 0.42);
    g.add(leg);
  }

  return g;
}

/**
 * Painted matte pine tree.
 */
function buildPineTree(rng, scale = 1.0) {
  const g = new THREE.Group();
  const trunkMat = getPaintedMaterial({
    baseColor: '#523825',
    accentColor: '#362315',
    pattern: 'wood-planks',
    seed: Math.floor(rng() * 800) + 10,
    roughness: 0.92,
    metalness: 0.0,
    size: 512,
  });
  const palette = ['#2f4d31', '#385c39', '#28422b', '#41663d'];
  const leafMat = getPaintedMaterial({
    baseColor: palette[Math.floor(rng() * palette.length)],
    pattern: 'brush',
    seed: Math.floor(rng() * 800) + 100,
    roughness: 0.92,
    metalness: 0.0,
    size: 256,
    inkLines: false,
  });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 1.8, 7), trunkMat);
  trunk.position.y = 0.9;
  trunk.castShadow = true;
  g.add(trunk);

  for (let i = 0; i < 3; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.45 - i * 0.34, 2.2 - i * 0.2, 8), leafMat);
    cone.position.y = 2.1 + i * 1.15;
    cone.castShadow = true;
    g.add(cone);
  }
  g.scale.setScalar(scale * (0.85 + rng() * 0.4));
  return g;
}

/**
 * Giant continuous 180m x 180m painted 3D diorama world: Czech Border 1938.
 * Zero signs on sticks. All materials matte (roughness 0.92, metalness 0.0).
 */
export function buildCzechBorderWorld(opts = {}) {
  const group = new THREE.Group();
  group.name = 'set_czechBorderWorld';
  const rng = mulberry32(opts.seed || 1938);

  // --- 180m x 180m Painted Meadow Terrain ---
  const grassMat = getPaintedMaterial({
    baseColor: '#617a40',
    accentColor: '#485d2e',
    pattern: 'grass-mud',
    repeat: [22, 22],
    seed: 1938,
    roughness: 0.92,
    metalness: 0.0,
    inkLines: false,
    grimeBottom: false,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), grassMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // --- Distant Rolling Hills ringing the valley ---
  const hillMat = getPaintedMaterial({
    baseColor: '#4e6736',
    accentColor: '#3d522a',
    pattern: 'brush',
    repeat: [4, 2],
    seed: 1939,
    roughness: 0.92,
    metalness: 0.0,
    size: 512,
    inkLines: false,
  });
  for (let i = 0; i < 22; i++) {
    const ang = (i / 22) * Math.PI * 2;
    const dist = 76 + rng() * 14;
    const hill = new THREE.Mesh(
      new THREE.SphereGeometry(14 + rng() * 13, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      hillMat
    );
    hill.scale.set(1.45 + rng() * 0.6, 0.4 + rng() * 0.36, 1.0);
    hill.position.set(Math.cos(ang) * dist, -0.8, Math.sin(ang) * dist);
    group.add(hill);
  }

  // --- Long Straight Asphalt Road (1024px painted road-asphalt) along X-axis ---
  const roadMat = getPaintedMaterial({
    baseColor: '#353842',
    pattern: 'road-asphalt',
    repeat: [1, 18],
    seed: 1940,
    roughness: 0.92,
    metalness: 0.0,
    inkLines: false,
    grimeBottom: false,
  });
  roadMat.polygonOffset = true;
  roadMat.polygonOffsetFactor = -1;
  roadMat.polygonOffsetUnits = -1;

  const road = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 168), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.rotation.z = Math.PI / 2;
  road.position.set(0, 0.04, 0);
  road.receiveShadow = true;
  group.add(road);

  // --- HERO CZECH HEDGEHOG on road ---
  const erizoHero = buildCzechHedgehog('erizoHero', { scale: 0.92, outlined: true });
  erizoHero.position.set(0, 0, 0);
  group.add(erizoHero);

  // --- WORKSHOP: Upright Piano + Workbench + Bench Hedgehog ---
  const piano = buildUprightPiano('uprightPiano');
  piano.position.set(-4.1, 0, -4.5);
  piano.rotation.y = 0.25;
  group.add(piano);

  const woodMat = getPaintedMaterial({
    baseColor: '#7a5130',
    accentColor: '#52341c',
    pattern: 'wood-planks',
    seed: 801,
    roughness: 0.92,
    metalness: 0.0,
    size: 512,
  });
  const tableTop = new THREE.Mesh(new RoundedBoxGeometry(2.1, 0.14, 1.05, 2, 0.03), woodMat);
  tableTop.position.set(-1.3, 0.84, -4.5);
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  addSelectiveInkOutline(tableTop, 1.02, 0x11131a);
  group.add(tableTop);
  for (const [lx, lz] of [[-2.15, -4.9], [-0.45, -4.9], [-2.15, -4.1], [-0.45, -4.1]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.82, 0.12), woodMat);
    leg.position.set(lx, 0.41, lz);
    leg.castShadow = true;
    group.add(leg);
  }

  const erizoBench = buildCzechHedgehog('erizoBench', { scale: 0.48, outlined: true, steelColor: '#5a626e' });
  erizoBench.position.set(-1.3, 0.91, -4.5);
  group.add(erizoBench);

  // --- BORDER CHECKPOINT BOOTH + CZECH FLAG + RED/WHITE BARRIER ---
  const plasterMat = getPaintedMaterial({
    baseColor: '#d9d0bd',
    accentColor: '#b5aa95',
    pattern: 'cinder-blocks',
    seed: 910,
    roughness: 0.92,
    metalness: 0.0,
    size: 512,
  });
  const booth = new THREE.Group();
  booth.name = 'guardBooth';
  const boothBody = new THREE.Mesh(new RoundedBoxGeometry(2.1, 2.5, 1.9, 2, 0.05), plasterMat);
  boothBody.position.y = 1.25;
  boothBody.castShadow = true;
  boothBody.receiveShadow = true;
  addSelectiveInkOutline(boothBody, 1.02, 0x11131a);
  booth.add(boothBody);
  const roof = new THREE.Mesh(
    new RoundedBoxGeometry(2.5, 0.24, 2.3, 2, 0.04),
    new THREE.MeshStandardMaterial({ color: '#4d3a2f', roughness: 0.92, metalness: 0.0 })
  );
  roof.position.y = 2.6;
  roof.castShadow = true;
  booth.add(roof);
  const win = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 0.72),
    new THREE.MeshBasicMaterial({ color: '#243242' })
  );
  win.position.set(0, 1.65, 0.97);
  booth.add(win);
  booth.position.set(-7.6, 0, -4.8);
  group.add(booth);

  // Czech flag on matte pole (zero text signs!)
  const flagPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.07, 5.2, 8),
    new THREE.MeshStandardMaterial({ color: '#4a4e54', roughness: 0.92 })
  );
  flagPole.position.set(-6.0, 2.6, -5.2);
  flagPole.castShadow = true;
  group.add(flagPole);

  const flagMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.65, 1.08),
    new THREE.MeshStandardMaterial({ map: makeCzechFlagTexture(), side: THREE.DoubleSide, roughness: 0.92, metalness: 0.0 })
  );
  flagMesh.position.set(-5.18, 4.6, -5.2);
  flagMesh.castShadow = true;
  flagMesh.name = 'czechFlag';
  group.add(flagMesh);

  // Red & white striped border crossing barrier (pivots upward on rotateTo: [-1.18, 0, 0])
  const barrierPost = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 1.25, 0.28),
    new THREE.MeshStandardMaterial({ color: '#2e3238', roughness: 0.92 })
  );
  barrierPost.position.set(6.4, 0.625, -3.5);
  barrierPost.castShadow = true;
  group.add(barrierPost);

  const barrierPivot = new THREE.Group();
  barrierPivot.name = 'borderBarrier';
  barrierPivot.position.set(6.4, 1.05, -3.5);
  const redMat = new THREE.MeshStandardMaterial({ color: '#c4322b', roughness: 0.92 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#ece8df', roughness: 0.92 });
  for (let s = 0; s < 8; s++) {
    const seg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.86), s % 2 === 0 ? redMat : whiteMat);
    seg.position.set(0, 0, 0.43 + s * 0.86);
    seg.castShadow = true;
    barrierPivot.add(seg);
  }
  const counterWeight = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.65), new THREE.MeshStandardMaterial({ color: '#2e3238', roughness: 0.92 }));
  counterWeight.position.set(0, 0, -0.42);
  barrierPivot.add(counterWeight);
  group.add(barrierPivot);

  // --- TRIPOD CRANE + CONCRETE BLOCK + PIT ---
  const craneGroup = new THREE.Group();
  craneGroup.position.set(9.2, 0, -5.6);
  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 4.9, 8), woodMat);
    leg.position.set(Math.cos(ang) * 1.15, 2.1, Math.sin(ang) * 1.15);
    leg.rotation.set(Math.sin(ang) * 0.44, 0, -Math.cos(ang) * 0.44);
    leg.castShadow = true;
    craneGroup.add(leg);
  }
  const pit = new THREE.Mesh(
    new THREE.CircleGeometry(1.15, 14),
    new THREE.MeshStandardMaterial({ color: '#2f241c', roughness: 0.96 })
  );
  pit.rotation.x = -Math.PI / 2;
  pit.position.y = 0.03;
  craneGroup.add(pit);
  group.add(craneGroup);

  const concreteMat = getPaintedMaterial({
    baseColor: '#80848a',
    accentColor: '#5c6066',
    pattern: 'cinder-blocks',
    seed: 940,
    roughness: 0.92,
    metalness: 0.0,
    size: 512,
  });
  const concreteBlock = new THREE.Group();
  concreteBlock.name = 'concreteBlock';
  concreteBlock.position.set(9.2, 2.35, -5.6);
  const blockMesh = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.95, 1.15, 2, 0.05), concreteMat);
  blockMesh.castShadow = true;
  addSelectiveInkOutline(blockMesh, 1.025, 0x11131a);
  concreteBlock.add(blockMesh);
  const rope = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 1.8, 6),
    new THREE.MeshStandardMaterial({ color: '#3b332a', roughness: 0.95 })
  );
  rope.position.y = 1.35;
  concreteBlock.add(rope);
  group.add(concreteBlock);

  // --- WOODEN CRATES ON ROAD (crushed by Panzer!) ---
  const crateGroup = new THREE.Group();
  crateGroup.name = 'roadCrates';
  crateGroup.position.set(11.6, 0, 0);
  const crateMat = getPaintedMaterial({
    baseColor: '#9c6c3f',
    accentColor: '#694422',
    pattern: 'wood-planks',
    seed: 955,
    roughness: 0.92,
    metalness: 0.0,
    size: 512,
  });
  for (const [cx, cy, cz, cs] of [
    [0, 0.34, 0, 0.68],
    [0.12, 0.30, 0.72, 0.60],
    [-0.1, 0.30, -0.72, 0.60],
    [0.0, 0.92, 0.12, 0.52],
  ]) {
    const cr = new THREE.Mesh(new RoundedBoxGeometry(cs, cs, cs, 2, 0.03), crateMat);
    cr.position.set(cx, cy, cz);
    cr.castShadow = true;
    addSelectiveInkOutline(cr, 1.03, 0x11131a);
    crateGroup.add(cr);
  }
  group.add(crateGroup);

  // --- SANDBAG TRENCHES flanking the border road ---
  const bagMat = getPaintedMaterial({
    baseColor: '#9e8d68',
    accentColor: '#756648',
    pattern: 'brush',
    seed: 960,
    roughness: 0.95,
    metalness: 0.0,
    size: 256,
    inkLines: false,
  });
  for (const sideZ of [-7.4, 5.2]) {
    for (let bx = -16; bx <= 16; bx += 1.05) {
      if (sideZ > 0 && bx > -4 && bx < 8) continue; // Keep camera lane open south of hero!
      for (let row = 0; row < 2; row++) {
        const bag = new THREE.Mesh(new RoundedBoxGeometry(0.95, 0.34, 0.52, 2, 0.14), bagMat);
        bag.position.set(bx + (row % 2) * 0.42, 0.17 + row * 0.3, sideZ);
        bag.castShadow = true;
        bag.receiveShadow = true;
        group.add(bag);
      }
    }
  }

  // --- GERMAN PANZER COLUMN (facing -X along road!) ---
  const panzerHero = buildPanzerTank('panzerTank', { seed: 301 });
  panzerHero.position.set(17.5, 0, 0);
  panzerHero.rotation.y = -Math.PI / 2;
  group.add(panzerHero);

  const convoyPositions = [
    ['panzerTank2', 26.8, 302],
    ['panzerTank3', 35.4, 303],
    ['panzerTank4', 44.0, 304],
    ['panzerTank5', 52.6, 305],
  ];
  for (const [pName, px, pSeed] of convoyPositions) {
    const p = buildPanzerTank(pName, { seed: pSeed });
    p.position.set(px, 0, 0);
    p.rotation.y = -Math.PI / 2;
    group.add(p);
  }

  // --- 160+ BACKGROUND CZECH HEDGEHOGS (3 InstancedMeshes = ultra-fast 60 FPS shadows!) ---
  const hogCoords = [];
  for (let row = 0; row < 5; row++) {
    const rz = -11.5 - row * 4.2;
    for (let cx = -58; cx <= 58; cx += 4.2) {
      if (Math.hypot(cx - 9.2, rz + 5.6) < 4.5) continue;
      hogCoords.push([cx + (row % 2) * 2.1, rz, (rng() - 0.5) * 0.8]);
    }
  }
  for (let row = 0; row < 2; row++) {
    const rz = 9.5 + row * 4.4;
    for (let cx = -48; cx <= 48; cx += 4.8) {
      hogCoords.push([cx + (row % 2) * 2.2, rz, (rng() - 0.5) * 0.8]);
    }
  }

  const hogMat = getPaintedMaterial({
    baseColor: '#3f454e',
    accentColor: '#23272e',
    pattern: 'metal-panels',
    seed: 1941,
    roughness: 0.92,
    metalness: 0.0,
    size: 256,
  });
  const barGeo = new THREE.BoxGeometry(0.16, 1.72, 0.16);
  const barEulers = [
    new THREE.Euler(0.62, 0.2, 0.58),
    new THREE.Euler(-0.62, 0.2, -0.58),
    new THREE.Euler(0.55, -0.82, -0.45),
  ];
  const dummy = new THREE.Object3D();
  const baseQ = new THREE.Quaternion();
  const yawQ = new THREE.Quaternion();
  const upAxis = new THREE.Vector3(0, 1, 0);

  for (let b = 0; b < 3; b++) {
    const inst = new THREE.InstancedMesh(barGeo, hogMat, hogCoords.length);
    inst.castShadow = true;
    inst.receiveShadow = true;
    baseQ.setFromEuler(barEulers[b]);
    for (let i = 0; i < hogCoords.length; i++) {
      const [hx, hz, yaw] = hogCoords[i];
      dummy.position.set(hx, 0.66, hz);
      yawQ.setFromAxisAngle(upAxis, yaw);
      dummy.quaternion.copy(yawQ).multiply(baseQ);
      dummy.scale.setScalar(0.9);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }

  // --- PINE FOREST framing the Czech border valley ---
  for (let i = 0; i < 64; i++) {
    const tx = (rng() - 0.5) * 148;
    const tz = (rng() - 0.5) * 124;
    if (Math.abs(tz) < 16) continue;
    if (tz > -32 && tz < -10 && Math.abs(tx) < 62) continue;
    if (tz > 7 && tz < 18 && Math.abs(tx) < 52) continue;
    const tree = buildPineTree(rng, 1.0 + rng() * 0.7);
    tree.position.set(tx, 0, tz);
    group.add(tree);
  }

  // --- Distant warm golden sun disc low in the west (glows under exterior-sunset!) ---
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(8.5, 18, 14),
    new THREE.MeshBasicMaterial({ color: '#ffebb3' })
  );
  sunDisc.position.set(92, 18, -32);
  group.add(sunDisc);

  // Subtle decorative projectile tracer sphere (hidden unless moved in firing shot)
  const bullet = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 10, 8),
    new THREE.MeshBasicMaterial({ color: '#ffe57a' })
  );
  bullet.name = 'tracerBullet';
  bullet.position.set(6.5, 1.62, 0);
  bullet.visible = false;
  group.add(bullet);

  return group;
}
