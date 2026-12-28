// "Now go too far": one sticker, and everything the app can put on it. Frames, outlines, words, extras and moves, or all at once.
import { Stage, picture, nap, spring, move, moved, on, grab, bag } from "./stage.js";
import { sound } from "./sound.js";
import { calm, clamp, TAU } from "./sheet.js";
import { styled, STYLES, fontOf } from "./words.js";
import { bake, canvas, plateOf } from "./bake.js";

// where the head, the eyes and the mouth are, in parts of the half size, and how big a hat it takes
const WHO = {
  pug: { name: "pug", src: "stickers/pug.webp", nrm: "stickers/pug_n.webp", snd: "womp", top: [0.1, -0.84], eyes: [0.19, -0.27, 0.56], lip: [0.21, -0.09] },
  cat: { name: "cat", src: "stickers/cat.webp", nrm: "stickers/cat_n.webp", snd: "cat_curious", top: [0, -0.74], eyes: [-0.07, -0.42, 0.34], lip: [-0.06, -0.2], hat: 0.8 },
  llama: { name: "llama", src: "feed/llama.webp", snd: "aww_soft", top: [0, -0.86], eyes: [0, -0.08, 0.86], lip: [0, 0.34], hat: 1.1 },
  joker: { name: "man in a hat", src: "stickers/joker.webp", nrm: "stickers/joker_n.webp", snd: "laugh_evil", top: [0.02, -0.84], eyes: [-0.04, -0.45, 0.22], lip: [-0.03, -0.32], hat: 0.66 },
  pearl: { name: "girl with the pearl", src: "feed/pearl.webp", snd: "crowd_gasps", top: [-0.06, -0.82], eyes: [-0.35, -0.33, 0.32], lip: [-0.41, -0.07], hat: 0.8 },
  sun: { name: "laughing face", src: "stickers/sun.webp", nrm: "stickers/sun_n.webp", snd: "laugh_big", top: [0, -0.84], eyes: [0, -0.15, 0.7], lip: [0, 0.08] },
};
// how the sticker sits in each frame, and what the frame is called
const FRAMES = {
  polaroid: [0.62, 0, -0.14, "a polaroid"], film: [0.56, 0, -0.01, "a strip of film"], comic: [0.76, 0, 0, "a comic burst"], hearts: [0.76, 0, 0, "far too many hearts"], burst: [0.86, 0, 0, "a burst"], gradient: [0.84, 0, 0, "a gradient"],
  birthday: [0.72, 0, 0.2, "a birthday frame", 1], ramadan: [0.72, 0, 0.2, "a Ramadan frame", 1], eid: [0.7, 0.06, 0.2, "an Eid frame", 1], diwali: [0.66, 0, 0.16, "a Diwali frame", 1], christmas: [0.7, 0, 0.18, "a Christmas frame", 1], newyear: [0.72, 0, 0.2, "a New Year frame", 1], goal: [0.72, -0.08, 0.2, "a goal frame", 1],
};
const LINES = { black: ["#1b1a17", "a black outline"], coral: ["#ff6b4a", "a coral outline"], teal: ["#1f6f8b", "a teal outline"], amber: ["#f2ad2e", "an amber outline"], neon: ["#ff3fa4", "a neon glow"] };
const PARTS = { crown: ["top", 0.4, "a crown"], party: ["top", 0.42, "a party hat"], tophat: ["top", 0.44, "a top hat"], shades: ["eyes", 1, "shades"], stache: ["lip", 0.36, "a moustache"], tear: ["tear", 0.17, "one tear"], anger: ["temple", 0.24, "rage"], love: ["side", 0.36, "hearts"], fire: ["low", 0.42, "fire"], star: ["side", 0.32, "stars"], spark: ["side", 0.3, "sparkles"], note: ["side", 0.3, "a tune"], bang: ["side", 0.36, "a shock"] };
const MOVES = { spin: "It spins.", bounce: "It bounces.", wave: "It ripples.", float: "It floats.", shake: "It shakes.", jelly: "It is jelly now.", sway: "It sways.", nod: "It agrees.", heartbeat: "It beats.", flip: "It flips." };
const SAYINGS = ["No way", "Plot twist", "Send help", "Best day ever", "Nobody told me", "I need a nap", "Still loading", "Excuse me, what", "Five more minutes", "Not my best day", "Too much", "Monday"];
const any = (a) => a[Math.floor(Math.random() * a.length)], cap = (t) => t[0].toUpperCase() + t.slice(1);

export class Dress {
  constructor(root) {
    this.root = root; const $ = (q) => root.querySelector(q), all = (q) => [...root.querySelectorAll(q)]; this.$ = $; this.all = all;
    this.who = "pug"; this.set = { frame: null, line: null, fry: false, style: "comic", text: "", move: "sway", rate: 1 }; this.extras = []; this.pose = { x: 0, y: 0, half: 1 }; this.sq = this.vsq = 0; this.dx = this.dy = this.vx = this.vy = 0; this.act = -9; this.turns = []; this.cache = new Map();
    this.stage = new Stage($(".mirror"), $(".mirror canvas"), () => this.fetch(), (t, dt) => this.draw(t, dt)); this.said = $(".tip");
    const tap = (q, f) => all(q).forEach((b) => b.addEventListener("click", () => { sound.wake(); f(b); }));
    tap("[data-tab]", (b) => { for (const o of all("[data-tab]")) o.setAttribute("aria-pressed", o === b); for (const p of all("[data-tray]")) p.hidden = p.dataset.tray !== b.dataset.tab; });
    tap(".wild", () => this.wild()); tap(".strip", () => this.strip()); tap(".keep", (b) => this.keep(b)); tap(".another", () => this.words(any(SAYINGS.filter((s) => s !== this.set.text)), any(STYLES)[0]));
    tap("[data-who]", (b) => this.turn(() => { this.who = b.dataset.who; this.marks(); }, true)); tap("[data-frame]", (b) => this.turn(() => { this.set.frame = this.set.frame === b.dataset.frame ? null : b.dataset.frame; this.marks(); }));
    tap("[data-line]", (b) => { const v = b.dataset.line; if (v === "fry") this.set.fry = !this.set.fry; else this.set.line = this.set.line === v ? null : v; this.marks(); this.vsq += 9; sound.slap(0.6); this.stage.wake(); }); tap("[data-part]", (b) => this.part(b.dataset.part));
    tap("[data-style]", (b) => this.words(this.set.text || any(SAYINGS), b.dataset.style)); tap("[data-act]", (b) => { this.set.move = this.set.move === b.dataset.act ? null : b.dataset.act; this.said.textContent = this.set.move ? MOVES[this.set.move] : "Standing still."; this.marks(); this.strike(); });
    let late = 0; $("#saying").addEventListener("input", (e) => { clearTimeout(late); late = setTimeout(() => this.words(e.target.value, this.set.style, true), 120); }); $(".sayform").addEventListener("submit", (e) => { e.preventDefault(); this.strike(); });
    grab($(".doll"), { box: $(".mirror"), tap: () => { sound.wake(); this.strike(); }, lift: (p) => this.lift(p), drag: () => this.stage.wake(), drop: (p) => this.drop(p) }); this.marks();
  }
  async fetch() {
    const S = this.stage; for (const w of Object.values(WHO)) if (w.snd) sound.load(w.snd); sound.load("ta_da_wow");
    await Promise.all(Object.entries(WHO).filter(([, w]) => w.src).map(async ([k, w]) => { const [i, n] = await Promise.all([picture(w.src), w.nrm ? picture(w.nrm) : null]); w.img = i; w.look = S.look(i, n); }));
    Promise.all(Object.keys(PARTS).map(async (k) => { const i = await picture(`dress/${k}.webp`); this.cache.set("part " + k, S.look(i)); })).then(() => { this.dressed = true; S.wake(); return this.ahead(); }); this.say(false);
    // letters as they really look, on the buttons
    for (const [s] of STYLES) document.fonts.load(`40px ${fontOf(s)}`).catch(() => {});
  }
  get me() { return WHO[this.who]; }
  /** Made once, then kept: a frame as a thick sticker, a coloured edge, a fried picture. */
  once(key, make) { if (!this.cache.has(key)) { this.cache.set(key, null); make().then((v) => { this.cache.set(key, v); this.stage.wake(); }).catch(() => this.cache.delete(key)); } return this.cache.get(key); }
  frame(n) { return this.once("frame " + n, async () => { return this.stage.look(await picture(`dress/${n}.webp`)); }); }
  /** The frames, one after the other, before they are asked for. */
  async ahead() { for (const n of Object.keys(FRAMES)) { this.frame(n); await nap(120); } }
  put(b) { const l = this.stage.look(b.tex, b.nrm); l.img = b.tex; return l; }
  edge(who, line) {
    return this.once(`edge ${who} ${line}`, async () => {
      const i = WHO[who].img, n = 512, c = canvas(n), g = c.getContext("2d"), [col] = LINES[line]; g.drawImage(i, 56, 56, 400, 400);
      if (line === "neon") { const q = plateOf(c, 3), o = canvas(n), h = o.getContext("2d"); h.shadowColor = col; for (const b of [34, 20, 10, 6]) { h.shadowBlur = b; h.drawImage(q, 0, 0); } return this.stage.look(o, null, false); }
      const p = plateOf(c, 17), h = p.getContext("2d"); h.globalCompositeOperation = "source-in"; h.fillStyle = col; h.fillRect(0, 0, n, n); return this.stage.look(p);
    });
  }
  fried(who) {
    return this.once("fried " + who, async () => {
      const c = canvas(400), g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(WHO[who].img, 0, 0, 400, 400); const d = g.getImageData(0, 0, 400, 400), p = d.data;
      for (let i = 0; i < p.length; i += 4) { if (!p[i + 3]) continue; const grey = p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11, r = (Math.random() - 0.5) * 62; for (let k = 0; k < 3; k++) { const v = grey + (p[i + k] - grey) * 2.7; p[i + k] = clamp((Math.round((v - 128) * 2.1 / 42) * 42 + 128) + r + [44, 6, -34][k], 0, 255); } }
      g.putImageData(d, 0, 0); return { ...this.stage.look(c), nrm: WHO[who].look.nrm, img: c };
    });
  }
  written() { const { text, style } = this.set; return text.trim() ? this.once(`text ${style} ${text.trim()}`, async () => { await document.fonts.load(`40px ${fontOf(style)}`).catch(() => {}); const n = 256, art = styled(text, style, n, 20), d = art.getContext("2d").getImageData(0, 0, n, n).data; let top = 0; while (top < n / 2 && !d.subarray(top * n * 4, (top + 1) * n * 4).some((v, i) => i % 4 === 3 && v > 60)) top++; const l = this.put(bake(art, { rim: 7.5, puff: 0.18, gloss: 0.8 })); l.tall = 1 - (top - 7) / (n / 2); return l; }) : null; }

  // ---------------------------------------------------------------- what the buttons do
  marks() {
    const s = this.set, press = (q, f) => this.all(q).forEach((b) => b.setAttribute("aria-pressed", f(b.dataset))); press("[data-who]", (d) => d.who === this.who); press("[data-frame]", (d) => d.frame === s.frame); press("[data-line]", (d) => (d.line === "fry" ? s.fry : d.line === s.line)); press("[data-style]", (d) => !!s.text && d.style === s.style); press("[data-act]", (d) => d.act === s.move); press("[data-part]", (d) => this.extras.some((e) => e.n === d.part)); const k = this.$(".keep"); if (!k.dataset.busy) { k.textContent = "Keep this one"; delete k.dataset.go; }
  }
  strike() { this.act = performance.now() / 1000; this.vsq += 9; const w = this.me; if (w.buf) sound.play(w.buf, { key: "dress", rate: this.set.rate }); else sound.play(w.snd || "pop", { key: "dress", rate: (w.rate || 1) * this.set.rate }); this.stage.wake(); }
  turn(f, talk = false) { sound.peel(); if (calm.matches) { f(); if (talk) this.strike(); this.stage.wake(); return; } this.turns.push({ f, talk, t: 0, T: 0.34 }); this.stage.wake(); }
  words(text, style, typing = false) { this.set.text = text.slice(0, 24); this.set.style = style; if (!typing) this.$("#saying").value = this.set.text; this.popWords = performance.now() / 1000; this.marks(); if (!typing) sound.slap(0.7); this.stage.wake(); }
  spot(n) { const w = this.me, [where, base] = PARTS[n], e = w.eyes[2], hat = w.hat || 1, size = where === "top" || where === "temple" ? base * hat : where === "tear" ? base * e * 2 : base, j = () => (Math.random() - 0.5) * 0.14, side = this.extras.length % 2 ? 1 : -1; if (where === "top") return { x: w.top[0] + 0.02, y: w.top[1] - (n === "crown" ? 0.08 : 0.2) * hat, s: size, r: n === "party" ? 0.14 : -0.09 }; if (where === "eyes") return { x: w.eyes[0], y: w.eyes[1], s: w.eyes[2], r: -0.03 }; if (where === "lip") return { x: w.lip[0], y: w.lip[1], s: size * w.eyes[2] * 2.1, r: 0.02 }; if (where === "tear") return { x: w.eyes[0] + 0.48 * e, y: w.eyes[1] + 0.6 * e, s: size, r: 0 }; if (where === "temple") return { x: w.top[0] + 0.52 * hat, y: w.top[1] + 0.12, s: size, r: 0.1 }; if (where === "low") return { x: 0.62 * side, y: 0.62, s: size, r: 0.08 * side }; return { x: (0.74 + j()) * side, y: -0.42 + j() * 2, s: size, r: 0.2 * side }; }
  part(n, quiet = false) {
    const i = this.extras.findIndex((e) => e.n === n); if (i >= 0) { this.extras.splice(i, 1); if (!quiet) sound.peel(); this.marks(); this.stage.wake(); return; }
    if (this.extras.length >= 6) { this.said.textContent = "Six is the most, in the app too. Take one off first."; sound.tock(); return; } const top = PARTS[n][0] === "top" && this.extras.findIndex((e) => PARTS[e.n][0] === "top"); if (top !== false && top >= 0) this.extras.splice(top, 1);
    this.extras.push({ n, ...this.spot(n), at: performance.now() / 1000 }); if (!quiet) { setTimeout(() => sound.slap(0.8), 130); this.vsq += 4; } this.marks(); this.stage.wake();
  }
  say(speak = true) { const s = this.set, bits = [...this.extras.map((e) => PARTS[e.n][2]), s.line && LINES[s.line][1], s.frame && FRAMES[s.frame][3]].filter(Boolean), last = bits.pop(), t = `${s.fry ? "Deep-fried " : ""}${this.me.name}${last ? " with " + (bits.length ? bits.join(", ") + " and " : "") + last : ""}. ${s.move ? MOVES[s.move] : ""}`; if (speak) this.said.textContent = cap(t); }
  strip() { this.turn(() => { Object.assign(this.set, { frame: null, line: null, fry: false, text: "", move: null, rate: 1 }); this.extras = []; this.$("#saying").value = ""; this.marks(); this.said.textContent = "Clean again. It won't last."; }); }
  /** A handful of quick turns, each one something else, then one that stays. */
  async wild() {
    if (this.busy || !this.dressed) return; this.busy = true; const n = calm.matches ? 1 : 7, was = this.who, own = WHO.own ? ["own", "own", "own"] : [];
    for (let i = 0; i < n; i++) { const end = i === n - 1; this.turns.push({ T: 0.1 + i * 0.018, t: 0, f: () => this.random(end ? any([...own, ...Object.keys(WHO)].filter((k) => k !== was || k === "own")) : any(Object.keys(WHO)), end) }); this.stage.wake(); if (calm.matches) { this.turns.pop().f(); } else await nap(118 + i * 22); sound.tick(600 + i * 90); }
    await nap(120); this.sq = 0; this.vsq = -16; this.act = performance.now() / 1000; this.say(); sound.slap(1); const w = this.me; if (w.buf) sound.play(w.buf, { key: "dress", rate: this.set.rate }); else sound.play(w.snd || "pop", { key: "dress", rate: (w.rate || 1) * this.set.rate }); this.marks(); this.busy = false;
  }
  random(who, end) {
    const s = this.set; this.who = who; const p = Math.random(); s.frame = p < 0.72 ? any(Object.keys(FRAMES)) : null; s.line = end && (!s.frame || Math.random() < 0.25) ? any(Object.keys(LINES)) : null; s.fry = end && Math.random() < 0.16; s.move = any(Object.keys(MOVES).filter((m) => m !== s.move)); s.rate = any([1, 1, 1.5, 0.66]); s.text = end && Math.random() < 0.6 ? any(SAYINGS) : ""; s.style = any(STYLES)[0]; this.extras = []; const pick = Object.keys(PARTS).sort(() => Math.random() - 0.5), many = 1 + Math.floor(Math.random() * 3); for (const n of pick) { if (this.extras.length >= many) break; if (PARTS[n][0] === "top" && this.extras.some((e) => PARTS[e.n][0] === "top")) continue; this.extras.push({ n, ...this.spot(n), at: -9 }); }
    if (end) { this.$("#saying").value = s.text; this.popWords = performance.now() / 1000; for (const e of this.extras) e.at = performance.now() / 1000 + 0.1; }
  }
  /** One that was made in the maker above joins the others. */
  own(x) {
    const c = canvas(400); c.getContext("2d").drawImage(x.img, 0, 0, 400, 400); const b = this.$('[data-who="own"]'), i = b.querySelector("img"); i.src = c.toDataURL(); b.hidden = false; for (const k of [...this.cache.keys()]) if (/^(edge|fried) own/.test(k)) this.cache.delete(k);
    WHO.own = { name: x.name === "the cat" ? "your cat" : x.name === "your photo" ? "your photo" : `“${x.name}”`, img: c, buf: x.buf, top: [0, -0.8], eyes: [0, -0.22, 0.46], lip: [0, 0.1] }; const use = () => { WHO.own.look = this.stage.look(c); this.who = "own"; this.marks(); this.stage.wake(); }; if (this.stage.gl) use(); else { const f = this.stage.near; this.stage.near = () => f().then(use); }
  }
  /** Everything on it, flat, for the pack below. */
  flat() {
    const n = 400, c = canvas(n), g = c.getContext("2d"), put = (img, x, y, half, rot = 0) => { g.save(); g.translate(x, y); g.rotate(rot); g.drawImage(img, -half, -half, half * 2, half * 2); g.restore(); }, seen = []; for (const l of this.layers({ x: 200, y: 200, half: 200, rot: 0, sx: 1, sy: 1 }, 1e9)) if (l.look?.img) seen.push([l.look.img, l.p.x, l.p.y, l.p.half, l.p.rot]);
    const f = this.set.frame ? 0.98 : 0.8; for (const [i, x, y, h, r] of seen) put(i, 200 + (x - 200) * f, 200 + (y - 200) * f, h * f, r); return c;
  }
  async keep(b) {
    if (b.dataset.go) { document.querySelector("#pack").scrollIntoView({ behavior: calm.matches ? "auto" : "smooth" }); return; } const c = this.flat(), w = this.me; bag.add({ img: c, name: `${w.name}, dressed up`, snd: w.snd, buf: w.buf, rate: (w.rate || 1) * this.set.rate, move: this.set.move }); b.dataset.busy = 1; b.textContent = "Kept"; sound.play("pop");
    if (!calm.matches) { const r = this.$(".mirror").getBoundingClientRect(), i = new Image(), s = Math.min(r.width, r.height) * 0.84; i.src = c.toDataURL(); i.alt = ""; i.className = "flying"; i.style.width = s + "px"; document.body.append(i); const x = r.left + (r.width - s) / 2, y = r.top + (r.height - s) / 2; await i.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: `translate(${x}px, ${y - 40}px) scale(1.06) rotate(-5deg)`, offset: 0.3 }, { transform: `translate(${x}px, ${innerHeight + 60}px) scale(.5) rotate(14deg)` }], { duration: 620, easing: "cubic-bezier(.5,0,.8,.6)" }).finished.catch(() => {}); i.remove(); }
    delete b.dataset.busy; b.textContent = "Go and pack it"; b.dataset.go = 1;
  }

  // ---------------------------------------------------------------- hands
  lift(p) { sound.wake(); const P = this.last, hit = [...this.extras].reverse().find((e) => { const q = this.at(P, e); return Math.hypot(q.x - p.x0, q.y - p.y0) < Math.max(26, q.half * 0.85); }); this.held = hit ? { e: hit, p } : { p, x: p.x0 - this.dx, y: p.y0 - this.dy }; if (hit) { sound.peel(); this.extras.push(this.extras.splice(this.extras.indexOf(hit), 1)[0]); } this.stage.wake(); }
  drop(p) {
    const h = this.held; this.held = null; if (!h) return; if (!h.e) { this.vx = clamp(p.vx, -1600, 1600); this.vy = clamp(p.vy, -1600, 1600); this.stage.wake(); return; } const e = h.e;
    if (Math.hypot(e.x, e.y) > 1.5) { this.extras.splice(this.extras.indexOf(e), 1); sound.play("whoosh", { gain: 0.5 }); this.marks(); } else { sound.slap(0.8); this.vsq += 5; } this.stage.wake();
  }
  /** Where an extra is on the stage, for the sticker's pose [P]. */
  at(P, e) { const s = this.seat(P), q = on(s, e.x, e.y); return { ...q, half: s.half * e.s, rot: (s.rot || 0) + e.r }; }
  seat(P) { const f = FRAMES[this.set.frame]; if (!f) { const t = this.set.text.trim() ? 0.9 : 1; return { ...P, ...on(P, 0, t < 1 ? -0.1 : 0), half: P.half * t }; } return { ...P, ...on(P, f[1], f[2]), half: P.half * f[0] }; }

  // ---------------------------------------------------------------- drawing
  layers(P, t) {
    const s = this.set, w = this.me, q = this.seat(P), out = [], f = FRAMES[s.frame]; if (s.frame) out.push({ look: this.frame(s.frame), p: { ...P } }); if (s.line) out.push({ look: this.edge(this.who, s.line), p: { ...q, half: q.half * 1.28 } });
    out.push({ look: (s.fry && this.fried(this.who)) || w.look, p: { ...q, gloss: s.fry ? 0.2 : 0.7 } });
    const word = this.written(); if (word) { const a = clamp((t - (this.popWords || 0)) / 0.18, 0, 1), strip = s.frame === "polaroid" || s.frame === "film", k = strip ? Math.min(0.42, 0.2 / word.tall) : Math.min(0.6, 0.42 / word.tall), c = on(P, f?.[1] || 0, strip ? 0.74 : (f ? 0.98 : 1.04) - k * word.tall); out.push({ look: word, p: { ...P, ...c, half: P.half * k * (1.5 - 0.5 * a), z: (P.z || 0) + 0.6 * (1 - a), rot: (P.rot || 0) - 0.05 } }); }
    for (const e of this.extras) { const a = clamp((t - e.at) / 0.16, 0, 1), c = this.at(P, e), hold = this.held?.e === e; if (a <= 0) continue; out.push({ e, look: this.cache.get("part " + e.n), p: { ...P, ...c, half: c.half * (1.9 - 0.9 * a) * (hold ? 1.12 : 1), rot: c.rot, z: (P.z || 0) + (hold ? 0.6 : 0.9 * (1 - a)), alpha: Math.min(1, a * 3) } }); }
    return out;
  }
  draw(t, dt) {
    const S = this.stage, G = S.gl; let busy = spring(this, dt) || !!this.held; const half = Math.min(S.W, S.H) * 0.42, a = t - this.act;
    if (this.held && !this.held.e) { const k = 1 - Math.exp(-dt * 24); this.dx += (this.held.p.x - this.held.x - this.dx) * k; this.dy += (this.held.p.y - this.held.y - this.dy) * k; } else { this.vx += (-this.dx * 150 - this.vx * 11) * dt; this.vy += (-this.dy * 150 - this.vy * 11) * dt; this.dx += this.vx * dt; this.dy += this.vy * dt; if (Math.hypot(this.vx, this.vy) > 4) busy = true; }
    let p = { x: S.W / 2 + this.dx, y: S.H / 2 + this.dy, half, rot: this.dx * 0.0012, z: this.held && !this.held.e ? 0.7 : 0, sx: 1 + this.sq * 0.14, sy: 1 - this.sq * 0.14, tx: clamp(this.vy * 0.0004, -0.5, 0.5), ty: clamp(-this.vx * 0.0004, -0.5, 0.5), gloss: 0.7 };
    if (this.set.move && !calm.matches && !this.held && !this.turns.length) p = moved(p, move(this.set.move, t));
    const u = this.turns[0]; if (u) { u.t += dt / u.T; if (u.t >= 0.5 && u.f) { u.f(); u.f = null; if (u.talk) this.strike(); } p.ty = (u.t < 0.5 ? u.t : u.t - 1) * Math.PI; p.z = 0.5 * Math.sin(Math.PI * Math.min(1, u.t)); if (u.t >= 1) { this.turns.shift(); this.vsq += 5; } busy = true; }
    if (this.held?.e) { const s = this.seat(p), e = this.held.e, c = Math.cos(-s.rot), n = Math.sin(-s.rot), x = this.held.p.x - s.x, y = this.held.p.y - s.y; e.x = (x * c - y * n) / s.half / s.sx; e.y = (x * n + y * c) / s.half / s.sy; }
    this.last = p; if (a < 0.95) S.arcs(p.x, p.y, Math.min(half * 1.02, S.W * 0.28), a / 0.95); for (const l of this.layers(p, t)) if (l.look) G.sticker(l.look, l.p, !!l.e && l.e.s < 0.25);
    return busy || (!calm.matches && !!this.set.move) || a < 1 || t - (this.popWords || 0) < 0.3 || this.extras.some((e) => t - e.at < 0.3);
  }
}
