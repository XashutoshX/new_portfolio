// "As found / As deployed" switch for redline case studies (css/redlines.css).
// The drawing renders as deployed, so it is complete if this file never runs.
document.addEventListener("portfolio:ready", () => {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window);

  document.querySelectorAll(".rl").forEach(drawing => {
    const buttons = drawing.querySelectorAll("[data-view]");
    const show = view => {
      drawing.classList.toggle("is-found", view === "found");
      buttons.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.view === view)));
    };
    let touched = false;
    buttons.forEach(b => b.addEventListener("click", () => { touched = true; show(b.dataset.view); }));
    if (still) return;

    // Start as found, then mark it up once the drawing is on screen.
    show("found");
    new IntersectionObserver(([entry], observer) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      setTimeout(() => { if (!touched) show("deployed"); }, 1200);
    }, { rootMargin: "0px 0px -35% 0px" }).observe(drawing);
  });
}, { once: true });
