import { asset } from "./asset";
/** Pictures are cached for a day: raise this whenever a file in public/media is replaced under the same name. */
export const V = 10;
/** Pictures that also have a phone version (-m, 828px) and a thumbnail (-t, 320px) next to the full file. */
const SIZED = /\/(dusk-\w+|hero-view|facade-\w+|aerial|satellite|gov-map|site-plan|zoning|street|solo|hood-\w+|blue-[\w-]+|day|night|picker-poster|site-poster)\.webp$/;
export default function loader({ src, width }: { src: string; width: number }) {
  // the first screen also has a 1280px file (-l): on a phone it is what the visitor waits for
  const v = SIZED.test(src) ? (width <= 320 ? "-t" : width <= 828 ? "-m" : width <= 1280 && src.includes("/dusk-west.") ? "-l" : "") : "";
  return asset(src.replace(/\.webp$/, `${v}.webp`)) + "?v=" + V;
}
