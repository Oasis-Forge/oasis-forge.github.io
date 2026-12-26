// Everything that can be heard: the stickers' sounds, the band behind them, the paper noises and the voices.
const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
const Ctx = window.AudioContext || window.webkitAudioContext;
export const BEAT = 60 / 112.5, STEP = BEAT / 4;

const files = new Map(), here = new URL("sounds/", import.meta.url), live = new Map();
let ctx = null, master = null, small = null, mute = null, noise = null, band = null, on = true;
let timer = 0, next = 0, step = 0, origin = 0;
export const sound = {
  get on() { return on; },
  get ready() { return !!ctx && ctx.state === "running"; },
  get beating() { return !!timer; },
  get ctx() { return ctx; },
  onStep: null, onBeatStop: null,

  /** Fetched and unpacked before the first tap; an offline context may do that without a touch. */
  load(name) {
    if (!files.has(name)) files.set(name, fetch(new URL(name + ".mp3", here)).then((r) => r.arrayBuffer()).then((b) => decode(b)).then((b) => trim(b, 0.006, false, 0.56)).catch(() => null));
    return files.get(name);
  },
  /** Call this inside a tap: browsers keep quiet until then. */
  wake() {
    if (!Ctx) return;
    if (!ctx) {
      session("playback");
      ctx = new Ctx({ latencyHint: "interactive" });
      mute = ctx.createGain(); mute.gain.value = on ? 1 : 0;
      const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 8; lim.attack.value = 0.002; lim.release.value = 0.12; lim.knee.value = 6;
      master = ctx.createGain(); master.gain.value = 1.5; const top = ctx.createWaveShaper(), n = 1025; top.curve = Float32Array.from({ length: n }, (_, i) => { const x = (i / (n - 1) * 2 - 1), a = Math.abs(x) * 2; return Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27)); }); // nothing is ever cut off hard
      const half = ctx.createGain(); half.gain.value = 0.5; master.connect(lim).connect(half).connect(top).connect(mute).connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // the small noises happen in a small room
      small = ctx.createGain(); small.connect(master); const len = Math.round(ctx.sampleRate * 0.38), ir = ctx.createBuffer(2, len, ctx.sampleRate), room = ctx.createConvolver(), wet = ctx.createGain();
      for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); let l = 0; for (let i = 0; i < len; i++) { const q = i / len; l += ((Math.random() * 2 - 1) - l) * (0.75 - 0.6 * q); x[i] = l * Math.exp(-q * 6.5) * (i < 200 ? 0 : 1); } }
      room.buffer = ir; wet.gain.value = 0.5; small.connect(room).connect(wet).connect(master);
    }
    if (ctx.state !== "running" && !document.hidden) ctx.resume().catch(() => {});
  },
  set(v) { on = v; if (ctx) mute.gain.setTargetAtTime(v ? 1 : 0, ctx.currentTime, 0.015); },
  now() { return ctx ? ctx.currentTime : 0; },

  /** Plays a buffer or a loaded name. A new one with the same [key] cuts the old one off, as on a drum pad. */
  async play(what, { rate = 1, gain = 1, pan = 0, at = 0, key = null, stop = 0 } = {}) {
    if (!ctx) return 0;
    const b = typeof what === "string" ? await this.load(what) : what;
    if (!b) return 0;
    const t = Math.max(at, ctx.currentTime), s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    s.buffer = b; s.playbackRate.value = rate; g.gain.setValueAtTime(gain, t);
    if (p) { p.pan.value = Math.max(-0.7, Math.min(0.7, pan)); s.connect(g).connect(p).connect(master); } else s.connect(g).connect(master);
    if (key) { const old = live.get(key); if (old) { old.g.gain.setTargetAtTime(0, t, 0.008); old.s.stop(t + 0.06); } live.set(key, { s, g }); s.onended = () => { if (live.get(key)?.s === s) live.delete(key); }; }
    s.start(t);
    if (stop) { g.gain.setTargetAtTime(0, t + stop, 0.03); s.stop(t + stop + 0.2); }
    return b.duration / rate;
  },
  hush() { for (const { s } of live.values()) try { s.stop(); } catch { /* it had ended */ } live.clear(); },

  // small noises made here
  slap(k = 1, pan = 0) { const v = 0.94 + Math.random() * 0.12; burst((900 + 900 * k) * v, 0.05 + 0.03 * k, 0.34 * k, pan, "lowpass"); burst(3600 * v, 0.018, 0.2 * k, pan, "bandpass"); thump(175 * v, 72, 0.09, 0.42 * k, pan); },
  peel(pan = 0) { burst(1900, 0.12, 0.28, pan, "bandpass", 5600); for (let i = 0; i < 4; i++) burst(3000 + 700 * i, 0.012, 0.24, pan, "bandpass", 0, 0.012 + i * 0.026); },
  tock(pan = 0) { thump(420, 310, 0.045, 0.34, pan); thump(210, 150, 0.07, 0.42, pan); burst(1500, 0.012, 0.22, pan, "bandpass"); },
  snip(k = 0) { burst(5200 + 900 * k, 0.028, 0.42, -0.1, "bandpass"); burst(3000 + 500 * k, 0.02, 0.34, 0.1, "bandpass", 0, 0.035); },
  crunch(k = 0) { for (let i = 0; i < 5; i++) burst(1200 + 900 * (i % 3) + 500 * (k % 2), 0.03, 0.26 - 0.03 * i, (i % 2 ? 1 : -1) * 0.25, "bandpass", 700, i * 0.014); burst(4200, 0.02, 0.16, 0, "bandpass", 0, 0.018); thump(170 - 20 * (k % 2), 90, 0.06, 0.34, 0); },
  gulp() { thump(340, 120, 0.13, 0.5, 0); thump(680, 220, 0.08, 0.16, 0); },
  /** Something comes back up. [k] is how big it is. */
  burp(k = 0.4) {
    if (!ctx) return; const t = ctx.currentTime, len = 0.16 + 0.75 * k, o = ctx.createOscillator(), m = ctx.createOscillator(), a = ctx.createGain(), d = ctx.createGain(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = "sawtooth"; o.frequency.setValueAtTime(72 + 60 * (1 - k), t); o.frequency.linearRampToValueAtTime(118 + 90 * (1 - k), t + len * 0.3); o.frequency.linearRampToValueAtTime(58, t + len); m.type = "square"; m.frequency.setValueAtTime(33, t); m.frequency.linearRampToValueAtTime(21, t + len); d.gain.value = 0.42; a.gain.value = 0.58; m.connect(d).connect(a.gain);
    f.type = "lowpass"; f.Q.value = 5; f.frequency.setValueAtTime(420, t); f.frequency.linearRampToValueAtTime(980, t + len * 0.35); f.frequency.linearRampToValueAtTime(300, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.03); g.gain.setValueAtTime(0.5, t + len * 0.7); g.gain.exponentialRampToValueAtTime(0.001, t + len + 0.04); o.connect(a).connect(f).connect(g).connect(small); o.start(t); m.start(t); o.stop(t + len + 0.06); m.stop(t + len + 0.06);
  },
  rip() { for (let i = 0; i < 9; i++) burst(1700 + i * 260, 0.05, 0.24 + 0.2 * Math.sin(i * 0.35), 0, "bandpass", 0, i * 0.042); },
  stamp() { thump(120, 48, 0.16, 0.8, 0); thump(240, 110, 0.06, 0.4, 0); burst(900, 0.06, 0.36, 0, "lowpass"); },
  /** One note of a small scale, for things that come one after another. */
  note(i, vol = 0.2) { const f = 392 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21][i % 10] / 12); const p = (i % 2 ? 1 : -1) * 0.25; thump(f, f, 0.34, vol, p); thump(f * 3.93, f * 3.93, 0.07, vol * 0.38, p); thump(f * 2, f * 2, 0.16, vol * 0.22, p); burst(2400, 0.008, vol * 0.5, p, "bandpass"); },
  tick(f = 900) { thump(f, f * 0.8, 0.035, 0.12, 0); },

  /** The band: drums, a bass and a few chords, two bars long, in the key of the record. The bass and the chords wait while the record plays. */
  beat(start) {
    if (start === !!timer || !ctx) return;
    if (!start) { clearInterval(timer); timer = 0; this.onBeatStop?.(); return; }
    band ||= players(ctx.sampleRate);
    step = 0; origin = next = ctx.currentTime + 0.06;
    const run = () => {
      while (next < ctx.currentTime + 0.12) {
        const n = step % 32, q = n % 16;
        if (q % 4 === 0) hit("kick", next, 0.21); else if (n === 30) hit("kick", next, 0.14);
        if (q === 4 || q === 12) hit("clap", next, 0.3);
        if (q % 4 === 2) hit("open", next, 0.13); else hit("hat", next, q % 2 ? 0.06 : 0.1);
        if (!live.has("record")) { const b = BASS[n], c = CHORDS[n]; if (b) hit("bass", next, 0.07, 2 ** ((b - 40) / 12)); if (c) for (const k of c) hit("pluck", next, 0.06, 2 ** ((k - 64) / 12), (k % 3 - 1) * 0.5); }
        this.onStep?.(step, next);
        step++; next = origin + step * STEP;
      }
    };
    timer = setInterval(run, 25); run();
  },
  /** The moment a tap made now should sound: the next sixteenth, or [every] so many, or at once when it is only just late. */
  onGrid(every = 1) {
    if (!timer) return { at: 0, step: 0 };
    const k = (ctx.currentTime - origin) / STEP / every, n = Math.max(0, k - Math.floor(k) < 0.3 / every ? Math.floor(k) : Math.ceil(k)) * every;
    return { at: Math.max(ctx.currentTime, origin + n * STEP), step: n };
  },
  /** Where we are in the beat, 0 to 1. */
  phase() { return timer ? ((ctx.currentTime - (ctx.outputLatency || 0) - origin) / BEAT % 1 + 1) % 1 : 0; },
  beatNo() { return timer ? Math.floor((ctx.currentTime - origin) / BEAT) : 0; },
};

const decode = (bytes) => new Promise((ok, no) => { const c = ctx || new OfflineCtx(1, 1, 44100); const p = c.decodeAudioData(bytes, ok, no); if (p?.then) p.then(ok, no); });
export const unpack = async (bytes) => trim(await decode(bytes), 0.012, true);

/** Without the silence in front, so that a tap is heard at once; [even] also lifts a quiet take, cuts its tail and makes it one channel. */
function trim(b, floor = 0.006, even = false, gain = 1) {
  const from = Array.from({ length: even ? 1 : b.numberOfChannels }, (_, c) => b.getChannelData(c)), d = from[0]; let a = 0, z = d.length, top = 0;
  while (a < z && from.every((x) => Math.abs(x[a]) < floor)) a++;
  if (even) { while (z > a && Math.abs(d[z - 1]) < floor) z--; for (let i = a; i < z; i++) top = Math.max(top, Math.abs(d[i])); if (top < 0.02 || z - a < b.sampleRate * 0.06) return null; }
  a = Math.max(0, a - Math.round(b.sampleRate * 0.002));
  const o = new AudioBuffer({ length: Math.max(1, z - a), numberOfChannels: from.length, sampleRate: b.sampleRate }), k = even ? 0.8 / top : gain;
  from.forEach((x, c) => { const w = o.getChannelData(c); for (let i = 0; i < w.length; i++) w[i] = x[a + i] * k; for (let i = 0, n = Math.min(w.length, 400); even && i < n; i++) w[w.length - 1 - i] *= i / n; });
  return o;
}

// the band's notes, by sixteenths: E minor, then A minor
const BASS = { 0: 40, 3: 40, 6: 52, 7: 50, 10: 43, 14: 47, 16: 45, 19: 45, 22: 57, 23: 55, 26: 50, 30: 47 }, EM = [64, 67, 71, 74], AM = [64, 67, 69, 72], CHORDS = { 3: EM, 6: EM, 11: EM, 19: AM, 22: AM, 27: AM };
/** Each player once, worked out here; other notes are the same one, faster or slower. */
function players(sr) {
  const make = (sec, f) => { const b = ctx.createBuffer(2, Math.round(sec * sr), sr); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c), end = d.length, g = f(c); for (let i = 0; i < end; i++) d[i] = g(i / sr) * Math.min(1, (end - i) / 300); } return b; }, rnd = () => Math.random() * 2 - 1, W = Math.PI * 2;
  const high = (t0) => { let a = 0, b = 0; return (t) => { const x = rnd(), y = x - a, z = y - b; a = x; b = y; return z * 0.3 * Math.exp(-t / t0); }; };
  return {
    kick: make(0.34, () => { let p = 0; return (t) => { p += W * (47 + 170 * Math.exp(-t / 0.016)) / sr; return Math.tanh(2.6 * (Math.sin(p) * Math.exp(-t / 0.1) + rnd() * 0.5 * Math.exp(-t / 0.002))); }; }),
    clap: make(0.26, () => { let l = 0, h = 0; return (t) => { const e = t < 0.03 ? Math.exp(-(t % 0.0105) / 0.0035) : Math.exp(-(t - 0.03) / 0.045); l += (rnd() - l) * 0.32; h += (l - h) * 0.09; return (l - h) * 2.1 * e; }; }),
    hat: make(0.07, () => high(0.012)), open: make(0.22, () => high(0.055)),
    bass: make(0.3, () => (t) => { let x = 0; for (let k = 1; k < 9; k++) x += Math.sin(W * 82.41 * k * t) / k * Math.exp(-t * k * 2); return Math.tanh(x * 1.5) * Math.min(1, t / 0.004) * Math.exp(-t / 0.2); }),
    pluck: make(0.42, (c) => (t) => { let x = 0; for (let k = 1; k < 7; k++) x += Math.sin(W * 329.63 * (1 + (c - 0.5) * 0.003) * k * t) / k * Math.exp(-t * k * 7); return x * Math.min(1, t / 0.002) * Math.exp(-t / 0.13); }),
  };
}
function hit(who, t, vol, rate = 1, pan = 0) {
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = band[who]; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g);
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(master); } else g.connect(master); s.start(t);
}
function burst(freq, len, vol, pan, type, to = 0, wait = 0) {
  if (!ctx) return; const t = ctx.currentTime + wait, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; f.type = type; f.Q.value = type === "bandpass" ? 1.6 : 0.5; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); s.connect(f).connect(g); out(g, pan); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.02);
}
function thump(a, b, len, vol, pan) {
  if (!ctx) return; const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g); out(g, pan); o.start(t); o.stop(t + len + 0.02);
}
function out(g, pan) { if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-0.7, Math.min(0.7, pan)); g.connect(p).connect(small); } else g.connect(small); }

const session = (type) => { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch { /* only Safari has it */ } };

/** The voices. Each gives back a new buffer, so that it plays like any other sound. */
export async function voice(buf, kind) {
  if (!buf || kind === "normal") return buf;
  const rate = kind === "chipmunk" ? 1.62 : kind === "deep" ? 0.66 : 1, tail = kind === "echo" ? 1.1 : 0.05, sr = buf.sampleRate;
  const c = new OfflineCtx(1, Math.ceil((buf.duration / rate + tail) * sr), sr), s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; s.playbackRate.value = rate;
  if (kind === "robot") {
    // the voice times a steady buzz, with a short metal ring behind it
    const ring = c.createGain(), o = c.createOscillator(), d = c.createDelay(0.05), f = c.createGain(), dry = c.createGain(); ring.gain.value = 0; o.type = "square"; o.frequency.value = 62; o.connect(ring.gain); o.start();
    d.delayTime.value = 0.011; f.gain.value = 0.62; dry.gain.value = 0.35; s.connect(ring); s.connect(dry); dry.connect(d); ring.connect(d); d.connect(f).connect(d); ring.connect(g); d.connect(g); g.gain.value = 0.72;
  } else if (kind === "echo") {
    const d = c.createDelay(0.5), f = c.createGain(), lp = c.createBiquadFilter(); d.delayTime.value = STEP * 1.5; f.gain.value = 0.52; lp.frequency.value = 2600; s.connect(g); s.connect(d); d.connect(lp).connect(f).connect(d); f.connect(g);
  } else s.connect(g);
  g.connect(c.destination); s.start();
  return c.startRendering();
}

/** A recording of at most [max] seconds. [level] hears how loud it is, for the ring round the sticker. */
export class Recorder {
  constructor(max = 4) { this.max = max; this.stream = null; this.rec = null; }
  static get able() { return !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder && window.isSecureContext); }
  get open() { return !!this.stream; }
  async ask() {
    session("play-and-record");
    try { this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } }); } catch (e) { session("playback"); throw e; }
  }
  start(level) {
    const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/ogg;codecs=opus"].find((t) => MediaRecorder.isTypeSupported(t)), parts = [];
    this.rec = new MediaRecorder(this.stream, type ? { mimeType: type } : undefined);
    const src = ctx.createMediaStreamSource(this.stream), an = ctx.createAnalyser(), d = new Float32Array(1024); an.fftSize = 1024; src.connect(an);
    const t0 = performance.now(); let raf = 0;
    const look = () => { an.getFloatTimeDomainData(d); let s = 0; for (const x of d) s += x * x; const t = (performance.now() - t0) / 1000; level(Math.min(1, Math.sqrt(s / d.length) * 5), t / this.max); if (t >= this.max) this.stop(); else raf = requestAnimationFrame(look); };
    this.done = new Promise((ok, no) => {
      this.rec.ondataavailable = (e) => e.data.size && parts.push(e.data);
      this.rec.onstop = async () => { cancelAnimationFrame(raf); src.disconnect(); this.close(); try { ok(await unpack(await new Blob(parts, { type: this.rec.mimeType }).arrayBuffer())); } catch (e) { no(e); } };
      this.rec.onerror = () => { cancelAnimationFrame(raf); this.close(); no(new Error("recorder")); };
    });
    this.rec.start(); look();
    return this.done;
  }
  stop() { if (this.rec?.state === "recording") this.rec.stop(); }
  /** The microphone's light goes out as soon as the take is over. */
  close() { this.stream?.getTracks().forEach((t) => t.stop()); this.stream = null; session("playback"); if (ctx && ctx.state !== "running" && !document.hidden) ctx.resume().catch(() => {}); }
}

document.addEventListener("visibilitychange", () => {
  if (!ctx) return;
  if (document.hidden) { sound.beat(false); sound.hush(); ctx.suspend().catch(() => {}); } else ctx.resume().catch(() => {});
});
