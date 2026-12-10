// Thin wrapper over the Flask API + shared state
export const state = { userId: localStorage.getItem("ariva_uid") || null, name: localStorage.getItem("ariva_name") || "", answers: {}, profile: {}, result: null, careers: null };
// Shared hooks filled in by main.js / ask.js so view modules do not import each other
export const app = { show() {}, ensureSession: async () => false, askAriva() {}, startAssessment() {}, toast() {} };

async function call(path, opts = {}) {
  const res = await fetch(path, { headers: { "Content-Type": "application/json" }, ...opts });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Something went wrong");
  return data;
}
export const api = {
  authMe: () => call("/api/auth/me"),
  questions: () => call("/api/assessment/questions"),
  submit: (answers) => call("/api/assessment/submit", { method: "POST", body: JSON.stringify({ user_id: state.userId, answers }) }),
  roadmap: () => call("/api/roadmap", { method: "POST", body: JSON.stringify({ user_id: state.userId }) }),
  govt: (params) => call("/api/govt?" + new URLSearchParams({ user_id: state.userId || "", ...params })),
  careers: () => call("/api/careers"),
  profile: () => call("/api/profile/" + encodeURIComponent(state.userId)),
  chat: (message) => call("/api/chat", { method: "POST", body: JSON.stringify({ user_id: state.userId, message }) }),
};
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const link = (url, label) => (url ? `<a class="link" href="${esc(url)}" target="_blank" rel="noopener">${esc(label || url)}</a>` : "");
