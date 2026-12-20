// Turns the working tree into the static GitHub Pages demo. Run only on a throwaway
// checkout (the Pages workflow does it on the CI runner): it DELETES the server-only
// parts of the app, which a static export cannot contain:
//   - login, registration, client profile, admin panel, auth callback, proxy
//   - robots.txt and sitemap.xml (generated per request; the demo is noindex anyway)
//   - the "use cache" directives in src/lib/data.ts: static export does not support
//     Cache Components yet (next.config.ts turns them off), and the data is read
//     once at build time anyway
//   - the server actions of the public forms, replaced by src/lib/static/public-actions.ts
// The normal `npm run build` (server, for real hosting) never runs this.
import { copyFileSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

if (!process.env.CI && !process.argv.includes("--force")) {
  console.error("This script deletes files. It runs on CI only; pass --force to run it locally on a scratch copy.");
  process.exit(1);
}

const root = process.cwd();
const serverOnly = [
  "src/app/admin",
  "src/app/auth",
  "src/app/(site)/account",
  "src/app/(site)/login",
  "src/app/(site)/register",
  "src/proxy.ts",
  "src/app/robots.ts",
  "src/app/sitemap.ts",
];

for (const path of serverOnly) {
  const full = join(root, path);
  if (existsSync(full)) {
    rmSync(full, { recursive: true, force: true });
    console.log(`removed ${path}`);
  }
}

copyFileSync(join(root, "src/lib/static/public-actions.ts"), join(root, "src/lib/actions/public.ts"));
console.log("replaced src/lib/actions/public.ts with the browser version");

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
