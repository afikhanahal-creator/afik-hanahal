// Builds the page and puts the result where the site serves it: public/Isaacson-Medical-Center-Hod-HaSharon.
// The media folder there is the only copy in the repo; it is brought into ./public before the build.
import { execSync } from "node:child_process";
import { cpSync, existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
const here = path.resolve(import.meta.dirname, ".."), site = path.resolve(here, "../../public/Isaacson-Medical-Center-Hod-HaSharon");
// always: an old local copy must never delete newer files (it happened on 605, 2027-01-02)
for (const d of ["media", "fonts"]) if (existsSync(path.join(site, d))) cpSync(path.join(site, d), path.join(here, "public", d), { recursive: true });
execSync("npx next build", { cwd: here, stdio: "inherit" });
const out = path.join(here, "out");
// no client-side navigation here, so the router payloads and Next's own 404 are not needed
for (const f of readdirSync(out, { recursive: true })) if (/(^|[\\/])(__next\.|404|_not-found)|\.txt$/.test(f)) rmSync(path.join(out, f), { recursive: true, force: true });
rmSync(site, { recursive: true, force: true });
cpSync(out, site, { recursive: true });
// a film over 1.8 MB goes into the repository as 1.5 MB parts (a big push times out); scripts/build-content.mjs joins them at deploy
const media = path.join(site, "media");
for (const f of readdirSync(media)) {
  const p = path.join(media, f);
  if (!f.endsWith(".mp4") || statSync(p).size <= 1_800_000) continue;
  const b = readFileSync(p);
  for (let i = 0, k = 0; i < b.length; i += 1_500_000, k++) writeFileSync(`${p}.part${String(k).padStart(2, "0")}`, b.subarray(i, i + 1_500_000));
  rmSync(p);
}
console.log("published to", path.relative(process.cwd(), site));
