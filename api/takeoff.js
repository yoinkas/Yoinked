const crypto = require("crypto");
const zlib = require("zlib");

const COOKIE_NAME = "yoinked_takeoff_session";
const UNLOCK_AT = Date.parse("2027-02-08T05:00:00.000Z");
const SESSION_SECONDS = 30 * 60;

function equal(left, right) {
  const a = Buffer.from(String(left || ""));
  const b = Buffer.from(String(right || ""));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function parseCookies(header) {
  const result = {};
  for (const part of String(header || "").split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    try {
      result[part.slice(0, index).trim()] = decodeURIComponent(part.slice(index + 1).trim());
    } catch {}
  }
  return result;
}

function sessionSecret() {
  return process.env.TAKEOFF_SESSION_SECRET || process.env.TAKEOFF_PASSWORD || "";
}

function signature(expiry) {
  return crypto.createHmac("sha256", sessionSecret()).update(String(expiry)).digest("hex");
}

function createSession() {
  const expiry = Date.now() + SESSION_SECONDS * 1000;
  return `${expiry}.${signature(expiry)}`;
}

function validSession(token) {
  if (!token || !sessionSecret()) return false;
  const [expiryText, supplied] = String(token).split(".");
  const expiry = Number(expiryText);
  if (!Number.isFinite(expiry) || expiry <= Date.now() || !supplied) return false;
  return equal(supplied, signature(expiryText));
}

function send(response, status, contentType, body) {
  response.statusCode = status;
  response.setHeader("Content-Type", contentType);
  response.setHeader("Cache-Control", "no-store, private");
  response.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("X-Frame-Options", "DENY");
  response.setHeader("Referrer-Policy", "no-referrer");
  response.end(body);
}

function lockedPage(message = "") {
  const safeMessage = String(message).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Takeoff Write-Up | Yoinked</title><meta name="robots" content="noindex,nofollow,noarchive">
<style>
:root{color-scheme:dark;--bg:#0c1016;--panel:#141a23;--line:#283342;--text:#e7edf5;--muted:#a4b1c2;--accent:#73d6c2}*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:radial-gradient(ellipse at 50% -15%,#1d3140 0,transparent 55%),var(--bg);color:var(--text);font:16px/1.7 Inter,system-ui,sans-serif}.panel{width:min(540px,100%);padding:34px;border:1px solid var(--line);border-radius:18px;background:var(--panel);box-shadow:0 24px 80px #0005}.eyebrow{color:var(--accent);font-size:.75rem;letter-spacing:.16em;text-transform:uppercase;font-weight:700}h1{font-size:2.5rem;line-height:1.1;margin:.35em 0}p{color:#c6d0dc}.lock{color:var(--muted);font-size:.9rem}label{display:block;margin:22px 0 7px;font-size:.9rem}input{width:100%;border:1px solid #3c4a5b;border-radius:9px;background:#0c1118;color:var(--text);padding:13px 14px;font:inherit}button{margin-top:14px;border:0;border-radius:9px;padding:12px 18px;background:var(--accent);color:#071411;font:700 1rem inherit;cursor:pointer}.status{min-height:1.5em;color:#ffc1b4;font-size:.9rem}.back{color:#b8c5d4;font-size:.88rem}
</style></head><body><main class="panel"><div class="eyebrow">Hack The Box · Hard · Linux</div><h1>Takeoff</h1>
<p>The full write-up is password protected until February 8, 2027. The public card has a short teaser if you want a preview.</p>
<p class="lock">Enter the password to read the complete write-up.</p><form id="unlock"><label for="password">Write-up password</label><input id="password" name="password" type="password" autocomplete="current-password" required><button type="submit">Unlock write-up</button><p class="status" id="status" role="status">${safeMessage}</p></form>
<p class="back"><a href="/hacking.html" style="color:inherit">← Back to write-ups</a></p></main>
<script>document.getElementById("unlock").addEventListener("submit",async e=>{e.preventDefault();const s=document.getElementById("status");s.textContent="Checking password…";try{const r=await fetch("/takeoff",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password:document.getElementById("password").value})});if(r.ok){location.reload();return}const data=await r.json().catch(()=>({}));s.textContent=data.error||"Access denied."}catch{s.textContent="Could not reach the write-up service."}});</script></body></html>`;
}

function writeupHtml() {
  const packed = process.env.TAKEOFF_CONTENT_GZIP_B64;
  if (!packed) return null;
  return zlib.gunzipSync(Buffer.from(packed, "base64")).toString("utf8");
}

module.exports = async function handler(request, response) {
  const unlockedByDate = Date.now() >= UNLOCK_AT;
  const token = parseCookies(request.headers.cookie)[COOKIE_NAME];
  const authenticated = unlockedByDate || validSession(token);

  if (request.method === "POST") {
    if (unlockedByDate) {
      send(response, 200, "application/json; charset=utf-8", JSON.stringify({ ok: true, unlocked: true }));
      return;
    }
    const configuredPassword = process.env.TAKEOFF_PASSWORD;
    if (!configuredPassword || !sessionSecret()) {
      send(response, 503, "application/json; charset=utf-8", JSON.stringify({ error: "The write-up gate is not configured yet." }));
      return;
    }
    let body;
    try {
      body = typeof request.body === "string" ? JSON.parse(request.body || "{}") : request.body || {};
    } catch {
      send(response, 400, "application/json; charset=utf-8", JSON.stringify({ error: "Invalid request." }));
      return;
    }
    if (!equal(body.password, configuredPassword)) {
      send(response, 401, "application/json; charset=utf-8", JSON.stringify({ error: "Incorrect password." }));
      return;
    }
    response.setHeader("Set-Cookie", `${COOKIE_NAME}=${encodeURIComponent(createSession())}; Path=/takeoff; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_SECONDS}`);
    send(response, 200, "application/json; charset=utf-8", JSON.stringify({ ok: true }));
    return;
  }

  if (request.method !== "GET") {
    response.setHeader("Allow", "GET, POST");
    send(response, 405, "text/plain; charset=utf-8", "Method Not Allowed");
    return;
  }
  if (!authenticated) {
    response.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
    if (!process.env.TAKEOFF_PASSWORD || !sessionSecret() || !process.env.TAKEOFF_CONTENT_GZIP_B64) {
      send(response, 503, "text/html; charset=utf-8", lockedPage("The password gate is not configured on this host yet."));
      return;
    }
    send(response, 200, "text/html; charset=utf-8", lockedPage());
    return;
  }
  let html;
  try {
    html = writeupHtml();
  } catch (error) {
    console.error("Takeoff write-up content could not be decoded:", error.message);
  }
  if (!html) {
    send(response, 503, "text/html; charset=utf-8", lockedPage("The write-up content is not configured on this host yet."));
    return;
  }
  response.setHeader("Content-Security-Policy", "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
  send(response, 200, "text/html; charset=utf-8", html.replace(/assets\/cover\.jpg/g, "/posts/takeoff/assets/cover.jpg"));
};
