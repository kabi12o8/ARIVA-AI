// Courses, College Finder and Resources views (real data: /api/careers, /api/govt, /api/chat)
import { api, state, app, esc, link } from "./api.js";

const $ = (id) => document.getElementById(id);

/* ---------- Courses: every career track from the knowledge base ---------- */
export function renderCourses(focus) {
  const out = $("coursesOut"), q = $("courseQ").value.trim().toLowerCase();
  if (!state.careers) { out.innerHTML = '<p class="empty">Career tracks could not be loaded. Is the server running?</p>'; return; }
  const match = Object.fromEntries((state.result?.all_matches || []).map((m) => [m.id, m.match]));
  const list = state.careers.filter((c) => !q || (c.title + " " + c.summary + " " + c.skills.join(" ")).toLowerCase().includes(q))
    .sort((a, b) => (match[b.id] ?? -1) - (match[a.id] ?? -1));
  out.innerHTML = list.map((c) => `
    <details class="track" id="track-${esc(c.id)}" ${c.id === focus ? "open" : ""}>
      <summary><h3>${esc(c.title)}</h3>${match[c.id] != null ? `<span class="pill">${match[c.id]}% match</span>` : ""}<svg class="ic"><use href="#i-chev"/></svg></summary>
      <div class="track-body">
        <div><p>${esc(c.summary)}</p><h4>Skills to build</h4>${c.skills.map((s) => `<span class="tag">${esc(s)}</span>`).join("")}</div>
        <div><h4>Learning phases</h4><ol>${c.roadmap.map((r) => `<li><b>${esc(r.title)}</b> <small>(${esc(r.duration)})</small><br>${esc(r.detail)}</li>`).join("")}</ol></div>
        <div><h4>Free learning links</h4>${c.resources.map((r) => `<div>${link(r.url, r.name)}</div>`).join("")}
          <p style="margin-top:.8rem"><button class="btn btn-sm" type="button" data-go="roadmap">Get my personal roadmap</button></p></div>
      </div>
    </details>`).join("") || '<p class="empty">No career track matches that filter.</p>';
  if (focus) $("track-" + focus)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

/* ---------- College Finder: question goes through the existing Ask Ariva chat API ---------- */
function initColleges() {
  $("collegeForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const course = $("collegeCourse").value.trim(), place = $("collegePlace").value.trim(), level = $("collegeLevel").value;
    if (!course) return;
    if (!(await app.ensureSession())) return;
    const btn = $("collegeGo"), out = $("collegeOut");
    const msg = `Which colleges or admission routes should I look at for ${level ? level + " " : ""}${course}${place ? " in " + place : ""}? ` +
      "Mention how admissions/counselling work and the official websites to check.";
    btn.disabled = true; out.innerHTML = '<article class="card3d"><p style="margin:0">Searching Ariva\'s knowledge base...</p></article>';
    try {
      const r = await api.chat(msg);
      out.innerHTML = `<article class="card3d"><h3>${esc(course)}${place ? " · " + esc(place) : ""}</h3>
        <p style="white-space:pre-wrap">${esc(r.reply)}</p>
        ${r.sources?.length ? `<p>${r.sources.map((s) => `<span class="tag">${esc(s)}</span>`).join("")}</p>` : ""}
        <small>Always confirm seats, cut-offs, fees and dates on the college's or counselling authority's official website.</small></article>`;
    } catch (err) { out.innerHTML = `<p class="empty">${esc(err.message)}</p>`; }
    btn.disabled = false;
  });
}

/* ---------- Resources: portals + learning links + preparation tips ---------- */
export async function loadResources() {
  const out = $("resourcesOut");
  out.innerHTML = "<p>Loading resources...</p>";
  try {
    const g = await api.govt({ q: "" });
    const seen = new Set(), groups = (state.careers || []).map((c) => ({
      title: c.title, items: c.resources.filter((r) => !seen.has(r.url) && seen.add(r.url)),
    })).filter((x) => x.items.length);
    out.innerHTML = `
      <article class="card3d"><h3>Official portals</h3>${g.portals.map((p) => `<div>${link(p.url, p.name)}</div>`).join("")}<small>${esc(g.note)}</small></article>
      <article class="card3d"><h3>Preparing for any government exam</h3><ul>${g.general_tips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></article>
      ${groups.map((x) => `<article class="card3d"><h3>${esc(x.title)}: free learning</h3>${x.items.map((r) => `<div>${link(r.url, r.name)}</div>`).join("")}</article>`).join("")}`;
  } catch (e) { out.innerHTML = `<p class="empty">${esc(e.message)}</p>`; }
}

export function initViews() {
  $("courseQ").addEventListener("input", () => renderCourses());
  initColleges();
}
