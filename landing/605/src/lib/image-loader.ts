import { asset } from "./asset";
/** Pictures that also have a phone version (-m, 828px) and a thumbnail (-t, 320px) next to the full file. */
const SIZED = /\/(dusk-\w+|facade-\w+|aerial|street|hood-\w+|blue-[\w-]+|day|night|picker-poster|site-poster)\.webp$/;
export default function loader({ src, width }: { src: string; width: number }) {
  const v = SIZED.test(src) ? (width <= 320 ? "-t" : width <= 828 ? "-m" : "") : "";
  return asset(src.replace(/\.webp$/, `${v}.webp`));
}
