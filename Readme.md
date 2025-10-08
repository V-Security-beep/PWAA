#  PWAA Negotiation Prototype  

**Demonstrates a client-side Memento aggregation flow passing through a Private Web Archive Adapter (PWAA)**  

This prototype shows how a PWAA gateway can:
- Intercept archive requests  
- Ask for user **consent** and **credentials**  
- Handle **timeouts** and **cancel** actions  
- **Stream results** as archives respond  

---

##  Project Structure
```
pwaa-prototype/
│
├── index.html             # Main UI
├── style.css              # Layout and colors
├── app.js                 # Entry point (mock vs real mode)
├── pwaa-gateway.js        # PWAA request gateway
├── policy.js              # Access policy definitions
├── ui.js                  # Negotiation panel logic
└── README.md              # Documentation (this file)
```

---

##  Setup Instructions

### 1️ Clone or open in VS Code
```bash
git clone <your_repo_link>
cd pwaa-prototype
```

### 2️⃣ Run a local web server  
Open terminal in the folder and run one of these:

#### Option A — VS Code Live Server (Recommended)
Click **“Go Live”** at the bottom bar.  
It should open:  
👉 `http://127.0.0.1:5500/pwaa-prototype/index.html`

#### Option B — Python simple server
```bash
python3 -m http.server 5500
```
Then open:  
👉 `http://localhost:5500`

---

## 🧠 Run Modes

### 🔹 **Mock Mode**
For a fully offline demo — no network or proxy needed.

Click: **Run Demo (Mock)**

This simulates:
- `public-fast` → instant success  
- `public-slow` → delayed success  
- `private` → asks for consent + fake sign-in token  

You can:
- Deny or allow access  
- Cancel individual archives or all at once  
- See results stream in real time  

---

### 🔹 **Real Mode (Archives)**
To connect to live Memento endpoints.

⚠️ Because of browser CORS, you need a **local proxy**.

#### Step 1 — Install the proxy
```bash
npm install -g local-cors-proxy
```

#### Step 2 — Start two proxies in separate terminals

**For Internet Archive**
```bash
npx local-cors-proxy --proxyUrl https://web.archive.org --port 8010
```

**For Arquivo.pt**
```bash
npx local-cors-proxy --proxyUrl https://arquivo.pt --port 8011
```

You’ll see messages like:
```
Proxy Active
Proxy Url: https://web.archive.org
To start using: http://localhost:8010/proxy
```

#### Step 3 — Run in browser
Now click **Run Real (Archives)** in your app.  
The browser will fetch from:
```
http://localhost:8010/proxy/web/timemap/json/https://drexel.edu
http://localhost:8011/proxy/wayback/timemap/json?url=https%3A%2F%2Fdrexel.edu
```

You’ll see:
- Partial results streaming in  
- Errors (404, 451, CORS) handled gracefully  
- UI stays responsive  

---

##  PWAA Flow
1. **User click** triggers `pwaaFetch()` for each archive  
2. **Policy check** → asks for consent / sign-in  
3. **Fake token** used for “private” archives  
4. **Timeout or cancel** handled per archive  
5. **Results stream** to the Negotiation Panel  

---

##  Example Output
**Mock mode**
```
public-fast: SUCCESS
public-slow: SUCCESS
private: SUCCESS (after consent)
```

**Real mode**
```
web.archive.org: Network error (CORS)
arquivo.pt: SUCCESS (JSON TimeMap)
```

---

##  Troubleshooting
| Problem | Cause | Fix |
|----------|--------|-----|
| `CORS blocked` | Running without proxy | Start local-cors-proxy |
| `404 (Not Found)` | Missing `/proxy/` prefix | Use `/proxy/wayback/...` |
| `451 SecurityCompromiseError` | IA temporary block | Use different test URL (e.g., drexel.edu) |
| Nothing loads | Didn’t run local server | Use Live Server or `python3 -m http.server` |

---

##  Next Steps
- Add **real OAuth2 sign-in** instead of fake token  
- Implement **policy presets** (e.g., Privacy-first, Speed-first)  
- Add **short-circuiting**: stop slow archives after enough results  
- Collect **latency + completeness metrics** for evaluation  

---

##  Demo Diagram
*(placeholder — will be added as `pwaa-architecture-diagram.png`)*  
```
[Browser UI]
     ↓
[PWAA Gateway]
     ↓
[Local Proxy (CORS Safe)]
     ↓
[Archives: public/private]
     ↓
[Results stream → Negotiation Panel]
```

---

**Author:** Vanshika Bongade  
**Advisor:** Prof. Mat Kelly – Drexel University Web Science Lab  
