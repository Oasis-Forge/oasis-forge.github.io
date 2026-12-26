// The little maker: cut a sticker, give it a voice, make it move, stick it on the sheet. All of it happens in this page.
import { Vinyl } from "./vinyl.js";
import { bake, canvas, wordArt } from "./bake.js";
import { sound, voice, Recorder } from "./sound.js";
import { motionPose, calm, clamp, mix, teal, TAU } from "./sheet.js";

const N = 384, SAY = { 1: "Cut it out.", 2: "Give it your voice.", 3: "Make it move.", 4: "Stick it." };
const TIP = { cat: "Trace round the cat, then try it with your own photo.", photo: "Trace round the best part. Going a bit wrong is fine.", word: "Type it. It comes out fat and shiny.", 2: "Hold the microphone and talk, laugh or sing.", 3: "Pick how it moves, or leave it still.", 4: "Send it to someone. See what happens." };
const INKS = [["#7B52C9", "Violet"], ["#1F6F8B", "Teal"], ["#E9A83A", "Amber"], ["#F0507A", "Pink"], ["#4FA35A", "Green"]];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

export class Maker {
  constructor(root, sheet) {
    this.root = root; this.sheet = sheet; const $ = (q) => root.querySelector(q); this.$ = $;
    this.stage = $(".stage"); this.photoBox = $(".photo"); this.pic = $(".pic"); this.line = $(".line"); this.ring = $(".ring"); this.mine = $(".mine"); this.glove = $(".glove2");
    try { this.gl = new Vinyl($(".stage .vinyl"), matchMedia("(prefers-color-scheme: dark)").matches ? 1.7 : 1); } catch { this.gl = null; }
    this.mode = "cat"; this.ink = INKS[0][0]; this.kind = "normal"; this.motion = null; this.made = null; this.bars = null; this.act = -9; this.sq = this.vsq = 0; this.pos = { x: 0, y: 0, k: 1, z: 0, rot: 0 }; this.seen = false; this.raf = 0; this.run = 0; this.path = [];
    this.wire(); this.size();
  }
  wire() {
    const { root, $ } = this, on = (q, f) => root.querySelectorAll(q).forEach((b) => b.addEventListener("click", () => { sound.wake(); f(b); }));
    on("[data-mode]", (b) => (b.dataset.mode === "photo" ? $("#file").click() : this.setMode(b.dataset.mode)));
    on("[data-go]", (b) => this.go(+b.dataset.go)); on(".cutme", () => this.cutForMe()); on(".again", () => this.go(1)); on(".stick", () => this.stick()); on(".mine", () => this.play());
    on("#sounds button", (b) => this.pick(b.dataset.snd, b)); on("#voices button", (b) => this.twist(b.dataset.voice)); on("#motions button", (b) => this.move(this.motion === b.dataset.move ? null : b.dataset.move));
    $("#file").addEventListener("change", (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) this.ownPhoto(f); });
    $(".wordform").addEventListener("submit", (e) => { e.preventDefault(); sound.wake(); this.cutForMe(); }); let typed = 0; $("#word").addEventListener("input", () => { clearTimeout(typed); typed = setTimeout(() => this.word(), 60); });
    for (const [c, n] of INKS) { const b = document.createElement("button"); b.type = "button"; b.style.setProperty("--c", c); b.setAttribute("aria-label", n); b.setAttribute("aria-pressed", c === this.ink); b.onclick = () => { this.ink = c; for (const o of b.parentNode.children) o.setAttribute("aria-pressed", o === b); this.word(); }; $(".inks").append(b); }
    this.tracing(); this.microphone();
    new IntersectionObserver((e) => { this.seen = e.at(-1).isIntersecting; if (this.seen) { this.begin(); this.wakeUp(); } }, { rootMargin: "500px" }).observe(root);
    new ResizeObserver(() => this.size()).observe(this.stage);
  }
  begin() { if (this.begun) return; this.begun = true; this.loadCat(); for (const b of this.root.querySelectorAll("#sounds button")) sound.load(b.dataset.snd); }
  tip(t) { this.$(".tip").textContent = t; }

  // ---------------------------------------------------------------- one: cut it out
  async loadCat() { const i = new Image(); i.src = new URL("cat_photo.jpg", import.meta.url); await i.decode().catch(() => {}); this.cat = i; if (this.mode === "cat" && this.step === undefined) this.go(1); }
  setMode(m) {
    this.mode = m; this.run++; for (const b of this.root.querySelectorAll("[data-mode]")) b.setAttribute("aria-pressed", b.dataset.mode === m);
    this.$(".wordform").hidden = m !== "word"; this.$(".cutme").textContent = m === "cat" ? "Cut it for me" : m === "word" ? "Make it a sticker" : "Use all of it"; this.$(".cutme").disabled = false; this.tip(TIP[m]); this.made = null; this.path = [];
    this.photoBox.classList.toggle("gone", m === "word"); if (m === "word") this.word(); else { this.photo = m === "cat" ? this.cat : this.own; this.layPhoto(); } this.wakeUp();
  }
  async ownPhoto(f) {
    try {
      const b = await createImageBitmap(f, { imageOrientation: "from-image" }).catch(async () => { const i = new Image(); i.src = URL.createObjectURL(f); await i.decode(); URL.revokeObjectURL(i.src); return i; });
      const w = b.naturalWidth || b.width, h = b.naturalHeight || b.height, k = Math.min(1, 1100 / Math.max(w, h)), c = canvas(Math.round(w * k), Math.round(h * k)); c.getContext("2d").drawImage(b, 0, 0, c.width, c.height); b.close?.();
      this.own = c; this.pic.setAttribute("aria-label", "Your photo"); this.setMode("photo");
    } catch { this.tip("That file would not open as a photo. Try another one."); }
  }
  layPhoto() {
    const p = this.photo; if (!p || !this.W) return; const pw = p.naturalWidth || p.width, ph = p.naturalHeight || p.height, k = Math.min(this.W * 0.76 / pw, (this.H - 26) / ph), w = Math.round(pw * k), h = Math.round(ph * k), d = Math.min(devicePixelRatio || 1, 2);
    for (const c of [this.pic, this.line]) { c.width = w * d; c.height = h * d; c.style.width = w + "px"; c.style.height = h + "px"; c.getContext("2d").setTransform(d, 0, 0, d, 0, 0); }
    this.pw = w; this.ph = h; this.pic.getContext("2d").drawImage(p, 0, 0, w, h); this.drawLine();
  }
  tracing() {
    const l = this.line; let id = null, far = 0;
    const at = (e) => { const r = this.pic.getBoundingClientRect(), k = this.pw / r.width; return [clamp((e.clientX - r.left) * k, 1, this.pw - 1), clamp((e.clientY - r.top) * k, 1, this.ph - 1)]; };
    l.addEventListener("pointerdown", (e) => { if (id !== null || e.button || this.busy) return; id = e.pointerId; l.setPointerCapture(id); this.run++; this.path = [at(e)]; far = 0; this.drawLine(); });
    l.addEventListener("pointermove", (e) => {
      if (e.pointerId !== id) return;
      for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const p = at(q), z = this.path.at(-1), d = Math.hypot(p[0] - z[0], p[1] - z[1]); if (d < 2.5) continue; const n = Math.floor((far + d) / 26) - Math.floor(far / 26); far += d; this.path.push(p); if (n) sound.snip(Math.floor(far / 26) % 2); }
      this.drawLine();
    });
    const end = (e, ok) => { if (e.pointerId !== id) return; id = null; sound.wake(); if (ok && this.bigEnough()) this.cut(); else { this.path = []; this.drawLine(); if (ok) this.tip("A bit small to cut. Go all the way round in one line."); } };
    l.addEventListener("pointerup", (e) => end(e, true)); l.addEventListener("pointercancel", (e) => end(e, false));
  }
  bigEnough() { const p = this.path; let a = 0; for (let i = 0; i < p.length; i++) { const [x, y] = p[i], [u, v] = p[(i + 1) % p.length]; a += x * v - u * y; } return p.length > 8 && Math.abs(a) / 2 > this.pw * this.ph * 0.025; }
  drawLine() {
    const g = this.line.getContext("2d"), p = this.path; g.clearRect(0, 0, this.pw, this.ph); if (!p.length) return;
    g.lineJoin = g.lineCap = "round"; const run = (dx, dy) => { g.beginPath(); p.forEach(([x, y]) => g.lineTo(x + dx, y + dy)); g.stroke(); };
    g.strokeStyle = "rgb(40 25 10 / .3)"; g.lineWidth = 7; run(2, 3); g.strokeStyle = "#fff"; g.lineWidth = 6.5; run(0, 0);
    const [x, y] = p.at(-1), b = g.createRadialGradient(x - 3, y - 4, 1, x, y, 10); b.addColorStop(0, "#8ec9dc"); b.addColorStop(0.45, "#1f6f8b"); b.addColorStop(1, "#154f63"); g.fillStyle = b; g.beginPath(); g.arc(x, y, 9.5, 0, 7); g.fill();
  }
  /** The ready cut of the cat, or the whole of a photo, or the word as it stands. */
  async cutForMe() {
    if (this.busy) return; if (this.mode === "word") { if (this.made) { this.done(); } return; }
    let line; const w = this.pw, h = this.ph;
    if (this.mode === "cat") { this.outline ||= await fetch(new URL("cat_outline.json", import.meta.url)).then((r) => r.json()); line = this.outline.map(([x, y]) => [x * w, y * h]); } else { const r = Math.min(w, h) * 0.12, m = 5; line = []; for (const [cx, cy, a] of [[w - m - r, h - m - r, 0], [m + r, h - m - r, 1], [m + r, m + r, 2], [w - m - r, m + r, 3]]) for (let i = 0; i <= 8; i++) { const t = (a + i / 8) * Math.PI / 2; line.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); } }
    const mine = ++this.run; this.busy = true; this.path = [];
    if (!calm.matches && this.mode === "cat") { const t0 = performance.now(), T = 1250; let n = 0; while (n < line.length && mine === this.run) { const k = Math.min(line.length, Math.ceil((performance.now() - t0) / T * line.length)); while (n < k) { this.path.push(line[n++]); if (n % 13 === 0) sound.snip(n % 2); } this.drawLine(); await new Promise(requestAnimationFrame); } }
    this.busy = false; if (mine !== this.run) return; this.path = line; this.cut();
  }
  cut() {
    // an even line without the shakes, then the cut itself
    let p = even(this.path, 5); for (let k = 0; k < 3; k++) p = p.map((q, i) => { const a = p[(i - 1 + p.length) % p.length], b = p[(i + 1) % p.length]; return [(a[0] + 2 * q[0] + b[0]) / 4, (a[1] + 2 * q[1] + b[1]) / 4]; });
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), rim = 14, room = N - 2 * (rim + 6), k = room / Math.max(x1 - x0, y1 - y0), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const art = canvas(N), g = art.getContext("2d"), trace = (c) => { c.beginPath(); p.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); };
    g.translate(N / 2, N / 2); g.scale(k, k); g.translate(-cx, -cy); trace(g); g.clip(); g.imageSmoothingQuality = "high"; g.drawImage(this.photo, 0, 0, this.pw, this.ph);
    this.take(bake(art, { rim, puff: 0.13, gloss: 0.35 }), this.mode === "cat" ? "the cat" : "your photo", (x1 - x0) * k + rim * 2, (y1 - y0) * k + rim * 2);
    // it leaves a hole
    const h = this.pic.getContext("2d"), css = getComputedStyle(document.documentElement); h.save(); trace(h); h.clip(); h.fillStyle = css.getPropertyValue("--hole"); h.fillRect(0, 0, this.pw, this.ph); h.shadowColor = "rgb(40 25 10 / .5)"; h.shadowBlur = 9; h.shadowOffsetX = 3; h.shadowOffsetY = 4; h.lineWidth = 6; h.strokeStyle = "rgb(40 25 10 / .3)"; trace(h); h.stroke(); h.restore(); this.path = []; this.drawLine();
    const a = this.stage.getBoundingClientRect(), b = this.pic.getBoundingClientRect(); this.from = { x: b.left - a.left + cx - this.W / 2 + (b.width - this.pw) / 2, y: b.top - a.top + cy - this.H / 2 + (b.height - this.ph) / 2, k: N / 2 / k / this.half }; this.peelAt = performance.now(); this.busy = true; sound.peel(); this.wakeUp();
    const mine = ++this.run; setTimeout(() => this.photoBox.classList.add("gone"), calm.matches ? 0 : 260);
    setTimeout(() => { this.busy = false; if (mine === this.run) { this.vsq = 9; sound.slap(0.8); this.done(); } }, calm.matches ? 0 : 720);
  }
  word() {
    if (this.mode !== "word" || this.step !== 1) return; const t = this.$("#word").value.trim(); this.$(".cutme").disabled = !t; if (!t) { this.made = null; this.wakeUp(); return; }
    const art = wordArt(t, this.ink, N, 24), box = bounds(art); this.take(bake(art, { rim: 15, puff: 0.26, gloss: 0.95 }), t, box.w + 30, box.h + 30); this.vsq = 5; this.from = null; this.wakeUp();
  }
  take(b, name, w, h) {
    if (this.look) this.gl?.drop(this.look.tex, this.look.nrm, this.look.shade);
    this.made = { ...b, name, w, h, fill: Math.max(w, h) / N, buf: this.buf || null, motion: this.motion }; if (this.gl) this.look = { tex: this.gl.texture(b.tex), nrm: this.gl.texture(b.nrm, false), shade: this.gl.texture(b.shade) }; this.gloss = name === "the cat" || name === "your photo" ? 0.35 : 0.8; if (!this.gl) this.flat = b.tex;
  }
  done() { this.reach = Math.max(this.reach || 1, 2); this.dots(); this.later(() => this.go(2), calm.matches ? 0 : this.mode === "word" ? 120 : 420); }
  later(f, ms) { const r = this.run; setTimeout(() => r === this.run && f(), ms); }

  // ---------------------------------------------------------------- the steps
  go(n) {
    if (n > 1 && !this.made) return; if (n > 2 && !this.buf) return; const was = this.step; this.step = n; this.run++; this.reach = n === 1 ? 1 : Math.max(this.reach || 1, n); this.root.dataset.step = n; this.$(".say").textContent = SAY[n]; this.tip(TIP[n] || TIP[this.mode]);
    for (const t of this.root.querySelectorAll(".tools")) t.hidden = +t.dataset.for !== n; this.mine.hidden = n === 1; this.glove.style.opacity = 0; for (const b of this.root.querySelectorAll(".b")) b.classList.remove("show"); this.dots();
    if (n === 1) { this.made = null; this.from = null; if (was > 1) { this.buf = this.raw = null; this.motion = null; this.kind = "normal"; this.bars = null; this.marks(); } this.setMode(this.mode); }
    if (was && was !== n) this.$(".say").animate?.([{ transform: "translateY(12px) rotate(-2deg)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: calm.matches ? 0 : 260, easing: "cubic-bezier(.2,1.6,.5,1)" });
    if (n === 3 && !this.motion && was === 2) this.move("bounce", true); if (n === 4) this.chat(); this.wakeUp();
  }
  dots() { for (const b of this.root.querySelectorAll(".dots button")) { const k = +b.dataset.go; b.disabled = k > (this.reach || 1); if (k === this.step) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); } }
  marks() {
    for (const b of this.root.querySelectorAll("#sounds button")) b.setAttribute("aria-pressed", b.dataset.snd === this.snd && !!this.raw); for (const b of this.root.querySelectorAll("#voices button")) b.setAttribute("aria-pressed", b.dataset.voice === this.kind); for (const b of this.root.querySelectorAll("#motions button")) b.setAttribute("aria-pressed", b.dataset.move === this.motion);
    this.$('.next[data-go="3"]').disabled = !this.buf; if (this.buf && this.step === 2) { this.reach = Math.max(this.reach, 3); this.dots(); }
  }

  // ---------------------------------------------------------------- two: the voice
  async pick(name) { this.snd = name; const b = await sound.load(name); if (!b) { this.tip("That sound did not load. Try another one."); return; } this.raw = b; await this.twist(this.kind); }
  async twist(kind) { this.kind = kind; if (!this.raw) { this.marks(); this.tip("Pick a sound first, or say something. Then twist it."); return; } this.buf = await voice(this.raw, kind); if (this.made) this.made.buf = this.buf; this.bars = envelope(this.buf); this.marks(); this.play(); }
  microphone() {
    const m = this.$(".mic"), label = m.querySelector("span"), rec = new Recorder(4); let held = false, t0 = 0, pointer = false, live = false, idle = 0; const say = (t) => { label.textContent = t; };
    const start = () => {
      clearTimeout(idle); live = true; t0 = performance.now(); m.setAttribute("aria-pressed", "true"); say("Listening…"); sound.hush(); sound.beat(false); this.bars = new Array(56).fill(0); this.tip("Go on. Up to 4 seconds.");
      rec.start((v, k) => { this.level = v; const i = Math.min(55, Math.floor(k * 56)); this.bars[i] = Math.max(this.bars[i], v); this.playing = null; this.wakeUp(); }).then(async (b) => { if (b) { this.raw = b; this.snd = null; this.tip("That's your sticker's voice now. Tap it, or twist it."); await this.twist(this.kind); } else { this.bars = this.buf ? envelope(this.buf) : null; this.tip("I heard nothing. Hold it a little longer and speak up."); } }).catch(() => this.tip("That take did not work. Try again, or pick a sound.")).finally(() => { live = false; this.level = 0; m.setAttribute("aria-pressed", "false"); say("Hold and talk"); this.wakeUp(); });
    };
    const down = async () => {
      if (live) { rec.stop(); return; }
      if (!Recorder.able) { this.tip("No microphone here. No problem: pick one of the sounds."); return; }
      if (rec.open) { start(); return; }
      const asked = performance.now(); say("One moment…");
      try { await rec.ask(); } catch { say("Hold and talk"); this.tip("No microphone, no problem: pick one of the sounds."); return; }
      if (held && performance.now() - asked < 600) start(); else { say("Now hold and talk"); this.tip("Ready. Hold the microphone and say something."); idle = setTimeout(() => { if (!live) { rec.close(); say("Hold and talk"); } }, 15000); }
    };
    m.addEventListener("pointerdown", (e) => { if (e.button) return; pointer = true; held = true; try { m.setPointerCapture(e.pointerId); } catch { /* gone */ } sound.wake(); down(); });
    const up = () => { if (!held) return; held = false; sound.wake(); if (live && performance.now() - t0 > 380) rec.stop(); setTimeout(() => { pointer = false; }, 400); }; m.addEventListener("pointerup", up); m.addEventListener("pointercancel", up); m.addEventListener("contextmenu", (e) => e.preventDefault());
    m.addEventListener("click", () => { if (!pointer) { sound.wake(); down(); } });
    document.addEventListener("visibilitychange", () => { if (document.hidden) { rec.stop(); if (!live) rec.close(); } });
  }
  play(gain = 1) { this.vsq += 9; this.act = performance.now(); this.playing = this.buf ? { t: performance.now(), d: this.buf.duration * 1000 } : null; if (this.buf) sound.play(this.buf, { key: "maker", gain }); this.wakeUp(); }

  // ---------------------------------------------------------------- three: the movement
  move(kind, soft = false) { this.motion = kind; this.moveAt = performance.now(); if (this.made) this.made.motion = kind; this.marks(); if (!soft && kind) this.play(0.8); this.wakeUp(); }

  // ---------------------------------------------------------------- four: a small chat, then the sheet
  async chat() {
    const r = this.run, ok = () => r === this.run, q = (s) => this.$(s), quick = calm.matches; const show = (s, on = true) => q(s).classList.toggle("show", on);
    this.sent = false; await wait(quick ? 0 : 350); if (!ok()) return; show(".b.one"); await wait(quick ? 0 : 650); if (!ok()) return;
    this.sent = true; this.sentAt = performance.now(); sound.play("whoosh", { gain: 0.3 }); this.wakeUp(); await wait(quick ? 0 : 420); if (!ok()) return; this.vsq = 9; sound.slap(0.7); await wait(quick ? 500 : 750); if (!ok()) return;
    const len = Math.min(2200, (this.buf?.duration || 0.6) * 1000);
    await this.point(async () => { this.play(); }); if (!ok()) return; await wait(Math.max(300, len - 350)); if (!ok()) return; show(".b.dots3"); await wait(quick ? 0 : 750); if (!ok()) return; show(".b.dots3", false); show(".b.two"); sound.play("pop", { gain: 0.7 }); await wait(500); if (!ok()) return; await this.point(() => this.play()); 
  }
  async point(hit) {
    const g = this.glove, W = g.offsetWidth || 210, tx = this.W / 2 + this.goal().x - W * 0.12, ty = this.H / 2 + this.goal().y - W * 0.076; if (calm.matches || !g.animate) { hit(); return; }
    const at = (dx, dy, s, o) => ({ transform: `translate(${tx + dx}px, ${ty + dy}px) scale(${s})`, opacity: o }); setTimeout(hit, 330);
    await g.animate([at(160, 200, 1.1, 0), { ...at(30, 40, 1.12, 1), offset: 0.3 }, { ...at(0, 0, 1, 1), offset: 0.42 }, { ...at(4, 6, 1.02, 1), offset: 0.55 }, { ...at(30, 40, 1.1, 1), offset: 0.7 }, at(170, 210, 1.1, 0)], { duration: 790, easing: "ease-in-out" }).finished.catch(() => {});
  }
  goal() { return this.step === 4 && this.sent ? { x: Math.min(this.W, 460) * 0.17, y: 12, k: 0.74 } : { x: 0, y: this.step === 4 ? this.H * 0.8 : 0, k: 1 }; }
  async stick() {
    if (this.flying || !this.made) return; this.flying = true; this.sheet.touched = true; this.sheet.poke(); const made = { ...this.made, buf: this.buf, motion: this.motion }, sh = this.sheet, s = sh.adopt(made); sh.measure(false); const to = sh.placeFor(s), a = this.stage.getBoundingClientRect(), g = this.goal(), size0 = this.half * g.k * 2, x0 = a.left + this.W / 2 + g.x, y0 = a.top + this.H / 2 + (this.sent ? g.y : 0), top = sh.root.getBoundingClientRect().top + scrollY, left = sh.root.getBoundingClientRect().left;
    const finish = () => { sh.arrive(s, to); s.el.focus({ preventScroll: true }); setTimeout(() => { if (sound.ready) sh.strike(s); }, calm.matches ? 0 : 330); this.flying = false; this.go(1); };
    if (calm.matches) { scrollTo(0, top); finish(); return; }
    const c = made.tex, el = canvas(c.width, c.height); el.getContext("2d").drawImage(c, 0, 0); el.className = "flying"; document.body.append(el); this.gone = true; this.wakeUp(); sound.play("whoosh", { gain: 0.6 });
    const y1 = scrollY, t0 = performance.now(), T = 980, size1 = s.half * 2;
    await new Promise((ok) => { const f = (n) => { const t = Math.min(1, (n - t0) / T), e = ease(t); scrollTo({ top: mix(y1, top, e), behavior: "instant" }); const x = mix(x0, left + to.x, e), y = mix(y0, to.y, e) - Math.sin(Math.PI * t) * innerHeight * 0.12, z = mix(size0, size1, e) * (1 + 0.55 * Math.sin(Math.PI * t)); el.style.width = el.style.height = z + "px"; el.style.transform = `translate(${x - z / 2}px, ${y - z / 2}px) rotate(${-TAU * ease(t)}rad)`; if (t < 1) requestAnimationFrame(f); else ok(); }; requestAnimationFrame(f); });
    el.remove(); this.gone = false; finish();
  }

  // ---------------------------------------------------------------- drawing
  size() { this.W = this.stage.clientWidth; this.H = this.stage.clientHeight; this.half = Math.min(this.W * 0.31, this.H * (this.step === 2 ? 0.355 : 0.4)); this.gl?.size(this.W + 32, this.H + 60); const d = Math.min(devicePixelRatio || 1, 2); this.ring.width = this.W * d; this.ring.height = this.H * d; const m = this.half * 1.7; Object.assign(this.mine.style, { width: m + "px", height: m + "px", margin: `${-m / 2}px` }); if (this.step === 1 && this.mode !== "word" && !this.made) this.layPhoto(); this.wakeUp(); }
  wakeUp() { if (!this.raf && this.seen) { this.raf = requestAnimationFrame((t) => this.frame(t)); } }
  frame(now) {
    this.raf = 0; const dt = clamp((now - (this.prev || 0)) / 1000, 0.001, 0.034), t = performance.now(), P = this.pos; this.prev = now; let busy = false;
    for (let i = 0; i < 4; i++) { this.vsq += (-this.sq * 420 - this.vsq * 13) * dt / 4; this.sq += this.vsq * dt / 4; } if (Math.abs(this.vsq) > 0.05 || Math.abs(this.sq) > 0.004) busy = true;
    const g = this.goal(), k = calm.matches ? 1 : 1 - Math.exp(-dt * 11); for (const c of ["x", "y", "k"]) { P[c] += (g[c] - P[c]) * k; if (Math.abs(g[c] - P[c]) > 0.004 * (c === "k" ? 1 : 100)) busy = true; }
    this.gl?.clear(); let pose = null;
    if (this.made && !this.gone && (this.look || this.flat) && !(this.step === 4 && !this.sent)) {
      pose = { x: this.W / 2 + 16 + P.x, y: this.H / 2 + 30 + P.y, half: this.half * P.k, rot: 0, z: 0.02, sx: 1 + this.sq * 0.16, sy: 1 - this.sq * 0.16, gloss: this.gloss };
      const p = (t - (this.peelAt || -9999)) / 700;
      if (this.from && p < 1 && !calm.matches) { const e = ease(p), q = Math.min(1, p / 0.62), f = this.from; pose.x = this.W / 2 + 16 + f.x * (1 - e); pose.y = this.H / 2 + 30 + f.y * (1 - e); pose.half = this.half * mix(f.k, 1, e); pose.rot = -0.02 * (1 - e) + 0.1 * Math.sin(Math.PI * p); pose.z = 0.9 * Math.sin(Math.PI * p); if (q < 1) { pose.dir = 0.8; pose.front = mix(1, -0.9, q); pose.r = 0.42; pose.max = 2 * Math.sin(Math.PI * q) + 0.01; } else pose.curl = 0.16 * (1 - p) / 0.38; P.x = P.y = 0; P.k = 1; busy = true; }
      else if (this.motion && this.step >= 3 && !calm.matches) { const m = motionPose(this.motion, (t - this.moveAt) / 1000), h = pose.half; pose.x += (m.dx || 0) * h; pose.y += (m.dy || 0) * h; pose.rot += m.rot || 0; pose.z += m.z || 0; pose.sx *= m.sx || 1; pose.sy *= m.sy || 1; pose.half *= m.k || 1; Object.assign(pose, { wob: m.wob || 0, wdir: m.wdir || 0, wph: m.wph || 0, curl: m.curl || 0 }); busy = true; }
      if (this.playing && !calm.matches) { const a = (t - this.playing.t) / this.playing.d; if (a < 1) { const i = Math.floor(a * 56), v = this.bars?.[i] || 0; pose.half *= 1 + 0.09 * v; } }
      if (this.gl) { const a = (t - this.act) / 950; if (a >= 0 && a < 1 && this.step !== 2) { this.gl.arcs(pose.x, pose.y, this.half * P.k * 0.98, 0, a, teal()); busy = true; } this.gl.sticker(this.look, pose); }
      this.mine.style.transform = `translate(${P.x}px, ${P.y}px) scale(${P.k})`;
    }
    if (this.playing && t - this.playing.t < this.playing.d + 100) busy = true;
    this.drawRing(t, pose); if (busy) this.wakeUp();
  }
  /** The voice round the sticker: one stroke for each moment of the sound. */
  drawRing(t, pose) {
    const g = this.ring.getContext("2d"), d = this.ring.width / this.W || 1; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, this.W, this.H);
    if (!this.gl && this.flat && pose) { g.save(); g.translate(pose.x - 16, pose.y - 30); g.rotate(pose.rot); g.scale(pose.sx, pose.sy); g.shadowColor = "rgb(40 25 10 / .3)"; g.shadowBlur = 10; g.shadowOffsetY = 7; g.drawImage(this.flat, -pose.half, -pose.half, pose.half * 2, pose.half * 2); g.restore(); }
    if (this.step !== 2) return; const c = getComputedStyle(this.root).getPropertyValue("--teal"), n = 56, R = Math.min(this.half * 1.18, this.H / 2 - 24), b = this.bars, at = this.playing ? (t - this.playing.t) / this.playing.d : 2; g.lineCap = "round"; g.lineWidth = Math.max(4, R * 0.036); g.strokeStyle = c;
    for (let i = 0; i < n; i++) { const a = i / n * TAU - Math.PI / 2, v = b ? b[i] : 0, now = at >= 0 && at < 1 && Math.abs(at * n - i) < 1.6, l = 2 + v * R * 0.21 * (now ? 1.45 : 1); g.globalAlpha = b ? (at < 1 && i / n > at ? 0.4 : 1) : 0.26; g.beginPath(); g.moveTo(this.W / 2 + Math.cos(a) * R, this.H / 2 + Math.sin(a) * R); g.lineTo(this.W / 2 + Math.cos(a) * (R + l), this.H / 2 + Math.sin(a) * (R + l)); g.stroke(); } g.globalAlpha = 1;
  }
}

function even(p, step) { const q = [...p, p[0]], out = []; let left = 0; for (let i = 0; i + 1 < q.length; i++) { const [x, y] = q[i], [u, v] = q[i + 1], d = Math.hypot(u - x, v - y); let a = left; while (a < d) { out.push([x + (u - x) * a / d, y + (v - y) * a / d]); a += step; } left = a - d; } return out.length > 6 ? out : p; }
function bounds(c) { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let x0 = c.width, x1 = 0, y0 = c.height, y1 = 0; for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) if (d[(y * c.width + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return { w: Math.max(8, x1 - x0), h: Math.max(8, y1 - y0) }; }
function envelope(b, n = 56) { const d = b.getChannelData(0), o = [], k = d.length / n; let top = 0.05; for (let i = 0; i < n; i++) { let s = 0; for (let j = Math.floor(i * k); j < (i + 1) * k; j += 3) s = Math.max(s, Math.abs(d[j] || 0)); o.push(s); top = Math.max(top, s); } return o.map((x) => x / top); }
