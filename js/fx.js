// fx.js — sky, stars, flames, particle sparks, and 2D confetti.
import * as THREE from 'three';

/* ---------------------------------------------------------------- sky dome */
export function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uWarm: { value: 0 } },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: /* glsl */`
      varying vec3 vDir; uniform float uTime; uniform float uWarm;
      void main(){
        float y = vDir.y;
        vec3 top = vec3(0.0004,0.0004,0.0025);
        vec3 mid = vec3(0.0035,0.0009,0.009);
        vec3 low = vec3(0.009,0.0018,0.008);
        vec3 c = mix(low, mid, smoothstep(-0.3,0.15,y));
        c = mix(c, top, smoothstep(0.15,0.8,y));
        // soft aurora ribbons
        float a = sin(vDir.x*3.0 + uTime*0.05) * 0.5 + sin(vDir.z*4.0 - uTime*0.04 + vDir.x*2.0) * 0.5;
        float band = smoothstep(0.35, 0.0, abs(y - 0.28 - a*0.08)) ;
        c += vec3(0.010,0.0025,0.016) * band;
        c += vec3(0.012,0.004,0.0) * uWarm * smoothstep(0.4,-0.2,y);
        gl_FragColor = vec4(c,1.);
      }`,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(300, 48, 24), mat);
}

/* ---------------------------------------------------------------- stars */
export function makeStars(count = 1800) {
  const pos = new Float32Array(count * 3), seed = new Float32Array(count), size = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, r = 90 + Math.random() * 80;
    const s = Math.sqrt(1 - u * u);
    pos.set([Math.cos(th) * s * r, Math.abs(u) * r * 0.9 - 10, Math.sin(th) * s * r], i * 3);
    seed[i] = Math.random() * 100;
    size[i] = Math.random() < 0.06 ? 2.6 : 0.8 + Math.random() * 1.2;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPR: { value: 1 } },
    vertexShader: /* glsl */`
      attribute float aSeed; attribute float aSize; uniform float uTime; uniform float uPR; varying float vA;
      void main(){
        vA = 0.45 + 0.55 * sin(uTime * (0.6 + fract(aSeed)*1.8) + aSeed);
        vec4 mv = modelViewMatrix * vec4(position,1.);
        gl_PointSize = aSize * uPR * 1.6;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying float vA;
      void main(){ float d = length(gl_PointCoord-.5); float a = smoothstep(.5,0.,d); gl_FragColor = vec4(vec3(1.,.93,.98)*a*vA*0.9, a); }`,
  });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  return p;
}

/* ---------------------------------------------------------------- radial glow texture */
export function glowTexture(inner = 'rgba(255,220,170,1)', mid = 'rgba(255,140,80,0.35)') {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner); g.addColorStop(0.25, mid); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ---------------------------------------------------------------- candle flame */
const flameGeo = new THREE.PlaneGeometry(0.26, 0.5);
flameGeo.translate(0, 0.17, 0);
export function makeFlame(glowTex, seed) {
  const uniforms = { uTime: { value: 0 }, uSeed: { value: seed }, uLife: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: /* glsl */`
      varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; uniform float uTime; uniform float uSeed; uniform float uLife;
      void main(){
        vec2 p = vUv * 2.0 - 1.0;
        p.y += 0.45;
        float fl = sin(uTime*13.0+uSeed)*0.6 + sin(uTime*21.0+uSeed*1.7)*0.4;
        p.x += fl * 0.06 * max(p.y, 0.0);
        p.y *= mix(1.25, 0.9, uLife);
        vec2 q = p;
        q.y = q.y > 0.0 ? q.y * 0.52 : q.y * 1.7;
        q.x *= 1.0 + max(p.y, 0.0) * 1.9;
        float d = length(q);
        float outer = smoothstep(0.42, 0.05, d);
        float core = smoothstep(0.26, 0.0, d);
        float hot = smoothstep(0.12, 0.0, length(vec2(q.x, q.y + 0.08)));
        vec3 col = vec3(1.0,0.32,0.06) * outer * 1.4 + vec3(1.0,0.75,0.35) * core * 1.8 + vec3(1.0,0.97,0.9) * hot * 2.2;
        col += vec3(0.15,0.3,1.0) * smoothstep(0.22,0.0,length(vec2(p.x*1.4, p.y + 0.28))) * 0.7;
        float a = clamp(outer + core, 0.0, 1.0) * uLife;
        gl_FragColor = vec4(col * uLife, a);
      }`,
  });
  const mesh = new THREE.Mesh(flameGeo, mat);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0,
  }));
  glow.scale.set(1.5, 1.5, 1);
  return { mesh, glow, uniforms };
}

/* ---------------------------------------------------------------- particle sparks */
export class Sparks {
  constructor(max, { additive = true, gravity = -2.4, drag = 1.1, grow = 0, soft = 1 } = {}) {
    Object.assign(this, { max, gravity, drag, grow, cursor: 0 });
    this.pos = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max);
    this.alpha = new Float32Array(max);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max).fill(1);
    this.twinkle = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo = g;
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uPR: { value: 1 }, uSoft: { value: soft } },
      vertexShader: /* glsl */`
        attribute vec3 aColor; attribute float aSize; attribute float aAlpha;
        uniform float uPR; varying vec3 vC; varying float vA;
        void main(){
          vC = aColor; vA = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position,1.);
          gl_PointSize = aSize * uPR * 260.0 / max(-mv.z, 0.1);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        varying vec3 vC; varying float vA; uniform float uSoft;
        void main(){
          float d = length(gl_PointCoord - .5);
          float a = smoothstep(.5, .5 - .5*uSoft, d);
          a = pow(a, 1.6);
          if (vA * a < 0.003) discard;
          gl_FragColor = vec4(vC * a * vA, a * vA);
        }`,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
  }
  emit(x, y, z, vx, vy, vz, c, life, size, twinkle = 0) {
    const i = this.cursor;
    this.cursor = (i + 1) % this.max;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.col[i * 3] = c[0]; this.col[i * 3 + 1] = c[1]; this.col[i * 3 + 2] = c[2];
    this.life[i] = life; this.maxLife[i] = life; this.size[i] = size; this.twinkle[i] = twinkle;
  }
  update(dt, t) {
    const damp = Math.exp(-this.drag * dt);
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) { this.alpha[i] = 0; continue; }
      this.life[i] -= dt;
      const j = i * 3;
      this.vel[j] *= damp; this.vel[j + 1] = this.vel[j + 1] * damp + this.gravity * dt; this.vel[j + 2] *= damp;
      this.pos[j] += this.vel[j] * dt; this.pos[j + 1] += this.vel[j + 1] * dt; this.pos[j + 2] += this.vel[j + 2] * dt;
      const k = Math.max(0, this.life[i] / this.maxLife[i]);
      let a = Math.min(1, k * 1.6) * Math.min(1, (1 - k) * 12 + 0.2);
      if (this.twinkle[i] > 0) a *= 0.45 + 0.55 * Math.abs(Math.sin(t * 22 + i));
      this.alpha[i] = a;
      if (this.grow) this.size[i] *= 1 + this.grow * dt;
    }
    for (const n of ['position', 'aColor', 'aSize', 'aAlpha']) this.geo.attributes[n].needsUpdate = true;
  }
}

/* ---------------------------------------------------------------- 2D confetti */
const CONF_COLORS = ['#ff7aa8', '#ffc35c', '#b89bff', '#8dffd8', '#8fc2ff', '#fff4ea', '#ff4f8b'];
export class Confetti {
  constructor(canvas) {
    this.c = canvas; this.ctx = canvas.getContext('2d'); this.p = [];
    this.resize();
  }
  resize() {
    this.dpr = Math.min(devicePixelRatio || 1, 2);
    this.c.width = innerWidth * this.dpr; this.c.height = innerHeight * this.dpr;
  }
  piece(x, y, vx, vy) {
    this.p.push({
      x, y, vx, vy, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 12,
      f: Math.random() * 6.28, vf: 4 + Math.random() * 8,
      w: 6 + Math.random() * 7, h: 10 + Math.random() * 10,
      shape: Math.random() < 0.25 ? 1 : 0,
      col: CONF_COLORS[(Math.random() * CONF_COLORS.length) | 0],
    });
  }
  cannons(n = 160) {
    const W = innerWidth, H = innerHeight;
    for (let i = 0; i < n; i++) {
      const left = i % 2 === 0, sp = 800 + Math.random() * 900, d = 0.2 + Math.random() * 0.55;
      const ang = -Math.PI / 2 + (left ? d : -d);
      this.piece(left ? -10 : W + 10, H * 0.9, Math.cos(ang) * sp, Math.sin(ang) * sp);
    }
  }
  rain(n = 120) {
    for (let i = 0; i < n; i++) this.piece(Math.random() * innerWidth, -20 - Math.random() * innerHeight * 0.6, (Math.random() - 0.5) * 80, 60 + Math.random() * 120);
  }
  update(dt) {
    const { ctx, dpr } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.c.width, this.c.height);
    if (!this.p.length) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const H = innerHeight;
    this.p = this.p.filter((q) => q.y < H + 40);
    for (const q of this.p) {
      q.vx *= Math.exp(-1.8 * dt); q.vy = q.vy * Math.exp(-1.8 * dt) + 520 * dt;
      q.vy = Math.min(q.vy, 170);
      q.x += (q.vx + Math.sin(q.f) * 30) * dt; q.y += q.vy * dt;
      q.r += q.vr * dt; q.f += q.vf * dt;
      ctx.save();
      ctx.translate(q.x, q.y); ctx.rotate(q.r); ctx.scale(1, Math.cos(q.f));
      ctx.fillStyle = q.col;
      if (q.shape) { ctx.beginPath(); ctx.arc(0, 0, q.w * 0.55, 0, 6.28); ctx.fill(); }
      else ctx.fillRect(-q.w / 2, -q.h / 2, q.w, q.h);
      ctx.restore();
    }
  }
}
