// Aqualis motion: word-split headings (Intl.Segmenter keeps Thai vowels and tone marks whole),
// staggered reveals, Lenis smooth wheel scrolling, a glass slab that tilts toward the pointer and
// settles with the scroll, specular light that follows the pointer across glass, magnetic primary
// buttons, a capsule header and a hairline progress line. Reduced motion: no movement at all.
(() => {
  const root = document.documentElement;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const top = document.querySelector(".top");
  const onScrollClass = y => top && top.classList.toggle("scrolled", y > 8);

  // Real refraction only where backdrop-filter: url() works (Chromium).
  const brands = navigator.userAgentData && navigator.userAgentData.brands;
  if (brands && brands.some(b => /Chromium/.test(b.brand))) root.classList.add("refract");

  if (still || !("IntersectionObserver" in window)) {
    addEventListener("scroll", () => onScrollClass(scrollY), { passive: true }); onScrollClass(scrollY);
    return;
  }
  root.classList.add("motion");

  // Split headings into words. Segmenter splits Thai by word, never inside a syllable.
  const seg = window.Intl && Intl.Segmenter ? new Intl.Segmenter(root.lang || "th", { granularity: "word" }) : null;
  function split(el) {
    let i = 0;
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const parts = seg ? [...seg.segment(n.textContent)].map(s => s.segment) : n.textContent.split(/(\s+)/);
          const frag = document.createDocumentFragment();
          parts.forEach(p => {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.append(p); return; }
            const s = document.createElement("span"); s.className = "w"; s.style.setProperty("--i", i++); s.textContent = p; frag.append(s);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(el);
  }
  document.querySelectorAll("[data-split]").forEach(split);

  // Reveal with a stagger among siblings.
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target;
    const sibs = [...el.parentElement.children].filter(c => c.hasAttribute("data-reveal"));
    el.style.setProperty("--d", Math.min(sibs.indexOf(el), 6) * 80 + "ms");
    el.classList.add("in"); io.unobserve(el);
  }), { threshold: 0.14, rootMargin: "0px 0px -8% 0px" });
  document.querySelectorAll("[data-reveal]").forEach(el => io.observe(el));

  // Smooth wheel scrolling; touch keeps the phone's own scrolling.
  let lenis = null;
  if (window.Lenis) {
    root.style.scrollBehavior = "auto";
    lenis = new Lenis({ lerp: 0.08, smoothWheel: true, wheelMultiplier: 0.9 });
    document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener("click", e => {
      const id = a.getAttribute("href");
      if (id.length < 2) return;
      const el = document.querySelector(id);
      if (!el) return;
      e.preventDefault();
      lenis.scrollTo(id === "#main" ? 0 : el, { offset: -76, duration: 1.4 });
      history.replaceState(null, "", id);
    }));
  }

  // Pointer: specular light on glass, spotlight on tiles, magnetic buttons.
  let tx = 0, ty = 0, px = 0, py = 0;
  if (fine) {
    addEventListener("pointermove", e => { tx = (e.clientX / innerWidth) * 2 - 1; ty = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });
    document.querySelectorAll(".lg").forEach(g => g.addEventListener("pointermove", e => {
      const r = g.getBoundingClientRect();
      g.style.setProperty("--lx", e.clientX - r.left + "px"); g.style.setProperty("--ly", e.clientY - r.top + "px");
    }, { passive: true }));
    document.querySelectorAll(".tile").forEach(t => t.addEventListener("pointermove", e => {
      const r = t.getBoundingClientRect();
      t.style.setProperty("--mx", e.clientX - r.left + "px"); t.style.setProperty("--my", e.clientY - r.top + "px");
    }, { passive: true }));
    document.querySelectorAll(".magnetic").forEach(b => {
      b.addEventListener("pointermove", e => {
        const r = b.getBoundingClientRect();
        const dx = (e.clientX - r.left - r.width / 2) / r.width, dy = (e.clientY - r.top - r.height / 2) / r.height;
        b.style.transform = `translate3d(${(dx * 8).toFixed(1)}px, ${(dy * 6).toFixed(1)}px, 0)`;
      });
      b.addEventListener("pointerleave", () => (b.style.transform = ""));
    });
  }

  const stage = document.querySelector(".stage");
  const tilt = document.querySelector(".stage-tilt");
  const heroCopy = document.querySelector(".hero-copy");
  const progress = document.querySelector(".progress");
  let last = -1, lpx = 9, lpy = 9;
  function frame(now) {
    if (lenis) lenis.raf(now);
    px += (tx - px) * 0.055; py += (ty - py) * 0.055;
    const y = lenis ? lenis.animatedScroll : scrollY;
    const vh = innerHeight;
    const moved = Math.abs(y - last) > 0.1;
    if (moved || Math.abs(px - lpx) > 0.0008 || Math.abs(py - lpy) > 0.0008) {
      if (tilt && stage) {
        const r = stage.getBoundingClientRect();
        const c = (r.top + r.height / 2 - vh / 2) / vh;            // 0 centred, + below, - above
        const enter = Math.max(0, Math.min(1, c * 1.5));
        const leave = Math.max(0, Math.min(1, -c * 1.3));
        tilt.style.transform =
          `translate3d(0, ${(leave * -50).toFixed(1)}px, 0) rotateX(${(enter * 26 - leave * 10 - py * 6).toFixed(2)}deg) rotateY(${(px * 9).toFixed(2)}deg) scale(${(1 - enter * 0.08 - leave * 0.06).toFixed(3)})`;
      }
      if (moved) {
        const p = Math.min(1, Math.max(0, y / (vh * 0.75)));
        if (heroCopy) { heroCopy.style.transform = `translate3d(0, ${(-p * 36).toFixed(1)}px, 0)`; heroCopy.style.opacity = (1 - p * 0.75).toFixed(3); }
        const max = Math.max(1, document.documentElement.scrollHeight - vh);
        if (progress) progress.style.transform = `scaleX(${(y / max).toFixed(4)})`;
        onScrollClass(y);
      }
      last = y; lpx = px; lpy = py;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
