// Minimal UI toolkit for the negotiation panel & result stream.

const panelEl   = document.getElementById("panel");
const resultsEl = document.getElementById("results");
const rows = new Map(); // host -> { el, statusEl, metaEl, cancelBtn }

let autoConsent = false;
let autoSignin  = false;

export function setAuto({ consent, signin }) {
  autoConsent = !!consent;
  autoSignin  = !!signin;
}

export function resetUI() {
  panelEl.innerHTML = "";
  resultsEl.innerHTML = "";
  rows.clear();
}

export function ensureRow(host, label = host) {
  if (rows.has(host)) return rows.get(host);
  const el = document.createElement("div");
  el.className = "row";
  el.dataset.host = host;
  el.innerHTML = `
    <div>
      <div><span class="badge">${label}</span></div>
      <div class="meta">Waiting…</div>
    </div>
    <div class="actions">
      <button class="cancel" disabled>Cancel</button>
    </div>
  `;
  const metaEl   = el.querySelector(".meta");
  const cancelEl = el.querySelector(".cancel");
  panelEl.appendChild(el);
  const rec = { el, metaEl, cancelEl };
  rows.set(host, rec);
  return rec;
}

export function mark(host, statusText) {
  const rec = rows.get(host);
  if (!rec) return;
  rec.metaEl.textContent = statusText;
}

export function enableCancel(host, enabled, onClick) {
  const rec = rows.get(host);
  if (!rec) return;
  rec.cancelEl.disabled = !enabled;
  rec.cancelEl.onclick = enabled ? onClick : null;
}

export async function getConsent(host, displayName = host) {
  if (autoConsent) return true;
  return confirm(`This archive (${displayName}) is private and requires access. Allow?`);
}

export async function acquireToken(host, displayName = host) {
  if (autoSignin) return true;
  return confirm(`Sign in to ${displayName}? (demo token)`);
}

export function pushResult(host, title, payload, className = "") {
  const card = document.createElement("div");
  card.className = `result-card ${className}`;
  card.innerHTML = `
    <div><strong>${title}</strong> <span class="badge">${host}</span></div>
    <pre>${typeof payload === "string" ? payload : JSON.stringify(payload, null, 2)}</pre>
  `;
  resultsEl.prepend(card);
}
