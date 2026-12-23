import { asset } from "./asset";
/** Pictures are cached for a day: raise this whenever a file in public/media is replaced under the same name. */
export const V = 12;
/** Every picture has a phone version (-m, 828px) and a thumbnail (-t, 320px) next to the full file (scripts/images.mjs). */
const SIZED = /\/(hero-view|talk-poster|render|aerial|zoning|tma70|tower-day|tower-night|blue|menu-dusk)\.webp$/;
export default function loader({ src, width }: { src: string; width: number }) {
  const v = SIZED.test(src) ? (width <= 320 ? "-t" : width <= 828 ? "-m" : "") : "";
  return asset(src.replace(/\.webp$/, `${v}.webp`)) + "?v=" + V;
}
