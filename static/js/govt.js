// Government jobs: eligibility, websites, exam advice
import { api, esc, link } from "./api.js";
import { enableTilt } from "./tilt.js";

export async function loadGovt() {
  const out = document.getElementById("govtOut");
  out.innerHTML = "<p>Loading exams...</p>";
  const params = { education: document.getElementById("govtEdu").value, q: document.getElementById("govtQ").value.trim() };
  try {
    const g = await api.govt(params);
    const exams = g.exams.map((e) => `
      <article class="card3d"><h3>${esc(e.name)}</h3><small>${esc(e.body)}</small>
        <p>${e.roles.map((r) => `<span class="tag">${esc(r)}</span>`).join("")}</p>
        <p><b>Eligibility:</b> ${esc(e.eligibility)}</p>
        <p><b>Stages:</b> ${esc(e.stages)}</p>
        <p><b>Prepare:</b> about ${esc(e.prep_months)} months</p>
        <ul>${e.tips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
        ${e.website ? link(e.website, "Official website") : "<small>Official portal: search the organising IIT's GATE website for the current year.</small>"}</article>`).join("");
    out.innerHTML = `${exams || "<p class='empty'>No exams match. Try another search or education level.</p>"}
      <article class="card3d"><h3>How to prepare for any government exam</h3><ul>${g.general_tips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></article>
      <article class="card3d"><h3>Trusted portals</h3>${g.portals.map((p) => `<div>${link(p.url, p.name)}</div>`).join("")}<small>${esc(g.note)}</small></article>`;
    enableTilt(out);
  } catch (e) { out.textContent = e.message; }
}
