// The salon in 3D, drawn with plain WebGL 2: a wall of steel rods, the round lit mirror, and the logo cut out of black steel in front of it.
// Everything but the letters is worked out per pixel, so it stays sharp on every screen. No library, nothing to load.
import { logo } from './shapes.js';

export const R = 5.75;             // radius of the mirror, scene units
export const GLASS = -.62;         // how deep its glass lies behind the logo
const SIL = 512, SOFT = 256, SPAN = 11.6; // the picture of the logo's outline: its size, its soft copy, and how much of the scene it covers
export const HALOS = 4, WAVES = 3;

const COMMON = `#version 300 es
precision highp float;
const float R = 5.75, WALL = -1.5, GLASS = -.62;
uniform vec3 cam; uniform mat3 view; uniform vec4 mir; // mir: centre x, y in px, units per px, distance of the camera
uniform float arc, lit, power;
float film(float s) { s = max(s, 0.); s = (s * (2.51 * s + .03)) / (s * (2.43 * s + .59) + .14); return pow(clamp(s, 0., 1.), .4545); }
float within(float x, float a, float b, float s) { return smoothstep(a - s, a + s, x) * smoothstep(b + s, b - s, x); }
float bell(float x) { return exp(-x * x); }
// the ring lights up from the top, both ways
float drawn(vec2 q) { float a = abs(atan(q.x, q.y)) / 3.14159; return smoothstep(arc, arc - .05, a) * step(.001, arc); }
`;

const SCENE = COMMON + `
out vec4 o;
uniform vec2 size; uniform float dpr, sweep, near; uniform vec3 shift;
uniform vec4 box[${HALOS}], veil, lamp[2], wave[${WAVES}]; uniform vec2 glow[${HALOS}]; uniform vec3 touch; uniform float fade;
uniform sampler2D soft, sil;
const float ROD = .78;
float rods(vec2 p, vec2 P) {
  float u = mir.z, bend = 0., swell = 0.;
  // a press runs through the rods like a ring in water
  for (int i = 0; i < ${WAVES}; i++) if (wave[i].w > 0.) {
    vec2 d = (P - wave[i].xy) * u; float r = length(d), q = (r - wave[i].z * 15.) * .62, a = wave[i].w * exp(-q * q) * exp(-wave[i].z * 1.7);
    bend += d.x / (r + .4) * a * q * .8; swell += a * smoothstep(0., .8, r);
  }
  float f = fract((p.x + bend) / ROD) * 2. - 1., nx = f * .95, nz = sqrt(1. - nx * nx), w = min(.5, u / dpr / ROD * 2.);
  float seam = mix(.20, 1., smoothstep(1., .70 - w, abs(f))), v = 0.;
  // the ring of the mirror
  float L = length(p), d = max(L - R, 0.), to = -p.x / (L + 1e-4), g = (exp(-d * 1.05) * .40 + exp(-d * .30) * .13) * drawn(p) * power;
  vec2 e = abs(P - veil.xy) - veil.zw; float hush = 1. - .8 * smoothstep(fade, 0., length(max(e, 0.)));
  if (g > .0004) v += g * hush * (clamp(.30 + nz * .55 + nx * to * .75, 0., 1.6) + pow(max(0., 1. - abs(nx * sign(to) - .72) * 3.), 2.) * .30);
  // the light behind the cards of the page
  for (int i = 0; i < ${HALOS}; i++) if (glow[i].y > 0.) {
    vec2 c = P - box[i].xy, q = abs(c) - box[i].zw + glow[i].x; float s = (length(max(q, 0.)) + min(max(q.x, q.y), 0.) - glow[i].x) * u;
    float a = s < 0. ? exp(s * 1.5) * .53 : exp(-s * 1.05) * .40 + exp(-s * .30) * .13, h = max(q.x, 0.) / (length(max(q, 0.)) + 12.); h *= -sign(c.x) * h * (3. - 2. * h);
    v += glow[i].y * a * clamp(.30 + nz * .55 + nx * h * .75, 0., 1.6);
  }
  // two soft lamps, and one that follows the finger
  for (int i = 0; i < 3; i++) {
    vec4 l = i < 2 ? lamp[i] : vec4(touch.xy, 2.2, touch.z);
    if (l.w <= 0.) continue;
    vec3 k = vec3((l.x - P.x) * u, (P.y - l.y) * u, l.z); float q = dot(k, k); k *= inversesqrt(q);
    vec3 h = k + vec3(0., 0., 1.); float s = max(0., nx * h.x + nz * h.z) / length(h.xz);
    v += l.w * (max(0., nx * k.x + nz * k.z) * .5 + pow(s, 40.) * exp(-h.y * h.y * 6.) * 1.2) / (1. + q * .10);
  }
  return (.0042 + v + swell * (.06 + .42 * pow(nz, 8.))) * seam;
}
void main() {
  vec2 P = vec2(gl_FragCoord.x, size.y * dpr - gl_FragCoord.y) / dpr;
  vec3 ray = view * vec3((P.x - mir.x) * mir.z, (mir.y - P.y) * mir.z, -mir.w);
  vec2 back = cam.xy + ray.xy * ((WALL - cam.z) / ray.z), m = cam.xy + ray.xy * ((GLASS - cam.z) / ray.z);
  float L = length(m), e = mir.z / dpr * .75, side = L - R, ring = near > 0. ? drawn(m) * power : 0., v;
  if (near <= 0. || side > .34) v = rods(back, P);
  else {
    vec2 out2 = m / (L + 1e-4);
    // the glass: lit from its rim, brighter towards the upper left, with the logo and its shadow in it
    float rim = smoothstep(R - 1.7, R, L), s = m.x * .8 + m.y * .6;
    float body = .60 + .11 * exp(-dot(m - vec2(-2.6, 3.6), m - vec2(-2.6, 3.6)) * .035) - .07 * smoothstep(0., 14., length(m + vec2(-3., 4.)));
    v = mix(.010 + .06 * rim * ring, (body + .13 * rim) * mix(1., power, .35), lit);
    v += lit * .10 * (bell((s - sweep) * 1.1) + .5 * bell((s - sweep - 1.7) * 3.));
    v *= 1. - shift.z * texture(soft, (m - shift.xy) / ${SPAN.toFixed(1)} + .5).r;
    vec2 q2 = m - ray.xy / ray.z * (.15 - GLASS);
    v *= 1. - .30 * texture(sil, q2 / ${SPAN.toFixed(1)} + .5, 1.3).r;
    // the steel frame around it
    float c = (L - R - .19) / .15, z = sqrt(max(0., 1. - c * c)); vec3 q = vec3(out2 * c, z);
    float steel = .05 + .55 * pow(max(0., dot(q, vec3(-.36, .70, .61))), 5.) + .16 * pow(max(0., dot(q, vec3(.6, -.5, .62))), 4.) + ring * (1.1 * smoothstep(.2, -1., c) + .35 * smoothstep(.45, 1., c));
    v = mix(v, steel, smoothstep(R + .04 - e, R + .04 + e, L));
    if (side > .30) v = mix(v, rods(back, P), smoothstep(R + .34 - e * 1.5, R + .34, L));
    // the light itself
    v = mix(v, 5., drawn(m) * smoothstep(.055 + e, .055 - e, abs(side)));
  }
  // its glow in the air
  if (near > 0.) v += ring * (.42 * exp(-abs(side) * 5.) + .06 * exp(-abs(side) * 1.1));
  // a grain too fine to see keeps dark gradients free of steps
  o = vec4(vec3(film(v) + (fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.0671106, .0058372)))) - .5) / 255.), 1.);
}`;

const SOLID_V = `#version 300 es
layout(location = 0) in vec3 p; layout(location = 1) in vec3 nn; layout(location = 2) in float k;
uniform mat4 M; uniform mat3 N; uniform vec3 cam; uniform mat3 view; uniform vec4 mir; uniform vec2 size; uniform float flat2;
out vec3 w, m; out vec2 at; out float kk;
void main() {
  vec4 q = M * vec4(p, 1.); w = q.xyz; m = N * nn; kk = k; at = p.xy;
  if (flat2 > 0.) { gl_Position = vec4(q.xy * flat2, 0., 1.); return; }
  vec3 v = (w - cam) * view; float d = -v.z, f = mir.w / mir.z;
  gl_Position = vec4((mir.x * d + v.x * f) * 2. / size.x - d, d - (mir.y * d - v.y * f) * 2. / size.y, d * 1.0833 - mir.w * .5 * 1.25, d);
}`;
const SOLID = COMMON + `
in vec3 w, m; in vec2 at; in float kk; out vec4 o;
uniform vec2 turn; uniform float ink, stroke, under;
// what the polished edges mirror: soft lamps of a dark salon in front, the lit glass and its ring behind
float salon(vec3 r, float s) {
  float v = mix(.02, .09, r.y * .5 + .5);
  v += 5. * within(r.y, .52, .99, s + .05) * within(r.x, -.80, .30, s + .12);
  v += 3. * within(r.x, -1.1, -.70, s + .06) * within(r.y, -.30, .60, s + .14);
  v += 1.5 * within(r.x, .74, 1.1, s + .06) * within(r.y, -.65, .25, s + .14);
  return v + .7 * within(r.y, -1.1, -.80, s + .06) * within(r.x, -.1, .8, s + .14);
}
float hash(float x) { return fract(sin(x * 12.9898) * 43758.5453); }
// fine lines along the steel, as the grinding leaves them
float ground(vec2 q, float k) { float y = q.y * k, i = floor(y), f = fract(y); f = f * f * (3. - 2. * f); return mix(hash(i), hash(i + 1.), f) - .5; }
void main() {
  if (w.z < under) discard; // while the logo rises, what is still below the glass is not seen
  vec3 V = normalize(cam - w), n = normalize(m), r;
  float line = 0., face = 0.;
  if (kk >= -.001) { float i = floor(kk + .001), q = kk - i, a = clamp(stroke * 1.35 - i * .1, 0., 1.); if (q > a * 1.01 || stroke <= 0.) discard; line = 1.; }
  else face = clamp(-kk - 1., 0., 1.);
  float c = dot(n, V); if (c < .03) { n = normalize(n + V * (.03 - c)); c = .03; }
  r = reflect(-V, n);
  vec3 e = r; float a = turn.x, b = turn.y;
  e = vec3(cos(a) * e.x + sin(a) * e.z, e.y, cos(a) * e.z - sin(a) * e.x); e = vec3(e.x, cos(b) * e.y - sin(b) * e.z, cos(b) * e.z + sin(b) * e.y);
  float fine = .02 + .7 * length(fwidth(e)), front = smoothstep(-.25, .15, r.z), F = .16 + .84 * pow(1. - c, 5.), v = salon(e, fine) * front;
  if (r.z < .1) { // the mirror behind it
    vec2 q = w.xy + r.xy * min(9., (w.z - GLASS) / max(.03, -r.z)); float L = length(q), b = .385 + 1.5 * fwidth(L);
    v += (1. - front) * (lit * .62 * smoothstep(R + .2, R - .2, L) + drawn(q) * power * (2.31 / b * bell((L - R) / b) + .25 * exp(-abs(L - R) * .9)));
  }
  float edge = .006 + v * F * .52;
  // the ground face: one broad band of light lies across all letters and wanders when the mirror leans
  float wide = fwidth(at.y), hair = ground(at, 58.) * smoothstep(1., .3, wide * 58.) + .7 * ground(at + 7., 27.) * smoothstep(1., .3, wide * 27.);
  float band = e.x + w.x * .055 + w.y * .035, sheen = .050 * bell((band + .10) / .30) + .026 * bell((band - .62) / .22) + .020 * bell((band + .85) / .2);
  float flat_ = .0075 + sheen * (1. + .55 * hair) + .003 * hair;
  float base = mix(mix(edge, flat_, face), .90, max(line, 1. - ink));
  o = vec4(vec3(film(base)), 1.);
}`;
const FLAT = `#version 300 es
precision mediump float; uniform float shade; out vec4 o; void main() { o = vec4(shade); }`;
const FULL = `#version 300 es
out vec2 n; void main() { n = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(n, 0., 1.); }`;
const BLUR = `#version 300 es
precision highp float; in vec2 n; out vec4 o; uniform sampler2D soft; uniform vec2 d;
void main() { vec2 q = n * .5 + .5; float v = 0., s = 0.; for (int i = -7; i <= 7; i++) { float w = exp(-float(i * i) / 18.); v += texture(soft, q + d * float(i)).r * w; s += w; } o = vec4(v / s); }`;

/** Where a part stands: move, turn (z, y, x), stretch; jaw: a last turn of the part around the middle of its letter. */
function pose(l, jaw) {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(l.rx), Math.sin(l.rx), Math.cos(l.ry), Math.sin(l.ry), Math.cos(l.rz + jaw), Math.sin(l.rz + jaw)];
  const r = [cy * cz, cy * sz, -sy, sx * sy * cz - cx * sz, sx * sy * sz + cx * cz, sx * cy, cx * sy * cz + sx * sz, cx * sy * sz - sx * cz, cx * cy], s = [l.sx, l.sy, l.sz];
  const M = [0, 1, 2].flatMap(i => [r[i * 3] * s[i], r[i * 3 + 1] * s[i], r[i * 3 + 2] * s[i], 0]).concat(l.x, l.y, l.z, 1);
  return { M, N: r.map((v, i) => v / s[Math.floor(i / 3)]) };
}
/** The camera walks around the middle of the mirror: yaw and pitch in radians, far: its distance. */
export function eye(yaw, pitch, far) {
  const a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(pitch), d = Math.sin(pitch);
  const view = [a, 0, -b, -b * d, c, -a * d, b * c, d, a * c]; // right, up, back
  return { view, cam: [view[6] * far, view[7] * far, view[8] * far + GLASS] };
}

export const program = (gl, v, f) => {
  const p = gl.createProgram(), log = [];
  for (const [type, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); log.push(s); }
  gl.linkProgram(p);
  const at = {}, kind = {};
  /** Throws when the graphics chip refused it. Asked for late, so that several can be prepared at the same time. */
  p.check = () => {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('shader: ' + (gl.getProgramInfoLog(p) || '') + log.map(s => gl.getShaderInfoLog(s) || '').join(' '));
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const u = gl.getActiveUniform(p, i), name = u.name.replace('[0]', ''); kind[name] = u.type; at[name] = gl.getUniformLocation(p, u.name); }
  };
  /** Sets one value, whatever its size. */
  p.set = (name, x) => {
    const l = at[name];
    if (!l) return;
    const v = typeof x === 'number' ? [x] : x;
    switch (kind[name]) {
      case gl.FLOAT: return gl.uniform1fv(l, v);
      case gl.FLOAT_VEC2: return gl.uniform2fv(l, v);
      case gl.FLOAT_VEC3: return gl.uniform3fv(l, v);
      case gl.FLOAT_VEC4: return gl.uniform4fv(l, v);
      case gl.FLOAT_MAT3: return gl.uniformMatrix3fv(l, false, v);
      case gl.FLOAT_MAT4: return gl.uniformMatrix4fv(l, false, v);
      default: return gl.uniform1i(l, v[0]);
    }
  };
  return p;
};

/** canvas: gets the picture. data: the logo shapes. Throws when WebGL 2 is not there. */
export function room(canvas, data, o = {}) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, depth: true, powerPreference: 'high-performance', ...o });
  if (!gl) throw new Error('no WebGL 2');
  const scene = program(gl, FULL, SCENE), solid = program(gl, SOLID_V, SOLID), flat = program(gl, SOLID_V, FLAT), blur = program(gl, FULL, BLUR);
  [scene, solid, flat, blur].forEach(p => p.check());

  const L = logo(data), empty = gl.createVertexArray(), vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, L.v, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, L.idx, gl.STATIC_DRAW);
  [[0, 3, 0], [1, 3, 12], [2, 1, 24]].forEach(([i, size, from]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, 28, from); });

  // the logo's outline as a small picture: once sharp for its reflection in the glass, once soft for its shadow
  const [sil, softA, softB] = [SIL, SOFT, SOFT].map(px => {
    const tex = gl.createTexture(), fb = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, px, px, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    [[gl.TEXTURE_MIN_FILTER, px === SIL ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb, px };
  });
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const each = (s, p, f) => s.letters.forEach((l, i) => { if (l.show) L.letters[i].parts.forEach((part, k) => { const { M, N } = pose(l, L.letters[i].parts.length > 1 ? (k ? 1 : -1) * l.jaw * .21 : 0); p.set('M', M); f(l, N); gl.drawElements(gl.TRIANGLES, part.count, gl.UNSIGNED_SHORT, part.from * 2); }); });

  function outline(s) {
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sil.fb); gl.viewport(0, 0, SIL, SIL); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(flat); gl.bindVertexArray(vao); flat.set('flat2', 2 / SPAN);
    each(s, flat, l => flat.set('shade', l.shade ?? 1));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sil.tex); gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindVertexArray(empty); gl.useProgram(blur); blur.set('soft', 0); gl.viewport(0, 0, SOFT, SOFT);
    [[sil, softB, 1, 0], [softB, softA, 0, 1], [softA, softB, 2, 0], [softB, softA, 0, 2]].forEach(([a, b, x, y]) => { gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb); gl.bindTexture(gl.TEXTURE_2D, a.tex); blur.set('d', [x / SOFT, y / SOFT]); gl.drawArrays(gl.TRIANGLES, 0, 3); });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  return {
    gl, letters: L.letters,
    /**
     * One picture. w, h: css px. dpr: real pixels per css px. mirror: { x, y, r } px; far: distance of the camera; yaw, pitch: where it stands.
     * near: the mirror is in sight, otherwise only the wall is drawn. halos: [x, y, half w, half h, corner, light] behind the page's cards.
     */
    draw(s) {
      const W = Math.round(s.w * s.dpr), H = Math.round(s.h * s.dpr), { view, cam } = eye(s.yaw, s.pitch, s.far), pad = (list, n, one) => [...list, ...Array(n).fill(one)].slice(0, n).flat();
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      if (s.near && s.moved !== false) outline(s);
      const both = p => { gl.useProgram(p); p.set('cam', cam); p.set('view', view); p.set('mir', [s.mirror.x, s.mirror.y, R / s.mirror.r, s.far]); p.set('size', [s.w, s.h]); p.set('arc', s.arc); p.set('lit', s.lit); p.set('power', s.power); };
      gl.viewport(0, 0, W, H);
      both(scene); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(empty);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, sil.tex); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, softA.tex); scene.set('soft', 0); scene.set('sil', 1);
      scene.set('dpr', s.dpr); scene.set('near', s.near ? 1 : 0); scene.set('sweep', s.sweep); scene.set('shift', s.shift); scene.set('touch', s.touch); scene.set('veil', s.veil); scene.set('fade', Math.max(70, Math.min(s.w * .13, 190)));
      scene.set('box', pad(s.halos.map(b => b.slice(0, 4)), HALOS, [0, 0, 1, 1])); scene.set('glow', pad(s.halos.map(b => b.slice(4)), HALOS, [0, 0]));
      scene.set('lamp', pad(s.lamps, 2, [0, 0, 1, 0])); scene.set('wave', pad(s.waves, WAVES, [0, 0, 0, 0]));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!s.near) return;
      both(solid); gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); gl.bindVertexArray(vao);
      solid.set('turn', s.turn); solid.set('ink', 1); solid.set('flat2', 0);
      each(s, solid, (l, N) => { solid.set('N', N); solid.set('stroke', l.stroke); solid.set('under', l.under ?? -99); });
    }
  };
}
