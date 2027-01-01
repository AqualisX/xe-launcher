// Liquid glass. lens() bends what is behind a bar or a button at its rim; star() draws the logo as glass.

/** Only Chromium can bend what is behind an element; elsewhere the glass stays frosted, from fenix.css. */
export function lens(list) {
  if (!navigator.userAgentData?.brands.some(b => b.brand === "Chromium")) return;
  const NS = "http://www.w3.org/2000/svg", svg = document.body.appendChild(document.createElementNS(NS, "svg"));
  svg.setAttribute("style", "position:absolute;width:0;height:0"); svg.setAttribute("aria-hidden", "true");
  const make = (tag, at, into) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); return into.appendChild(e); };
  list.forEach((el, i) => {
    const f = make("filter", { id: "lens" + i, filterUnits: "userSpaceOnUse", primitiveUnits: "userSpaceOnUse", x: 0, y: 0, "color-interpolation-filters": "sRGB" }, svg);
    const map = make("feImage", { x: 0, y: 0, result: "map", preserveAspectRatio: "none" }, f);
    make("feGaussianBlur", { in: "SourceGraphic", stdDeviation: 2.5, result: "soft" }, f);
    make("feDisplacementMap", { in: "soft", in2: "map", scale: 56, xChannelSelector: "R", yChannelSelector: "G" }, f);
    let was = "";
    new ResizeObserver(() => {
      const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
      if (!w || was === w + "x" + h) return;
      was = w + "x" + h;
      for (const n of [f, map]) { n.setAttribute("width", w); n.setAttribute("height", h); }
      map.setAttribute("href", rim(w, h));
      el.style.backdropFilter = `url(#lens${i}) saturate(1.5)`;
    }).observe(el);
  });
}

/** How far to bend at each point of a pill: not at all in the middle, more and more towards the edge. */
function rim(w, h) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"), d = g.createImageData(w, h), r = h / 2, wide = h * 0.42;
  for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k += 4) {
    const px = x + 0.5, dx = px < r ? px - r : px > w - r ? px - w + r : 0, dy = y + 0.5 - r, l = Math.hypot(dx, dy) || 1;
    const t = Math.max(0, 1 - (r - l) / wide), a = Math.min(1, t * t * t);
    d.data[k] = 128 - dx / l * a * 127; d.data[k + 1] = 128 - dy / l * a * 127; d.data[k + 2] = 128; d.data[k + 3] = 255;
  }
  g.putImageData(d, 0, 0);
  return c.toDataURL();
}

const DRAW = `precision highp float;
uniform vec2 size; uniform float time; uniform vec2 look; uniform sampler2D surf, a, b, c, shade;
vec4 put(sampler2D t, vec2 p, vec2 at, float s, float turn) {
  p -= at; p = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p / s + .5;
  vec2 in2 = step(vec2(0.), p) * step(p, vec2(1.)); return texture2D(t, p) * in2.x * in2.y;
}
vec4 over(vec4 top, vec4 low) { return top + low * (1. - top.a); }
// The three planets, floating.
vec4 back(vec2 p) {
  vec4 o = put(c, p, vec2(.575, .800) + look * .006 + vec2(0., sin(time * .7 + 4.) * .010), .19, sin(time * .33) * .06);
  o = over(put(b, p, vec2(.285, .610) + look * .012 + vec2(0., sin(time * .6 + 2.) * .012), .28, sin(time * .3 + 1.) * .06), o);
  return over(put(a, p, vec2(.640, .345) + look * .018 + vec2(0., sin(time * .5) * .014), .44, sin(time * .25 + 2.) * .05), o);
}
// What the glass sees: planets on a blue sky that is lighter at the top left.
vec3 seen(vec2 p) {
  vec3 sky = mix(vec3(.80, .93, 1.), vec3(.05, .31, .93), smoothstep(.15, 1.45, p.x * .55 + p.y));
  vec4 k = back(p); return k.rgb + sky * (1. - k.a);
}
void main() {
  vec2 p = gl_FragCoord.xy / size; p.y = 1. - p.y;
  vec2 q = p - vec2(0., sin(time * .45) * .008);
  vec3 s = texture2D(surf, q).rgb; vec2 n = s.xy * 2. - 1.; float in1 = smoothstep(.35, .65, s.b);
  vec3 N = vec3(n, sqrt(max(0., 1. - dot(n, n))));
  float edge = 1. - N.z;
  vec2 bend = -N.xy * (.07 + .20 * edge);
  vec3 col = vec3(seen(p + bend * .92).r, seen(p + bend).g, seen(p + bend * 1.09).b);
  col = mix(col, vec3(.12, .44, 1.), .26);
  col = mix(col, vec3(.03, .22, .80), smoothstep(.25, .95, edge) * .55 * smoothstep(-.5, .9, N.x + N.y));
  col += vec3(.55, .80, 1.) * smoothstep(.35, 1., edge) * smoothstep(.1, 1., N.x * .6 + N.y * .8) * .75;
  vec3 L = normalize(vec3(-.55 + look.x * .5, -.75 + look.y * .5, .62));
  float sh = max(0., dot(reflect(vec3(0., 0., -1.), N), L));
  col += smoothstep(.80, .97, sh) * .62 + pow(sh, 60.) * .5;
  col += smoothstep(.55, .95, edge) * smoothstep(.2, 1., -N.x * .6 - N.y * .8) * .55;
  // Under the glass: a soft blue shadow with light gathered in it.
  float d = texture2D(shade, q - vec2(.016, .05)).r * .42 * smoothstep(1., .9, p.y);
  vec4 low = back(p);
  low = vec4(low.rgb * (1. - d) + vec3(.06, .30, .78) * d, low.a + d * (1. - low.a));
  gl_FragColor = over(vec4(min(col, 1.), 1.) * in1, low);
}`;

/** The logo as a piece of glass over three planets. The picture under the canvas stays if this can't run. */
export async function star(canvas, calm) {
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
  if (!gl) return;
  const load = async src => { const i = new Image(); i.src = new URL("assets/fenix/" + src, import.meta.url); await i.decode(); return i; };
  const pics = await Promise.all(["star-glass.png", "planet-green.webp", "planet-frost.webp", "planet-crystal.webp", "star-shade.png"].map(load));
  const prog = gl.createProgram();
  for (const [kind, text] of [[gl.VERTEX_SHADER, "attribute vec2 v; void main() { gl_Position = vec4(v, 0., 1.); }"], [gl.FRAGMENT_SHADER, DRAW]]) {
    const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, "v"); gl.vertexAttribPointer(gl.getAttribLocation(prog, "v"), 2, gl.FLOAT, false, 0, 0);
  const at = k => gl.getUniformLocation(prog, k);
  pics.forEach((pic, i) => {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, i > 0 && i < 4);
    // Planets are 384 wide, drawn small: WebGL 1 only makes smaller copies of power-of-two pictures.
    let from = pic; if (i) { from = document.createElement("canvas"); from.width = from.height = 512; from.getContext("2d").drawImage(pic, 0, 0, 512, 512); }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, from);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, i ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (i) gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(at(["surf", "a", "b", "c", "shade"][i]), i);
  });
  const size = at("size"), time = at("time"), look = at("look");
  let to = [0, 0], now = [0, 0], seen = true, frame = 0;
  const draw = t => {
    frame = 0;
    const n = Math.min(1100, Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio)));
    if (canvas.width !== n) { canvas.width = canvas.height = n; gl.viewport(0, 0, n, n); }
    now = now.map((v, i) => v + (to[i] - v) * 0.06);
    gl.uniform2f(size, n, n); gl.uniform1f(time, t / 1000); gl.uniform2f(look, now[0], now[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    canvas.parentNode.classList.add("live");
    if (!calm) next();
  };
  const next = () => { if (seen && !frame && !document.hidden) frame = requestAnimationFrame(draw); };
  canvas.addEventListener("webglcontextlost", () => { seen = false; canvas.parentNode.classList.remove("live"); });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; next(); }).observe(canvas);
  document.addEventListener("visibilitychange", next);
  if (calm) return new ResizeObserver(() => draw(0)).observe(canvas);
  addEventListener("pointermove", e => { if (e.pointerType === "mouse") to = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; }, { passive: true });
}
