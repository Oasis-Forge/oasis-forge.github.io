import { Sheet, calm } from "./sheet.js";
import { Maker } from "./maker.js";
import { sound } from "./sound.js";
import { bag } from "./stage.js";

// Launch day: put the two store addresses here and the marks turn into links.
const STORES = { play: "", appstore: "" };

const $ = (q, r = document) => r.querySelector(q), root = document.documentElement;
root.classList.add("on");
for (const li of document.querySelectorAll("[data-store]")) if (STORES[li.dataset.store]) { const a = document.createElement("a"), play = li.dataset.store === "play"; a.href = STORES[li.dataset.store]; a.innerHTML = `<small>${play ? "Get it on" : "Download on the"}</small>${play ? "Google Play" : "App Store"}`; li.replaceChildren(a); }

const sheet = new Sheet($(".sheet")), maker = new Maker($(".make"), sheet);
window.stickerio = { sheet, maker, sound };
sheet.load();
document.fonts?.ready.then(() => sheet.measure(false));
let wide = 0; new ResizeObserver(() => { cancelAnimationFrame(wide); wide = requestAnimationFrame(() => { sheet.measure(false); sheet.draw(); }); }).observe(sheet.root);
new IntersectionObserver((e) => { sheet.seen = e.at(-1).isIntersecting; if (sheet.seen) sheet.go(); }).observe(sheet.root);
new IntersectionObserver((e) => root.classList.toggle("past", !e.at(-1).isIntersecting), { rootMargin: "-70px 0px 0px" }).observe($(".words"));

// the sound switch
const sw = $("#sound"); sw.addEventListener("click", () => { sound.wake(); sound.set(!sound.on); sw.setAttribute("aria-pressed", sound.on); $("span", sw).textContent = sound.on ? "Sound on" : "Sound off"; });

// the beat, and the loop that remembers your taps
const beat = $("#beat"), loop = $("#loop"), steps = $(".steps"), cells = Array.from({ length: 32 }, () => steps.appendChild(document.createElement("li")));
const showBeat = (on) => { beat.setAttribute("aria-pressed", on); $("span", beat).textContent = on ? "Stop" : "Give me a beat"; loop.hidden = !on; sheet.root.classList.toggle("beating", on); if (!on) showLoop(false); };
const showLoop = (on) => { loop.setAttribute("aria-pressed", on); loop.textContent = on ? "Clear the loop" : "Loop my taps"; };
beat.addEventListener("click", () => { sound.wake(); const on = !sound.beating; sheet.last = performance.now(); sheet.touched = true; if (on && sound.ctx?.state !== "running") sound.ctx?.resume().then(() => { sheet.beat(true); showBeat(sound.beating); }); else { sheet.beat(on); showBeat(sound.beating); } });
loop.addEventListener("click", () => { const on = !sheet.looping; sheet.loop(on); showLoop(on); });
sound.onBeatStop = () => { sheet.loop(false); showBeat(false); };
sheet.onloop = (slots) => slots.forEach((s, i) => { const id = [...s].at(-1); cells[i].classList.toggle("set", !!id); if (id) cells[i].style.setProperty("--c", sheet.by[id]?.part.tint || "var(--teal)"); });
sound.onStep = (step, at) => { sheet.tickStep(step, at); setTimeout(() => { if (sound.beating) cells.forEach((c, i) => c.classList.toggle("now", i === step % 32)); }, Math.max(0, (at - sound.now()) * 1000)); };

// keys: 1 to 0 for the ten, Q to Y for the ones you made
const KEYS = ["oof", "rice", "yay", "laugh", "sneeze", "cat", "nope", "pug", "hat", "joker"], OWN = ["KeyQ", "KeyW", "KeyE", "KeyR", "KeyT", "KeyY"];
addEventListener("keydown", (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  const d = e.code.match(/^(?:Digit|Numpad)(\d)$/), s = d ? sheet.by[KEYS[(+d[1] + 9) % 10]] : OWN.includes(e.code) ? sheet.list.filter((x) => x.made)[OWN.indexOf(e.code)] : null; if (!s || !sheet.seen) return;
  sheet.poke(); sound.wake(); sheet.strike(s);
});
sheet.say = (t) => { $(".hear").textContent = t; };

// the words feel the loud ones
const title = $("#title"); sheet.onhit = (s, k) => { if (!calm.matches && k > 0.7) title.animate([{ transform: "none" }, { transform: `scale(${s.id === "oof" ? 1.07 : 1.025}) rotate(${(Math.random() - 0.5) * 2}deg)`, offset: 0.25 }, { transform: "none" }], { duration: 320, easing: "ease-out" }); };

// nobody touched it yet: the glove from the film shows how
const glove = $(".glove"); let shown = 0;
async function hint() {
  if (sheet.touched || calm.matches || shown > 1) return; if (document.hidden || scrollY > 80 || !sheet.ready || sheet.list.some((s) => s.alpha < 1)) { setTimeout(hint, 500); return; } shown++;
  const o = sheet.by.oof, w = glove.offsetWidth, x = o.x - w * 0.12 + sheet.u * 0.15, y = o.y - w * 0.076 + sheet.u * 0.35, at = (dx, dy, s, p) => ({ transform: `translate(${x + dx}px, ${y + dy}px) scale(${s})`, opacity: p });
  const tap = (ms) => setTimeout(() => { if (sheet.touched) return; const t = sheet.clock(); o.vsq += 9; o.act = t; o.actK = 0.55; o.face = t + 0.42; sheet.waves.push({ s: o, t, k: 1 }); sheet.last = performance.now(); sheet.go(); }, ms);
  tap(620); tap(1130);
  const run = glove.animate([at(200, 260, 1.12, 0), { ...at(26, 34, 1.12, 1), offset: 0.23 }, { ...at(0, 0, 1, 1), offset: 0.3 }, { ...at(20, 26, 1.09, 1), offset: 0.43 }, { ...at(0, 0, 1, 1), offset: 0.55 }, { ...at(20, 28, 1.09, 1), offset: 0.67 }, { ...at(24, 32, 1.1, 1), offset: 0.76 }, at(220, 290, 1.12, 0)], { duration: 2050, easing: "ease-in-out" });
  sheet.onpoke = () => run.cancel(); await run.finished.catch(() => {}); setTimeout(hint, 7000);
}
setTimeout(hint, 2200);

// the rest of the toys: each one comes when the page gets near it
const near = (q, load) => { const e = $(q), o = new IntersectionObserver((x) => { if (x.at(-1).isIntersecting) { o.disconnect(); load(e); } }, { rootMargin: "900px 0px" }); o.observe(e); };
const toys = window.stickerio;
near("#feed", (e) => import("./feed.js").then((m) => { toys.feed = new m.Feed(e); }));
near("#dress", (e) => import("./dress.js").then((m) => { toys.dress = new m.Dress(e); toys.own?.forEach((x) => toys.dress.own(x)); }));
near("#pack", (e) => import("./pack.js").then((m) => { toys.pack = new m.Pack(e); }));
near("#screenshots", (e) => import("./rest.js").then((m) => { toys.pile = new m.Pile(e); toys.jar = new m.Jar($("#privacy")); toys.week = new m.Week($("#free")); }));
for (const s of document.querySelectorAll(".asks summary")) s.addEventListener("click", () => { if (!s.parentNode.open) sound.play("pop", { rate: 0.8 + Math.random() * 0.5 }); });
const last = $(".last"); last.addEventListener("click", () => { sound.wake(); sound.play("air_horn", { key: "last" }); last.classList.add("loud"); clearTimeout(last.t); last.t = setTimeout(() => last.classList.remove("loud"), 1500); if (!calm.matches) last.animate([{ transform: "none" }, { transform: "scale(1.16, .8)", offset: 0.1 }, { transform: "scale(.94, 1.12) rotate(-4deg)", offset: 0.28 }, { transform: "scale(1.05, .97) rotate(3deg)", offset: 0.5 }, { transform: "none" }], { duration: 620, easing: "ease-out" }); });
// a sticker from the maker can be dressed and packed too
const adopt = sheet.adopt.bind(sheet); sheet.adopt = (m) => { const x = { img: m.tex, buf: m.buf, move: m.motion, name: m.name }; bag.add(x); (toys.own ||= []).push(x); toys.dress?.own(x); return adopt(m); };
