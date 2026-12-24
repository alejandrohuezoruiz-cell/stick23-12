import * as THREE from 'three';
import {
  clamp,
  lerp,
  easeInOutSine,
  easeOutExpo,
  deterministicNoise1D,
} from './timeline.js';

const _tmpPos = new THREE.Vector3();
const _tmpLook = new THREE.Vector3();
const _tmpFwd = new THREE.Vector3();
const _tmpRight = new THREE.Vector3();
const _tmpUp = new THREE.Vector3();
const _tmpDeltaPos = new THREE.Vector3();
const _tmpDeltaLook = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);

/**
 * Converts a 35mm-equivalent lens focal length into vertical FOV for a 9:16 portrait sensor.
 */
export function lensToVerticalFov(lensMm = 40) {
  const sensorHeightMm = 36; // vertical portrait sensor height
  const fovRad = 2 * Math.atan(sensorHeightMm / (2 * Math.max(16, lensMm)));
  return THREE.MathUtils.radToDeg(fovRad);
}

/**
 * Determines whether the shot is a macro / exact close-up where the base 1.20x pullback must NOT apply.
 */
export function isMacroOrExactCamera(shotCamera = {}) {
  const move = shotCamera.move || 'pushIn';
  const lens = shotCamera.lens || 40;
  const from = shotCamera.from || [0, 1.45, 3.6];
  const lookAt = shotCamera.lookAt || [0, 1.15, 0];
  const initialDist = Math.hypot(from[0] - lookAt[0], from[1] - lookAt[1], from[2] - lookAt[2]);
  return Boolean(shotCamera.exact === true || move === 'macro' || lens >= 55 || initialDist < 2.0);
}

/**
 * Pure computation of camera position, lookAt, and FOV at localProgress (0..1) without mutating a Three.js camera.
 */
export function computeShotCameraPose(
  shotCamera = {},
  localProgress = 0,
  frameIndex = 0,
  seed = 101,
  distanceScale = 1.0,
  hasActors = true
) {
  const move = shotCamera.move || 'pushIn';
  const from = shotCamera.from || [0, 1.45, 3.6];
  const to = shotCamera.to || [0, 1.40, 3.15];
  const lookAt = shotCamera.lookAt || [0, 1.15, 0];
  const lookAtTo = shotCamera.lookAtTo || lookAt;
  const lens = shotCamera.lens || 40;

  let t = easeInOutSine(localProgress);
  if (move === 'snapZoom' || move === 'whipPan' || move === 'flyTo') {
    t = easeOutExpo(clamp(localProgress * 2.2, 0, 1));
  }

  let px = lerp(from[0], to[0], t);
  let py = lerp(from[1], to[1], t);
  let pz = lerp(from[2], to[2], t);

  let lx = lerp(lookAt[0], lookAtTo[0], t);
  let ly = lerp(lookAt[1], lookAtTo[1], t);
  let lz = lerp(lookAt[2], lookAtTo[2], t);

  // Continuous subtle secondary arc so even short holds keep breathing
  const microArc = Math.sin(localProgress * Math.PI) * 0.04;
  if (move === 'arcLeft') {
    const ang = -0.18 * t;
    const dx = px - lx;
    const dz = pz - lz;
    px = lx + dx * Math.cos(ang) - dz * Math.sin(ang);
    pz = lz + dx * Math.sin(ang) + dz * Math.cos(ang);
  } else if (move === 'arcRight') {
    const ang = 0.18 * t;
    const dx = px - lx;
    const dz = pz - lz;
    px = lx + dx * Math.cos(ang) - dz * Math.sin(ang);
    pz = lz + dx * Math.sin(ang) + dz * Math.cos(ang);
  } else if (move === 'craneUp') {
    py += t * 0.45;
  } else if (move === 'craneDown') {
    py -= t * 0.35;
  } else if (move === 'revealPullback') {
    const p2 = easeInOutSine(localProgress);
    pz = lerp(from[2], to[2] + 1.8, p2);
    py = lerp(from[1], to[1] + 0.55, p2);
  } else if (move === 'pushIn') {
    px += microArc;
  } else if (move === 'orbit') {
    const sweep = shotCamera.orbitAngle ?? 0.65;
    const ang = sweep * (t - 0.5);
    const dx = px - lx;
    const dz = pz - lz;
    px = lx + dx * Math.cos(ang) - dz * Math.sin(ang);
    pz = lz + dx * Math.sin(ang) + dz * Math.cos(ang);
  }

  // Handheld Perlin-style deterministic shake
  if (move === 'handheld' || shotCamera.handheld) {
    const amp = shotCamera.handheldAmp || 0.032;
    px += deterministicNoise1D(frameIndex * 0.22, seed + 1) * amp;
    py += deterministicNoise1D(frameIndex * 0.25, seed + 2) * amp * 0.8;
    lx += deterministicNoise1D(frameIndex * 0.20, seed + 3) * amp * 0.6;
    ly += deterministicNoise1D(frameIndex * 0.23, seed + 4) * amp * 0.6;
  }

  // Always enforce 1.20x safety margin whenever characters are in shot; only skip on explicit object-only macros
  const skipSafety = !hasActors && isMacroOrExactCamera(shotCamera);
  const basePullback = skipSafety ? 1.0 : 1.20;
  const totalScale = basePullback * clamp(distanceScale, 0.7, 1.6);
  px = lx + (px - lx) * totalScale;
  py = Math.max(0.08, ly + (py - ly) * totalScale);
  pz = lz + (pz - lz) * totalScale;

  const targetLens = shotCamera.lensTo != null ? lerp(lens, shotCamera.lensTo, t) : lens;

  return {
    position: [px, py, pz],
    lookAt: [lx, ly, lz],
    fov: lensToVerticalFov(targetLens),
    lens: targetLens,
  };
}

/**
 * Evaluates a quadratic Bezier point between a, ctrl, and b at parameter t.
 */
function quadBezierPoint(a, ctrl, b, t) {
  const inv = 1 - t;
  return [
    inv * inv * a[0] + 2 * inv * t * ctrl[0] + t * t * b[0],
    inv * inv * a[1] + 2 * inv * t * ctrl[1] + t * t * b[1],
    inv * inv * a[2] + 2 * inv * t * ctrl[2] + t * t * b[2],
  ];
}

/**
 * Computes screen-space velocity vector [vx, vy] in UV units from world-space camera deltas.
 */
function computeScreenVelocity2D(posNow, lookNow, posPrev, lookPrev, distFallback = 3.0) {
  _tmpPos.set(posNow[0], posNow[1], posNow[2]);
  _tmpLook.set(lookNow[0], lookNow[1], lookNow[2]);
  _tmpFwd.subVectors(_tmpLook, _tmpPos);
  const dist = Math.max(0.5, _tmpFwd.length() || distFallback);
  _tmpFwd.normalize();

  _tmpRight.crossVectors(_tmpFwd, _worldUp);
  if (_tmpRight.lengthSq() < 0.0001) _tmpRight.set(1, 0, 0);
  else _tmpRight.normalize();
  _tmpUp.crossVectors(_tmpRight, _tmpFwd).normalize();

  // Camera translation + target pan combine into perceived optical flow on screen
  _tmpDeltaPos.set(posNow[0] - posPrev[0], posNow[1] - posPrev[1], posNow[2] - posPrev[2]);
  _tmpDeltaLook.set(lookNow[0] - lookPrev[0], lookNow[1] - lookPrev[1], lookNow[2] - lookPrev[2]);

  const tx = _tmpDeltaPos.dot(_tmpRight) * 0.65 - _tmpDeltaLook.dot(_tmpRight) * 0.85;
  const ty = _tmpDeltaPos.dot(_tmpUp) * 0.65 - _tmpDeltaLook.dot(_tmpUp) * 0.85;
  const zoomZ = _tmpDeltaPos.dot(_tmpFwd) / dist;

  // Normalize to subtle UV motion-blur vector
  let vx = (tx / dist) * 0.9;
  let vy = (ty / dist) * 0.9;

  // If pure rapid zoom (e.g. snapZoom), add slight radial/vertical streak cue
  if (Math.hypot(vx, vy) < 0.001 && Math.abs(zoomZ) > 0.025) {
    vy = clamp(zoomZ * 0.25, -0.025, 0.025);
  }

  return [clamp(vx, -0.055, 0.055), clamp(vy, -0.055, 0.055)];
}

/**
 * Evaluates deterministic camera transform for a shot at localProgress (0..1) and frameIndex.
 * Supports physical Bezier flight from prevShotCamera during the first 0.28s (17f @ 60fps)
 * when transitionIn === 'whipPan' or 'flyTo'.
 * Returns { position, lookAt, fov, screenVelocity2D, isFlying, flightProgress }.
 */
export function evaluateCamera(
  camera,
  shotCamera = {},
  localProgress = 0,
  frameIndex = 0,
  seed = 101,
  distanceScale = 1.0,
  flightOpts = {}
) {
  const {
    prevShotCamera = null,
    prevShotSeed = 101,
    transitionIn = 'cut',
    localFrame = 0,
    fps = 60,
    hasActors = true,
  } = flightOpts;

  const flightDurationSec = flightOpts.flightDurationSec ?? 0.28;
  const flightFrames = Math.max(2, Math.round(flightDurationSec * fps));
  const shouldFly = Boolean(
    prevShotCamera &&
      (transitionIn === 'whipPan' || transitionIn === 'flyTo') &&
      localFrame < flightFrames
  );

  let finalPos;
  let finalLook;
  let finalFov;
  let screenVelocity2D = [0, 0];
  let flightProgress = 1;

  const targetNow = computeShotCameraPose(shotCamera, localProgress, frameIndex, seed, distanceScale, hasActors);

  if (shouldFly) {
    const startPose = computeShotCameraPose(prevShotCamera, 1.0, Math.max(0, frameIndex - localFrame - 1), prevShotSeed, distanceScale, hasActors);
    const destPose = computeShotCameraPose(shotCamera, 0.0, frameIndex, seed, distanceScale, hasActors);

    const rawP = clamp(localFrame / flightFrames, 0, 1);
    const easedP = easeOutExpo(rawP);
    flightProgress = easedP;

    const spanDist = Math.hypot(
      destPose.position[0] - startPose.position[0],
      destPose.position[1] - startPose.position[1],
      destPose.position[2] - startPose.position[2]
    );
    const arcBoost =
      transitionIn === 'flyTo'
        ? clamp(spanDist * 0.14, 0.22, 1.8)
        : clamp(spanDist * 0.05, 0.08, 0.48);

    const ctrlPos = [
      (startPose.position[0] + destPose.position[0]) * 0.5,
      Math.max(0.25, Math.max(startPose.position[1], destPose.position[1]) + arcBoost),
      (startPose.position[2] + destPose.position[2]) * 0.5,
    ];
    const ctrlLook = [
      (startPose.lookAt[0] + destPose.lookAt[0]) * 0.5,
      (startPose.lookAt[1] + destPose.lookAt[1]) * 0.5 + arcBoost * 0.25,
      (startPose.lookAt[2] + destPose.lookAt[2]) * 0.5,
    ];

    finalPos = quadBezierPoint(startPose.position, ctrlPos, destPose.position, easedP);
    finalPos[1] = Math.max(0.08, finalPos[1]);
    finalLook = quadBezierPoint(startPose.lookAt, ctrlLook, destPose.lookAt, easedP);
    finalFov = lerp(startPose.fov, destPose.fov, easedP);

    // Finite-difference velocity along Bezier curve for crisp directional GPU motion blur
    const prevRawP = clamp((localFrame - 1) / flightFrames, 0, 1);
    const prevEasedP = easeOutExpo(prevRawP);
    const prevPos = quadBezierPoint(startPose.position, ctrlPos, destPose.position, prevEasedP);
    const prevLook = quadBezierPoint(startPose.lookAt, ctrlLook, destPose.lookAt, prevEasedP);
    const blurGain = transitionIn === 'whipPan' ? 1.85 : 1.15;
    const rawVel = computeScreenVelocity2D(finalPos, finalLook, prevPos, prevLook, Math.max(1.2, spanDist * 0.4));
    screenVelocity2D = [
      clamp(rawVel[0] * blurGain, -0.055, 0.055),
      clamp(rawVel[1] * blurGain, -0.055, 0.055),
    ];
  } else {
    finalPos = targetNow.position;
    finalLook = targetNow.lookAt;
    finalFov = targetNow.fov;

    // Fast intra-shot snapZoom / whipPan motion blur cue
    const move = shotCamera.move || 'pushIn';
    if (move === 'snapZoom' || move === 'whipPan') {
      const prevProg = clamp(localProgress - 1 / Math.max(15, fps), 0, 1);
      const prevPose = computeShotCameraPose(shotCamera, prevProg, Math.max(0, frameIndex - 1), seed, distanceScale, hasActors);
      screenVelocity2D = computeScreenVelocity2D(finalPos, finalLook, prevPose.position, prevPose.lookAt);
    }
  }

  camera.fov = finalFov;
  camera.updateProjectionMatrix();
  camera.position.set(finalPos[0], finalPos[1], finalPos[2]);
  camera.lookAt(finalLook[0], finalLook[1], finalLook[2]);

  return {
    position: finalPos,
    lookAt: finalLook,
    fov: finalFov,
    screenVelocity2D,
    isFlying: shouldFly,
    flightProgress,
  };
}
