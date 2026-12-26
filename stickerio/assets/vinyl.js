// Draws soft vinyl stickers: a finished picture on a sheet that can peel, curl, ripple, tilt and cast a shadow. The pictures
// carry their own light; only what a bend or a tilt changes is worked out here.
const GRID = 20;

const PLACE = `
uniform vec2 uView, uAt, uScale, uTilt, uFall;
uniform float uHalf, uRot, uZ, uCurl;
uniform vec4 uRoll;
uniform vec3 uWob;
vec3 bend(vec2 q) {
  float z = uCurl * dot(q, q) * length(q) + uWob.x * sin(dot(q, vec2(cos(uWob.y), sin(uWob.y))) * 3.4 + uWob.z);
  vec2 c = vec2(cos(uRoll.x), sin(uRoll.x));
  float u = dot(q, c), v = dot(q, vec2(-c.y, c.x));
  float d = max(u - uRoll.y, 0.0), th = min(d / uRoll.z, uRoll.w), rest = d - th * uRoll.z;
  float u2 = min(u, uRoll.y) + uRoll.z * sin(th) + rest * cos(th);
  vec3 o = vec3(u2 * c.x - v * c.y, u2 * c.y + v * c.x, uRoll.z * (1.0 - cos(th)) + rest * sin(th) + z);
  o.xy *= uScale;
  float a = cos(uTilt.x), b = sin(uTilt.x);
  o.yz = vec2(o.y * a - o.z * b, o.y * b + o.z * a);
  a = cos(uTilt.y); b = sin(uTilt.y);
  o.xz = vec2(o.x * a - o.z * b, o.x * b + o.z * a);
  a = cos(uRot); b = sin(uRot);
  o.xy = vec2(o.x * a - o.y * b, o.x * b + o.y * a);
  return o;
}
vec4 onScreen(vec2 px, float depth) { return vec4(px.x / uView.x * 2.0 - 1.0, 1.0 - px.y / uView.y * 2.0, depth, 1.0); }
`;

const BODY_V = `#version 300 es
precision highp float;
layout(location = 0) in vec2 p;
out vec2 vUv; out vec3 vT, vB; out float vAhead;
${PLACE}
void main() {
  vec3 o = bend(p);
  vT = bend(p + vec2(0.04, 0.0)) - o;
  vB = bend(p + vec2(0.0, 0.04)) - o;
  vUv = p * 0.5 + 0.5;
  vAhead = dot(p, vec2(cos(uRoll.x), sin(uRoll.x))) - uRoll.y;
  gl_Position = onScreen(uAt + vec2(o.x, -o.y) * uHalf * (1.0 + (o.z + uZ) * 0.11), clamp(-o.z * 0.2, -0.99, 0.99));
}`;

const BODY_F = `#version 300 es
precision highp float;
in vec2 vUv; in vec3 vT, vB; in float vAhead;
uniform sampler2D uTex, uNrm;
uniform float uGloss, uAlpha, uFlash;
uniform vec4 uRoll;
out vec4 outColor;
const vec3 L = vec3(-0.608, 0.511, 0.608);
float panel(vec3 r, float az, float el, float wide, float high, float soft) {
  vec3 f = vec3(cos(el) * cos(az), cos(el) * sin(az), sin(el)), rt = vec3(-sin(az), cos(az), 0.0);
  vec3 up = vec3(-sin(el) * cos(az), -sin(el) * sin(az), cos(el));
  float d = max(dot(r, f), 0.02);
  return smoothstep(wide + soft, wide, abs(dot(r, rt) / d)) * smoothstep(high + soft, high, abs(dot(r, up) / d)) * smoothstep(0.05, 0.2, dot(r, f));
}
float shine(vec3 n) {
  vec3 r = vec3(2.0 * n.z * n.xy, 2.0 * n.z * n.z - 1.0);
  return panel(r, 2.234, 0.803, 0.42, 0.30, 0.16) * 0.5 + panel(r, 0.663, 0.419, 0.2, 0.55, 0.14) * 0.2 + pow(max(dot(r, L), 0.0), 26.0) * 0.35;
}
void main() {
  vec4 c = texture(uTex, vUv, -0.4);
  if (c.a < 0.012) discard;
  vec3 nm = texture(uNrm, vUv).xyz * 2.0 - 1.0;
  nm = normalize(vec3(nm.xy, max(nm.z, 0.08)));
  vec3 N = normalize(cross(vT, vB));
  vec3 col;
  if (N.z < 0.0) {
    float lit = 0.86 + 0.14 * max(dot(-N, L), 0.0);
    col = vec3(0.955, 0.935, 0.895) * lit;
  } else {
    vec3 n = normalize(normalize(vT) * nm.x + normalize(vB) * nm.y + N * nm.z);
    float now = 0.56 + 0.60 * max(dot(n, L), 0.0), rest = 0.56 + 0.60 * max(dot(nm, L), 0.0);
    col = c.rgb / c.a * max(now / rest, 0.74 + 0.26 * now / rest);
    col += uGloss * max(shine(n) - shine(nm) * 0.85, 0.0);
    if (uRoll.y < 1.4) col *= 1.0 - 0.22 * smoothstep(-0.34, 0.0, vAhead) * step(vAhead, 0.0);
  }
  col = mix(col, vec3(1.0), uFlash);
  outColor = vec4(min(col, 1.0) * c.a, c.a) * uAlpha;
}`;

const SHADE_V = `#version 300 es
precision highp float;
layout(location = 0) in vec2 p;
out vec2 vUv; out float vHigh;
${PLACE}
void main() {
  vec3 o = bend(p * 1.5);
  float h = max(o.z + uZ, 0.0); h = h < 0.45 ? h : 0.45 + (h - 0.45) * 0.35;
  vUv = p * 0.5 + 0.5;
  vHigh = h;
  gl_Position = onScreen(uAt + vec2(o.x, -o.y) * uHalf + uFall * uHalf * (0.055 + h * 0.42), 0.0);
}`;

const SHADE_F = `#version 300 es
precision highp float;
in vec2 vUv; in float vHigh;
uniform sampler2D uTex;
uniform float uAlpha, uDark;
out vec4 outColor;
void main() {
  vec2 s = texture(uTex, vUv).rg;
  float far = clamp(vHigh * 1.3, 0.0, 1.0);
  outColor = vec4(vec3(0.10, 0.075, 0.05), 1.0) * (mix(s.r, s.g, 0.35 + 0.65 * far) * mix(0.34, 0.17, far) * uDark * uAlpha);
  outColor.rgb *= outColor.a > 0.0 ? 1.0 : 0.0;
}`;

const ARC_V = `#version 300 es
precision highp float;
layout(location = 0) in vec2 p;
uniform vec2 uView, uAt; uniform float uHalf, uRot;
out vec2 vP;
void main() {
  vP = p * 2.2;
  vec2 q = vec2(p.x * cos(uRot) - p.y * sin(uRot), p.x * sin(uRot) + p.y * cos(uRot)) * 2.2 * uHalf;
  vec2 px = uAt + vec2(q.x, -q.y);
  gl_Position = vec4(px.x / uView.x * 2.0 - 1.0, 1.0 - px.y / uView.y * 2.0, 0.0, 1.0);
}`;

// three round-ended strips on each side, thrown outwards one after another
const ARC_F = `#version 300 es
precision highp float;
in vec2 vP;
uniform float uT, uHalf; uniform vec3 uColor;
out vec4 outColor;
vec3 strip(vec2 q, float r, float a, float w) {
  float t = clamp(atan(q.y, q.x), -a, a);
  vec2 d = (q - r * vec2(cos(t), sin(t))) / w;
  return vec3(d, length(d));
}
void main() {
  vec2 q = vec2(abs(vP.x), vP.y);
  float s = vP.x < 0.0 ? -1.0 : 1.0, px = 1.0 / uHalf;
  vec4 o = vec4(0.0);
  for (int i = 0; i < 3; i++) {
    float k = float(i), t = clamp((uT - k * 0.09) / 0.72, 0.0, 1.0);
    if (t <= 0.0 || t >= 1.0) continue;
    float out1 = 1.0 - pow(1.0 - min(t * 2.6, 1.0), 3.0), gone = 1.0 - smoothstep(0.62, 1.0, t);
    float r = 0.86 + k * 0.235 + 0.12 * out1 + 0.05 * t, a = (0.34 + 0.07 * k) * out1, w = 0.054 * gone * out1 + 0.0001;
    vec3 h = strip(q - vec2(0.05 * s, -0.075), r, a, w);
    float sh = smoothstep(1.9, 0.5, h.z) * 0.20 * gone;
    o = vec4(0.0, 0.0, 0.0, sh) + o * (1.0 - sh);
    vec3 d = strip(q, r, a, w);
    float e = clamp((1.0 - d.z) * w / px + 0.5, 0.0, 1.0);
    vec3 n = vec3(d.x * s, d.y, sqrt(max(1.0 - d.z * d.z, 0.0)));
    float lit = 0.66 + 0.5 * max(dot(n, vec3(-0.608, 0.511, 0.608)), 0.0);
    float sp = smoothstep(0.86, 0.97, dot(n, normalize(vec3(-0.45, 0.42, 0.79))));
    o = vec4((uColor * lit + sp * 0.4) * e, e) + o * (1.0 - e);
  }
  outColor = o;
}`;

const REST = { x: 0, y: 0, half: 50, rot: 0, z: 0, sx: 1, sy: 1, tx: 0, ty: 0, curl: 0, dir: 0, front: 9, r: 0.3, max: 2.4, wob: 0, wdir: 0, wph: 0, gloss: 0.7, alpha: 1, flash: 0 };

export class Vinyl {
  constructor(canvas, dark = 1) {
    const gl = this.gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, depth: true, powerPreference: "low-power" });
    if (!gl) throw new Error("no webgl2");
    this.canvas = canvas; this.dark = dark; this.w = this.h = 0;
    this.body = this.program(BODY_V, BODY_F); this.shade = this.program(SHADE_V, SHADE_F); this.arc = this.program(ARC_V, ARC_F);
    this.grid = this.mesh(GRID); this.quad = this.mesh(1);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL);
    this.flat = this.texture(new ImageData(new Uint8ClampedArray([128, 128, 255, 255]), 1, 1), false);
  }
  program(v, f) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "program");
    const u = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  }
  mesh(n) {
    const gl = this.gl, v = [], f = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) v.push(i / n * 2 - 1, j / n * 2 - 1);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; f.push(a, a + 1, b, b, a + 1, b + 1); }
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(f), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, n: f.length };
  }
  texture(source, premultiply = true) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    for (const [k, x] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
    gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  }
  /** The same texture with a new picture on it, for stickers that move. */
  refresh(t, source) {
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source); gl.generateMipmap(gl.TEXTURE_2D);
  }
  drop(...list) { for (const t of list) if (t) this.gl.deleteTexture(t); }
  size(w, h) {
    const d = Math.min(window.devicePixelRatio || 1, 2);
    if (this.w === w && this.h === h && this.d === d) return;
    this.w = w; this.h = h; this.d = d;
    this.canvas.width = Math.round(w * d); this.canvas.height = Math.round(h * d);
  }
  clear() { const gl = this.gl; gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); }
  place(u, s) {
    const gl = this.gl;
    gl.uniform2f(u.uView, this.w, this.h); gl.uniform2f(u.uAt, s.x, s.y); gl.uniform1f(u.uHalf, s.half); gl.uniform1f(u.uRot, -s.rot);
    gl.uniform2f(u.uScale, s.sx, s.sy); gl.uniform2f(u.uTilt, s.tx, s.ty); gl.uniform1f(u.uZ, s.z); gl.uniform1f(u.uCurl, s.curl);
    gl.uniform4f(u.uRoll, s.dir, s.front, s.r, s.max); gl.uniform3f(u.uWob, s.wob, s.wdir, s.wph); gl.uniform1f(u.uAlpha, s.alpha);
  }
  /** One sticker: its shadow, then itself. [look] is {tex, nrm, shade}; what [pose] leaves out is at rest. */
  sticker(look, pose, small = false) {
    const gl = this.gl, s = { ...REST, ...pose }, m = small ? this.quad : this.grid;
    gl.bindVertexArray(m.vao);
    if (look.shade) {
      const { p, u } = this.shade; gl.useProgram(p); this.place(u, s);
      gl.uniform2f(u.uFall, 0.62, 0.70); gl.uniform1f(u.uDark, this.dark); gl.uniform1i(u.uTex, 0);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, look.shade);
      gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
    }
    const { p, u } = this.body, bent = s.front < 1.5; gl.useProgram(p); this.place(u, s);
    gl.uniform1f(u.uGloss, s.gloss); gl.uniform1f(u.uFlash, s.flash); gl.uniform1i(u.uTex, 0); gl.uniform1i(u.uNrm, 1);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, look.nrm || this.flat);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, look.tex);
    if (bent) { gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); }
    gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
    if (bent) gl.disable(gl.DEPTH_TEST);
  }
  /** The sound leaving a sticker; [t] runs from 0 to 1. */
  arcs(x, y, half, rot, t, color) {
    const gl = this.gl, { p, u } = this.arc; gl.useProgram(p); gl.bindVertexArray(this.quad.vao);
    gl.uniform2f(u.uView, this.w, this.h); gl.uniform2f(u.uAt, x, y); gl.uniform1f(u.uHalf, half); gl.uniform1f(u.uRot, -rot); gl.uniform1f(u.uT, t); gl.uniform3fv(u.uColor, color);
    gl.drawElements(gl.TRIANGLES, this.quad.n, gl.UNSIGNED_SHORT, 0);
  }
}
