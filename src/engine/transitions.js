import * as THREE from 'three';
import { clamp, easeInOutSine } from './timeline.js';
import { createPaintedTextures } from './materials/painted.js';

/**
 * Manages shot-to-shot transitions:
 * cut, flashCut, wipeByForeground, dissolve, screenReveal, throughWindow, followObject.
 */
export class TransitionController {
  constructor(overlayScene, width = 1080, height = 1920) {
    this.width = width;
    this.height = height;

    // Foreground wipe object (a painted wooden door/plank sweeping past the lens)
    this.wipeGroup = new THREE.Group();
    const { map: wipeTex } = createPaintedTextures({ baseColor: '#694126', accentColor: '#3d2414', pattern: 'wood-planks', size: 256, brushCount: 140, seed: 991 });
    const wipeMat = new THREE.MeshBasicMaterial({ map: wipeTex });
    this.wipeMesh = new THREE.Mesh(new THREE.PlaneGeometry(1180, 2000), wipeMat);
    this.wipeGroup.position.set(-700, height * 0.5, 5);
    this.wipeGroup.add(this.wipeMesh);
    this.wipeGroup.visible = false;
    overlayScene.add(this.wipeGroup);

    // Dissolve screen quad
    this.dissolveMat = new THREE.MeshBasicMaterial({
      color: 0x090b10,
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
    });
    this.dissolveQuad = new THREE.Mesh(new THREE.PlaneGeometry(1200, 2000), this.dissolveMat);
    this.dissolveQuad.position.set(width * 0.5, height * 0.5, 4);
    this.dissolveQuad.visible = false;
    overlayScene.add(this.dissolveQuad);
  }

  evaluate({ transitionIn = 'cut', localFrame = 0, fps = 60, shotDurationFrames = 90 }) {
    let flashAlpha = 0;
    let flashColor = [1, 1, 1];
    this.wipeGroup.visible = false;
    this.dissolveQuad.visible = false;
    const scale = Math.max(1, fps / 30);

    let motionBlurWeight = 0;
    let isCameraFlight = false;

    if (transitionIn === 'flashCut') {
      const f1 = Math.round(1 * scale);
      const f2 = Math.round(2 * scale);
      if (localFrame < f1) {
        flashAlpha = 0.82;
        flashColor = [1.0, 0.92, 0.72];
      } else if (localFrame < f2) {
        flashAlpha = 0.38;
        flashColor = [1.0, 0.75, 0.45];
      }
    } else if (transitionIn === 'redFlash') {
      const redFrames = Math.round(3 * scale);
      if (localFrame < redFrames) {
        flashAlpha = 0.62 * (1 - localFrame / redFrames);
        flashColor = [0.95, 0.18, 0.15];
      }
    } else if (transitionIn === 'whipPan') {
      const flightFrames = Math.max(2, Math.round(0.28 * fps));
      if (localFrame < flightFrames) {
        isCameraFlight = true;
        motionBlurWeight = Math.pow(1 - localFrame / flightFrames, 1.35);
      }
    } else if (transitionIn === 'flyTo') {
      const flightFrames = Math.max(2, Math.round(0.28 * fps));
      if (localFrame < flightFrames) {
        isCameraFlight = true;
        motionBlurWeight = Math.pow(1 - localFrame / flightFrames, 1.65) * 0.85;
      }
    } else if (transitionIn === 'wipeByForeground') {
      const wipeFrames = Math.round(7 * scale);
      if (localFrame > 0 && localFrame < wipeFrames) {
        this.wipeGroup.visible = true;
        const p = easeInOutSine(localFrame / wipeFrames);
        this.wipeGroup.position.x = THREE.MathUtils.lerp(-580, 1680, p);
      }
    } else if (transitionIn === 'dissolve') {
      const disFrames = Math.round(8 * scale);
      if (localFrame < disFrames) {
        this.dissolveQuad.visible = true;
        this.dissolveMat.opacity = clamp(1 - localFrame / disFrames, 0, 1) * 0.78;
      }
    } else if (transitionIn === 'throughWindow' || transitionIn === 'followObject') {
      const winFrames = Math.round(4 * scale);
      if (localFrame < winFrames) {
        this.dissolveQuad.visible = true;
        this.dissolveMat.opacity = (1 - localFrame / winFrames) * 0.28;
      }
    }

    return { flashAlpha, flashColor, motionBlurWeight, isCameraFlight };
  }
}
