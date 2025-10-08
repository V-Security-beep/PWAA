import { pwaaFetch, startRun, cancelAll } from "./pwaa-gateway.js";
import { resetUI, setAuto, ensureRow, mark } from "./ui.js";

export function setupApp() {
  const btnMock   = document.getElementById("run-mock");
  const btnReal   = document.getElementById("run-real");
  const btnCancel = document.getElementById("cancel-all");
  const autoC     = document.getElementById("auto-consent");
  const autoS     = document.getElementById("auto-signin");

  const mockSources = [
    "mock://public-fast/resource?url=https://example.com",
    "mock://public-slow/resource?url=https://example.com",
    "mock://private/resource?url=https://example.com"
  ];

  // Real Memento timemap endpoints (require local server due to CORS)
  const realSources = [
    "https://web.archive.org/web/timemap/json/https://bridgeport.edu",
    "https://r.jina.ai/http://web.archive.org/web/timemap/json/https://example.com",
    "https://r.jina.ai/https://arquivo.pt/wayback/timemap/json?url=https://example.com",
    "http://localhost:8010/proxy/web/timemap/json/https://drexel.edu",// Internet Archive via proxy
    "http://localhost:8011/proxy/wayback/timemap/json?url=https://example.com" // Arquivo.pt via proxy
    // Add more archives if desired…
  ];

  async function run(sources) {
    resetUI();
    startRun();
    btnCancel.disabled = false;
    setAuto({ consent: autoC.checked, signin: autoS.checked });

    // Pre-render rows for a stable UI order
    sources.forEach(s => {
      const host = new URL(s).host;
      ensureRow(host);
      mark(host, "QUEUED");
    });

    // Kick off all requests in parallel; stream results into the UI as each settles
    const tasks = sources.map(async (src) => {
      const host = new URL(src).host;
      mark(host, "START");
      const result = await pwaaFetch(src);
      return { host, result };
    });

    // Wait for all to settle, then disable "Cancel All"
    await Promise.allSettled(tasks);
    btnCancel.disabled = true;
  }

  btnMock.onclick = () => run(mockSources);
  btnReal.onclick = () => {
    alert("Real mode uses live archives and may need a local server (e.g., VS Code Live Server or `python3 -m http.server`) due to CORS.");
    run(realSources);
  };
  btnCancel.onclick = () => cancelAll();
}
