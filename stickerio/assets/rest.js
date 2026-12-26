// The quieter half of the page, still for playing: the app's screens as a pile, a phone to shake, the week's extras as bubble wrap.
import { calm, clamp } from "./sheet.js";
import { sound } from "./sound.js";
import { grab, nap } from "./stage.js";

const still = () => calm.matches;

/** The app's own screens. Throw the top one away and the next one is there; tap it and it talks back. */
export class Pile {
  // what each screen says when it is tapped, and how it moves
  static ACTS = [["coin", 1, "hop"], ["boing", 1, "hop"], ["laugh", 1.55, "shake"], ["aww", 1, "sway"], ["dog_bark", 1, "bark"], ["cheer", 1, "hop"]];
  constructor(root) {
    this.root = root; this.box = root.querySelector(".pile"); this.items = [...this.box.children]; this.n = this.items.length; this.at = 0; this.about = root.querySelector(".about"); this.count = root.querySelector(".count");
    this.items.forEach((li, i) => {
      const b = li.querySelector("button"), to = (x, y) => { li.style.setProperty("--dx", `${x}px`); li.style.setProperty("--dy", `${y}px`); };
      grab(b, { box: root, tap: () => (i === this.at ? this.act(i) : this.go(i)),
        lift: () => { sound.wake(); li.classList.add("up"); if (i === this.at) sound.peel(); },
        drag: (p) => { if (i === this.at) to(p.x - p.x0, (p.y - p.y0) * 0.6); },
        drop: (p) => { li.classList.remove("up"); const dx = p.x - p.x0; if (i === this.at && (Math.abs(dx) > 70 || Math.abs(p.vx) > 520)) this.next(Math.sign(Math.abs(p.vx) > 520 ? p.vx : dx)); else { to(0, 0); if (p.far) sound.slap(0.4); } } });
    });
    root.querySelector(".later").addEventListener("click", () => { sound.wake(); this.next(1); }); root.querySelector(".sooner").addEventListener("click", () => { sound.wake(); this.prev(); });
    this.box.addEventListener("keydown", (e) => { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (k) { e.preventDefault(); sound.wake(); k > 0 ? this.next(1) : this.prev(); this.items[this.at].querySelector("button").focus({ preventScroll: true }); } });
    for (const [s] of Pile.ACTS) sound.load(s);
    this.place(true);
  }
  place(quiet) {
    this.items.forEach((li, i) => { const k = (i - this.at + this.n) % this.n, b = li.querySelector("button"); li.style.setProperty("--k", k); li.style.zIndex = this.n - k; li.classList.toggle("far", k > 3); b.tabIndex = k ? -1 : 0; li.toggleAttribute("aria-hidden", !!k); if (k) li.setAttribute("aria-hidden", "true"); });
    this.about.innerHTML = this.items[this.at].querySelector("figcaption").innerHTML; this.count.textContent = `${this.at + 1} of ${this.n}`;
    if (!quiet && !still()) this.about.animate([{ opacity: 0, transform: "translateY(7px)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "ease-out" });
  }
  async next(dir) {
    if (this.busy) return; this.busy = true; const li = this.items[this.at]; sound.play("whoosh", { gain: 0.7, pan: dir * 0.4 });
    if (!still()) { li.style.setProperty("--dx", `${dir * Math.min(this.box.clientWidth * 0.95, 460)}px`); li.style.setProperty("--dy", "-14px"); await nap(210); }
    this.at = (this.at + 1) % this.n; this.place(); li.style.setProperty("--dx", "0px"); li.style.setProperty("--dy", "0px"); this.busy = false; sound.slap(0.35);
  }
  async prev() {
    if (this.busy) return; this.busy = true; const at = (this.at + this.n - 1) % this.n, li = this.items[at]; sound.play("whoosh", { gain: 0.6, rate: 1.15 });
    if (!still()) { li.style.setProperty("--dx", `${-Math.min(this.box.clientWidth * 0.95, 460)}px`); await nap(200); }
    this.at = at; this.place(); li.style.setProperty("--dx", "0px"); this.busy = false; sound.slap(0.35);
  }
  go(i) { this.at = i; this.place(); sound.slap(0.4); }
  act(i) {
    const [s, rate, how] = Pile.ACTS[i]; sound.wake(); sound.play(s, { rate, key: "app" }); if (still()) return;
    const r = (d, y = 0, k = 1) => ({ transform: `translateY(${y}px) rotate(${d}deg) scale(${k})` }), M = {
      hop: [[r(0), r(0, 6, 0.95), r(-3, -34, 1.04), r(2, 0, 0.98), r(0, -9), r(0)], 620], bark: [[r(0), r(-3, -20, 1.05), r(0), r(3, -20, 1.05), r(0)], 460],
      sway: [[r(0), r(-6), r(6), r(-5), r(4), r(0)], 1900], shake: [Array.from({ length: 15 }, (_, k) => r(k && k < 14 ? (k % 2 ? 2.4 : -2.4) : 0)), 1050] }[how];
    this.items[i].querySelector("button").animate(M[0], { duration: M[1], easing: "ease-in-out" });
  }
}

/** A phone full of stickers. However hard it is shaken, nothing falls out. */
export class Jar {
  constructor(root) {
    this.root = root; this.jar = root.querySelector(".jar"); this.in = root.querySelector(".inside"); this.tip = root.querySelector(".tip"); this.p = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, held: false }; this.kicks = 0; this.raf = 0; this.last = 0;
    this.things = [...this.in.children].map((el, i) => ({ el, i, k: +el.dataset.k, x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0 }));
    grab(this.jar, { box: root, tap: () => this.kick(), lift: () => { this.p.held = true; sound.wake(); this.go(); }, drag: (p) => { this.p.tx = clamp((p.x - p.x0) * 0.85, -130, 130); this.p.ty = clamp((p.y - p.y0) * 0.85, -90, 90); this.go(); if (p.far) this.told(); }, drop: () => { this.p.held = false; this.p.tx = this.p.ty = 0; this.go(); } });
    new IntersectionObserver((e) => { this.seen = e.at(-1).isIntersecting; if (this.seen) this.go(); }).observe(this.jar); new ResizeObserver(() => this.size()).observe(this.in);
    // a real phone can be shaken for real, where the browser lets a page feel it without asking
    if (typeof DeviceMotionEvent !== "undefined" && !DeviceMotionEvent.requestPermission) addEventListener("devicemotion", (e) => { const a = e.acceleration; if (!this.seen || still() || !a || a.x === null || Math.hypot(a.x, a.y) < 7) return; for (const o of this.things) { o.vx -= a.x * 26; o.vy += a.y * 26; } this.told(); this.go(); });
  }
  size() {
    const W = this.in.clientWidth, H = this.in.clientHeight; if (!W || (W === this.W && H === this.H)) return; const first = !this.W; this.W = W; this.H = H;
    for (const o of this.things) { o.r = W * o.k / 2; if (first) { o.x = W * [0.36, 0.7, 0.3, 0.72, 0.55, 0.3, 0.68][o.i % 7]; o.y = H * 0.94 - o.i * W * 0.4; o.a = [-0.2, 0.3, 0.1, -0.35, 0.4, -0.3, 0.2][o.i % 7]; } else { o.x = clamp(o.x, o.r, W - o.r); o.y = clamp(o.y, o.r, H - o.r); } }
    if (first) { this.root.classList.add("live"); this.quiet = true; for (let i = 0; i < 260; i++) this.step(1 / 60); this.quiet = false; } this.draw(); this.go();
  }
  told() { if (this.said) return; this.said = true; this.tip.textContent = "Harder. Still nothing."; }
  kick() { this.kicks++; sound.wake(); this.told(); if (this.kicks === 4) this.tip.textContent = "They like it in there."; const s = this.kicks % 2 ? 1 : -1; if (still()) { sound.slap(0.7, s * 0.3); return; } this.p.vx += s * 1500; this.p.vy -= 1300; for (const o of this.things) { o.vy -= 420 + 260 * Math.random(); o.vx += s * 260 * Math.random(); } this.go(); }
  go() { if (!this.raf && this.seen && this.W && !still()) { this.prev = 0; this.raf = requestAnimationFrame((t) => this.tick(t)); } }
  tick(t) { const dt = clamp((t - (this.prev || t - 16)) / 1000, 0.001, 0.034); this.prev = t; for (let i = 0; i < 3; i++) this.step(dt / 3); this.draw(); const p = this.p, busy = p.held || Math.hypot(p.vx, p.vy) > 4 || Math.hypot(p.x, p.y) > 0.5 || this.things.some((o) => Math.hypot(o.vx, o.vy) > 95 || Math.abs(o.va) > 0.5); this.idle = busy ? 0 : (this.idle || 0) + dt; this.raf = this.idle < 0.5 && this.seen ? requestAnimationFrame((n) => this.tick(n)) : 0; }
  hit(v, x) { if (this.quiet || v < 230) return; const n = performance.now(); if (n - this.last < 45) return; this.last = n; sound.slap(clamp(v / 1500, 0.12, 0.8), clamp(x / this.W * 2 - 1, -1, 1) * 0.6); }
  step(dt) {
    const p = this.p, W = this.W, H = this.H, k = p.held ? 900 : 260, c = p.held ? 46 : 15, ax = (p.tx - p.x) * k - p.vx * c, ay = (p.ty - p.y) * k - p.vy * c; p.vx += ax * dt; p.vy += ay * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    for (const o of this.things) {
      o.vx -= ax * dt * 0.8; o.vy += (1900 - ay * 0.8) * dt; o.vx = clamp(o.vx, -2600, 2600); o.vy = clamp(o.vy, -2600, 2600); o.x += o.vx * dt; o.y += o.vy * dt; o.a += o.va * dt; o.va *= 1 - 1.6 * dt;
      if (o.x < o.r) { this.hit(-o.vx, o.x); o.x = o.r; if (o.vx < -60) o.va += o.vy * 0.0016; o.vx = Math.abs(o.vx) * 0.42; } if (o.x > W - o.r) { this.hit(o.vx, o.x); o.x = W - o.r; if (o.vx > 60) o.va -= o.vy * 0.0016; o.vx = -Math.abs(o.vx) * 0.42; }
      if (o.y < o.r) { this.hit(-o.vy, o.x); o.y = o.r; o.vy = Math.abs(o.vy) * 0.4; } if (o.y > H - o.r) { this.hit(o.vy - 120, o.x); o.y = H - o.r; o.vy = -Math.abs(o.vy) * 0.34; if (o.vy > -60) o.vy = 0; o.vx *= 1 - 3.4 * dt; o.va += (o.vx / o.r - o.va) * Math.min(1, 9 * dt); }
      o.va -= Math.sin(o.a) * 2.2 * dt;
    }
    for (let i = 0; i < this.things.length; i++) for (let j = i + 1; j < this.things.length; j++) { const a = this.things[i], b = this.things[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, over = (a.r + b.r) * 0.9 - d; if (over <= 0) continue; const nx = dx / d, ny = dy / d, v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; a.x -= nx * over / 2; a.y -= ny * over / 2; b.x += nx * over / 2; b.y += ny * over / 2; if (v < 0) { const f = -v * (v > -170 ? 0.5 : 0.66); a.vx -= nx * f; a.vy -= ny * f; b.vx += nx * f; b.vy += ny * f; this.hit(-v * 0.8, a.x); } }
    // the glass is always right, and a heap that hardly moves calms down
    for (const o of this.things) { o.x = clamp(o.x, o.r, W - o.r); o.y = clamp(o.y, o.r, H - o.r); if (Math.hypot(o.vx, o.vy) < 130) { const q = 1 - 5 * dt; o.vx *= q; o.vy *= q; o.va *= 1 - 6 * dt; } }
  }
  draw() { const p = this.p; this.jar.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) rotate(${(p.x * 0.05).toFixed(2)}deg)`; for (const o of this.things) o.el.style.transform = `translate(${(o.x - o.r).toFixed(1)}px, ${(o.y - o.r).toFixed(1)}px) rotate(${o.a.toFixed(3)}rad)`; }
}

/** Eight free extras a week, as bubbles to pop: then an ad for one more, or Plus and they never run out. */
export class Week {
  constructor(root) {
    this.root = root; this.tip = root.querySelector(".tip"); this.all = [...root.querySelectorAll(".bubble")]; this.ads = 0; this.pops = 0; this.first = this.tip.textContent; const $ = (q) => root.querySelector(q);
    this.all.forEach((b) => b.addEventListener("click", () => this.pop(b))); this.more = $(".ad"); this.plus = $(".plus"); this.again = $(".monday"); sound.load("pop"); sound.load("sparkle"); sound.load("coin");
    this.more.addEventListener("click", () => this.ad()); this.plus.addEventListener("click", () => { sound.wake(); this.forever = true; root.classList.add("golden"); this.fill(); sound.play("sparkle"); this.tip.textContent = "With Plus they never run out. Go on."; this.show(false, false, true); this.all[0].focus({ preventScroll: true }); });
    this.again.addEventListener("click", () => { sound.wake(); this.forever = false; this.ads = this.pops = 0; root.classList.remove("golden"); this.fill(); sound.play("rooster", { gain: 0.8 }); this.tip.textContent = "Monday again. Eight new ones."; this.show(false, false, false); this.all[0].focus({ preventScroll: true }); });
  }
  show(ad, plus, again) { this.more.hidden = !ad; this.plus.hidden = !plus; this.again.hidden = !again; }
  fill() { for (const b of this.all) this.blow(b); }
  blow(b) { b.classList.remove("popped"); b.setAttribute("aria-pressed", "false"); if (!still()) b.animate([{ transform: "scale(.4)" }, { transform: "scale(1.12)", offset: 0.6 }, { transform: "none" }], { duration: 300, easing: "ease-out" }); }
  pop(b) {
    if (b.classList.contains("popped")) return; sound.wake(); b.classList.add("popped"); b.setAttribute("aria-pressed", "true"); sound.play("pop", { rate: 0.85 + (this.pops++ % 8) * 0.07, gain: 1.25 }); if (!still()) b.animate([{ transform: "scale(1.22)" }, { transform: "scale(.9)", offset: 0.45 }, { transform: "none" }], { duration: 190 });
    if (this.forever) { setTimeout(() => { if (this.forever) this.blow(b); }, 650); return; }
    const left = this.all.filter((x) => !x.classList.contains("popped")).length; if (left) { this.tip.textContent = `${b.dataset.what}. ${left} left this week.`; return; }
    const more = this.ads < 5; this.tip.textContent = more ? this.ads ? "Gone again." : "All eight gone, and it's only Monday." : "That was all of them, until next week."; if (!this.ads) sound.play("sad_trombone", { at: 0.25, gain: 0.8 }); this.show(more, true, true);
  }
  async ad() {
    if (this.watching) return; this.watching = true; this.ads++; sound.wake(); this.more.disabled = true; this.tip.textContent = "Imagine an ad here."; await nap(still() ? 500 : 1300); this.more.disabled = false; this.watching = false; if (this.forever) return;
    const b = this.all.find((x) => x.classList.contains("popped")); if (!b) return; this.blow(b); sound.play("coin"); this.tip.textContent = `One more. That was ad ${this.ads} of 5.`; this.show(false, true, true); b.focus({ preventScroll: true });
  }
}
