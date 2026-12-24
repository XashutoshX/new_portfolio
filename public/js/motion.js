// Drafting animations (styles in css/motion.css). Load before main.js so the
// starting states are in place before any section appears. Remove this script
// tag to turn all motion off.
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
  document.documentElement.classList.add("motion");

  function drawWhenSeen(selector, threshold) {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-drawn");
      observer.unobserve(entry.target);
    }), { threshold });
    document.querySelectorAll(selector).forEach(el => observer.observe(el));
  }

  // 2. Headline numbers count up. Screen readers get the final value only.
  function countUp(el) {
    const final = el.textContent;
    const match = final.match(/^(\D*)(\d+)(.*)$/);
    if (!match) return;
    const [, before, digits, after] = match;
    const shown = document.createElement("span");
    const spoken = document.createElement("span");
    shown.setAttribute("aria-hidden", "true");
    shown.textContent = `${before}0${after}`;
    spoken.className = "sr-only";
    spoken.textContent = final;
    el.replaceChildren(shown, spoken);
    setTimeout(() => {
      let start;
      requestAnimationFrame(function step(now) {
        start ??= now;
        const t = Math.min(1, (now - start) / 900);
        shown.textContent = `${before}${Math.round(digits * (1 - Math.pow(1 - t, 3)))}${after}`;
        if (t < 1) requestAnimationFrame(step);
      });
    }, 700);
  }

  function setupHero() {
    const hero = document.querySelector(".hero");
    if (!hero) return;
    const mark = hero.querySelector(".promise mark");
    if (mark) mark.dataset.text = mark.textContent;

    const strip = hero.querySelector(".proof-strip");
    if (strip) {
      strip.insertAdjacentHTML("beforeend", '<svg class="outline" aria-hidden="true"><rect width="100%" height="100%" pathLength="1"/></svg>');
      strip.querySelectorAll("strong").forEach(countUp);
    }
    hero.querySelector(".hero-figure")?.insertAdjacentHTML("beforeend",
      '<span class="dim dim-x" aria-hidden="true"></span><span class="dim dim-y" aria-hidden="true"></span>');
    // Two frames, so the starting state is painted before it changes.
    requestAnimationFrame(() => requestAnimationFrame(() => hero.classList.add("is-drawn")));
  }

  // 7. The timeline line follows the scroll; each role lights up as it passes.
  function setupTimeline() {
    const line = document.querySelector(".timeline");
    if (!line) return;
    let queued = false;
    function update() {
      queued = false;
      const box = line.getBoundingClientRect();
      const mark = innerHeight * 0.7;
      const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
      line.style.setProperty("--progress", atEnd ? 1 : Math.max(0, Math.min(1, (mark - box.top) / box.height)));
      line.querySelectorAll(".trole").forEach(role =>
        role.classList.toggle("is-passed", atEnd || role.getBoundingClientRect().top + 36 < mark));
    }
    const request = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
    addEventListener("scroll", request, { passive: true });
    addEventListener("resize", request);
    update();
  }

  // 8. "Full specification" opens and closes smoothly, and can be reversed midway.
  function setupDetails() {
    document.querySelectorAll("details.more").forEach(details => {
      const summary = details.querySelector("summary");
      let animation, opening = details.open;
      summary.addEventListener("click", event => {
        event.preventDefault();
        const from = details.offsetHeight;
        animation?.cancel();
        opening = !opening;
        const closed = summary.offsetHeight;
        if (opening) details.open = true;
        const to = opening ? details.scrollHeight : closed;
        details.style.overflow = "hidden";
        animation = details.animate({ height: [`${from}px`, `${to}px`] }, { duration: 280, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
        animation.onfinish = () => {
          details.open = opening;
          details.style.overflow = "";
        };
      });
      // Find-in-page and other scripts can open it directly; stay in step.
      details.addEventListener("toggle", () => { if (!details.style.overflow) opening = details.open; });
    });
  }

  // 11. Stamp the copy button when main.js confirms the copy.
  function setupStamp() {
    const button = document.getElementById("copy-email");
    if (!button) return;
    new MutationObserver(() => button.classList.toggle("is-stamped", button.textContent === "Copied"))
      .observe(button, { childList: true });
  }

  let started = false;
  function start() {
    if (started) return;
    started = true;
    setupHero();
    drawWhenSeen(".section-head", 0.6);
    drawWhenSeen(".flow", 0.2);
    setupTimeline();
    setupDetails();
    setupStamp();
  }
  document.addEventListener("portfolio:ready", start, { once: true });
  // If something upstream fails, don't leave content hidden.
  setTimeout(start, 4000);
})();
