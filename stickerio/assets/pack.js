// "Fill a pack. Then annoy the group.": a heap of stickers, a pack card, and a made-up group chat that answers.
import { nap, bag, picture } from "./stage.js";
import { sound } from "./sound.js";
import { calm } from "./sheet.js";

const HEAP = [
  ["oof", "stickers/oof.webp", "Oof", "air_horn", 1, "shake"], ["lol", "clip laugh", "Woman laughing, a moving one", "laugh_big", 1, "beat"], ["please", "clip", "Begging cat, a moving one", "cat_curious", 1.12, null], ["hat", "stickers/hat.webp", "Smug man in a hat", "laugh_evil", 1, "nod"], ["yay", "stickers/yay.webp", "YAY!", "ta_da_wow", 1, "bounce"], ["pug", "stickers/pug.webp", "Pug in a blanket", "womp", 1, "nod"],
  ["rice", "stickers/rice.webp", "Happy man with rice", "munch", 1, "bounce"], ["sneeze", "clip sneeze", "Man sneezing, a moving one", "sneeze", 1, "beat"], ["llama", "feed/llama.webp", "Llama", "aww_soft", 1, "nod"], ["burger", "stickers/burger.webp", "Burger", "munch", 1, "bounce"], ["joker", "stickers/joker.webp", "The man who points", "rimshot", 1, "beat"],
  ["record", "stickers/record.webp", "Record", "groove", 1, "spin"], ["nope", "stickers/nope.webp", "NOPE", "scratch", 1, "shake"], ["gasp", "feed/gasp.webp", "Shocked man", "dun", 1, "beat"], ["cookie", "feed/cookie.webp", "Cookie", "coin", 1, "spin"],
];
const ROOM = 10, LEAST = 3;
const FRAMES = { shake: [{ transform: "none" }, { transform: "translate(-6%, 2%) rotate(-7deg)" }, { transform: "translate(6%, -2%) rotate(7deg)" }, { transform: "translate(-5%, -2%) rotate(-5deg)" }, { transform: "translate(5%, 1%) rotate(5deg)" }, { transform: "none" }], bounce: [{ transform: "none" }, { transform: "translateY(-32%) scale(.96, 1.06)", easing: "ease-in" }, { transform: "scale(1.12, .84)" }, { transform: "translateY(-14%)" }, { transform: "none" }], spin: [{ transform: "none" }, { transform: "scale(1.15) rotate(200deg)" }, { transform: "rotate(360deg)" }], sway: [{ transform: "none" }, { transform: "rotate(-14deg)" }, { transform: "rotate(13deg)" }, { transform: "rotate(-9deg)" }, { transform: "none" }], nod: [{ transform: "none" }, { transform: "rotate(9deg) translateY(4%)" }, { transform: "rotate(-3deg)" }, { transform: "rotate(9deg) translateY(4%)" }, { transform: "none" }], beat: [{ transform: "none" }, { transform: "scale(1.25)" }, { transform: "scale(.98)" }, { transform: "scale(1.18)" }, { transform: "none" }] };
const LIKE = { jelly: "bounce", wave: "sway", float: "bounce", heartbeat: "beat", flip: "spin" };
const WHO = { juno: ["Juno", "stickers/pug.webp"], moe: ["Moe", "feed/llama.webp"], pip: ["Pip", "stickers/sun.webp"] };
// what they say to one sticker, once
const ABOUT = { oof: ["moe", "my whole bus heard that"], please: ["pip", "ok ok you can have it"], llama: ["juno", "moe is that you"], pug: ["pip", "me at 7 am"], lol: ["pip", "me, reading this chat"], hat: ["moe", "what does he know"], sneeze: ["juno", "bless you"], rice: ["pip", "now I'm hungry"], burger: ["moe", "is it lunch yet"], cookie: ["juno", "one for me please"], record: ["moe", "turn it up"], joker: ["juno", "who, me?"], nope: ["moe", "rude"], gasp: ["pip", "moe reading this chat"], yay: ["pip", "YAY"] };
// and how it goes on: a line, a sticker sent back, or a note from the chat
const STORY = [["juno", "wait. they make NOISE?"], ["moe", "I'm in a meeting"], ["pip", "@again", "again again again"], ["moe", "I AM IN A MEETING"], ["pip", "*lol"], ["", "Moe muted the group"], ["juno", "he'll be back"], ["", "Moe left the group"], ["pip", "worth it"], ["", "Juno added Moe"], ["moe", "ok fine. how do I get these"], ["juno", "*joker"], ["", "Pip renamed the group “Moe's meeting”"], ["moe", "*gasp"]];
const el = (tag, cls = "", text = "") => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

export class Pack {
  constructor(root) {
    this.root = root; const $ = (q) => root.querySelector(q); this.$ = $; this.heap = $(".heap"); this.said = $(".tip"); this.slots = Array.from({ length: ROOM }, () => $(".slots").appendChild(el("li"))); this.items = []; this.heap.replaceChildren();
    for (const [id, src, name, snd, rate, act] of HEAP) this.put({ id, src, name, snd, rate, act }); for (const x of bag.list) this.fromPage(x); bag.tell = (x) => this.fromPage(x);
    for (const s of ["pop", "sparkle", "level_up_voice", "crowd_gasps", ...HEAP.map((x) => x[3])]) sound.load(s);
    const tap = (q, f) => $(q).addEventListener("click", () => { sound.wake(); f(); }); tap(".fill", () => this.all()); tap(".send", () => this.open()); tap(".tear", () => this.tear()); tap(".plane", () => this.plane()); tap(".back", () => this.close()); this.count();
  }
  /** One more sticker for the heap. */
  put(x) {
    const li = el("li"), b = el("button", "piece"); b.type = "button"; b.setAttribute("aria-label", `${x.name}: put it in the pack`); if (x.src?.startsWith("clip")) { b.append(el("i", x.src)); picture({ clip: "feed/dance.webp", "clip laugh": "stickers/laugh_film.webp", "clip sneeze": "stickers/sneeze_film.webp" }[x.src]).catch(() => {}); } else { const i = new Image(400, 400); i.alt = ""; i.src = x.img ? x.img.toDataURL() : new URL(x.src, import.meta.url); b.append(i); }
    x.b = b; x.li = li; const n = this.items.length; li.style.setProperty("--r", `${[-9, 6, -4, 10, -7, 4, 11, -5, 8, -10][n % 10]}deg`); li.style.setProperty("--d", `${[2, -5, 6, -2, 4, -6, 3][n % 7]}px`); if (/^(yay|nope)$/.test(x.id)) li.style.zIndex = 1; li.append(b); this.heap.append(li); this.items.push(x); b.addEventListener("click", () => { sound.wake(); if (x.slot === undefined) this.add(x); else this.out(x); }); return x;
  }
  fromPage(x) { const n = this.items.filter((i) => i.own).length, p = this.put({ id: "own" + n, own: true, img: x.img, name: `Yours: ${x.name}`, snd: x.snd, buf: x.buf, rate: x.rate || 1, act: FRAMES[x.move] ? x.move : LIKE[x.move] || "bounce" }); this.heap.prepend(p.li); p.li.classList.add("yours"); this.count(); }
  get packed() { return this.items.filter((x) => x.slot !== undefined).sort((a, b) => a.slot - b.slot); }
  fly(b, to, ms = 380) { const a = b.getBoundingClientRect(), had = document.activeElement === b; to(); if (had) b.focus({ preventScroll: true }); const z = b.getBoundingClientRect(); if (calm.matches || !a.width || !z.width) return Promise.resolve(); const dx = a.left + a.width / 2 - z.left - z.width / 2, dy = a.top + a.height / 2 - z.top - z.height / 2, k = a.width / z.width; b.classList.add("fly"); return b.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${k})` }, { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 46}px) scale(${(k + 1) / 2 * 1.25}) rotate(${dx > 0 ? -12 : 12}deg)`, offset: 0.55 }, { transform: "scale(1.14, .88)", offset: 0.9 }, { transform: "none" }], { duration: ms, easing: "ease-in" }).finished.catch(() => {}).then(() => b.classList.remove("fly")); }
  add(x) {
    const s = this.slots.findIndex((l, i) => !this.items.some((o) => o.slot === i)); if (s < 0) { this.said.textContent = "This little card holds ten. A real pack holds 30."; sound.tock(); return; } if (this.torn) this.tape(); x.slot = s; x.b.setAttribute("aria-label", `${x.name}: take it out`);
    const n = this.packed.length; this.fly(x.b, () => this.slots[s].append(x.b)).then(() => { sound.slap(0.5); if (n === LEAST) this.ready(); }); setTimeout(() => sound.note(n - 1), calm.matches ? 0 : 330); if (x.act) setTimeout(() => this.act(x.b, x.act), 420); this.count();
  }
  out(x) { x.slot = undefined; x.b.setAttribute("aria-label", `${x.name}: put it in the pack`); sound.peel(); this.fly(x.b, () => x.li.append(x.b), 300); this.count(); }
  act(b, k) { if (!calm.matches && FRAMES[k]) b.firstElementChild.animate(FRAMES[k], { duration: k === "sway" || k === "nod" ? 900 : 620, easing: "ease-out" }); }
  async all() { for (const x of this.items) { if (this.packed.length >= ROOM) break; if (x.slot === undefined) { this.add(x); await nap(calm.matches ? 0 : 105); } } }
  count() { const n = this.packed.length; this.$(".many").textContent = n === 0 ? "3 to 30 stickers in a pack" : n < LEAST ? `${n} in. ${LEAST - n} more to go` : `${n} of 30, still and moving together`; const ok = n >= LEAST; for (const q of [".send", ".plane"]) this.$(q).disabled = !ok; this.$(".tear").disabled = n < 6; this.$(".fill").hidden = n >= LEAST; if (!ok) this.root.classList.remove("ready"); }
  ready() { this.root.classList.add("ready"); sound.stamp(); setTimeout(() => sound.play("level_up_voice", { gain: 0.8 }), 90); this.said.textContent = "Three is enough for a pack. More is funnier."; if (!calm.matches) { this.$(".stamp").animate([{ transform: "rotate(-9deg) scale(2.6)", opacity: 0 }, { transform: "rotate(-9deg) scale(.92)", opacity: 1, offset: 0.55 }, { transform: "rotate(-9deg)" }], { duration: 260, easing: "ease-in" }); this.$(".card").animate([{ transform: "none" }, { transform: "translateY(5px) rotate(.6deg)", offset: 0.6 }, { transform: "none" }], { duration: 380, delay: 130 }); } }
  // split a pack in two, join packs into one
  tear() { if (this.torn) { this.tape(); return; } this.torn = true; const p = this.packed, k = Math.ceil(p.length / 2); p.forEach((x, i) => { const s = i < k ? i : ROOM / 2 + i - k; if (s !== x.slot) { x.slot = s; this.fly(x.b, () => this.slots[s].append(x.b), 260); } }); sound.rip(); this.root.classList.add("torn"); this.$(".tear").textContent = "Join them again"; this.said.textContent = "One pack, split in two."; this.$(".many").textContent = `${k} here, ${p.length - k} there`; }
  tape() { if (!this.torn) return; this.torn = false; this.root.classList.remove("torn"); sound.slap(1); this.count(); this.$(".tear").textContent = "Tear it in two"; this.said.textContent = "And joined into one."; }
  // send it as a file: it flies off and comes back
  async plane() {
    if (this.away) return; this.away = true; this.tape(); const c = this.$(".card"); this.said.textContent = "Sent as a file, to a friend."; sound.play("whoosh");
    if (!calm.matches) { await c.animate([{ transform: "none" }, { transform: "scale(.92, .5) rotate(-3deg)", offset: 0.22 }, { transform: "scale(.4, .26) rotate(-16deg)", offset: 0.42 }, { transform: `translate(${innerWidth * 0.9}px, -260px) scale(.24, .16) rotate(-34deg)` }], { duration: 900, easing: "cubic-bezier(.5,0,.7,.4)", fill: "forwards" }).finished.catch(() => {}); await nap(420); sound.play("whoosh", { rate: 1.3, gain: 0.7 }); const back = c.animate([{ transform: `translate(${-innerWidth}px, -120px) rotate(-14deg) scale(.5)` }, { transform: "translateY(6px) rotate(1.5deg) scale(1.02)", offset: 0.82 }, { transform: "none" }], { duration: 620, easing: "cubic-bezier(.2,.8,.4,1)", fill: "both" }); await back.finished.catch(() => {}); for (const a of c.getAnimations()) a.cancel(); sound.slap(0.8); } this.away = false;
  }

  // ---------------------------------------------------------------- the group
  async open() {
    this.tape(); const g = this.$(".group"), tray = this.$(".tray"), log = this.$(".log"); this.run = (this.run || 0) + 1; this.root.dataset.step = "chat"; g.hidden = false; this.$(".desk").hidden = true; this.$(".say").textContent = "Now annoy the group."; this.said.textContent = "Tap a sticker to send it. They will notice."; const name = this.$("#packname").value.trim() || "My pack"; this.$(".packed").textContent = name;
    log.replaceChildren(); tray.replaceChildren(); this.sent = 0; this.story = 0; this.known = new Set(); this.queue = Promise.resolve(); this.waiting = 0;
    for (const x of this.packed) { const li = el("li"), b = el("button", "piece"); b.type = "button"; b.setAttribute("aria-label", `Send ${x.name}`); b.append(x.b.firstElementChild.cloneNode()); b.addEventListener("click", () => { sound.wake(); this.send(x, b); }); li.append(b); tray.append(li); }
    sound.play("sparkle", { gain: 0.7 }); this.note(`You added “${name}”`); this.root.querySelector(".group").scrollIntoView({ block: "nearest", behavior: calm.matches ? "auto" : "smooth" }); const r = this.run; await nap(500); if (r === this.run && !this.sent) this.line("juno", "it's too quiet in here");
  }
  close() { this.run++; this.root.dataset.step = "fill"; this.$(".group").hidden = true; this.$(".desk").hidden = false; this.$(".say").textContent = "Fill a pack."; this.said.textContent = "Tap stickers into the pack. Three are enough."; }
  add2(e) { const log = this.$(".log"); log.append(e); while (log.children.length > 24) log.firstElementChild.remove(); log.scrollTop = log.scrollHeight; if (!calm.matches) e.animate([{ transform: "translateY(18px) scale(.7)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 240, easing: "cubic-bezier(.3,1.7,.5,1)" }); return e; }
  note(t) { this.add2(el("li", "note", t)); }
  line(who, t) { const li = el("li", "them"), i = new Image(400, 400); i.alt = ""; i.src = new URL(WHO[who][1], import.meta.url); li.append(i, el("b", "", WHO[who][0]), el("span", t === t.toUpperCase() && /[A-Z]{3}/.test(t) ? "loud" : "", t)); this.add2(li); sound.play("pop", { gain: 0.35, rate: 0.8 + Math.random() * 0.4 }); return li; }
  sound(x) { if (x.buf) sound.play(x.buf, { key: "chat", rate: x.rate }); else if (x.snd) sound.play(x.snd, { key: "chat", rate: x.rate }); else sound.tock(); }
  sticker(x, who) { const li = el("li", who ? "them pic" : "you"), b = el("button", "piece"); b.type = "button"; b.setAttribute("aria-label", `Play ${x.name}`); if (who) { const i = new Image(400, 400); i.alt = ""; i.src = new URL(WHO[who][1], import.meta.url); li.append(i, el("b", "", WHO[who][0])); } b.append(x.b.firstElementChild.cloneNode()); b.addEventListener("click", () => { sound.wake(); this.sound(x); this.act(b, x.act); }); li.append(b); this.add2(li); this.sound(x); setTimeout(() => this.act(b, x.act), 160); return li; }
  send(x, b) {
    this.sent++; const r = this.run; this.act(b, "beat"); this.sticker(x); if (this.waiting > 1) return; this.waiting++; const mine = this.sent;
    this.queue = this.queue.then(async () => { await nap(650 + Math.random() * 500); if (r !== this.run) return; await this.reply(x, r, mine); }).finally(() => { this.waiting--; });
  }
  async typing(who, r) { const li = el("li", "them"), i = new Image(400, 400); i.alt = ""; i.src = new URL(WHO[who][1], import.meta.url); const s = el("span", "dots3"); s.append(el("i"), el("i"), el("i")); li.append(i, el("b", "", WHO[who][0]), s); this.add2(li); await nap(620 + Math.random() * 300); li.remove(); return r === this.run; }
  async reply(x, r, n) {
    const about = x.own ? !this.known.has("own") && ["juno", "wait. did you MAKE that"] : !this.known.has(x.id) && ABOUT[x.id]; if (about && (x.own || n % 2 === 1)) { this.known.add(x.own ? "own" : x.id); if (await this.typing(about[0], r)) this.line(...about); return; }
    const s = STORY[this.story++ % STORY.length], [who, a, b] = s; if (!who) { this.note(a); sound.play(/left/.test(a) ? "crowd_gasps" : "pop", { gain: 0.5 }); return; } if (!(await this.typing(who, r))) return;
    if (a[0] === "*") { const o = this.items.find((i) => i.id === a.slice(1)); this.sticker(o, who); } else if (a === "@again") { this.line(who, b); await nap(500); if (r === this.run) { this.sound(x); const last = this.$(".log .you:last-of-type .piece"); if (last) this.act(last, x.act); } } else this.line(who, a);
    if (this.story === STORY.length) { await nap(900); if (r === this.run) this.said.textContent = "Everyone is annoyed. Well done."; }
  }
}
