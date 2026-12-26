// What the scenes round the maker share: a canvas that draws only while it is seen, pictures that become stickers, and movements.
import { Vinyl } from "./vinyl.js";
import { shadeOf } from "./bake.js";
import { motionPose, teal, clamp, TAU } from "./sheet.js";

const files = new Map();
export const picture = (name) => { if (!files.has(name)) files.set(name, new Promise((ok, no) => { const i = new Image(); i.decoding = "async"; i.onload = () => ok(i); i.onerror = () => no(new Error(name)); i.src = new URL(name, import.meta.url); })); return files.get(name); };
export const nap = (ms) => new Promise((r) => setTimeout(r, ms));
export const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

/** The same calls on a plain canvas, for browsers without WebGL. */
class Flat {
  constructor(c) { this.c = c; this.g = c.getContext("2d"); }
  texture(s) { return s; } refresh() {} drop() {}
  size(w, h) { const d = Math.min(devicePixelRatio || 1, 2); this.w = w; this.h = h; this.c.width = w * d; this.c.height = h * d; this.g.setTransform(d, 0, 0, d, 0, 0); }
  clear() { this.g.clearRect(0, 0, this.w, this.h); }
  sticker(look, p) { const g = this.g, s = look.tex; if (!s || !(p.alpha ?? 1)) return; g.save(); g.globalAlpha = p.alpha ?? 1; g.translate(p.x, p.y); g.rotate(p.rot || 0); g.scale((p.sx ?? 1) * Math.cos(p.ty || 0), p.sy ?? 1); if (look.shade) { g.shadowColor = "rgb(40 25 10 / .3)"; g.shadowBlur = 8; g.shadowOffsetY = 5; } g.drawImage(s, -p.half, -p.half, p.half * 2, p.half * 2); g.restore(); }
  arcs(x, y, half, rot, t, c) { const g = this.g; g.save(); g.strokeStyle = `rgb(${c.map((v) => v * 255).join(" ")})`; g.lineCap = "round"; g.lineWidth = half * 0.1 * (1 - t); for (let i = 0; i < 3; i++) for (const s of [0, Math.PI]) { g.beginPath(); g.arc(x, y, half * (0.9 + i * 0.24 + t * 0.15), s - 0.4, s + 0.4); g.stroke(); } g.restore(); }
}

export class Stage {
  /** [near] runs once, when the scene comes close; [tick] draws one picture and says whether there is more to come. */
  constructor(root, canvas, near, tick) {
    this.root = root; this.canvas = canvas; this.near = near; this.tick = tick; this.raf = 0; this.seen = false; this.W = this.H = 0;
    new IntersectionObserver((e) => { this.seen = e.at(-1).isIntersecting; if (this.seen) { this.begin(); this.wake(); } }, { rootMargin: "350px 0px" }).observe(root);
    new ResizeObserver(() => { this.size(); this.wake(); }).observe(root);
  }
  begin() {
    if (this.begun) return; this.begun = true;
    try { this.gl = new Vinyl(this.canvas, matchMedia("(prefers-color-scheme: dark)").matches ? 1.7 : 1); } catch { this.gl = new Flat(this.canvas); }
    this.size(); this.near().then(() => { this.ready = true; this.root.classList.add("drawn"); this.size(); this.wake(); }).catch(() => {});
  }
  size() { this.W = this.root.clientWidth; this.H = this.root.clientHeight; this.gl?.size(this.W, this.H); this.onsize?.(); }
  look(img, nrm = null, shade = true) { return { tex: this.gl.texture(img), nrm: nrm && this.gl instanceof Vinyl ? this.gl.texture(nrm, false) : null, shade: shade ? this.gl.texture(shadeOf(img)) : null, img }; }
  wake() { if (!this.raf && this.seen && this.ready) this.raf = requestAnimationFrame((n) => { this.raf = 0; const dt = clamp((n - (this.prev || 0)) / 1000, 0.001, 0.034); this.prev = n; this.gl.clear(); if (this.tick(n / 1000, dt)) this.wake(); }); }
  arcs(x, y, half, t) { this.gl.arcs(x, y, half, 0, t, teal()); }
}
export const spring = (s, dt, goal = 0) => { for (let i = 0; i < 4; i++) { s.vsq += ((goal - s.sq) * 420 - s.vsq * 13) * dt / 4; s.sq += s.vsq * dt / 4; } return Math.abs(s.vsq) > 0.05 || Math.abs(s.sq - goal) > 0.004; };

/** More of the app's movements; numbers are parts of the sticker's half size. */
export function move(kind, t) {
  const S = Math.sin;
  if (kind === "shake") return { dx: 0.045 * S(t * 47), dy: 0.03 * S(t * 61), rot: 0.05 * S(t * 53) };
  if (kind === "jelly") return { sx: 1 + 0.11 * S(t * 9), sy: 1 - 0.11 * S(t * 9), wob: 0.06, wdir: 1.57, wph: -t * 9 };
  if (kind === "sway") return { rot: 0.2 * S(t * 3.4), dx: 0.08 * S(t * 3.4) };
  if (kind === "nod") return { dy: 0.05 * Math.abs(S(t * 5.2)), rot: 0.035 * S(t * 5.2), tx: 0.42 * Math.max(0, S(t * 10.4)) };
  if (kind === "heartbeat") { const p = t % 1.05, th = (x) => Math.exp(-(((p - x) / 0.06) ** 2)); return { k: 1 + 0.15 * th(0.1) + 0.1 * th(0.32) }; }
  if (kind === "flip") { const p = t % 1.6 / 0.9, e = p < 1 ? p * p * (3 - 2 * p) : 1; return { ty: e * TAU, z: 0.3 * S(Math.min(p, 1) * Math.PI) }; }
  return kind ? motionPose(kind, t) : {};
}
/** A pose with a movement laid over it. */
export function moved(p, m) { const h = p.half; p.x += (m.dx || 0) * h; p.y += (m.dy || 0) * h; p.rot = (p.rot || 0) + (m.rot || 0); p.z = (p.z || 0) + (m.z || 0); p.sx = (p.sx || 1) * (m.sx || 1); p.sy = (p.sy || 1) * (m.sy || 1); p.half *= m.k || 1; p.tx = (p.tx || 0) + (m.tx || 0); p.ty = (p.ty || 0) + (m.ty || 0); p.wob = m.wob || 0; p.wdir = m.wdir || 0; p.wph = m.wph || 0; p.curl = (p.curl || 0) + (m.curl || 0); return p; }
/** Something that sits on a sticker, at [x], [y] of its half size, turned and moved with it. */
export function on(p, x, y) { const c = Math.cos(p.rot || 0), s = Math.sin(p.rot || 0), a = x * p.half * (p.sx || 1) * Math.cos(p.ty || 0), b = y * p.half * (p.sy || 1) * Math.cos(p.tx || 0); return { x: p.x + a * c - b * s, y: p.y + a * s + b * c, z: p.z || 0, tx: p.tx || 0, ty: p.ty || 0, sx: p.sx || 1, sy: p.sy || 1 }; }

/** A finger or a mouse on a thing: a tap, or a drag after a short hold or a sideways move, so that a page can still be scrolled. */
export function grab(el, { box, tap, lift, drag, drop, free = false }) {
  let p = null, wait = 0, hit = -999; const at = (e) => { const r = box.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const up = () => { clearTimeout(wait); if (!p || p.on) return; p.on = true; el.classList.add("held"); lift(p); };
  el.addEventListener("pointerdown", (e) => { if (e.button || p) return; const q = at(e); p = { id: e.pointerId, ...q, x0: q.x, y0: q.y, vx: 0, vy: 0, t: e.timeStamp, touch: e.pointerType === "touch" }; try { el.setPointerCapture(e.pointerId); } catch { /* gone */ } if (p.touch) wait = setTimeout(up, free ? 90 : 150); });
  el.addEventListener("pointermove", (e) => { if (!p || e.pointerId !== p.id) return; const q = at(e), dt = Math.max(4, e.timeStamp - p.t) / 1000, k = Math.min(1, dt * 18), dx = q.x - p.x0, dy = q.y - p.y0; p.vx += ((q.x - p.x) / dt - p.vx) * k; p.vy += ((q.y - p.y) / dt - p.vy) * k; p.x = q.x; p.y = q.y; p.t = e.timeStamp; if (Math.hypot(dx, dy) > 7) p.far = true; if (!p.on && (p.touch && !free ? Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(dy) : Math.hypot(dx, dy) > 5)) up(); if (p?.on) drag(p); });
  const end = (e, gone) => { if (!p || e.pointerId !== p.id) return; clearTimeout(wait); const q = p; p = null; el.classList.remove("held"); if (q.on) { hit = performance.now(); drop(q, gone); if (!q.far && !gone) tap(); } else if (!gone) { hit = performance.now(); tap(); } };
  el.addEventListener("pointerup", (e) => end(e, false)); el.addEventListener("pointercancel", (e) => end(e, true)); el.addEventListener("touchmove", (e) => { if (p?.on && e.cancelable) e.preventDefault(); }, { passive: false }); el.addEventListener("contextmenu", (e) => { if (p) e.preventDefault(); }); el.addEventListener("dragstart", (e) => e.preventDefault());
  el.addEventListener("click", () => { if (performance.now() - hit > 450) tap(); });
}

/** What the visitor made anywhere on the page, waiting to be packed. */
export const bag = { list: [], tell: null, add(x) { this.list.push(x); this.tell?.(x); } };
