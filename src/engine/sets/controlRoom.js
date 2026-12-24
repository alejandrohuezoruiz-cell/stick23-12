import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { getPaintedMaterial, addSelectiveInkOutline } from '../materials/painted.js';

/**
 * Stylized Control Room with live animated emissive monitors (for screenReveal & control-room-blue).
 */
export function buildControlRoom(opts = {}) {
  const group = new THREE.Group();
  group.name = 'set_controlRoom';

  const floorMat = getPaintedMaterial({
    baseColor: '#252c40',
    accentColor: '#1a2030',
    pattern: 'metal-panels',
    repeat: [4, 4],
    seed: 1901,
    roughness: 0.92,
    metalness: 0.0,
    inkLines: false,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const wallMat = getPaintedMaterial({ baseColor: '#1b2236', pattern: 'metal-panels', repeat: [3, 2], seed: 1902, roughness: 0.92, metalness: 0.0 });
  const backWall = new THREE.Mesh(new RoundedBoxGeometry(7.2, 4.8, 0.3, 2, 0.04), wallMat);
  backWall.position.set(0, 2.4, -2.4);
  group.add(backWall);

  // Main giant screen (can display WebGLRenderTarget during screenReveal!)
  const screenMat = new THREE.MeshBasicMaterial({ color: '#14385c' });
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.55), screenMat);
  screenMesh.position.set(0, 2.15, -2.18);
  screenMesh.name = 'screen_target';
  group.add(screenMesh);

  const screenBezel = new THREE.Mesh(
    new RoundedBoxGeometry(2.75, 1.78, 0.16, 2, 0.04),
    new THREE.MeshStandardMaterial({ color: '#131722', roughness: 0.92, metalness: 0.0 })
  );
  screenBezel.position.set(0, 2.15, -2.26);
  addSelectiveInkOutline(screenBezel, 1.02, 0x11131a);
  group.add(screenBezel);

  // Console desk
  const desk = new THREE.Mesh(
    new RoundedBoxGeometry(3.2, 0.88, 0.85, 2, 0.04),
    getPaintedMaterial({ baseColor: '#2b334a', pattern: 'metal-panels', seed: 1903 })
  );
  desk.position.set(0, 0.44, -1.1);
  desk.castShadow = true;
  addSelectiveInkOutline(desk, 1.02);
  group.add(desk);

  // Glowing floor ring
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.24, 32),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#36e0ff').multiplyScalar(1.6), side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, 0.02, 0.3);
  group.add(ring);

  return group;
}
