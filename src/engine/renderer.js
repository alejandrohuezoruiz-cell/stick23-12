import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function detectSoftwareWebGL() {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

/**
 * Creates a calibrated Three.js WebGLRenderer matching the style bible
 * (ACESFilmicToneMapping, SRGBColorSpace, PCFShadowMap, RoomEnvironment IBL).
 */
export function createEngineRenderer(canvas, width, height, { preserveDrawingBuffer = false, isSoftwareGl = false } = {}) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
    preserveDrawingBuffer,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.autoClear = false;
  return renderer;
}

export function attachStudioEnvironment(renderer, scene) {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.18;
  pmremGenerator.dispose();
  return envTex;
}

/**
 * Software-WebGL GPU fence pacing (afterDraw) so headless Chromium / CPU WebGL
 * never starves the main thread or browser screenshot/click pipeline.
 */
export function afterDraw(renderer, cb, delayMs = 45) {
  const gl = renderer.getContext();
  if (!gl || typeof gl.fenceSync !== 'function') {
    return window.setTimeout(cb, delayMs);
  }
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  let timer = 0;
  const poll = () => {
    const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
    if (state === gl.UNSIGNALED) {
      timer = window.setTimeout(poll, 5);
    } else {
      if (sync) gl.deleteSync(sync);
      timer = window.setTimeout(cb, delayMs);
    }
  };
  timer = window.setTimeout(poll, 5);
  return timer;
}
