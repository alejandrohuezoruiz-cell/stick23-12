import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/**
 * Combined Grade + Vignette + Deterministic Film Grain shader pass.
 * Keeps post-chain crisp without extra full-screen passes.
 */
const GradeVignetteGrainShader = {
  uniforms: {
    tDiffuse: { value: null },
    uLift: { value: new THREE.Vector3(0, 0, 0) },
    uGamma: { value: new THREE.Vector3(1, 1, 1) },
    uGain: { value: new THREE.Vector3(1, 1, 1) },
    uSat: { value: 1.05 },
    uVignette: { value: 0.3 },
    uGrainAmount: { value: 0.025 },
    uSeed: { value: 1.0 },
    uFlashColor: { value: new THREE.Vector3(1, 1, 1) },
    uFlashAlpha: { value: 0.0 },
    uMotionBlur: { value: new THREE.Vector2(0, 0) },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec3 uLift;
    uniform vec3 uGamma;
    uniform vec3 uGain;
    uniform float uSat;
    uniform float uVignette;
    uniform float uGrainAmount;
    uniform float uSeed;
    uniform vec3 uFlashColor;
    uniform float uFlashAlpha;
    uniform vec2 uMotionBlur;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec4 tex;
      float blurLen = length(uMotionBlur);
      if (blurLen > 0.0005) {
        // Directional 6-tap GPU motion blur in the same shader pass
        vec4 acc = vec4(0.0);
        acc += texture2D(tDiffuse, clamp(vUv + uMotionBlur * -0.50, 0.0, 1.0));
        acc += texture2D(tDiffuse, clamp(vUv + uMotionBlur * -0.30, 0.0, 1.0));
        acc += texture2D(tDiffuse, clamp(vUv + uMotionBlur * -0.10, 0.0, 1.0));
        acc += texture2D(tDiffuse, clamp(vUv + uMotionBlur *  0.10, 0.0, 1.0));
        acc += texture2D(tDiffuse, clamp(vUv + uMotionBlur *  0.30, 0.0, 1.0));
        acc += texture2D(tDiffuse, clamp(vUv + uMotionBlur *  0.50, 0.0, 1.0));
        tex = acc / 6.0;
      } else {
        tex = texture2D(tDiffuse, vUv);
      }
      vec3 col = tex.rgb;

      // Lift / Gamma / Gain
      col = col * uGain + uLift;
      col = max(col, vec3(0.0));
      col = pow(col, 1.0 / max(uGamma, vec3(0.1)));

      // Saturation
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSat);

      // Vignette
      vec2 centered = vUv - 0.5;
      float dist = dot(centered, centered) * 2.2;
      float vig = 1.0 - smoothstep(0.25, 1.15, dist) * uVignette;
      col *= vig;

      // Deterministic film grain
      float n = hash12(vUv * 1024.0 + vec2(uSeed * 17.31, uSeed * 43.19)) - 0.5;
      col += n * uGrainAmount;

      // Flash cut overlay
      col = mix(col, uFlashColor, clamp(uFlashAlpha, 0.0, 1.0));

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), tex.a);
    }
  `,
};

export class PostChain {
  constructor(renderer, scene, camera, width, height, isSoftwareGl = false) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.width = width;
    this.height = height;
    this.isSoftwareGl = isSoftwareGl;

    // RenderTarget with HalfFloat for clean HDR bloom
    const rt = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType,
      samples: isSoftwareGl ? 0 : 2,
    });
    this.composer = new EffectComposer(renderer, rt);
    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.floor(width / 2), Math.floor(height / 2)),
      0.25,
      0.35,
      1.25
    );
    this.composer.addPass(this.bloomPass);

    this.gradePass = new ShaderPass(GradeVignetteGrainShader);
    this.gradePass.uniforms.uGrainAmount.value = 0.018;
    this.composer.addPass(this.gradePass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);
  }

  setSize(width, height) {
    this.width = width;
    this.height = height;
    this.composer.setSize(width, height);
    this.bloomPass.resolution.set(Math.floor(width / 2), Math.floor(height / 2));
  }

  configureFromPreset(preset, frameIndex, flashAlpha = 0, flashColor = [1, 1, 1], motionBlur = [0, 0]) {
    this.bloomPass.threshold = 1.25;
    this.bloomPass.strength = Math.min(0.28, preset.bloomStrength ?? 0.25);
    this.gradePass.uniforms.uLift.value.set(...preset.grade.lift);
    this.gradePass.uniforms.uGamma.value.set(...preset.grade.gamma);
    this.gradePass.uniforms.uGain.value.set(...preset.grade.gain);
    this.gradePass.uniforms.uSat.value = preset.grade.sat;
    this.gradePass.uniforms.uVignette.value = preset.vignette ?? 0.28;
    this.gradePass.uniforms.uSeed.value = (frameIndex % 1000) + 1;
    this.gradePass.uniforms.uFlashAlpha.value = flashAlpha;
    this.gradePass.uniforms.uFlashColor.value.set(...flashColor);
    this.gradePass.uniforms.uMotionBlur.value.set(motionBlur[0] || 0, motionBlur[1] || 0);
  }

  render(useComposer = true) {
    if (useComposer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  dispose() {
    this.composer.dispose();
  }
}
