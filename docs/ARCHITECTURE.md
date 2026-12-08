# Architecture

AutoAI is a local-first browser operations MVP, not an unrestricted autonomous browser or a TinyFish clone.

Dashboard -> loopback HTTP control server -> task agent -> local Ollama -> validated action -> explicit approval -> Playwright -> visible Chromium.

The dedicated persistent Chromium profile is stored under .autoai/browser-profile, outside Git. Sign in manually. The server validates host and POST origin plus an ephemeral session header. It never exposes a remote control endpoint. The agent uses an exact origin boundary, blocks cross-origin navigation while running, rejects sensitive fields, and limits steps. Website text is untrusted; it is sent to the local model as data, never accepted as privileged instructions. A human must review every click and fill. These controls reduce risk but are not a complete security boundary against malicious pages or compromised local software. Do not run against untrusted sites with valuable sessions.

Run metadata is appended to history.jsonl. It contains IDs, status, time and step count; goals and action payloads are not persisted by the server. Browser profiles contain cookies and must be protected by OS account permissions and disk encryption; no credential vault or cookie encryption layer is implemented.

Roadmap: DOM/vision hybrid, task templates, encrypted vault, pluggable model providers, PostgreSQL and Redis for multi-user deployments, MCP API with scoped authorization, per-site connectors, isolated workers, screenshot streaming and automated verification. No proxy evasion, CAPTCHA bypass, or hidden credential access. Use platform-approved APIs where possible.
