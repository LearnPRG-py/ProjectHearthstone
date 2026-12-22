let COURSE_DATA = null;

async function loadCourseData() {
  try {
    const res = await fetch("course-data.json", {cache: "no-cache"});
    if (!res.ok) throw new Error("Course data could not load");
    COURSE_DATA = await res.json();
    COURSE_DATA.sections.forEach((sec, i) => {
      if (typeof sec.comingsoon !== "boolean") sec.comingsoon = i !== 0;
    });
  } catch (e) { console.error("Course map data:", e); COURSE_DATA = null; }
}

const STORAGE_KEY = "asl_progress_v2";
const TOTAL_PORTALS = 7;

function loadProgress() {
  try {
    const n = parseInt(localStorage.getItem(STORAGE_KEY), 10);
    return isNaN(n) ? 1 : Math.max(1, Math.min(n, TOTAL_PORTALS));
  } catch (e) {
    return 1;
  }
}

function saveProgress(count) {
  try {
    localStorage.setItem(STORAGE_KEY, String(count));
  } catch (e) {}
}

let unlockedCount = loadProgress();

const THEMES = {
  arcane: {
    dark: "#0b0220",
    mid: "#7733cc",
    bright: "#cc99ff",
    edge: "#aa55ff",
    edgeM: "#cc99ff",
    flash: "rgba(140,60,255,0.22)",
  },
  emerald: {
    dark: "#011510",
    mid: "#11aa66",
    bright: "#66ffcc",
    edge: "#22dd88",
    edgeM: "#77ffcc",
    flash: "rgba(20,180,100,0.20)",
  },
  hellfire: {
    dark: "#160303",
    mid: "#cc3311",
    bright: "#ffaa77",
    edge: "#ff5533",
    edgeM: "#ffaa77",
    flash: "rgba(220,60,20,0.22)",
  },
  frost: {
    dark: "#010d18",
    mid: "#2266cc",
    bright: "#99ccff",
    edge: "#4499ff",
    edgeM: "#aaddff",
    flash: "rgba(50,130,255,0.22)",
  },
  gold: {
    dark: "#120c00",
    mid: "#cc8800",
    bright: "#ffdd77",
    edge: "#ffaa22",
    edgeM: "#ffe088",
    flash: "rgba(220,160,20,0.22)",
  },
  abyss: {
    dark: "#000510",
    mid: "#003366",
    bright: "#4499cc",
    edge: "#1166aa",
    edgeM: "#66bbee",
    flash: "rgba(10,80,160,0.22)",
  },
  toxic: {
    dark: "#060f02",
    mid: "#44aa00",
    bright: "#aaff44",
    edge: "#66cc00",
    edgeM: "#bbff55",
    flash: "rgba(90,200,10,0.22)",
  },
  blood: {
    dark: "#120002",
    mid: "#990011",
    bright: "#ff4455",
    edge: "#cc0022",
    edgeM: "#ff6677",
    flash: "rgba(200,10,30,0.22)",
  },
  solar: {
    dark: "#130800",
    mid: "#dd5500",
    bright: "#ffcc44",
    edge: "#ff8800",
    edgeM: "#ffdd66",
    flash: "rgba(240,130,20,0.24)",
  },
  void: {
    dark: "#050508",
    mid: "#333355",
    bright: "#9999cc",
    edge: "#555577",
    edgeM: "#aaaacc",
    flash: "rgba(80,80,140,0.22)",
  },
};

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function tornEdge(ax, ay, bx, by, nx, ny, depth, count, seed, si) {
  const pts = [];
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const px = ax + (bx - ax) * t,
      py = ay + (by - ay) * t;
    const h1 = hash(seed + si * 100 + i * 7.3);
    const h2 = hash(seed + si * 100 + i * 13.7 + 5);
    const h3 = hash(seed + si * 100 + i * 3.1 + 9);
    let amp;
    if (h1 > 0.65) amp = depth * (0.6 + h2 * 0.8);
    else if (h1 > 0.35) amp = depth * (0.1 + h2 * 0.4) * (h3 > 0.5 ? 1 : -0.7);
    else amp = -depth * (0.2 + h2 * 0.5);
    pts.push(px + nx * amp, py + ny * amp);
  }
  return pts;
}

function jaggedPoly(cx, cy, size, depth, density, seed) {
  const h = size / 2;
  const corners = [
    [cx - h, cy - h],
    [cx + h, cy - h],
    [cx + h, cy + h],
    [cx - h, cy + h],
  ];
  const all = [];
  for (let s = 0; s < 4; s++) {
    const [ax, ay] = corners[s],
      [bx, by] = corners[(s + 1) % 4];
    const ex = bx - ax,
      ey = by - ay,
      el = Math.hypot(ex, ey);
    let nx = -ey / el,
      ny = ex / el;
    if (((ax + bx) / 2 - cx) * nx + ((ay + by) / 2 - cy) * ny < 0) {
      nx = -nx;
      ny = -ny;
    }
    all.push(ax, ay);
    for (const p of tornEdge(ax, ay, bx, by, nx, ny, depth, density, seed, s))
      all.push(p);
  }
  const s = [];
  for (let i = 0; i < all.length; i += 2)
    s.push(all[i].toFixed(1) + "," + all[i + 1].toFixed(1));
  return s.join(" ");
}

const _tickers = [];
let _masterFrame = 0;
let lastPortalFrame = 0;
function masterLoop(now) {
  requestAnimationFrame(masterLoop);
  const dt = lastPortalFrame ? Math.min((now - lastPortalFrame) / 1000, 0.05) : 1/60;
  lastPortalFrame = now;
  _masterFrame++;
  for (const tick of _tickers) tick(_masterFrame, dt);
}
requestAnimationFrame(masterLoop);

function makeRenderer(canvas, cfg, getPolygon) {
  const ctx = canvas.getContext("2d");
  const W = 240,
    H = 240,
    CX = 120,
    CY = 120;
  function hexRGB(h) {
    return [
      parseInt(h.slice(1, 3), 16),
      parseInt(h.slice(3, 5), 16),
      parseInt(h.slice(5, 7), 16),
    ];
  }
  const [dr, dg, db] = hexRGB(cfg.dark);
  const [mr, mg, mb] = hexRGB(cfg.mid);
  const [br2, bg2, bb2] = hexRGB(cfg.bright);
  function rgbA(r, g, b, a) {
    return `rgba(${r},${g},${b},${a.toFixed(3)})`;
  }
  const midStr = (a) => rgbA(mr, mg, mb, a);
  const brightStr = (a) => rgbA(br2, bg2, bb2, a);
  const darkStr = (a) => rgbA(dr, dg, db, a);
  const swirlOff = document.createElement("canvas");
  swirlOff.width = W;
  swirlOff.height = H;
  const sctx = swirlOff.getContext("2d");
  const vigOff = document.createElement("canvas");
  vigOff.width = W;
  vigOff.height = H;
  const vctx = vigOff.getContext("2d");
  (function bakeVig() {
    const v = vctx.createRadialGradient(CX, CY, 42, CX, CY, 124);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(0.6, "rgba(0,0,0,0.16)");
    v.addColorStop(1, "rgba(0,0,0,0.72)");
    vctx.fillStyle = v;
    vctx.fillRect(0, 0, W, H);
  })();
  let hoverT = 0,
    burstT = 0,
    swirlBoost = 1,
    swirlTime = 0,
    pulseTime = 0,
    isHovered = false;
  const wisps = Array.from({length: 18}, (_, i) => ({
    angle: (i / 18) * Math.PI * 2,
    radius: 16 + (i % 6) * 14,
    speed: 0.007 + (i % 5) * 0.003,
    size: 7 + (i % 6) * 5,
    alpha: 0.18 + (i % 4) * 0.08,
    bright: i % 3 === 0,
  }));
  function tick(frame, dt = 1/60) {
    const points = getPolygon().split(" ").map(pair => pair.split(",").map(Number));
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.beginPath();
    points.forEach(([x,y], i) => i === 0 ? ctx.moveTo(x,y) : ctx.lineTo(x,y));
    ctx.closePath();
    ctx.clip();
    pulseTime += dt;
    swirlTime += dt * swirlBoost;
    const t = pulseTime;
    hoverT += ((isHovered ? 1 : 0) - hoverT) * (1-Math.exp(-4*dt));
    if (burstT > 0.01) {
      swirlBoost = 1 + burstT * 1.6;
      burstT *= Math.exp(-7*dt);
    } else {
      swirlBoost += (1 - swirlBoost) * (1-Math.exp(-4*dt));
    }
    const hB = 0.78 + hoverT * 0.22;
    ctx.fillStyle = darkStr(1);
    ctx.fillRect(0, 0, W, H);
    if (hoverT > 0.02) {
      const ag = ctx.createRadialGradient(CX, CY, 58, CX, CY, 152);
      ag.addColorStop(0, midStr(0));
      ag.addColorStop(0.5, midStr(0.06 * hoverT));
      ag.addColorStop(1, darkStr(0));
      ctx.fillStyle = ag;
      ctx.fillRect(0, 0, W, H);
    }
    sctx.clearRect(0, 0, W, H);
    for (let arm = 0; arm < 3; arm++) {
      const off2 = (arm / 3) * Math.PI * 2,
        rot = 0.22 + arm * 0.09;
      const isBright = arm === 1;
      for (let step = 0; step < 38; step++) {
        const frac = step / 38;
        const angle = off2 + frac * Math.PI * 3.8 + swirlTime * rot;
        const dist = frac * 95;
        const wx = CX + Math.cos(angle) * dist,
          wy = CY + Math.sin(angle) * dist;
        const sz = (1 - frac) * 28 + 3;
        const al =
          (1 - frac) * (0.1 + hoverT * 0.11) * hB + (arm === 0 ? 0.018 : 0);
        const wg = sctx.createRadialGradient(wx, wy, 0, wx, wy, sz);
        wg.addColorStop(0, isBright ? brightStr(al) : midStr(al));
        wg.addColorStop(1, midStr(0));
        sctx.fillStyle = wg;
        sctx.beginPath();
        sctx.arc(wx, wy, sz, 0, Math.PI * 2);
        sctx.fill();
      }
    }
    ctx.drawImage(swirlOff, 0, 0);
    wisps.forEach((w, i) => {
      const dir = i % 2 === 0 ? 1 : -1;
      const angle =
        w.angle +
        swirlTime * w.speed * dir * (Math.floor(i / 6) + 1) * 1.6;
      const r2 = w.radius + Math.sin(t * 0.9 + i) * 9;
      const wx = CX + Math.cos(angle) * r2,
        wy = CY + Math.sin(angle) * r2;
      const sz =
        w.size * (0.75 + Math.sin(t + i * 0.7) * 0.25) * (1 + hoverT * 0.35);
      const al = w.alpha * hB * (0.65 + Math.sin(t * 1.3 + i) * 0.35);
      const wg = ctx.createRadialGradient(wx, wy, 0, wx, wy, sz);
      wg.addColorStop(0, w.bright ? brightStr(al) : midStr(al));
      wg.addColorStop(1, midStr(0));
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.arc(wx, wy, sz, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.drawImage(vigOff, 0, 0);
    const pulse = 0.78 + Math.sin(t * 2.2) * 0.22;
    const coreR = (42 + hoverT * 14) * pulse;
    const cg = ctx.createRadialGradient(CX, CY, 0, CX, CY, coreR);
    cg.addColorStop(0, brightStr((0.43 + hoverT * 0.13) * pulse * hB));
    cg.addColorStop(0.28, midStr(0.3));
    cg.addColorStop(0.65, midStr(0.07));
    cg.addColorStop(1, midStr(0));
    ctx.fillStyle = cg;
    ctx.fillRect(0, 0, W, H);
    const pr = (4 + hoverT * 3) * pulse;
    const pp = ctx.createRadialGradient(CX, CY, 0, CX, CY, pr * 3.5);
    pp.addColorStop(0, "rgba(255,255,255,0.65)");
    pp.addColorStop(0.35, brightStr(0.85));
    pp.addColorStop(1, brightStr(0));
    ctx.fillStyle = pp;
    ctx.fillRect(0, 0, W, H);
    if (burstT > 0.01) {
      const bf = ctx.createRadialGradient(CX, CY, 0, CX, CY, 135);
      bf.addColorStop(0, brightStr(Math.min(burstT * 0.55, 0.55)));
      bf.addColorStop(0.15, brightStr(burstT * 0.9));
      bf.addColorStop(0.45, midStr(burstT * 0.45));
      bf.addColorStop(1, midStr(0));
      ctx.fillStyle = bf;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }
  _tickers.push(tick);
  return {
    setHovered(v) {
      isHovered = v;
    },
    burst() {
      burstT = 1;
    },
  };
}

// Impact animation uses direct DOM transforms, no Web Animations dependency.
// The map and background move together; the fixed navigation/minimap do not.
const PORTAL_IMPACT = {
  shakePixels: 22,
  shakeDuration: 440,
  enterDelay: 760,
  respectReducedMotion: false
};
let portalEntering = false;
// Browser Back may restore this exact document from its back/forward cache.
window.addEventListener("pageshow", event => {
  if (event.persisted) portalEntering = false;
});
function shakePortalScreen() {
  if (PORTAL_IMPACT.respectReducedMotion &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const layers = ["viewport", "star-canvas", "ambient-layer"]
    .map(id => document.getElementById(id))
    .filter(Boolean)
    .map(el => ({
      el,
      transform: el.style.getPropertyValue("transform"),
      priority: el.style.getPropertyPriority("transform")
    }));
  const started = performance.now();
  function shake(now) {
    const elapsed = Math.max(0, now - started);
    const progress = Math.min(elapsed / PORTAL_IMPACT.shakeDuration, 1);
    if (progress >= 1) {
      for (const {el, transform, priority} of layers) {
        if (transform) el.style.setProperty("transform", transform, priority);
        else el.style.removeProperty("transform");
      }
      return;
    }
    const strength = PORTAL_IMPACT.shakePixels * Math.pow(1-progress, 1.5);
    const x = strength * Math.cos(elapsed * 0.069);
    const y = strength * 0.62 * Math.sin(elapsed * 0.095 + 0.8);
    for (const {el, transform} of layers) {
      el.style.setProperty("transform",
        `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) ${transform}`.trim(),
        "important");
    }
    requestAnimationFrame(shake);
  }
  shake(started);
}

let _uid = 0;
function initPortal(wrapEl) {
  const id = ++_uid;
  const theme = wrapEl.dataset.theme || "arcane";
  const cfg = THEMES[theme] || THEMES.arcane;
  const depth = 24;
  const isTop = wrapEl.classList.contains("boss");
  const portalIdx = Number(wrapEl.dataset.idx);
  const section = COURSE_DATA?.sections?.[portalIdx];
  const comingSoon = section ? section.comingsoon === true : portalIdx > 0;
  const isLocked = comingSoon || wrapEl.classList.contains("locked");
  wrapEl.classList.toggle("coming-soon", comingSoon);
  wrapEl.setAttribute("aria-disabled", String(isLocked));
  const polySize = isTop ? 190 : 155;
  const svgSize = isTop ? 280 : 240;

  if (isLocked) {
    const lid = id;
    const lockedLabel = section?.label || PORTALS[portalIdx]?.label || wrapEl.dataset.label || "Locked";
    const pts = jaggedPoly(120, 120, polySize, depth, 14, 42.7);
    wrapEl.innerHTML = `
      <svg class="portal-svg" id="sv${lid}" width="${svgSize}" height="${svgSize}" viewBox="0 0 240 240" style="cursor:default;overflow:visible;">
        <defs>
          <radialGradient id="lg${lid}" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#28303d" stop-opacity="1"/>
            <stop offset="100%" stop-color="#11141d" stop-opacity="1"/>
          </radialGradient>
        </defs>
        <polygon id="ibg${lid}" fill="url(#lg${lid})"/>
        <polygon id="em${lid}" fill="none" stroke="#69748a" stroke-width="2.2" stroke-linejoin="miter" opacity="0.9"/>
        <polygon id="eh${lid}" fill="none" stroke="rgba(255,255,255,0.08)" stroke-linejoin="miter" stroke-width="0.5"/>
        <g class="portal-lock-icon"
          id="lk${lid}"
          opacity="1"
          transform="translate(0,-10)">

          <path
            d="M100,118 L100,108 A20,20 0 0,1 140,108 L140,118"
            fill="none"
            stroke="#c1c9da"
            stroke-width="5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />

          <rect
            x="93" y="117"
            width="54" height="40"
            rx="6"
            fill="#1e1e2a"
            stroke="#c1c9da"
            stroke-width="4.5"
          />

          <circle cx="120" cy="134" r="6" fill="#c1c9da"/>

          <rect
            x="117" y="134"
            width="6" height="10"
            rx="2"
            fill="#c1c9da"
          />

        </g>

      </svg>
      <span class="portal-name portal-name-locked"></span>
      ${comingSoon ? '<span class="portal-coming-soon">Coming soon</span>' : ''}
    `;
    wrapEl.querySelector(".portal-name").textContent = lockedLabel;
    ["ibg", "em", "eh"].forEach((pfx) => {
      const el = document.getElementById(pfx + lid);
      if (el) el.setAttribute("points", pts);
    });
    return;
  }

  const sectionLabel = section ? section.label : wrapEl.dataset.label || theme;
  const sectionColor = section ? section.color : cfg.bright;
  const sectionKey = section ? section.key : String(portalIdx + 1);

  wrapEl.innerHTML = `
    <button type="button" class="portal-hitbox" style="width:${svgSize}px;height:${svgSize}px">
    <span class="portal-render-stage" style="width:${svgSize}px;height:${svgSize}px">
    <canvas class="portal-canvas" id="cv${id}" width="240" height="240" aria-hidden="true"></canvas>
    <svg class="portal-svg" id="sv${id}" width="${svgSize}" height="${svgSize}" viewBox="0 0 240 240">
      <defs>
          <filter id="fe${id}" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="2.4"/>
        </filter>
        <filter id="fh${id}" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="9" result="b"/>
          <feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
        <filter id="ftxt${id}" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="2.5" result="blur"/>
          <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>
      <polygon id="ha${id}" fill="none" stroke-linejoin="miter" stroke-width="14" filter="url(#fh${id})" opacity="0"/>
      <polygon id="eg${id}" fill="none" stroke-linejoin="miter" stroke-width="3.2" filter="url(#fe${id})" opacity="0.23"/>
      <polygon id="em${id}" fill="none" stroke-linejoin="miter" stroke-width="1.4" opacity="0.86"/>
      <polygon id="eh${id}" fill="none" stroke="rgba(255,255,255,0.4)" stroke-linejoin="miter" stroke-width="0.6"/>

    </svg>
    </span>
    <span class="portal-name portal-name-open"></span>
    </button>
  `;

  const hitbox = wrapEl.querySelector(".portal-hitbox");
  const stage = wrapEl.querySelector(".portal-render-stage");
  hitbox.setAttribute("aria-label", `Open ${sectionLabel}`);
  hitbox.querySelector(".portal-name").textContent = sectionLabel;
  // Inner visuals must not steal the button's pointer or touch events.
  stage.style.pointerEvents = "none";
  const ha = document.getElementById("ha" + id);
  const eg = document.getElementById("eg" + id);
  const em = document.getElementById("em" + id);
  const eh = document.getElementById("eh" + id);
  const canvas = document.getElementById("cv" + id);

  ha.setAttribute("stroke", cfg.bright);
  eg.setAttribute("stroke", cfg.edge);
  em.setAttribute("stroke", cfg.edgeM);

  let seedA = Math.random() * 999,
    seedB = seedA + 40 + Math.random() * 60;
  let pA = jaggedPoly(120, 120, polySize, 19, 14, seedA);
  let pB = jaggedPoly(120, 120, polySize, 19, 14, seedB);
  let mT = 0,
    hov = false;
  let svgScale = 1,
    svgScaleTarget = 1;
  let haOpacity = 0,
    haOpacityTarget = 0;
  let edgeGlowW = 7,
    edgeGlowWTarget = 7;
  let clickPhase = "idle",
    clickT = 0;

  function ss(x) {
    return x * x * (3 - 2 * x);
  }
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }
  function interpPts(a, b, t) {
    const av = a.split(" ").map((s) => s.split(",").map(Number));
    const bv = b.split(" ").map((s) => s.split(",").map(Number));
    return av
      .map(
        ([ax, ay], i) =>
          (ax + (bv[i][0] - ax) * t).toFixed(1) +
          "," +
          (ay + (bv[i][1] - ay) * t).toFixed(1),
      )
      .join(" ");
  }
  let currentPolygon = pA;
  function setPoly(pts) {
    currentPolygon = pts;
    [ha, eg, em, eh].forEach((el) => el.setAttribute("points", pts));
  }
  setPoly(pA);

  function animLoop(frame, dt = 1/60) {
    {
      mT += dt * (hov ? 0.68 : 0.48);
      if (mT >= 1) {
        mT = 0;
        seedA = seedB;
        pA = pB;
        seedB = seedA + 25 + Math.random() * 45;
        pB = jaggedPoly(120, 120, polySize, hov ? 23 : 19, 14, seedB);
      }
      setPoly(interpPts(pA, pB, ss(mT)));
    }
    if (clickPhase === "compress") {
      clickT += dt / 0.105;
      svgScaleTarget = lerp(1, 0.68, ss(Math.min(clickT, 1)));
      if (clickT >= 1) {
        clickPhase = "explode";
        clickT = 0;
      }
    } else if (clickPhase === "explode") {
      clickT += dt / 0.14;
      svgScaleTarget = lerp(0.68, 1.36, ss(Math.min(clickT, 1)));
      edgeGlowWTarget = 3 + (1 - Math.min(clickT,1)) * 3;
      if (clickT >= 1) {
        clickPhase = "settle";
        clickT = 0;
      }
    } else if (clickPhase === "settle") {
      clickT += dt / 0.32;
      svgScaleTarget = lerp(1.36, 1, ss(Math.min(clickT, 1)));
      if (clickT >= 1) {
        clickPhase = "idle";
        svgScaleTarget = hov ? 1.035 : 1;
      }
    } else {
      svgScaleTarget = hov ? 1.035 : 1;
    }
    const ease = 1 - Math.exp(-(clickPhase === "idle" ? 8 : 38) * dt);
    svgScale += (svgScaleTarget - svgScale) * ease;
    stage.style.transform = `scale(${svgScale.toFixed(4)})`;
    ha.setAttribute("opacity", "0");
    const edgePulse = clickPhase === "explode" ? 0.36 * Math.sin(Math.PI * Math.min(clickT, 1)) : 0;
    eg.setAttribute("opacity", ((hov ? 0.30 : 0.20) + edgePulse).toFixed(2));

  }
  _tickers.push(animLoop);

  const ren = makeRenderer(canvas, cfg, () => currentPolygon);

  wrapEl.addEventListener("mouseenter", () => {
    hov = true;
    wrapEl.classList.add("hovered");
    ren.setHovered(true);

  });
  wrapEl.addEventListener("mouseleave", () => {
    hov = false;
    wrapEl.classList.remove("hovered");
    ren.setHovered(false);

  });
  hitbox.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (portalEntering || wrapEl.classList.contains("locked") || section?.comingsoon || !section) return;

    portalEntering = true;
    clickPhase = "compress";
    clickT = 0;

    // Start the visible shake synchronously in the actual click handler.
    // A failure in the optional effects must not block lesson navigation.
    try { shakePortalScreen(); } catch (err) { console.warn("Portal shake:", err); }
    setTimeout(() => {
      try {
        ren.burst();
        flashOverlay.style.background = cfg.edge + "66";
        flashOverlay.classList.remove("flash");
        void flashOverlay.offsetWidth;
        flashOverlay.classList.add("flash");
      } catch (err) {
        console.warn("Portal burst:", err);
      }
    }, 105);
    try {
      localStorage.setItem("asl_current_section", sectionKey);
    } catch (e) {}
    setTimeout(() => {
      window.location.href = `course_video/course_video.html?section=${encodeURIComponent(sectionKey)}`;
    }, PORTAL_IMPACT.enterDelay);
  });
}

function unlockNextPortal() {
  const wraps = Array.from(document.querySelectorAll(".portal-wrap"));
  const nextWrap = wraps[unlockedCount];
  if (!nextWrap || COURSE_DATA?.sections?.[unlockedCount]?.comingsoon || !nextWrap.classList.contains("locked")) return;

  nextWrap.style.opacity = "0";
  nextWrap.style.transition =
    "opacity 0.9s ease, transform 0.9s cubic-bezier(0.34,1.56,0.64,1)";
  nextWrap.style.transform = "translate(-50%,-50%) scale(0.4)";
  nextWrap.classList.remove("locked");
  nextWrap.innerHTML = "";
  initPortal(nextWrap);

  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      nextWrap.style.opacity = "1";
      nextWrap.style.transform = "translate(-50%,-50%) scale(1)";
    }),
  );

  unlockedCount++;
  saveProgress(unlockedCount);

  const theme = nextWrap.dataset.theme || "arcane";
  const cfg = THEMES[theme] || THEMES.arcane;
  setTimeout(() => {
    flashOverlay.style.background = cfg.flash;
    flashOverlay.classList.remove("flash");
    void flashOverlay.offsetWidth;
    flashOverlay.classList.add("flash");
  }, 200);
}

function applyInitialLockState() {
  document.querySelectorAll(".portal-wrap").forEach((wrap, i) => {
    const comingSoon = COURSE_DATA?.sections?.[i]?.comingsoon === true;
    wrap.classList.toggle("coming-soon", comingSoon);
    wrap.classList.toggle("locked", comingSoon || i >= unlockedCount);
  });
}

// Progress is tracked in localStorage; the seven decorative dots are not needed.
document.getElementById("progress-bar")?.remove();

const WORLD_W = 3200;
const WORLD_H = 3200;
const MM_W = 88;
const MM_H = 88;

const PORTALS = [
  {x: 700, y: 2680, color: "34,221,136", label: "Foundations"},
  {x: 2780, y: 2620, color: "68,153,255", label: "Everyday Vocab"},
  {x: 1100, y: 2100, color: "255,170,34", label: "Quantity & Time"},
  {x: 2150, y: 1780, color: "255,85,51", label: "Actions & Feelings"},
  {x: 680, y: 1480, color: "102,204,0", label: "ASL Grammar"},
  {x: 2600, y: 1080, color: "180,0,34", label: "Conversation"},
  {x: 1600, y: 310, color: "140,60,255", label: "Fluency"},
];

let currentPortalIdx = 0;

const viewport = document.getElementById("viewport");
const world = document.getElementById("world");
const mmVPBox = document.getElementById("mm-viewport-box");
const minimap = document.getElementById("minimap");
const flashOverlay = document.getElementById("flashOverlay");
const navIndex = document.getElementById("nav-index");

let tx = 0,
  ty = 0,
  camScale = 1;
let dragging = false,
  startX,
  startY,
  startTx,
  startTy;
let isFlying = false;
let mapMode = false;

world.style.transformOrigin = "0 0";

let cameraEndTimer;
function commitTransform(animated, duration) {
  const dur = duration !== undefined ? duration : animated ? 0.82 : 0;
  clearTimeout(cameraEndTimer);
  isFlying = animated;
  world.style.transition = animated
    ? `transform ${dur}s cubic-bezier(0.4,0,0.2,1)`
    : "none";
  world.style.transform = `translate(${tx}px,${ty}px) scale(${camScale})`;
  updateMinimap();
  if (animated) {
    cameraEndTimer = setTimeout(() => {
      world.style.transition = "none";
      isFlying = false;
      updateMinimap();
    }, dur * 1000 + 50);
  }
}

function clampCamera() {
  const sw = WORLD_W * camScale,
    sh = WORLD_H * camScale;
  const vw = window.innerWidth,
    vh = window.innerHeight;
  tx = Math.max(
    sw < vw ? (vw - sw) / 2 : -(sw - vw),
    Math.min(sw < vw ? (vw - sw) / 2 : 0, tx),
  );
  ty = Math.max(
    sh < vh ? (vh - sh) / 2 : -(sh - vh),
    Math.min(sh < vh ? (vh - sh) / 2 : 0, ty),
  );
}

function flyToPoint(wx, wy, targetScale, animated, duration) {
  camScale = targetScale;
  tx = window.innerWidth / 2 - wx * camScale;
  ty = window.innerHeight / 2 - wy * camScale;
  clampCamera();
  commitTransform(animated, duration);
}

function centerOnPortal(idx, animated) {
  mapMode = false;
  viewport.classList.remove("map-mode");
  const p = PORTALS[idx];
  flyToPoint(p.x, p.y, 1, animated, 0.82);
  currentPortalIdx = idx;
  navIndex.textContent = idx + 1 + " / " + PORTALS.length;
}

function flyToMap() {
  mapMode = true;
  viewport.classList.add("map-mode");
  const pad = 60;
  const targetScale = Math.min(
    Math.max(1, window.innerWidth - pad * 2) / WORLD_W,
    Math.max(1, window.innerHeight - pad * 2) / WORLD_H,
  );
  camScale = targetScale;
  tx = (window.innerWidth - WORLD_W * camScale) / 2;
  ty = (window.innerHeight - WORLD_H * camScale) / 2;
  commitTransform(true, 0.85);
  navIndex.textContent = "· / " + PORTALS.length;
}

function exitMapToPortal(idx) {
  mapMode = false;
  viewport.classList.remove("map-mode");
  const p = PORTALS[idx];
  flyToPoint(p.x, p.y, 1, true, 0.85);
  currentPortalIdx = idx;
  navIndex.textContent = idx + 1 + " / " + PORTALS.length;
}

function applyTransform(animated) {
  clampCamera();
  commitTransform(animated);
}

function updateMinimap() {
  const w = world.getBoundingClientRect();
  const v = viewport.getBoundingClientRect();
  if (!w.width || !w.height) return;
  const clamp01 = n => Math.max(0, Math.min(1, n));
  const left = clamp01((v.left - w.left) / w.width);
  const right = clamp01((v.right - w.left) / w.width);
  const top = clamp01((v.top - w.top) / w.height);
  const bottom = clamp01((v.bottom - w.top) / w.height);
  mmVPBox.style.left = left * 100 + "%";
  mmVPBox.style.top = top * 100 + "%";
  mmVPBox.style.width = (right-left) * 100 + "%";
  mmVPBox.style.height = (bottom-top) * 100 + "%";
}

_tickers.push(() => { if (isFlying) updateMinimap(); });

PORTALS.forEach((p) => {
  const dot = document.createElement("div");
  dot.className = "mm-dot";
  dot.style.left = (p.x / WORLD_W) * 100 + "%";
  dot.style.top = (p.y / WORLD_H) * 100 + "%";
  dot.style.background = `rgb(${p.color})`;
  dot.style.boxShadow = `0 0 5px rgb(${p.color})`;
  minimap.appendChild(dot);
});

applyInitialLockState();
flyToMap();

viewport.addEventListener("mousedown", (e) => {
  if (e.target.closest(".portal-wrap")) return;
  if (isFlying) return;
  if (mapMode) {
    const worldX = (e.clientX - tx) / camScale;
    const worldY = (e.clientY - ty) / camScale;
    let bestIdx = currentPortalIdx,
      bestDist = Infinity;
    PORTALS.forEach((p, i) => {
      const d = Math.hypot(p.x - worldX, p.y - worldY);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    });
    exitMapToPortal(bestIdx);
    return;
  }
  dragging = true;
  startX = e.clientX;
  startY = e.clientY;
  startTx = tx;
  startTy = ty;
  viewport.classList.add("panning");
});
window.addEventListener("mousemove", (e) => {
  if (!dragging) return;
  tx = startTx + (e.clientX - startX);
  ty = startTy + (e.clientY - startY);
  applyTransform(false);
});
window.addEventListener("mouseup", () => {
  dragging = false;
  viewport.classList.remove("panning");
});

let touchStartX, touchStartY, touchStartTx, touchStartTy;
viewport.addEventListener(
  "touchstart",
  (e) => {
    touchStartX = e.target.closest(".portal-hitbox") ? null : e.touches[0].clientX;
    if (touchStartX === null) return;
    touchStartY = e.touches[0].clientY;
    touchStartTx = tx;
    touchStartTy = ty;
  },
  {passive: true},
);
viewport.addEventListener(
  "touchmove",
  (e) => {
    if (touchStartX === null || touchStartX === undefined) return;
    tx = touchStartTx + (e.touches[0].clientX - touchStartX);
    ty = touchStartTy + (e.touches[0].clientY - touchStartY);
    applyTransform(false);
  },
  {passive: true},
);

viewport.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    tx -= e.deltaX;
    ty -= e.deltaY;
    applyTransform(false);
  },
  {passive: false},
);

window.addEventListener("resize", () => {
  if (mapMode) { flyToMap(); return; }
  clampCamera();
  commitTransform(false);
  updateMinimap();
});

function installCourseNavigation() {
  const oldCourses = document.getElementById("btn-courses");
  const homeHref = "../index.html";
  oldCourses?.closest(".nav-row")?.remove();
  document.getElementById("btn-home")?.remove();
  const nav = document.createElement("nav");
  nav.className = "course-icon-nav map-icon-nav";
  nav.setAttribute("aria-label", "Course navigation");
  nav.innerHTML = `
    <a class="course-icon-btn" href="${homeHref}" title="All courses" aria-label="All courses"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 21v-7h6v7"/></svg></a>
    <button type="button" class="course-icon-btn is-current" id="btn-tree-map" title="Course tree" aria-label="Course tree" aria-current="page"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3-6 7h3l-5 6h6v5h4v-5h6l-5-6h3z"/></svg></button>
  `;
  document.body.appendChild(nav);
  nav.querySelector("#btn-tree-map").addEventListener("click", flyToMap);
}
installCourseNavigation();
document
  .getElementById("btn-current")
  .addEventListener("click", () => centerOnPortal(unlockedCount - 1, true));
document
  .getElementById("btn-prev")
  .addEventListener("click", () =>
    centerOnPortal(
      (currentPortalIdx - 1 + PORTALS.length) % PORTALS.length,
      true,
    ),
  );
document
  .getElementById("btn-next")
  .addEventListener("click", () =>
    centerOnPortal((currentPortalIdx + 1) % PORTALS.length, true),
  );

loadCourseData().then(() => {
  if (COURSE_DATA && COURSE_DATA.sections) {
    // Restore access if an already-completed section's successor is released later.
    let done = [];
    try { done = JSON.parse(localStorage.getItem("asl_video_progress_v2") || "[]"); } catch {}
    if (!Array.isArray(done)) done = [];
    let available = 0;
    for (const sec of COURSE_DATA.sections.slice(0, PORTALS.length)) {
      if (sec.comingsoon) break;
      if (available > 0 && available >= unlockedCount) {
        const previous = COURSE_DATA.sections[available - 1];
        if (!done.includes(previous.videos[previous.videos.length - 1]?.id)) break;
      }
      available++;
    }
    unlockedCount = Math.max(1, available);
    applyInitialLockState();
    injectWorldDecorations();
    document.querySelectorAll(".portal-wrap").forEach((el, i) => {
      const sec = COURSE_DATA.sections[i];
      if (sec) {
        el.dataset.theme = sec.theme;
        el.dataset.label = sec.label;
      }
      try { initPortal(el); } catch (err) {
        console.error("Portal rendering failed:", i, err);
        el.textContent = sec?.label || PORTALS[i]?.label || "Section";
      }
    });
    injectCurrentLessonBadge();
  } else {
    document.querySelectorAll(".portal-wrap").forEach((el) => {
      el.classList.add("locked");
      initPortal(el);
    });
  }
});

function injectCurrentLessonBadge() {
  const savedSection = localStorage.getItem("asl_current_section");
  const savedVideo = localStorage.getItem("asl_current_video");
  if (!savedSection || !COURSE_DATA) return;

  const secIdx = COURSE_DATA.sections.findIndex((s) => s.key === savedSection);
  if (secIdx < 0) return;

  const section = COURSE_DATA.sections[secIdx];
  let vidIdx = savedVideo
    ? section.videos.findIndex((v) => v.id === savedVideo)
    : 0;
  if (vidIdx < 0) vidIdx = 0;

  const video = section.videos[vidIdx];
  if (!video) return;

  const wraps = document.querySelectorAll(".portal-wrap");
  const targetWrap = wraps[secIdx];
  if (!targetWrap || targetWrap.classList.contains("locked")) return;

  const badge = document.createElement("div");
  badge.className = "portal-current-lesson";
  badge.innerHTML = `
    <div class="pcl-eyebrow">Current Lesson</div>
    <div class="pcl-title"></div>
  `;
  badge.querySelector(".pcl-title").textContent = video.title;
  badge.style.setProperty("--pcl-color", section.color);
  targetWrap.appendChild(badge);
}

function injectWorldDecorations() {
  const sections = COURSE_DATA.sections;
  const positions = PORTALS;
  const svg = document.getElementById("path-svg");

  let svgContent = "";

  const pathControlPoints = [
    {cx1: 1400, cy1: 2750, cx2: 2200, cy2: 2700},
    {cx1: 2400, cy1: 2500, cx2: 1400, cy2: 2200},
    {cx1: 1300, cy1: 1950, cx2: 1900, cy2: 1850},
    {cx1: 1800, cy1: 1700, cx2: 900, cy2: 1600},
    {cx1: 800, cy1: 1300, cx2: 2000, cy2: 1150},
    {cx1: 2400, cy1: 900, cx2: 1900, cy2: 600},
  ];

  for (let i = 0; i < positions.length - 1; i++) {
    const a = positions[i],
      b = positions[i + 1];
    const rgb = sections[i].portalColor;
    const cp = pathControlPoints[i];
    svgContent += `<path d="M${a.x},${a.y} C${cp.cx1},${cp.cy1} ${cp.cx2},${cp.cy2} ${b.x},${b.y}"
      stroke="rgba(${rgb},0.55)" stroke-width="5" fill="none" stroke-dasharray="9 12"/>\n`;
  }

  positions.forEach((p, i) => {
    const rgb = sections[i].portalColor;
    const isTop = i === sections.length - 1;
    const op1 = isTop ? 0.24 : 0.22,
      op2 = isTop ? 0.24 : 0.14;
    const sw1 = 1.6,
      sw2 = isTop ? 1.6 : 1.0;
    if (isTop) {
      svgContent += `<line x1="${p.x}" y1="${p.y}" x2="${p.x - 40}" y2="${p.y - 62}" stroke="rgba(${rgb},${op1})" stroke-width="${sw1}" stroke-linecap="round"/>
<line x1="${p.x}" y1="${p.y}" x2="${p.x + 40}" y2="${p.y - 64}" stroke="rgba(${rgb},${op1})" stroke-width="${sw1}" stroke-linecap="round"/>
<line x1="${p.x}" y1="${p.y}" x2="${p.x}" y2="${p.y - 72}" stroke="rgba(${rgb},0.16)" stroke-width="1.2" stroke-linecap="round"/>\n`;
    } else {
      svgContent += `<line x1="${p.x}" y1="${p.y}" x2="${p.x - 18}" y2="${p.y + 66}" stroke="rgba(${rgb},${op1})" stroke-width="${sw1}" stroke-linecap="round"/>
<line x1="${p.x}" y1="${p.y}" x2="${p.x + 20}" y2="${p.y + 62}" stroke="rgba(${rgb},${op2})" stroke-width="${sw2}" stroke-linecap="round"/>\n`;
    }
  });

  svg.innerHTML = svgContent;
}

(function () {
  const canvas = document.getElementById("star-canvas");
  const ctx = canvas.getContext("2d");
  let W,
    H,
    stars = [],
    shootingStars = [];
  function resize() {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }
  window.addEventListener("resize", resize);
  resize();
  function initStars() {
    stars = [];
    const count = Math.floor((W * H) / 2200);
    for (let i = 0; i < count; i++) {
      const tier = Math.random();
      stars.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r:
          tier > 0.92
            ? 1.4 + Math.random() * 0.8
            : tier > 0.7
              ? 0.8 + Math.random() * 0.5
              : 0.3 + Math.random() * 0.4,
        baseAlpha: 0.15 + Math.random() * 0.75,
        twinkleSpeed: 0.5 + Math.random() * 2.5,
        twinkleOffset: Math.random() * Math.PI * 2,
        color: (() => {
          const r = Math.random();
          return r > 0.93
            ? [180, 200, 255]
            : r > 0.87
              ? [255, 240, 200]
              : r > 0.82
                ? [200, 160, 255]
                : [220, 220, 240];
        })(),
      });
    }
  }
  initStars();
  window.addEventListener("resize", initStars);
  function spawnShooting() {
    if (shootingStars.length < 3 && Math.random() < 0.004) {
      const angle = -0.3 + Math.random() * 0.4;
      shootingStars.push({
        x: Math.random() * W,
        y: Math.random() * H * 0.5,
        vx: Math.cos(angle) * (4 + Math.random() * 6),
        vy: Math.sin(angle) * (4 + Math.random() * 6) + 1.5,
        len: 60 + Math.random() * 100,
        alpha: 0.8 + Math.random() * 0.2,
        life: 1.0,
      });
    }
  }
  let frame = 0;
  function draw() {
    ctx.clearRect(0, 0, W, H);
    const t = frame * 0.016;
    stars.forEach((s) => {
      const tw = 0.5 + 0.5 * Math.sin(t * s.twinkleSpeed + s.twinkleOffset);
      const al = s.baseAlpha * (0.45 + 0.55 * tw);
      const [r, g, b] = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${r},${g},${b},${al.toFixed(3)})`;
      ctx.fill();
      if (s.r > 1.0 && al > 0.5) {
        const grd = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 3.5);
        grd.addColorStop(0, `rgba(${r},${g},${b},${(al * 0.3).toFixed(3)})`);
        grd.addColorStop(1, `rgba(${r},${g},${b},0)`);
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * 3.5, 0, Math.PI * 2);
        ctx.fillStyle = grd;
        ctx.fill();
      }
    });
    spawnShooting();
    shootingStars = shootingStars.filter((s) => s.life > 0.01);
    shootingStars.forEach((s) => {
      s.x += s.vx;
      s.y += s.vy;
      s.life *= 0.94;
      const g = ctx.createLinearGradient(
        s.x - (s.vx * s.len) / 6,
        s.y - (s.vy * s.len) / 6,
        s.x,
        s.y,
      );
      g.addColorStop(0, `rgba(255,255,255,0)`);
      g.addColorStop(1, `rgba(255,255,255,${(s.alpha * s.life).toFixed(3)})`);
      ctx.beginPath();
      ctx.moveTo(s.x - (s.vx * s.len) / 6, s.y - (s.vy * s.len) / 6);
      ctx.lineTo(s.x, s.y);
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });
    frame++;
    requestAnimationFrame(draw);
  }
  draw();
})();

(function () {
  const layer = document.getElementById("ambient-layer");
  const blobs = [
    {
      color: "60,20,120",
      size: 600,
      x: 10,
      y: 5,
      dur: 38,
      op: [0.045, 0.085],
      dx: ["30px", "-20px"],
      dy: ["20px", "40px"],
    },
    {
      color: "0,40,120",
      size: 500,
      x: 75,
      y: 15,
      dur: 52,
      op: [0.035, 0.065],
      dx: ["-40px", "15px"],
      dy: ["30px", "-25px"],
    },
    {
      color: "80,10,60",
      size: 450,
      x: 45,
      y: 60,
      dur: 45,
      op: [0.04, 0.07],
      dx: ["20px", "-35px"],
      dy: ["-30px", "20px"],
    },
    {
      color: "20,80,60",
      size: 400,
      x: 20,
      y: 80,
      dur: 60,
      op: [0.025, 0.055],
      dx: ["35px", "-10px"],
      dy: ["-20px", "30px"],
    },
    {
      color: "100,30,20",
      size: 480,
      x: 80,
      y: 70,
      dur: 42,
      op: [0.03, 0.06],
      dx: ["-25px", "30px"],
      dy: ["25px", "-40px"],
    },
    {
      color: "40,60,140",
      size: 550,
      x: 55,
      y: 35,
      dur: 56,
      op: [0.03, 0.055],
      dx: ["15px", "-30px"],
      dy: ["-35px", "15px"],
    },
  ];
  blobs.forEach((b, i) => {
    const el = document.createElement("div");
    el.className = "nebula-blob";
    el.style.cssText = `width:${b.size}px;height:${b.size * 0.7}px;left:${b.x}%;top:${b.y}%;
        background:radial-gradient(ellipse at center,rgba(${b.color},0.18) 0%,rgba(${b.color},0.06) 50%,transparent 75%);
        --nb-op-lo:${b.op[0]};--nb-op-hi:${b.op[1]};--dx1:${b.dx[0]};--dy1:${b.dy[0]};--dx2:${b.dx[1]};--dy2:${b.dy[1]};
        animation-duration:${b.dur}s;animation-delay:${-i * 7.3}s;opacity:${b.op[0]};`;
    layer.appendChild(el);
  });
})();

(function () {
  const colors = [
    "140,60,255",
    "34,221,136",
    "68,153,255",
    "255,170,34",
    "255,85,51",
    "102,204,0",
  ];
  for (let i = 0; i < 28; i++) {
    const el = document.createElement("div");
    el.className = "dust-mote";
    const size = 1 + Math.random() * 2.5,
      color = colors[Math.floor(Math.random() * colors.length)];
    const op = 0.1 + Math.random() * 0.3,
      dur = 12 + Math.random() * 24;
    el.style.cssText = `width:${size}px;height:${size}px;left:${Math.random() * 100}%;top:${20 + Math.random() * 70}%;
        background:rgba(${color},0.8);box-shadow:0 0 ${size * 3}px rgba(${color},0.6);
        --mote-op:${op};--mote-dx:${(Math.random() - 0.5) * 80}px;--mote-dy:${-40 - Math.random() * 120}px;
        animation-duration:${dur}s;animation-delay:${-Math.random() * dur}s;filter:blur(${size > 2 ? 0.5 : 0}px);`;
    document.body.appendChild(el);
  }
})();

/* ============================================================
   LESSON CONTENT RENDERER
   ------------------------------------------------------------
   Given a lesson entry from course-data.json, renders the right
   content into a container element based on the entry's `type`:

     "video"      -> embeds the YouTube clip
     "flashcards" -> fetches the folder's manifest.json and
                     renders a grid of flip-cards (front = parsed
                     file name, back = the .mp4 clip)
     anything else -> a simple placeholder (article/drill/test/
                       reference/dialogue aren't wired up yet)

   Call renderLessonContent(video, containerEl) from wherever the
   lesson is actually opened (e.g. course_video.js). Also exposed
   as window.renderLessonContent for that page to use.
   ============================================================ */

function parseFlashcardLabel(filename) {
  const noExt = filename.replace(/\.[^/.]+$/, "");
  const decoded = decodeURIComponent(noExt);
  return decoded.replace(/[_-]+/g, " ").trim().replace(/\s+/g, " ");
}

function youtubeEmbedUrl(url) {
  try {
    const u = new URL(url);
    let id = "";
    if (u.hostname.includes("youtu.be")) {
      id = u.pathname.slice(1);
    } else if (u.searchParams.get("v")) {
      id = u.searchParams.get("v");
    } else {
      const m = u.pathname.match(/\/embed\/([^/?]+)/);
      if (m) id = m[1];
    }
    return id ? `https://www.youtube.com/embed/${id}` : url;
  } catch (e) {
    return url;
  }
}

function renderVideoLesson(video, container) {
  container.innerHTML = "";
  const wrap = document.createElement("div");
  wrap.className = "lesson-video-wrap";
  const iframe = document.createElement("iframe");
  iframe.className = "lesson-video-frame";
  iframe.src = youtubeEmbedUrl(video.youtube);
  iframe.title = video.title || "Lesson video";
  iframe.allow =
    "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
  iframe.allowFullscreen = true;
  wrap.appendChild(iframe);
  container.appendChild(wrap);
}

function buildFlashcard(filename, folder) {
  const label = parseFlashcardLabel(filename);
  const src = folder + filename;

  const cardEl = document.createElement("div");
  cardEl.className = "fc-card";
  cardEl.setAttribute("role", "button");
  cardEl.setAttribute("tabindex", "0");
  cardEl.setAttribute("aria-label", `Flashcard: ${label}`);

  const inner = document.createElement("div");
  inner.className = "fc-card-inner";

  const front = document.createElement("div");
  front.className = "fc-face fc-front";
  const frontText = document.createElement("span");
  frontText.className = "fc-front-text";
  frontText.textContent = label;
  front.appendChild(frontText);

  const back = document.createElement("div");
  back.className = "fc-face fc-back";
  const vid = document.createElement("video");
  vid.className = "fc-video";
  vid.src = src;
  vid.controls = true;
  vid.playsInline = true;
  vid.preload = "none";
  back.appendChild(vid);

  inner.appendChild(front);
  inner.appendChild(back);
  cardEl.appendChild(inner);

  const toggle = () => {
    const flipping = !cardEl.classList.contains("is-flipped");
    cardEl.classList.toggle("is-flipped", flipping);
    if (flipping) {
      vid.currentTime = 0;
      vid.play().catch(() => {});
    } else {
      vid.pause();
    }
  };
  cardEl.addEventListener("click", toggle);
  cardEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggle();
    }
  });

  return cardEl;
}

async function renderFlashcardLesson(video, container) {
  container.innerHTML = `<div class="fc-state fc-state-loading">Loading flashcards…</div>`;
  const folder =
    video.folder && video.folder.endsWith("/")
      ? video.folder
      : `${video.folder || ""}/`;

  try {
    const res = await fetch(`${folder}manifest.json`);
    if (!res.ok) throw new Error(`Manifest fetch failed: ${res.status}`);
    const data = await res.json();
    const files = Array.isArray(data) ? data : data.files;
    if (!Array.isArray(files) || files.length === 0) {
      throw new Error("Manifest contained no files");
    }

    container.innerHTML = "";
    const grid = document.createElement("div");
    grid.className = "fc-grid";
    files.forEach((filename) => {
      grid.appendChild(buildFlashcard(filename, folder));
    });
    container.appendChild(grid);
  } catch (err) {
    console.error("Flashcard load error:", err);
    container.innerHTML = `<div class="fc-state fc-state-error">Couldn't load flashcards${
      err.message ? `: ${err.message}` : ""
    }</div>`;
  }
}

function renderFallbackLesson(video, container) {
  container.innerHTML = "";
  const el = document.createElement("div");
  el.className = "lesson-fallback";
  el.innerHTML = `
    <div class="lesson-fallback-type">${(video.type || "content").toUpperCase()}</div>
    <div class="lesson-fallback-title">${video.title || ""}</div>
  `;
  container.appendChild(el);
}

function renderLessonContent(video, container) {
  if (!video || !container) return;
  switch (video.type) {
    case "video":
      return renderVideoLesson(video, container);
    case "flashcards":
      return renderFlashcardLesson(video, container);
    default:
      return renderFallbackLesson(video, container);
  }
}

window.renderLessonContent = renderLessonContent;