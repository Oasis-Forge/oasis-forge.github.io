// Real people, filmed between 1894 and 1907 and cut out frame by frame: which picture to show when, and the strip it comes from.
import { canvas, shadeOf } from "./bake.js";

const COLS = 5, swing = (a, lo, hi) => { const n = hi - lo, k = Math.floor(a) % (2 * n); return lo + (k > n ? 2 * n - k : k); };
/** When the sneeze is over and out: one beat of the page's own tempo. */
export const CHOO = 0.533;
/** The picture for [a] seconds after the tap. */
export const PLAY = {
  laugh: (a) => Math.floor(a * 12 + 2) % 15,
  // he chews, or he thinks of something and cracks up
  hat: (a, said) => (said === "munch" ? swing(a * 12, 0, 8) : a < 0.5 ? 5 + Math.floor(a * 12) : a > 2.25 ? 9 : swing(a * 13, 10, 13)),
  sneeze: (a) => Math.floor(a < CHOO ? a / CHOO * 8 : a < CHOO + 0.16 ? 8 + (a - CHOO) / 0.16 * 3 : Math.min(18, 11 + (a - CHOO - 0.16) * 11)),
};

export class Film {
  constructor(img, gl, first = 0) { this.img = img; this.gl = gl; this.shades = []; this.w = img.naturalWidth / COLS; this.c = canvas(this.w); this.g = this.c.getContext("2d", { willReadFrequently: true }); this.put(first); this.tex = gl.texture(this.c); this.shade = gl.texture(this.dark(first)); }
  put(k) { this.at = k; this.g.clearRect(0, 0, this.w, this.w); this.g.drawImage(this.img, -(k % COLS) * this.w, -Math.floor(k / COLS) * this.w); }
  /** The shadow of picture [k], made once. */
  dark(k) { return this.shades[k] ||= shadeOf(this.c); }
  /** The same two textures, with picture [k] on them and its own shadow. */
  show(k) { if (k !== this.at) { this.put(k); this.gl.refresh(this.tex, this.c); this.gl.refresh(this.shade, this.dark(k)); } return this; }
}
