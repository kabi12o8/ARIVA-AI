// Module 1: conversational career assessment
import { api, state, app, esc } from "./api.js";
import { enableTilt } from "./tilt.js";

const chat = () => document.getElementById("chat");
const box = () => document.getElementById("answers");
let questions = [], idx = 0, done = false;

export function say(who, text, target = chat()) {
  const d = document.createElement("div");
  d.className = "msg " + who;
  d.textContent = text;
  target.appendChild(d);
  target.scrollTop = target.scrollHeight;
  return d;
}

export async function beginAssessment(onDone) {
  questions = await api.questions();
  idx = 0; state.answers = {}; done = false;
  chat().innerHTML = ""; document.getElementById("result").innerHTML = "";
  say("bot", `Hi ${state.name}! I will ask ${questions.length} quick questions. There are no wrong answers.`);
  ask(onDone);
}

function ask(onDone) {
  const q = questions[idx];
  say("bot", q.text);
  const b = box(); b.innerHTML = "";
  if (q.type === "text") {
    const input = document.createElement("input");
    input.type = "text";
    input.placeholder = "Type your answer";
    input.maxLength = 120;
    input.autocomplete = "off";
    input.spellcheck = true;
    input.setAttribute("aria-label", "Type your answer");

    // Robust styling and interaction guarantees for physical keyboard typing
    input.style.setProperty("color", "#1f1611", "important");
    input.style.setProperty("-webkit-text-fill-color", "#1f1611", "important");
    input.style.setProperty("caret-color", "#f05a00", "important");
    input.style.setProperty("background-color", "#ffffff", "important");
    input.style.setProperty("pointer-events", "auto", "important");
    input.style.setProperty("opacity", "1", "important");

    const go = document.createElement("button");
    go.className = "btn";
    go.textContent = "Next";
    go.type = "button";

    const submit = () => {
      const val = (input.value || "").trim();
      if (!val) {
        app.toast?.("Please type an answer before continuing.");
        input.focus();
        return;
      }
      next(q, val, val, onDone);
    };

    go.addEventListener("click", (e) => {
      e.preventDefault();
      submit();
    });

    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        submit();
      }
    });

    b.append(input, go);
    setTimeout(() => {
      input.focus();
      input.click();
    }, 30);
    return;
  }
  const picked = new Map();
  q.options.forEach((o) => {
    const chip = Object.assign(document.createElement("button"), { className: "chip", textContent: o.label, type: "button" });
    const val = o.tag ?? o.value;
    chip.onclick = () => {
      if (q.type === "single") return next(q, val, o.label, onDone);
      picked.has(val) ? (picked.delete(val), chip.classList.remove("sel")) : (picked.set(val, o.label), chip.classList.add("sel"));
    };
    b.appendChild(chip);
  });
  if (q.type === "multi") {
    const go = Object.assign(document.createElement("button"), { className: "btn", textContent: "Next", type: "button" });
    go.onclick = () => next(q, [...picked.keys()], [...picked.values()].join(", ") || "None of these", onDone);
    b.appendChild(go);
  }
}

async function next(q, value, label, onDone) {
  state.answers[q.id] = value;
  say("me", label);
  idx += 1;
  if (idx < questions.length) return ask(onDone);
  box().innerHTML = "";
  say("bot", "Thanks! Let me work out your strengths and best-fit careers...");
  try {
    const res = await api.submit(state.answers);
    done = true; renderResult(res); state.result = res; onDone?.();
  } catch (e) { say("bot", e.message); }
}

export function renderResult(res) {
  const out = document.getElementById("result");
  out.innerHTML = `
    <h2>Your career matches</h2>
    <div class="grid3d">${res.top_careers.map((c) => `
      <article class="card3d"><h3>${esc(c.title)}</h3>
        <div class="bar"><i style="width:${c.match}%"></i></div>
        <small>${c.match}% match</small><p>${esc(c.summary)}</p>
        <div>${c.skills_to_build.map((s) => `<span class="tag">${esc(s)}</span>`).join("")}</div></article>`).join("")}
    </div>
    <h2 style="margin-top:2rem">Ariva's advice</h2>
    <article class="card3d"><p style="white-space:pre-wrap;margin:0">${esc(res.advice)}</p></article>`;
  enableTilt(out);
}
export const assessmentDone = () => done;
export const setDone = (v) => { done = !!v; };
