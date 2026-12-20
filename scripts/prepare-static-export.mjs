// Turns the working tree into the static GitHub Pages demo. Run only on a throwaway
// checkout (the Pages workflow does it on the CI runner): it DELETES the server-only
// parts of the app, which a static export cannot contain:
//   - the server admin panel (src/app/admin), replaced by src/lib/static/admin-routes/*,
//     whose pages read the session and data in the browser; and the admin server actions,
//     replaced by src/lib/static/admin-actions.ts
//   - auth callback, proxy, /api/health
//   - robots.txt and sitemap.xml (generated per request; the demo is noindex anyway)
//   - the "use cache" directives in src/lib/data.ts: static export does not support
//     Cache Components yet (next.config.ts turns them off), and the data is read
//     once at build time anyway
//   - the server actions of the public and account forms, replaced by their browser
//     versions in src/lib/static/ (Supabase Auth + RLS straight from the browser)
//   - the login and profile pages, which read the session on the server, replaced by
//     src/lib/static/pages/* (registration and "forgot password" work as they are)
// The normal `npm run build` (server, for real hosting) never runs this.
import { copyFileSync, cpSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

if (!process.env.CI && !process.argv.includes("--force")) {
  console.error("This script deletes files. It runs on CI only; pass --force to run it locally on a scratch copy.");
  process.exit(1);
}

const root = process.cwd();
const serverOnly = [
  "src/app/admin",
  "src/app/auth",
  "src/proxy.ts",
  "src/app/robots.ts",
  "src/app/sitemap.ts",
  "src/app/api",
];

for (const path of serverOnly) {
  const full = join(root, path);
  if (existsSync(full)) {
    rmSync(full, { recursive: true, force: true });
    console.log(`removed ${path}`);
  }
}

cpSync(join(root, "src/lib/static/admin-routes"), join(root, "src/app/admin"), { recursive: true });
console.log("replaced src/app/admin with the browser version");

const replacements = [
  ["src/lib/static/admin-actions.ts", "src/lib/actions/admin.ts"],
  ["src/lib/static/public-actions.ts", "src/lib/actions/public.ts"],
  ["src/lib/static/auth-actions.ts", "src/lib/actions/auth.ts"],
  ["src/lib/static/security-actions.ts", "src/lib/actions/security.ts"],
  ["src/lib/static/pages/login.tsx", "src/app/(site)/login/page.tsx"],
  ["src/lib/static/pages/account.tsx", "src/app/(site)/account/page.tsx"],
  ["src/lib/static/pages/account-password.tsx", "src/app/(site)/account/password/page.tsx"],
];
for (const [from, to] of replacements) {
  copyFileSync(join(root, from), join(root, to));
  console.log(`replaced ${to} with the browser version`);
}

const dataFile = join(root, "src/lib/data.ts");
const data = readFileSync(dataFile, "utf8");
const stripped = data
  .replace(/^import \{ cacheLife, cacheTag \} from "next\/cache";\n/m, "")
  .replace(/^\s*"use cache";\n/gm, "")
  .replace(/^\s*cache(Life|Tag)\(.*\);\n/gm, "");
if (stripped === data || /use cache|cacheLife|cacheTag/.test(stripped.replace(/\/\*\*?[\s\S]*?\*\//g, ""))) {
  console.error("src/lib/data.ts changed shape: update the caching strip in scripts/prepare-static-export.mjs");
  process.exit(1);
}
writeFileSync(dataFile, stripped);
console.log("removed caching directives from src/lib/data.ts");
