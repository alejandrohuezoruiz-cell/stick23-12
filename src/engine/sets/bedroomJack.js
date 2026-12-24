import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { getPaintedMaterial, addSelectiveInkOutline } from '../materials/painted.js';

/**
 * Cozy painted bedroom diorama with wooden plank floor, bed, sunlit window,
 * and the hero golden jack toy (`yaxJuguete`) sitting on the floor.
 */
export function buildBedroomJack() {
  const group = new THREE.Group();
  group.name = 'set_bedroomJack';

  // Warm hardwood plank floor (1024px wood-planks, matte)
  const floorMat = getPaintedMaterial({
    baseColor: '#a67444',
    accentColor: '#784f2a',
    pattern: 'wood-planks',
    repeat: [3, 3],
    seed: 2010,
    roughness: 0.92,
    metalness: 0.0,
    grimeBottom: false,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Cream plaster walls & wainscot trim
  const wallMat = getPaintedMaterial({
    baseColor: '#e3d6be',
    accentColor: '#cbbba0',
    pattern: 'brush',
    repeat: [2, 1],
    seed: 2011,
    roughness: 0.94,
    metalness: 0.0,
    size: 512,
    inkLines: false,
  });
  const wainscotMat = getPaintedMaterial({
    baseColor: '#7c5534',
    accentColor: '#593b21',
    pattern: 'wood-planks',
    repeat: [4, 1],
    seed: 2012,
    roughness: 0.92,
    metalness: 0.0,
    size: 512,
  });

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(12, 5.2, 0.3), wallMat);
  backWall.position.set(0, 2.6, -2.8);
  backWall.receiveShadow = true;
  group.add(backWall);

  const wainscot = new THREE.Mesh(new THREE.BoxGeometry(12, 1.05, 0.34), wainscotMat);
  wainscot.position.set(0, 0.525, -2.76);
  wainscot.receiveShadow = true;
  group.add(wainscot);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5.2, 10), wallMat);
  leftWall.position.set(-4.2, 2.6, 1.2);
  leftWall.receiveShadow = true;
  group.add(leftWall);

  // Bright sunlit window frame on back wall (ensures bright, warm interior!)
  const skyPane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 1.65),
    new THREE.MeshBasicMaterial({ color: '#cbe6ff' })
  );
  skyPane.position.set(1.65, 2.45, -2.62);
  group.add(skyPane);

  const frameMat = new THREE.MeshStandardMaterial({ color: '#f2ece1', roughness: 0.9, metalness: 0.0 });
  for (const [fx, fy, fw, fh] of [
    [1.65, 3.32, 2.15, 0.14],
    [1.65, 1.58, 2.15, 0.14],
    [0.64, 2.45, 0.14, 1.85],
    [2.66, 2.45, 0.14, 1.85],
    [1.65, 2.45, 0.08, 1.65],
    [1.65, 2.45, 1.9, 0.08],
  ]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, 0.12), frameMat);
    bar.position.set(fx, fy, -2.6);
    group.add(bar);
  }

  // Cozy wooden bed on the left
  const bedFrame = new THREE.Mesh(new RoundedBoxGeometry(2.15, 0.42, 2.9, 2, 0.04), wainscotMat);
  bedFrame.position.set(-1.9, 0.34, -1.1);
  bedFrame.castShadow = true;
  bedFrame.receiveShadow = true;
  group.add(bedFrame);

  const headboard = new THREE.Mesh(new RoundedBoxGeometry(2.22, 1.35, 0.16, 2, 0.04), wainscotMat);
  headboard.position.set(-1.9, 0.78, -2.5);
  headboard.castShadow = true;
  group.add(headboard);

  const blanketMat = getPaintedMaterial({
    baseColor: '#486b99',
    accentColor: '#365278',
    pattern: 'brush',
    seed: 2015,
    roughness: 0.94,
    metalness: 0.0,
    size: 256,
    inkLines: false,
  });
  const blanket = new THREE.Mesh(new RoundedBoxGeometry(2.02, 0.34, 2.2, 3, 0.1), blanketMat);
  blanket.position.set(-1.9, 0.66, -0.78);
  blanket.castShadow = true;
  group.add(blanket);

  const pillow = new THREE.Mesh(
    new RoundedBoxGeometry(1.45, 0.24, 0.62, 3, 0.1),
    new THREE.MeshStandardMaterial({ color: '#f5f1e8', roughness: 0.95 })
  );
  pillow.position.set(-1.9, 0.74, -2.06);
  pillow.castShadow = true;
  group.add(pillow);

  // Soft circular rug in center-right floor
  const rug = new THREE.Mesh(
    new THREE.CircleGeometry(1.45, 24),
    getPaintedMaterial({
      baseColor: '#bf6550',
      accentColor: '#9e4d3a',
      pattern: 'brush',
      seed: 2018,
      roughness: 0.96,
      metalness: 0.0,
      size: 256,
      inkLines: false,
    })
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0.45, 0.015, 0.25);
  rug.receiveShadow = true;
  group.add(rug);

  // Nightstand + warm bedside lamp
  const stand = new THREE.Mesh(new RoundedBoxGeometry(0.68, 0.62, 0.56, 2, 0.03), wainscotMat);
  stand.position.set(-0.32, 0.31, -2.25);
  stand.castShadow = true;
  group.add(stand);

  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.26, 0.28, 12),
    new THREE.MeshStandardMaterial({ color: '#ffe5a3', emissive: '#ffbd4a', emissiveIntensity: 0.45, roughness: 0.9 })
  );
  lampShade.position.set(-0.32, 0.92, -2.25);
  group.add(lampShade);

  // --- HERO GOLDEN JACK TOY (`yaxJuguete`) on floor ---
  const jack = new THREE.Group();
  jack.name = 'yaxJuguete';
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#ffd23f',
    emissive: '#8f5e00',
    emissiveIntensity: 0.25,
    roughness: 0.42,
    metalness: 0.0,
  });

  const jackCore = new THREE.Group();
  jackCore.position.y = 0.14;
  jack.add(jackCore);

  const axes = [
    [0.62, 0.2, 0.58],
    [-0.62, 0.2, -0.58],
    [0.55, -0.82, -0.45],
  ];
  for (const rot of axes) {
    const spikeGroup = new THREE.Group();
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.34, 8), goldMat);
    bar.castShadow = true;
    addSelectiveInkOutline(bar, 1.12, 0x11131a);
    spikeGroup.add(bar);
    for (const endY of [-0.17, 0.17]) {
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), goldMat);
      tip.position.y = endY;
      tip.castShadow = true;
      addSelectiveInkOutline(tip, 1.1, 0x11131a);
      spikeGroup.add(tip);
    }
    spikeGroup.rotation.set(rot[0], rot[1], rot[2]);
    jackCore.add(spikeGroup);
  }
  jack.position.set(0.32, 0, 0.35);
  group.add(jack);

  return group;
}
