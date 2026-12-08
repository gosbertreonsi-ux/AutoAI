export function webUrl(value) {
  const u = new URL(value);
  if (!["http:", "https:"].includes(u.protocol) || u.username || u.password) throw new Error("Only HTTP(S) URLs without embedded credentials are allowed.");
  return u;
}
export function sameOrigin(value, origin) {
  try { return webUrl(value).origin === origin; } catch { return false; }
}
export function sensitive(meta) {
  return /password|passcode|one.time|\botp\b|verification code|security code|credit card|card number|\bcvv\b|secret|api.key|access.token|recovery code|private key|social security/i.test([meta.type,meta.label,meta.name,meta.autocomplete].join(" "));
}
export function parseAction(raw, targets) {
  let a;
  try { a = JSON.parse(raw); } catch { throw new Error("Model returned invalid JSON."); }
  if (!a || typeof a !== "object" || Array.isArray(a)) throw new Error("Invalid action.");
  if (!["click","fill","scroll","wait","done"].includes(a.action)) throw new Error("Unsupported action.");
  if (a.action === "click" || a.action === "fill") {
    if (!Number.isInteger(a.target) || !targets.has(a.target)) throw new Error("Unknown target.");
    const t = targets.get(a.target);
    if (sensitive(t)) throw new Error("Sensitive fields must be handled manually.");
    if (a.action === "fill" && (!t.editable || typeof a.text !== "string" || a.text.length > 4000)) throw new Error("Invalid fill action.");
  }
  if (a.action === "done" && (typeof a.summary !== "string" || a.summary.length > 4000)) throw new Error("Missing completion summary.");
  return a;
}
export function approvalNeeded(action) { return ["click","fill"].includes(action.action); }
export function assertPageOrigin(url, origin) { if (!sameOrigin(url, origin)) throw new Error("Page left the authorized origin. Return manually before starting again."); }
