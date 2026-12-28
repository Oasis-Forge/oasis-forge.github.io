// The sheet of stickers: tap, drag, throw, bump, and play them on a beat.
import { Vinyl } from "./vinyl.js";
import { bit, shadeOf } from "./bake.js";
import { sound, STEP } from "./sound.js";
import { Film, PLAY, CHOO } from "./films.js";

export const calm = matchMedia("(prefers-reduced-motion: reduce)");
export const TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
const TEAL = [0x1f / 255, 0x6f / 255, 0x8b / 255], TEAL_DARK = [0x5f / 255, 0xb3 / 255, 0xcf / 255];
export const teal = () => (matchMedia("(prefers-color-scheme: dark)").matches ? TEAL_DARK : TEAL);

// its sound, what comes on the next taps, how long the loud face stays, and the colour of its light in the loop
const CAST = {
  oof: { snd: "air_horn", face: 1.15, act: 1.1, tint: "#FF6B4A" }, laugh: { snd: "laugh_big", face: 1.95, act: 1.95, gloss: 0.25, tint: "#8E5A3C" },
  yay: { snd: "ta_da_wow", more: ["cheer_hooray"], act: 1.2, tint: "#1F6F8B" }, nope: { snd: "scratch", more: ["buzzer"], act: 0.75, tint: "#B48BE0" },
  cat: { snd: "cat_curious", more: ["opera", "laugh_big"], face: 0.8, act: 0.8, gloss: 0.3, tint: "#C08A4E" }, joker: { snd: "rimshot", more: ["crowd_gasps"], face: 1.3, act: 1.3, gloss: 0.2, tint: "#C79A2F" },
  rice: { snd: "munch", more: ["cheer_hooray"], act: 1.1, gloss: 0.25, tint: "#8C7F86" }, sneeze: { snd: "sneeze", face: 1.45, act: 1.45, gloss: 0.25, tint: "#C9A66B" },
  hat: { snd: "laugh_evil", more: ["munch"], face: 2.45, act: 2.45, gloss: 0.25, tint: "#3D3A40" }, pug: { snd: "dun", more: ["womp"], act: 1.7, gloss: 0.2, tint: "#A98C84" },
};
// second sounds that the movement waits for: it lasts as long as they do, at most this many seconds
const LASTS = { opera: 2.2, laugh_big: 2.2, cheer_hooray: 1.7, crowd_gasps: 2, womp: 2.7 };
const POSES = { oof: ["loud", "sleep"], pug: ["hm", "loud"], yay: [], nope: [], rice: [] };

/** The four movements of the maker, [t] in seconds; numbers are parts of the sticker's half size. */
export function motionPose(kind, t) {
  if (kind === "spin") { const k = t % 1.5 / 1.1, e = k < 1 ? k * k * (3 - 2 * k) : 1; return { rot: e * TAU, k: 1 + 0.08 * Math.sin(Math.min(k, 1) * Math.PI), z: 0.3 * Math.sin(Math.min(k, 1) * Math.PI) }; }
  if (kind === "bounce") { const p = t % 0.62 / 0.62, h = 4 * p * (1 - p), q = Math.max(0, 1 - h * 5); return { dy: -0.42 * h, z: 0.5 * h, sx: 1 + 0.13 * q, sy: 1 - 0.15 * q }; }
  if (kind === "wave") return { wob: 0.15, wdir: 0.35, wph: -t * 7.5, rot: 0.05 * Math.sin(t * 3.7), z: 0.12 };
  if (kind === "float") return { dy: -0.12 + 0.1 * Math.sin(t * 2.3), dx: 0.07 * Math.sin(t * 1.3), rot: 0.09 * Math.sin(t * 1.7), z: 0.62 + 0.16 * Math.sin(t * 2.3), curl: 0.05 + 0.03 * Math.sin(t * 2.3) };
  return {};
}

const image = (src) => new Promise((ok, no) => { const i = new Image(); i.decoding = "async"; i.onload = () => ok(i); i.onerror = no; i.src = src; });

export class Sheet {
  constructor(root) {
    this.root = root; this.canvas = root.querySelector("canvas"); this.list = []; this.by = {}; this.waves = []; this.bits = []; this.order = 0;
    this.touched = false; this.last = performance.now(); this.seen = true; this.raf = 0; this.time = 0; this.slots = Array.from({ length: 32 }, () => new Set()); this.looping = false;
    this.spot = root.querySelector(".spot"); this.shy = [...root.querySelectorAll("[data-shy]")];
    try { this.gl = new Vinyl(this.canvas, matchMedia("(prefers-color-scheme: dark)").matches ? 1.7 : 1); } catch { this.gl = null; }
    for (const el of root.querySelectorAll(".st")) this.enrol(el, CAST[el.dataset.id]);
    this.measure(true);
  }

  enrol(el, part, made = null) {
    const d = el.dataset, s = { id: d.id, el, part, made, w: +d.w, h: +d.h, frame: +d.f, looks: {}, look: "calm", x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rot: 0, vr: 0, lean: +(d.r || 0) * TAU / 360, sq: 0, vsq: 0, curl: 0, vcurl: 0, tx: 0, ty: 0, wob: 0, peel: 1, act: -9, face: 0, zi: this.order++, moved: false, still: 0, cool: 0, tries: 0, turn: 0, len: 1, alpha: 1, scale: 1, home: { x: 0, y: 0 } };
    s.rot = s.lean; this.list.push(s); this.by[s.id] = s; this.hands(s);
    return s;
  }

  async load() {
    const base = new URL("stickers/", import.meta.url), g = this.gl, all = [];
    for (const s of this.list) {
      const img = s.el.querySelector("img");
      all.push((async () => {
        if (!img.complete) await new Promise((r) => { img.onload = img.onerror = r; });
        if (!g || !img.naturalWidth) return;
        s.looks.calm = { tex: g.texture(img), nrm: null, shade: g.texture(shadeOf(img)) };
        image(new URL(s.id + "_n.webp", base)).then((i) => { s.nrm = g.texture(i, false); }).catch(() => {});
      })());
    }
    await Promise.all(all);
    this.ready = true;
    if (g) this.root.classList.add("gl");
    // the other faces, sounds and small flying things come after the first picture
    this.faces((s, p) => p === "loud" && s.id !== "pug"); this.films(["laugh"]); this.later = () => { this.later = null; this.films(["hat", "sneeze"]); this.faces((s, p) => p !== "loud" || s.id === "pug"); }; setTimeout(() => this.later?.(), 9000);
    for (const s of this.list) sound.load(s.part.snd);
    if (g) setTimeout(() => { const f = (k, c) => { const b = bit(k, c); return { tex: g.texture(b.tex), nrm: g.texture(b.nrm, false) }; }; this.bit = { grain: f("puff", "#FFFDF6"), drop: f("puff", "#BFE3EE"), z: f("z", "#6B665E"), a: f("strip", "#FFC93C"), b: f("strip", "#FF4F79"), c: f("strip", "#8ED6F8"), d: f("strip", "#9BD08A") }; }, 350);
    if (calm.matches || !g) { this.draw(); return; }
    // they slap down one after another
    this.list.forEach((s, i) => { s.z = 0.7 + i * 0.34; s.vz = -5.5; s.alpha = 0; s.quiet = true; });
    this.go(); setTimeout(() => { for (const s of this.list) if (s.alpha < 1 && !s.made) { s.alpha = 1; s.z = 0; s.vz = 0; } this.go(); }, 1700);
  }

  /** The ones that move: they were real films once. */
  films(ids) { if (this.gl && !calm.matches) for (const s of ids.map((id) => this.by[id])) image(new URL(`stickers/${s.id}_film.webp`, import.meta.url)).then((i) => { s.film = new Film(i, this.gl); this.go(); }).catch(() => {}); }
  faces(which) { for (const s of this.list) for (const p of POSES[s.id] || ["loud"]) if (which(s, p)) image(new URL(`stickers/${s.id}_${p}.webp`, import.meta.url)).then((i) => { s.looks[p] = this.gl ? { tex: this.gl.texture(i), shade: s.looks.calm.shade } : { src: i.src }; }).catch(() => {}); }

  /** Where everything lies; the places come from the style sheet, so they are the same without this script. */
  measure(first) {
    const W = this.root.clientWidth, H = this.root.clientHeight, u = parseFloat(getComputedStyle(this.root).getPropertyValue("--px")) || this.root.querySelector(".st").offsetWidth / 2.175, was = this.W ? { W: this.W, H: this.H } : null;
    this.W = W; this.H = H; this.top = W < 760 ? 58 : 6; const probe = this.by.oof.el; for (const s of this.list) s.k = parseFloat(getComputedStyle(s.el).getPropertyValue("--k")) || 1; this.u = probe.offsetWidth / this.by.oof.w / this.by.oof.k || u;
    for (const s of this.list) {
      if (!s.made) { s.home.x = s.el.offsetLeft + s.el.offsetWidth / 2; s.home.y = s.el.offsetTop + s.el.offsetHeight / 2; }
      this.fit(s);
      if (first || (!s.moved && !s.made)) { s.x = s.home.x; s.y = s.home.y; } else if (was) { s.x *= W / was.W; s.y *= H / was.H; this.keepIn(s); }
    }
    this.gl?.size(W, H); this.go();
  }
  fit(s) { const v = this.u * s.k; s.half = v * s.frame / 2; s.rx = v * s.w / 2; s.ry = v * s.h / 2; s.r = v * (s.w + s.h) / 4 * 0.9; }
  shyRects() { const o = this.root.getBoundingClientRect(); return this.shy.filter((e) => e.offsetParent).map((e) => { const r = e.getBoundingClientRect(); return { l: r.left - o.left, t: r.top - o.top, r: r.right - o.left, b: r.bottom - o.top }; }); }
  onWords(s, x = s.x, y = s.y) {
    let worst = 0;
    for (const r of this.shyRects()) { const w = Math.min(x + s.rx * 0.84, r.r) - Math.max(x - s.rx * 0.84, r.l), h = Math.min(y + s.ry * 0.84, r.b) - Math.max(y - s.ry * 0.84, r.t); if (w > 0 && h > 0) worst = Math.max(worst, Math.min(w, h) / s.r); }
    return worst;
  }
  keepIn(s) { s.x = clamp(s.x, s.rx * 0.9, this.W - s.rx * 0.9); s.y = clamp(s.y, s.ry * 0.9 + this.top, this.H - s.ry * 0.9); }

  // ---------------------------------------------------------------- fingers and keys
  hands(s) {
    const el = s.el; let p = null, wait = 0;
    const at = (e) => { const r = this.root.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const lift = () => { clearTimeout(wait); if (!p || p.drag) return; p.drag = true; s.held = p; s.grip = Math.hypot(p.gx, p.gy) < s.r * 0.25 ? 0.8 : Math.atan2(-p.gy, p.gx) + s.rot; s.zi = this.order++; s.peel = calm.matches ? 1 : 0; s.moved = true; s.vx = s.vy = s.vr = 0; s.fly = null; el.classList.add("held"); sound.peel(this.pan(s)); this.go(); };
    el.addEventListener("pointerdown", (e) => {
      if (e.button || p) return;
      const q = at(e); this.poke(); p = { id: e.pointerId, x: q.x, y: q.y, x0: q.x, y0: q.y, gx: q.x - s.x, gy: q.y - s.y, trail: [{ x: q.x, y: q.y, t: e.timeStamp }], touch: e.pointerType === "touch" };
      s.down = true; try { el.setPointerCapture(e.pointerId); } catch { /* already gone */ }
      // while the beat runs the page is an instrument: it answers the finger, not its lifting
      if (sound.beating && sound.ready) { this.strike(s, q); p.played = true; }
      if (p.touch) wait = setTimeout(lift, 150);
      this.go();
    });
    el.addEventListener("pointermove", (e) => {
      if (!p || e.pointerId !== p.id) return;
      const q = at(e), dx = q.x - p.x0, dy = q.y - p.y0; p.x = q.x; p.y = q.y; p.trail.push({ x: q.x, y: q.y, t: e.timeStamp }); if (p.trail.length > 12) p.trail.shift();
      if (Math.hypot(dx, dy) > 7) p.far = true;
      if (!p.drag && (p.touch ? Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(dy) : Math.hypot(dx, dy) > 5)) lift();
    });
    const end = (e, gone) => {
      if (!p || e.pointerId !== p.id) return;
      clearTimeout(wait); const q = p; p = null; s.down = false; el.classList.remove("held"); this.last = performance.now();
      if (!gone) sound.wake();
      if (q.drag && (q.far || gone)) { this.release(s, q, e.timeStamp); this.touched = true; } else { s.held = null; if (q.drag) { s.vz = 0; } if (!gone) { s.lastHit = performance.now(); if (!q.played) this.strike(s, q); } }
      this.go();
    };
    el.addEventListener("pointerup", (e) => end(e, false)); el.addEventListener("pointercancel", (e) => end(e, true));
    el.addEventListener("touchmove", (e) => { if (p?.drag && e.cancelable) e.preventDefault(); }, { passive: false });
    el.addEventListener("contextmenu", (e) => { if (p || s.held) e.preventDefault(); });
    el.addEventListener("dragstart", (e) => e.preventDefault());
    // keyboard and screen readers come as plain clicks
    el.addEventListener("click", () => { if (performance.now() - (s.lastHit || -999) > 450 && !s.held) { this.poke(); sound.wake(); this.strike(s); } });
  }
  release(s, q, now) {
    s.held = null; const old = q.trail.find((t) => now - t.t < 90) || q.trail.at(-1), new_ = q.trail.at(-1), dt = Math.max(12, now - old.t) / 1000;
    let vx = (new_.x - old.x) / dt, vy = (new_.y - old.y) / dt; const v = Math.hypot(vx, vy), top = 2400; if (v > top) { vx *= top / v; vy *= top / v; }
    if (calm.matches) { s.z = 0; this.settle(s); return; }
    if (v < 90) { s.vx = s.vy = 0; s.vz = -1; } else { s.vx = vx; s.vy = vy; s.vz = 0.5 + Math.min(1, v / top) * 1.4; s.vr = clamp((q.gx * vy - q.gy * vx) / (s.r * s.r) * 0.5, -9, 9); if (v > 700) sound.play("whoosh", { gain: 0.35 * Math.min(1, v / top + 0.3), rate: 0.9 + v / top * 0.4 }); }
  }
  /** Somebody is here. Now is the time to fetch what the stickers say next. */
  poke() { if (!this.more) { this.more = true; this.later?.(); for (const n of ["boom", "crowd_gasps", ...this.list.flatMap((s) => s.part.more || [])]) sound.load(n); } this.last = performance.now(); const o = this.by.oof; if (o.asleep) { o.asleep = false; o.look = "calm"; if (!calm.matches) { o.vz = 1.7; o.z = 0.02; } } this.onpoke?.(); }
  pan(s) { return (s.x / this.W * 2 - 1) * 0.6; }

  // ---------------------------------------------------------------- a tap
  strike(s, from = null, how = {}) {
    if (!how.loop) { this.touched = true; this.last = performance.now(); }
    if (s.id === "pug" && !s.up) { this.pugTap(s); return; }
    const g = how.at !== undefined ? { at: how.at } : sound.onGrid(s.part.grid), wait = g.at ? Math.max(0, (g.at - sound.now()) * 1000) : 0, k = how.gain ?? 1;
    if (this.looping && sound.beating && !how.loop && !how.bump) { this.slots[g.step % 32].add(s.id); s.justAt = g.step; this.onloop?.(this.slots); }
    // on its own a sticker has more to say; on the beat it stays one instrument
    const all = [s.part.snd, ...(s.part.more || [])], b = s.made ? s.made.buf : all[sound.beating || how.bump ? 0 : s.turn++ % all.length]; s.said = b;
    sound.play(b, { at: g.at, key: s.id, pan: this.pan(s), rate: 2 ** ((s.part.semi || 0) / 12), gain: (s.part.gain || 1) * k, stop: how.stop || 0 }).then((d) => { if (LASTS[b] && b !== s.part.snd && k > 0.7 && s.act > 0) { s.len = Math.min(d, LASTS[b]); s.face = s.act + s.len * 0.85; } });
    if (wait > 12) { s.sq = Math.max(s.sq, 0.35); setTimeout(() => this.react(s, from, k), wait); } else this.react(s, from, k);
    this.go();
  }
  react(s, from, k = 1) {
    const t = this.clock(), c = s.part; s.act = t; s.len = c.act || 1; s.actK = k; s.face = t + (c.face || 0) * (k < 0.7 ? 0.45 : 1); s.vsq += 9 * k; s.from = from;
    this.waves.push({ s, t, k: mix(0.8, 1.08, k) }); this.onhit?.(s, k);
    if (calm.matches) { this.go(); return; }
    const near = (r, push) => { for (const o of this.list) if (o !== s && !o.held) { const dx = o.x - s.x, dy = o.y - s.y, d = Math.hypot(dx, dy) || 1; if (d < r) { const p = (1 - d / r) * push; o.vx += dx / d * p; o.vy += dy / d * p; o.vsq += 5 * (1 - d / r); if (o.z <= 0) { o.z = 0.01; o.vz = 1.1 * (1 - d / r); } o.quiet = o.moved = true; } } };
    const n = k < 0.7 ? 0.4 : 1;
    if (s.id === "oof" && k > 0.7) near(this.u * 5, sound.beating ? 130 : 330);
    if (s.id === "rice") this.spray("grain", s, 11 * n, { up: 360, grav: 900, spread: 2.6, size: 0.1, life: 0.95 });
    // the others are in the way
    if (s.id === "sneeze") { clearTimeout(s.choo); s.choo = setTimeout(() => { this.spray("drop", s, 9 * n, { up: 420, grav: 500, spread: 3.4, size: 0.12, life: 0.7 }); if (k > 0.7) near(this.u * 5, sound.beating ? 110 : 420); this.go(); }, CHOO * 1000); }
    if (s.id === "yay") for (const q of "abcd") this.spray(q, s, 5 * n, { up: 520, grav: 900, spread: 1.7, size: 0.26, life: 1.35 });
    if (s.id === "nope" && from && !how_beat()) { const dx = s.x - from.x || 1; s.vx += Math.sign(dx) * 260 * n; }
    s.still = 0;
  }
  /** The one that does nothing, until it does. */
  pugTap(s) {
    s.tries++; const t = this.clock(); sound.tock(this.pan(s)); s.sq = Math.max(s.sq, 0.5); clearTimeout(s.hmTimer);
    const later = (ms, f) => setTimeout(f, ms);
    if (s.tries === 2 || s.tries === 3) { s.look = "hm"; s.hmTimer = later(520, () => { if (!s.up) s.look = "calm"; this.go(); }); }
    if (s.tries === 4) { s.look = "hm"; s.shake = t; if (!calm.matches) for (const o of this.list) if (o !== s) o.stare = t; }
    if (s.tries >= 5) {
      s.up = true; s.look = "loud"; s.el.setAttribute("aria-label", "Pug, wide awake: dun, dun, duuun"); this.say?.("The pug woke up."); sound.play("boom");
      this.strike(s); s.flip = this.clock(); s.vsq += 8;
      if (!calm.matches) { for (const q of "abcd") this.spray(q, s, 7, { up: 560, grav: 900, spread: 2, size: 0.27, life: 1.5 }); later(260, () => { sound.play("crowd_gasps", { gain: 0.55 }); for (const o of this.list) if (o !== s && !o.held) { o.z = 0.01; o.vz = 1.2 + Math.random() * 0.6; o.quiet = true; } this.go(); }); }
    }
    this.go();
  }
  spray(kind, s, n, o) {
    const look = this.bit?.[kind]; if (!look || calm.matches) return;
    for (let i = 0; i < n && this.bits.length < 90; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * o.spread, v = (o.speed || o.up) * (0.6 + Math.random() * 0.6); this.bits.push({ look, x: s.x + (Math.random() - 0.5) * s.rx, y: s.y - s.ry * 0.3, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 9, age: 0, life: o.life * (0.7 + Math.random() * 0.5), size: o.size * this.u * (0.7 + Math.random() * 0.6), grav: o.grav, drag: o.drag || 0.9, flat: false }); }
  }

  // ---------------------------------------------------------------- the beat and the loop
  beat(on) { sound.beat(on); if (!on) this.loop(false); this.go(); }
  loop(on) { this.looping = on; if (!on) { this.slots.forEach((s) => s.clear()); } this.onloop?.(this.slots); }
  tickStep(step, at) {
    const now = this.slots[step % 32];
    for (const id of now) { const s = this.by[id]; if (!s) { now.delete(id); continue; } if (s.justAt === step) continue; this.strike(s, null, { at, loop: true }); }
  }

  // ---------------------------------------------------------------- moving
  clock() { return performance.now() / 1000; }
  go() { if (!this.raf && this.seen && this.ready) { this.raf = requestAnimationFrame((t) => this.frame(t)); } }
  frame(now) {
    this.raf = 0; const dt = clamp((now - (this.prev || 0)) / 1000, 0.001, 0.12); this.prev = now; const t = this.clock(); let busy = false;
    for (let n = Math.max(1, Math.ceil(dt / 0.0085)), i = 0; i < n; i++) busy = this.move(dt / n, t) || busy;
    this.bits = this.bits.filter((b) => { b.age += dt; b.vx *= 1 - b.drag * dt; b.vy = b.vy * (1 - b.drag * dt) + b.grav * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt * (b.flat ? 0.15 : 1); return b.age < b.life; });
    this.waves = this.waves.filter((w) => t - w.t < 0.95);
    const quiet = (performance.now() - this.last) / 1000, o = this.by.oof;
    if (!calm.matches && !sound.beating && quiet > 13 && !o.asleep && !o.held && this.touched !== null) { o.asleep = true; o.look = "sleep"; o.nextZ = t; }
    if (o.asleep && t > o.nextZ) { o.nextZ = t + 1.35; if (this.bit) this.bits.push({ look: this.bit.z, x: o.x + o.rx * 0.5, y: o.y - o.ry * 0.62, vx: 16, vy: -34, rot: -0.2, vr: 0.12, age: 0, life: 2.3, size: this.u * 0.3, grav: 0, drag: 0.1, flat: false, grow: true }); }
    // nobody does anything: one of the people starts by themselves, without a sound
    if (!calm.matches && !sound.beating && quiet > 4.5 && t > (this.nextShow || 0)) { const F = this.list.filter((s) => s.film && !s.held), s = F[(this.shows = (this.shows ?? -1) + 1) % (F.length || 1)]; this.nextShow = t + 4.6; if (s) { s.act = t; s.len = s.part.act; s.actK = 0.5; s.said = ""; s.face = t + s.part.face; } }
    this.draw(t);
    if (busy || this.bits.length || this.waves.length || sound.beating || o.asleep || quiet < 14) this.go();
  }
  move(dt, t) {
    let busy = false; const L = this.list, beating = sound.beating;
    for (const s of L) {
      // springs: the squash and the lifted edges
      const goal = s.down && !s.held ? 0.55 : 0; s.vsq += ((goal - s.sq) * 420 - s.vsq * 13) * dt; s.sq += s.vsq * dt; s.vcurl += ((s.held ? 0.13 : 0) - s.curl) * 300 * dt - s.vcurl * 11 * dt; s.curl += s.vcurl * dt;
      const v = Math.hypot(s.vx, s.vy);
      if (s.peel < 1) { s.peel = Math.min(1, s.peel + dt / 0.24); busy = true; }
      if (s.held) {
        const h = s.held, k = 1 - Math.exp(-dt * 30), ox = s.x, oy = s.y; s.x += (h.x - h.gx - s.x) * k; s.y += (h.y - h.gy - s.y) * k; this.keepIn(s);
        const vx = (s.x - ox) / dt, vy = (s.y - oy) / dt, m = 1 - Math.exp(-dt * 14); s.vx = mix(s.vx, vx, m); s.vy = mix(s.vy, vy, m);
        s.z += (0.85 - s.z) * (1 - Math.exp(-dt * 16)); s.rot += (s.lean + clamp((h.gx * s.vy - h.gy * s.vx) * 0.000012 * 45 / this.u + s.vx * 0.00022, -0.6, 0.6) - s.rot) * (1 - Math.exp(-dt * 9));
        busy = true;
      } else if (s.fly) {
        const f = s.fly; f.t += dt / f.T; const e = Math.min(1, f.t); s.x = mix(f.x, f.tx, e); s.y = mix(f.y, f.ty, e); s.z = f.up * 4 * e * (1 - e) + 0.001; s.rot = mix(f.r, s.lean, e); busy = true;
        if (e >= 1) { s.fly = null; s.z = 0; s.vx = s.vy = 0; this.land(s, 0.6); }
      } else {
        if (s.z > 0 || s.vz) {
          s.vz -= 9.5 * dt; s.z += s.vz * dt; if (s.alpha < 1 && s.z < 1.1) s.alpha = Math.min(1, s.alpha + dt * 11); busy = true;
          if (s.z <= 0) { const k = clamp(-s.vz / 4, 0.1, 1); s.z = 0; if (!s.quiet && v > 900 && s.vz < -1) { s.vz = -s.vz * 0.42; s.vx *= 0.78; s.vy *= 0.78; } else s.vz = 0; this.land(s, k); }
        }
        if (v > 2) { const f = s.z > 0.02 ? 0.25 : 3.1, stop = s.z > 0.02 ? 0 : 420; const k = Math.max(0, 1 - f * dt - stop * dt / v); s.vx *= k; s.vy *= k; s.x += s.vx * dt; s.y += s.vy * dt; s.still = 0; busy = true; } else { s.vx = s.vy = 0; }
        s.vr += ((s.z > 0.02 ? 0 : clamp(s.lean - norm(s.rot - s.lean) - s.lean, -2, 2)) * 60 - s.vr * (s.z > 0.02 ? 0.4 : 9)) * dt; s.rot += s.vr * dt; if (Math.abs(s.vr) > 0.02) busy = true;
        // the edges of the paper
        const x0 = s.rx * 0.9, x1 = this.W - x0, y0 = s.ry * 0.9 + this.top, y1 = this.H - s.ry * 0.9;
        if (s.x < x0 || s.x > x1) { const w = Math.abs(s.vx); s.x = clamp(s.x, x0, x1); s.vx *= -0.62; if (w > 160) { s.vsq -= 7; s.vr += s.vy * 0.004; sound.slap(Math.min(0.7, w / 2200), this.pan(s)); } }
        if (s.y < y0 || s.y > y1) { const w = Math.abs(s.vy); s.y = clamp(s.y, y0, y1); s.vy *= -0.62; if (w > 160) { s.vsq += 7; s.vr += s.vx * 0.004; sound.slap(Math.min(0.7, w / 2200), this.pan(s)); } }
      }
      const run = clamp(v / 1500, 0, 1), up = s.held ? 1 : clamp(s.z, 0, 1); s.tx += (clamp(s.vy * 0.0005, -0.5, 0.5) * up - s.tx) * (1 - Math.exp(-dt * 12)); s.ty += (clamp(-s.vx * 0.0005, -0.5, 0.5) * up - s.ty) * (1 - Math.exp(-dt * 12)); s.wob += (run * up * 0.1 - s.wob) * (1 - Math.exp(-dt * 10));
      if (Math.abs(s.vsq) > 0.05 || Math.abs(s.sq) > 0.004 || Math.abs(s.vcurl) > 0.03 || t - s.act < 2 || (s.made && t - s.act < 3.2)) busy = true;
      // never on the words for good
      if (!s.held && !s.fly && !s.down && v < 3 && s.z <= 0 && t - s.act > 0.8) { s.still += dt; if (s.still > 1.1) { s.still = 0; if (s.moved && this.onWords(s) > 0.32) this.hop(s); } else if (s.moved) busy = true; }
    }
    // they bump into each other
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j]; if (a.fly || b.fly || Math.abs(a.z - b.z) > 1.5 || a.alpha < 1 || b.alpha < 1) continue;
      let dx = b.x - a.x || 0.01, dy = b.y - a.y; const gap = apart(a, b, dx, dy); if (gap >= 0) continue;
      const A = (a.rx + b.rx) ** 2, B = (a.ry + b.ry) ** 2, d = Math.hypot(dx / A, dy / B); dx /= A * d; dy /= B * d; const over = -gap, wa = a.held ? 0 : b.held ? 1 : 0.5, vn = (b.vx - a.vx) * dx + (b.vy - a.vy) * dy, soft = vn < -40 ? 0.5 : 0.05;
      a.x -= dx * over * wa * soft; a.y -= dy * over * wa * soft; b.x += dx * over * (1 - wa) * soft; b.y += dy * over * (1 - wa) * soft; if (over > 1.5) busy = true;
      if (vn < -40) {
        const p = -(1.72) * vn; a.vx -= dx * p * wa; a.vy -= dy * p * wa; b.vx += dx * p * (1 - wa); b.vy += dy * p * (1 - wa); a.moved = b.moved = true; for (const o of [a, b]) { const v = Math.hypot(o.vx, o.vy); if (v > 2400) { o.vx *= 2400 / v; o.vy *= 2400 / v; } }
        const hard = clamp(-vn / 1300, 0, 1), o = a.held || Math.hypot(a.vx, a.vy) > Math.hypot(b.vx, b.vy) ? b : a; a.vsq += 6 * hard; b.vsq += 6 * hard; a.vr -= dy * 2 * hard; b.vr += dy * 2 * hard;
        // a good knock makes the other one squeak
        if (hard > 0.16 && t > o.cool && sound.ready && (o.id !== "pug" || o.up)) { o.cool = t + 0.6; this.strike(o, null, { at: 0, gain: 0.35 + 0.3 * hard, bump: true, stop: 0.4 }); } else if (hard > 0.08) sound.slap(hard * 0.6, this.pan(o));
      }
    }
    return busy;
  }
  land(s, k) { s.vsq += 11 * k; s.curl = Math.max(s.curl, 0.16 * k); s.vcurl = 1.6 * k; if (!s.quiet) sound.slap(0.35 + 0.65 * k, this.pan(s)); s.quiet = false; if (s.held === null) this.settle(s); }
  settle(s) { s.still = 0; }
  /** Off the words, to its own place or the nearest free one. */
  hop(s) {
    const free = (x, y) => { if (this.onWords(s, x, y) > 0.2) return -1; let m = 1e9; for (const o of this.list) if (o !== s) m = Math.min(m, apart(o, s, x - o.x, y - o.y)); return m; };
    let best = null, score = -1e9; const cand = [[s.home.x, s.home.y, 60]];
    for (let y = s.ry + 4 + this.top; y < this.H - s.ry; y += this.u * 0.5) for (let x = s.rx + 4; x < this.W - s.rx; x += this.u * 0.5) cand.push([x, y, 0]);
    for (const [x, y, plus] of cand) { if (!x) continue; const f = free(x, y); if (f === -1 && !plus) continue; const sc = Math.min(f, this.u * 0.4) * 3 + plus - Math.hypot(x - s.x, y - s.y) * 0.35 - (f < 0 ? 60 : 0); if (sc > score) { score = sc; best = [x, y]; } }
    if (!best) return;
    if (calm.matches) { [s.x, s.y] = best; this.go(); return; }
    s.zi = this.order++; s.fly = { x: s.x, y: s.y, tx: best[0], ty: best[1], t: 0, T: 0.52, up: 0.9, r: s.rot }; this.go();
  }

  // ---------------------------------------------------------------- drawing
  pose(s, t) {
    const u = this.u, p = { x: s.x, y: s.y, half: s.half * s.scale, rot: s.rot, z: s.z, sx: 1 + s.sq * 0.16, sy: 1 - s.sq * 0.16, tx: s.tx, ty: s.ty, curl: s.curl, wob: s.wob, wdir: Math.atan2(-s.vy, s.vx), wph: -t * 26, alpha: s.alpha, gloss: s.part.gloss ?? 0.75 };
    if (s.held || s.peel < 1) { const a = s.grip ?? 0.8, k = s.peel; if (k < 1) { p.dir = a; p.front = mix(1.1, -0.9, k * k * (3 - 2 * k)); p.r = 0.42; p.max = 1.9 * Math.sin(Math.PI * Math.min(1, k * 1.02)) + 0.01; } }
    if (sound.beating && !s.held && !calm.matches) { const e = Math.exp(-sound.phase() * 5), side = (sound.beatNo() + s.zi) % 2 ? 1 : -1; p.sx += 0.04 * e; p.sy -= 0.045 * e; p.rot += 0.045 * side * (1 - e); p.y -= u * 0.05 * (1 - e) * Math.sin(Math.PI * sound.phase()); }
    const a = t - s.act, len = s.len, th = (x, w = 0.055) => Math.exp(-(((a - x) / w) ** 2));
    if (calm.matches) { if (a < 0.25) { p.half *= 1.05; } return p; }
    if (a >= 0 && a < len) {
      const e = 1 - a / len, k = s.actK * e, S = Math.sin;
      if (s.id === "oof") { const b = Math.min(1, a * 14) * Math.min(1, e * 2.2) * s.actK; p.half *= 1 + 0.24 * b; p.rot += 0.045 * b * S(a * 178); p.x += u * 0.035 * b * S(a * 211); p.y += u * 0.035 * b * S(a * 167); }
      else if (s.id === "cat") { p.half *= 1 + 0.14 * Math.min(1, a * 9) * Math.min(1, e * 4) * s.actK; p.y -= u * 0.06 * k * Math.abs(S(a * 12)); p.rot += 0.09 * k * S(a * 6); p.sy *= 1 + 0.035 * k * S(a * 37); }
      else if (s.id === "laugh") { const b = Math.min(1, a * 9) * Math.min(1, e * 5) * s.actK; p.half *= 1 + 0.2 * b; p.z += 0.35 * b; p.y -= u * 0.1 * b * Math.abs(S(a * 17)); p.rot += 0.05 * b * S(a * 7.5); }
      else if (s.id === "hat") { const b = Math.min(1, a * 7) * Math.min(1, e * 6) * s.actK, h = s.said === "munch" ? 0 : Math.max(0, Math.min(1, (a - 0.42) * 7)); p.half *= 1 + (0.1 + 0.2 * h) * b; p.z += 0.45 * h * b; p.y -= u * 0.08 * h * b * Math.abs(S(a * 15)); p.rot += (h ? 0.05 * h * S(a * 15) : 0.03 * S(a * 11)) * b; }
      else if (s.id === "sneeze") { const w = Math.min(1, a / CHOO), c = Math.max(0, a - CHOO), b = a < CHOO ? 0 : Math.exp(-c * 4.2) * s.actK; if (a < CHOO) { p.sy += 0.09 * w * s.actK; p.sx -= 0.04 * w * s.actK; p.rot += (0.13 * w + 0.02 * S(a * 90) * w * w) * s.actK; p.y -= u * 0.1 * w * s.actK; } p.half *= 1 + 0.32 * b; p.rot -= 0.3 * b; p.y += u * 0.2 * b; p.x -= u * 0.16 * b; p.z += 0.6 * b; p.x += u * 0.05 * b * S(a * 150); }
      else if (s.id === "joker") { const q = Math.max(0, Math.min(1, (a - (s.said === "crowd_gasps" ? 0.6 : 0.38)) * 16)) * Math.min(1, e * 3) * s.actK; p.half *= 1 + s.actK * (0.09 * th(0.03) + 0.09 * th(0.2)) + 0.46 * q; p.z += 0.7 * q; p.rot += (0.06 * th(0.03) - 0.06 * th(0.2)) * s.actK - 0.05 * q; p.y -= u * 0.12 * q; }
      else if (s.id === "rice" && s.said === "cheer_hooray") { const b = Math.min(1, a * 9) * Math.min(1, e * 3) * s.actK, h = Math.abs(S(a * 9)); p.y -= u * 0.3 * h * b; p.sy += 0.08 * (h - 0.5) * b; p.sx -= 0.04 * (h - 0.5) * b; p.rot += 0.07 * b * S(a * 9); p.half *= 1 + 0.1 * b; }
      else if (s.id === "rice") { const b = (th(0.03, 0.06) + th(0.29, 0.06) + th(0.52, 0.06) + th(0.75, 0.06)) * s.actK; p.sy -= 0.13 * b; p.sx += 0.07 * b; p.y += u * 0.08 * b; p.rot += 0.05 * (th(0.03) - th(0.29) + th(0.52) - th(0.75)) * s.actK; }
      else if (s.id === "yay") { p.wob = 0.2 * k; p.wdir = 0; p.wph = -a * 17; p.y -= u * 0.5 * Math.abs(S(a * 9.5)) * k; p.half *= 1 + 0.1 * k; }
      else if (s.id === "nope") { p.x += u * 0.24 * k * S(a * 31); p.rot += 0.12 * k * S(a * 31 + 0.7); p.ty += 0.4 * k * S(a * 31); }
      else if (s.id === "pug") { const [x1, x2, x3] = s.said === "womp" ? [0.1, 0.55, 1.8] : [0.02, 0.32, 0.66], w = (x) => Math.max(0, Math.min(1, (a - x) * 18)), b = Math.min(1, e * 5) * s.actK, j = th(x1, 0.09) + th(x2, 0.09) + 1.4 * th(x3, 0.14); p.half *= 1 + b * (0.1 * w(x1 - 0.02) + 0.12 * w(x2 - 0.02) + 0.24 * w(x3 - 0.04)); p.x += u * 0.06 * b * j * S(a * 170); p.z += 0.5 * b * w(x3 - 0.04); }
    }
    if (s.made?.motion && (a < 3 || sound.beating) && !s.held) { const m = motionPose(s.made.motion, a < 3 ? Math.max(0, a) : t), k = sound.beating ? 1 : Math.min(1, (3 - a) * 3); p.x += (m.dx || 0) * s.half * k; p.y += (m.dy || 0) * s.half * k; p.rot += (m.rot || 0) * (s.made.motion === "spin" ? 1 : k); p.z += (m.z || 0) * k; p.sx *= 1 + ((m.sx || 1) - 1) * k; p.sy *= 1 + ((m.sy || 1) - 1) * k; p.half *= m.k || 1; if (m.wob) { p.wob = m.wob * k; p.wdir = m.wdir; p.wph = m.wph; } p.curl += (m.curl || 0) * k; }
    if (s.asleep) { const b = Math.sin(t * 1.9); p.sx += 0.022 * b; p.sy += 0.03 * b; p.rot += 0.05; }
    if (s.shake && t - s.shake < 0.7) p.x += u * 0.07 * Math.sin(t * 70) * (1 - (t - s.shake) / 0.7);
    if (s.flip && t - s.flip < 0.5) { const q = (t - s.flip) / 0.5; p.half *= 1 + 0.42 * Math.sin(Math.PI * q); p.z += 0.6 * Math.sin(Math.PI * q); }
    if (s.stare && t - s.stare < 1.5) { const g = this.by.pug, q = Math.sin(Math.PI * (t - s.stare) / 1.5), d = Math.hypot(g.x - s.x, g.y - s.y) || 1; p.x += (g.x - s.x) / d * u * 0.24 * q; p.y += (g.y - s.y) / d * u * 0.24 * q; p.ty += (g.x - s.x) / d * 0.4 * q; p.tx += (g.y - s.y) / d * -0.4 * q; }
    return p;
  }
  draw(t = this.clock()) {
    const g = this.gl, L = [...this.list].sort((a, b) => (a.held ? 1e9 : a.zi) - (b.held ? 1e9 : b.zi)); g?.clear();
    const col = teal();
    for (const s of L) {
      const p = this.pose(s, t), face = t < s.face && s.looks.loud ? "loud" : s.look; let look = s.looks[face] || s.looks.calm;
      s.el.style.transform = `translate3d(${(p.x - s.home.x).toFixed(1)}px, ${(p.y - s.home.y).toFixed(1)}px, 0) rotate(${(g ? s.rot : p.rot).toFixed(3)}rad)${g ? "" : ` scale(${(p.sx * p.half / s.half).toFixed(3)}, ${(p.sy * p.half / s.half).toFixed(3)})`}`; if (s.seenAs !== p.alpha) s.el.style.opacity = s.seenAs = p.alpha; s.el.style.zIndex = s.held ? 999 : 1 + L.indexOf(s);
      if (!g) { const im = s.el.querySelector("img"), src = look?.src || im.dataset.calm || (im.dataset.calm = im.src); if (im.src !== src) im.src = src; continue; }
      if (!look || p.alpha <= 0) continue;
      for (const w of this.waves) if (w.s === s) g.arcs(p.x, p.y, Math.max(s.rx, s.ry * 0.8) * 1.12 * w.k, s.rot * 0.4, (t - w.t) / 0.95, col);
      if (face === "loud" && s.film && !calm.matches) { g.sticker(s.film.show(PLAY[s.id](Math.max(0, t - s.act), s.said)), p); continue; }
      g.sticker({ tex: look.tex, shade: look.shade, nrm: s.nrm }, p);
    }
    if (g) for (const b of this.bits) { const q = b.age / b.life; g.sticker(b.look, { x: b.x, y: b.y, half: b.size * (b.grow ? 0.6 + q : Math.min(1, b.age * 14)), rot: b.rot, alpha: Math.min(1, (1 - q) * 3), gloss: 0.6, ty: b.flat ? 0 : b.rot * 1.7 }, true); }
  }

  // ---------------------------------------------------------------- one that was made below
  adopt(made) {
    const old = this.list.filter((s) => s.made); if (old.length >= 6) this.remove(old[0]);
    const n = made.w / made.h, b = document.createElement("button"); b.type = "button"; b.className = "st made"; b.dataset.id = "own" + (this.count = (this.count || 0) + 1);
    Object.assign(b.dataset, { w: (2 * Math.min(1, n)).toFixed(3), h: (2 * Math.min(1, 1 / n)).toFixed(3), f: (2 / made.fill).toFixed(3), r: 0 }); b.setAttribute("aria-label", `Your sticker: ${made.name}`); b.style.cssText = `--w:${b.dataset.w};--h:${b.dataset.h};--f:${b.dataset.f}`;
    this.root.querySelector(".stickers").append(b);
    const s = this.enrol(b, { gain: 1.1, act: 0, gloss: 0.7, tint: "#1F6F8B" }, made); s.k = 1; this.fit(s); s.moved = true;
    if (this.gl) s.looks.calm = { tex: this.gl.texture(made.tex), shade: this.gl.texture(made.shade) }; else { const i = new Image(); i.alt = ""; i.src = made.tex.toDataURL(); b.append(i); s.looks.calm = {}; }
    if (this.gl) s.nrm = this.gl.texture(made.nrm, false);
    s.home.x = b.offsetLeft + b.offsetWidth / 2; s.home.y = b.offsetTop + b.offsetHeight / 2; s.alpha = 0;
    return s;
  }
  /** The best place for a new one: the empty spot first, then wherever there is room. */
  placeFor(s) { s.x = this.W / 2; s.y = this.H * 0.8; const e = this.spot; if (e && !e.classList.contains("taken")) { e.classList.add("taken"); return { x: e.offsetLeft + e.offsetWidth / 2, y: e.offsetTop + e.offsetHeight / 2 }; } let best = null, m = -1e9; for (let y = s.ry + 60; y < this.H - s.ry - 60; y += this.u * 0.4) for (let x = s.rx + 8; x < this.W - s.rx; x += this.u * 0.4) { if (this.onWords(s, x, y) > 0.08) continue; let f = 1e9; for (const o of this.list) if (o !== s) f = Math.min(f, apart(o, s, x - o.x, y - o.y)); const k = Math.min(f, 10) - Math.abs(x - this.W / 2) * 0.05; if (k > m) { m = k; best = { x, y }; } } return best || { x: s.x, y: s.y }; }
  arrive(s, at) { s.x = at.x; s.y = at.y; s.alpha = 1; s.rot = s.lean = (Math.random() - 0.5) * 0.2; s.z = calm.matches ? 0 : 0.8; s.vz = -2; s.zi = this.order++; this.last = performance.now(); this.go(); }
  remove(s) { this.list.splice(this.list.indexOf(s), 1); delete this.by[s.id]; s.el.remove(); if (this.gl) this.gl.drop(s.looks.calm.tex, s.looks.calm.shade, s.nrm); }
}
/** The room between two stickers, below nothing when they overlap; their edges count as ovals. */
function apart(a, b, dx, dy) { const d = Math.hypot(dx, dy) || 0.01, e = Math.hypot(dx / (a.rx + b.rx), dy / (a.ry + b.ry)); return d - 0.92 * d / e; }
const how_beat = () => sound.beating;
const norm = (a) => a - TAU * Math.round(a / TAU);
