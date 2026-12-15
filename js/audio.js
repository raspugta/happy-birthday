// audio.js — everything you hear is synthesized live with the Web Audio API (no files).
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

export class Sound {
  constructor() { this.ctx = null; this.muted = false; }

  init() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = (this.ctx = new AC());
    this.master = c.createGain();
    this.master.gain.value = 0.9;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = 0.005; comp.release.value = 0.2;
    this.master.connect(comp).connect(c.destination);

    this.dry = c.createGain(); this.dry.gain.value = 0.8; this.dry.connect(this.master);
    this.verb = c.createConvolver(); this.verb.buffer = this.impulse(3.4);
    this.wet = c.createGain(); this.wet.gain.value = 0.5;
    this.verb.connect(this.wet).connect(this.master);
    this.bus = c.createGain(); this.bus.connect(this.dry); this.bus.connect(this.verb);

    const len = c.sampleRate * 2;
    this.noise = c.createBuffer(1, len, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    if (c.state === 'suspended') c.resume();
  }

  get ok() { return !!this.ctx; }
  get now() { return this.ctx.currentTime; }

  setMuted(m) {
    this.muted = m;
    if (!this.ctx) return;
    this.master.gain.cancelScheduledValues(this.now);
    this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.now, 0.08);
  }

  impulse(sec) {
    const c = this.ctx, len = c.sampleRate * sec, b = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    return b;
  }

  /** music-box / bell voice */
  tone(freq, when, { vel = 0.2, decay = 1.6, voice = 'box', dest } = {}) {
    if (!this.ctx) return;
    const c = this.ctx, g = c.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vel, when + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, when + decay);
    g.connect(dest || this.bus);
    const partials = voice === 'box'
      ? [[1, 1], [2, 0.3], [3.0, 0.1], [4.17, 0.06]]
      : voice === 'soft' ? [[1, 1], [2, 0.12]] : [[1, 1]];
    for (const [m, a] of partials) {
      const o = c.createOscillator(), pg = c.createGain();
      o.type = 'sine'; o.frequency.value = freq * m;
      pg.gain.setValueAtTime(a, when);
      pg.gain.exponentialRampToValueAtTime(a * 0.02 + 0.0001, when + decay / (m * 0.8));
      o.connect(pg).connect(g);
      o.start(when); o.stop(when + decay + 0.05);
    }
  }

  /** warm evolving pad under the intro */
  padOn() {
    if (!this.ctx || this.pad) return;
    const c = this.ctx, t = this.now;
    const out = c.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.06, t + 5);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 650; lp.Q.value = 0.7;
    const lfo = c.createOscillator(), lfoG = c.createGain();
    lfo.frequency.value = 0.06; lfoG.gain.value = 320; lfo.connect(lfoG).connect(lp.frequency); lfo.start();
    lp.connect(out).connect(this.bus);
    const oscs = [lfo];
    for (const m of [36, 48, 55, 64, 71, 74]) {
      for (const det of [-7, 6]) {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = det;
        g.gain.value = m < 40 ? 0.22 : 0.09;
        o.connect(g).connect(lp); o.start(); oscs.push(o);
      }
    }
    this.pad = { out, oscs };
  }

  padOff(fade = 3) {
    if (!this.pad) return;
    const { out, oscs } = this.pad, t = this.now;
    out.gain.cancelScheduledValues(t);
    out.gain.setValueAtTime(Math.max(out.gain.value, 0.0001), t);
    out.gain.exponentialRampToValueAtTime(0.0001, t + fade);
    oscs.forEach((o) => o.stop(t + fade + 0.1));
    this.pad = null;
  }

  chime(vel = 0.05) {
    if (!this.ctx) return;
    const scale = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93];
    this.tone(mtof(scale[(Math.random() * scale.length) | 0] + 12), this.now + 0.01, { vel, decay: 2.4 });
  }

  /** the classic, played on a music box with a soft accompaniment */
  birthday(beat = 0.5) {
    if (!this.ctx) return 13;
    const start = this.now + 0.15;
    const M = [[67, 0, 0.75], [67, 0.75, 0.25], [69, 1, 1], [67, 2, 1], [72, 3, 1], [71, 4, 2],
      [67, 6, 0.75], [67, 6.75, 0.25], [69, 7, 1], [67, 8, 1], [74, 9, 1], [72, 10, 2],
      [67, 12, 0.75], [67, 12.75, 0.25], [79, 13, 1], [76, 14, 1], [72, 15, 1], [71, 16, 1], [69, 17, 1],
      [77, 18, 0.75], [77, 18.75, 0.25], [76, 19, 1], [72, 20, 1], [74, 21, 1], [72, 22, 3]];
    M.forEach(([m, b, d]) => {
      this.tone(mtof(m + 12), start + b * beat, { vel: 0.2 + Math.random() * 0.03, decay: Math.max(1.3, d * beat * 3) });
    });
    const CH = [[1, [48, 52, 55]], [4, [43, 47, 50, 53]], [7, [43, 47, 50, 53]], [10, [48, 52, 55]], [13, [48, 52, 55]],
      [16, [41, 45, 48]], [19, [48, 52, 55]], [21, [43, 47, 50]], [22, [48, 52, 55, 60]], [25, null]];
    for (let i = 0; i < CH.length - 1; i++) {
      const [b, notes] = CH[i], next = CH[i + 1][0];
      this.tone(mtof(notes[0] - 12), start + b * beat, { vel: 0.12, decay: 3, voice: 'soft' });
      for (let k = 0; k < next - b; k++) {
        const n = notes[(k % (notes.length - 1)) + 1];
        this.tone(mtof(n + 12), start + (b + k) * beat + 0.02, { vel: 0.045, decay: 1.6, voice: 'soft' });
      }
    }
    return 25 * beat + 0.6;
  }

  celebrate() {
    if (!this.ctx) return;
    const t = this.now + 0.05;
    const arp = [60, 64, 67, 72, 76, 79, 84, 88, 91, 96];
    arp.forEach((m, i) => this.tone(mtof(m + 12), t + i * 0.055, { vel: 0.12, decay: 2.2 }));
    [60, 64, 67, 72].forEach((m) => this.tone(mtof(m), t + 0.6, { vel: 0.08, decay: 4, voice: 'soft' }));
  }

  noiseHit(when, { dur = 0.5, type = 'lowpass', f0 = 2000, f1 = 200, q = 0.8, vel = 0.4, attack = 0.005 } = {}) {
    if (!this.ctx) return;
    const c = this.ctx;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, when); f.frequency.exponentialRampToValueAtTime(f1, when + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vel, when + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    s.connect(f).connect(g).connect(this.bus);
    s.start(when, Math.random() * 1.5); s.stop(when + dur + 0.05);
  }

  ignite() { if (this.ctx) this.noiseHit(this.now, { type: 'bandpass', f0: 500, f1: 3200, q: 1.4, dur: 0.35, vel: 0.25, attack: 0.03 }); }
  whoosh() { if (this.ctx) this.noiseHit(this.now, { type: 'lowpass', f0: 2400, f1: 300, dur: 1.0, vel: 0.5, attack: 0.12 }); }
  launch() { if (this.ctx) this.noiseHit(this.now, { type: 'bandpass', f0: 600, f1: 2600, q: 3, dur: 0.9, vel: 0.06, attack: 0.3 }); }

  boom() {
    if (!this.ctx) return;
    const t = this.now;
    this.noiseHit(t, { type: 'lowpass', f0: 1600, f1: 90, dur: 1.3, vel: 0.55 });
    for (let i = 0; i < 16; i++) {
      this.noiseHit(t + 0.35 + Math.random() * 1.1, { type: 'highpass', f0: 4000, f1: 3000, dur: 0.04, vel: 0.06 + Math.random() * 0.08 });
    }
  }
}
