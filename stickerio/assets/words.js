// Words as stickers, in the styles of the app: each one fills a square with fat letters.
import { canvas, wordArt } from "./bake.js";
export const STYLES = [["comic", "Comic"], ["bubble", "Bubble"], ["neon", "Neon"], ["retro", "Retro"], ["gold", "Gold"], ["rainbow", "Rainbow"], ["ink", "Ink"], ["candy", "Candy"]];
const FONT = { comic: "Bangers", bubble: "Lilita", neon: "Pacifico", retro: "Pacifico", gold: "Lilita", rainbow: "Lilita", ink: "Anton", candy: "Lilita" };
const LOOK = {
  comic: (g, s, f) => { f("#1B1A17", s * 0.2, s * 0.05, s * 0.06); f("#1B1A17", s * 0.13); f("#FFD23F"); },
  bubble: (g, s, f) => { f("#1F6F8B", s * 0.2); f("#8ED6F8"); },
  neon: (g, s, f) => { f("#2A1440", s * 0.34); f("#FF4FA3", s * 0.1); f("#FFE3F1"); },
  retro: (g, s, f) => { for (const [c, k] of [["#E4572E", 0.15], ["#F3A63E", 0.1], ["#F7D57A", 0.05]]) f(c, s * 0.12, 0, s * k); f("#7A2E26", s * 0.12); f("#FFF3DC"); },
  gold: (g, s, f, fill) => { f("#7A4A10", s * 0.17); f(fill(["#FFF1A8", "#F0B429", "#B87511", "#FFE07A"])); },
  rainbow: (g, s, f, fill) => { f("#FFFFFF", s * 0.12); f(fill(["#FF4F6D", "#FF9A3C", "#FFD23F", "#4FC36B", "#3F8EFC", "#8A5BE0"], true)); },
  ink: (g, s, f) => { f("#1B1A17", s * 0.2); f("#FFFFFF"); },
  candy: (g, s, f, fill) => { f("#FFFFFF", s * 0.14); f(fill(["#FF7DB0", "#FF7DB0", "#FF5A96", "#FF5A96"])); },
};
export const fontOf = (style) => FONT[style] || "Bricolage";
export function rows(t) { const w = t.trim().split(/\s+/), n = t.length > 26 ? 4 : t.length > 15 ? 3 : w.length > 1 ? 2 : 1; if (w.length <= n) return w; const cost = (r) => Math.max(...r.map((x) => x.length)); let best = [t], c = 1e9; const cut = (i, left, acc) => { if (left === 1) { const r = [...acc, w.slice(i).join(" ")], k = cost(r); if (k < c) { c = k; best = r; } return; } for (let j = i + 1; j <= w.length - left + 1; j++) cut(j, left - 1, [...acc, w.slice(i, j).join(" ")]); }; cut(0, n, []); return best; }
export function styled(text, style, n = 384, room = 34) {
  if (!LOOK[style]) return wordArt(text, "#1F6F8B", n);
  const c = canvas(n), g = c.getContext("2d", { willReadFrequently: true }), up = style === "comic" || style === "ink", r = rows(up ? text.toUpperCase() : text), font = (z) => `${z}px ${fontOf(style)}, Bricolage, "Arial Black", sans-serif`, lh = style === "neon" || style === "retro" ? 1.08 : 0.92;
  let s = 200; g.font = font(s); const w = Math.max(...r.map((x) => g.measureText(x).width)); s = Math.min(s * (n - room * 2) / w, (n - room * 2) / (r.length * lh), 170); g.font = font(s); g.textAlign = "center"; g.textBaseline = "alphabetic"; g.lineJoin = "round";
  const y = (i) => n / 2 + (i - (r.length - 1) / 2) * s * lh + s * 0.35, put = (col, line = 0, dx = 0, dy = 0) => r.forEach((x, i) => { g.fillStyle = g.strokeStyle = typeof col === "function" ? col(y(i)) : col; if (line) { g.lineWidth = line; g.strokeText(x, n / 2 + dx, y(i) + dy); } g.fillText(x, n / 2 + dx, y(i) + dy); });
  const fill = (cols, across) => (at) => { const q = across ? g.createLinearGradient(n / 2 - w * s / 400, 0, n / 2 + w * s / 400, 0) : g.createLinearGradient(0, at - s * 0.75, 0, at + s * 0.05); cols.forEach((k, i) => q.addColorStop(i / (cols.length - 1), k)); return q; };
  LOOK[style](g, s, put, fill); return c;
}
