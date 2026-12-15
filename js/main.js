// main.js — scene, choreography and interaction.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildVocabulary, buildAtlas, buildCake, sampleText, PAL, CAKE_H } from './words.js';
import { Sound } from './audio.js';
import { makeSky, makeStars, glowTexture, makeFlame, Sparks, Confetti } from './fx.js';

/* ================================================================ personalisation */
const params = new URLSearchParams(location.search);
const clean = (s, n) => (s || '').replace(/\s+/g, ' ').trim().slice(0, n);
const NAME = clean(params.get('name'), 22) || 'Aditi';
const FROM = clean(params.get('from'), 32);
const MSG = (params.get('msg') || '').trim().slice(0, 700);

const LETTER = MSG || `Happy birthday, ${NAME}! 🎂

Every word on that cake was picked for you: every laugh, every adventure, every inside joke, every wish. Hope this year brings you tons of fun, big wins, great people, and way too much cake.

Thanks for being such an awesome friend. Here's to more laughs, more road trips, and more memories. Have the best day ever! 🎉`;
const SIGN = FROM ? `— ${FROM} ✦` : "— your friend ✦";

/* ================================================================ dom */
const $ = (id) => document.getElementById(id);
const ui = {
  canvas: $('scene'), confetti: $('confetti'), intro: $('intro'), start: $('startBtn'), startLabel: document.querySelector('#startBtn .label'),
  introName: $('introName'), caption: $('caption'), title: $('title'), titleName: $('titleName'),
  wish: $('wish'), mic: $('micBtn'), tap: $('tapBtn'), meter: document.querySelector('#meter span'),
  hud: $('hud'), replay: $('replayBtn'), letterBtn: $('letterBtn'), sound: $('soundBtn'),
  letter: $('letter'), letterText: $('letterText'), letterSign: $('letterSign'), closeLetter: $('closeLetter'),
  customBtn: $('customBtn'), custom: $('custom'), customOut: $('customOut'),
};
ui.introName.textContent = NAME || 'you';
ui.titleName.textContent = NAME ? NAME : 'to you ✦';
if (NAME) document.title = `Happy Birthday, ${NAME} ✦`;

/* ================================================================ renderer */
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: ui.canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  $('fallback').classList.remove('hidden');
  throw e;
}
const PR = Math.min(window.devicePixelRatio || 1, 1.75);
renderer.setPixelRatio(PR);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.localClippingEnabled = true;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 800);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.62, 0.42, 0.32);
composer.addPass(bloom);
composer.addPass(new OutputPass());

/* ================================================================ state */
const state = {
  assemble: 0, morph: 0, spin: 0.1, rot: 0, light: 0, fill: 0, bright: 1, floor: 0,
  phase: 'intro', exploring: false,
};
const rig = { dist: 30, theta: 0.6, phi: 1.08, ty: 2.75, uT: 0, uP: 0, vT: 0, vP: 0, sway: 1 };
const sound = new Sound();
const confetti = new Confetti(ui.confetti);

/* ================================================================ tiny tween engine */
const tweens = new Set();
const ease = {
  linear: (k) => k,
  inOut: (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  out: (k) => 1 - Math.pow(1 - k, 3),
  outBack: (k) => 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2),
};
function tween(dur, fn, e = ease.inOut) {
  return new Promise((res) => tweens.add({ t: 0, dur: Math.max(dur, 1e-4), fn, e, res }));
}
const wait = (s) => tween(s, () => {});
function to(obj, key, target, dur, e = ease.inOut) {
  const from = obj[key];
  return tween(dur, (k) => { obj[key] = from + (target - from) * k; }, e);
}
function stepTweens(dt) {
  for (const tw of [...tweens]) {
    tw.t += dt;
    const k = Math.min(tw.t / tw.dur, 1);
    tw.fn(tw.e(k));
    if (k >= 1) { tweens.delete(tw); tw.res(); }
  }
}

/* ================================================================ world */
scene.add(makeSky());
const sky = scene.children[0];
const stars = makeStars();
scene.add(stars);

scene.add(new THREE.HemisphereLight(0x7a55a8, 0x0a0308, 0.35));
const rim = new THREE.DirectionalLight(0xff6fa8, 1.2);
rim.position.set(-6, 6, -8);
scene.add(rim);
const fillLight = new THREE.DirectionalLight(0xffd6b0, 0);
fillLight.position.set(4, 8, 10);
scene.add(fillLight);
const candleLight = new THREE.PointLight(0xffa860, 0, 0, 1.6);
candleLight.position.set(0, 5.7, 0);
scene.add(candleLight);

const glowTex = glowTexture();
const pinkGlowTex = glowTexture('rgba(255,150,200,0.9)', 'rgba(170,80,255,0.25)');
const floorGlow = new THREE.Mesh(
  new THREE.PlaneGeometry(16, 16),
  new THREE.MeshBasicMaterial({ map: pinkGlowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }),
);
floorGlow.rotation.x = -Math.PI / 2;
floorGlow.position.y = -0.02;
scene.add(floorGlow);

const sparks = new Sparks(5000, { gravity: -1.9, drag: 1.15 });
const smoke = new Sparks(600, { gravity: 0.45, drag: 0.7, grow: 0.7 });
scene.add(sparks.points, smoke.points);
sparks.mat.uniforms.uPR.value = PR;
smoke.mat.uniforms.uPR.value = PR;
stars.material.uniforms.uPR.value = PR;

let words, wordUniforms, cake, flames = [], textW = 10;
const cakeGroup = new THREE.Group();
scene.add(cakeGroup);
const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), -1);

/* ================================================================ word field */
const WORD_VS = /* glsl */`
  attribute vec3 aStart; attribute vec3 aCake; attribute vec3 aRight; attribute vec3 aUp; attribute vec3 aText;
  attribute vec3 aColor; attribute vec4 aUv; attribute vec4 aMisc;
  uniform float uTime, uAssemble, uMorph, uRot, uTextSize, uTextW, uBright;
  varying vec2 vUv; varying vec3 vColor; varying float vAlpha;

  vec3 rotY(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c*p.x + s*p.z, p.y, -s*p.x + c*p.z); }
  float eio(float t){ return t < .5 ? 4.*t*t*t : 1. - pow(-2.*t + 2., 3.) / 2.; }

  void main(){
    float size = aMisc.x, aspect = aMisc.y, delay = aMisc.z, rnd = aMisc.w;
    float ambient = step(1.5, delay);

    // drifting galaxy of words
    vec3 s = aStart;
    float rr = length(s.xz);
    s = rotY(s, uTime * (0.03 + 0.22 / (1.0 + rr * 0.25)));
    s.y += sin(uTime * 0.5 + rnd * 40.0) * 0.3;

    // its place in the cake
    vec3 c = rotY(aCake, uRot);
    vec3 cR = rotY(aRight, uRot), cU = rotY(aUp, uRot);

    // spiral flight: galaxy -> cake
    float raw = (uAssemble - delay * 0.7) / 0.3;
    float t1 = eio(clamp(raw, 0., 1.));
    float ra = length(s.xz), rb = length(c.xz);
    float tha = atan(s.z, s.x), thb = atan(c.z, c.x);
    float dd = mod(tha - thb, 6.2831853) + 6.2831853 * (0.5 + rnd * 0.5);
    float th = tha - dd * t1;
    float r = mix(ra, rb, t1) * (1.0 + 0.25 * sin(3.14159 * t1));
    vec3 p = vec3(cos(th) * r, mix(s.y, c.y, t1) + sin(3.14159 * t1) * (0.8 + 2.2 * rnd), sin(th) * r);
    p = mix(p, c, smoothstep(0.92, 1.0, t1));

    // unravel: cake -> giant text (top of the cake leaves first)
    float md = (1.0 - min(delay, 1.0)) * 0.8 + fract(rnd * 13.7) * 0.2;
    float t2 = eio(clamp((uMorph - md * 0.5) / 0.5, 0., 1.)) * (1.0 - ambient);
    vec3 out_ = normalize(vec3(c.x, (c.y - 2.0) * 0.6, c.z) + 0.0001);
    vec3 swirl = vec3(-out_.z, 0.4, out_.x);
    p = mix(p, aText, t2) + (out_ * (2.5 + 3.5 * rnd) + swirl * 2.0) * sin(3.14159 * t2);

    // orientation: free-floating words face you; cake words hug the surface
    vec3 camR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 camU = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    float w = t1 * (1.0 - t2);
    vec3 R = mix(camR, cR, w), U = mix(camU, cU, w);

    float sz = mix(size * (2.2 + 2.6 * rnd) * (ambient > 0.5 ? 1.0 : 1.0), size, t1);
    sz = mix(sz, uTextSize * (0.75 + 0.5 * rnd), t2);

    vec3 world = p + (R * position.x * aspect + U * position.y) * sz;
    vUv = aUv.xy + uv * aUv.zw;
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);

    // colour & light
    float flash = smoothstep(0.55, 1.0, raw) * exp(-max(raw - 1.0, 0.0) * 4.0);
    float tw = 0.82 + 0.18 * sin(uTime * (1.5 + rnd * 2.0) + rnd * 60.0);
    float xg = clamp(aText.x / max(uTextW, 0.01) + 0.5, 0., 1.);
    vec3 grad = mix(vec3(1.0, 0.35, 0.62), vec3(1.0, 0.72, 0.28), xg);
    vec3 col = mix(aColor, grad, 0.55 * t2);
    float sparkle = t2 * pow(0.5 + 0.5 * sin(uTime * 6.0 + rnd * 90.0), 8.0) * 2.0;
    vColor = col * (tw + flash * 2.6 + sparkle) * uBright;
    float nebula = mix(0.45, 1.0, t1);
    vAlpha = mix(nebula, 1.0, t2) * (ambient > 0.5 ? 0.38 : 1.0);
  }
`;
const WORD_FS = /* glsl */`
  uniform sampler2D uAtlas;
  varying vec2 vUv; varying vec3 vColor; varying float vAlpha;
  void main(){
    float a = texture2D(uAtlas, vUv).a * vAlpha;
    if (a < 0.01) discard;
    gl_FragColor = vec4(vColor * a, a);
  }
`;

function galaxyPoint() {
  const g = () => Math.random() + Math.random() + Math.random() - 1.5;
  const arm = (Math.random() * 3) | 0;
  const r = 3.2 + Math.pow(Math.random(), 0.85) * 14;
  const a = arm * (Math.PI * 2 / 3) + r * 0.42 + g() * 0.45;
  return [Math.cos(a) * r, 2.4 + g() * (0.5 + r * 0.06), Math.sin(a) * r];
}

function buildWords() {
  const vocab = buildVocabulary(NAME);
  const atlas = buildAtlas(vocab.words);
  cake = buildCake(atlas.info, vocab.groups);
  const inst = cake.instances;
  const AMB = 380, N = inst.length, total = N + AMB;
  const A = (k) => new Float32Array(total * k);
  const aStart = A(3), aCake = A(3), aRight = A(3), aUp = A(3), aText = A(3), aColor = A(3), aUv = A(4), aMisc = A(4);
  for (let i = 0; i < total; i++) {
    let w, info;
    if (i < N) {
      const it = inst[i];
      w = it.w; info = atlas.info[w];
      aStart.set(galaxyPoint(), i * 3);
      aCake.set(it.p, i * 3); aRight.set(it.r, i * 3); aUp.set(it.u, i * 3);
      aColor.set(it.c, i * 3);
      aMisc.set([it.s, info.aspect, Math.min(1, it.o * 0.85 + Math.random() * 0.15), Math.random()], i * 4);
    } else {
      w = vocab.groups.main[(Math.random() * vocab.groups.main.length) | 0]; info = atlas.info[w];
      const th = Math.random() * Math.PI * 2, r = 30 + Math.random() * 26;
      const p = [Math.cos(th) * r, -6 + Math.random() * 26, Math.sin(th) * r];
      aStart.set(p, i * 3); aCake.set(p, i * 3); aText.set(p, i * 3);
      const pc = [PAL.pink, PAL.lav, PAL.gold, PAL.sky, PAL.blush][(Math.random() * 5) | 0];
      aColor.set(pc, i * 3);
      aMisc.set([0.22 + Math.random() * 0.2, info.aspect, 2.0, Math.random()], i * 4);
    }
    aUv.set([info.u, info.v, info.w, info.h], i * 4);
  }
  const base = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index;
  geo.setAttribute('position', base.getAttribute('position'));
  geo.setAttribute('uv', base.getAttribute('uv'));
  const add = (name, arr, k) => geo.setAttribute(name, new THREE.InstancedBufferAttribute(arr, k));
  add('aStart', aStart, 3); add('aCake', aCake, 3); add('aRight', aRight, 3); add('aUp', aUp, 3);
  add('aText', aText, 3); add('aColor', aColor, 3); add('aUv', aUv, 4); add('aMisc', aMisc, 4);
  geo.instanceCount = total;

  wordUniforms = {
    uAtlas: { value: atlas.texture }, uTime: { value: 0 }, uAssemble: { value: 0 }, uMorph: { value: 0 },
    uRot: { value: 0 }, uTextSize: { value: 0.085 }, uTextW: { value: 10 }, uBright: { value: 1.7 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: wordUniforms, vertexShader: WORD_VS, fragmentShader: WORD_FS,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  words = new THREE.Mesh(geo, mat);
  words.frustumCulled = false;
  words.renderOrder = 2;
  scene.add(words);
  words.userData = { N, aText };

  // the dark "sponge" inside the words — hides the far side, catches candlelight
  const coreMat = new THREE.MeshStandardMaterial({ color: 0x140a18, roughness: 0.75, metalness: 0.0, emissive: 0x050208, clippingPlanes: [clip] });
  const plateMat = new THREE.MeshStandardMaterial({ color: 0x1a1008, roughness: 0.5, metalness: 0.4, clippingPlanes: [clip] });
  cake.tiers.forEach((t, i) => {
    const h = t.y1 - t.y0;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(t.r - 0.035, t.r - 0.035, h, 96), i === 0 ? plateMat : coreMat);
    m.position.y = (t.y0 + t.y1) / 2;
    cakeGroup.add(m);
  });
  const wickMat = new THREE.MeshBasicMaterial({ color: 0x050303, clippingPlanes: [clip] });
  cake.candles.forEach((c, i) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(c.r - 0.012, c.r - 0.012, c.h, 20), coreMat);
    m.position.set(c.x, c.y + c.h / 2, c.z);
    cakeGroup.add(m);
    const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.09, 6), wickMat);
    wick.position.set(c.x, c.top + 0.04, c.z);
    cakeGroup.add(wick);
    const f = makeFlame(glowTex, i * 1.7);
    f.c = c; f.life = 0;
    scene.add(f.mesh, f.glow);
    flames.push(f);
  });
}

function setTextTargets() {
  const lines = camera.aspect < 0.8 ? ['Happy', 'Birthday', NAME || 'to you'] : ['Happy Birthday', NAME || 'to you'];
  const { N, aText } = words.userData;
  const { points, aspect } = sampleText(lines, N);
  const vh = 2 * rig.dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const vw = vh * camera.aspect;
  textW = Math.min(vw * 0.86, (vh * 0.62) / aspect, 15);
  wordUniforms.uTextW.value = textW;
  wordUniforms.uTextSize.value = THREE.MathUtils.clamp(textW * 0.0075, 0.045, 0.1);
  for (let i = 0; i < N; i++) {
    aText[i * 3] = points[i * 2] * textW;
    aText[i * 3 + 1] = rig.ty + 0.25 + points[i * 2 + 1] * textW;
    aText[i * 3 + 2] = (Math.random() - 0.5) * 0.35;
  }
  words.geometry.attributes.aText.needsUpdate = true;
}

/* ================================================================ fireworks */
const rockets = [];
const FW_COLORS = [PAL.pink, PAL.gold, PAL.lav, PAL.mint, PAL.sky, PAL.white, PAL.rose, PAL.peach];
const tmpV = new THREE.Vector3(), camR = new THREE.Vector3(), camU = new THREE.Vector3(), camF = new THREE.Vector3();
function camBasis() {
  camera.matrixWorld.extractBasis(camR, camU, camF);
  camF.negate();
}
function launch(target, kind) {
  const from = target.clone();
  from.y = -1.5; from.addScaledVector(camR, (Math.random() - 0.5) * 3);
  kind = kind || ['peony', 'peony', 'star', 'ring', 'willow', 'peony'][(Math.random() * 6) | 0];
  const c1 = FW_COLORS[(Math.random() * FW_COLORS.length) | 0], c2 = FW_COLORS[(Math.random() * FW_COLORS.length) | 0];
  rockets.push({ from, target, t: 0, T: 0.9 + Math.random() * 0.4, kind, c1, c2 });
  sound.launch();
}
function randomBurstTarget() {
  camBasis();
  const center = new THREE.Vector3(0, rig.ty + 1, 0).addScaledVector(camF, 7);
  return center.addScaledVector(camR, (Math.random() - 0.5) * 18).addScaledVector(camU, 1.5 + Math.random() * 5);
}
function explode(r) {
  const p = r.target, boost = 3.2;
  const col = (c) => [c[0] * boost, c[1] * boost, c[2] * boost];
  const A = col(r.c1), B = col(r.c2);
  sound.boom();
  if (r.kind === 'star') {
    camBasis();
    const n = 170;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2;
      // five-pointed star outline
      const k = t / (Math.PI * 2) * 10, seg = Math.floor(k), f = k - seg;
      const rad = (j) => (j % 2 ? 2.2 : 5.4);
      const ang = (j) => Math.PI / 2 + (j / 10) * Math.PI * 2;
      const x0 = Math.cos(ang(seg)) * rad(seg), y0 = Math.sin(ang(seg)) * rad(seg);
      const x1 = Math.cos(ang(seg + 1)) * rad(seg + 1), y1 = Math.sin(ang(seg + 1)) * rad(seg + 1);
      tmpV.set(0, 0, 0).addScaledVector(camR, x0 + (x1 - x0) * f).addScaledVector(camU, y0 + (y1 - y0) * f);
      sparks.emit(p.x, p.y, p.z, tmpV.x, tmpV.y + 0.4, tmpV.z, i % 2 ? A : col(PAL.gold), 2.2 + Math.random() * 0.4, 0.19, 0);
    }
  } else if (r.kind === 'ring') {
    camBasis();
    const n = 130, tilt = Math.random() * 0.6;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2;
      tmpV.set(0, 0, 0).addScaledVector(camR, Math.cos(t) * 5.2).addScaledVector(camU, Math.sin(t) * 5.2 * (1 - tilt)).addScaledVector(camF, Math.sin(t) * 3 * tilt);
      sparks.emit(p.x, p.y, p.z, tmpV.x, tmpV.y, tmpV.z, i % 3 ? A : B, 1.9 + Math.random() * 0.5, 0.18, 0);
    }
  } else {
    const willow = r.kind === 'willow';
    const n = willow ? 150 : 190;
    for (let i = 0; i < n; i++) {
      tmpV.randomDirection().multiplyScalar((willow ? 3.8 : 5.0) * (0.75 + Math.random() * 0.35));
      sparks.emit(p.x, p.y, p.z, tmpV.x, tmpV.y, tmpV.z, willow ? col(PAL.gold) : (i % 4 ? A : B),
        willow ? 3.2 + Math.random() : 1.8 + Math.random() * 0.7, willow ? 0.15 : 0.18, willow ? 1 : 0);
    }
  }
  for (let i = 0; i < 60; i++) { // glitter
    tmpV.randomDirection().multiplyScalar(2 + Math.random() * 3);
    sparks.emit(p.x, p.y, p.z, tmpV.x, tmpV.y, tmpV.z, [3, 2.8, 2.5], 1.4 + Math.random() * 1.4, 0.09, 1);
  }
}
function updateRockets(dt) {
  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i];
    r.t += dt;
    const k = Math.min(1, r.t / r.T), e = 1 - Math.pow(1 - k, 2.2);
    tmpV.lerpVectors(r.from, r.target, e);
    for (let j = 0; j < 2; j++) {
      sparks.emit(tmpV.x, tmpV.y, tmpV.z, (Math.random() - 0.5) * 0.4, -0.6 - Math.random(), (Math.random() - 0.5) * 0.4,
        [1.8, 1.3, 0.7], 0.45 + Math.random() * 0.3, 0.07, 0);
    }
    if (k >= 1) { explode(r); rockets.splice(i, 1); }
  }
}
function show(n, spread) {
  for (let i = 0; i < n; i++) setTimeout(() => launch(randomBurstTarget()), i * spread * 1000 + Math.random() * 300);
}

/* ================================================================ candles */
function flameWorld(f, out) {
  const c = Math.cos(state.rot), s = Math.sin(state.rot);
  return out.set(c * f.c.x + s * f.c.z, f.c.top + 0.06, -s * f.c.x + c * f.c.z);
}
async function lightCandles() {
  const order = [1, 2, 3, 4, 5, 6, 0];
  for (const i of order) {
    const f = flames[i];
    sound.ignite();
    flameWorld(f, tmpV);
    for (let k = 0; k < 26; k++) {
      sparks.emit(tmpV.x, tmpV.y + 0.15, tmpV.z, (Math.random() - 0.5) * 2, Math.random() * 2.2, (Math.random() - 0.5) * 2, [2.2, 1.5, 0.7], 0.5 + Math.random() * 0.4, 0.05, 1);
    }
    to(f, 'life', 1, 0.6, ease.outBack);
    await wait(0.32);
  }
}
async function blowOut() {
  sound.whoosh();
  const order = flames.map((_, i) => i).sort(() => Math.random() - 0.5);
  for (const i of order) {
    const f = flames[i];
    to(f, 'life', 0, 0.28, ease.out).then(() => {
      flameWorld(f, tmpV);
      for (let k = 0; k < 40; k++) {
        smoke.emit(tmpV.x + (Math.random() - 0.5) * 0.05, tmpV.y + 0.05, tmpV.z + (Math.random() - 0.5) * 0.05,
          (Math.random() - 0.5) * 0.25, 0.3 + Math.random() * 0.4, (Math.random() - 0.5) * 0.25,
          [0.16, 0.14, 0.18], 1.8 + Math.random() * 1.4, 0.07 + Math.random() * 0.05, 0);
      }
    });
    await wait(0.07);
  }
}

/* ================================================================ mic */
let mic = null, blowResolve = null, windLevel = 0;
async function startMic() {
  try {
    sound.init();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const src = sound.ctx.createMediaStreamSource(stream);
    const an = sound.ctx.createAnalyser();
    an.fftSize = 1024;
    src.connect(an);
    mic = { stream, an, buf: new Float32Array(an.fftSize), acc: 0 };
    ui.mic.textContent = 'listening… now blow! 🌬️';
    ui.mic.classList.add('live');
    document.getElementById('meter').classList.add('on');
  } catch (e) {
    ui.mic.textContent = 'mic unavailable · tap below';
    ui.mic.disabled = true;
  }
}
function stopMic() {
  if (!mic) return;
  mic.stream.getTracks().forEach((t) => t.stop());
  mic = null;
}
function updateMic(dt) {
  if (!mic) { windLevel *= 0.9; return; }
  mic.an.getFloatTimeDomainData(mic.buf);
  let sum = 0;
  for (let i = 0; i < mic.buf.length; i++) sum += mic.buf[i] * mic.buf[i];
  const rms = Math.sqrt(sum / mic.buf.length);
  windLevel = windLevel * 0.7 + rms * 0.3;
  ui.meter.style.transform = `scaleX(${Math.min(1, windLevel * 7)})`;
  if (rms > 0.085) mic.acc += dt; else mic.acc = Math.max(0, mic.acc - dt * 0.6);
  if (mic.acc > 0.3 && blowResolve) { const r = blowResolve; blowResolve = null; r(); }
}
const waitForBlow = () => new Promise((res) => { blowResolve = res; });
function triggerBlow() { if (blowResolve) { const r = blowResolve; blowResolve = null; r(); } }

/* ================================================================ captions & ui helpers */
let capT;
function say(text) {
  clearTimeout(capT);
  ui.caption.classList.remove('show');
  capT = setTimeout(() => {
    ui.caption.textContent = text;
    if (text) ui.caption.classList.add('show');
  }, 650);
}
const showEl = (el, on = true) => el.classList.toggle('hidden', !on);

async function typeLetter() {
  showEl(ui.letter);
  requestAnimationFrame(() => ui.letter.classList.add('open'));
  ui.letterText.textContent = '';
  ui.letterText.classList.remove('done');
  ui.letterSign.textContent = '';
  ui.letterSign.classList.remove('show');
  let skip = false;
  const skipper = () => { skip = true; };
  ui.letterText.addEventListener('click', skipper, { once: true });
  await wait(0.9);
  for (let i = 0; i < LETTER.length; i++) {
    if (skip) { ui.letterText.textContent = LETTER; break; }
    ui.letterText.textContent += LETTER[i];
    const ch = LETTER[i];
    await new Promise((r) => setTimeout(r, ch === '\n' ? 220 : /[.,!]/.test(ch) ? 160 : 26));
  }
  ui.letterSign.textContent = SIGN;
  ui.letterSign.classList.add('show');
  ui.letterText.classList.add('done');
}
function closeLetter() {
  ui.letter.classList.remove('open');
  setTimeout(() => showEl(ui.letter, false), 600);
  if (!state.exploring) startExplore();
}

/* ================================================================ the story */
async function story() {
  state.phase = 'gather';
  sound.init();
  sound.padOn();
  ui.intro.classList.add('leaving');
  setTimeout(() => showEl(ui.intro, false), 1400);

  say('every word I know for happiness…');
  to(rig, 'dist', cakeDist(), 11, ease.inOut);
  to(rig, 'phi', 1.2, 11, ease.inOut);
  to(rig, 'theta', rig.theta - 1.4, 11, ease.inOut);
  to(state, 'floor', 1, 10);
  const chimeTimer = setInterval(() => sound.chime(0.035 + Math.random() * 0.03), 260);
  setTimeout(() => say('every wish, every smile, every tiny spark…'), 3600);
  setTimeout(() => say('I gathered them all, and baked them into something sweet.'), 7400);
  await to(state, 'assemble', 1, 10.5, ease.linear);
  clearInterval(chimeTimer);
  sound.chime(0.08);

  await wait(1.6);
  state.phase = 'candles';
  say("let's light the candles ✦");
  await wait(1.2);
  to(state, 'light', 1, 2.5);
  await lightCandles();
  await wait(0.5);

  say('');
  showEl(ui.title);
  requestAnimationFrame(() => ui.title.classList.add('show'));
  sound.padOff(4);
  const songLen = sound.birthday(0.5);
  await wait(songLen + 0.5);

  state.phase = 'wish';
  say('close your eyes · make a wish 🌠');
  await wait(3.6);
  say('');
  showEl(ui.wish);
  requestAnimationFrame(() => ui.wish.classList.add('show'));
  await waitForBlow();
  stopMic();
  ui.wish.classList.remove('show');
  setTimeout(() => showEl(ui.wish, false), 600);

  state.phase = 'blown';
  await blowOut();
  to(state, 'light', 0, 1.2);
  await wait(1.3);

  // the cake unravels into words of its own
  state.phase = 'celebrate';
  ui.title.classList.remove('show');
  setTextTargets();
  sound.celebrate();
  to(rig, 'theta', Math.round((rig.theta) / (Math.PI * 2)) * Math.PI * 2, 3.5);
  to(rig, 'uT', Math.round(rig.uT / (Math.PI * 2)) * Math.PI * 2, 3.5);
  to(rig, 'uP', 0, 3.5);
  to(rig, 'phi', Math.PI / 2 - 0.04, 3.5);
  to(state, 'fill', 1, 3);
  setTimeout(() => { confetti.cannons(200); show(9, 0.75); }, 1900);
  await to(state, 'morph', 1, 4.6, ease.linear);
  await wait(5.5);

  say('may this year be as sweet as every word on that cake');
  to(rig, 'phi', 1.22, 4);
  await to(state, 'morph', 0, 4.2, ease.linear);
  say('');
  ui.title.classList.add('show');
  confetti.rain(140);
  to(state, 'light', 1, 2);
  lightCandles();
  show(4, 0.6);
  await wait(2.2);
  typeLetter();
}

function startExplore() {
  state.exploring = true;
  showEl(ui.hud);
  requestAnimationFrame(() => ui.hud.classList.add('show'));
  setInterval(() => { if (!document.hidden && rockets.length < 3) launch(randomBurstTarget()); }, 4200);
}

/* ================================================================ input */
let drag = null;
ui.canvas.addEventListener('pointerdown', (e) => {
  drag = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 };
  ui.canvas.setPointerCapture(e.pointerId);
});
ui.canvas.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.moved += Math.abs(dx) + Math.abs(dy);
  drag.x = e.clientX; drag.y = e.clientY;
  if (state.phase === 'celebrate') return;
  rig.vT = -dx * 0.006; rig.vP = -dy * 0.004;
  rig.uT += rig.vT; rig.uP = THREE.MathUtils.clamp(rig.uP + rig.vP, -0.7, 0.35);
});
ui.canvas.addEventListener('pointerup', (e) => {
  if (!drag) return;
  const tap = drag.moved < 8 && performance.now() - drag.t < 400;
  drag = null;
  if (!tap) return;
  if (state.phase === 'wish' && !ui.wish.classList.contains('hidden')) { triggerBlow(); return; }
  if (state.exploring) {
    const ndc = new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, camera);
    const p = ray.ray.origin.clone().addScaledVector(ray.ray.direction, rig.dist * 1.25);
    p.y = Math.max(p.y, 2.5);
    launch(p);
  }
});
addEventListener('wheel', (e) => {
  if (state.phase === 'intro' || state.phase === 'gather') return;
  rig.dist = THREE.MathUtils.clamp(rig.dist + e.deltaY * 0.01, cakeDist() * 0.6, cakeDist() * 1.6);
}, { passive: true });

ui.start.addEventListener('click', () => { if (state.phase === 'intro') story(); });
ui.tap.addEventListener('click', triggerBlow);
ui.mic.addEventListener('click', startMic);
ui.closeLetter.addEventListener('click', closeLetter);
ui.letterBtn.addEventListener('click', () => typeLetter());
ui.replay.addEventListener('click', () => location.reload());
ui.sound.addEventListener('click', () => {
  sound.setMuted(!sound.muted);
  ui.sound.textContent = sound.muted ? '🔇' : '🔊';
});

// "make one for someone" link builder
ui.customBtn.addEventListener('click', () => ui.custom.classList.toggle('hidden'));
ui.custom.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = new FormData(ui.custom);
  const q = new URLSearchParams();
  for (const k of ['name', 'from', 'msg']) { const v = (f.get(k) || '').toString().trim(); if (v) q.set(k, v); }
  const url = `${location.origin}${location.pathname}${q.toString() ? '?' + q : ''}`;
  ui.customOut.value = url;
  ui.customOut.classList.remove('hidden');
  try { await navigator.clipboard.writeText(url); ui.custom.querySelector('button').textContent = 'copied ✓'; } catch { ui.customOut.select(); }
});

/* ================================================================ layout */
function cakeDist() {
  const a = camera.aspect;
  return Math.max(15.5, 11.5 / a);
}
function onResize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  bloom.setSize(innerWidth / 2, innerHeight / 2);
  confetti.resize();
  if (state.phase !== 'intro' && state.phase !== 'gather') rig.dist = cakeDist();
  if (words && state.morph > 0) setTextTargets();
}
addEventListener('resize', onResize);

/* ================================================================ loop */
const clock = new THREE.Clock();
let time = 0;
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  time += dt;
  stepTweens(dt);
  updateMic(dt);

  state.rot += dt * state.spin;
  cakeGroup.rotation.y = state.rot;

  if (wordUniforms) {
    wordUniforms.uTime.value = time;
    wordUniforms.uAssemble.value = state.assemble;
    wordUniforms.uMorph.value = state.morph;
    wordUniforms.uRot.value = state.rot;
  }
  // the dark core grows with the words, and dissolves when they leave
  const yA = (state.assemble - 0.37) / 0.119;
  const yM = CAKE_H * (1 - state.morph * 2.6);
  clip.constant = Math.min(yA, yM) - 0.02;

  for (const f of flames) {
    flameWorld(f, tmpV);
    const wind = Math.min(0.6, windLevel * 5);
    const life = Math.max(0, f.life * (1 - wind * (0.6 + 0.4 * Math.sin(time * 30 + f.uniforms.uSeed.value))));
    f.uniforms.uLife.value = life;
    f.uniforms.uTime.value = time;
    f.mesh.position.copy(tmpV);
    f.mesh.quaternion.copy(camera.quaternion);
    f.mesh.visible = life > 0.01;
    f.glow.position.set(tmpV.x, tmpV.y + 0.16, tmpV.z);
    f.glow.material.opacity = life * (0.8 + 0.2 * Math.sin(time * 9 + f.uniforms.uSeed.value));
    f.glow.visible = life > 0.01;
  }
  const lit = flames.reduce((a, f) => a + f.life, 0) / Math.max(1, flames.length);
  candleLight.intensity = 16 * lit * (0.9 + 0.1 * Math.sin(time * 17));
  fillLight.intensity = 1.2 * state.fill;
  floorGlow.material.opacity = 0.12 * state.floor + 0.1 * lit;
  sky.material.uniforms.uTime.value = time;
  sky.material.uniforms.uWarm.value = lit;
  stars.material.uniforms.uTime.value = time;

  updateRockets(dt);
  sparks.update(dt, time);
  smoke.update(dt, time);
  confetti.update(dt);

  // camera rig
  if (!drag) {
    rig.vT *= 0.94; rig.vP *= 0.9;
    rig.uT += rig.vT; rig.uP = THREE.MathUtils.clamp(rig.uP + rig.vP, -0.7, 0.35);
  }
  if (state.phase === 'intro') rig.theta -= dt * 0.05;
  const th = rig.theta + rig.uT + Math.sin(time * 0.13) * 0.06 * rig.sway;
  const ph = THREE.MathUtils.clamp(rig.phi + rig.uP + Math.sin(time * 0.21) * 0.015, 0.3, 1.62);
  camera.position.set(
    rig.dist * Math.sin(ph) * Math.sin(th),
    rig.ty + rig.dist * Math.cos(ph),
    rig.dist * Math.sin(ph) * Math.cos(th),
  );
  camera.lookAt(0, rig.ty, 0);

  composer.render();
}

/* ================================================================ boot */
async function boot() {
  const fontLoads = [
    '700 48px "Dancing Script"', 'italic 600 48px "Cormorant Garamond"', '400 48px "Great Vibes"',
  ].map((f) => document.fonts.load(f).catch(() => {}));
  await Promise.race([Promise.all(fontLoads), new Promise((r) => setTimeout(r, 3500))]);
  buildWords();
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setAnimationLoop(frame);
  ui.start.disabled = false;
  ui.startLabel.textContent = 'Start';
  ui.start.classList.add('ready');

  // debug handle (handy for tweaking from the console)
  window.__bday = { scene, bloom, sky, floorGlow, renderer, state, rig, flames, launch, randomBurstTarget, setTextTargets, to, story, confetti };
  if (params.has('demo')) {
    const d = params.get('demo');
    showEl(ui.intro, false);
    state.phase = 'demo';
    state.assemble = 1; state.floor = 1; rig.dist = cakeDist(); rig.phi = 1.2;
    if (d === 'lit' || d === 'text') { flames.forEach((f) => (f.life = 1)); state.light = 1; showEl(ui.title); ui.title.classList.add('show'); }
    if (d === 'text') { ui.title.classList.remove('show'); rig.phi = Math.PI / 2 - 0.04; rig.theta = 0; setTextTargets(); state.morph = 1; state.fill = 1; flames.forEach((f) => (f.life = 0)); }
  }
}
boot();
