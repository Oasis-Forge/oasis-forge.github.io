// "Feed it anything": photos, a video, a selfie, words go into Oof and come out as stickers.
import { Stage, picture, nap, ease, spring, move, moved, on, grab } from "./stage.js";
import { sound } from "./sound.js";
import { calm, clamp, mix, TAU } from "./sheet.js";
import { styled, STYLES } from "./words.js";
import { bake, canvas } from "./bake.js";

const CLIP = { n: 12, cols: 4, T: 1.0667 };
// what each thing turns into: its stickers, their places round the middle, their sounds
const OUT = {
  photo: { says: "The dog, cut out for you.", out: [["stickers/dog.webp"]], play: () => sound.play("dog_bark", { key: "f1" }) },
  video: { says: "It moves, and keeps its sound.", out: [["clip"]], play: () => sound.play("laugh", { rate: 1.34, key: "f2" }) },
  selfie: { says: "No background. It moves too.", out: [["me"]], play: () => sound.play("cheer", { key: "f3", gain: 0.9 }) },
  words: { says: "In any style. Tap it again.", out: [["words"]], play: (f) => { sound.play("rooster", { key: "f4", rate: 1 + 0.06 * (f.turn % 4) }); } },
  photos: { says: "A whole pack in one go.", out: [["feed/duck.webp", -0.52, -0.44, 0.6, -0.16], ["feed/cactus.webp", 0.5, -0.42, 0.62, 0.12], ["feed/donut.webp", -0.5, 0.46, 0.56, 0.1], ["stickers/cat.webp", 0.5, 0.48, 0.58, -0.1]], play: () => [0, 1, 2, 3].forEach((i) => setTimeout(() => sound.note(i * 2 + 1), i * 95)) },
  old: { says: "In a pack, and now it honks. On Android.", out: [["stickers/heart.webp"]], play: () => sound.play("air_horn", { key: "f6", gain: 0.8 }) },
};
const MOUTH = 0.291;

export class Feed {
  constructor(root) {
    this.root = root; const $ = (q) => root.querySelector(q); this.table = $(".table"); this.said = $(".tip"); this.more = $(".hungry");
    this.foods = [...root.querySelectorAll(".food")].map((el) => ({ id: el.dataset.food, el, tag: el.querySelector("small"), name: el.querySelector("b"), was: el.querySelector("small").textContent, state: "raw", sq: 0, vsq: 0, x: 0, y: 0, vx: 0, vy: 0, z: 0, lean: +el.dataset.r * TAU / 360, act: -9, turn: 0, ...OUT[el.dataset.food] }));
    this.oof = { el: $(".oof"), sq: 0, vsq: 0, goal: 0, rot: 0, vrot: 0, ex: 0, ey: 0, eyes: "dot", mouth: "smile", act: -9, big: 0 }; this.queue = []; this.look = null;
    this.stage = new Stage(this.table, $("canvas"), () => this.fetch(), (t, dt) => this.draw(t, dt)); this.stage.onsize = () => this.measure();
    for (const f of this.foods) grab(f.el, { box: this.table, tap: () => this.tap(f), lift: (p) => { f.held = p; f.gx = p.x0 - f.x; f.gy = p.y0 - f.y; sound.wake(); sound.peel(); this.top = f; this.stage.wake(); }, drag: () => this.stage.wake(), drop: (p, gone) => this.drop(f, p, gone) });
    grab(this.oof.el, { box: this.table, tap: () => this.poke(), lift() {}, drag() {}, drop() {} });
    this.table.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") { const r = this.table.getBoundingClientRect(); this.eye = { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() / 1000 }; this.stage.wake(); } });
    this.more.addEventListener("click", () => { sound.wake(); this.again(); });
  }
  async fetch() {
    const S = this.stage, L = (n, nrm) => Promise.all([picture(n), nrm ? picture(nrm) : null]).then(([a, b]) => S.look(a, b)), o = this.oof, faces = ["eyes_dot", "eyes_arc", "eyes_tight", "mouth_smile", "mouth_wide", "mouth_chew1", "mouth_chew2", "mouth_full", "mouth_blow", "mouth_grin"];
    for (const n of ["dog_bark", "laugh", "cheer", "rooster", "air_horn", "whoosh", "pop"]) sound.load(n);
    o.looks = {}; const jobs = [L("feed/body.webp", "stickers/oof_n.webp").then((l) => { o.body = l; }), ...faces.map((n) => picture(`feed/${n}.webp`).then((i) => { o.looks[n] = S.look(i, null, false); }))];
    for (const f of this.foods) jobs.push(picture(`feed/${f.id}.webp`).then((i) => { f.raw = S.look(i); }));
    await Promise.all(jobs);
    // the clip on the film strip, and what comes out, can come a moment later
    picture("feed/clip.webp").then((i) => { const f = this.foods.find((f) => f.id === "video"), base = f.raw.img, c = canvas(base.naturalWidth), g = c.getContext("2d"); this.reel = { f, g, c, base, clip: i, w: i.naturalWidth / CLIP.cols, h: i.naturalHeight / (CLIP.n / CLIP.cols), at: -1 }; S.wake(); });
    this.outs();
    if (!calm.matches) { this.foods.forEach((f, i) => { f.z = 0.9 + i * 0.35; f.vz = -5; }); setTimeout(() => { for (const f of this.foods) if (!f.held && f.state === "raw") { f.z = 0; f.vz = 0; } }, 2200); }
  }
  async outs() {
    const S = this.stage;
    for (const f of this.foods) f.bits = await Promise.all(f.out.map(async ([n, dx = 0, dy = 0, k = 1, r = 0], i) => {
      const b = { dx, dy, k, r, i };
      if (n === "clip") { const im = await picture("feed/dance.webp"), w = im.naturalWidth / CLIP.cols, c = canvas(w), g = c.getContext("2d"); g.drawImage(im, 0, 0); b.look = S.look(c); b.frame = (i) => { g.clearRect(0, 0, w, w); g.drawImage(im, -(i % CLIP.cols) * w, -Math.floor(i / CLIP.cols) * w); S.gl.refresh(b.look.tex, c); }; }
      else if (n === "me") { b.look = S.look(await picture("feed/me.webp")); b.two = S.look(await picture("feed/mew.webp")); }
      else if (n === "words") { await document.fonts.load("40px Bangers").catch(() => {}); b.styles = []; b.style = async (i) => { const q = i % STYLES.length; b.styles[q] ||= S.look((await word(q)).tex); b.look = b.styles[q]; S.wake(); }; await b.style(0); }
      else b.look = S.look(await picture(n), n.startsWith("stickers/") ? await picture(n.replace(".webp", "_n.webp")) : null);
      return b;
    }));
    this.full = true; S.wake();
  }
  measure() {
    const o = this.oof; o.x = o.el.offsetLeft + o.el.offsetWidth / 2; o.y = o.el.offsetTop + o.el.offsetHeight / 2; o.half = o.el.offsetWidth / 2;
    for (const f of this.foods) { const p = f.el.querySelector(".plate"); f.hx = f.el.offsetLeft + p.offsetLeft + p.offsetWidth / 2; f.hy = f.el.offsetTop + p.offsetTop + p.offsetHeight / 2; f.half = p.offsetWidth / 2; if (!f.held && !f.fly) { f.x = f.hx; f.y = f.hy; } }
  }
  face(eyes, mouth) { this.oof.eyes = eyes; this.oof.mouth = mouth; this.stage.wake(); }
  say(t) { this.said.textContent = t; }

  // ---------------------------------------------------------------- hands
  tap(f) { sound.wake(); this.stage.wake(); if (f.state === "raw") this.eat(f); else if (f.state === "sticker") this.hit(f); }
  hit(f) { f.act = performance.now() / 1000; f.vsq += 9; f.turn++; if (f.id === "words") f.bits[0].style(f.turn); f.play(f); this.stage.wake(); }
  drop(f, p, gone) {
    f.held = null; f.vx = clamp(p.vx, -2200, 2200); f.vy = clamp(p.vy, -2200, 2200); const o = this.oof, d = Math.hypot(f.x - o.x, f.y - o.y), v = Math.hypot(f.vx, f.vy), to = ((o.x - f.x) * f.vx + (o.y - f.y) * f.vy) / (d * v || 1); sound.wake();
    if (f.state === "raw" && !gone && p.far && (d < o.half * 1.3 || (v > 500 && to > 0.86))) this.eat(f, true); else { f.back = true; sound.slap(0.3); } this.stage.wake();
  }
  poke() { const o = this.oof; sound.wake(); o.vsq += 10; o.vrot += (Math.random() - 0.5) * 6; if (!this.busy) { this.face("tight", "blow"); sound.burp(0.05 + Math.random() * 0.2); clearTimeout(this.calmDown); this.calmDown = setTimeout(() => !this.busy && this.rest(), 420); } this.stage.wake(); }
  rest() { this.face("dot", "smile"); }

  // ---------------------------------------------------------------- the meal
  async eat(f, near = false) {
    f.state = "queue"; this.queue.push([f, near]); if (this.busy) return; this.busy = true; clearTimeout(this.calmDown); while (this.queue.length && !this.full) await nap(60);
    for (let q; (q = this.queue.shift());) await this.bite(...q); this.busy = false; this.rest(); if (this.foods.every((x) => x.state === "sticker")) this.done();
  }
  async bite(f, near) {
    const o = this.oof, fast = () => (calm.matches ? 0.3 : this.queue.length ? 0.55 : 1), go = (ms) => nap(ms * fast());
    this.face("dot", "wide"); this.top = f; f.state = "in"; f.back = false; f.fly = { x: f.x, y: f.y, t: 0, T: (near ? 0.2 : 0.48) * (calm.matches ? 0.01 : 1), eat: true }; sound.play("whoosh", { gain: 0.4 }); this.stage.wake(); await nap(f.fly.T * 1000);
    f.state = "eaten"; f.fly = null; o.vsq += 12; sound.crunch(0); this.say("Mmm.");
    for (let i = 0; i < 6; i++) { this.face("tight", i % 2 ? "chew2" : "chew1"); if (i) sound.crunch(i); o.vsq += 5; o.vrot += (i % 2 ? 1 : -1) * 2.4; await go(118); }
    this.face("dot", "full"); sound.gulp(); await go(330); this.face("tight", "full"); o.goal = 0.9; this.stage.wake(); await go(300);
    o.goal = 0; o.vsq -= 26; o.act = performance.now() / 1000; this.face("tight", "wide"); sound.burp(0.12); f.state = "out"; f.x = o.x; f.y = o.y + o.half * MOUTH; f.fly = { x: f.x, y: f.y, t: 0, T: calm.matches ? 0.01 : 0.56 }; f.tag.textContent = f.says; f.el.classList.add("done"); f.el.setAttribute("aria-label", `${f.name.textContent}, a sticker now. ${f.says}`); this.stage.wake(); await nap(f.fly.T * 1000);
    f.fly = null; f.x = f.hx; f.y = f.hy; f.vsq = 14; f.state = "sticker"; sound.slap(0.8); this.say(f.says); this.face("arc", "grin"); this.hit(f); f.turn = 0; await go(620);
  }
  async done() {
    await nap(500); if (this.busy) return; this.face("dot", "full"); await nap(420); const o = this.oof; o.goal = 0.8; await nap(380); o.goal = 0; o.vsq -= 34; o.big = 1; o.act = performance.now() / 1000; this.face("tight", "wide"); sound.burp(1); for (const f of this.foods) { const dx = f.hx - o.x, dy = f.hy - o.y, d = Math.hypot(dx, dy); f.vx += dx / d * 420; f.vy += dy / d * 420; f.vsq += 8; f.back = true; } this.stage.wake(); await nap(950); o.big = 0; this.face("arc", "smile"); this.say("Excuse him. All of that was one app."); this.more.hidden = false; setTimeout(() => !this.busy && this.rest(), 1800);
  }
  again() { this.more.hidden = true; for (const f of this.foods) { f.state = "raw"; f.tag.textContent = f.was; f.el.classList.remove("done"); f.el.removeAttribute("aria-label"); f.z = calm.matches ? 0 : 0.8; f.vz = -3; } this.say("Hungry again. Go on."); this.stage.wake(); }

  // ---------------------------------------------------------------- drawing
  draw(t, dt) {
    const S = this.stage, G = S.gl, o = this.oof; let busy = spring(o, dt, o.goal) || this.busy; o.vrot += (-o.rot * 160 - o.vrot * 9) * dt; o.rot += o.vrot * dt; if (Math.abs(o.vrot) > 0.02) busy = true;
    if (this.reel && this.reel.f.state === "raw") this.roll(t);
    // things on their way
    for (const f of this.foods) {
      if (spring(f, dt)) busy = true;
      if (f.held) { const k = 1 - Math.exp(-dt * 30), ox = f.x; f.x += (f.held.x - f.gx - f.x) * k; f.y += (f.held.y - f.gy - f.y) * k; f.tilt = mix(f.tilt || 0, clamp((f.x - ox) / dt * 0.0004, -0.5, 0.5), 0.2); f.z += (0.8 - f.z) * k * 0.5; busy = true; }
      else if (f.fly) { f.fly.t = Math.min(1, f.fly.t + dt / f.fly.T); busy = true; }
      else { if (f.z > 0 || f.vz) { f.vz = (f.vz || 0) - 9.5 * dt; f.z += f.vz * dt; busy = true; if (f.z <= 0) { f.z = 0; f.vz = 0; f.vsq += 9; if (this.stage.seen && sound.ready) sound.slap(0.35); } } if (f.back) { f.vx += ((f.hx - f.x) * 130 - f.vx * 15) * dt; f.vy += ((f.hy - f.y) * 130 - f.vy * 15) * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.tilt = (f.tilt || 0) * 0.9; busy = true; if (Math.hypot(f.hx - f.x, f.hy - f.y) < 0.6 && Math.hypot(f.vx, f.vy) < 8) { f.back = false; f.x = f.hx; f.y = f.hy; } } }
      const want = !this.busy && f.held && f.state === "raw"; if (want) this.eye = { x: f.x, y: f.y, t, food: true }; if (f.fly) this.eye = { x: f.x, y: f.y, t };
    }
    const hold = this.foods.find((f) => f.held && f.state === "raw"); if (!this.busy && hold) { const d = Math.hypot(hold.x - o.x, hold.y - o.y); o.eyes = "dot"; o.mouth = d < o.half * 2.4 ? "wide" : "smile"; this.wanted = true; } else if (!this.busy && this.wanted) { this.wanted = false; this.rest(); }
    // his eyes: on the food, on the mouse, or anywhere
    if (!this.eye || t - this.eye.t > 2.6) { if (!calm.matches && t > (o.next || 0)) { o.next = t + 1.4 + Math.random() * 2; const raw = this.foods.filter((f) => f.state === "raw"), f = raw[Math.floor(Math.random() * raw.length)]; this.gaze = f && Math.random() < 0.75 ? f : null; if (f && Math.random() < 0.3 && !this.busy) { o.mouth = "wide"; setTimeout(() => { if (!this.busy && !this.wanted) this.rest(); }, 420); } } }
    const e = this.eye && t - this.eye.t <= 2.6 ? this.eye : this.gaze, ex = e ? clamp((e.x - o.x) / S.W * 3, -1, 1) * 0.055 : 0, ey = e ? clamp((e.y - o.y) / S.H * 3, -1, 1) * 0.045 : 0; o.ex += (ex - o.ex) * (1 - Math.exp(-dt * 13)); o.ey += (ey - o.ey) * (1 - Math.exp(-dt * 13));
    if (!calm.matches && t > (o.blink || 0)) { o.blink = t + 1.8 + Math.random() * 3; o.shut = t + 0.1; }
    for (const f of this.foods) if (f !== this.top) this.food(f, t);
    const a = t - o.act, burst = Math.max(0, 1 - a / (o.big ? 0.95 : 0.4)), br = calm.matches ? 0 : Math.sin(t * 2.1) * 0.012, p = { x: o.x + (burst && !calm.matches ? Math.sin(t * 190) * 2.4 * burst * (1 + o.big) : 0), y: o.y, half: o.half * (1 + 0.1 * burst * (1 + o.big)), rot: o.rot + (calm.matches ? 0 : Math.sin(t * 1.05) * 0.03), sx: 1 + o.sq * 0.13 - br, sy: 1 - o.sq * 0.13 + br, gloss: 0.75 };
    if (o.body) {
      if (a < 0.95) S.arcs(o.x, o.y, o.half * (0.92 + 0.14 * o.big), a / 0.95); G.sticker(o.body, p); const eyes = o.eyes === "dot" && t < o.shut ? "arc" : o.eyes, wide = o.mouth === "wide" ? -0.07 : 0;
      const q = on(p, o.eyes === "dot" ? o.ex : 0, (o.eyes === "dot" ? o.ey : 0) + wide), m = on(p, o.ex * 0.4, o.ey * 0.3); G.sticker(o.looks["mouth_" + o.mouth], { ...p, x: m.x, y: m.y, gloss: 0 }); G.sticker(o.looks["eyes_" + eyes], { ...p, x: q.x, y: q.y, gloss: 0 });
    }
    if (this.top) this.food(this.top, t);
    return busy || !calm.matches;
  }
  food(f, t) {
    if (f.state === "eaten") return; const S = this.stage, G = S.gl, o = this.oof, a = t - f.act, raw = f.state === "raw" || f.state === "queue" || f.state === "in"; let x = f.x, y = f.y, k = 1, rot = f.lean + (f.tilt || 0), z = f.z || 0, bend = {};
    if (f.fly) {
      const q = f.fly.t, e = f.fly.eat ? q * q : 1 - (1 - q) ** 2.2;
      if (f.fly.eat) { x = f.x = mix(f.fly.x, o.x, e); y = f.y = mix(f.fly.y, o.y + o.half * MOUTH, e) - Math.sin(Math.PI * q) * o.half * 0.5; k = mix(1, 0.16, q ** 3); rot += q * 1.2; z = 0.7 * Math.sin(Math.PI * q); if (q > 0.35) bend = { dir: 1.57, front: mix(1, -0.5, (q - 0.35) / 0.65), r: 0.5, max: 2.2 }; }
      else { x = f.x = mix(f.fly.x, f.hx, e); y = f.y = mix(f.fly.y, f.hy, e) - Math.sin(Math.PI * q) * o.half * 0.35; k = mix(0.2, 1, Math.min(1, e * 1.3)); rot += (1 - e) * -7; z = 0.9 * Math.sin(Math.PI * q); }
    }
    const P = { x, y, half: f.half * k, rot, z, sx: 1 + f.sq * 0.16, sy: 1 - f.sq * 0.16, gloss: raw ? 0.25 : 0.7, ...bend };
    f.el.firstElementChild.style.transform = `translate(${(x - f.hx).toFixed(1)}px, ${(y - f.hy).toFixed(1)}px)`;
    if (raw) { if (f.raw) G.sticker(f.raw, P); return; } if (!f.bits) return;
    if (a < 0.95) S.arcs(x, y, f.half * 0.95, a / 0.95);
    for (const b of f.bits) {
      const c = on(P, b.dx * (f.fly ? f.fly.t : 1), b.dy * (f.fly ? f.fly.t : 1)), q = { ...P, x: c.x, y: c.y, half: P.half * b.k * (f.bits.length > 1 ? 1 : 1.06), rot: rot + b.r }; let look = b.look; const live = !calm.matches && !f.fly;
      if (f.id === "video" && live) { const n = Math.floor(t % CLIP.T / CLIP.T * CLIP.n); if (n !== b.at) { b.at = n; b.frame(n); } }
      if (f.id === "selfie") { const beat = t / 1.0667 % 2; if (live) moved(q, { rot: 0.09 * Math.sin(t * 5.89), dy: -0.05 * Math.abs(Math.sin(t * 5.89)) }); if (beat > 1 && live) look = b.two; }
      if (f.id === "photos" && live) { const h = a - b.i * 0.095; if (h > 0 && h < 0.4) { q.y -= Math.sin(Math.PI * h / 0.4) * f.half * 0.35; q.z += 0.4; } }
      if (f.id === "photo" && a < 0.5 && live) q.rot += 0.12 * Math.sin(a * 40) * (1 - a / 0.5);
      if (f.id === "words" && live) moved(q, { rot: 0.05 * Math.sin(t * 3) }); if (f.id === "old" && a < 1 && live) moved(q, move("shake", t));
      G.sticker(look, q);
    }
  }
  /** The little film that runs on its strip while it waits to be eaten. */
  roll(t) { const r = this.reel, n = calm.matches ? 0 : Math.floor(t % CLIP.T / CLIP.T * CLIP.n); if (n === r.at) return; r.at = n; const g = r.g, N = r.c.width; g.clearRect(0, 0, N, N); g.save(); g.beginPath(); g.rect(N * 0.255, N * 0.17, N * 0.49, N * 0.61); g.clip(); g.drawImage(r.clip, (n % CLIP.cols) * r.w, Math.floor(n / CLIP.cols) * r.h, r.w, r.h, N * 0.255, N * 0.17, N * 0.49, N * 0.61); g.restore(); g.drawImage(r.base, 0, 0); this.stage.gl.refresh(r.f.raw.tex, r.c); }
}
const made = []; async function word(i) { return (made[i] ||= bake(styled("I need a nap", STYLES[i][0], 256, 23), { rim: 10, puff: 0.2, gloss: 0.8 })); }
