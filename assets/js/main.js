/* ==========================================================================
   Kestrel Securities template — site scripts
   (AOS, Swiper, charts, counters, calculator, filters)
   ========================================================================== */
(function () {
  "use strict";

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  document.documentElement.classList.remove("no-js");

  /* ---------- AOS ---------- */
  if (window.AOS) {
    AOS.init({
      duration: 900,
      easing: "ease-out-cubic",
      once: true,
      offset: 70,
      disable: reduceMotion,
    });
  }

  /* ---------- Header: scrolled state ---------- */
  const header = $("#site-header");
  if (header) {
    const onScroll = () => header.setAttribute("data-scrolled", window.scrollY > 24 ? "true" : "false");
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* ---------- Footer year ---------- */
  $$("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));

  /* ---------- Market status pill (Dhaka time, Sun–Thu 10:00–14:30) ---------- */
  const status = $$("[data-market-status]");
  if (status.length) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Dhaka",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(new Date());
    const get = (t) => parts.find((p) => p.type === t).value;
    const mins = (parseInt(get("hour"), 10) % 24) * 60 + parseInt(get("minute"), 10);
    const tradingDay = !["Fri", "Sat"].includes(get("weekday"));
    const open = tradingDay && mins >= 600 && mins <= 870;
    status.forEach((el) => {
      el.textContent = open ? "Market open" : "Market closed";
      const dot = el.previousElementSibling;
      if (dot && !open) {
        dot.classList.remove("bg-bull", "animate-pulse-dot");
        dot.classList.add("bg-copper-500");
      }
    });
  }

  /* ---------- Ticker: duplicate content for seamless loop ---------- */
  $$("[data-marquee]").forEach((track) => {
    track.innerHTML += track.innerHTML;
  });

  /* ---------- Seeded random + series helpers ---------- */
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function series(n, seed, drift, vol) {
    const r = rng(seed);
    const out = [100];
    for (let i = 1; i < n; i++) {
      out.push(Math.max(10, out[i - 1] * (1 + drift + (r() - 0.5) * vol)));
    }
    return out;
  }
  // smooth path (Catmull-Rom -> cubic bezier)
  function smooth(pts) {
    if (pts.length < 3) return pts.map((p, i) => (i ? "L" : "M") + p[0] + "," + p[1]).join(" ");
    let d = "M" + pts[0][0] + "," + pts[0][1];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
      const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
      d += " C" + c1x.toFixed(1) + "," + c1y.toFixed(1) + " " + c2x.toFixed(1) + "," + c2y.toFixed(1) + " " + p2[0].toFixed(1) + "," + p2[1].toFixed(1);
    }
    return d;
  }

  /* ---------- Sparklines: <svg data-spark="up|down" data-seed="3"> ---------- */
  $$("[data-spark]").forEach((svg, idx) => {
    const dir = svg.dataset.spark === "down" ? -1 : 1;
    const seed = parseInt(svg.dataset.seed || idx + 7, 10);
    const w = 120, h = 36;
    const data = series(28, seed, dir * 0.006, 0.05);
    const min = Math.min(...data), max = Math.max(...data);
    const pts = data.map((v, i) => [(i / (data.length - 1)) * w, h - 3 - ((v - min) / (max - min || 1)) * (h - 6)]);
    const color = dir > 0 ? "var(--color-bull)" : "var(--color-bear)";
    const id = "sp" + idx;
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    svg.setAttribute("preserveAspectRatio", "none");
    svg.innerHTML =
      `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".35"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>` +
      `<path d="${smooth(pts)} L${w},${h} L0,${h} Z" fill="url(#${id})"/>` +
      `<path d="${smooth(pts)}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
  });

  /* ---------- Area chart: <div data-chart data-seed="11"> + [data-range] buttons ---------- */
  $$("[data-chart]").forEach((host, hIdx) => {
    const base = parseFloat(host.dataset.base || "5420");
    const seed = parseInt(host.dataset.seed || "11", 10);
    const ranges = { "1D": [48, 0.0003, 0.006], "1W": [70, 0.0006, 0.012], "1M": [90, 0.0009, 0.02], "1Y": [160, 0.0012, 0.035] };
    const group = host.closest("[data-chart-group]") || document;
    let current = "1M";

    function draw(key) {
      current = key;
      const [n, drift, vol] = ranges[key];
      const raw = series(n, seed + n, drift, vol);
      const scale = base / raw[raw.length - 1];
      const data = raw.map((v) => v * scale);
      const W = 800, H = 320, padL = 8, padR = 56, padT = 20, padB = 28;
      const min = Math.min(...data) * 0.995, max = Math.max(...data) * 1.005;
      const x = (i) => padL + (i / (n - 1)) * (W - padL - padR);
      const y = (v) => padT + (1 - (v - min) / (max - min)) * (H - padT - padB);
      const pts = data.map((v, i) => [x(i), y(v)]);
      const line = smooth(pts);
      let grid = "";
      for (let g = 0; g <= 4; g++) {
        const gy = padT + (g / 4) * (H - padT - padB);
        const val = max - (g / 4) * (max - min);
        grid += `<line x1="${padL}" x2="${W - padR}" y1="${gy}" y2="${gy}" stroke="currentColor" stroke-opacity=".1" stroke-dasharray="3 5"/>` +
          `<text x="${W - padR + 8}" y="${gy + 4}" fill="currentColor" fill-opacity=".55" font-size="11" font-family="Geist Mono, monospace">${val.toFixed(0)}</text>`;
      }
      const up = data[data.length - 1] >= data[0];
      const color = up ? "var(--color-bull)" : "var(--color-bear)";
      const gid = "area" + hIdx;
      host.innerHTML =
        `<svg viewBox="0 0 ${W} ${H}" class="h-full w-full" role="img" aria-label="Index chart, ${key} range">` +
        `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".32"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>` +
        grid +
        `<path d="${line} L${x(n - 1)},${H - padB} L${x(0)},${H - padB} Z" fill="url(#${gid})"/>` +
        `<path d="${line}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<g class="hover" style="display:none"><line y1="${padT}" y2="${H - padB}" stroke="currentColor" stroke-opacity=".35"/><circle r="5" fill="${color}" stroke="#fff" stroke-width="2"/></g>` +
        `<circle cx="${x(n - 1)}" cy="${y(data[n - 1])}" r="4.5" fill="${color}"/>` +
        `</svg><div class="tip pointer-events-none absolute hidden -translate-x-1/2 rounded-lg border border-white/15 bg-ink-900/95 px-3 py-1.5 text-xs text-pearl-50 shadow-xl num"></div>`;

      const svg = host.firstElementChild, hover = $(".hover", svg), tip = $(".tip", host);
      const hLine = hover.firstElementChild, hDot = hover.lastElementChild;
      svg.addEventListener("mousemove", (e) => {
        const r = svg.getBoundingClientRect();
        const px = ((e.clientX - r.left) / r.width) * W;
        const i = Math.max(0, Math.min(n - 1, Math.round(((px - padL) / (W - padL - padR)) * (n - 1))));
        hover.style.display = "";
        hLine.setAttribute("x1", x(i)); hLine.setAttribute("x2", x(i));
        hDot.setAttribute("cx", x(i)); hDot.setAttribute("cy", y(data[i]));
        tip.textContent = data[i].toFixed(2);
        tip.style.left = (x(i) / W) * r.width + "px";
        tip.style.top = Math.max(0, (y(data[i]) / H) * r.height - 44) + "px";
        tip.classList.remove("hidden");
      });
      svg.addEventListener("mouseleave", () => { hover.style.display = "none"; tip.classList.add("hidden"); });

      $$("[data-range]", group).forEach((b) => {
        const active = b.dataset.range === key;
        b.classList.toggle("bg-copper-500", active);
        b.classList.toggle("text-ink-950", active);
        b.setAttribute("aria-pressed", active);
      });
    }

    $$("[data-range]", group).forEach((b) => b.addEventListener("click", () => draw(b.dataset.range)));
    draw(current);
  });

  /* ---------- Counters: <span data-count="38000" data-suffix="+"> ---------- */
  const counters = $$("[data-count]");
  if (counters.length) {
    const fmt = (n, dec) => n.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
    const run = (el) => {
      const end = parseFloat(el.dataset.count);
      const dec = parseInt(el.dataset.decimals || "0", 10);
      const prefix = el.dataset.prefix || "", suffix = el.dataset.suffix || "";
      if (reduceMotion) { el.textContent = prefix + fmt(end, dec) + suffix; return; }
      const t0 = performance.now(), dur = 1800;
      (function tick(t) {
        const p = Math.min(1, (t - t0) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = prefix + fmt(end * eased, dec) + suffix;
        if (p < 1) requestAnimationFrame(tick);
      })(t0);
    };
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((e) => { if (e.isIntersecting) { run(e.target); io.unobserve(e.target); } });
      }, { threshold: 0.4 });
      counters.forEach((c) => io.observe(c));
    } else counters.forEach(run);
  }

  /* ---------- Swiper sliders ---------- */
  if (window.Swiper) {
    if ($(".swiper-research")) {
      new Swiper(".swiper-research", {
        slidesPerView: 1.15,
        spaceBetween: 20,
        grabCursor: true,
        navigation: { nextEl: ".research-next", prevEl: ".research-prev" },
        breakpoints: { 640: { slidesPerView: 2.1 }, 1024: { slidesPerView: 3, spaceBetween: 28 } },
      });
    }
    if ($(".swiper-testimonials")) {
      new Swiper(".swiper-testimonials", {
        slidesPerView: 1,
        spaceBetween: 24,
        loop: true,
        grabCursor: true,
        autoplay: reduceMotion ? false : { delay: 6500, disableOnInteraction: false },
        navigation: { nextEl: ".testimonial-next", prevEl: ".testimonial-prev" },
        breakpoints: { 900: { slidesPerView: 2, spaceBetween: 28 } },
      });
    }
    if ($(".swiper-hero-media")) {
      new Swiper(".swiper-hero-media", {
        effect: "fade",
        fadeEffect: { crossFade: true },
        loop: true,
        allowTouchMove: false,
        autoplay: reduceMotion ? false : { delay: 5200, disableOnInteraction: false },
      });
    }
    if ($(".swiper-awards")) {
      new Swiper(".swiper-awards", {
        slidesPerView: 2,
        spaceBetween: 16,
        breakpoints: { 640: { slidesPerView: 3 }, 1024: { slidesPerView: 4 } },
      });
    }
  }

  /* ---------- Research filter chips ---------- */
  const chips = $$("[data-filter]");
  if (chips.length) {
    const items = $$("[data-category]");
    chips.forEach((chip) =>
      chip.addEventListener("click", () => {
        const f = chip.dataset.filter;
        chips.forEach((c) => {
          const on = c === chip;
          c.classList.toggle("bg-copper-500", on);
          c.classList.toggle("border-copper-500", on);
          c.classList.toggle("text-ink-950", on);
          c.setAttribute("aria-pressed", on);
        });
        items.forEach((it) => {
          const show = f === "all" || it.dataset.category === f;
          it.classList.toggle("hidden", !show);
        });
        if (window.AOS) AOS.refresh();
      })
    );
  }

  /* ---------- Brokerage cost calculator ---------- */
  const calc = $("[data-calc]");
  if (calc) {
    const price = $("[name=price]", calc), qty = $("[name=qty]", calc), tier = $("[name=tier]", calc);
    const out = {
      value: $("[data-out=value]", calc), fee: $("[data-out=fee]", calc),
      total: $("[data-out=total]", calc), be: $("[data-out=be]", calc), rate: $("[data-out=rate]", calc),
    };
    const rates = { retail: 0.4, premier: 0.3, institutional: 0.2 }; // % per side (demo values)
    const taka = (n) => "৳ " + n.toLocaleString("en-US", { maximumFractionDigits: 2, minimumFractionDigits: 2 });
    const paint = (el) => el && el.style.setProperty("--fill", ((el.value - el.min) / (el.max - el.min)) * 100 + "%");
    function update() {
      const p = parseFloat(price.value) || 0, q = parseFloat(qty.value) || 0;
      const r = rates[tier.value] / 100;
      const value = p * q, fee = value * r;
      out.value.textContent = taka(value);
      out.fee.textContent = taka(fee);
      out.total.textContent = taka(value + fee);
      out.be.textContent = taka(p * (1 + r) / (1 - r));
      out.rate.textContent = rates[tier.value].toFixed(2) + "%";
      $$("input[type=range]", calc).forEach(paint);
      $("[data-show=price]", calc).textContent = p.toLocaleString("en-US");
      $("[data-show=qty]", calc).textContent = q.toLocaleString("en-US");
    }
    $$("input, select", calc).forEach((el) => el.addEventListener("input", update));
    update();
  }

  /* ---------- Forms (demo only) ---------- */
  $$("form[data-demo-form]").forEach((form) =>
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const ok = $("[data-form-ok]", form.parentElement) || $("[data-form-ok]");
      if (ok) { ok.classList.remove("hidden"); ok.scrollIntoView({ behavior: "smooth", block: "nearest" }); }
      form.reset();
    })
  );
})();
