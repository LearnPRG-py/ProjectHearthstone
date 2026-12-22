async function loadcourses() {
  const container = document.getElementById("courses-container");
  if (!container) return;
  try {
    const response = await fetch("courses-data.json");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const courses = await response.json();
    if (!Array.isArray(courses)) throw new Error("Course data must be an array");
    rendercourses(courses);
  } catch (error) {
    console.error("Error loading course data:", error);
    container.textContent = "We couldn’t load the courses. Please refresh to try again.";
    container.classList.add("course-state");
  }
}

function rendercourses(courses) {
  const container = document.getElementById("courses-container");
  if (!container) return;
  container.replaceChildren();
  container.classList.remove("course-state");
  if (!courses.length) {
    container.textContent = "Courses will appear here when available.";
    container.classList.add("course-state");
    return;
  }

  const fragment = document.createDocumentFragment();
  courses.forEach(course => {
    const link = document.createElement("a");
    link.className = `course-section ${course.first ? "zafirst" : "zasec"}`;
    link.dataset.course = course.id || "";
    link.href = course.onclick_url || "#courses-container";

    const banner = document.createElement("div");
    banner.className = "course-banner";
    const artwork = document.createElement(course.backgroundImage ? "img" : "div");
    artwork.className = "course-artwork";
    if (course.backgroundImage) {
      artwork.src = String(course.backgroundImage);
      artwork.alt = `${course.title || "Course"} artwork`;
      artwork.loading = "lazy";
      artwork.decoding = "async";
    } else {
      artwork.classList.add("course-artwork-placeholder");
      artwork.setAttribute("aria-hidden", "true");
    }
    banner.appendChild(artwork);
    const label = document.createElement("div");
    label.className = "course-banner-label";

    const titleRow = document.createElement("div");
    titleRow.className = "course-title-row";
    const title = document.createElement("h2");
    title.className = "course-title";
    const originalTitle = String(course.title || "Course");
    const comingSoon = /\s*\(coming soon\)\s*$/i.test(originalTitle);
    title.textContent = comingSoon ? originalTitle.replace(/\s*\(coming soon\)\s*$/i, "") : originalTitle;
    titleRow.appendChild(title);
    if (comingSoon) {
      const status = document.createElement("span");
      status.className = "course-status";
      status.textContent = "Coming soon";
      titleRow.appendChild(status);
    }
    label.appendChild(titleRow);

    if (course.subtitle) {
      const tagline = document.createElement("p");
      tagline.className = "course-tagline";
      tagline.textContent = course.subtitle;
      label.appendChild(tagline);
    }
    banner.appendChild(label);
    link.appendChild(banner);
    fragment.appendChild(link);
  });
  container.appendChild(fragment);
}

// Shared navbar may be injected asynchronously or use fixed positioning.
// Reserve only the height of an actual fixed top-level navbar, not a percentage spacer.
function syncNavbarClearance() {
  const holder = document.getElementById("navbarcontainer");
  const page = document.querySelector(".courses-page");
  if (!holder || !page) return;
  const pageTop = page.getBoundingClientRect().top + window.scrollY;
  let fixedBottom = 0;
  [holder, ...holder.querySelectorAll("*")].forEach(el => {
    if (getComputedStyle(el).position !== "fixed") return;
    const rect = el.getBoundingClientRect();
    if (rect.top <= 24 && rect.width >= window.innerWidth * .5 && rect.height > 0 && rect.height <= 180) {
      fixedBottom = Math.max(fixedBottom, rect.bottom);
    }
  });
  page.style.setProperty("--courses-navbar-clearance", `${Math.max(0, fixedBottom - pageTop)}px`);
}

document.addEventListener("DOMContentLoaded", () => {
  loadcourses();
  syncNavbarClearance();
  const holder = document.getElementById("navbarcontainer");
  if (holder) {
    new MutationObserver(syncNavbarClearance).observe(holder, {childList: true, subtree: true});
    if (typeof ResizeObserver !== "undefined") new ResizeObserver(syncNavbarClearance).observe(holder);
  }
  window.addEventListener("resize", syncNavbarClearance);
  window.addEventListener("load", syncNavbarClearance);
});
