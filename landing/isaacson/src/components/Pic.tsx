import Image, { type ImageProps } from "next/image";
import { asset } from "@/lib/asset";
import { V } from "@/lib/image-loader";

/**
 * A picture with lighter AVIF files in front of the WebP: name-p.avif on a phone, and with `wide` name-w.avif on a big screen.
 * `tall` swaps the phone file for an upright cut of the middle, name-v.avif: for a picture that fills a phone screen from top to bottom.
 * All are made by scripts/avif.mjs. A browser without AVIF shows the WebP.
 */
export default function Pic({ wide, tall, ...p }: ImageProps & { src: string; wide?: boolean; tall?: boolean }) {
  const f = (s: string) => asset(p.src.replace(/\.webp$/, `-${s}.avif`)) + "?v=" + V;
  return (
    <picture className="contents">
      <source media="(max-width: 767px)" type="image/avif" srcSet={f(tall ? "v" : "p")} />
      {wide && <source media="(min-width: 768px)" type="image/avif" srcSet={f("w")} />}
      <Image {...p} />
    </picture>
  );
}
