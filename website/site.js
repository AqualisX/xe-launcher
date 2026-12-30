// The front page: languages, the newest download, clips, and the camera that follows the page down.
const EN = {
  skip: "Skip to content", navFeat: "Features", navVer: "Versions", navSafe: "Safety", get: "Download",
  lead: "Play Minecraft: Java Edition on your Android phone, from a 3D lobby of your own.", dl: "Download Beta", look: "Look inside",
  lobbyT: "The world behind this is the app's lobby", lobbyD: "Pick an island and a time of day, and stand in the middle of it in your own skin. Try another time right here.",
  morning: "Morning", day: "Day", evening: "Evening", night: "Night",
  shopT: "Dress up, and friends see it", shopD: "Wings, gloves and capes with auras we made ourselves. Other Fenix players see them in the game too.",
  gameT: "60+ features in the game", gameD: "Turn each one on or off and place it where you like. No cheats. And add a whole set of FPS mods from Modrinth in one go.",
  c1: "The camera circles you as you arrive", c2: "Waypoints", c3: "New skies", c4: "See inside a box without placing it", c5: "Show the keys you press",
  verT: "Press Play, pick a planet", verD: "Each of your games is a planet, with its own mods and worlds.", tested: "Tested", verN: "Testing means it plays, but you may still find bugs.",
  dlT: "Ready when you are", s1: "Download, then open the .apk file", s2: "If your phone asks, allow “Install unknown apps”", s3: "Sign in with your own Minecraft: Java Edition account",
  check: "Check your download", beta: "This is a Beta. It may still have bugs, and some versions may not open on some phones.",
  aboutT: "Good to know first", aiT: "Built mostly with AI", aiD: "Most of the code is written by AI, with a person reviewing it. If that doesn't sit right with you, don't install it, or remove it any time.",
  dataT: "Your data", dataD: "No ads, no trackers, and we don't sell data. Everything the app keeps and sends is written down.", dataL: "What the app does on your phone",
  homeD: "Our other work, a Home screen for Android.", homeL: "Go to Xenion Home",
  legal: "Minecraft is a trademark of Mojang Synergies AB. This is not an official Minecraft product and is not approved by or associated with Mojang or Microsoft.",
  site: "This page has no ads or trackers. It only contacts GitHub to find the latest file.",
};
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const root = document.documentElement;

// ---------------------------------------------------------------- languages
{
  const nodes = $$("[data-i18n]"), btn = $("#lang"), titles = { th: document.title, en: "Fenix Client: Minecraft Java on your phone" };
  nodes.forEach(n => (n.dataset.th = n.textContent));
  let saved = null; try { saved = localStorage.getItem("xe-lang"); } catch (e) {}
  let lang = (saved || (navigator.language || "th").slice(0, 2)) === "en" ? "en" : "th";
  const apply = () => {
    root.lang = lang; document.title = titles[lang]; btn.textContent = lang === "en" ? "ภาษาไทย" : "English"; btn.lang = lang === "en" ? "th" : "en";
    nodes.forEach(n => (n.textContent = lang === "en" ? EN[n.dataset.i18n] ?? n.dataset.th : n.dataset.th));
  };
  btn.addEventListener("click", () => { lang = lang === "en" ? "th" : "en"; try { localStorage.setItem("xe-lang", lang); } catch (e) {} apply(); });
  apply();
}

// ---------------------------------------------------------------- the menu on phones
{
  const btn = $(".more"), menu = $("#menu");
  const set = on => { btn.setAttribute("aria-expanded", on); menu.classList.toggle("open", on); };
  btn.addEventListener("click", () => set(btn.getAttribute("aria-expanded") !== "true"));
  menu.addEventListener("click", e => { if (e.target.closest("a")) set(false); });
  addEventListener("keydown", e => { if (e.key === "Escape" && menu.classList.contains("open")) { set(false); btn.focus(); } });
  addEventListener("pointerdown", e => { if (!e.target.closest(".bar")) set(false); });
}

// ---------------------------------------------------------------- the download
// Every button links to a Release page already, so it works without this. When GitHub answers, it
// links straight to the .apk of the newest published "build-<number>" release.
{
  const KEY = "fenix-build", text = (sel, t) => $$(sel).forEach(e => (e.textContent = t));
  const show = r => { if (!r || !r.url) return; $$(".dl").forEach(a => (a.href = r.url)); text(".build", r.build); text(".size", (r.size / 1048576).toFixed(0) + " MB"); root.classList.add("known"); };
  let kept = null; try { kept = JSON.parse(sessionStorage.getItem(KEY)); } catch (e) {}
  if (kept && Date.now() - kept.t < 600000) show(kept);
  else fetch("https://api.github.com/repos/XenoORIGIN/xenion-launcher/releases?per_page=30", { headers: { Accept: "application/vnd.github+json" } })
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(list => {
      const file = x => x.assets.find(a => /\.apk$/i.test(a.name) && a.state === "uploaded"), number = x => +x.tag_name.split("-").pop();
      const best = list.filter(x => !x.draft && /^build-\d+$/.test(x.tag_name) && file(x)).sort((x, y) => number(y) - number(x))[0];
      if (!best) return;
      const r = { url: file(best).browser_download_url, size: file(best).size, build: number(best), t: Date.now() };
      try { sessionStorage.setItem(KEY, JSON.stringify(r)); } catch (e) {}
      show(r);
    }).catch(() => {});
}

// ---------------------------------------------------------------- clips play only while you can see them
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
{
  const eye = new IntersectionObserver(list => list.forEach(({ target: v, isIntersecting: on }) => {
    if (on && !v.src) v.src = v.dataset.src;
    if (on && !calm) v.play().catch(() => {}); else v.pause();
  }), { threshold: 0.5 });
  $$("video").forEach(v => { eye.observe(v); if (calm) v.controls = true; });
}

// ---------------------------------------------------------------- the world
const { start, able, you, planet, fleet, rock, fly, ease } = await import("./world/world.js");

/** Where the camera is for each part of the page: beside the card on wide screens, above it on tall ones. */
const WIDE = {
  hero: you(30, -24, 21, 300, 0.34, 0.02), lobby: you(17, -30, 7, 100, -0.42, 0), shop: you(16, 24, 5, 92, 0.42, 0), game: you(18, -134, 20, 280, 0.1, 0.38),
  versions: fleet(-0.47, 0, 1450), download: rock(0.40, 0.04), planet: i => planet(i, -0.42, 0),
};
const TALL = {
  hero: you(38, -24, 20, 400, 0, 0.20), lobby: you(16, -30, 6, 128, 0, 0.36), shop: you(16, 24, 5, 128, 0, 0.40), game: you(16, -150, 20, 280, 0, 0.42),
  versions: { ...fleet(0, 0.44, 2100), yaw: 0, pitch: 20 }, download: rock(0.10, 0.46, 1050), planet: i => planet(i, 0, 0.46, 900),
};

const canvas = $("#world"), scenes = $$("[data-at]"), ground = $(".ground");
let stops = [], tall = false, far = 0, view = 0;
function measure() {
  const h = innerHeight; tall = innerWidth < h * 0.95;
  stops = scenes.map((e, i) => ({ at: i ? e.offsetTop + e.offsetHeight / 2 - h / 2 : 0, name: e.dataset.at }));
  far = ground.offsetTop; view = h;
}
let where = null, picked = -1, chosen = null, world = null;
/** The camera for a place on the page: it holds still by each card and flies in the space between them. */
function shotAt(y) {
  const S = tall ? TALL : WIDE, of = s => (s.name === "versions" && picked >= 0 ? S.planet(picked) : S[s.name]);
  let i = 0; while (i < stops.length - 1 && y >= stops[i + 1].at) i++;
  const a = stops[i], b = stops[i + 1];
  if (!b) return of(a);
  return fly(of(a), of(b), ease(((y - a.at) / (b.at - a.at) - 0.2) / 0.62));
}
const nearest = y => stops.reduce((a, b) => (Math.abs(b.at - y) < Math.abs(a.at - y) ? b : a)).name;

if (able()) {
  measure();
  try {
    // a planet you picked: the camera flies to it from where it is
    let hop = null;
    const aim = (t, dt) => {
      const y = scrollY; if (where === null || calm) where = y;
      where += (y - where) * (1 - Math.exp(-dt * 9)); if (Math.abs(y - where) < 0.4) where = y;
      let s = shotAt(calm ? stops.find(q => q.name === nearest(y)).at : where);
      if (chosen) { hop = { from: chosen, t }; chosen = null; }
      if (hop) { const k = (t - hop.t) / 1.5; if (k >= 1 || calm) hop = null; else s = fly(hop.from, s, ease(k)); }
      world && (world.moving = y !== where || !!hop, world.now = s);
      return s;
    };
    world = await start(canvas, { aim, skin: "assets/fenix/skin.png", meta: "world/world.json", still: calm });
    world.draw(); root.classList.add("live");
    let shown = true, visible = true;
    const go = () => world.run(shown && visible);
    addEventListener("visibilitychange", () => { visible = !document.hidden; go(); });
    let was = "";
    const scrolled = () => {
      // nothing to draw once the page covers the world
      const s = scrollY < far - 4; if (s !== shown) { shown = s; go(); }
      const n = nearest(scrollY);
      if (n !== was) { if (was === "versions" && picked >= 0) pick(-1, true); was = n; root.dataset.at = n; if (calm) world.draw(); }
      world.moving = true;
    };
    addEventListener("scroll", scrolled, { passive: true });
    addEventListener("resize", () => { measure(); if (calm) world.draw(); });
    new ResizeObserver(measure).observe($("#main"));
    if (matchMedia("(hover: hover)").matches) addEventListener("pointermove", e => (world.glance = (e.clientX / innerWidth - 0.5) * 1.5), { passive: true });
    canvas.addEventListener("gone", () => root.classList.remove("live"));
    scrolled(); go();
    world.farther.then(() => calm && world.draw(), () => {});
    window.fenix = world;
  } catch (e) { world = null; console.warn("The 3D world could not start:", e); }
}

function pick(i, quiet) {
  picked = picked === i ? -1 : i;
  $$("[data-planet]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.planet === picked));
  if (!world) return;
  world.pick = Math.max(0, picked); if (!quiet) chosen = world.now; if (calm) world.draw();
}
$$("[data-planet]").forEach(b => b.addEventListener("click", () => pick(+b.dataset.planet)));
$$("[data-sky]").forEach(b => b.addEventListener("click", async () => {
  if (!world) return;
  $$("[data-sky]").forEach(o => o.setAttribute("aria-pressed", o === b));
  try { await world.sky(b.dataset.sky); } catch (e) {}
}));
if (!world) $$(".times").forEach(e => (e.hidden = true));
