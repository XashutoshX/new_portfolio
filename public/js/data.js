// Fetches data/*.json and renders it into the containers that
// sections/work.html, record.html, and proof.html provide.
// Edit the JSON files to change content — this file shouldn't need touching.

async function getJSON(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json();
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

// JSON content stays text, including when an editor uses HTML-like characters.
function escapeContent(value) {
  if (Array.isArray(value)) return value.map(escapeContent);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, escapeContent(item)]));
  }
  return escapeHTML(value);
}

// A redline drawing: the system as found, then what changed to get it deployed.
function redlineHTML(r) {
  const node = (n, extra = "") => `<div class="rl-node ${extra}"><strong>${n.title}</strong><span>${n.detail}</span></div>`;
  const link = `<div class="rl-row"><div class="rl-link"></div></div>`;
  const changes = r.changes.map((c, i) => {
    const delay = `style="--d:${(0.45 + i * 0.6).toFixed(2)}s"`;
    // The first change replaces what was there; the rest are additions.
    const drawn = `<div class="rl-node rl-new rl-mark" ${delay}>${i ? "" : `<del>${r.found.title}</del>`}<strong>${c.title}</strong><span>${c.detail}</span></div>`;
    const was = i ? "" : `<div class="rl-node rl-old" ${delay}><strong>${r.found.title}</strong><span>${r.found.detail}</span></div>`;
    return `<div class="rl-row">
        <div class="rl-cell">${was}${drawn}</div>
        <p class="rl-note rl-mark" ${delay}><b>Redline ${i + 1}</b>${c.note}</p>
      </div>`;
  });
  return `
      <div class="rl">
        <div class="rl-toggle" role="group" aria-label="Drawing version">
          <button type="button" data-view="found" aria-pressed="false">As found</button>
          <button type="button" data-view="deployed" aria-pressed="true">As deployed</button>
        </div>
        <div class="rl-row">${node(r.start)}</div>
        ${link}${changes.join(link)}${link}
        <div class="rl-row">${node(r.end)}</div>
        <div class="rl-results">
          ${r.results.map(m => `<div><strong>${m.value}</strong><span>${m.label}</span></div>`).join("")}
        </div>
      </div>`;
}

// Each case study is a drawing sheet: input, method, decision, result.
function renderWork(projects) {
  const el = document.getElementById("work-list");
  if (!el) return;
  el.innerHTML = projects.map((p, i) => `
    <article class="sheet">
      <div class="sheet-head"><h3>${p.title}</h3><span class="sheet-no">Sheet ${i + 1} of ${projects.length} · ${p.industry}</span></div>
      ${p.redlines ? redlineHTML(p.redlines) : `<ol class="flow">
        ${p.flow ? `<li><b>Input</b>${p.flow.input}</li>
        <li><b>Method</b>${p.flow.method}</li>
        <li><b>Decision</b>${p.flow.decision}</li>` : ""}
        <li class="result"><b>Result</b><strong>${p.headline.value}</strong>${p.headline.label}</li>
      </ol>`}
      <p class="sheet-note">${p.outcome}</p>
      <details class="more">
        <summary>Full specification</summary>
        <dl class="spec"><dt>Situation</dt><dd>${p.situation}</dd><dt>Approach</dt><dd>${p.approach}</dd></dl>
        <div class="case-metrics">
          ${p.metrics.map(m => `<div class="metric"><strong>${m.value}</strong><span>${m.label}</span></div>`).join("")}
        </div>
      </details>
    </article>`).join("");
}

function renderRecord(roles) {
  const el = document.getElementById("record-list");
  if (!el) return;
  el.innerHTML = roles.map(r => `
    <div class="trole">
      <span class="when">${r.when}</span>
      <div>
        <h3>${r.title}<span class="org">${r.org}</span></h3>
        <p class="translate">${r.translation}</p>
      </div>
    </div>
  `).join("");
}

// The first quote is the lead; the rest sit smaller beneath it.
function quoteHTML(q) {
  const who = q.url ? `<a href="${q.url}">${q.name}</a>` : q.name;
  return `<blockquote class="quote"><p>“${q.quote}”</p><footer><strong>${who}</strong>, ${q.role}</footer></blockquote>`;
}

function renderProof(quotes) {
  const el = document.getElementById("proof-list");
  if (!el) return;
  const [lead, ...rest] = quotes;
  el.innerHTML = `<div class="quote-lead">${quoteHTML(lead)}</div>` +
    (rest.length ? `<div class="quote-rest">${rest.map(quoteHTML).join("")}</div>` : "");
}

async function loadData() {
  const sources = [
    { path: "data/projects.json", mount: "work-list", render: renderWork, label: "case studies" },
    { path: "data/experience.json", mount: "record-list", render: renderRecord, label: "timeline" },
    { path: "data/testimonials.json", mount: "proof-list", render: renderProof, label: "testimonials" },
  ];
  await Promise.all(sources.map(async ({ path, mount, render, label }) => {
    const element = document.getElementById(mount);
    if (!element) return;
    try {
      const items = await getJSON(path);
      if (!Array.isArray(items)) throw new Error(`${path} must contain an array`);
      if (items.length) render(escapeContent(items));
      else element.innerHTML = `<p class="mount-loading">More ${label} coming soon.</p>`;
    } catch (err) {
      element.innerHTML = `<p class="mount-loading" role="status">The ${label} couldn't load. Please refresh the page to try again.</p>`;
      console.error(`Failed to load ${path}:`, err);
    }
  }));
}
