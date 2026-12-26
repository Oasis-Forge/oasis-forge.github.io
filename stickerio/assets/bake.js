// Turns a flat picture with see-through parts into a thick vinyl sticker: a white die-cut plate, a swollen top, light from the
// upper left. Gives back the finished picture, its normals and its shadow, all as canvases.
const L = [-0.608, 0.511, 0.608];
export const canvas = (w, h = w) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
const ctx2d = (c) => c.getContext("2d", { willReadFrequently: true });

/** Three box blurs in a row, close to a soft round one. */
function blur(src, w, h, r) {
  r = Math.max(1, Math.round(r));
  let a = src, b = new Float32Array(src.length);
  const line = (from, to, n, m, dn, dm) => {
    const k = 1 / (2 * r + 1);
    for (let j = 0; j < m; j++) {
      let at = j * dm, sum = 0;
      for (let i = 0; i <= r && i < n; i++) sum += from[at + i * dn];
      for (let i = 0; i < n; i++) {
        to[at + i * dn] = sum * k;
        if (i + r + 1 < n) sum += from[at + (i + r + 1) * dn];
        if (i - r >= 0) sum -= from[at + (i - r) * dn];
      }
    }
  };
  a = Float32Array.from(src);
  for (let i = 0; i < 2; i++) { line(a, b, w, h, 1, w); line(b, a, h, w, w, 1); }
  return a;
}

const alphaOf = (c) => { const d = ctx2d(c).getImageData(0, 0, c.width, c.height).data, o = new Float32Array(c.width * c.height); for (let i = 0; i < o.length; i++) o[i] = d[i * 4 + 3] / 255; return o; };

/** The picture's outline grown by [r], filled with white. */
export function plateOf(art, r) {
  const n = art.width, p = canvas(n), g = ctx2d(p);
  for (const [k, m] of [[1, 40], [0.55, 20]]) for (let i = 0; i < m; i++) g.drawImage(art, r * k * Math.cos(i / m * 6.2832), r * k * Math.sin(i / m * 6.2832));
  g.drawImage(art, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = "#fff"; g.fillRect(0, 0, n, n);
  // soft edges added up: steepen them again
  const d = g.getImageData(0, 0, n, n); for (let i = 3; i < d.data.length; i += 4) { const a = d.data[i]; d.data[i] = a < 90 ? 0 : a > 200 ? 255 : (a - 90) * 2.32; } g.putImageData(d, 0, 0);
  return p;
}

/** [art] is a square canvas; [puff] how far it swells (0.1 a print, 0.3 a cushion); [rim] the white edge in pixels. */
export function bake(art, { rim = 14, puff = 0.28, gloss = 0.8, plate = null } = {}) {
  const n = art.width, N = n * n, P = plate || plateOf(art, rim), pa = alphaOf(P), aa = alphaOf(art), ink = ctx2d(art).getImageData(0, 0, n, n).data;
  // how it swells: near the edge steep, in the middle broad
  const h = new Float32Array(N), s = n / 384;
  for (const [r, k] of [[3, 0.22], [8, 0.3], [18, 0.5], [40, 0.9]]) { const b = blur(aa, n, n, r * s); for (let i = 0; i < N; i++) h[i] += k * Math.max(0, b[i] * 2 - 1); }
  let top = 0.001; for (let i = 0; i < N; i++) { h[i] = Math.sqrt(h[i] * aa[i]); if (h[i] > top) top = h[i]; }
  const edge = blur(pa, n, n, 2.4 * s), cast = blur(aa, n, n, 5 * s), H = new Float32Array(N);
  for (let i = 0; i < N; i++) H[i] = h[i] / top * puff * n * 0.42 + Math.min(1, Math.max(0, edge[i] * 2 - 1)) * 5 * s;
  const soft = blur(H, n, n, 1.2 * s), out = canvas(n), nrm = canvas(n), og = ctx2d(out), ng = ctx2d(nrm), O = og.createImageData(n, n), M = ng.createImageData(n, n);
  const fall = Math.round(6 * s);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, q = i * 4;
    let nx = (soft[i - (x > 0)] - soft[i + (x < n - 1)]) / 2, ny = (soft[i + (y < n - 1 ? n : 0)] - soft[i - (y > 0 ? n : 0)]) / 2;
    const k = 1 / Math.hypot(nx, ny, 1), nz = k; nx *= k; ny *= k;
    M.data[q] = nx * 127 + 128; M.data[q + 1] = ny * 127 + 128; M.data[q + 2] = nz * 127 + 128; M.data[q + 3] = 255;
    if (!pa[i]) continue;
    const a = aa[i], lit = 0.60 + 0.62 * Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]), rx = 2 * nz * nx, ry = 2 * nz * ny, rz = 2 * nz * nz - 1;
    const sun = Math.max(0, rx * L[0] + ry * L[1] + rz * L[2]), sh = (sun ** 26 * 0.34 + sun ** 140 * 0.5 + Math.max(0, rx * 0.72 + ry * 0.56 + rz * 0.41) ** 30 * 0.13) * gloss;
    const shadow = x > fall && y > fall ? cast[i - fall - fall * n] : 0, white = 247 * (1 - 0.30 * shadow * (1 - a));
    for (let c = 0; c < 3; c++) { const base = ink[q + c] * a + white * (1 - a); O.data[q + c] = base * lit + 255 * sh * a + 60 * sh * (1 - a); }
    O.data[q + 3] = pa[i] * 255;
  }
  og.putImageData(O, 0, 0); ng.putImageData(M, 0, 0);
  return { tex: out, nrm, shade: shadeOf(out) };
}

/** A small picture of the outline, blurred a little (red) and a lot (green), with room round it. */
export function shadeOf(pic) {
  const n = 72, c = canvas(n), g = ctx2d(c), m = n / 1.5; g.drawImage(pic, (n - m) / 2, (n - m) / 2, m, m);
  const a = alphaOf(c), s = blur(a, n, n, 1), f = blur(a, n, n, 4), o = g.createImageData(n, n);
  for (let i = 0; i < a.length; i++) { o.data[i * 4] = s[i] * 255; o.data[i * 4 + 1] = f[i] * 255; o.data[i * 4 + 3] = 255; }
  g.putImageData(o, 0, 0);
  return c;
}

/** A word as fat letters, filling a square of [n]. */
export function wordArt(text, color, n = 384, room = 26) {
  const c = canvas(n), g = ctx2d(c), rows = split(text), font = (z) => `800 ${z}px Bricolage, "Arial Black", sans-serif`;
  let size = 200; g.font = font(size);
  const wide = Math.max(...rows.map((r) => g.measureText(r).width)), lh = 0.86;
  size = Math.min(size * (n - room * 2) / wide, (n - room * 2) / (rows.length * lh), 190);
  g.font = font(size); g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillStyle = color; g.strokeStyle = color; g.lineJoin = "round"; g.lineWidth = size * 0.05;
  rows.forEach((r, i) => { const y = n / 2 + (i - (rows.length - 1) / 2) * size * lh + size * 0.34; g.strokeText(r, n / 2, y); g.fillText(r, n / 2, y); });
  return c;
}
function split(t) {
  const w = t.trim().split(/\s+/); if (w.length === 1 || t.length < 7) return [t.trim() || " "];
  let best = [t], score = 1e9;
  for (let k = 1; k < w.length; k++) { const a = w.slice(0, k).join(" "), b = w.slice(k).join(" "), s = Math.max(a.length, b.length); if (s < score) { score = s; best = [a, b]; } }
  return best;
}

/** Small shapes that fly about, as tiny stickers. */
export function bit(kind, color, n = 96) {
  const c = canvas(n), g = ctx2d(c), m = n / 2; g.fillStyle = color; g.beginPath();
  if (kind === "heart") for (let i = 0; i <= 60; i++) { const t = i / 60 * 6.2832; g.lineTo(m + 16 * Math.sin(t) ** 3 * n / 46, m - (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * n / 46); }
  else if (kind === "star") for (let i = 0; i < 10; i++) { const r = (i % 2 ? 0.2 : 0.36) * n, t = i * 0.6283 - 1.5708; g.lineTo(m + r * Math.cos(t), m + r * Math.sin(t)); }
  else if (kind === "puff") { for (const [x, y, r] of [[-0.14, 0.04, 0.2], [0.13, 0.06, 0.19], [0, -0.1, 0.22]]) { g.moveTo(m + (x + r) * n, m + y * n); g.arc(m + x * n, m + y * n, r * n, 0, 7); } }
  else if (kind === "strip") g.roundRect(m - n * 0.3, m - n * 0.12, n * 0.6, n * 0.24, n * 0.07);
  else { g.font = `800 ${n * 0.8}px Bricolage, sans-serif`; g.textAlign = "center"; g.fillText(kind, m, m + n * 0.24); }
  g.fill();
  return bake(c, { rim: kind === "strip" || kind.length === 1 ? 0.01 : n * 0.05, puff: 0.3 });
}
