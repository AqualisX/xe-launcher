// The front page: the newest download, clips that play while you can see them, and the glass.
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------------------------------------------------------------- the download
// Every button links to a Release page already, so it works without this. When GitHub answers, it links
// straight to the .apk of the newest "build-<number>" release. Anything after build 94 (Aqualis 2.16.4, the
// last one under the old name) is Fenix 3.0 or later, and the "coming soon" lines go away by themselves.
{
  const KEY = "fenix-build";
  const show = r => {
    if (!r?.url) return;
    $$(".dl").forEach(a => (a.href = r.url));
    $$(".size").forEach(e => (e.textContent = ", " + Math.round(r.size / 1048576) + "\u00a0MB"));
    document.documentElement.classList.toggle("known3", r.build > 94);
  };
  let kept = null; try { kept = JSON.parse(sessionStorage.getItem(KEY)); } catch {}
  if (kept && Date.now() - kept.t < 600000) show(kept);
  else fetch("https://api.github.com/repos/XenoORIGIN/xenion-launcher/releases?per_page=30", { headers: { Accept: "application/vnd.github+json" } })
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(list => {
      const file = x => x.assets.find(a => /\.apk$/i.test(a.name) && a.state === "uploaded"), number = x => +x.tag_name.split("-").pop();
      const best = list.filter(x => !x.draft && /^build-\d+$/.test(x.tag_name) && file(x)).sort((x, y) => number(y) - number(x))[0];
      if (!best) return;
      const r = { url: file(best).browser_download_url, size: file(best).size, build: number(best), t: Date.now() };
      try { sessionStorage.setItem(KEY, JSON.stringify(r)); } catch {}
      show(r);
    }).catch(() => {});
}

// ---------------------------------------------------------------- clips
{
  const eye = new IntersectionObserver(list => list.forEach(({ target: v, isIntersecting: on }) => {
    if (on && !v.src) v.src = v.dataset.src;
    if (on && !calm) v.play().catch(() => {}); else v.pause();
  }), { threshold: 0.4 });
  $$("video").forEach(v => { eye.observe(v); if (calm) v.controls = true; });
}

import("./glass.js").then(g => { g.lens($$("[data-lens]")); g.star($("#star"), calm); }).catch(() => {});
