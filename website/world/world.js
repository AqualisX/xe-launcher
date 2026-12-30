// The app's own 3D world in the browser: the island, the planets your games are, and the meteor that
// burns while the game loads. A small WebGL 1 program; the shapes, light and block pictures come from
// the app (WebWorld.kt in xenion-launcher writes them) and nothing in them is Minecraft's.
import * as GL from "./shaders.js";

// ---------------------------------------------------------------- 4x4 matrices, by column like OpenGL

const RAD = Math.PI / 180;
const unit = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const move = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
const scale = k => [k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, 0, 0, 0, 1];
const rotX = d => { const c = Math.cos(d * RAD), s = Math.sin(d * RAD); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };
const rotY = d => { const c = Math.cos(d * RAD), s = Math.sin(d * RAD); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; };
const rotZ = d => { const c = Math.cos(d * RAD), s = Math.sin(d * RAD); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
function times(...ms) {
  let a = ms[0];
  for (let i = 1; i < ms.length; i++) {
    const b = ms[i], r = new Array(16);
    for (let c = 0; c < 4; c++) for (let q = 0; q < 4; q++) r[c * 4 + q] = a[q] * b[c * 4] + a[4 + q] * b[c * 4 + 1] + a[8 + q] * b[c * 4 + 2] + a[12 + q] * b[c * 4 + 3];
    a = r;
  }
  return a;
}
const at = (m, x, y, z, w = 1) => [0, 1, 2, 3].map(q => m[q] * x + m[4 + q] * y + m[8 + q] * z + m[12 + q] * w);
const mix = (a, b, k) => a + (b - a) * k;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const norm = v => { const n = Math.hypot(...v); return v.map(x => x / n); };

// ---------------------------------------------------------------- light (Skies.kt)

const L = (sun, sunC, above, below, zenith, horizon, cloud, cloudS, lamps, stars) => ({ sun: norm(sun), sunC, above, below, zenith, horizon, cloud, cloudS, lamps, stars });
export const SKIES = {
  morning: L([-0.72, 0.46, 0.42], [2.25, 1.66, 1.02], [0.40, 0.51, 0.70], [0.28, 0.25, 0.20], [0.17, 0.38, 0.72], [0.93, 0.74, 0.56], [1.25, 1.05, 0.86], [0.52, 0.58, 0.74], 0.5, 0),
  day: L([-0.45, 0.85, 0.42], [1.95, 1.77, 1.42], [0.38, 0.52, 0.76], [0.26, 0.27, 0.22], [0.10, 0.32, 0.78], [0.52, 0.74, 0.96], [1.25, 1.24, 1.2], [0.58, 0.68, 0.86], 0.35, 0),
  sunset: L([0.80, 0.34, 0.06], [2.55, 1.12, 0.52], [0.30, 0.27, 0.44], [0.24, 0.14, 0.13], [0.055, 0.055, 0.17], [0.86, 0.28, 0.13], [1.15, 0.46, 0.26], [0.13, 0.085, 0.19], 1.5, 0.35),
  night: L([-0.55, 0.62, 0.30], [0.46, 0.60, 0.98], [0.085, 0.115, 0.23], [0.045, 0.05, 0.085], [0.006, 0.010, 0.032], [0.035, 0.060, 0.135], [0.15, 0.19, 0.32], [0.025, 0.035, 0.075], 2.3, 1),
  // the sunset a little later, gone red: the site's own evening, with the sunset's shadows
  ember: L([0.80, 0.34, 0.06], [1.80, 0.46, 0.20], [0.17, 0.115, 0.17], [0.16, 0.06, 0.055], [0.010, 0.005, 0.012], [0.33, 0.028, 0.022], [0.60, 0.115, 0.07], [0.040, 0.012, 0.020], 2.1, 0.8),
};
const SPACE = L([-0.62, 0.36, 0.70], [2.2, 2.0, 1.8], [0.12, 0.13, 0.20], [0.05, 0.03, 0.05], [0.0015, 0.0018, 0.005], [0.006, 0.004, 0.012], [0.05, 0.02, 0.04], [0.01, 0.005, 0.01], 2.2, 1);
function between(a, b, k) {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const o = {};
  for (const n in a) o[n] = Array.isArray(a[n]) ? a[n].map((x, i) => mix(x, b[n][i], k)) : mix(a[n], b[n], k);
  o.sun = norm(o.sun);
  return o;
}

// ---------------------------------------------------------------- the camera (LobbyCamera.kt)

const FOV = 38, NEAR = 12, FAR = 9000, HEIGHT = 2600;
export const FEET = [8, 16, 8];
/** Looking at (x, y, z) from [dist] away, turned [yaw] and [pitch] down; [sx, sy] moves the whole picture. */
export const shot = (x, y, z, yaw, pitch, dist, sx = 0, sy = 0) => ({ x, y, z, yaw, pitch, dist, sx, sy });
export const you = (up, yaw, pitch, dist, sx, sy) => shot(FEET[0], FEET[1] + up, FEET[2], yaw, pitch, dist, sx, sy);
export const PLANETS = ["green", "ember", "frost"];
const place = i => [i * 235, HEIGHT + i * 62, i * -520];
export const planet = (i, sx, sy, dist = 500) => shot(...place(i), 0, 7, dist, sx, sy);
export const fleet = (sx, sy, dist = 1300) => { const a = place(0), b = place(2); return shot(...a.map((v, i) => mix(v, b[i], 0.25)), -18, 10, dist, sx, sy); };
const ROCK = [300, HEIGHT + 2600, 1700];
export const rock = (sx, sy, dist = 640) => shot(...ROCK, 24, 5, dist, sx, sy);

export const ease = p => { const x = clamp(p); return x * x * x * (x * (x * 6 - 15) + 10); };
/** Part of the way from [a] to [b]: the distance moves in even steps, and a longer hop draws back on the way. */
export function fly(a, b, e) {
  if (e <= 0) return a;
  if (e >= 1) return b;
  const o = {};
  for (const n in a) o[n] = mix(a[n], b[n], e);
  o.dist = Math.exp(mix(Math.log(a.dist), Math.log(b.dist), e)) + clamp(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) - 60, 0, 700) * 0.24 * Math.sin(Math.PI * e);
  return o;
}
const viewOf = s => times(move(0, 0, -s.dist), rotX(s.pitch), rotY(s.yaw), move(-s.x, -s.y, -s.z));
const unturn = s => times(rotY(-s.yaw), rotX(-s.pitch));
function lensOf(s, aspect) {
  const f = 1 / Math.tan(FOV * RAD / 2);
  return times(move(s.sx, s.sy, 0), [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (FAR + NEAR) / (NEAR - FAR), -1, 0, 0, 2 * FAR * NEAR / (NEAR - FAR), 0]);
}

// ---------------------------------------------------------------- you (SkinModel.kt, Pose.kt, Idle.kt)

const PARTS = (slim => [
  // pivot, box corner, size, picture place, and that of the layer over it, which is a little larger
  { name: "head", p: [0, 24, 0], b: [-4, 24, -4, 8, 8, 8], u: [0, 0], o: [32, 0], g: 0.5 },
  { name: "body", p: [0, 24, 0], b: [-4, 12, -2, 8, 12, 4], u: [16, 16], o: [16, 32], g: 0.25 },
  { name: "armR", p: [-5.5, 22.5, 0], b: [slim ? -7 : -8, 12, -2, slim ? 3 : 4, 12, 4], u: [40, 16], o: [40, 32], g: 0.25 },
  { name: "armL", p: [5.5, 22.5, 0], b: [4, 12, -2, slim ? 3 : 4, 12, 4], u: [32, 48], o: [48, 48], g: 0.25 },
  { name: "legR", p: [-2, 12, 0], b: [-4, 0, -2, 4, 12, 4], u: [0, 16], o: [0, 32], g: 0.25 },
  { name: "legL", p: [2, 12, 0], b: [0, 0, -2, 4, 12, 4], u: [16, 48], o: [0, 48], g: 0.25 },
])(true);

function box([x, y, z, w, h, d], [u, v], g, out) {
  const x0 = x - g, x1 = x + w + g, y0 = y - g, y1 = y + h + g, z0 = z - g, z1 = z + d + g, i = 0.02;
  const side = (n, c, ru, rv, rw, rh) => {
    const t = [[ru + i, rv + i], [ru + rw - i, rv + i], [ru + rw - i, rv + rh - i], [ru + i, rv + rh - i]];
    for (const k of [0, 1, 2, 0, 2, 3]) out.push(...c[k], t[k][0] / 64, t[k][1] / 64, n);
  };
  side(1, [[x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1]], u + d, v + d, w, h);
  side(2, [[x1, y1, z0], [x0, y1, z0], [x0, y0, z0], [x1, y0, z0]], u + d + w + d, v + d, w, h);
  side(3, [[x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0]], u, v + d, d, h);
  side(4, [[x1, y1, z1], [x1, y1, z0], [x1, y0, z0], [x1, y0, z1]], u + d + w, v + d, d, h);
  side(5, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], u + d, v, w, d);
  side(6, [[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]], u + d + w, v, w, d);
}

const dice = (n, seed) => { const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453; return x - Math.floor(x); };
const soft = x => { const c = clamp(x); return c * c * (3 - 2 * c); };
const drift = (x, seed) => { const n = Math.floor(x), f = x - n; return mix(dice(n, seed) * 2 - 1, dice(n + 1, seed) * 2 - 1, f * f * f * (f * (f * 6 - 15) + 10)); };
/** Keeps still, then eases to the next value: a new one about every [each] seconds, moving for [over]. */
function held(t, each, over, seed, value) {
  const begin = n => n * each + dice(n, 40 + seed) * each * 0.45;
  let n = Math.floor(t / each);
  if (t < begin(n)) n--;
  return mix(value(n - 1), value(n), soft((t - begin(n)) / over));
}
const weight = t => held(t, 7.3, 1.7, 2, n => (n % 2 === 0 ? 1 : -1) * (0.45 + 0.55 * dice(n, 21)));
const look = (t, over, axis) => held(t, 3.4, over, 5, n => {
  const away = dice(n, 31) > 0.52, v = dice(n, 32 + axis) * 2 - 1;
  return axis ? v * (away ? 5 : 2) : away ? (v < 0 ? -1 : 1) * (11 + 11 * Math.abs(v)) : v * 4;
});
/** Standing like a person: breathing, moving the weight from leg to leg, looking about. */
function pose(t, still) {
  if (still) return { root: [0, 0], head: [5, 0, 0], body: [0, 0, 0], armR: [1, -43, -5], armL: [1, 43, 5], legR: [0, -24.5, -1], legL: [0, 24.5, 1] };
  const a = t * 2 * Math.PI / 3.9, breath = Math.sin(a + 0.45 * Math.sin(a)) * (1 + 0.25 * drift(t * 0.11, 3));
  const side = weight(t), over = side * 0.75, yaw = look(t - 0.35, 1.5, 0) * 0.16 + 1.6 * drift(t * 0.13, 4), leg = -Math.asin(over / 12) / RAD;
  return {
    root: [over, yaw],
    head: [5 + look(t, 0.9, 1) - 0.8 * breath + 0.7 * drift(t * 0.5, 7), look(t, 0.9, 0) + 0.9 * drift(t * 0.4, 8), -1.5 * side + 1.1 * drift(t * 0.21, 9)],
    body: [0.55 * breath + 0.5 * drift(t * 0.19, 10), 0, 1.3 * side],
    armR: [1 + 2.6 * drift(t * 0.33, 11) + 1.2 * weight(t - 0.3), -43, -6 - 1.3 * breath - 1.4 * weight(t - 0.25)],
    armL: [1 + 2.6 * drift(t * 0.30, 12) - 1.2 * weight(t - 0.3), 43, 6 + 1.3 * breath - 1.4 * weight(t - 0.25)],
    legR: [0.9 * drift(t * 0.17, 13), -24.5 - yaw, -1 + leg],
    legL: [0.9 * drift(t * 0.15, 14), 24.5 - yaw, 1 + leg],
  };
}

// ---------------------------------------------------------------- the files

/** A file the app wrote: a list of what is in it, then the data. */
async function open(name) {
  const r = await fetch(new URL(name + ".bin", import.meta.url));
  if (!r.ok) throw new Error(name + " " + r.status);
  const b = await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  const n = new DataView(b).getUint32(0, true), list = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
  for (const k in list) list[k].data = new Uint8Array(b, 4 + n + list[k].at, list[k].n);
  return list;
}
const picture = url => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });

export const able = () => {
  if (typeof DecompressionStream === "undefined") return false;
  try { return !!document.createElement("canvas").getContext("webgl"); } catch (e) { return false; }
};

/**
 * Starts the world on [canvas]. [aim](seconds, since last) says where the camera is each frame.
 * The answer has: sky(name), glance (-1..1, where the head turns), pick (which planet stands out),
 * run(on), and draw() for one picture.
 */
export async function start(canvas, { aim, skin, first = "ember", still = false, meta }) {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: true, powerPreference: "high-performance", failIfMajorPerformanceCaveat: false });
  if (!gl) throw new Error("no webgl");
  // what is needed for the first picture; space comes after it
  const [near, info, face] = await Promise.all([open("sunset"), fetch(meta).then(r => r.json()), picture(skin)]);

  // ---- programs
  function program(vs, fs) {
    const id = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(id, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
    }
    gl.linkProgram(id);
    const p = { id, u: {}, a: {} };
    for (let i = 0, n = gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const v = gl.getActiveUniform(id, i); p.u[v.name] = [gl.getUniformLocation(id, v.name), v.type]; }
    for (let i = 0, n = gl.getProgramParameter(id, gl.ACTIVE_ATTRIBUTES) || 0; i < n; i++) { const v = gl.getActiveAttrib(id, i); p.a[v.name] = gl.getAttribLocation(id, v.name); }
    return p;
  }
  function put(p, values) {
    for (const n in values) {
      const u = p.u[n]; if (!u) continue;
      const v = values[n], [l, t] = u;
      if (t === gl.FLOAT) gl.uniform1f(l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else if (t === gl.FLOAT_VEC4) gl.uniform4fv(l, v);
      else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_MAT4) gl.uniformMatrix4fv(l, false, v); else gl.uniform1i(l, v);
    }
  }
  const whole = program(GL.WORLD_VERTEX, GL.BLOCKS.replace("HOLES", "")), holes = program(GL.WORLD_VERTEX, GL.BLOCKS.replace("HOLES", "if (c.a < 0.5) discard;"));
  const water = program(GL.WORLD_VERTEX, GL.WATER_FRAGMENT), heaven = program(GL.SKY_VERTEX, GL.SKY_FRAGMENT), bits = program(GL.BIT_VERTEX, GL.BIT_FRAGMENT), body = program(GL.YOU_VERTEX, GL.YOU_FRAGMENT);

  // ---- textures and shapes
  function texture(min, mag, wrap, fill) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    fill(); return t;
  }
  const raw = (level, format, p) => gl.texImage2D(gl.TEXTURE_2D, level, format, p.w, p.h, 0, format, gl.UNSIGNED_BYTE, p.data);
  const lightMap = p => ({ t: texture(gl.LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE, () => raw(0, gl.RGB, p)), h: p.h });
  const blocks = (f, n) => texture(gl.NEAREST_MIPMAP_LINEAR, gl.NEAREST, gl.CLAMP_TO_EDGE, () => { for (let k = 0; f[n + k]; k++) raw(k, gl.RGBA, f[n + k]); });
  const buffer = d => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; };
  const shape = (f, n) => ({ b: buffer(f[n].data), sides: f[n].sides, whole: f[n].whole });

  // two triangles for every four corners
  const order = gl.createBuffer(); {
    const most = 5600, o = new Uint16Array(most * 6);
    for (let q = 0; q < most; q++) o.set([0, 1, 2, 0, 2, 3].map(k => q * 4 + k), q * 6);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, o, gl.STATIC_DRAW);
  }
  const island = shape(near, "island"), pond = shape(near, "pond"), atlas = blocks(near, "blocks");
  const noise = texture(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.REPEAT, () => { raw(0, gl.LUMINANCE, near.noise); gl.generateMipmap(gl.TEXTURE_2D); });
  const lit = { sunset: { solid: lightMap(near.light), water: lightMap(near.water) } }; lit.ember = lit.sunset;
  const quad = buffer(new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]));
  const suit = texture(gl.NEAREST, gl.NEAREST, gl.CLAMP_TO_EDGE, () => { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, face); });
  const model = (() => { const d = []; for (const p of PARTS) { p.from = d.length / 6; box(p.b, p.u, 0, d); box(p.b, p.o, p.g, d); p.count = d.length / 6 - p.from; } return buffer(new Float32Array(d)); })();
  const bitData = new Float32Array(420 * 6 * 12), bitBuffer = gl.createBuffer(); let bitCount = 0;
  gl.bindBuffer(gl.ARRAY_BUFFER, bitBuffer); gl.bufferData(gl.ARRAY_BUFFER, bitData.byteLength, gl.DYNAMIC_DRAW);

  let sky = first, from = SKIES[first], to = from, turned = -9, map = lit[first], far = null;
  const farther = open("space").then(f => {
    far = {}; far.rockBlocks = atlas;
    const own = { green: blocks(f, "green-blocks"), ember: atlas, frost: blocks(f, "frost-blocks") };
    for (const n of PLANETS) far[n] = { shape: shape(f, n), light: lightMap(f[n + "-light"]), blocks: own[n] };
    far.rock = { shape: shape(f, "meteor"), light: lightMap(f["meteor-light"]), blocks: atlas };
  });

  // ---- one frame
  let time = 0, space = 0, light = from, lens, view, cam, now, aspect = 1, glanced = 0, heat = 0.45;
  const me = { glance: 0, pick: 0 };

  function begin(p, l, baked) {
    gl.useProgram(p.id);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, l.t); gl.activeTexture(gl.TEXTURE0);
    put(p, {
      uTiles: 8, uLightSize: [1024, l.h], uTex: 0, uLightMap: 1, uProj: lens, uView: view, uBall: [0, 0, 0, 0], uEmit: [0, 0, 0], uTime: time, uGrow: 1, uBuilt: 1, uBaked: baked ? 1 : 0, uGlow: 1,
      uSun: light.sun, uSunC: light.sunC, uAbove: light.above, uBelow: light.below, uLamps: light.lamps,
      uFogStart: space > 0.5 ? 4000 : Math.max(330, now.dist * 1.05), uFogEnd: space > 0.5 ? 9000 : Math.max(1100, now.dist * 3), uFog: light.horizon,
      uPlayer: [...FEET, baked ? 1 : 0],
    });
  }
  function corners(p, s, model, first, count) {
    put(p, { uModel: model });
    gl.bindBuffer(gl.ARRAY_BUFFER, s.b); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
    const on = (n, size, type, round, off) => { const l = p.a[n]; if (l === undefined) return; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, type, round, 16, off); };
    on("aPos", 3, gl.SHORT, false, 0); on("aUv", 2, gl.UNSIGNED_SHORT, true, 6); on("aLight", 2, gl.UNSIGNED_SHORT, true, 10); on("aFace", 1, gl.UNSIGNED_BYTE, false, 14); on("aSway", 1, gl.UNSIGNED_BYTE, false, 15);
    gl.drawElements(gl.TRIANGLES, count * 6, gl.UNSIGNED_SHORT, first * 12);
    for (const n in p.a) gl.disableVertexAttribArray(p.a[n]);
  }
  function draw(s, l, pictures, model, baked, more) {
    if (s.whole) {
      begin(whole, l, baked); if (more) put(whole, more); gl.bindTexture(gl.TEXTURE_2D, pictures);
      gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(gl.CW);
      corners(whole, s, model, 0, s.whole); gl.disable(gl.CULL_FACE);
    }
    if (s.sides > s.whole) { begin(holes, l, baked); if (more) put(holes, more); gl.bindTexture(gl.TEXTURE_2D, pictures); corners(holes, s, model, s.whole, s.sides - s.whole); }
  }

  function drawYou(t) {
    const p = pose(t, still), m = view, turn = (x, y, z) => at(m, x, y, z, 0).slice(0, 3);
    // you always face the camera, a little to the side
    const base = times(view, move(...FEET), rotY(-now.yaw), rotY(18), rotY(p.root[1]), move(p.root[0], 0, 0));
    p.head[0] += 4 * Math.abs(glanced); p.head[1] = p.head[1] * (1 - 0.7 * Math.abs(glanced)) + 38 * glanced;
    gl.useProgram(body.id); gl.bindTexture(gl.TEXTURE_2D, suit); gl.bindBuffer(gl.ARRAY_BUFFER, model);
    put(body, { uTex: 0, uSun: turn(...light.sun), uUp: turn(0, 1, 0), uSunC: light.sunC, uAbove: light.above, uBelow: light.below });
    [["aPos", 3, 0], ["aUv", 2, 12], ["aSide", 1, 20]].forEach(([n, size, off]) => { const l = body.a[n]; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 24, off); });
    for (const q of PARTS) {
      const r = p[q.name], a = times(base, move(...q.p), rotY(r[1]), rotX(r[0]), rotZ(r[2]), move(...q.p.map(v => -v)));
      put(body, { uTurn: a, uMvp: times(lens, a) }); gl.drawArrays(gl.TRIANGLES, q.from, q.count);
    }
    for (const n in body.a) gl.disableVertexAttribArray(body.a[n]);
  }

  // ---- the meteor (Meteor.kt)
  const R = unturn(rock(0, 0)), way = (x, y, z) => at(R, ...norm([x, y, z]), 0).slice(0, 3);
  const WAY = way(-0.80, -0.46, 0.36), SIDE = way(0.50, -0.866, 0), FIRE = way(-0.62, -0.10, 0.78);
  const OVER = [WAY[1] * SIDE[2] - WAY[2] * SIDE[1], WAY[2] * SIDE[0] - WAY[0] * SIDE[2], WAY[0] * SIDE[1] - WAY[1] * SIDE[0]];
  const SMALL = 0.62 * 0.94, EDGE = 160 * SMALL;
  const PIECES = [[205, 74, 0.08, 0.15], [290, 118, 0.52, 0.10], [150, 128, 0.30, 0.075], [380, 50, 0.78, 0.12], [110, 140, 0.70, 0.06]];
  const behind = (back, r, a) => { const s = r * Math.cos(a * 2 * Math.PI), o = r * Math.sin(a * 2 * Math.PI); return ROCK.map((v, i) => v - WAY[i] * back + SIDE[i] * s + OVER[i] * o); };
  function drawRock() {
    const d = far.rock, fire = 0.8 + 0.5 * heat, sin = Math.sin;
    const more = { uSun: FIRE, uSunC: [2.9 * fire, 1.35 * fire, 0.66 * fire], uBelow: [0.62 * fire, 0.15 * fire, 0.06 * fire], uAbove: [0.20, 0.19, 0.30], uGlow: 1.1 + 1.7 * heat + 0.25 * sin(time * 5.3) * sin(time * 2.1) };
    const one = (p, size, m) => draw(d.shape, d.light, d.blocks, times(move(...p), m, scale(SMALL * size), move(-8, -8, -8)), false, { ...more, uBall: [...p, 0.55] });
    const bob = sin(time * 0.9);
    one([ROCK[0], ROCK[1] + 5 * bob, ROCK[2]], 1, times(rotZ(24 + 4 * bob), rotX(time * 31 + 20), rotY(time * 17 + 40)));
    PIECES.forEach((p, i) => one(behind(p[0] + 26 * sin(time * 0.6 + i * 2.1), p[1] + 6 * sin(time * 0.8 + i), p[2] + 0.02 * sin(time * 0.35 + i * 1.7)), p[3], times(rotX(time * (50 + 17 * i)), rotZ(time * (34 + 11 * i) + i * 50))));
  }
  function burn() {
    const sin = Math.sin, hot = 0.55 + 0.6 * heat, flicker = still ? 1 : 1 + 0.05 * sin(time * 9.1) + 0.04 * sin(time * 14.7 + 1), long = 0.7 + 0.5 * heat;
    for (let k = 13; k >= 0; k--) {
      const f = k / 13, back = (20 + 760 * f) * long, b = (1 - f) * (1 - f) * hot * flicker * space;
      bit(ROCK[0] - WAY[0] * back, ROCK[1] - WAY[1] * back, ROCK[2] - WAY[2] * back, EDGE * (1.75 - 0.95 * f), 0, (0.62 + 0.20 * (1 - f)) * b, (0.10 + 0.24 * (1 - f)) * b, 0.05 * b, 1, k % 2 === 0 ? 3 : 1);
    }
    const f = 0.62 * EDGE;
    bit(ROCK[0] + WAY[0] * f, ROCK[1] + WAY[1] * f, ROCK[2] + WAY[2] * f, EDGE * 1.5 * flicker, 0, 0.62 * hot * space, 0.24 * hot * space, 0.08 * hot * space, 1, 1);
    for (let i = 0; i < 60 + 70 * heat; i++) {
      const v = 0.32 + 0.38 * ((i * 53) % 97) / 97, p = (time * v + i * 0.7548) % 1;
      const r = EDGE * (0.30 + 0.75 * ((i * 29) % 41) / 41) * (1 - 0.35 * p) + 26 * p * ((i % 5) - 2), s = behind(-EDGE * 0.25 + (EDGE + 720 * long) * p, r, i * 0.618034 + 0.06 * p);
      const q = 1 - p, b = q * hot * space;
      bit(...s, (2.4 + (i % 4) * 1.5) * (0.35 + 0.65 * q), i + time * (1 + i % 3), 2.6 * b, 1.5 * b * q * q + 0.10 * b, 0.55 * b * q * q * q, Math.min(1, q * 2.2) * space, 0);
    }
    if (still) return;
    const m = view, vx = m[0] * WAY[0] + m[4] * WAY[1] + m[8] * WAY[2], vy = m[1] * WAY[0] + m[5] * WAY[1] + m[9] * WAY[2], n = Math.max(0.01, Math.hypot(vx, vy));
    for (let i = 0; i < 44; i++) {
      const p = (time * (0.55 + 0.3 * ((i * 37) % 11) / 11) + i * 0.618034) % 1, s = behind(-1500 + 3000 * p, 190 + (i * 61 % 100) * 5.2, i * 0.7548), l = 26 + 30 * (i % 3);
      flat(...s, vx * l, vy * l, -vy / n * 0.9, vx / n * 0.9, 0.75, 0.52, 0.50, Math.sin(Math.PI * p) * space * 0.55, 0);
    }
  }

  // ---- small bits: leaves, glow, embers
  const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
  function flat(x, y, z, ax, ay, bx, by, r, g, b, a, kind) {
    if ((bitCount + 1) * 72 > bitData.length) return;
    let o = bitCount++ * 72;
    for (const [c, d] of CORNERS) {
      bitData[o] = x; bitData[o + 1] = y; bitData[o + 2] = z; bitData[o + 3] = c * ax + d * bx; bitData[o + 4] = c * ay + d * by;
      bitData[o + 5] = r; bitData[o + 6] = g; bitData[o + 7] = b; bitData[o + 8] = a; bitData[o + 9] = c; bitData[o + 10] = d; bitData[o + 11] = kind; o += 12;
    }
  }
  function bit(x, y, z, size, turn, r, g, b, a, kind, thin = 1) { const c = Math.cos(turn) * size, s = Math.sin(turn) * size; flat(x, y, z, c, s * thin, -s, c * thin, r, g, b, a, kind); }
  function leaves(t) {
    const fade = 1 - space, l = [0, 1, 2].map(i => light.sunC[i] * 0.45 + light.above[i] * 0.8), k = light.lamps * 0.16 * fade;
    for (const p of info.lamps) bit(p[0] * 16, p[1] * 16, p[2] * 16, 34, 0, k, 0.5 * k, 0.18 * k, 1, 1);
    if (still) return;
    for (let i = 0; i < 56; i++) {
      const life = 9 + (i * 37 % 11) * 0.5, u = t + (i * 0.618 * life) % life, cycle = Math.floor(u / life), age = u % life;
      const c = info.canopy[Math.floor(dice(i * 13 + cycle * 7, 1) * info.canopy.length)], swing = Math.sin(age * 1.7 + i);
      const clear = Math.min(1, age / 0.8) * clamp((life - age) / 1.5) * fade, g = [0.10, 0.26, 0.45][i % 3];
      bit(c[0] + age * 6 + swing * 7, c[1] - age * (13 + i % 5), c[2] + Math.cos(age * 1.3 + i) * 6, 1.9, age * (1.5 + i % 3) + i, 0.80 * l[0], g * l[1], 0.05 * l[2], clear, 0, 0.6);
    }
  }

  const HALO = { green: [0.35, 0.62, 1], ember: [1, 0.30, 0.12], frost: [0.62, 0.82, 1] };
  const shine = [0.7, 0.7, 0.7];

  let last = 0, clock = 0;
  function frame(t, dt) {
    resize();
    now = aim(t, dt); lens = lensOf(now, aspect); view = viewOf(now);
    const turn = unturn(now), e = at(turn, 0, 0, now.dist); cam = [e[0] + now.x, e[1] + now.y, e[2] + now.z];
    time = still ? 0 : t % 3600;
    space = soft((cam[1] - 700) / 1100);
    light = between(between(from, to, still ? 1 : soft((t - turned) / 1.4)), SPACE, space);
    glanced += (me.glance - glanced) * (still ? 1 : 1 - Math.exp(-dt * 7));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const here = space < 1, off = Math.hypot(now.x - ROCK[0], now.y - ROCK[1], now.z - ROCK[2]), burning = far && off < 3000;
    if (here) { draw(island, map.solid, atlas, unit(), true); if (space < 0.3) drawYou(t); }
    if (burning) drawRock();
    const planets = far && space > 0 && off > 1100;
    if (planets) PLANETS.forEach((n, i) => {
      const p = place(i), d = far[n];
      draw(d.shape, d.light, d.blocks, times(move(...p), rotZ(14 - 5 * (i % 3)), rotY(time * 6 % 360 + i * 70), scale(0.62), move(-8, -8, -8)), false, { uBall: [...p, 0.62] });
    });
    // the sky last, only where nothing else is
    const tall = Math.tan(FOV * RAD / 2);
    gl.useProgram(heaven.id); gl.bindTexture(gl.TEXTURE_2D, noise);
    put(heaven, { uZenith: light.zenith, uHorizon: light.horizon, uSun: light.sun, uSunC: light.sunC, uTurn: turn, uLens: [tall * aspect, tall, now.sx, now.sy], uCam: cam, uCloud: light.cloud, uCloudS: light.cloudS, uTint: [0.55, 0.05, 0.07], uTime: time, uStars: light.stars, uSpace: space, uNoise: 0 });
    gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(heaven.a.aP); gl.vertexAttribPointer(heaven.a.aP, 2, gl.FLOAT, false, 8, 0);
    gl.depthFunc(gl.LEQUAL); gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, 6); gl.disableVertexAttribArray(heaven.a.aP);
    // see-through things
    gl.enable(gl.BLEND);
    if (here) {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      begin(water, map.water, true); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, noise); gl.activeTexture(gl.TEXTURE0);
      const c = info.water;
      put(water, { uZenith: light.zenith, uHorizon: light.horizon, uNoise: 2, uCam: cam, uWater: [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255] });
      corners(water, pond, unit(), 0, pond.sides);
    }
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    bitCount = 0;
    if (here) leaves(t);
    if (burning) burn();
    if (planets) for (let i = 2; i >= 0; i--) {
      shine[i] += ((i === me.pick ? 1.25 : 0.7) - shine[i]) * (still ? 1 : 1 - Math.exp(-dt * 6));
      const h = HALO[PLANETS[i]], k = shine[i] * space; bit(...place(i), 152, 0, h[0] * k, h[1] * k, h[2] * k, 1, 2);
    }
    if (bitCount) {
      gl.useProgram(bits.id); put(bits, { uProj: lens, uView: view, uSunV: at(view, ...light.sun, 0).slice(0, 3) });
      gl.bindBuffer(gl.ARRAY_BUFFER, bitBuffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, bitData.subarray(0, bitCount * 72));
      [["aPos", 3, 0], ["aCorner", 2, 12], ["aColor", 4, 20], ["aKind", 3, 36]].forEach(([n, size, o]) => { gl.enableVertexAttribArray(bits.a[n]); gl.vertexAttribPointer(bits.a[n], size, gl.FLOAT, false, 48, o); });
      gl.drawArrays(gl.TRIANGLES, 0, bitCount * 6);
      for (const n in bits.a) gl.disableVertexAttribArray(bits.a[n]);
    }
    gl.depthMask(true); gl.disable(gl.BLEND);
  }

  // ---- size: sharp where the device can take it, fewer dots where it cannot
  let quality = 1, slow = 0, seen = 0, wide = 0, high = 0;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    const k = Math.min(window.devicePixelRatio || 1, 1.75, Math.sqrt(1.9e6 / (w * h))) * quality, x = Math.round(w * k), y = Math.round(h * k);
    if (x !== wide || y !== high) { canvas.width = wide = x; canvas.height = high = y; }
    aspect = w / h;
  }
  function watch(ms) {
    if (ms > 250) return;
    seen++; slow += ms;
    if (seen < 45) return;
    if (slow / seen > 24 && quality > 0.5) quality = Math.max(0.5, quality * 0.82);
    seen = 0; slow = 0;
  }

  let on = false, id = 0;
  function tick(ms) {
    if (!on) return;
    id = requestAnimationFrame(tick);
    // drifting leaves need fewer frames than a flying camera
    if (!me.moving && ms - last < 30) return;
    const gap = ms - last; last = ms; if (me.moving && me.moved) watch(gap); me.moved = me.moving;
    const dt = Math.min(0.1, gap / 1000); clock += dt; frame(clock, dt);
  }
  Object.assign(me, {
    moving: false,
    farther,
    draw: () => frame(clock, 0.016),
    run(yes) { yes = yes && !still; if (yes === on) return; on = yes; cancelAnimationFrame(id); if (on) { last = performance.now(); id = requestAnimationFrame(tick); } },
    /** Another time of day, with its own shadows. */
    async sky(name) {
      sky = name;
      if (!lit[name]) { const f = await open(name); lit[name] = { solid: lightMap(f.light), water: lightMap(f.water) }; }
      if (sky !== name) return;
      from = between(from, to, still ? 1 : soft((clock - turned) / 1.4)); to = SKIES[name]; turned = clock; map = lit[name];
      if (!on) frame(clock, 0.016);
    },
    get quality() { return quality; },
  });
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); me.run(false); canvas.dispatchEvent(new Event("gone")); });
  return me;
}
