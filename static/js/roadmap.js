// Module 2: personal roadmap
import { api, esc, link } from "./api.js";
import { enableTilt } from "./tilt.js";

const steps = (list) => `<div class="stairs">${list.map((s, i) => `
  <div class="step3d" style="--i:${i}"><article class="card3d">
    <span class="when">${esc(s.duration)}</span><h3>${esc(s.title)}</h3><p style="margin:0">${esc(s.detail)}</p></article></div>`).join("")}</div>`;

export async function loadRoadmap() {
  const out = document.getElementById("roadmapOut");
  out.className = ""; out.innerHTML = "<p>Building your roadmap...</p>";
  try {
    const r = await api.roadmap();
    out.innerHTML = `
      <h2>Your path to ${esc(r.primary_career.title)}</h2>
      <p>${esc(r.note)}</p>
      ${steps(r.primary_career.steps)}
      <div class="grid3d" style="margin-top:1.6rem">
        <article class="card3d"><h3>Weekly plan (${esc(r.hours_per_week)} hours)</h3><ul>${r.weekly_plan.map((w) => `<li>${esc(w)}</li>`).join("")}</ul></article>
        <article class="card3d"><h3>Free learning links</h3>${r.primary_career.resources.map((x) => `<div>${link(x.url, x.name)}</div>`).join("")}</article>
        <article class="card3d"><h3>Resume tips</h3><ul>${r.resume_tips.map((w) => `<li>${esc(w)}</li>`).join("")}</ul></article>
      </div>
      <h2 style="margin-top:2rem">Backup path: ${esc(r.backup_career.title)}</h2>
      ${steps(r.backup_career.steps)}
      ${r.government ? `<p style="margin-top:1.4rem">You chose government jobs too. Open the <b>Government jobs</b> tab for exams, websites and tips.</p>` : ""}`;
    enableTilt(out);
  } catch (e) { out.className = "empty"; out.textContent = e.message; }
}
