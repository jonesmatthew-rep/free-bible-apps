// Word & Lamp forms (Cloudflare Worker).
// The site's Contact and "Have an app idea?" forms post here. Each submission is saved to the D1
// database first, then emailed to the site owner. If the email fails, the submission is still in the list at /admin.
//
// News sign-ups can also get a welcome email (src/welcome.js): automatically when WELCOME_AUTO is "on", or one at a
// time from /admin. Sending to sign-ups needs the Workers Paid plan; on the free plan Cloudflare only delivers to
// verified addresses, so "Send me a test" in /admin works there but welcomes to sign-ups come back "not sent".
//
// Secrets (set in the Cloudflare dashboard): MAIL_TO, ADMIN_KEY, TURNSTILE_SECRET (optional).
// Vars (wrangler.toml): MAIL_FROM, WELCOME_AUTO, WELCOME_FROM, WELCOME_REPLY_TO.

import { welcomeEmail } from "./welcome.js";

const ALLOWED_ORIGINS = [
  "https://wordandlamp.app",
  "https://www.wordandlamp.app",
  "https://jonesmatthew-rep.github.io",
  "https://davarhebrew.app",
  "http://localhost:8080",
  "http://localhost:8000"
];

// name: [max length, required]
const FORMS = {
  contact: { label: "Question", fields: { name: [120, true], email: [200, true], message: [5000, true] } },
  idea: { label: "App idea", fields: { name: [120, true], email: [200, true], church: [200, false], idea: [5000, true], audience: [2000, true] } },
  // "Keep me posted" sign-ups, e.g. from Davar's course-complete screen. Email only; app says where it came from.
  // A one-box form with autofill can be sent in a couple of seconds, so its time trap is shorter.
  news: { label: "News signup", minMs: 1000, fields: { email: [200, true], app: [60, false] } }
};
const TAGS = { idea: "App idea", contact: "Question", news: "News signup" };
const FIELD_LABELS = { app: "From", name: "Name", email: "Email", church: "Church or ministry", message: "Message", idea: "The idea", audience: "Who it's for" };
const MIN_MS_ON_PAGE = 3000;   // people take longer than this to fill in a form; scripts usually don't

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const json = (status, body, headers = {}) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
const page = (status, body, headers = {}, title = "Submissions") => new Response(
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title><style>
  body{font:16px/1.5 system-ui,sans-serif;margin:0;background:#EDF1F6;color:#14213A}main{max-width:860px;margin:0 auto;padding:20px}
  h1{font-size:1.5rem}a{color:#1B4F9C}.item{background:#fff;border:1px solid #D3DBE6;border-radius:12px;padding:16px;margin:0 0 14px}
  .item.done{opacity:.6}.meta{color:#536079;font-size:.9rem;margin:0 0 8px}.tag{display:inline-block;border-radius:99px;padding:1px 10px;font-weight:700;font-size:.85rem;background:#DCEBE7;color:#1F6F66}
  .tag.idea{background:#FBEBC4;color:#5B4300}dt{font-weight:700;margin-top:8px}dd{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}
  button,input{font:inherit;padding:8px 14px;border-radius:8px;border:1px solid #14213A;background:#fff;min-height:44px}button{cursor:pointer}
  form.inline{display:inline}.bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 16px}.warn{color:#A93A2A;font-weight:700}
  @media (prefers-color-scheme:dark){body{background:#0D1524;color:#E9EEF7}.item{background:#162136;border-color:#2A3853}.meta{color:#A0ACC3}a{color:#9DC1FF}button,input{background:#162136;color:#E9EEF7;border-color:#A0ACC3}}
  </style></head><body><main>${body}</main></body></html>`,
  { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", ...headers } });

async function ready(env) {
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT NOT NULL, form TEXT NOT NULL,
    name TEXT, email TEXT, church TEXT, body TEXT, audience TEXT, page TEXT,
    emailed INTEGER NOT NULL DEFAULT 0, done INTEGER NOT NULL DEFAULT 0)`).run();
  // Added for the welcome email: when it went out (or why it didn't), and unsubscribes.
  for (const col of ["welcomed TEXT", "unsubscribed TEXT"]) {
    try { await env.DB.prepare(`ALTER TABLE submissions ADD COLUMN ${col}`).run(); } catch { /* already there */ }
  }
}

/* ---------- Welcome email and unsubscribe ---------- */
async function hmac(env, text) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode("unsub:" + (env.ADMIN_KEY || "")), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text));
  return [...new Uint8Array(sig)].slice(0, 16).map(b => b.toString(16).padStart(2, "0")).join("");
}
const norm = e => String(e || "").trim().toLowerCase();
async function unsubLink(env, origin, email) {
  return `${origin}/unsubscribe?e=${encodeURIComponent(norm(email))}&t=${await hmac(env, norm(email))}`;
}

// Sends the welcome to one address and records the result on every sign-up row for it. Returns "sent" or an error code.
async function sendWelcome(env, origin, email, { test = false } = {}) {
  if (!env.EMAIL) return "no email binding";
  const unsub = await unsubLink(env, origin, email);
  const msg = welcomeEmail(unsub);
  let result = "sent";
  try {
    await env.EMAIL.send({
      to: email, from: { email: env.WELCOME_FROM || "hello@wordandlamp.app", name: "Word and Lamp" },
      replyTo: env.WELCOME_REPLY_TO || "hello@wordandlamp.app",
      subject: (test ? "[Test] " : "") + msg.subject, text: msg.text, html: msg.html,
      headers: { "List-Unsubscribe": `<${unsub}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" }
    });
  } catch (err) {
    result = (err && err.code) || "failed";
    console.error("Welcome email failed", result, err && err.message);
  }
  if (!test) await env.DB.prepare("UPDATE submissions SET welcomed = ? WHERE form = 'news' AND lower(email) = ?")
    .bind(result === "sent" ? "sent " + new Date().toISOString() : "not sent: " + result, norm(email)).run();
  return result;
}

async function unsubscribe(request, env, url) {
  const e = norm(url.searchParams.get("e")), t = url.searchParams.get("t") || "";
  const ok = !!(e && env.ADMIN_KEY && env.DB && t === await hmac(env, e));
  const show = (status, inner) => page(status, inner, {}, "Unsubscribe · Word and Lamp");
  if (!ok) return show(400, "<h1>Unsubscribe</h1><p>That link isn't complete. Reply to any of our emails and we'll take you off by hand.</p>");
  if (request.method === "POST") {
    // Mail apps' one-click unsubscribe button posts here too (List-Unsubscribe-Post).
    await ready(env);
    await env.DB.prepare("UPDATE submissions SET unsubscribed = ? WHERE form = 'news' AND lower(email) = ? AND unsubscribed IS NULL").bind(new Date().toISOString(), e).run();
    return show(200, `<h1>You're unsubscribed</h1><p>${esc(e)} won't get any more emails from Word and Lamp. Davar keeps working just the same.</p><p><a href="https://davarhebrew.app">Back to Davar</a></p>`);
  }
  // A plain visit only asks, so mail scanners that open links don't unsubscribe anyone.
  return show(200, `<h1>Unsubscribe</h1><p>Stop emails to <b>${esc(e)}</b>?</p><form method="post"><button>Yes, unsubscribe me</button></form>`);
}

async function sha(text) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, "0")).join("");
}

async function submit(request, env, cors) {
  const reply = (status, body) => json(status, body, cors);
  const origin = request.headers.get("Origin") || "";
  if (!ALLOWED_ORIGINS.includes(origin)) return reply(403, { error: "This form only works from the Word & Lamp site." });
  if (!env.DB) return reply(503, { error: "The form isn't connected yet. Please try again later." });

  if (env.FORM_LIMITER) {
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const { success } = await env.FORM_LIMITER.limit({ key: ip });
    if (!success) return reply(429, { error: "That's a lot of messages in a row. Wait a minute and try again." });
  }

  let data;
  try { data = await request.json(); } catch { return reply(400, { error: "That didn't come through properly. Please try again." }); }
  const form = FORMS[data.form];
  if (!form) return reply(400, { error: "Unknown form." });

  // Quiet spam traps: a hidden field people never see, and a form filled in faster than a person could.
  // Both get a normal "sent" reply so a script learns nothing.
  if (data.website || !(Number(data.elapsed) >= (form.minMs ?? MIN_MS_ON_PAGE))) return reply(200, { ok: true });

  const v = {};
  for (const [key, [max, required]] of Object.entries(form.fields)) {
    const val = String(data[key] ?? "").trim();
    if (required && !val) return reply(400, { error: `Please fill in "${FIELD_LABELS[key]}."` });
    if (val.length > max) return reply(400, { error: `"${FIELD_LABELS[key]}" is too long. Please shorten it to ${max} characters.` });
    v[key] = val;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) return reply(400, { error: "That email address doesn't look right. Check for a typo." });

  if (env.TURNSTILE_SECRET) {
    const check = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: String(data["cf-turnstile-response"] || ""), remoteip: request.headers.get("CF-Connecting-IP") || "" })
    }).then(r => r.json()).catch(() => ({ success: false }));
    if (!check.success) return reply(400, { error: "The spam check didn't pass. Reload the page and try again." });
  }

  await ready(env);
  const now = new Date().toISOString();
  const body = data.form === "idea" ? v.idea : data.form === "news" ? `Wants news${v.app ? " (signed up in " + v.app + ")" : ""}` : v.message;
  const saved = await env.DB.prepare(
    "INSERT INTO submissions (created_at, form, name, email, church, body, audience, page) VALUES (?,?,?,?,?,?,?,?)")
    .bind(now, data.form, v.name || "", v.email, v.church || "", body, v.audience || "", String(data.page || "").slice(0, 300)).run();
  const id = saved.meta.last_row_id;

  // Welcome email for news sign-ups, once per address, when switched on.
  if (data.form === "news" && env.WELCOME_AUTO === "on") {
    const prior = await env.DB.prepare("SELECT 1 FROM submissions WHERE form = 'news' AND lower(email) = ? AND id <> ? AND (welcomed LIKE 'sent%' OR unsubscribed IS NOT NULL) LIMIT 1")
      .bind(norm(v.email), id).first();
    if (!prior) await sendWelcome(env, new URL(request.url).origin, v.email);
  }

  // Email is best-effort: the submission is already saved.
  if (env.EMAIL && env.MAIL_TO && env.MAIL_FROM) {
    const lines = Object.keys(form.fields).filter(k => v[k]).map(k => `${FIELD_LABELS[k]}:\n${v[k]}`);
    const adminUrl = new URL("/admin", request.url).href;
    try {
      await env.EMAIL.send({
        to: env.MAIL_TO,
        from: env.MAIL_FROM,
        replyTo: v.email,
        subject: `${form.label} from ${(v.name || v.email).replace(/[\r\n]+/g, " ").slice(0, 80)} (Word & Lamp)`,
        text: `${lines.join("\n\n")}\n\n--\nReply to this email to answer ${v.name || v.email}.\nAll submissions: ${adminUrl}`
      });
      await env.DB.prepare("UPDATE submissions SET emailed = 1 WHERE id = ?").bind(id).run();
    } catch (err) {
      console.error("Email failed for submission", id, err && err.code, err && err.message);
    }
  }
  return reply(200, { ok: true });
}

/* ---------- /admin: the list of everything that has come in ---------- */
async function signedIn(request, env) {
  if (!env.ADMIN_KEY) return false;
  const cookie = (request.headers.get("Cookie") || "").match(/(?:^|;\s*)fba_admin=([a-f0-9]{64})/);
  return !!cookie && cookie[1] === await sha("fba:" + env.ADMIN_KEY);
}

async function admin(request, env, url) {
  if (!env.ADMIN_KEY) return page(503, "<h1>Submissions</h1><p>Add a secret named <b>ADMIN_KEY</b> to this Worker in the Cloudflare dashboard to turn this page on.</p>");
  const loginForm = note => page(note ? 401 : 200, `<h1>Submissions</h1>${note ? `<p class="warn">${note}</p>` : ""}
    <form method="post" action="/admin/login" class="bar"><label for="k">Admin key</label><input id="k" name="key" type="password" autocomplete="current-password" required><button>Sign in</button></form>`);

  if (request.method === "POST" && url.pathname === "/admin/login") {
    if (env.FORM_LIMITER) {
      const { success } = await env.FORM_LIMITER.limit({ key: "admin:" + (request.headers.get("CF-Connecting-IP") || "unknown") });
      if (!success) return loginForm("Too many tries. Wait a minute.");
    }
    const key = String((await request.formData()).get("key") || "");
    if (await sha("cmp:" + key) !== await sha("cmp:" + env.ADMIN_KEY)) return loginForm("That key isn't right.");
    return new Response(null, { status: 303, headers: { Location: "/admin", "Set-Cookie": `fba_admin=${await sha("fba:" + env.ADMIN_KEY)}; Path=/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=2592000` } });
  }
  if (!await signedIn(request, env)) return loginForm("");
  if (!env.DB) return page(503, "<h1>Submissions</h1><p>The database isn't connected.</p>");
  await ready(env);

  if (request.method === "POST") {
    const f = await request.formData();
    const id = Number(f.get("id"));
    if (url.pathname === "/admin/done") await env.DB.prepare("UPDATE submissions SET done = 1 - done WHERE id = ?").bind(id).run();
    if (url.pathname === "/admin/delete") await env.DB.prepare("DELETE FROM submissions WHERE id = ?").bind(id).run();
    if (url.pathname === "/admin/welcome") {
      const row = await env.DB.prepare("SELECT email FROM submissions WHERE id = ? AND form = 'news' AND unsubscribed IS NULL").bind(id).first();
      if (row) await sendWelcome(env, url.origin, row.email);
    }
    if (url.pathname === "/admin/welcome-mark") {
      const row = await env.DB.prepare("SELECT email FROM submissions WHERE id = ? AND form = 'news'").bind(id).first();
      if (row) await env.DB.prepare("UPDATE submissions SET welcomed = ? WHERE form = 'news' AND lower(email) = ?").bind("sent " + new Date().toISOString(), norm(row.email)).run();
    }
    if (url.pathname === "/admin/welcome-test") {
      const r = env.MAIL_TO ? await sendWelcome(env, url.origin, env.MAIL_TO, { test: true }) : "MAIL_TO is not set";
      return page(200, `<h1>Test welcome email</h1><p>${r === "sent" ? "Sent to your inbox. Look there (and in spam, the first time)." : `<span class="warn">Not sent: ${esc(r)}</span>`}</p><p><a href="/admin?show=news">Back to sign-ups</a></p>`);
    }
    return new Response(null, { status: 303, headers: { Location: "/admin" + (f.get("back") ? "?show=" + encodeURIComponent(f.get("back")) : "") } });
  }

  const show = Object.keys(TAGS).includes(url.searchParams.get("show")) ? url.searchParams.get("show") : "";
  const { results } = show
    ? await env.DB.prepare("SELECT * FROM submissions WHERE form = ? ORDER BY id DESC LIMIT 500").bind(show).all()
    : await env.DB.prepare("SELECT * FROM submissions ORDER BY id DESC LIMIT 500").all();

  if (url.pathname === "/admin/welcome-hand") {
    // Free way to send: copy the finished email, paste it into a new message in your own mail app, send, then mark it sent.
    const row = await env.DB.prepare("SELECT id, email FROM submissions WHERE id = ? AND form = 'news'").bind(Number(url.searchParams.get("id"))).first();
    if (!row) return page(404, `<h1>Welcome email</h1><p>That sign-up isn't here any more.</p><p><a href="/admin?show=news">Back to sign-ups</a></p>`);
    const msg = welcomeEmail(await unsubLink(env, url.origin, row.email));
    const to = encodeURIComponent(row.email), su = encodeURIComponent(msg.subject);
    return page(200, `<h1>Welcome email to ${esc(row.email)}</h1>
      <ol style="padding-left:1.2em;margin:0 0 16px"><li>Tap <b>Copy the email</b>.</li><li>Open a new email to them (buttons below), paste into the message, and send.</li><li>Come back and tap <b>I sent it</b>.</li></ol>
      <div class="bar"><button id="copy" style="background:#F2B632;color:#231A02;border-color:#F2B632;font-weight:700">Copy the email</button>
        <a href="https://mail.google.com/mail/?view=cm&fs=1&to=${to}&su=${su}" target="_blank" rel="noopener"><button type="button">New email in Gmail</button></a>
        <a href="mailto:${esc(row.email)}?subject=${su}"><button type="button">New email in my mail app</button></a></div>
      <p class="meta" id="copied" aria-live="polite"></p>
      <div class="bar"><form class="inline" method="post" action="/admin/welcome-mark"><input type="hidden" name="id" value="${row.id}"><input type="hidden" name="back" value="news"><button>I sent it</button></form><a href="/admin?show=news">Back to sign-ups</a></div>
      <p class="meta">Subject: ${esc(msg.subject)}</p>
      <iframe title="The email" srcdoc="${esc(msg.html)}" style="width:100%;height:1500px;border:1px solid #D3DBE6;border-radius:12px;background:#fff"></iframe>
      <script>
        const html = ${JSON.stringify(msg.html).replace(/</g, "\\u003c")}, text = ${JSON.stringify(msg.text).replace(/</g, "\\u003c")};
        document.getElementById("copy").onclick = async () => {
          const say = t => document.getElementById("copied").textContent = t;
          try { await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) })]); say("Copied. Paste it into the new email's message."); }
          catch { try { await navigator.clipboard.writeText(text); say("Copied as plain text. Paste it into the new email's message."); } catch { say("Couldn't copy. Select the email below and copy it."); } }
        };
      </script>`, {}, "Welcome email");
  }

  if (url.pathname === "/admin/welcome-preview") {
    return new Response(welcomeEmail(await unsubLink(env, url.origin, "someone@example.com")).html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
  }

  if (url.pathname === "/admin/export.csv") {
    // A leading ' keeps spreadsheet programs from treating a submission as a formula.
    const cell = s => { const t = String(s ?? ""); return `"${(/^[=+\-@]/.test(t) ? "'" + t : t).replace(/"/g, '""')}"`; };
    const rows = [["id", "received", "form", "name", "email", "church", "text", "who_for", "emailed", "done", "welcome", "unsubscribed"].join(",")]
      .concat(results.map(r => [r.id, r.created_at, r.form, r.name, r.email, r.church, r.body, r.audience, r.emailed, r.done, r.welcomed, r.unsubscribed].map(cell).join(",")));
    return new Response(rows.join("\r\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": "attachment; filename=submissions.csv", "Cache-Control": "no-store" } });
  }

  const when = iso => new Date(iso).toLocaleString("en-US", { timeZone: "America/New_York", dateStyle: "medium", timeStyle: "short" });
  const items = results.map(r => `<div class="item${r.done ? " done" : ""}">
    <p class="meta"><span class="tag ${r.form}">${esc(TAGS[r.form] || r.form)}</span> ${esc(when(r.created_at))}${r.emailed ? "" : ' <span class="warn">not emailed</span>'}</p>
    <dl><dt>${esc(r.name || "(no name)")}</dt><dd><a href="mailto:${esc(r.email)}">${esc(r.email)}</a>${r.church ? " · " + esc(r.church) : ""}</dd>
    <dt>${r.form === "idea" ? "The idea" : r.form === "news" ? "Sign-up" : "Message"}</dt><dd>${esc(r.body)}</dd>${r.form === "news" ? `<dt>Welcome email</dt><dd>${r.unsubscribed ? '<span class="warn">Unsubscribed</span>' : r.welcomed ? esc(r.welcomed.startsWith("sent") ? "Sent " + when(r.welcomed.slice(5)) : r.welcomed) : "Not sent yet"}</dd>` : ""}${r.audience ? `<dt>Who it's for</dt><dd>${esc(r.audience)}</dd>` : ""}</dl>
    <div class="bar" style="margin:12px 0 0"><form class="inline" method="post" action="/admin/done"><input type="hidden" name="id" value="${r.id}"><input type="hidden" name="back" value="${show}"><button>${r.done ? "Mark as not done" : "Mark done"}</button></form>
    ${r.form === "news" && !r.unsubscribed && !(r.welcomed || "").startsWith("sent") ? `${env.WELCOME_AUTO === "on" ? `<form class="inline" method="post" action="/admin/welcome"><input type="hidden" name="id" value="${r.id}"><input type="hidden" name="back" value="${show}"><button>Send it now</button></form> ` : ""}<a href="/admin/welcome-hand?id=${r.id}"><button type="button">Send welcome by hand</button></a>` : ""}
    <form class="inline" method="post" action="/admin/delete" onsubmit="return confirm('Delete this for good?')"><input type="hidden" name="id" value="${r.id}"><input type="hidden" name="back" value="${show}"><button>Delete</button></form></div></div>`).join("");
  return page(200, `<h1>Submissions</h1>
    <p class="bar"><a href="/admin">All</a> <a href="/admin?show=idea">App ideas</a> <a href="/admin?show=contact">Questions</a> <a href="/admin?show=news">News sign-ups</a> <a href="/admin/export.csv${show ? "?show=" + show : ""}">Download as spreadsheet</a></p>
    ${show === "news" ? `<div class="bar"><a href="/admin/welcome-preview" target="_blank">Preview the welcome email</a><form class="inline" method="post" action="/admin/welcome-test"><button>Send me a test</button></form><span class="meta">Automatic welcome: <b>${env.WELCOME_AUTO === "on" ? "on" : "off"}</b></span></div>` : ""}
    ${items || "<p>Nothing has come in yet.</p>"}`);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const cors = {
      "Access-Control-Allow-Origin": ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin"
    };
    try {
      if (url.pathname === "/submit") {
        if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
        if (request.method === "POST") return await submit(request, env, cors);
      }
      if (request.method === "GET" && url.pathname === "/health") {
        return json(200, { ok: true, database: !!env.DB, emailBinding: !!env.EMAIL, mailToSet: !!env.MAIL_TO, adminKeySet: !!env.ADMIN_KEY, turnstile: !!env.TURNSTILE_SECRET });
      }
      if (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) return await admin(request, env, url);
      if (url.pathname === "/unsubscribe" && (request.method === "GET" || request.method === "POST")) return await unsubscribe(request, env, url);
      return json(404, { error: "Not found." });
    } catch (err) {
      console.error(err);
      return json(500, { error: "Something went wrong on our side. Please try again in a minute." }, cors);
    }
  }
};
