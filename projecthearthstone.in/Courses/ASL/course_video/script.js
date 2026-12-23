(function () {
  const canvas = document.getElementById("star-canvas");
  const ctx = canvas.getContext("2d");
  let W,
    H,
    stars = [];
  function resize() {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
    stars = [];
    const n = Math.floor((W * H) / 2800);
    for (let i = 0; i < n; i++) {
      const t = Math.random();
      stars.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r:
          t > 0.92
            ? 1.3 + Math.random() * 0.7
            : t > 0.7
              ? 0.7 + Math.random() * 0.4
              : 0.2 + Math.random() * 0.35,
        a: 0.1 + Math.random() * 0.6,
        sp: 0.4 + Math.random() * 2.2,
        ph: Math.random() * Math.PI * 2,
        col:
          Math.random() > 0.88
            ? [180, 200, 255]
            : Math.random() > 0.8
              ? [200, 160, 255]
              : [215, 215, 238],
      });
    }
  }
  window.addEventListener("resize", resize);
  resize();
  let f = 0;
  (function draw() {
    ctx.clearRect(0, 0, W, H);
    const t = f++ * 0.016;
    stars.forEach((s) => {
      const al = s.a * (0.45 + 0.55 * Math.sin(t * s.sp + s.ph));
      const [r, g, b] = s.col;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${r},${g},${b},${al.toFixed(3)})`;
      ctx.fill();
    });
    requestAnimationFrame(draw);
  })();
})();

const LS_VIDEO_PROGRESS = "asl_video_progress_v2";
const LS_PORTAL_PROGRESS = "asl_progress_v2";

function lsGet(key) {
  try {
    return localStorage.getItem(key);
  } catch (e) {
    return null;
  }
}
function lsSet(key, val) {
  try {
    localStorage.setItem(key, val);
  } catch (e) {}
}

function loadCompletedVideos() {
  try {
    const raw = lsGet(LS_VIDEO_PROGRESS);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}
function saveCompletedVideos(arr) {
  lsSet(LS_VIDEO_PROGRESS, JSON.stringify(arr));
}
function markVideoComplete(videoId) {
  const done = loadCompletedVideos();
  if (!done.includes(videoId)) {
    done.push(videoId);
    saveCompletedVideos(done);
  }
}
function isVideoCompleted(videoId) {
  return loadCompletedVideos().includes(videoId);
}

function buildGlobalVideoList(sections) {
  const list = [];
  sections.forEach((sec) =>
    sec.videos.forEach((v) => list.push({...v, sectionKey: sec.key})),
  );
  return list;
}
function isVideoUnlocked(videoId, globalList) {
  const idx = globalList.findIndex((v) => v.id === videoId);
  if (idx < 0 || courseData?.sections.find(sec => sec.key === globalList[idx].sectionKey)?.comingsoon) return false;
  if (idx === 0) return true;
  return isVideoCompleted(globalList[idx - 1].id);
}

let courseData = null;
let currentSection = null;
let currentVideoIdx = 0;
let globalVideoList = [];

function applyTheme(section) {
  const root = document.documentElement;
  root.style.setProperty("--col", section.color);
  root.style.setProperty("--col-dim", hexToRgba(section.color, 0.15));
  const [r, g, b] = section.portalColor.split(",").map(Number);
  root.style.setProperty("--col-shadow", `rgba(${r},${g},${b},0.18)`);
  const name = document.getElementById("sidebar-section-name");
  name.textContent = section.label;
  name.style.color = section.color;
  name.style.textShadow = "none";
  document.getElementById("sidebar-section-desc").textContent =
    section.description;
  document.title = `ASL Mastery — ${section.label}`;
}

function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function updateProgressBar() {}

function buildSectionTabs(activeSection) {
  const container = document.getElementById("section-tabs");
  container.innerHTML = "";
  courseData.sections.forEach((sec) => {
    const isLocked = !isVideoUnlocked(sec.videos[0].id, globalVideoList);
    const isActive = sec.key === activeSection.key;
    const btn = document.createElement("button");
    btn.className =
      "section-tab" + (isActive ? " active" : "") + (isLocked ? " locked" : "");
    const dot = document.createElement("span");
    dot.className = "tab-dot";
    dot.style.background = isLocked ? "transparent" : sec.color;
    dot.style.borderColor = sec.color;
    dot.style.color = sec.color;
    const label = document.createElement("span");
    label.className = "tab-label";
    label.textContent = sec.label;
    btn.appendChild(dot);
    btn.appendChild(label);
    btn.disabled = isLocked;
    if (sec.comingsoon) {
      btn.classList.add("coming-soon");
      const badge = document.createElement("span");
      badge.className = "tab-coming-soon";
      badge.textContent = "Coming soon";
      btn.appendChild(badge);
    } else if (isLocked) {
      const lockIcon = document.createElement("span");
      lockIcon.className = "tab-lock-icon";
      lockIcon.innerHTML = `<svg width="11" height="13" viewBox="0 0 11 13" fill="none">
        <path d="M3 6V4.5a2.5 2.5 0 015 0V6" stroke="rgba(255,255,255,0.5)" stroke-width="1.4" stroke-linecap="round"/>
        <rect x="1" y="6" width="9" height="6.5" rx="2" fill="rgba(255,255,255,0.07)" stroke="rgba(255,255,255,0.35)" stroke-width="1.2"/>
        <circle cx="5.5" cy="9.2" r="1.2" fill="rgba(255,255,255,0.4)"/>
      </svg>`;
      btn.appendChild(lockIcon);
    } else {
      btn.addEventListener("click", () => switchSection(sec));
    }
    container.appendChild(btn);
  });
}

function buildVideoList(section, activeIdx) {
  const container = document.getElementById("video-list");
  container.innerHTML = "";
  section.videos.forEach((video, i) => {
    const unlocked = isVideoUnlocked(video.id, globalVideoList);
    const completed = isVideoCompleted(video.id);
    const isActive = i === activeIdx;
    const btn = document.createElement("button");
    btn.className =
      "video-item" + (isActive ? " active" : "") + (!unlocked ? " locked" : "");
    const num = document.createElement("span");
    num.className = "video-num";
    num.textContent = String(i + 1).padStart(2, "0");
    const info = document.createElement("div");
    info.className = "video-info";
    const title = document.createElement("div");
    title.className = "video-title";
    title.textContent = video.title;
    const dur = document.createElement("div");
    dur.className = "video-dur";
    dur.textContent = video.duration || "";
    info.appendChild(title);
    info.appendChild(dur);
    const statusWrap = document.createElement("div");
    statusWrap.className = "video-status";
    if (!unlocked) {
      statusWrap.innerHTML = `<span class="vstat-lock"><svg width="10" height="12" viewBox="0 0 10 12" fill="none">
        <path d="M2.5 5.5V4A2.5 2.5 0 017.5 4v1.5" stroke="rgba(255,255,255,0.5)" stroke-width="1.3" stroke-linecap="round"/>
        <rect x="0.5" y="5.5" width="9" height="6" rx="1.5" fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.3)" stroke-width="1.1"/>
        <circle cx="5" cy="8.5" r="1" fill="rgba(255,255,255,0.35)"/>
      </svg></span>`;
    } else if (isActive) {
      statusWrap.innerHTML = `<span class="vstat-dot"></span>`;
    } else if (completed) {
      statusWrap.innerHTML = `<span class="vstat-check done"><svg width="12" height="12" viewBox="0 0 12 12" fill="none">
        <path d="M2 6.5l2.5 2.5 5.5-5.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
      </svg></span>`;
    } else {
      statusWrap.innerHTML = `<span class="vstat-check"><svg width="12" height="12" viewBox="0 0 12 12" fill="none">
        <circle cx="6" cy="6" r="4.5" stroke="rgba(255,255,255,0.15)" stroke-width="1.2"/>
      </svg></span>`;
    }
    btn.appendChild(num);
    btn.appendChild(info);
    btn.appendChild(statusWrap);
    if (unlocked) btn.addEventListener("click", () => loadVideo(section, i));
    container.appendChild(btn);
  });
}

const arrowSvg = `<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M5 2l4.5 5L5 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/* ============================================================
   LESSON CONTENT RENDERER
   ------------------------------------------------------------
   Dispatches on the lesson's `type`:

     "video"      -> converts the stored YouTube link into a
                     proper youtube.com/embed/ URL and embeds it
     "flashcards" -> reads the clip files from the folder given
                     in course-data.json (the source of truth for
                     *which* files exist). manifest.json is an
                     optional per-lesson ORDER HINT only — if a
                     lesson has a non-empty array there, that
                     order is used (for files that actually exist,
                     with anything undiscovered appended at the
                     end); if the manifest entry is missing or an
                     empty array, the deck is shuffled instead.
                     Front = parsed clip name, back = the muted,
                     non-interactive video, landscape-shaped to
                     match the clips. The lesson only counts as
                     done once every card has been flipped.
     anything else -> a simple placeholder; not built out yet
   ============================================================ */

// -------------------- Video lessons --------------------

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
    return id ? `https://www.youtube.com/embed/${id}` : null;
  } catch (e) {
    return null;
  }
}

let youtubeApiPromise = null;
let activeYoutubePlayer = null;
let lessonGeneration = 0;

function loadYoutubeAPI() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!youtubeApiPromise) {
    youtubeApiPromise = new Promise((resolve, reject) => {
      const previous = window.onYouTubeIframeAPIReady;
      const timeout = setTimeout(() => reject(new Error("YouTube API unavailable")), 15000);
      window.onYouTubeIframeAPIReady = () => {
        clearTimeout(timeout);
        try { if (typeof previous === "function") previous(); }
        finally { resolve(window.YT); }
      };
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      script.onerror = () => { clearTimeout(timeout); script.remove(); reject(new Error("YouTube API failed to load")); };
      document.head.appendChild(script);
    }).catch(err => { youtubeApiPromise = null; throw err; });
  }
  return youtubeApiPromise;
}

function renderVideoLesson(video, container, opts = {}) {
  container.replaceChildren();
  const embedBase = youtubeEmbedUrl(video.youtube);
  if (!embedBase) {
    container.textContent = "This lesson has no valid video configured.";
    return;
  }
  const wrap = document.createElement("div");
  wrap.className = "lesson-video-wrap";
  const iframe = document.createElement("iframe");
  iframe.id = "video-frame";
  iframe.className = "lesson-video-frame";
  const url = new URL(embedBase);
  url.searchParams.set("enablejsapi", "1");
  url.searchParams.set("rel", "0");
  url.searchParams.set("playsinline", "1");
  if (/^https?:$/.test(location.protocol)) url.searchParams.set("origin", location.origin);
  iframe.src = url.href;
  iframe.title = video.title || "Lesson video";
  iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
  iframe.allowFullscreen = true;
  wrap.appendChild(iframe);
  container.appendChild(wrap);

  const isCurrent = () => iframe.isConnected && opts.isCurrent?.();
  const ended = event => {
    if (isCurrent() && event.data === 0) opts.onVideoEnded?.();
  };
  loadYoutubeAPI().then(YT => {
    if (!isCurrent()) return;
    activeYoutubePlayer = new YT.Player(iframe, {
      events: {
        onStateChange: ended,
        onReady: event => {
          if (isCurrent() && event.target.getPlayerState() === YT.PlayerState.ENDED) opts.onVideoEnded?.();
        },
        onError: () => {
          if (isCurrent()) document.getElementById("current-video-meta").textContent = "Video unavailable — try reloading.";
        }
      }
    });
  }).catch(err => {
    console.error(err);
    if (isCurrent()) document.getElementById("current-video-meta").textContent = "Video completion unavailable — reload to reconnect.";
  });
}

// -------------------- Flashcard lessons --------------------

// Manifest is now OPTIONAL and only supplies ORDER, shaped like:
//   { "Lesson Title": ["A.mp4", "C.mp4", "E.mp4", ...], ... }
// A missing key, or an empty array, means "no preferred order —
// shuffle the deck instead." Lives alongside course-data.json
// (one directory up from course_video.html), fetched once and
// cached. A missing/broken manifest.json is treated as "{}" —
// lessons with no manifest entry will show a "not configured"
// error, since there's no way to discover filenames without one
// (most static hosts don't expose directory listings, so we
// can't scan the folder — the manifest IS the file list now).
const MANIFEST_PATH = "../manifest.json";
let _manifestPromise = null;

function fetchManifest() {
  if (!_manifestPromise) {
    // Cache-bust so a stale manifest.json (browser or server cache)
    // never silently masks edits you've just made to the file.
    _manifestPromise = fetch(`${MANIFEST_PATH}?t=${Date.now()}`)
      .then((res) => (res.ok ? res.json() : {}))
      .catch(() => ({}));
  }
  return _manifestPromise;
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function parseFlashcardLabel(filename) {
  const noExt = filename.replace(/\.[^/.]+$/, "");
  const decoded = decodeURIComponent(noExt);
  return decoded.replace(/[_-]+/g, " ").trim().replace(/\s+/g, " ");
}

function buildFlashcard(filename, folder, onFlipToBack) {
  const label = parseFlashcardLabel(filename);
  const src = folder + filename;

  const cardEl = document.createElement("div");
  cardEl.className = "fc-card";
  cardEl.setAttribute("role", "button");
  cardEl.setAttribute("tabindex", "0");
  cardEl.setAttribute("aria-label", `Flashcard: ${label}. Tap to flip.`);

  const inner = document.createElement("div");
  inner.className = "fc-card-inner";

  const front = document.createElement("div");
  front.className = "fc-face fc-front";
  const frontText = document.createElement("span");
  frontText.className = "fc-front-text";
  frontText.textContent = label;
  const frontHint = document.createElement("span");
  frontHint.className = "fc-front-hint";
  frontHint.textContent = "Tap to see the sign";
  front.appendChild(frontText);
  front.appendChild(frontHint);

  const back = document.createElement("div");
  back.className = "fc-face fc-back";
  const vid = document.createElement("video");
  vid.className = "fc-video";
  vid.src = src;
  vid.muted = true;
  vid.defaultMuted = true;
  vid.loop = true;
  vid.playsInline = true;
  vid.preload = "auto";
  vid.draggable = false;
  vid.tabIndex = -1;
  vid.setAttribute("disablepictureinpicture", "");
  vid.setAttribute("controlslist", "nodownload noremoteplayback noplaybackrate");
  vid.addEventListener("contextmenu", (e) => e.preventDefault());
  back.appendChild(vid);

  inner.appendChild(front);
  inner.appendChild(back);
  cardEl.appendChild(inner);

  let hasFlippedOnce = false;
  let isLoading = false;

  const toggle = async () => {
      if (isLoading) return;

      const flipping = !cardEl.classList.contains("is-flipped");

      if (flipping) {
          isLoading = true;

          try {
              if (vid.readyState < 3) {
                  frontHint.textContent = "Loading clip...";
              }

              if (vid.currentTime !== 0) {
                  vid.currentTime = 0;
              }

              // Wait until playback actually begins
              await vid.play();

              if (!cardEl.isConnected) {
                  vid.pause();
                  return;
              }

              // Only flip once the video is ready
              cardEl.classList.add("is-flipped");

              if (!hasFlippedOnce) {
                  hasFlippedOnce = true;

                  if (onFlipToBack) onFlipToBack();
              }

          } catch (err) {
              console.error("Flashcard playback failed:", err);
              frontHint.textContent = "Tap to retry";
              return;
          } finally {
              isLoading = false;
          }

          frontHint.textContent = "Tap to see the sign";

      } else {
          cardEl.classList.remove("is-flipped");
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

async function renderFlashcardLesson(video, container, opts = {}) {
  container.innerHTML = `<div class="fc-state fc-state-loading">Loading flashcards…</div>`;

  if (!video.folder) {
    container.innerHTML = `<div class="fc-state fc-state-error">No folder set for "${video.title}" in course-data.json</div>`;
    return;
  }

  const folder = video.folder.endsWith("/") ? video.folder : `${video.folder}/`;

  try {
    const manifest = await fetchManifest();
    if (opts.isCurrent && !opts.isCurrent()) return;

    const key = video.manifestKey || video.title;
    const rawEntry = manifest[key];
    // Manifest entries may be a flat array of filenames, e.g.
    //   ["A.mp4", "C.mp4", ...]
    // or a [files, folderName] pair, e.g.
    //   [["A.mp4", "C.mp4", ...], "fingerspelling_a_to_m"]
    // Either way, unwrap down to just the filename list — the
    // folder itself always comes from course-data.json's
    // `video.folder`, never from the manifest's folderName.
    const manifestFiles =
      Array.isArray(rawEntry) && Array.isArray(rawEntry[0])
        ? rawEntry[0]
        : rawEntry;

    if (!Array.isArray(manifestFiles) || manifestFiles.length === 0) {
      const available = Object.keys(manifest);
      console.error(
        `Manifest key mismatch. Looked up: ${JSON.stringify(key)}. Available keys:`,
        available,
      );
      throw new Error(
        `No clips listed for "${key}" in manifest.json — check for a typo or hidden character mismatch (see console for available keys)`,
      );
    }

    // A manifest list is treated as an explicit, intentional order.
    // (If you want a lesson shuffled, that's a product decision to
    // revisit — right now, whatever order the manifest lists is
    // what's shown.)
    const files = manifestFiles;

    container.innerHTML = "";

    const total = files.length;
    const viewed = new Set();
    let currentIdx = 0;

    const carousel = document.createElement("div");
    carousel.className = "fc-carousel";

    const stage = document.createElement("div");
    stage.className = "fc-stage";

    const navRow = document.createElement("div");
    navRow.className = "fc-nav";

    const prevBtn = document.createElement("button");
    prevBtn.className = "fc-nav-btn fc-nav-prev";
    prevBtn.type = "button";
    prevBtn.setAttribute("aria-label", "Previous card");
    prevBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M9 2L4.5 7 9 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

    const counter = document.createElement("div");
    counter.className = "fc-counter";

    const nextBtn = document.createElement("button");
    nextBtn.className = "fc-nav-btn fc-nav-next";
    nextBtn.type = "button";
    nextBtn.setAttribute("aria-label", "Next card");
    nextBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M5 2l4.5 5L5 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

    navRow.appendChild(prevBtn);
    navRow.appendChild(counter);
    navRow.appendChild(nextBtn);
    const cardCache = new Map();

    function getCard(idx) {
        if (idx < 0 || idx >= total) return null;

        if (!cardCache.has(idx)) {
            const card = buildFlashcard(files[idx], folder, () => {
                viewed.add(idx);

                if (viewed.size === total && opts.onDeckComplete) {
                    opts.onDeckComplete();
                }
            });

            cardCache.set(idx, card);
        }

        return cardCache.get(idx);
    }
    function renderCard(idx) {
        // Pause the previous video
        stage.querySelectorAll("video").forEach(vid => {
            vid.pause();
        });

        stage.innerHTML = "";

        // Retrieve the preloaded flashcard
        const card = getCard(idx);

        card.classList.remove("is-flipped");
        stage.appendChild(card);

        counter.textContent = `${idx + 1} / ${total}`;
        prevBtn.disabled = idx === 0;
        nextBtn.disabled = idx === total - 1;

        // Preload upcoming flashcards
        getCard(idx + 1);
        getCard(idx + 2);

        // Release distant cards to conserve memory
        for (const [i, cachedCard] of cardCache) {
            if (i < idx - 1 || i > idx + 2) {
                const vid = cachedCard.querySelector("video");

                vid.pause();
                vid.removeAttribute("src");
                vid.load();

                cardCache.delete(i);
            }
        }
    }
    prevBtn.addEventListener("click", () => {
      if (currentIdx > 0) {
        currentIdx--;
        renderCard(currentIdx);
      }
    });
    nextBtn.addEventListener("click", () => {
      if (currentIdx < total - 1) {
        currentIdx++;
        renderCard(currentIdx);
      }
    });

    carousel.appendChild(stage);
    carousel.appendChild(navRow);
    container.appendChild(carousel);

    renderCard(currentIdx);

    // Deck with nothing to view (shouldn't happen given the guard
    // above, but keep behavior sane) counts as instantly complete.
    if (total === 0 && opts.onDeckComplete) opts.onDeckComplete();
  } catch (err) {
    if (opts.isCurrent && !opts.isCurrent()) return;
    console.error("Flashcard load error:", err);
    container.innerHTML = `<div class="fc-state fc-state-error">Couldn't load flashcards${
      err.message ? `: ${err.message}` : ""
    }</div>`;
  }
}

// -------------------- Fallback (not built out yet) --------------------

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

function renderLessonContent(video, container, opts = {}) {
  if (!video || !container) return;

  switch (video.type) {
    case "video":
      return renderVideoLesson(video, container, opts);

    case "flashcards":
      return renderFlashcardLesson(video, container, opts);

    case "reference":
      return renderReferenceLesson(video, container);

    default:
      return renderFallbackLesson(video, container);
  }
}

function renderReferenceLesson(video, container) {
  container.replaceChildren();

  const viewer = document.createElement("div");
  viewer.className = "reference-chart-viewer";
  viewer.tabIndex = 0;

  viewer.setAttribute("role", "region");
  viewer.setAttribute(
    "aria-label",
    video.title || "Reference chart"
  );

  container.appendChild(viewer);

  if (!video.folder) {
    viewer.textContent =
      "No reference chart path configured.";
    return;
  }

  const img = document.createElement("img");

  img.className = "reference-chart-image";
  img.alt = video.title || "ASL reference chart";

  img.addEventListener("error", () => {
    const error = document.createElement("div");

    error.className = "fc-state fc-state-error";
    error.textContent =
      `Could not load reference chart: ${video.folder}`;

    viewer.replaceChildren(error);
  });

  img.src = video.folder;
  viewer.appendChild(img);
}

function loadVideo(section, idx) {
  if (!section || section.comingsoon || !section.videos[idx]) return;
  const generation = ++lessonGeneration;
  if (activeYoutubePlayer) {
    try { activeYoutubePlayer.destroy(); } catch (e) {}
    activeYoutubePlayer = null;
  }
  currentSection = section;
  currentVideoIdx = idx;
  const video = section.videos[idx];
  const unlocked = isVideoUnlocked(video.id, globalVideoList);
  const contentArea = document.getElementById("lesson-content-area");
  contentArea.scrollTop = 0;
  const lockedOverlay = document.getElementById("video-locked-overlay");
  const completeBtnWrap = document.getElementById("complete-btn-wrap");

  clearTimeout(window._completeBtnTimer);
  completeBtnWrap.classList.remove("visible");
  document.getElementById("complete-btn").disabled = video.type === "video" || video.type === "flashcards" || !unlocked;

  if (unlocked) {
    const alreadyDone = isVideoCompleted(video.id);
    const isCurrent = () => generation === lessonGeneration;
    renderLessonContent(video, contentArea, {
      isCurrent,
      onDeckComplete: () => {
        if (isCurrent()) completeCurrentLesson("flashcards");
      },
      onVideoEnded: () => {
        if (isCurrent()) completeCurrentLesson("video-ended");
      }
    });
    lockedOverlay.classList.remove("visible");

    if (!alreadyDone) {
      if (video.type === "video") {
        // No manual button or timer for video lessons.
      } else if (video.type === "flashcards") {
        // gated by onDeckComplete above — must flip every card first
      } else {
        // other lesson types aren't built out yet; don't block navigation
        window._completeBtnTimer = setTimeout(
          () => completeBtnWrap.classList.add("visible"),
          600,
        );
      }
    }
  } else {
    contentArea.innerHTML = "";
    lockedOverlay.classList.add("visible");
  }

  document.getElementById("current-video-title").textContent = video.title;
  document.getElementById("current-video-meta").textContent = video.duration
    ? `${section.label} · ${video.duration}`
    : section.label;
  const globalIdx = globalVideoList.findIndex((v) => v.id === video.id);
  const prevExists = globalIdx > 0;
  const nextExists = globalIdx < globalVideoList.length - 1;
  const nextUnlocked =
    nextExists &&
    isVideoUnlocked(globalVideoList[globalIdx + 1].id, globalVideoList);
  document.getElementById("btn-prev-vid").disabled = !prevExists || !!courseData.sections.find(sec => sec.key === globalVideoList[globalIdx - 1]?.sectionKey)?.comingsoon;
  const nextBtn = document.getElementById("btn-next-vid");
  nextBtn.disabled = !nextExists || !nextUnlocked;
  if (nextExists) {
    const nextVid = globalVideoList[globalIdx + 1];
    if (nextVid.sectionKey !== section.key) {
      const nextSec = courseData.sections.find(
        (s) => s.key === nextVid.sectionKey,
      );
      nextBtn.innerHTML = nextSec?.comingsoon ? "Next Section: Coming Soon" : `Next Section: ${nextSec ? nextSec.label : "Next"} ${arrowSvg}`;
    } else {
      nextBtn.innerHTML = `Next Lesson ${arrowSvg}`;
    }
  } else {
    nextBtn.innerHTML = `Next Lesson ${arrowSvg}`;
  }
  lsSet("asl_current_section", section.key);
  lsSet("asl_current_video", video.id);
  buildVideoList(section, idx);
  buildSectionTabs(section);
}

function completeCurrentLesson(source = "manual") {
  if (!currentSection || currentSection.comingsoon) return;
  const video = currentSection.videos[currentVideoIdx];
  if (!isVideoUnlocked(video.id, globalVideoList) || isVideoCompleted(video.id)) return;
  if (video.type === "video" && source !== "video-ended") return;
  if (video.type === "flashcards" && source !== "flashcards") return;
  markVideoComplete(video.id);
  document.getElementById("complete-btn-wrap").classList.remove("visible");
  const globalIdx = globalVideoList.findIndex((v) => v.id === video.id);
  let unlockedLabel = null;
  let unlockedSection = null;
  if (globalIdx < globalVideoList.length - 1) {
    const nextVid = globalVideoList[globalIdx + 1];
    if (nextVid.sectionKey !== currentSection.key) {
      const nextSec = courseData.sections.find(
        (s) => s.key === nextVid.sectionKey,
      );
      if (!nextSec?.comingsoon) {
      unlockedLabel = `Section unlocked: ${nextSec ? nextSec.label : "Next"}`;
      unlockedSection = nextSec || null;
      const secIdx = courseData.sections.findIndex(
        (s) => s.key === nextVid.sectionKey,
      );
      const current = parseInt(lsGet(LS_PORTAL_PROGRESS) || "1", 10);
      if (secIdx + 1 > current) lsSet(LS_PORTAL_PROGRESS, String(secIdx + 1));
      }
    }
  }
  buildVideoList(currentSection, currentVideoIdx);
  buildSectionTabs(currentSection);
  const vidGlobalIdx = globalVideoList.findIndex((v) => v.id === video.id);
  if (vidGlobalIdx < globalVideoList.length - 1) {
    document.getElementById("btn-next-vid").disabled = !isVideoUnlocked(globalVideoList[vidGlobalIdx + 1].id, globalVideoList);
  }
  if (unlockedLabel) showToast(unlockedLabel, unlockedSection);
  else if (source === "video-ended") showToast("Lesson completed", currentSection);
}

function showToast(text, section) {
  const toast = document.getElementById("unlock-toast");
  document.getElementById("unlock-toast-text").textContent = text;
  const color = section ? section.color : "rgba(170,85,255,1)";
  const [r, g, b] = section
    ? section.portalColor.split(",").map(Number)
    : [170, 85, 255];
  toast.style.borderColor = color;
  toast.style.color = color;
  toast.style.background = `rgba(${r},${g},${b},0.08)`;
  toast.style.boxShadow = `0 0 32px rgba(${r},${g},${b},0.28), 0 8px 32px rgba(0,0,0,0.6)`;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 3500);
}

function switchSection(section) {
  if (!section || section.comingsoon || !isVideoUnlocked(section.videos[0]?.id, globalVideoList)) return;
  applyTheme(section);
  const savedVideoId = lsGet("asl_current_video");
  const savedIdx = section.videos.findIndex((v) => v.id === savedVideoId);
  const targetIdx =
    savedIdx >= 0 && section.key === lsGet("asl_current_section")
      ? savedIdx
      : 0;
  buildVideoList(section, targetIdx);
  loadVideo(section, targetIdx);
  const url = new URL(window.location);
  url.searchParams.set("section", section.key);
  window.history.replaceState({}, "", url);
}

document.getElementById("btn-prev-vid").addEventListener("click", () => {
  const globalIdx = globalVideoList.findIndex(
    (v) => v.id === currentSection.videos[currentVideoIdx].id,
  );
  if (globalIdx > 0) {
    const prev = globalVideoList[globalIdx - 1];
    const prevSec = courseData.sections.find((s) => s.key === prev.sectionKey);
    if (!prevSec || prevSec.comingsoon) return;
    const prevVidIdx = prevSec.videos.findIndex((v) => v.id === prev.id);
    if (prevSec.key !== currentSection.key) applyTheme(prevSec);
    buildVideoList(prevSec, prevVidIdx);
    buildSectionTabs(prevSec);
    loadVideo(prevSec, prevVidIdx);
  }
});

document.getElementById("btn-next-vid").addEventListener("click", () => {
  const globalIdx = globalVideoList.findIndex(
    (v) => v.id === currentSection.videos[currentVideoIdx].id,
  );
  if (globalIdx < globalVideoList.length - 1) {
    const next = globalVideoList[globalIdx + 1];
    if (!isVideoUnlocked(next.id, globalVideoList)) return;
    const nextSec = courseData.sections.find((s) => s.key === next.sectionKey);
    const nextVidIdx = nextSec.videos.findIndex((v) => v.id === next.id);
    if (nextSec.key !== currentSection.key) applyTheme(nextSec);
    buildSectionTabs(nextSec);
    buildVideoList(nextSec, nextVidIdx);
    loadVideo(nextSec, nextVidIdx);
  }
});

document
  .getElementById("complete-btn")
  .addEventListener("click", () => completeCurrentLesson("manual"));

async function init() {
  courseData = await (await fetch("../course-data.json", {cache:"no-cache"})).json();
  courseData.sections.forEach((sec,i) => {
    if (typeof sec.comingsoon !== "boolean") sec.comingsoon = i !== 0;
  });
  globalVideoList = buildGlobalVideoList(courseData.sections);
  const params = new URLSearchParams(window.location.search);
  const urlSection = params.get("section");
  const savedSection = lsGet("asl_current_section");
  const savedVideo = lsGet("asl_current_video");
  let section =
    courseData.sections.find((s) => s.key === (urlSection || savedSection)) ||
    courseData.sections[0];
  if (section.comingsoon || !isVideoUnlocked(section.videos[0]?.id, globalVideoList)) {
    section = courseData.sections[0];
    const url = new URL(window.location.href);
    url.searchParams.set("section", section.key);
    window.history.replaceState({}, "", url);
  }
  let vidIdx = 0;
  if (savedVideo) {
    const found = section.videos.findIndex((v) => v.id === savedVideo);
    if (
      found >= 0 &&
      isVideoUnlocked(section.videos[found].id, globalVideoList)
    )
      vidIdx = found;
  }
  applyTheme(section);
  buildSectionTabs(section);
  buildVideoList(section, vidIdx);
  loadVideo(section, vidIdx);
  document.getElementById("loading-overlay").classList.add("hidden");
}

function installCourseNavigation() {
  const oldTree = document.getElementById("btn-tree");
  const header = document.getElementById("sidebar-header");
  if (!header) return;
  const nav = document.createElement("nav");
  nav.className = "course-icon-nav playback-icon-nav";
  nav.setAttribute("aria-label", "Course navigation");
  nav.innerHTML = `
    <a class="course-icon-btn" href="../../index.html" title="All courses" aria-label="All courses"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 21v-7h6v7"/></svg></a>
    <a class="course-icon-btn" href="../index.html" title="Course tree" aria-label="Course tree"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3-6 7h3l-5 6h6v5h4v-5h6l-5-6h3z"/></svg></a>
  `;
  oldTree?.remove();
  header.prepend(nav);
}
installCourseNavigation();

init();
