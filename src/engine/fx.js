import * as THREE from 'three';
import { mulberry32, clamp } from './timeline.js';

/**
 * Deterministic, seeded procedural FX manager:
 * - Volumetric god-ray cones
 * - Dust motes / Fire embers / Battlefield smoke puffs / Autumn leaves
 * - Muzzle flashes & ink impact burst lines
 */
export class ProceduralFXManager {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'fx_layer';
    this.scene.add(this.group);

    // 1. Volumetric God-Ray Shaft
    const rayGeo = new THREE.ConeGeometry(2.1, 7.5, 24, 1, true);
    this.godRayMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color('#fff2d6') },
        uTime: { value: 0 },
        uOpacity: { value: 0.16 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying float vY;
        void main() {
          vUv = uv;
          vY = uv.y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vUv;
        varying float vY;
        void main() {
          float beamFade = smoothstep(0.0, 0.35, vY) * smoothstep(1.0, 0.25, vY);
          float streak = 0.65 + 0.35 * sin(vUv.x * 28.0 + uTime * 0.6);
          float alpha = beamFade * streak * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.godRayMesh = new THREE.Mesh(rayGeo, this.godRayMat);
    this.godRayMesh.position.set(1.3, 2.2, -0.3);
    this.godRayMesh.rotation.z = 0.68;
    this.godRayMesh.visible = false;
    this.group.add(this.godRayMesh);

    // 2. Pooled Particles (InstancedMesh for dust/embers/smoke/leaves with soft radial alpha)
    const pCanvas = document.createElement('canvas');
    pCanvas.width = 64;
    pCanvas.height = 64;
    const pctx = pCanvas.getContext('2d');
    const pgrad = pctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    pgrad.addColorStop(0, 'rgba(255,255,255,1)');
    pgrad.addColorStop(0.45, 'rgba(255,255,255,0.65)');
    pgrad.addColorStop(1, 'rgba(255,255,255,0)');
    pctx.fillStyle = pgrad;
    pctx.fillRect(0, 0, 64, 64);
    const pTex = new THREE.CanvasTexture(pCanvas);

    this.maxParticles = 120;
    const pGeo = new THREE.PlaneGeometry(0.065, 0.065);
    this.particleMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: pTex,
      transparent: true,
      alphaTest: 0.02,
      opacity: 0.82,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.particles = new THREE.InstancedMesh(pGeo, this.particleMat, this.maxParticles);
    this.particles.frustumCulled = false;
    this.group.add(this.particles);

    // Precompute deterministic particle seeds
    const rng = mulberry32(4242);
    this.pSeeds = Array.from({ length: this.maxParticles }, () => ({
      x: (rng() - 0.5) * 7.5,
      y: rng() * 3.8,
      z: (rng() - 0.5) * 6.5,
      vx: (rng() - 0.5) * 0.35,
      vy: 0.15 + rng() * 0.45,
      scale: 0.6 + rng() * 1.6,
      phase: rng() * Math.PI * 2,
    }));

    // 3. Ink Impact Burst Lines (drawn when gunshots/crashes occur)
    this.burstGroup = new THREE.Group();
    const burstMat = new THREE.MeshBasicMaterial({ color: 0xffd84a, side: THREE.DoubleSide });
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.PlaneGeometry(0.04, 0.36), burstMat);
      spike.position.set(Math.cos(ang) * 0.35, Math.sin(ang) * 0.35, 0);
      spike.rotation.z = ang - Math.PI / 2;
      this.burstGroup.add(spike);
    }
    this.burstGroup.visible = false;
    this.group.add(this.burstGroup);

    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();
  }

  update({ fxList = [], preset = {}, frameIndex = 0, fps = 60, localTime = 0, camera }) {
    const timeSec = frameIndex / fps;

    // God-ray visibility
    const showRay = preset.hasGodRay || fxList.some((f) => f.type === 'godray');
    this.godRayMesh.visible = Boolean(showRay);
    if (showRay) {
      this.godRayMat.uniforms.uColor.value.set(preset.godRayColor || '#fff2d6');
      this.godRayMat.uniforms.uTime.value = timeSec;
    }

    // Determine primary particle mode & optional anchor
    let mode = 'dust';
    let activeCount = 45;
    let anchor = null;
    for (const fx of fxList) {
      if (['dust', 'embers', 'smoke', 'leaves', 'sparkles', 'debris', 'feathers'].includes(fx.type)) {
        mode = fx.type;
        activeCount = Math.min(this.maxParticles, fx.count || 60);
        if (Array.isArray(fx.pos)) anchor = fx.pos;
      }
    }
    if (fxList.length === 0) {
      mode = preset.flickerPractical ? 'embers' : 'dust';
      activeCount = preset.flickerPractical ? 55 : 35;
    }

    const camQuat = camera ? camera.quaternion : null;

    for (let i = 0; i < this.maxParticles; i++) {
      if (i >= activeCount) {
        this._dummy.scale.setScalar(0);
        this._dummy.updateMatrix();
        this.particles.setMatrixAt(i, this._dummy.matrix);
        continue;
      }

      const p = this.pSeeds[i];
      let px = p.x;
      let py = p.y;
      let pz = p.z;
      let sc = p.scale;
      let sx = sc;
      let sy = sc;

      if (mode === 'embers') {
        py = ((p.y + timeSec * (0.45 + p.vy)) % 3.8);
        px += Math.sin(timeSec * 2.2 + p.phase) * 0.25;
        this._color.setHex(i % 3 === 0 ? 0xffdf7a : 0xff6a1a).multiplyScalar(1.55);
      } else if (mode === 'smoke') {
        if (anchor) {
          const cyc = ((timeSec * 0.52 + p.phase) % 1);
          px = anchor[0] + Math.sin(cyc * Math.PI * 2 + p.phase) * 0.14;
          py = anchor[1] + cyc * 0.95;
          pz = anchor[2] + Math.cos(cyc * Math.PI * 2 + p.phase) * 0.08;
          sc = p.scale * (1.2 + cyc * 2.0);
        } else {
          py = ((p.y * 0.6 + timeSec * 0.28) % 3.2);
          px += Math.sin(timeSec * 0.7 + p.phase) * 0.45;
          sc = p.scale * 3.8;
        }
        sx = sc;
        sy = sc;
        this._color.setHex(anchor ? 0xf2f6ff : 0x6e7588);
      } else if (mode === 'leaves') {
        py = 3.8 - ((p.y + timeSec * 0.62) % 4.4);
        px += Math.sin(timeSec * 1.9 + p.phase) * 0.55;
        sc = p.scale * 1.65;
        sx = sc * 1.3;
        sy = sc * 0.7;
        this._color.setHex(i % 3 === 0 ? 0xe6a135 : i % 2 === 0 ? 0xd97d28 : 0x4b8a4a);
      } else if (mode === 'debris' || mode === 'feathers') {
        // Comedic pillow feathers bursting outward and fluttering softly downward!
        const origin = anchor || [-0.45, 1.85, -0.85];
        const tLocal = Math.max(0, localTime);
        const burst = Math.min(1.0, tLocal * 1.8);
        const spreadAng = p.phase * 2.0;
        const dist = (0.4 + p.vy * 3.2) * burst;
        px = origin[0] + Math.cos(spreadAng) * dist + Math.sin(timeSec * 3.0 + p.phase) * 0.14;
        py = origin[1] + (0.65 + (p.y / 3.8) * 1.1) * burst - tLocal * tLocal * 0.48;
        pz = origin[2] + Math.sin(spreadAng) * dist * 0.35;
        sx = p.scale * 2.1;
        sy = p.scale * 0.72;
        this._color.setHex(i % 5 === 0 ? 0xffeef2 : 0xffffff);
      } else if (mode === 'sparkles') {
        py = p.y + Math.sin(timeSec * 2.0 + p.phase) * 0.22;
        sc = p.scale * (0.48 + 0.9 * Math.abs(Math.sin(timeSec * 7 + p.phase)));
        sx = sc;
        sy = sc;
        this._color.setHex(i % 2 === 0 ? 0xffe86e : 0x70f0ff).multiplyScalar(1.45);
      } else {
        // Dust motes drifting in beam (matte, never bloomed)
        py = ((p.y + timeSec * 0.08) % 3.4);
        px += Math.sin(timeSec * 0.6 + p.phase) * 0.18;
        this._color.setHex(0xc9bfa8);
      }

      this._dummy.position.set(px, py, pz);
      if (camQuat) this._dummy.quaternion.copy(camQuat);
      if (mode === 'debris' || mode === 'feathers') {
        this._dummy.rotateZ(timeSec * 2.6 + p.phase * 3.0);
      }
      this._dummy.scale.set(sx, sy, sc);
      this._dummy.updateMatrix();
      this.particles.setMatrixAt(i, this._dummy.matrix);
      this.particles.setColorAt(i, this._color);
    }

    this.particles.instanceMatrix.needsUpdate = true;
    if (this.particles.instanceColor) this.particles.instanceColor.needsUpdate = true;
    this.particleMat.opacity =
      mode === 'smoke'
        ? anchor
          ? 0.56
          : 0.22
        : mode === 'dust'
          ? 0.42
          : mode === 'debris' || mode === 'feathers'
            ? 0.94
            : 0.88;

    // Ink impact bursts
    this.burstGroup.visible = false;
    for (const fx of fxList) {
      const dur = fx.duration || 0.34;
      if (fx.type === 'impact-lines' && localTime >= (fx.at || 0) && localTime <= (fx.at || 0) + dur) {
        const p = clamp((localTime - (fx.at || 0)) / dur, 0, 1);
        this.burstGroup.visible = true;
        this.burstGroup.position.set(...(fx.pos || [-0.45, 1.9, -0.5]));
        if (camQuat) this.burstGroup.quaternion.copy(camQuat);
        this.burstGroup.scale.setScalar((fx.scale || 1.25) * (0.55 + p * 1.15));
      }
    }
  }
}
