import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { getPaintedMaterial, addSelectiveInkOutline } from '../materials/painted.js';
import { buildCrate, buildSignboard, buildSchnappsBarrel } from './propHelpers.js';

/**
 * Interior Room with high barred window + foreground occlusion rail.
 * Used for "Modo Calibración de Personaje" under day-interior-window lighting.
 */
export function buildCalibrationRoom(opts = {}) {
  const group = new THREE.Group();
  group.name = 'set_calibrationRoom';

  const floorMat = getPaintedMaterial({
    baseColor: '#cfc9bc',
    accentColor: '#363b47',
    pattern: 'checker-tiles',
    repeat: [3, 3],
    seed: 101,
    roughness: 0.92,
    metalness: 0.0,
    inkLines: false,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Painted cinder-block back wall (no outline on background architecture!)
  const wallMat = getPaintedMaterial({
    baseColor: '#818c99',
    pattern: 'cinder-blocks',
    repeat: [2, 2],
    seed: 102,
    roughness: 0.92,
    metalness: 0.0,
  });
  const backWall = new THREE.Mesh(new RoundedBoxGeometry(7.0, 4.8, 0.3, 2, 0.04), wallMat);
  backWall.position.set(0, 2.4, -2.2);
  backWall.receiveShadow = true;
  group.add(backWall);

  const sideWall = new THREE.Mesh(new RoundedBoxGeometry(0.3, 4.8, 6.0, 2, 0.04), wallMat);
  sideWall.position.set(2.4, 2.4, 0.2);
  sideWall.receiveShadow = true;
  group.add(sideWall);

  // High window glowing frame on right wall
  const winFrame = new THREE.Mesh(
    new RoundedBoxGeometry(0.36, 1.3, 1.4, 2, 0.04),
    getPaintedMaterial({ baseColor: '#383d47', pattern: 'metal-panels', seed: 103, roughness: 0.92, metalness: 0.0 })
  );
  winFrame.position.set(2.35, 2.9, -0.3);
  group.add(winFrame);

  const winGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 1.0),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff5dc').multiplyScalar(1.35), side: THREE.DoubleSide })
  );
  winGlow.rotation.y = -Math.PI / 2;
  winGlow.position.set(2.16, 2.9, -0.3);
  group.add(winGlow);

  // Calibration poster on back wall (dark matte wood, crisp typography)
  const poster = buildSignboard('MISTER STICK', { width: 1.38, height: 0.44, bg: '#2e2016', ink: '#f2e6cc', subtext: 'ESCALA 4.5 H · #11131A' });
  poster.position.set(0, 2.52, -2.02);
  group.add(poster);

  // Story props with selective ink outlines
  const barrel = buildSchnappsBarrel({ scale: 0.85, outlined: true });
  barrel.position.set(1.25, 0, -1.15);
  group.add(barrel);

  const crate = buildCrate(0.55, 108);
  crate.position.set(-1.3, 0, -1.25);
  addSelectiveInkOutline(crate, 1.03);
  group.add(crate);

  // Foreground occlusion bar (proves characters write depth & occlude behind 3D props!)
  const railMat = getPaintedMaterial({ baseColor: '#333844', pattern: 'metal-panels', seed: 109 });
  const fgPost = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.95, 10), railMat);
  fgPost.position.set(0.45, 0.475, 0.85);
  fgPost.castShadow = true;
  group.add(fgPost);

  const fgRail = new THREE.Mesh(new RoundedBoxGeometry(0.85, 0.07, 0.07, 2, 0.02), railMat);
  fgRail.position.set(0.75, 0.72, 0.85);
  fgRail.castShadow = true;
  group.add(fgRail);

  return group;
}
