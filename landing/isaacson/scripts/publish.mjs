// Builds the page and puts the result where the site serves it: public/Isaacson-Medical-Center-Hod-HaSharon.
// The media folder there is the only copy in the repo; it is brought into ./public before the build.
import { execSync } from "node:child_process";
import { cpSync, existsSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";
const here = path.resolve(import.meta.dirname, ".."), site = path.resolve(here, "../../public/Isaacson-Medical-Center-Hod-HaSharon");
for (const d of ["media", "fonts"]) if (!existsSync(path.join(here, "public", d))) cpSync(path.join(site, d), path.join(here, "public", d), { recursive: true });
execSync("npx next build", { cwd: here, stdio: "inherit" });
const out = path.join(here, "out");
// no client-side navigation here, so the router payloads and Next's own 404 are not needed
for (const f of readdirSync(out, { recursive: true })) if (/(^|[\\/])(__next\.|404|_not-found)|\.txt$/.test(f)) rmSync(path.join(out, f), { recursive: true, force: true });
rmSync(site, { recursive: true, force: true });
cpSync(out, site, { recursive: true });
console.log("published to", path.relative(process.cwd(), site));
