import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { getPaintedMaterial, addSelectiveInkOutline } from '../materials/painted.js';
import { buildSignboard, buildStylizedTree } from './propHelpers.js';

/**
 * Ant-farm Cross-Section / Cut-Away Diorama explaining the linguistic confusion
 * ("HALT!" -> "ALÁ!") and bridge panic in one visual glance.
 */
export function buildCrossSection(opts = {}) {
  const group = new THREE.Group();
  group.name = 'set_crossSection';

  // Painted geological soil strata block (cut-away front face)
  const strataMat = getPaintedMaterial({
    baseColor: '#543927',
    pattern: 'soil-strata',
    size: 512,
    seed: 1201,
    roughness: 0.92,
    metalness: 0.0,
  });
  const groundBlock = new THREE.Mesh(new RoundedBoxGeometry(6.4, 2.2, 2.8, 2, 0.04), strataMat);
  groundBlock.position.set(0, -1.1, 0);
  groundBlock.receiveShadow = true;
  addSelectiveInkOutline(groundBlock, 1.012, 0x11131a);
  group.add(groundBlock);

  // River cutout trench on the right-center
  const waterMat = new THREE.MeshStandardMaterial({ color: '#29608c', roughness: 0.35, metalness: 0.05 });
  const riverSlab = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.65, 2.86, 2, 0.02), waterMat);
  riverSlab.position.set(0.3, -0.25, 0);
  group.add(riverSlab);

  // Bridge spanning the river cutout
  const woodMat = getPaintedMaterial({ baseColor: '#7a4d2c', pattern: 'wood-planks', seed: 1202, roughness: 0.92, metalness: 0.0 });
  const bridge = new THREE.Mesh(new RoundedBoxGeometry(1.8, 0.16, 1.4, 2, 0.03), woodMat);
  bridge.position.set(0.3, 0.1, 0);
  bridge.castShadow = true;
  addSelectiveInkOutline(bridge, 1.025, 0x11131a);
  group.add(bridge);

  // Physical 3D Graphic-in-World Speech Signs ("HALT!" vs "ALÁ!") framed for 9:16 portrait
  const signLeft = buildSignboard('«¡HALT!»', { width: 0.96, height: 0.44, bg: '#382417', ink: '#f2e2c4', subtext: 'ALEMÁN', subtextColor: '#ffd84a' });
  signLeft.position.set(-0.68, 2.18, -0.2);
  group.add(signLeft);

  const signRight = buildSignboard('«¡ALÁ!»', { width: 0.96, height: 0.44, bg: '#451a18', ink: '#ffe0da', subtext: 'OÍDO TURCO', subtextColor: '#ff9b8f' });
  signRight.position.set(0.68, 1.92, -0.2);
  group.add(signRight);

  // 3D Acoustic Confusion Arrow connecting the two signs
  const arrowMat = new THREE.MeshStandardMaterial({ color: '#ffd84a', roughness: 0.45, emissive: '#664a00', emissiveIntensity: 0.4 });
  const shaft = new THREE.Mesh(new RoundedBoxGeometry(0.45, 0.08, 0.08, 2, 0.02), arrowMat);
  shaft.position.set(0, 2.05, -0.2);
  shaft.rotation.z = -0.24;
  addSelectiveInkOutline(shaft, 1.04);
  group.add(shaft);

  // Trees on top surface
  for (const [tx, tz] of [[-2.6, -0.9], [2.5, -0.8]]) {
    const t = buildStylizedTree({ height: 2.1, foliageColor: '#2d3f32', seed: 1210 });
    t.position.set(tx, 0, tz);
    group.add(t);
  }

  return group;
}
