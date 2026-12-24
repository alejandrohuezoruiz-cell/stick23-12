import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { getPaintedMaterial, addSelectiveInkOutline } from '../materials/painted.js';
import { buildCrate, buildSignboard } from './propHelpers.js';

/**
 * 1788 General's Command Tent Interior with Tactical Map Table (Graphic-in-world).
 */
export function buildCommandTent(opts = {}) {
  const group = new THREE.Group();
  group.name = 'set_commandTent';

  const floorMat = getPaintedMaterial({ baseColor: '#5c3f28', pattern: 'wood-planks', repeat: [3, 3], seed: 810, roughness: 0.92, metalness: 0.0 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Canvas tent back & side walls (no outline on background architecture)
  const wallMat = getPaintedMaterial({ baseColor: '#c2b599', accentColor: '#8d2f2b', pattern: 'tent-canvas', repeat: [2, 1], seed: 811, roughness: 0.92, metalness: 0.0, inkLines: false });
  const backWall = new THREE.Mesh(new RoundedBoxGeometry(7.2, 4.4, 0.25, 2, 0.04), wallMat);
  backWall.position.set(0, 2.2, -2.5);
  backWall.receiveShadow = true;
  group.add(backWall);

  for (const sx of [-3.5, 3.5]) {
    const sideWall = new THREE.Mesh(new RoundedBoxGeometry(0.25, 4.4, 6.2, 2, 0.04), wallMat);
    sideWall.position.set(sx, 2.2, 0.3);
    sideWall.receiveShadow = true;
    group.add(sideWall);
  }

  // Timber roof beam
  const beamMat = getPaintedMaterial({ baseColor: '#4c301c', pattern: 'wood-planks', seed: 812, roughness: 0.92, metalness: 0.0 });
  const beam = new THREE.Mesh(new RoundedBoxGeometry(7.2, 0.24, 0.24, 2, 0.03), beamMat);
  beam.position.set(0, 3.5, -1.2);
  group.add(beam);

  // Hero Tactical Map Table (center)
  const tableTop = new THREE.Mesh(new RoundedBoxGeometry(1.9, 0.12, 1.15, 2, 0.03), beamMat);
  tableTop.position.set(0, 0.85, 0.1);
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  addSelectiveInkOutline(tableTop, 1.02, 0x11131a);
  group.add(tableTop);

  for (const [lx, lz] of [[-0.82, -0.35], [0.82, -0.35], [-0.82, 0.55], [0.82, 0.55]]) {
    const leg = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.85, 0.11, 2, 0.02), beamMat);
    leg.position.set(lx, 0.425, lz);
    leg.castShadow = true;
    group.add(leg);
  }

  // Physical 3D Map Scroll on table (Graphic-in-world!)
  const mapCanvas = document.createElement('canvas');
  mapCanvas.width = 512;
  mapCanvas.height = 384;
  const ctx = mapCanvas.getContext('2d');
  ctx.fillStyle = '#ddd0b2';
  ctx.fillRect(0, 0, 512, 384);
  ctx.strokeStyle = '#3a2a1d';
  ctx.lineWidth = 6;
  ctx.strokeRect(16, 16, 480, 352);
  // River Timis curve
  ctx.strokeStyle = '#3b6ea5';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(40, 290);
  ctx.bezierCurveTo(180, 240, 310, 120, 470, 90);
  ctx.stroke();
  // Arrows
  ctx.strokeStyle = '#b82525';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(90, 95);
  ctx.lineTo(240, 175);
  ctx.stroke();
  ctx.fillStyle = '#231a17';
  ctx.font = '800 32px Poppins, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ORDEN: SILENCIO', 256, 60);

  const mapTex = new THREE.CanvasTexture(mapCanvas);
  mapTex.colorSpace = THREE.SRGBColorSpace;
  const scroll = new THREE.Mesh(
    new THREE.PlaneGeometry(1.35, 0.88),
    new THREE.MeshStandardMaterial({ map: mapTex, roughness: 0.92, metalness: 0.0 })
  );
  scroll.rotation.x = -Math.PI / 2;
  scroll.position.set(0, 0.925, 0.1);
  group.add(scroll);

  // Brass lantern on table
  const lantern = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.1, 0.24, 8),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffcb6b').multiplyScalar(1.65) })
  );
  lantern.position.set(0.68, 1.04, -0.15);
  group.add(lantern);

  // Wall Banner Sign
  const sign = buildSignboard('SILENCIO ABSOLUTO', { width: 1.9, height: 0.5, subtext: 'CAMPAMENTO IMPERIAL' });
  sign.position.set(0, 2.55, -2.35);
  group.add(sign);

  // Dressing crates & wine shelf
  for (let i = 0; i < 4; i++) {
    const cr = buildCrate(0.48, 820 + i);
    cr.position.set(-2.2 + (i % 2) * 0.55, i >= 2 ? 0.48 : 0, -1.7);
    group.add(cr);
  }

  return group;
}
