// Apply supabase/migrations/*.sql and the email-code templates to the Supabase project.
// Usage: SUPABASE_ACCESS_TOKEN=sbp_... node tools/supabase-setup.mjs [--email-templates]
// Auth emails are shared by every app in a Supabase project, so templates are
// only changed with --email-templates (don't use it on a project another app relies on).
// The token is a personal access token from https://supabase.com/dashboard/account/tokens.
import { readdirSync, readFileSync } from "node:fs";

const REF = process.env.SUPABASE_PROJECT_REF || "zbxqwaxggpdjsysrqnjv";
const TOKEN = process.env.SUPABASE_ACCESS_TOKEN;
if (!TOKEN) {
  console.error("Set SUPABASE_ACCESS_TOKEN to a personal access token (sbp_...).");
  process.exit(1);
}
const api = (path, method, body) =>
  fetch(`https://api.supabase.com/v1/projects/${REF}${path}`, {
    method,
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).then(async (r) => ({ ok: r.ok, status: r.status, text: await r.text() }));

const dir = new URL("../supabase/migrations/", import.meta.url);
for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) {
  const r = await api("/database/query", "POST", { query: readFileSync(new URL(f, dir), "utf8") });
  console.log(`${r.ok ? "applied" : "FAILED "} ${f}${r.ok ? "" : ` (${r.status}) ${r.text}`}`);
  if (!r.ok) process.exit(1);
}

if (!process.argv.includes("--email-templates")) {
  console.log("skipped auth email templates (pass --email-templates to set them)");
  process.exit(0);
}
// The game asks players for a 6-digit code instead of a link, which wouldn't open the app.
const code = (what) =>
  `<h2>Pantry Pop</h2><p>Your code to ${what}:</p><p style="font-size:28px;font-weight:bold;letter-spacing:6px">{{ .Token }}</p><p>It expires in an hour. If you didn't ask for this, you can ignore this email.</p>`;
const r = await api("/config/auth", "PATCH", {
  mailer_subjects_magic_link: "Your Pantry Pop code",
  mailer_templates_magic_link_content: code("load your progress"),
  mailer_subjects_email_change: "Your Pantry Pop code",
  mailer_templates_email_change_content: code("save your progress"),
  external_anonymous_users_enabled: true,
});
console.log(`${r.ok ? "updated" : "FAILED "} auth email templates${r.ok ? "" : ` (${r.status}) ${r.text}`}`);
