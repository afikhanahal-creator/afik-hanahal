// Builds the page and puts the result where the site serves it: public/605-Havatzelet-HaSharon-Netanya.
// The media folder there is the only copy in the repo; it is brought into ./public before the build.
import { execSync } from "node:child_process";
import { cpSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";
const here = path.resolve(import.meta.dirname, ".."), site = path.resolve(here, "../../public/605-Havatzelet-HaSharon-Netanya");
const media = path.join(here, "public/media");
// always: a copy left from an earlier build once deleted six newer floor plans (2027-01-02)
cpSync(path.join(site, "media"), media, { recursive: true });
execSync("npx next build", { cwd: here, stdio: "inherit" });
const out = path.join(here, "out");
// no client-side navigation here, so the router payloads and Next's own 404 are not needed
for (const f of readdirSync(out, { recursive: true })) if (/(^|[\\/])(__next\.|404|_not-found)|\.txt$/.test(f)) rmSync(path.join(out, f), { recursive: true, force: true });
rmSync(site, { recursive: true, force: true });
cpSync(out, site, { recursive: true });
console.log("published to", path.relative(process.cwd(), site));
