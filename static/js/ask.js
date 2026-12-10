// Ask Ariva: compact floating widget over the existing RAG chat API (/api/chat)
import { api, state, app } from "./api.js";
import { say } from "./assessment.js";

const KEY = "ariva_chat_ui"; // open | min | closed
let log, greetEl, busy = false;

const greeting = () => `Hey ${state.name || "there"}! 👋\nI'm ARIVA, your personal career guide. How can I help you today?`;
export function refreshGreeting() { if (greetEl && log.children.length === 1) greetEl.textContent = greeting(); }

function setUi(mode, persist = true) {
  const w = document.getElementById("chatWidget"), f = document.getElementById("chatFab");
  w.hidden = mode === "closed"; f.hidden = mode !== "closed";
  w.classList.toggle("min", mode === "min");
  document.body.classList.toggle("chat-open", mode === "open");
  if (persist) localStorage.setItem(KEY, mode);
}
// On wide screens the widget is shown open on Home only (like the design), unless the user chose a state themselves.
export function autoDock(isHome) {
  if (localStorage.getItem(KEY) || !log) return;
  setUi(isHome && innerWidth >= 1600 ? "open" : "closed", false);
}
export function openChat() { setUi("open"); setTimeout(() => document.getElementById("askInput").focus(), 50); }

async function send(text) {
  text = (text || "").trim();
  if (!text || busy) return;
  if (!(await app.ensureSession())) return;
  busy = true; openChat();
  say("me", text, log);
  const wait = say("bot", "Thinking...", log); wait.classList.add("typing");
  try {
    const r = await api.chat(text);
    wait.classList.remove("typing");
    wait.textContent = r.reply + (r.sources?.length ? "\n\nSources: " + r.sources.join(", ") : "");
  } catch (err) { wait.classList.remove("typing"); wait.textContent = err.message; }
  log.scrollTop = log.scrollHeight; busy = false;
}

export function initAsk() {
  log = document.getElementById("askChat");
  greetEl = say("bot", greeting(), log);
  const form = document.getElementById("askForm"), input = document.getElementById("askInput");
  form.addEventListener("submit", (e) => { e.preventDefault(); const t = input.value; input.value = ""; send(t); });
  document.getElementById("qchips").addEventListener("click", (e) => { const b = e.target.closest("[data-q]"); if (b) send(b.dataset.q); });
  document.getElementById("chatMin").onclick = () => setUi(document.getElementById("chatWidget").classList.contains("min") ? "open" : "min");
  document.getElementById("chatClose").onclick = () => setUi("closed");
  document.getElementById("chatFab").onclick = openChat;
  app.askAriva = (t) => { openChat(); send(t); };
  const saved = localStorage.getItem(KEY);
  setUi(saved || "closed", false);
}
