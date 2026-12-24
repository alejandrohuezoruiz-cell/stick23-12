import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { getPaintedMaterial, addSelectiveInkOutline } from '../materials/painted.js';
import { mulberry32 } from '../timeline.js';

function createMoonSkyTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#101b3d');
  g.addColorStop(0.55, '#1d3470');
  g.addColorStop(1, '#3154a6');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Soft stars
  const rng = mulberry32(8123);
  for (let i = 0; i < 48; i++) {
    const sx = rng() * 512;
    const sy = rng() * 340;
    const sr = 1.2 + rng() * 2.4;
    ctx.fillStyle = `rgba(255, 248, 214, ${0.45 + rng() * 0.5})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Full moon + soft halo
  const mx = 168;
  const my = 152;
  const halo = ctx.createRadialGradient(mx, my, 36, mx, my, 128);
  halo.addColorStop(0, 'rgba(255, 242, 189, 0.72)');
  halo.addColorStop(0.45, 'rgba(176, 206, 255, 0.28)');
  halo.addColorStop(1, 'rgba(49, 84, 166, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(mx, my, 128, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(mx, my, 52, 0, Math.PI * 2);
  ctx.fill();
  // Subtle moon craters
  ctx.fillStyle = 'rgba(218, 202, 152, 0.35)';
  ctx.beginPath();
  ctx.arc(mx - 16, my - 10, 11, 0, Math.PI * 2);
  ctx.arc(mx + 14, my + 12, 14, 0, Math.PI * 2);
  ctx.arc(mx + 18, my - 18, 7, 0, Math.PI * 2);
  ctx.fill();

  // Soft painted clouds drifting below moon
  const drawCloud = (cx, cy, sc) => {
    ctx.fillStyle = 'rgba(202, 220, 255, 0.75)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 56 * sc, 20 * sc, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 28 * sc, cy - 10 * sc, 28 * sc, 20 * sc, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 16 * sc, cy - 14 * sc, 34 * sc, 22 * sc, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  drawCloud(360, 220, 1.0);
  drawCloud(130, 355, 0.9);
  drawCloud(395, 390, 0.8);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createClockTexture(text = '02:47') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#182442';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#3b589c';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 244, 116);
  ctx.fillStyle = '#ff6b4a';
  ctx.font = '800 72px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCoffeeMugTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f2e8d5';
  ctx.fillRect(0, 0, 512, 256);
  // Subtle ceramic painted stripes
  ctx.fillStyle = '#c85a32';
  ctx.fillRect(0, 24, 512, 22);
  ctx.fillRect(0, 206, 512, 22);
  // Bold clean CAFÉ print directly on ceramic mug (no sign on stick!)
  ctx.fillStyle = '#2c201b';
  ctx.font = '900 76px "Poppins", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CAFÉ', 256, 130);
  // Tiny heart icon next to it
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createComicBubble(text, { bg = '#ffd84a', ink = '#11131a', border = '#11131a', w = 1.25, h = 0.48, fontSize = 54 } = {}) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 200;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 200);

  ctx.fillStyle = bg;
  ctx.strokeStyle = border;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.roundRect(14, 14, 484, 148, 42);
  ctx.fill();
  ctx.stroke();

  // Small tail
  ctx.beginPath();
  ctx.moveTo(220, 158);
  ctx.lineTo(190, 192);
  ctx.lineTo(268, 158);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cover inner stroke seam
  ctx.fillStyle = bg;
  ctx.fillRect(216, 146, 56, 20);

  ctx.fillStyle = ink;
  ctx.font = `900 ${fontSize}px "Poppins", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 88, 444);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthTest: true });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
}

/**
 * Cozy illuminated nocturnal bedroom (ZERO pure black #000000!):
 * - Vibrant midnight blue walls (#3b528c) so Mister Stick's #11131a black head pops crisply
 * - Big moonlit window (#101b3d -> #3154a6) with full moon & drifting clouds
 * - Wooden bed + animatable flying blanket + warm bedside lamp + CAFÉ mug + night clock 02:47
 * - Offset neighborhood apartment cluster (x = 28) for aerial synchronized jumping sleepers!
 */
export function buildSleepBedroom() {
  const group = new THREE.Group();
  group.name = 'set_sleepBedroom';

  // Warm hardwood plank floor (matte roughness 0.92)
  const floorMat = getPaintedMaterial({
    baseColor: '#8d5f3a',
    accentColor: '#664123',
    pattern: 'wood-planks',
    repeat: [3, 3],
    seed: 3101,
    roughness: 0.92,
    metalness: 0.0,
    grimeBottom: false,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 14), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Soft bedroom rug
  const rug = new THREE.Mesh(
    new THREE.CircleGeometry(1.75, 28),
    getPaintedMaterial({
      baseColor: '#5f76ad',
      accentColor: '#485d91',
      pattern: 'brush',
      seed: 3102,
      roughness: 0.92,
      metalness: 0.0,
      size: 256,
      inkLines: false,
    })
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0.15, 0.012, 0.25);
  rug.receiveShadow = true;
  group.add(rug);

  // Vibrant slate-blue painted walls so black head #11131a stands out unmistakably
  const wallMat = getPaintedMaterial({
    baseColor: '#3c548f',
    accentColor: '#2d4173',
    pattern: 'brush',
    repeat: [2, 1],
    seed: 3103,
    roughness: 0.92,
    metalness: 0.0,
    size: 512,
    inkLines: false,
  });
  const wainscotMat = getPaintedMaterial({
    baseColor: '#634229',
    accentColor: '#472d1b',
    pattern: 'wood-planks',
    repeat: [4, 1],
    seed: 3104,
    roughness: 0.92,
    metalness: 0.0,
    size: 512,
  });

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(11.5, 5.4, 0.28), wallMat);
  backWall.position.set(0, 2.7, -2.96);
  backWall.receiveShadow = true;
  group.add(backWall);

  const wainscot = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.92, 0.34), wainscotMat);
  wainscot.position.set(0, 0.46, -2.92);
  wainscot.receiveShadow = true;
  group.add(wainscot);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 5.4, 9.5), wallMat);
  leftWall.position.set(-4.2, 2.7, 1.4);
  leftWall.receiveShadow = true;
  group.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 5.4, 9.5), wallMat);
  rightWall.position.set(4.2, 2.7, 1.4);
  rightWall.receiveShadow = true;
  group.add(rightWall);

  // Subtle ceiling molding
  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(11.5, 9.5),
    getPaintedMaterial({ baseColor: '#2c3d6b', accentColor: '#223157', pattern: 'brush', seed: 3105, roughness: 0.92, metalness: 0.0, inkLines: false })
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, 5.2, 1.4);
  group.add(ceiling);

  // --- BIG MOONLIT WINDOW (full moon + clouds + stars, bright sapphire blue) ---
  const windowGroup = new THREE.Group();
  windowGroup.name = 'bedroom_window';
  const moonTex = createMoonSkyTexture();
  const skyPane = new THREE.Mesh(
    new THREE.PlaneGeometry(2.55, 1.85),
    new THREE.MeshBasicMaterial({ map: moonTex })
  );
  skyPane.position.set(-0.25, 2.58, -2.79);
  windowGroup.add(skyPane);

  const frameMat = new THREE.MeshStandardMaterial({ color: '#d7e0f2', roughness: 0.92, metalness: 0.0 });
  for (const [fx, fy, fw, fh] of [
    [-0.25, 3.55, 2.8, 0.14],
    [-0.25, 1.61, 2.8, 0.14],
    [-1.58, 2.58, 0.14, 2.08],
    [1.08, 2.58, 0.14, 2.08],
    [-0.25, 2.58, 0.08, 1.85],
    [-0.25, 2.58, 2.55, 0.08],
  ]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, 0.16), frameMat);
    bar.position.set(fx, fy, -2.75);
    windowGroup.add(bar);
  }
  // Soft cozy blue curtains flanking the window
  const curtainMat = getPaintedMaterial({ baseColor: '#506db5', accentColor: '#3a5291', pattern: 'brush', seed: 3107, roughness: 0.92, metalness: 0.0, inkLines: false });
  for (const cx of [-1.72, 1.22]) {
    const curt = new THREE.Mesh(new RoundedBoxGeometry(0.46, 2.35, 0.14, 2, 0.05), curtainMat);
    curt.position.set(cx, 2.52, -2.66);
    windowGroup.add(curt);
  }
  group.add(windowGroup);

  // --- COZY WOODEN BED (`bed_group`) ---
  const bedGroup = new THREE.Group();
  bedGroup.name = 'bed_group';
  const woodMat = getPaintedMaterial({ baseColor: '#8f5f36', accentColor: '#5c3a1d', pattern: 'wood-planks', seed: 3110, roughness: 0.92, metalness: 0.0 });
  const bedFrame = new THREE.Mesh(new RoundedBoxGeometry(2.2, 0.44, 2.85, 2, 0.04), woodMat);
  bedFrame.position.set(-0.45, 0.22, -1.05);
  bedFrame.castShadow = true;
  bedFrame.receiveShadow = true;
  addSelectiveInkOutline(bedFrame, 1.018, 0x11131a);
  bedGroup.add(bedFrame);

  const headboard = new THREE.Mesh(new RoundedBoxGeometry(2.3, 1.18, 0.16, 2, 0.04), woodMat);
  headboard.position.set(-0.45, 0.72, -2.42);
  headboard.castShadow = true;
  addSelectiveInkOutline(headboard, 1.02, 0x11131a);
  bedGroup.add(headboard);

  // Cream mattress (top sits cleanly at y = 0.68)
  const mattress = new THREE.Mesh(
    new RoundedBoxGeometry(2.06, 0.26, 2.66, 3, 0.08),
    new THREE.MeshStandardMaterial({ color: '#ece9df', roughness: 0.92, metalness: 0.0 })
  );
  mattress.position.set(-0.45, 0.55, -1.04);
  mattress.receiveShadow = true;
  bedGroup.add(mattress);

  // Fluffy pillow
  const pillow = new THREE.Mesh(
    new RoundedBoxGeometry(1.48, 0.24, 0.62, 3, 0.1),
    new THREE.MeshStandardMaterial({ color: '#f7f4ec', roughness: 0.92, metalness: 0.0 })
  );
  pillow.position.set(-0.45, 0.78, -1.96);
  pillow.castShadow = true;
  addSelectiveInkOutline(pillow, 1.028, 0x11131a);
  bedGroup.add(pillow);

  // Animatable sky-blue blanket (`bed_blanket`)
  const blanketMat = getPaintedMaterial({
    baseColor: '#5c93d9',
    accentColor: '#3f71b5',
    pattern: 'brush',
    seed: 3112,
    roughness: 0.92,
    metalness: 0.0,
    size: 256,
    inkLines: false,
  });
  const blanket = new THREE.Mesh(new RoundedBoxGeometry(2.08, 0.26, 1.88, 3, 0.09), blanketMat);
  blanket.name = 'bed_blanket';
  blanket.position.set(-0.45, 0.74, -0.58);
  blanket.castShadow = true;
  addSelectiveInkOutline(blanket, 1.022, 0x11131a);
  bedGroup.add(blanket);

  group.add(bedGroup);

  // --- NIGHTSTAND + WARM LAMP + CAFÉ MUG + NIGHT CLOCK 02:47 ---
  const stand = new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.72, 0.68, 2, 0.03), woodMat);
  stand.position.set(1.25, 0.36, -1.92);
  stand.castShadow = true;
  stand.receiveShadow = true;
  addSelectiveInkOutline(stand, 1.022, 0x11131a);
  group.add(stand);

  // Drawer knob
  const knob = new THREE.Mesh(
    new THREE.SphereGeometry(0.04, 10, 8),
    new THREE.MeshStandardMaterial({ color: '#e6b84c', roughness: 0.92, metalness: 0.0 })
  );
  knob.position.set(1.25, 0.5, -1.56);
  group.add(knob);

  // Warm bedside lamp
  const lampBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.13, 0.24, 12),
    new THREE.MeshStandardMaterial({ color: '#d99843', roughness: 0.92, metalness: 0.0 })
  );
  lampBase.position.set(1.48, 0.84, -2.06);
  group.add(lampBase);

  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.26, 0.30, 14),
    new THREE.MeshStandardMaterial({
      color: '#ffebb3',
      emissive: '#ffaa3b',
      emissiveIntensity: 0.72,
      roughness: 0.92,
      metalness: 0.0,
    })
  );
  lampShade.position.set(1.48, 1.12, -2.06);
  group.add(lampShade);

  // Subtle warm glow halo behind lamp
  const lampHalo = new THREE.Mesh(
    new THREE.CircleGeometry(0.68, 20),
    new THREE.MeshBasicMaterial({ color: '#ffc970', transparent: true, opacity: 0.16, depthWrite: false })
  );
  lampHalo.position.set(1.48, 1.12, -2.26);
  group.add(lampHalo);

  // --- HERO COFFEE MUG (`coffee_mug`) with painted CAFÉ ceramic label ---
  const mugGroup = new THREE.Group();
  mugGroup.name = 'coffee_mug';
  mugGroup.position.set(0.98, 0.72, -1.78);
  const mugTex = createCoffeeMugTexture();
  const mugBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.125, 0.115, 0.25, 20, 1, false),
    new THREE.MeshStandardMaterial({ map: mugTex, roughness: 0.92, metalness: 0.0 })
  );
  mugBody.position.y = 0.125;
  mugBody.rotation.y = -Math.PI * 0.5;
  mugBody.castShadow = true;
  addSelectiveInkOutline(mugBody, 1.04, 0x11131a);
  mugGroup.add(mugBody);

  const coffeeLiquid = new THREE.Mesh(
    new THREE.CircleGeometry(0.11, 18),
    new THREE.MeshStandardMaterial({ color: '#3b2012', roughness: 0.92, metalness: 0.0 })
  );
  coffeeLiquid.rotation.x = -Math.PI / 2;
  coffeeLiquid.position.y = 0.238;
  mugGroup.add(coffeeLiquid);

  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(0.068, 0.018, 8, 14, Math.PI),
    new THREE.MeshStandardMaterial({ color: '#f2e8d5', roughness: 0.92, metalness: 0.0 })
  );
  handle.rotation.z = -Math.PI / 2;
  handle.position.set(0.12, 0.125, 0);
  mugGroup.add(handle);

  // Animated steam curls (`coffee_steam`)
  const steamGroup = new THREE.Group();
  steamGroup.name = 'coffee_steam';
  const steamMat = new THREE.MeshBasicMaterial({ color: '#f0f5ff', transparent: true, opacity: 0.52, depthWrite: false });
  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.045 + i * 0.014, 10, 8), steamMat);
    puff.position.set(Math.sin(i * 1.4) * 0.04, 0.34 + i * 0.11, 0);
    puff.name = `steam_puff_${i}`;
    steamGroup.add(puff);
  }
  mugGroup.add(steamGroup);
  group.add(mugGroup);

  // --- NIGHT DIGITAL CLOCK (`night_clock`) showing 02:47 ---
  const clockGroup = new THREE.Group();
  clockGroup.name = 'night_clock';
  clockGroup.position.set(1.36, 0.72, -1.70);
  clockGroup.rotation.y = -0.35;
  const clockBody = new THREE.Mesh(
    new RoundedBoxGeometry(0.32, 0.17, 0.14, 2, 0.03),
    new THREE.MeshStandardMaterial({ color: '#273452', roughness: 0.92, metalness: 0.0 })
  );
  clockBody.position.y = 0.085;
  clockBody.castShadow = true;
  addSelectiveInkOutline(clockBody, 1.04, 0x11131a);
  clockGroup.add(clockBody);

  const clockFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.26, 0.12),
    new THREE.MeshBasicMaterial({ map: createClockTexture('02:47') })
  );
  clockFace.position.set(0, 0.09, 0.073);
  clockGroup.add(clockFace);
  group.add(clockGroup);

  // Resting phone on nightstand (hidden unless shot shows it)
  const bedsidePhone = new THREE.Group();
  bedsidePhone.name = 'bedside_phone';
  bedsidePhone.visible = false;
  bedsidePhone.position.set(1.06, 0.735, -1.66);
  const pBody = new THREE.Mesh(
    new RoundedBoxGeometry(0.14, 0.025, 0.24, 2, 0.01),
    new THREE.MeshStandardMaterial({ color: '#20283d', roughness: 0.92, metalness: 0.0 })
  );
  const pScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.11, 0.2),
    new THREE.MeshBasicMaterial({ color: '#75e0ff' })
  );
  pScreen.rotation.x = -Math.PI / 2;
  pScreen.position.y = 0.014;
  bedsidePhone.add(pBody, pScreen);
  group.add(bedsidePhone);

  // --- CARTOON RED HEART (`cartoon_heart`) for Part 2 heartbeat beat ---
  const heartGroup = new THREE.Group();
  heartGroup.name = 'cartoon_heart';
  heartGroup.visible = false;
  const hShape = new THREE.Shape();
  hShape.moveTo(0, -0.22);
  hShape.bezierCurveTo(0.28, -0.02, 0.34, 0.28, 0.14, 0.28);
  hShape.bezierCurveTo(0.05, 0.28, 0, 0.18, 0, 0.14);
  hShape.bezierCurveTo(0, 0.18, -0.05, 0.28, -0.14, 0.28);
  hShape.bezierCurveTo(-0.34, 0.28, -0.28, -0.02, 0, -0.22);
  const heartGeo = new THREE.ExtrudeGeometry(hShape, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 });
  heartGeo.center();
  const heartMesh = new THREE.Mesh(
    heartGeo,
    new THREE.MeshStandardMaterial({
      color: '#ff3b52',
      emissive: '#d61d34',
      emissiveIntensity: 0.45,
      roughness: 0.72,
      metalness: 0.0,
    })
  );
  addSelectiveInkOutline(heartMesh, 1.07, 0x11131a);
  heartGroup.add(heartMesh);
  // Small proportional 0.28m cartoon heart beating at the side of dormilon's chest (never blocking face!)
  heartGroup.scale.setScalar(0.45);
  heartGroup.userData._baseHeartScale = 0.45;
  heartGroup.position.set(0.22, 1.82, -0.78);
  group.add(heartGroup);

  // --- FLOATING COMIC BUBBLES (hidden by default, NO sticks, cleanly above Santa hat!) ---
  const alertBubble = createComicBubble('¡ALERTA DE CAÍDA!', {
    bg: '#ff4242',
    ink: '#fff7d6',
    border: '#11131a',
    w: 1.55,
    h: 0.56,
    fontSize: 44,
  });
  alertBubble.name = 'alert_bubble';
  alertBubble.visible = false;
  alertBubble.position.set(0.18, 3.06, -0.92);
  group.add(alertBubble);

  const questionBadge = createComicBubble('¿SÍ O NO?', {
    bg: '#ffd84a',
    ink: '#11131a',
    border: '#11131a',
    w: 1.48,
    h: 0.56,
    fontSize: 62,
  });
  questionBadge.name = 'question_badge';
  questionBadge.visible = false;
  questionBadge.position.set(-0.22, 3.02, -0.92);
  group.add(questionBadge);

  // --- NEIGHBORHOOD EXTERIOR CLUSTER (x = 28) for Part 3 aerial shot! ---
  const hood = new THREE.Group();
  hood.name = 'neighborhood_cluster';
  hood.position.set(28, 0, 0);

  // Vibrant sapphire-blue night sky backdrop behind the apartment building
  const hoodSky = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 18),
    new THREE.MeshBasicMaterial({ map: moonTex })
  );
  hoodSky.position.set(0, 5.2, -5.5);
  hood.add(hoodSky);

  const aptMat = getPaintedMaterial({
    baseColor: '#2e4375',
    accentColor: '#203159',
    pattern: 'brush',
    repeat: [2, 2],
    seed: 3150,
    roughness: 0.92,
    metalness: 0.0,
    inkLines: false,
  });
  const building = new THREE.Mesh(new RoundedBoxGeometry(7.2, 8.6, 2.2, 2, 0.08), aptMat);
  building.position.set(0, 4.3, -1.6);
  addSelectiveInkOutline(building, 1.015, 0x11131a);
  hood.add(building);

  // Side flanking buildings for depth
  for (const [bx, bh] of [[-5.6, 6.4], [5.8, 7.2]]) {
    const sideB = new THREE.Mesh(new BoxGeoHelper(3.4, bh, 2.0), aptMat);
    sideB.position.set(bx, bh * 0.5, -2.5);
    hood.add(sideB);
  }

  // Rooftop ledge
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(7.6, 0.42, 2.6),
    new THREE.MeshStandardMaterial({ color: '#1e2c52', roughness: 0.92, metalness: 0.0 })
  );
  roof.position.set(0, 8.75, -1.6);
  hood.add(roof);

  // 6 glowing warm windows with synchronized jumping stickman silhouettes!
  const winGlowMat = new THREE.MeshBasicMaterial({ color: '#ffdf91' });
  const winFrameMat = new THREE.MeshStandardMaterial({ color: '#d7e0f2', roughness: 0.92, metalness: 0.0 });
  const silMat = new THREE.MeshBasicMaterial({ color: '#11131a' });
  let jIdx = 0;
  for (const rowY of [2.1, 4.4, 6.7]) {
    for (const colX of [-1.85, 1.85]) {
      const win = new THREE.Group();
      win.position.set(colX, rowY, -0.46);

      const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.38), winGlowMat);
      win.add(pane);

      // Mini window frame bars
      for (const [fx, fy, fw, fh] of [
        [0, 0.72, 1.9, 0.1],
        [0, -0.72, 1.9, 0.1],
        [-0.9, 0, 0.1, 1.54],
        [0.9, 0, 0.1, 1.54],
      ]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, 0.08), winFrameMat);
        b.position.set(fx, fy, 0.02);
        win.add(b);
      }

      // Mini bed silhouette at bottom of window
      const miniBed = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.34), silMat);
      miniBed.position.set(0, -0.5, 0.03);
      win.add(miniBed);

      // Animated jumping sleeper silhouette!
      const jumper = new THREE.Group();
      jumper.name = `neighbor_jumper_${jIdx++}`;
      jumper.position.set(0, -0.22, 0.04);
      const jHead = new THREE.Mesh(new THREE.CircleGeometry(0.14, 14), silMat);
      jHead.position.y = 0.42;
      const jBody = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.36), silMat);
      jBody.position.y = 0.12;
      const jArmL = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.32), silMat);
      jArmL.position.set(-0.22, 0.28, 0);
      jArmL.rotation.z = 0.65;
      const jArmR = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.32), silMat);
      jArmR.position.set(0.22, 0.28, 0);
      jArmR.rotation.z = -0.65;
      // Wide white cartoon eyes on silhouette for comedy!
      const jEyeMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
      const jEyeL = new THREE.Mesh(new THREE.CircleGeometry(0.036, 8), jEyeMat);
      jEyeL.position.set(-0.05, 0.44, 0.01);
      const jEyeR = jEyeL.clone();
      jEyeR.position.x = 0.05;
      jumper.add(jHead, jBody, jArmL, jArmR, jEyeL, jEyeR);
      win.add(jumper);

      hood.add(win);
    }
  }
  group.add(hood);

  return group;
}

function BoxGeoHelper(w, h, d) {
  return new THREE.BoxGeometry(w, h, d);
}
