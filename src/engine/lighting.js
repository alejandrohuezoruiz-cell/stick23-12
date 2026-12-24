import * as THREE from 'three';
import { deterministicNoise1D, clamp } from './timeline.js';

/**
 * Named cinematic lighting presets + color grading settings.
 * Mirrors the PDF style bible presets plus fire-disaster for nocturnal combat/campfires.
 */
export const LIGHTING_PRESETS = {
  'day-interior-window': {
    background: '#222836',
    fogColor: '#222836',
    fogDensity: 0.016,
    keyColor: '#fff1dc',
    keyIntensity: 2.1,
    keyPos: [4.5, 6.2, 3.0],
    hemiSky: '#bfd2f2',
    hemiGround: '#4a3036',
    hemiIntensity: 0.55,
    ambientTint: '#d5dff2',
    practicalColor: '#ffe7ba',
    practicalPos: [2.2, 2.8, 0.5],
    practicalIntensity: 2.2,
    bloomStrength: 0.22,
    grade: { lift: [0.0, 0.0, 0.0], gamma: [1.0, 1.0, 1.0], gain: [1.02, 1.0, 0.97], sat: 1.05 },
    vignette: 0.26,
    hasGodRay: true,
    godRayColor: '#fff2d6',
  },
  'night-cell-moon': {
    background: '#070b1a',
    fogColor: '#090f24',
    fogDensity: 0.036,
    keyColor: '#6f86ff',
    keyIntensity: 1.05,
    keyPos: [-3.5, 5.8, 3.5],
    hemiSky: '#2e3f82',
    hemiGround: '#131738',
    hemiIntensity: 0.42,
    ambientTint: '#7a8ecc',
    practicalColor: '#ffb347',
    practicalPos: [0.4, 0.6, 0.4],
    practicalIntensity: 5.5,
    bloomStrength: 0.24,
    grade: { lift: [0.0, 0.0, 0.0], gamma: [0.98, 0.99, 1.02], gain: [1.0, 0.98, 1.04], sat: 1.1 },
    vignette: 0.34,
    hasGodRay: true,
    godRayColor: '#7b94ff',
  },
  'fire-disaster': {
    background: '#060914',
    fogColor: '#0a0f20',
    fogDensity: 0.048,
    keyColor: '#6d88de',
    keyIntensity: 0.92,
    keyPos: [-5.0, 7.5, -3.5],
    hemiSky: '#263666',
    hemiGround: '#2e160d',
    hemiIntensity: 0.4,
    ambientTint: '#8da1d6',
    practicalColor: '#ff7a29',
    practicalPos: [1.2, 0.9, 0.8],
    practicalIntensity: 6.5,
    bloomStrength: 0.25,
    grade: { lift: [0.0, 0.0, 0.0], gamma: [1.0, 0.98, 0.96], gain: [1.04, 0.98, 0.94], sat: 1.12 },
    vignette: 0.36,
    hasGodRay: false,
    flickerPractical: true,
  },
  'vault-gold': {
    background: '#17110b',
    fogColor: '#1b150d',
    fogDensity: 0.025,
    keyColor: '#ffe2a8',
    keyIntensity: 1.95,
    keyPos: [1.8, 6.5, 3.2],
    hemiSky: '#e8c488',
    hemiGround: '#3d2d18',
    hemiIntensity: 0.58,
    ambientTint: '#edd39b',
    practicalColor: '#ffcb6b',
    practicalPos: [0.0, 2.2, 0.0],
    practicalIntensity: 3.8,
    bloomStrength: 0.24,
    grade: { lift: [0.0, 0.0, 0.0], gamma: [1.02, 1.0, 0.96], gain: [1.05, 1.01, 0.94], sat: 1.1 },
    vignette: 0.28,
    hasGodRay: false,
  },
  'canteen-spotlight': {
    background: '#080a10',
    fogColor: '#0a0d14',
    fogDensity: 0.036,
    keyColor: '#fff0d4',
    keyIntensity: 2.05,
    keyPos: [0.0, 6.0, 1.0],
    hemiSky: '#31374a',
    hemiGround: '#14171f',
    hemiIntensity: 0.32,
    ambientTint: '#b4bdd4',
    practicalColor: '#ffe7b3',
    practicalPos: [0.0, 3.5, 0.2],
    practicalIntensity: 4.8,
    bloomStrength: 0.22,
    grade: { lift: [0.0, 0.0, 0.0], gamma: [0.98, 0.98, 1.0], gain: [1.02, 1.0, 0.97], sat: 1.04 },
    vignette: 0.38,
    hasGodRay: true,
    godRayColor: '#fff0d4',
  },
  'control-room-blue': {
    background: '#050914',
    fogColor: '#070d1f',
    fogDensity: 0.03,
    keyColor: '#7bc6ff',
    keyIntensity: 1.25,
    keyPos: [0.0, 3.5, 4.0],
    hemiSky: '#264b9c',
    hemiGround: '#0e1633',
    hemiIntensity: 0.48,
    ambientTint: '#8ab4ff',
    practicalColor: '#36e0ff',
    practicalPos: [0.0, 1.8, -1.6],
    practicalIntensity: 5.2,
    bloomStrength: 0.26,
    grade: { lift: [0.0, 0.0, 0.0], gamma: [0.97, 1.0, 1.04], gain: [0.96, 1.01, 1.06], sat: 1.12 },
    vignette: 0.34,
    hasGodRay: false,
  },
  'space-sun': {
    background: '#03040a',
    fogColor: '#03040a',
    fogDensity: 0.0,
    keyColor: '#ffffff',
    keyIntensity: 2.8,
    keyPos: [8.0, 3.0, 4.0],
    hemiSky: '#162040',
    hemiGround: '#05060c',
    hemiIntensity: 0.2,
    ambientTint: '#dce4ff',
    practicalColor: '#fff6de',
    practicalPos: [6.0, 2.5, -2.0],
    practicalIntensity: 3.5,
    bloomStrength: 0.28,
    grade: { lift: [0.0, 0.0, 0.0], gamma: [1.0, 1.0, 1.02], gain: [1.04, 1.03, 1.03], sat: 1.06 },
    vignette: 0.25,
    hasGodRay: false,
  },
  'exterior-sunny': {
    background: '#86b8db',
    fogColor: '#b5d2e8',
    fogDensity: 0.0055,
    keyColor: '#ffe9c4',
    keyIntensity: 2.25,
    keyPos: [6.5, 9.0, 5.5],
    hemiSky: '#a8d5f5',
    hemiGround: '#63513a',
    hemiIntensity: 0.62,
    ambientTint: '#f5ead6',
    practicalColor: '#fff4d6',
    practicalPos: [0, 6, 0],
    practicalIntensity: 0.0,
    bloomStrength: 0.2,
    grade: { lift: [0.0, 0.0, 0.0], gamma: [1.0, 1.0, 0.99], gain: [1.02, 1.01, 0.98], sat: 1.06 },
    vignette: 0.22,
    hasGodRay: false,
  },
  'exterior-sunset': {
    background: '#e8a864',
    fogColor: '#f0bc7d',
    fogDensity: 0.0045,
    keyColor: '#ffe0a8',
    keyIntensity: 2.35,
    keyPos: [9.0, 5.2, -7.5],
    hemiSky: '#f4c28a',
    hemiGround: '#6b4730',
    hemiIntensity: 0.68,
    ambientTint: '#ffe4be',
    practicalColor: '#ffcb78',
    practicalPos: [0, 6, 0],
    practicalIntensity: 0.0,
    bloomStrength: 0.21,
    grade: { lift: [0.0, 0.0, 0.0], gamma: [1.02, 1.0, 0.96], gain: [1.05, 1.01, 0.95], sat: 1.1 },
    vignette: 0.2,
    hasGodRay: false,
  },
  'dream-night-blue': {
    background: '#101b3d',
    fogColor: '#152554',
    fogDensity: 0.012,
    keyColor: '#9ec0ff',
    keyIntensity: 1.55,
    keyPos: [-2.8, 5.2, 4.2],
    hemiSky: '#5878c9',
    hemiGround: '#3d3048',
    hemiIntensity: 0.72,
    ambientTint: '#b4c9ff',
    practicalColor: '#ffbe66',
    practicalPos: [1.55, 1.35, -1.65],
    practicalIntensity: 6.2,
    bloomStrength: 0.2,
    grade: { lift: [0.01, 0.015, 0.035], gamma: [1.03, 1.02, 1.04], gain: [1.04, 1.02, 1.06], sat: 1.12 },
    vignette: 0.22,
    hasGodRay: true,
    godRayColor: '#93b4ff',
  },
  'dream-void-sapphire': {
    background: '#162d6b',
    fogColor: '#1e3e8a',
    fogDensity: 0.011,
    keyColor: '#b7d4ff',
    keyIntensity: 1.85,
    keyPos: [3.2, 6.5, 4.5],
    hemiSky: '#6b9bff',
    hemiGround: '#243c7a',
    hemiIntensity: 0.88,
    ambientTint: '#c2d8ff',
    practicalColor: '#ffe79c',
    practicalPos: [0, 3.2, -4.0],
    practicalIntensity: 3.5,
    bloomStrength: 0.22,
    grade: { lift: [0.015, 0.025, 0.06], gamma: [1.04, 1.04, 1.07], gain: [1.04, 1.05, 1.08], sat: 1.16 },
    vignette: 0.16,
    hasGodRay: false,
  },
  'phone-glow-night': {
    background: '#101b3d',
    fogColor: '#12204a',
    fogDensity: 0.014,
    keyColor: '#72d1ff',
    keyIntensity: 1.45,
    keyPos: [0.2, 1.6, 2.5],
    hemiSky: '#3b64b8',
    hemiGround: '#232445',
    hemiIntensity: 0.62,
    ambientTint: '#8cd9ff',
    practicalColor: '#5ee3ff',
    practicalPos: [0.0, 1.15, 0.5],
    practicalIntensity: 6.5,
    bloomStrength: 0.24,
    grade: { lift: [0.01, 0.018, 0.04], gamma: [0.98, 1.02, 1.06], gain: [0.98, 1.03, 1.08], sat: 1.14 },
    vignette: 0.24,
    hasGodRay: false,
  },
};

/**
 * Manages the 3-point + practical lighting rig and deterministic intra-shot events.
 */
export class LightingRig {
  constructor(scene, isSoftwareGl = false) {
    this.scene = scene;
    this.isSoftwareGl = isSoftwareGl;

    this.hemi = new THREE.HemisphereLight('#cfe0ff', '#5a3a40', 0.55);
    this.keyLight = new THREE.DirectionalLight('#fff1dc', 2.1);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(isSoftwareGl ? 1024 : 2048, isSoftwareGl ? 1024 : 2048);
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 65;
    const d = 11.5;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.keyLight.shadow.radius = 2.5;

    this.rimLight = new THREE.DirectionalLight('#9ab8ff', 0.45);
    this.rimLight.position.set(-4, 3, -5);

    this.practicalLight = new THREE.PointLight('#ffb347', 4.5, 9.0, 1.8);
    this.practicalLight2 = new THREE.PointLight('#ff6e24', 0.0, 8.0, 1.8);

    this.scene.add(this.hemi, this.keyLight, this.keyLight.target, this.rimLight, this.practicalLight, this.practicalLight2);

    this.currentPresetName = 'day-interior-window';
    this.currentPreset = LIGHTING_PRESETS['day-interior-window'];
    this.activeAmbientColor = new THREE.Color('#dbe4f5');
    this.activeRimColor = new THREE.Color('#ffb347');
    this.activeKeyDir = new THREE.Vector3(0.5, 0.8, 0.4).normalize();
    this.baseKeyOffset = new THREE.Vector3(4.5, 6.2, 3.0);
  }

  /**
   * Shifts directional keyLight and its target to stay centered on the camera lookAt point,
   * preserving crisp dynamic shadows even 80m+ away from the world origin.
   */
  updateShadowTarget(lookAtPos) {
    if (!lookAtPos) return;
    const lx = Array.isArray(lookAtPos) ? lookAtPos[0] : lookAtPos.x;
    const ly = Array.isArray(lookAtPos) ? lookAtPos[1] : lookAtPos.y;
    const lz = Array.isArray(lookAtPos) ? lookAtPos[2] : lookAtPos.z;
    this.keyLight.target.position.set(lx, ly, lz);
    this.keyLight.position.set(
      lx + this.baseKeyOffset.x,
      ly + this.baseKeyOffset.y,
      lz + this.baseKeyOffset.z
    );
    this.keyLight.target.updateMatrixWorld();
  }

  applyPreset(presetName, frameIndex = 0, localTime = 0, events = []) {
    const preset = LIGHTING_PRESETS[presetName] || LIGHTING_PRESETS['day-interior-window'];
    this.currentPresetName = presetName;
    this.currentPreset = preset;

    this.scene.background = new THREE.Color(preset.background);
    if (preset.fogDensity > 0) {
      this.scene.fog = new THREE.FogExp2(preset.fogColor, preset.fogDensity);
    } else {
      this.scene.fog = null;
    }

    this.hemi.color.set(preset.hemiSky);
    this.hemi.groundColor.set(preset.hemiGround);
    this.hemi.intensity = preset.hemiIntensity;

    this.keyLight.color.set(preset.keyColor);
    this.keyLight.intensity = preset.keyIntensity;
    this.baseKeyOffset.set(preset.keyPos[0], preset.keyPos[1], preset.keyPos[2]);
    this.keyLight.position.copy(this.baseKeyOffset);
    this.keyLight.target.position.set(0, 0, 0);
    this.keyLight.target.updateMatrixWorld();
    this.activeKeyDir.copy(this.baseKeyOffset).normalize();

    this.practicalLight.color.set(preset.practicalColor);
    this.practicalLight.position.set(preset.practicalPos[0], preset.practicalPos[1], preset.practicalPos[2]);

    let practIntensity = preset.practicalIntensity;
    if (preset.flickerPractical) {
      const flicker = 0.82 + 0.22 * deterministicNoise1D(frameIndex * 0.35, 912);
      practIntensity *= flicker;
      this.practicalLight2.intensity = 4.0 * (0.85 + 0.2 * deterministicNoise1D(frameIndex * 0.41, 444));
      this.practicalLight2.position.set(-1.6, 1.0, -0.8);
    } else {
      this.practicalLight2.intensity = 0;
    }
    this.practicalLight.intensity = practIntensity;

    this.activeAmbientColor.set(preset.ambientTint);
    this.activeRimColor.set(preset.practicalIntensity > 1 ? preset.practicalColor : preset.keyColor);

    // Process intra-shot deterministic lighting events (e.g. gunfire flash, alarm red, lantern flare)
    for (const ev of events || []) {
      if (localTime >= ev.at && localTime <= ev.at + (ev.duration || 0.25)) {
        const p = clamp((localTime - ev.at) / (ev.duration || 0.25), 0, 1);
        if (ev.type === 'gunshot-flash') {
          const flash = Math.sin(p * Math.PI);
          this.practicalLight2.color.set('#ffe09e');
          this.practicalLight2.position.set(ev.pos ? ev.pos[0] : 0.6, 1.3, ev.pos ? ev.pos[2] : 0.5);
          this.practicalLight2.intensity = 12 * flash;
          this.activeRimColor.set('#ffd27d');
        } else if (ev.type === 'alarm-red') {
          const pulse = 0.5 + 0.5 * Math.sin(localTime * 12);
          this.practicalLight.color.set('#ff2a2a');
          this.practicalLight.intensity = 9 * pulse;
          this.activeRimColor.set('#ff3b30');
        } else if (ev.type === 'explosion-flare') {
          const burst = Math.sin(p * Math.PI);
          this.practicalLight2.color.set('#ff6a1a');
          this.practicalLight2.intensity = 14 * burst;
          this.keyLight.intensity += 0.8 * burst;
        }
      }
    }

    return preset;
  }
}
