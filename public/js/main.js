// Loads each independent section file into the page.
// To add a new section: create sections/yourname.html, add a
// <div id="yourname-mount"></div> in index.html, and add one line below.
const SECTIONS = [
  { mount: "hero-mount",     file: "sections/hero.html" },
  { mount: "pivot-mount",    file: "sections/pivot.html" },
  { mount: "thinking-mount", file: "sections/thinking.html" },
  { mount: "work-mount",     file: "sections/work.html" },
  { mount: "record-mount",   file: "sections/record.html" },
  { mount: "proof-mount",    file: "sections/proof.html" },
  { mount: "models-mount",   file: "sections/models.html" },
  { mount: "contact-mount",  file: "sections/contact.html" },
];

async function loadSections() {
  await Promise.all(SECTIONS.map(async ({ mount, file }) => {
    const el = document.getElementById(mount);
    if (!el) return;
    try {
      const res = await fetch(file);
      if (!res.ok) throw new Error(res.status);
      el.innerHTML = await res.text();
    } catch (err) {
      el.innerHTML = `<div class="mount-loading">Couldn't load ${file}. If you opened this file directly in a browser, run a local server instead (see README.md).</div>`;
      console.error(`Failed to load ${file}:`, err);
    }
  }));
  // Wait for the content as well as its containers before restoring deep links.
  await loadData();
  openExternalLinksInNewTabs();
  setupRevealAndActiveNav();
  setupCopyEmail();
  document.dispatchEvent(new Event("portfolio:ready"));
  let targetId = location.hash.slice(1);
  try { targetId = decodeURIComponent(targetId); } catch { /* Ignore malformed fragment encoding. */ }
  const target = document.getElementById(targetId);
  if (target) target.scrollIntoView({ behavior: "instant" });
}

function openExternalLinksInNewTabs() {
  document.querySelectorAll('a[href^="http://"], a[href^="https://"]').forEach(link => {
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  });
}

function setupRevealAndActiveNav() {
  const sections = [...document.querySelectorAll("main section[id]")];
  const links = [...document.querySelectorAll(".nav-links a")];

  if ("IntersectionObserver" in window) {
    document.documentElement.classList.add("js-reveal");
    // One reveal per section. Anything already near the viewport shows at once.
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -8% 0px" });
    sections.forEach((section) => {
      const top = section.getBoundingClientRect().top;
      if (top < window.innerHeight * 0.9) { section.classList.add("is-visible"); return; }
      section.classList.add("reveal");
      revealObserver.observe(section);
    });

    const navObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        links.forEach((link) => link.classList.toggle("is-active", link.getAttribute("href") === `#${entry.target.id}`));
      });
    }, { rootMargin: "-35% 0px -55% 0px" });
    sections.forEach((section) => navObserver.observe(section));
  }
}

function setupCopyEmail() {
  const button = document.getElementById("copy-email");
  const status = document.getElementById("copy-status");
  if (!button) return;
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.email);
      button.textContent = "Copied";
      if (status) status.textContent = "Email address copied";
    } catch {
      button.textContent = "Press Ctrl+C to copy";
      const range = document.createRange();
      range.selectNodeContents(document.getElementById("email-text"));
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }
    setTimeout(() => { button.textContent = "Copy email"; }, 2000);
  });
}

const menuButton = document.querySelector(".nav-toggle");
const menuLinks = document.querySelector(".nav-links");

function closeMenu() {
  menuButton.setAttribute("aria-expanded", "false");
  menuLinks.classList.remove("is-open");
}

menuButton.addEventListener("click", () => {
  const expanded = menuButton.getAttribute("aria-expanded") !== "true";
  menuButton.setAttribute("aria-expanded", String(expanded));
  menuLinks.classList.toggle("is-open", expanded);
});
menuLinks.addEventListener("click", (event) => {
  if (event.target.closest("a")) closeMenu();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menuButton.getAttribute("aria-expanded") === "true") {
    closeMenu();
    menuButton.focus();
  }
});

loadSections();
