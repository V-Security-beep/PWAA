// pwaa-gateway.js
import { policies } from "./policy.js";
import { ensureRow, mark, enableCancel, getConsent, acquireToken, pushResult } from "./ui.js";

// ===== Runtime state =====
const controllers = new Map(); // host -> { type: "mock"|"real", timer|controller }
const tokens      = new Map(); // host -> { token, exp }

// Archives can be slow; give them time.
const DEFAULT_TIMEOUT_MS = 20000;

const now = () => Date.now();
const hostLabel = (host) => (policies[host]?.displayName || host);

// Public API for app.js
export function startRun() {
  controllers.clear();
}
export function cancelAll() {
  for (const [host] of controllers) cancelHost(host);
}
export function cancelHost(host) {
  const ctl = controllers.get(host);
  if (!ctl) return;
  controllers.delete(host);

  if (ctl.type === "mock") {
    clearTimeout(ctl.timer);
  } else if (ctl.type === "real") {
    ctl.controller.abort("user-cancel");
  }
  mark(host, "CANCELLED by user");
  enableCancel(host, false);
}

// ===== Helpers =====
function isMockUrl(url) {
  try {
    const u = new URL(url);
    return u.protocol === "mock:";
  } catch {
    return false;
  }
}

// Read the response body exactly once.
// Prefer JSON by header; otherwise read text and attempt JSON parse.
async function readPayloadOnce(res) {
  const ct = (res.headers.get("content-type") || "").toLowerCase();
  if (ct.includes("application/json")) {
    try { return await res.json(); } catch { /* fall through to text */ }
  }
  const txt = await res.text(); // consume once
  try { return JSON.parse(txt); } catch { return txt; }
}

// Simulated network for mock://public-fast, mock://public-slow, mock://private
function mockFetch(url) {
  const u = new URL(url);
  const host = u.host; // 'public-fast' | 'public-slow' | 'private'

  const delays = { "public-fast": 1200, "public-slow": 5000, "private": 3000 };
  const delay  = delays[host] ?? 2000;

  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      // Private requires token to succeed
      if (host === "private" && !tokens.get(host)?.token) {
        resolve({ ok: false, status: 401, headers: new Headers({ "content-type": "application/json" }),
                  json: async () => ({ error: "Unauthorized" }) });
      } else {
        const mementos = Array.from({ length: host === "public-slow" ? 7 : 5 }, (_, i) => ({
          datetime: new Date(now() - (i + 1) * 86400000).toISOString(),
          uri: `https://${host}/memento/${i}`
        }));
        resolve({
          ok: true,
          status: 200,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({ source: host, count: mementos.length, mementos })
        });
      }
    }, delay);

    controllers.set(host, { type: "mock", timer });
  });
}

// ===== Core gateway fetch =====
export async function pwaaFetch(url, opts = {}) {
  const u = new URL(url);
  const host = u.host;
  const label = hostLabel(host);

  // Row + initial state
  ensureRow(host, label);
  mark(host, "NEGOTIATING …");

  // Policy lookup
  const policy = policies[host] || { requiresConsent: false, requiresToken: false };

  // 1) Consent
  if (policy.requiresConsent) {
    const ok = await getConsent(host, label);
    if (!ok) {
      mark(host, "SKIPPED (no consent)");
      pushResult(host, "Skipped (no consent)", "User denied access", "warn");
      return { skipped: true };
    }
  }

  // 2) Token (mock auth)
  if (policy.requiresToken) {
    const rec = tokens.get(host);
    const valid = rec && rec.exp > now();
    if (!valid) {
      const ok = await acquireToken(host, label);
      if (!ok) {
        mark(host, "DENIED (no token)");
        pushResult(host, "Denied (no token)", "User refused sign-in", "err");
        return { denied: true };
      }
      tokens.set(host, { token: "demo-token-123", exp: now() + 5 * 60 * 1000 });
    }
  }

  // 3) Dispatch: mock vs real
  if (isMockUrl(url)) {
    mark(host, "FETCHING …");
    enableCancel(host, true, () => cancelHost(host));

    try {
      const res = await mockFetch(url);
      enableCancel(host, false);
      controllers.delete(host);

      if (!res.ok) {
        mark(host, `ERROR (${res.status})`);
        const payload = await res.json().catch(() => ({ error: "Unknown error" }));
        pushResult(host, `Error ${res.status}`, payload, "err");
        return { error: `HTTP ${res.status}` };
      }

      const data = await res.json();
      mark(host, "SUCCESS");
      pushResult(host, "Success (mock)", data, "ok");
      return data;
    } catch (e) {
      enableCancel(host, false);
      controllers.delete(host);
      mark(host, "NETWORK ERROR");
      pushResult(host, "Network error (mock)", String(e), "err");
      return { error: String(e) };
    }
  }

  // Real network path with timeout & cancel
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort("timeout"), DEFAULT_TIMEOUT_MS);
  controllers.set(host, { type: "real", controller });

  const headers = new Headers(opts.headers || {});
  if (tokens.get(host)?.token) headers.set("Authorization", `Bearer ${tokens.get(host).token}`);

  mark(host, "FETCHING …");
  enableCancel(host, true, () => cancelHost(host));

  try {
    const res = await fetch(url, { ...opts, headers, signal: controller.signal, cache: "no-store" });
    clearTimeout(timeout);
    enableCancel(host, false);
    controllers.delete(host);

    if (!res.ok) {
      mark(host, `ERROR (${res.status})`);
      const payload = await readPayloadOnce(res);
      pushResult(host, `Error ${res.status}`, payload, "err");
      return { error: `HTTP ${res.status}` };
    }

    const payload = await readPayloadOnce(res);
    mark(host, "SUCCESS");
    pushResult(host, "Success (real)", payload, "ok");
    return payload;
  } catch (e) {
    clearTimeout(timeout);
    enableCancel(host, false);
    controllers.delete(host);

    const msg = e && String(e.message || e);
    if (msg && msg.includes("timeout")) {
      mark(host, "TIMED OUT");
      pushResult(host, "Timed out", "No response within timeout window", "warn");
      return { error: "timeout" };
    } else if (msg && msg.includes("user-cancel")) {
      // Already marked in cancelHost
      pushResult(host, "Cancelled", "User cancelled request", "warn");
      return { error: "cancelled" };
    } else {
      mark(host, "NETWORK ERROR");
      pushResult(host, "Network error", String(e), "err");
      return { error: String(e) };
    }
  }
}

