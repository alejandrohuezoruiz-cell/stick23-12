import { POSE_LIBRARY } from './poses.js';
import { clamp, easeOutBack } from '../timeline.js';

function lerp2(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function lerpLimb(a, b, t) {
  return {
    root: lerp2(a.root, b.root, t),
    ctrl: lerp2(a.ctrl, b.ctrl, t),
    end: lerp2(a.end, b.end, t),
  };
}

/**
 * Evaluates a character's deterministic rig state at localTime / frameIndex:
 * - Pose-to-pose snap (4-frame easeOutBack transition)
 * - Idle life (breathing squash ±1.5%, head bob, deterministic blink)
 * - Walk/march/panic-run procedural Bézier pendulum cycles
 * - Squash & stretch on impact
 * @param {object} [opts]
 * @param {string} [opts.pose]
 * @param {string|null} [opts.prevPose]
 * @param {number} [opts.poseAgeFrames]
 * @param {number} [opts.frameIndex]
 * @param {number} [opts.fps]
 * @param {number} [opts.seed]
 * @param {string|null} [opts.cycle]
 * @param {number|null} [opts.impactAtFrame]
 */
export function evaluateRig({
  pose = 'stand',
  prevPose = null,
  poseAgeFrames = 20,
  frameIndex = 0,
  fps = 60,
  seed = 101,
  cycle = null, // 'walk' | 'march' | 'panic-run' | 'float' | null
  impactAtFrame = null,
} = {}) {
  const target = POSE_LIBRARY[pose] || POSE_LIBRARY.stand;
  const from = prevPose && POSE_LIBRARY[prevPose] ? POSE_LIBRARY[prevPose] : target;

  // Pose-to-pose snap over ~0.13s with easeOutBack
  const snapFrames = Math.max(4, Math.round(fps * 0.13));
  const snapT = poseAgeFrames >= snapFrames ? 1 : easeOutBack(clamp(poseAgeFrames / snapFrames, 0, 1));

  let bodyOffset = lerp2(from.bodyOffset, target.bodyOffset, snapT);
  let bodyTilt = from.bodyTilt + (target.bodyTilt - from.bodyTilt) * snapT;
  let headTilt = from.headTilt + (target.headTilt - from.headTilt) * snapT;
  let leftArm = lerpLimb(from.leftArm, target.leftArm, snapT);
  let rightArm = lerpLimb(from.rightArm, target.rightArm, snapT);
  let leftLeg = lerpLimb(from.leftLeg, target.leftLeg, snapT);
  let rightLeg = lerpLimb(from.rightLeg, target.rightLeg, snapT);

  const timeSec = frameIndex / fps;
  const phase = (seed % 97) * 0.13;

  // Idle life: breathing squash ±1.5% at 0.4Hz + subtle head bob
  let squashY = 1 + Math.sin((timeSec * 0.4 + phase) * Math.PI * 2) * 0.015;
  const headBobY = Math.sin((timeSec * 0.8 + phase) * Math.PI * 2) * 0.012;

  // Deterministic blink every ~3.2s for ~0.07s
  const blinkPeriod = Math.max(30, Math.round(fps * 3.2)) + (seed % 45);
  const blinkDur = Math.max(2, Math.round(fps * 0.07));
  const blinkMod = (frameIndex + (seed % 50)) % blinkPeriod;
  const isBlinking = blinkMod < blinkDur;

  // Procedural cycles (0.40s walk/march or 0.27s panic-run regardless of fps)
  if (cycle === 'walk' || cycle === 'march' || pose === 'march') {
    const walkPeriod = Math.max(12, Math.round(fps * 0.4));
    const cyclePhase = ((frameIndex + (seed % walkPeriod)) % walkPeriod) / walkPeriod;
    const ang = cyclePhase * Math.PI * 2;
    const stride = cycle === 'march' || pose === 'march' ? 0.42 : 0.34;
    const liftL = Math.max(0, Math.sin(ang)) * 0.24;
    const liftR = Math.max(0, -Math.sin(ang)) * 0.24;

    bodyOffset[1] += Math.abs(Math.sin(ang)) * 0.08;
    leftLeg = {
      root: [-0.22, 1.98],
      ctrl: [-0.22 + Math.sin(ang) * stride * 0.65, 1.05 + liftL * 0.4],
      end: [-0.20 + Math.sin(ang) * stride, 0.06 + liftL],
    };
    rightLeg = {
      root: [0.22, 1.98],
      ctrl: [0.22 - Math.sin(ang) * stride * 0.65, 1.05 + liftR * 0.4],
      end: [0.20 - Math.sin(ang) * stride, 0.06 + liftR],
    };
    if (pose === 'stand' || pose === 'march') {
      leftArm = {
        root: [-0.46, 3.28],
        ctrl: [-0.72 - Math.sin(ang) * 0.25, 2.55],
        end: [-0.58 - Math.sin(ang) * 0.38, 1.98],
      };
      rightArm = {
        root: [0.46, 3.28],
        ctrl: [0.72 + Math.sin(ang) * 0.25, 2.55],
        end: [0.58 + Math.sin(ang) * 0.38, 1.98],
      };
    }
  } else if (cycle === 'panic-run' || pose === 'panic-run') {
    const runPeriod = Math.max(8, Math.round(fps * 0.27));
    const ang = (((frameIndex + (seed % runPeriod)) % runPeriod) / runPeriod) * Math.PI * 2;
    const stride = 0.62;
    const liftL = Math.max(0, Math.sin(ang)) * 0.38;
    const liftR = Math.max(0, -Math.sin(ang)) * 0.38;
    bodyOffset[1] += Math.abs(Math.sin(ang)) * 0.14;
    leftLeg = {
      root: [-0.22, 1.98],
      ctrl: [-0.25 + Math.sin(ang) * stride * 0.7, 1.15 + liftL * 0.5],
      end: [-0.22 + Math.sin(ang) * stride, 0.08 + liftL],
    };
    rightLeg = {
      root: [0.22, 1.98],
      ctrl: [0.25 - Math.sin(ang) * stride * 0.7, 1.15 + liftR * 0.5],
      end: [0.22 - Math.sin(ang) * stride, 0.08 + liftR],
    };
    leftArm.end[1] += Math.sin(ang * 2) * 0.16;
    rightArm.end[1] -= Math.sin(ang * 2) * 0.16;
  } else if (cycle === 'float' || pose === 'sleep-float') {
    bodyOffset[0] += Math.sin(timeSec * 1.4 + phase) * 0.08;
    bodyOffset[1] += Math.cos(timeSec * 1.1 + phase) * 0.12;
  }

  // Impact squash & stretch over 0.20s
  if (impactAtFrame !== null && impactAtFrame !== undefined) {
    const dfSec = (frameIndex - impactAtFrame) / fps;
    if (dfSec >= 0 && dfSec <= 0.2) {
      if (dfSec < 0.066) squashY *= 0.82;
      else if (dfSec < 0.133) squashY *= 1.1;
      else squashY *= 1.02;
    }
  }

  return {
    bodyOffset,
    bodyTilt,
    headTilt,
    headBobY,
    squashY,
    squashX: 1 / Math.sqrt(squashY),
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    isBlinking,
  };
}
