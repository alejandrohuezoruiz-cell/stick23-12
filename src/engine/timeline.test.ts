import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  mulberry32,
  hashString,
  deterministicNoise1D,
  parseFilmTimeline,
  evaluateTimelineAtFrame,
  rescaleFilmToDuration,
} from './timeline.js';
import { evaluateRig } from './characters/rig.js';
import { evaluateCamera, lensToVerticalFov } from './camera.js';
import { LIGHTING_PRESETS } from './lighting.js';
import * as THREE from 'three';

const film1788 = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'src/films/ejercito-1788.json'), 'utf8')
);
const filmErizo = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'src/films/erizo-acero-1938.json'), 'utf8')
);

test('mulberry32 and deterministicNoise1D produce identical outputs across runs', () => {
  const r1 = mulberry32(hashString('s01'));
  const r2 = mulberry32(hashString('s01'));
  for (let i = 0; i < 10; i++) {
    assert.equal(r1(), r2());
  }
  assert.equal(deterministicNoise1D(12.34, 99), deterministicNoise1D(12.34, 99));
});

test('ejercito-1788.json parses cleanly at 60 FPS and includes dynamic multi-pose keyframes', () => {
  const tl = parseFilmTimeline(film1788);
  assert.equal(tl.fps, 60);
  assert.equal(tl.shots.length, 17);
  assert.ok(tl.words.length >= 100, 'Expected full Spanish narration words');
  assert.equal(tl.duration, 50.0);
  assert.equal(tl.totalFrames, 3000);

  const dynamicActors = tl.shots.flatMap((s: { actors?: Array<{ poses?: unknown[] }> }) =>
    (s.actors || []).filter((a) => Array.isArray(a.poses) && a.poses.length >= 2)
  );
  assert.ok(dynamicActors.length >= 10, 'Expected dynamic mid-shot pose animations across shots');

  const setsUsed = new Set(tl.shots.map((s: { set?: string }) => s.set));
  assert.equal(setsUsed.has('calibrationRoom'), false, 'ejercito-1788 must not enter calibrationRoom mid-film');
  assert.equal(setsUsed.has('crossSection'), false, 'ejercito-1788 must not show modern blue crossSection blocks');
  const s13 = tl.shots.find((s: { id: string }) => s.id === 's13');
  const s14 = tl.shots.find((s: { id: string }) => s.id === 's14');
  assert.equal(s13?.setOpts?.variant, 'language-clash');
  assert.equal(s14?.setOpts?.variant, 'language-clash');

  const a = evaluateTimelineAtFrame(tl, 840);
  const b = evaluateTimelineAtFrame(tl, 840);
  assert.deepEqual(a, b);
  assert.ok(a.shot);
  assert.ok(a.activeWord);

  // End-frame iris stamp triggers on last frames
  const endState = evaluateTimelineAtFrame(tl, tl.totalFrames - 1);
  assert.equal(endState.endIrisProgress, 1);
});

test('rescaleFilmToDuration adjusts shots, poses, faces, and words proportionally at 60 FPS', () => {
  const rescaled = rescaleFilmToDuration(film1788, 60.0);
  const tl = parseFilmTimeline(rescaled);
  assert.equal(Math.round(tl.duration), 60);
  assert.equal(tl.totalFrames, 3600);
  const firstPoseAt = tl.shots[0].actors[0].poses[1].at;
  assert.ok(firstPoseAt > 0.45, 'Pose timestamps should scale proportionally');
});

test('evaluateRig preserves squash/stretch volume and produces bounded limbs', () => {
  const r = evaluateRig({
    pose: 'shout-with-fist-up',
    prevPose: 'stand',
    poseAgeFrames: 4,
    frameIndex: 30,
    fps: 60,
    seed: 101,
  });
  assert.ok(Math.abs(r.squashX * r.squashX * r.squashY - 1) < 0.001);
  assert.equal(r.leftArm.root.length, 2);
  assert.equal(r.rightArm.end.length, 2);
});

test('evaluateCamera applies 20% pullback and respects distanceScale 0.7x..1.6x', () => {
  const camDefault = new THREE.PerspectiveCamera(40, 9 / 16, 0.1, 100);
  const camNear = new THREE.PerspectiveCamera(40, 9 / 16, 0.1, 100);
  const camFar = new THREE.PerspectiveCamera(40, 9 / 16, 0.1, 100);

  const shotCam = { move: 'pushIn', from: [0, 1.4, 3.0], to: [0, 1.4, 3.0], lookAt: [0, 1.1, 0], lens: 40 };
  evaluateCamera(camDefault, shotCam, 0.5, 10, 101, 1.0);
  evaluateCamera(camNear, shotCam, 0.5, 10, 101, 0.7);
  evaluateCamera(camFar, shotCam, 0.5, 10, 101, 1.6);

  assert.ok(Math.abs(camDefault.position.z - 3.6) < 0.01, `Expected 1.20x pullback (3.6m), got ${camDefault.position.z}`);
  assert.ok(camNear.position.z < camDefault.position.z);
  assert.ok(camFar.position.z > camDefault.position.z);
  assert.ok(Math.abs(camFar.position.z - 5.76) < 0.01, `Expected 1.6x * 3.6 = 5.76m, got ${camFar.position.z}`);
});

test('lensToVerticalFov computes accurate 9:16 portrait vertical FOV', () => {
  const wide = lensToVerticalFov(28);
  const med = lensToVerticalFov(40);
  const macro = lensToVerticalFov(85);
  assert.ok(wide > med && med > macro);
  assert.ok(wide > 60 && wide < 75);
  assert.ok(macro > 20 && macro < 30);
});

test('evaluateCamera bypasses 1.20x pullback for macro/exact/close-up and allows 0.08m ground-level shots', () => {
  const cam = new THREE.PerspectiveCamera(40, 9 / 16, 0.1, 450);

  // Macro via lens >= 55
  evaluateCamera(cam, { move: 'pushIn', from: [0, 0.12, 3.0], to: [0, 0.12, 3.0], lookAt: [0, 0.12, 0], lens: 60 }, 0.5, 1, 101, 1.0);
  assert.ok(Math.abs(cam.position.z - 3.0) < 0.05, `Expected no 1.20x pullback on lens>=55, got z=${cam.position.z}`);
  assert.ok(Math.abs(cam.position.y - 0.12) < 0.01, `Expected low ground shot y=0.12 (>=0.08), got y=${cam.position.y}`);

  // Extreme ground clamp to 0.08
  evaluateCamera(cam, { move: 'macro', from: [0, 0.01, 1.4], to: [0, 0.01, 1.4], lookAt: [0, 0.0, 0], lens: 45 }, 0.5, 1, 101, 1.0);
  assert.ok(Math.abs(cam.position.y - 0.08) < 0.001, `Expected y clamped to 0.08, got ${cam.position.y}`);
  assert.ok(Math.abs(cam.position.z - 1.4) < 0.05, `Expected exact distance 1.4m on macro, got ${cam.position.z}`);

  // Exact flag
  evaluateCamera(cam, { move: 'pushIn', exact: true, from: [0, 1.5, 4.0], to: [0, 1.5, 4.0], lookAt: [0, 1.0, 0], lens: 35 }, 0.5, 1, 101, 1.0);
  assert.ok(Math.abs(cam.position.z - 4.0) < 0.05, `Expected exact distance 4.0m when exact=true, got ${cam.position.z}`);
});

test('evaluateCamera whipPan and flyTo perform Bezier flight over 0.28s with non-zero screenVelocity2D', () => {
  const cam = new THREE.PerspectiveCamera(40, 9 / 16, 0.1, 450);
  const prevCam = { move: 'pushIn', from: [-4, 1.2, 4], to: [-4, 1.2, 4], lookAt: [-2, 1.0, 0], lens: 38 };
  const nextCam = { move: 'pushIn', from: [4, 1.5, 4], to: [4, 1.5, 4], lookAt: [2, 1.0, 0], lens: 42 };

  const startFlight = evaluateCamera(cam, nextCam, 0.05, 62, 202, 1.0, {
    prevShotCamera: prevCam,
    prevShotSeed: 101,
    transitionIn: 'whipPan',
    localFrame: 2,
    fps: 60,
  });
  assert.equal(startFlight.isFlying, true);
  assert.ok(Math.hypot(startFlight.screenVelocity2D[0], startFlight.screenVelocity2D[1]) > 0.005, 'Expected non-zero motion blur velocity during whipPan');

  const afterFlight = evaluateCamera(cam, nextCam, 0.4, 82, 202, 1.0, {
    prevShotCamera: prevCam,
    prevShotSeed: 101,
    transitionIn: 'whipPan',
    localFrame: 22,
    fps: 60,
  });
  assert.equal(afterFlight.isFlying, false);
});

test('ejercito-1788 produces 2-3 word captionChunks with accurate timing', () => {
  const tl = parseFilmTimeline(film1788);
  assert.ok(tl.captionChunks.length > 0 && tl.captionChunks.length < tl.words.length);
  for (const ch of tl.captionChunks) {
    assert.ok(ch.words.length >= 1 && ch.words.length <= 3, `Expected 1-3 words per chunk, got ${ch.words.length}: "${ch.text}"`);
    assert.ok(ch.t1 >= ch.t0);
  }
  const st = evaluateTimelineAtFrame(tl, 120);
  assert.ok(st.activeChunk);
  assert.ok(st.activeChunk.text.length > 0);
});

test('exterior-sunset preset and erizo-acero-1938.json meet v2.0 specs with zero gaps or dark exterior presets', () => {
  const sunset = LIGHTING_PRESETS['exterior-sunset'];
  assert.ok(sunset, 'Missing exterior-sunset lighting preset');
  assert.equal(sunset.background, '#e8a864');
  assert.equal(sunset.keyColor, '#ffe0a8');
  assert.equal(sunset.fogColor, '#f0bc7d');
  assert.equal(sunset.fogDensity, 0.0045);

  const tl = parseFilmTimeline(filmErizo);
  assert.equal(tl.fps, 60);
  assert.equal(tl.duration, 53.5);
  assert.equal(tl.shots[0].t0, 0);

  for (let i = 1; i < tl.shots.length; i++) {
    assert.ok(
      Math.abs(tl.shots[i].t0 - tl.shots[i - 1].t1) < 0.001,
      `Gap between ${tl.shots[i - 1].id} (${tl.shots[i - 1].t1}) and ${tl.shots[i].id} (${tl.shots[i].t0})`
    );
  }

  // Ensure exact 8-part narration verbatim
  const fullNarration = tl.shots.map((s: { narration?: string }) => s.narration || '').join(' ').replace(/\s+/g, ' ').trim();
  const expectedNarration = [
    'Puso una estrella de acero tan pesada como un piano frente a tanques… sin atornillarla.',
    'En la frontera checa, un bloque normal era inútil contra tanques pesados.',
    'Un oficial alemán la vio suelta y se rio: «¿Eso es trampa o juguete?».',
    'El inventor ni contestó… y llenó toda la frontera con doscientos mil erizos de acero.',
    'Al pasar, presumió disparándole al erizo… pero las balas rebotaron sin hacerle nada.',
    'Aceleró furioso y lo chocó… pero el erizo solo rodó cayendo otra vez de pie.',
    'Al pisar a fondo, el erizo se metió debajo… levantando el tanque entero en el aire.',
    'Así frenó tanques de veinte toneladas… con la misma forma de un juguete.',
  ].join(' ');
  assert.equal(fullNarration, expectedNarration);

  // Never use vault-gold on exterior shots
  for (const s of tl.shots) {
    assert.notEqual(s.lighting, 'vault-gold', `Shot ${s.id} must not use dark vault-gold`);
    assert.ok(Object.prototype.hasOwnProperty.call(LIGHTING_PRESETS, s.lighting), `Shot ${s.id} uses unknown lighting preset ${s.lighting}`);
    assert.ok(s.camera.from[1] >= 0.08 && s.camera.to[1] >= 0.08, `Shot ${s.id} camera goes below 0.08m floor clamp`);
  }

  // Verify key cinematic features used
  const sets = new Set(tl.shots.map((s: { set?: string }) => s.set));
  assert.ok(sets.has('czechBorderWorld'));
  assert.ok(sets.has('bedroomJack'));
  assert.ok(tl.shots.some((s: { lighting?: string }) => s.lighting === 'exterior-sunset'));
  assert.ok(tl.shots.some((s: { propAnims?: Array<{ xray?: boolean }> }) => (s.propAnims || []).some((p) => p.xray === true)));
  assert.ok(tl.shots.some((s: { propAnims?: Array<{ spinWheels?: unknown }> }) => (s.propAnims || []).some((p) => Boolean(p.spinWheels))));
  assert.ok(tl.captionChunks.every((ch: { words: unknown[] }) => ch.words.length >= 1 && ch.words.length <= 3));
});
