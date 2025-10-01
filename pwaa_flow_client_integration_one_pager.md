# PWAA Flow + Client Integration — One-Pager

## 1) Architecture Sketch (components)
```
+-------------------+         +---------------------+         +------------------+
|       User        | <-----> |  Client Aggregator  | <-----> |  Public Archives |
| (Browser + UI)    |         |   (Mink-like CSA)   |         |   (P1..Pn)       |
+-------------------+         +----------+----------+         +---------+--------+
                                          |                              |
                                          |                              |
                                          v                              v
                                  +-------+--------+           +---------+--------+
                                  |  Private Archive| <------> |    PWAA @ URI-P  |
                                  |     (Pr1)       | 401 + P  | (AuthZ Server)   |
                                  +-----------------+  (auth)  +------------------+
```
**Roles**
- **User**: initiates capture lookup for a URI-R.
- **Client Aggregator (CSA)**: queries archives; merges TimeMaps/StarMaps; manages UI and auth prompts.
- **Public Archives (P1..Pn)**: respond freely with captures.
- **Private Archive (Pr1)**: protects private/personal captures; challenges unauthenticated requests.
- **PWAA (URI-P)**: issues, validates, and revokes tokens; encodes access profiles/scopes.

---

## 2) End-to-end Flow (sequence)
```
User            CSA (Client)        Public Archives       Private Archive (Pr1)         PWAA (URI-P)
 |                   |                    |                        |                        |
 | 1. Search URI-R   |                    |                        |                        |
 |------------------>| 2. Query P1..Pn    |--> mementos ---------->|                        |
 |                   | 3. Query Pr1       |                        |-- 401 + URI-P -------->|
 |                   |<-- pub results ----|                        |                        |
 | 4. UI: "Pr1 needs auth via PWAA"       |                        |                        |
 |<------------------|                    |                        |                        |
 | 5. Login/Grant at PWAA (popup/redirect)|                        |                        |-- verify creds
 |------------------>|--------------------|------------------------|----------------------->|
 |                   | 6. Receive token   |                        |                        |
 |<------------------|<--------------------------------------------- token ------------------|
 | 7. Retry Pr1 with token                |                        |<-- token --------------|
 |------------------>|--------------------|------------------------|--> mementos -----------|
 | 8. Merge & label results (StarMap/TimeMap)
 | 9. Show combined timeline + privacy badges
```

**Key behaviors**
- Public results stream immediately; private results appear only after PWAA auth.
- Tokens stored in session (not persistently); revocable/short-lived.
- No pre-auth leakage from Pr1 (only 401 + `authorization_uri`).

---

## 3) Token & Policy (at a glance)
- **Token**: JWT (or opaque) with claims: `sub`, `aud` (archive), `scope` (profiles), optional `allow` (URI-R patterns), `exp`.
- **Profiles** examples:
  - `profile:guest_min` → public only
  - `profile:student_private` → private course/wiki + public
  - `profile:pi_private` → all private + public
- **Introspection**: Pr1 may call PWAA `/introspect` to validate tokens.

---

## 4) Mini README Outline

### Title
**PWAA Demo: Private Archive Negotiation with a Client-Side Aggregator**

### Overview
Short demo showing how a client-side aggregator (CSA) merges **public** captures immediately and reveals **private** captures only after a PWAA-driven token exchange.

### Repository Structure
```
/ corpus/               # WARCs + CDXJ + manifest.json (tiers: public/private/personal)
/ pwaa/                 # PWAA mock (authorize/token/introspect, JWT signing keys)
/ private-archive/      # Pr1 mock server (401 challenge + token validation)
/ public-archives/      # simple stubs or passthroughs for public captures
/ client/               # CSA (Mink-like) with UI: progress, auth prompt, badges
/ docs/                 # diagrams, sequence charts, evaluation notes
```

### Setup
- Prereqs: Node 18+/Python 3.10+ (pick one stack), npm/pip, OpenSSL for keygen.
- Environment: `.env` for PWAA issuer/audience, key paths, Pr1 base URL.
- Generate keys: `make keys` (or script) → JWKS + PEM.

### Run (local dev)
1. `pnpm i && pnpm -r start` (or `docker compose up`) to boot **PWAA**, **Pr1**, **CSA**.
2. Load the CSA (if extension) or open `client/index.html` (if web app).
3. In the UI, enter a **URI-R** from the corpus manifest and click **Fetch**.

### Demo Walkthrough
1. Watch public results stream in (badges: **Public**).
2. See banner: *“Private archive requires authentication via PWAA.”*
3. Click **Connect PWAA** → complete login → token issued.
4. Private results appear (badges: **Private** / **Personal**), merged chronologically.
5. Use **Disconnect** to clear token and observe private results disappear on refresh.

### Evaluation Guide
- **Correctness**: Private captures absent before auth; present after.
- **Latency**: TTFB (public), added auth round-trip, total time.
- **Completeness**: fraction of private mementos retrieved post-auth.
- **Resilience**: slow/down archives don’t block UI; partial results visible.
- **Privacy**: pre-auth reveals no counts/URIs from Pr1; logs scrubbed of tokens.

### Security Notes
- Tokens: short-lived; stored in session; never in URLs or persistent storage.
- CORS/redirects: use same-site dev setup or explicit redirect URIs.
- Revocation: support key rotation and `/introspect` checks in Pr1.

### Future Work
- StarGate for multi-dimensional negotiation (privacy, status=200, mime, etc.).
- Multi-archive PWAA federation; user-managed archive selection.
- Streaming TimeMaps; short-circuit slow archives; progress API.

---

## 5) Talking Points (for the live demo)
- “Public appears immediately; private appears **only after** PWAA auth.”
- “Tokens carry **profiles**; different users see different subsets—no re-login.”
- “No metadata leakage before auth; 401 only discloses the PWAA endpoint.”

