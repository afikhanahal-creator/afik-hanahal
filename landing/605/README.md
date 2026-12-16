# Plot 605, Havatzelet HaSharon

The project page at `/605-Havatzelet-HaSharon-Netanya/` (Hebrew) and `/605-Havatzelet-HaSharon-Netanya/en/` (English).
A Next.js static export; Vercel does not build it, it serves the files committed under `public/605-Havatzelet-HaSharon-Netanya`.

- Change something: edit here, then `npm install` (once) and `npm run publish-page`. Commit both folders.
- Sold apartment: remove its row in `UNITS`, `src/lib/data.ts`. Prices, plans, partners and contacts are in the same file.
- Text: `t("עברית", "English")` next to where it is shown.
- Form: posts to `/api/contacts` with source `page_project_605`.
- 3D frames: `node scripts/render.mjs all`, then `node scripts/pack.mjs render` (AVIF in `public/media/orbit`). Blue hour picture and its lights: `node scripts/bluehour.mjs`. Sunset versions of a render: `node scripts/sunset.mjs` (usage at the top of the file).
- First screen: `dusk-west.webp` twice with the 605 between; `dusk-west-mask.webp` is the cut-out (`sunset.mjs … --mask`). Accessibility menu: `src/components/Accessibility.tsx`, shares its choices with the main site.
