import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { getPaintedMaterial, addSelectiveInkOutline } from '../materials/painted.js';
import { mulberry32 } from '../timeline.js';
import {
  buildSchnappsBarrel,
  buildCampfire,
  buildTorchPost,
  buildMilitaryTent,
  buildSupplyWagon,
  buildFieldCannon,
  buildCrate,
  buildStylizedTree,
  buildSignboard,
} from './propHelpers.js';

/**
 * Builds the modular 1788 Karansebes Camp & Battlefield set.
 * Supports variants: 'night-march' | 'barrel-brawl' | 'language-clash' | 'bridge-panic' | 'artillery-chaos' | 'dawn-aftermath'
 * Always densely dressed (30-45+ props) with extended ground + ridges into fog.
 */
export function buildCamp1788(opts = {}) {
  const variant = opts.variant || 'night-march';
  const isDay = variant === 'dawn-aftermath';
  const group = new THREE.Group();
  group.name = `set_camp1788_${variant}`;
  const rng = mulberry32(variant.length * 917 + 1788);

  // Extended painted terrain ground (never a floating box)
  const groundMat = getPaintedMaterial({
    baseColor: isDay ? '#6d6245' : '#262b24',
    accentColor: '#3a3023',
    pattern: 'grass-mud',
    size: 512,
    repeat: [6, 6],
    seed: 1788,
    roughness: 0.92,
    metalness: 0.0,
    inkLines: false,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(54, 54), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Dirt road / cobblestone path down the center
  const roadMat = getPaintedMaterial({
    baseColor: isDay ? '#826c50' : '#403429',
    accentColor: '#281f18',
    pattern: 'cobblestone',
    repeat: [2, 8],
    seed: 1789,
    roughness: 0.92,
    metalness: 0.0,
    inkLines: false,
  });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 34), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.018, 0);
  road.receiveShadow = true;
  group.add(road);

  // Distant painted Carpathian hills ring (natural outdoor perimeter)
  const ridgeMat = getPaintedMaterial({
    baseColor: isDay ? '#4c6352' : '#131a2b',
    pattern: 'brush',
    seed: 1790,
    roughness: 0.92,
    metalness: 0.0,
    inkLines: false,
  });
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const dist = 19 + rng() * 5;
    const hill = new THREE.Mesh(new THREE.ConeGeometry(4.5 + rng() * 3, 4.2 + rng() * 3.5, 7), ridgeMat);
    hill.position.set(Math.cos(ang) * dist, 1.4, Math.sin(ang) * dist);
    group.add(hill);
  }

  // Stylized pine trees along perimeter
  const treeCoords = [
    [-4.8, -5.5], [-6.2, -2.0], [-5.4, 2.2], [5.2, -5.8], [6.4, -1.5], [5.0, 3.1],
    [-3.6, -8.5], [3.8, -8.8], [-7.5, -6.5], [7.8, -6.0],
  ];
  treeCoords.forEach(([tx, tz], idx) => {
    const tree = buildStylizedTree({
      height: 3.1 + rng() * 1.4,
      foliageColor: isDay ? '#6d5b34' : '#1f3029',
      seed: 200 + idx,
    });
    tree.position.set(tx, 0, tz);
    group.add(tree);
  });

  // Military tents flanking the road
  const tentPositions = [
    { pos: [-3.4, 0, -3.2], rot: 0.45, color: '#cfc5aa' },
    { pos: [3.6, 0, -4.0], rot: -0.5, color: '#c4b99d' },
    { pos: [-3.8, 0, 1.4], rot: 0.3, color: '#d8ceb5' },
    { pos: [3.8, 0, 1.6], rot: -0.35, color: '#cbc0a5' },
  ];
  tentPositions.forEach((tp) => {
    const tent = buildMilitaryTent({ color: tp.color, accent: '#992c2c', scale: 0.92 });
    tent.position.set(...tp.pos);
    tent.rotation.y = tp.rot;
    group.add(tent);
  });

  // Torch posts & campfires
  for (const [fx, fz] of [[-1.9, -1.8], [2.0, -2.2], [-2.1, 2.4], [2.1, 2.6]]) {
    const torch = buildTorchPost({ height: 1.95 });
    torch.position.set(fx, 0, fz);
    group.add(torch);
  }

  if (variant !== 'dawn-aftermath') {
    const fire1 = buildCampfire({ seed: 101 });
    fire1.position.set(-1.3, 0, -0.4);
    group.add(fire1);
  }

  // Wooden fence / barricade posts + crates
  const woodMat = getPaintedMaterial({ baseColor: '#694429', pattern: 'wood-planks', seed: 902 });
  for (let i = 0; i < 6; i++) {
    const post = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.95, 0.14, 2, 0.02), woodMat);
    post.position.set(-2.5 + i * 0.95, 0.47, -6.2);
    post.castShadow = true;
    group.add(post);
  }

  // Crates cluster
  const cratePositions = [
    [-2.1, 0, -2.4], [-2.6, 0, -2.1], [-2.25, 0.58, -2.25],
    [2.3, 0, -1.2], [2.7, 0, -1.6],
  ];
  cratePositions.forEach(([cx, cy, cz], i) => {
    const cr = buildCrate(0.54, 300 + i);
    cr.position.set(cx, cy, cz);
    cr.rotation.y = rng() * 0.6;
    group.add(cr);
  });

  // Variant-specific hero story props (with selective ink outlines!)
  if (variant === 'barrel-brawl' || variant === 'night-march') {
    const wagon = buildSupplyWagon({ outlined: true });
    wagon.position.set(1.75, 0, -1.6);
    wagon.rotation.y = -0.35;
    group.add(wagon);

    if (variant === 'barrel-brawl') {
      const barrel1 = buildSchnappsBarrel({ scale: 0.96, outlined: true });
      barrel1.position.set(0.15, 0, 0.2);
      group.add(barrel1);

      const barrel2 = buildSchnappsBarrel({ scale: 0.86, outlined: true });
      barrel2.position.set(-1.35, 0, -0.35);
      barrel2.rotation.z = 0.35;
      group.add(barrel2);
    }

    const sign = buildSignboard('KARÁNSEBES', { width: 1.28, height: 0.42, subtext: 'AÑO 1788' });
    sign.position.set(0.05, 2.45, -3.55);
    sign.rotation.y = 0.04;
    group.add(sign);
    for (const px of [-0.52, 0.52]) {
      const post = new THREE.Mesh(new RoundedBoxGeometry(0.08, 2.45, 0.08, 2, 0.015), woodMat);
      post.position.set(px, -1.225, -0.02);
      post.castShadow = true;
      sign.add(post);
    }
  }

  if (variant === 'language-clash') {
    // Nocturnal camp bridge/road with two torch-lit wooden language signs ("¡HALT!" / "¡ALÁ!")
    const bridgeDeck = new THREE.Mesh(new RoundedBoxGeometry(2.8, 0.16, 2.2, 2, 0.03), woodMat);
    bridgeDeck.position.set(0, 0.08, -0.4);
    bridgeDeck.receiveShadow = true;
    addSelectiveInkOutline(bridgeDeck, 1.015, 0x11131a);
    group.add(bridgeDeck);

    const signLeft = buildSignboard('«¡HALT!»', {
      width: 0.88,
      height: 0.40,
      bg: '#382417',
      ink: '#f2e2c4',
      subtext: 'ALEMÁN',
      subtextColor: '#ffd84a',
    });
    signLeft.position.set(-0.48, 2.12, -1.15);
    signLeft.rotation.y = 0.10;
    for (const px of [-0.34, 0.34]) {
      const post = new THREE.Mesh(new RoundedBoxGeometry(0.07, 2.12, 0.07, 2, 0.015), woodMat);
      post.position.set(px, -1.06, -0.02);
      signLeft.add(post);
    }
    group.add(signLeft);

    const signRight = buildSignboard('«¡ALÁ!»', {
      width: 0.88,
      height: 0.40,
      bg: '#451a18',
      ink: '#ffe0da',
      subtext: 'OTOMANO',
      subtextColor: '#ff9b8f',
    });
    signRight.position.set(0.48, 2.12, -1.15);
    signRight.rotation.y = -0.10;
    for (const px of [-0.34, 0.34]) {
      const post = new THREE.Mesh(new RoundedBoxGeometry(0.07, 2.12, 0.07, 2, 0.015), woodMat);
      post.position.set(px, -1.06, -0.02);
      signRight.add(post);
    }
    group.add(signRight);

    for (const tx of [-1.02, 1.02]) {
      const torch = buildTorchPost({ height: 1.98 });
      torch.position.set(tx, 0, -1.05);
      group.add(torch);
    }

    const torchFill = new THREE.PointLight('#ff9c42', 3.6, 5.5, 1.6);
    torchFill.position.set(0, 2.15, -0.25);
    group.add(torchFill);
  }

  if (variant === 'bridge-panic') {
    // River channel cutting across Z
    const waterMat = new THREE.MeshStandardMaterial({
      color: '#1b3a54',
      roughness: 0.16,
      metalness: 0.25,
    });
    const river = new THREE.Mesh(new THREE.PlaneGeometry(24, 3.2), waterMat);
    river.rotation.x = -Math.PI / 2;
    river.position.set(0, 0.03, -0.2);
    group.add(river);

    // Arched wooden bridge
    const bridgeDeck = new THREE.Mesh(new RoundedBoxGeometry(2.6, 0.22, 3.8, 2, 0.04), woodMat);
    bridgeDeck.position.set(0, 0.28, -0.2);
    bridgeDeck.castShadow = true;
    bridgeDeck.receiveShadow = true;
    addSelectiveInkOutline(bridgeDeck, 1.018);
    group.add(bridgeDeck);

    // Bridge railings (foreground occlusion!)
    for (const rx of [-1.2, 1.2]) {
      const rail = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.72, 3.7, 2, 0.02), woodMat);
      rail.position.set(rx, 0.66, -0.2);
      rail.castShadow = true;
      group.add(rail);
    }
  }

  if (variant === 'artillery-chaos') {
    const cannon1 = buildFieldCannon({ outlined: true });
    cannon1.position.set(-1.25, 0, -1.65);
    cannon1.rotation.y = 0.28;
    group.add(cannon1);

    const cannon2 = buildFieldCannon({ outlined: true });
    cannon2.position.set(1.35, 0, -2.1);
    cannon2.rotation.y = -0.3;
    group.add(cannon2);
  }

  if (variant === 'dawn-aftermath') {
    // Overturned barrels, abandoned helmets/shields, quiet morning field
    const b1 = buildSchnappsBarrel({ scale: 1.0, outlined: true });
    b1.position.set(0.8, 0.32, 0.4);
    b1.rotation.z = Math.PI / 2;
    group.add(b1);

    const cannon = buildFieldCannon({ outlined: true });
    cannon.position.set(-1.3, 0, -1.1);
    cannon.rotation.y = 0.65;
    group.add(cannon);

    const sign = buildSignboard('10.000 BAJAS', { width: 1.56, height: 0.48, subtext: '0 ENEMIGOS VISTOS' });
    sign.position.set(0, 2.52, -2.85);
    for (const px of [-0.62, 0.62]) {
      const post = new THREE.Mesh(new RoundedBoxGeometry(0.08, 2.52, 0.08, 2, 0.015), woodMat);
      post.position.set(px, -1.26, -0.02);
      post.castShadow = true;
      sign.add(post);
    }
    group.add(sign);
  }

  return group;
}
