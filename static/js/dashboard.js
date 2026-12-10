// Home dashboard + top bar: greeting, profile completion, careers, notifications, search (all from real data)
import { api, state, app, esc } from "./api.js";

const $ = (id) => document.getElementById(id);
const IMG = new Set(["fullstack", "aiml", "cyber", "data"]); // tiles that have artwork
const hasVal = (v) => (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== null && String(v).trim() !== "");
const short = (s) => String(s).split("(")[0].trim();

export function renderGreeting() {
  const n = state.name || "";
  $("greet").innerHTML = `Hey ${esc(n || "there")}! <span class="wave">👋</span>`;
  $("userName").textContent = n || "Guest";
  $("avatar").textContent = (n || "?").trim().charAt(0).toUpperCase() || "?";
}

export function profileSteps() {
  const p = state.profile || {};
  return [
    ["Basic Info", hasVal(p.status) && hasVal(p.education) && hasVal(p.field)],
    ["Interests", hasVal(p.interests)],
    ["Skills", hasVal(p.skills)],
    ["Career Goals", hasVal(p.goal) || hasVal(p.preference)],
  ];
}

export function renderProfile() {
  const steps = profileSteps(), done = steps.filter((s) => s[1]).length, pct = Math.round((done / steps.length) * 100);
  $("ringPct").textContent = pct + "%";
  $("ringArc").style.strokeDashoffset = String(326.7 * (1 - pct / 100));
  $("ringCap").textContent = pct === 100 ? "Profile Complete" : state.userId ? "Profile Complete" : "Not started";
  $("checks").innerHTML = steps.map(([l, ok]) => `<li class="${ok ? "done" : ""}"><i>${ok ? '<svg class="ic"><use href="#i-check"/></svg>' : ""}</i>${esc(l)}</li>`).join("");
  $("completeProfile").firstChild.textContent = pct === 100 ? "Retake Assessment " : "Complete Profile ";
}

export function renderTrending() {
  const out = $("trendingOut"), list = state.careers;
  if (!list) { out.innerHTML = '<p class="muted">Careers could not be loaded.</p>'; return; }
  const match = Object.fromEntries((state.result?.all_matches || []).map((m) => [m.id, m.match]));
  const ranked = [...list].sort((a, b) => (match[b.id] ?? -1) - (match[a.id] ?? -1));
  out.innerHTML = ranked.slice(0, 4).map((c) => {
    const badge = match[c.id] != null ? `${match[c.id]}% match` : short(c.skills[0] || "");
    const art = IMG.has(c.id) ? `style="background-image:url('/static/img/career-${esc(c.id)}.jpg')"` : "";
    return `<button class="tcard" type="button" data-career="${esc(c.id)}"><div class="timg ${art ? "" : "fallback"}" ${art}>${art ? "" : esc(c.title.charAt(0))}</div>
      <h4>${esc(c.title)}</h4><span class="pill" title="${esc(badge)}">${esc(badge)}</span></button>`;
  }).join("");
}

/* ---------- notifications (derived from the user's real progress) ---------- */
function notifications() {
  const n = [];
  if (!state.userId) n.push({ t: "Start your career assessment", d: "Answer a few questions to get career matches.", go: "assess" });
  else if (!state.result) n.push({ t: "Finish your career assessment", d: "Your matches and roadmap are waiting.", go: "assess" });
  else {
    n.push({ t: "Your skill roadmap is ready", d: "See your steps and weekly plan.", go: "roadmap" });
    if (["govt", "both"].includes(state.profile?.preference)) n.push({ t: "Government exams matched to you", d: "Check eligibility and official websites.", go: "govt" });
  }
  const missing = profileSteps().filter((s) => !s[1]).length;
  if (state.userId && missing && state.result) n.push({ t: `${missing} profile section(s) incomplete`, d: "Retake the assessment to complete them.", go: "assess" });
  return n;
}
export function renderNotifs() {
  const n = notifications();
  const badge = $("bellBadge"); badge.textContent = n.length; badge.hidden = !n.length;
  $("notifMenu").innerHTML = n.length
    ? n.map((x) => `<button type="button" class="n-item" data-go="${x.go}"><b>${esc(x.t)}</b><small>${esc(x.d)}</small></button>`).join("")
    : '<div class="n-empty">You are all caught up.</div>';
}

/* ---------- search: careers (local) + government exams (existing /api/govt?q=) ---------- */
function initSearch() {
  const input = $("globalSearch"), box = $("searchResults");
  let timer, seq = 0;
  const close = () => { box.hidden = true; };
  async function run() {
    const q = input.value.trim(), my = ++seq;
    if (!q) return close();
    const ql = q.toLowerCase();
    const careers = (state.careers || []).filter((c) => (c.title + " " + c.summary + " " + c.skills.join(" ")).toLowerCase().includes(ql)).slice(0, 4);
    let exams = [];
    try { exams = (await api.govt({ q, education: "" })).exams.slice(0, 4); } catch { /* search still shows careers + Ask Ariva */ }
    if (my !== seq) return;
    box.innerHTML =
      (careers.length ? `<h6>Careers &amp; skills</h6>${careers.map((c) => `<button type="button" data-career="${esc(c.id)}">${esc(c.title)}<small>${esc(short(c.skills[0] || ""))}</small></button>`).join("")}` : "") +
      (exams.length ? `<h6>Government exams</h6>${exams.map((e) => `<button type="button" data-exam="${esc(e.name)}">${esc(e.name)}<small>${esc(e.body)}</small></button>`).join("")}` : "") +
      `<h6>Ask Ariva</h6><button type="button" data-ask="${esc(q)}">Ask Ariva: “${esc(q)}”</button>`;
    box.hidden = false;
  }
  input.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(run, 220); });
  input.addEventListener("focus", () => input.value.trim() && run());
  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
    if (e.key === "Enter") { e.preventDefault(); const q = input.value.trim(); if (q) { close(); app.askAriva(q); } }
  });
  box.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return; close();
    if (b.dataset.career) app.show("courses", { focus: b.dataset.career });
    else if (b.dataset.exam) { app.show("govt", { q: b.dataset.exam }); }
    else if (b.dataset.ask) app.askAriva(b.dataset.ask);
    input.blur();
  });
  document.addEventListener("click", (e) => { if (!$("searchWrap").contains(e.target)) close(); });
}

function initMenus() {
  const pairs = [["bellBtn", "notifMenu"], ["userBtn", "userMenu"]];
  pairs.forEach(([b, m]) => {
    $(b).addEventListener("click", (e) => {
      e.stopPropagation();
      pairs.forEach(([, o]) => o !== m && ($(o).hidden = true));
      $(m).hidden = !$(m).hidden; $(b).setAttribute("aria-expanded", String(!$(m).hidden));
    });
  });
  document.addEventListener("click", () => pairs.forEach(([, m]) => ($(m).hidden = true)));
  $("notifMenu").addEventListener("click", (e) => { const b = e.target.closest("[data-go]"); if (b) app.show(b.dataset.go); });
}

export function refreshDashboard() { renderGreeting(); renderProfile(); renderTrending(); renderNotifs(); }
export function initDashboard() { initSearch(); initMenus(); refreshDashboard(); }
