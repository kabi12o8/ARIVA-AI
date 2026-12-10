import { api, state, app, esc } from "./api.js";
import { startScene } from "./scene3d.js";
import { beginAssessment, assessmentDone, setDone, renderResult } from "./assessment.js";
import { loadRoadmap } from "./roadmap.js";
import { loadGovt } from "./govt.js";
import { initAsk, refreshGreeting, autoDock } from "./ask.js";
import { initDashboard, refreshDashboard } from "./dashboard.js";
import { renderCourses, loadResources, initViews } from "./views.js";

const $ = (id) => document.getElementById(id);
const panels = [...document.querySelectorAll("[data-panel]")];
const tabs = [...document.querySelectorAll("#tabs button")];
const NAMES = panels.map((p) => p.dataset.panel);
let running = false; // assessment questions in progress

/* ---------- toast ---------- */
let toastT;
app.toast = (msg) => { const t = $("toast"); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 3200); };

/* ---------- session (existing /api/session) ---------- */
function clearSession() {
  localStorage.removeItem("ariva_uid"); localStorage.removeItem("ariva_name");
  Object.assign(state, { userId: null, name: "", profile: {}, result: null }); setDone(false); running = false;
}
async function hydrate() {
  try {
    const auth = await api.authMe();
    Object.assign(state, { userId: auth.user_id, name: auth.name || "", profile: {}, result: null });
    localStorage.setItem("ariva_uid", auth.user_id); localStorage.setItem("ariva_name", auth.name || "");
    const p = await api.profile();
    state.name = p.name || state.name; state.profile = p.profile || {}; state.result = p.assessment || null;
    setDone(!!state.result);
    return true;
  } catch { clearSession(); location.replace("/login"); return false; }
}
app.ensureSession = () => Promise.resolve(!!state.userId);

/* ---------- router ---------- */
function show(name, opts = {}) {
  if (!NAMES.includes(name)) name = "home";
  panels.forEach((p) => (p.hidden = p.dataset.panel !== name));
  tabs.forEach((t) => t.classList.toggle("on", t.dataset.tab === name));
  document.body.classList.remove("nav-open");
  autoDock(name === "home");
  if (location.hash.slice(1) !== name) history.pushState(null, "", "#" + name);
  if (!opts.keepScroll) scrollTo({ top: 0 });
  if (name === "assess") syncAssess();
  if (name === "roadmap") syncRoadmap();
  if (name === "govt") { if (opts.q !== undefined) $("govtQ").value = opts.q; loadGovt(); }
  if (name === "courses") renderCourses(opts.focus);
  if (name === "resources") loadResources();
}
app.show = show;
addEventListener("popstate", () => show(location.hash.slice(1) || "home", { keepScroll: true }));

/* ---------- assessment / roadmap glue (existing modules) ---------- */
function syncAssess() {
  const have = !!state.result;
  $("assessRun").hidden = !(have || running);
  $("assessIntroT").textContent = have ? "Your assessment is complete" : "Start your career assessment";
  $("assessIntroP").textContent = have ? "Your matches are shown below. You can retake the assessment any time to update them."
    : "There are no wrong answers. Your answers are saved to your profile so Ariva can build your roadmap.";
  $("beginBtn").firstChild.textContent = have ? "Retake Assessment " : "Start Career Assessment ";
  $("assessIntro").hidden = running;
  if (have && !running) { $("chat").innerHTML = ""; $("answers").innerHTML = ""; renderResult(state.result); }
}
function syncRoadmap() {
  if (assessmentDone()) return loadRoadmap();
  const out = $("roadmapOut"); out.className = "empty";
  out.innerHTML = 'Finish the career assessment to get your personal roadmap. <p style="margin:.8rem 0 0"><button class="btn btn-sm" type="button" data-go="assess">Go to Career Guidance</button></p>';
}
async function startAssessment() {
  if (!(await app.ensureSession())) return;
  running = true; show("assess");
  $("assessRun").hidden = false; $("assessIntro").hidden = true;
  beginAssessment(async () => {
    running = false; await hydrate(); refreshDashboard();
    setTimeout(() => !running && show("roadmap"), 1800);
  }).catch((e) => { running = false; app.toast(e.message); syncAssess(); });
}
app.startAssessment = startAssessment;

/* ---------- saved details modal ---------- */
async function showDetails() {
  const body = $("detailsBody");
  if (!state.userId || !Object.keys(state.profile || {}).length) body.innerHTML = '<p class="muted">Nothing saved yet. Complete the career assessment first.</p>';
  else {
    const qs = await api.questions();
    const rows = qs.filter((q) => hasVal(state.profile[q.id])).map((q) => {
      const v = state.profile[q.id], map = Object.fromEntries((q.options || []).map((o) => [o.tag ?? o.value, o.label]));
      const txt = (Array.isArray(v) ? v : [v]).map((x) => map[x] ?? x).join(", ");
      return `<dt>${esc(q.text.replace(/\s*\(.*\)\??$/, ""))}</dt><dd>${esc(txt)}</dd>`;
    });
    body.innerHTML = `<p class="muted">Name: <b>${esc(state.name)}</b></p><dl class="kv">${rows.join("")}</dl>`;
  }
  $("detailsModal").hidden = false;
}
const hasVal = (v) => (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== null && String(v).trim() !== "");
$("detailsClose").onclick = () => ($("detailsModal").hidden = true);
$("userMenu").addEventListener("click", (e) => {
  const act = e.target.closest("[data-act]")?.dataset.act;
  if (act === "details") showDetails();
  if (act === "retake") startAssessment();
  if (act === "logout") { fetch("/logout", { method: "POST" }).finally(() => location.replace("/login")); }
});

/* ---------- global click wiring ---------- */
document.addEventListener("click", (e) => {
  const go = e.target.closest("[data-go]");
  if (go) { e.preventDefault(); const t = go.dataset.go; return t === "assess" && go.closest(".qcard,.hero") ? show("assess") : show(t); }
  const car = e.target.closest("[data-career]");
  if (car && car.classList.contains("tcard")) show("courses", { focus: car.dataset.career });
});
tabs.forEach((t) => t.addEventListener("click", () => show(t.dataset.tab)));
document.querySelector(".logo").addEventListener("click", (e) => { e.preventDefault(); show("home"); });
$("heroStart").onclick = startAssessment;
$("beginBtn").onclick = startAssessment;
$("completeProfile").onclick = startAssessment;
$("goPremium").onclick = () => app.toast("Premium plans are not available yet. Every Ariva feature is free for now.");
$("burger").onclick = () => document.body.classList.toggle("nav-open");
$("scrim").onclick = () => document.body.classList.remove("nav-open");
document.addEventListener("keydown", (e) => { if (e.key === "Escape") { document.body.classList.remove("nav-open"); $("nameCancel").click(); $("detailsClose").click(); } });
$("govtEdu").addEventListener("change", loadGovt);
$("govtQ").addEventListener("input", () => { clearTimeout(window.__gt); window.__gt = setTimeout(loadGovt, 300); });

/* ---------- boot ---------- */
(async function boot() {
  startScene(); initAsk(); initViews();
  const authenticated = await hydrate();
  if (!authenticated) return;
  await api.careers().then((c) => (state.careers = c)).catch(() => null);
  initDashboard(); refreshGreeting();
  show(location.hash.slice(1) || "home", { keepScroll: true });
})();
