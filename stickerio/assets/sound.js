// Everything that can be heard: the stickers' sounds, the kick and the hat, the paper noises and the voices.
const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
const Ctx = window.AudioContext || window.webkitAudioContext;
export const BEAT = 60 / 112.5, STEP = BEAT / 4;

const files = new Map(), here = new URL("sounds/", import.meta.url), live = new Map();
let ctx = null, master = null, mute = null, noise = null, on = true;
let timer = 0, next = 0, step = 0, origin = 0;
export const sound = {
  get on() { return on; },
  get ready() { return !!ctx && ctx.state === "running"; },
  get beating() { return !!timer; },
  get ctx() { return ctx; },
  onStep: null, onBeatStop: null,

  /** Fetched and unpacked before the first tap; an offline context may do that without a touch. */
  load(name) {
    if (!files.has(name)) files.set(name, fetch(new URL(name + ".mp3", here)).then((r) => r.arrayBuffer()).then((b) => decode(b)).then((b) => trim(b)).catch(() => null));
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
      master = ctx.createGain(); master.gain.value = 1.5; master.connect(lim).connect(mute).connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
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
  slap(k = 1, pan = 0) { burst(900 + 700 * k, 0.05 + 0.03 * k, 0.32 * k, pan, "lowpass"); thump(150, 70, 0.07, 0.35 * k, pan); },
  peel(pan = 0) { burst(2600, 0.09, 0.09, pan, "bandpass", 5200); },
  tock(pan = 0) { thump(210, 150, 0.05, 0.4, pan); burst(500, 0.03, 0.12, pan, "lowpass"); },
  snip(k = 0) { burst(5200 + 900 * k, 0.028, 0.16, 0, "bandpass"); burst(3000 + 500 * k, 0.02, 0.12, 0, "bandpass", 0, 0.035); },
  crunch(k = 0) { burst(1500 + 500 * (k % 2), 0.05, 0.34, 0, "bandpass", 700); burst(3400, 0.03, 0.14, 0, "bandpass", 0, 0.018); thump(170 - 20 * (k % 2), 90, 0.06, 0.3, 0); },
  gulp() { thump(340, 120, 0.13, 0.5, 0); },
  /** Something comes back up. [k] is how big it is. */
  burp(k = 0.4) {
    if (!ctx) return; const t = ctx.currentTime, len = 0.16 + 0.75 * k, o = ctx.createOscillator(), m = ctx.createOscillator(), a = ctx.createGain(), d = ctx.createGain(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = "sawtooth"; o.frequency.setValueAtTime(72 + 60 * (1 - k), t); o.frequency.linearRampToValueAtTime(118 + 90 * (1 - k), t + len * 0.3); o.frequency.linearRampToValueAtTime(58, t + len); m.type = "square"; m.frequency.setValueAtTime(33, t); m.frequency.linearRampToValueAtTime(21, t + len); d.gain.value = 0.42; a.gain.value = 0.58; m.connect(d).connect(a.gain);
    f.type = "lowpass"; f.Q.value = 5; f.frequency.setValueAtTime(420, t); f.frequency.linearRampToValueAtTime(980, t + len * 0.35); f.frequency.linearRampToValueAtTime(300, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.03); g.gain.setValueAtTime(0.5, t + len * 0.7); g.gain.exponentialRampToValueAtTime(0.001, t + len + 0.04); o.connect(a).connect(f).connect(g).connect(master); o.start(t); m.start(t); o.stop(t + len + 0.06); m.stop(t + len + 0.06);
  },
  rip() { for (let i = 0; i < 9; i++) burst(1700 + i * 260, 0.05, 0.13 + 0.12 * Math.sin(i * 0.35), 0, "bandpass", 0, i * 0.042); },
  stamp() { thump(120, 48, 0.14, 0.8, 0); burst(700, 0.05, 0.3, 0, "lowpass"); },
  /** One note of a small scale, for things that come one after another. */
  note(i, vol = 0.2) { const f = 392 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21][i % 10] / 12); thump(f, f, 0.2, vol, 0); thump(f * 2, f * 2, 0.1, vol * 0.3, 0); },
  tick(f = 900) { thump(f, f * 0.8, 0.035, 0.12, 0); },

  /** The beat: a soft kick on every quarter, a hat between. */
  beat(start) {
    if (start === !!timer || !ctx) return;
    if (!start) { clearInterval(timer); timer = 0; this.onBeatStop?.(); return; }
    step = 0; origin = next = ctx.currentTime + 0.06;
    const run = () => {
      while (next < ctx.currentTime + 0.12) {
        if (step % 4 === 0) kick(next, step % 8 === 0 ? 1 : 0.85);
        if (step % 4 === 2) hat(next, 0.055, 0.045);
        else if (step % 8 === 7) hat(next, 0.03, 0.02);
        this.onStep?.(step, next);
        step++; next = origin + step * STEP;
      }
    };
    timer = setInterval(run, 25); run();
  },
  /** The moment a tap made now should sound: the next sixteenth, or at once when it is only just late. */
  onGrid() {
    if (!timer) return { at: 0, step: 0 };
    const k = (ctx.currentTime - origin) / STEP, n = k - Math.floor(k) < 0.3 ? Math.floor(k) : Math.ceil(k);
    return { at: Math.max(ctx.currentTime, origin + n * STEP), step: Math.max(0, n) };
  },
  /** Where we are in the beat, 0 to 1. */
  phase() { return timer ? ((ctx.currentTime - (ctx.outputLatency || 0) - origin) / BEAT % 1 + 1) % 1 : 0; },
  beatNo() { return timer ? Math.floor((ctx.currentTime - origin) / BEAT) : 0; },
};

const decode = (bytes) => new Promise((ok, no) => { const c = ctx || new OfflineCtx(1, 1, 44100); const p = c.decodeAudioData(bytes, ok, no); if (p?.then) p.then(ok, no); });
export const unpack = async (bytes) => trim(await decode(bytes), 0.012, true);

/** Without the silence in front, so that a tap is heard at once; [even] also lifts a quiet take and cuts its tail. */
function trim(b, floor = 0.006, even = false) {
  const d = b.getChannelData(0); let a = 0, z = d.length, top = 0;
  while (a < z && Math.abs(d[a]) < floor) a++;
  if (even) { while (z > a && Math.abs(d[z - 1]) < floor) z--; for (let i = a; i < z; i++) top = Math.max(top, Math.abs(d[i])); if (top < 0.02 || z - a < b.sampleRate * 0.06) return null; }
  a = Math.max(0, a - Math.round(b.sampleRate * 0.002));
  const o = new AudioBuffer({ length: Math.max(1, z - a), numberOfChannels: 1, sampleRate: b.sampleRate }), k = even ? 0.8 / top : 1, w = o.getChannelData(0);
  for (let i = 0; i < w.length; i++) w[i] = d[a + i] * k;
  for (let i = 0, n = Math.min(w.length, 400); even && i < n; i++) w[w.length - 1 - i] *= i / n;
  return o;
}

function kick(t, k) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.09);
  g.gain.setValueAtTime(0.42 * k, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.26); o.connect(g).connect(master); o.start(t); o.stop(t + 0.28);
}
function hat(t, len, vol) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; f.type = "highpass"; f.frequency.value = 7600;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); s.connect(f).connect(g).connect(master); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.02);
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
function out(g, pan) { if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-0.7, Math.min(0.7, pan)); g.connect(p).connect(master); } else g.connect(master); }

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
