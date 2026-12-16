"use client";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Pic from "./Pic";
import { useT } from "@/lib/i18n";

/**
 * Full-screen atmosphere picture between two sections. It is black and white while it arrives and leaves, and in colour
 * while it is the thing on screen. `tall`: the phone gets an upright cut (name-v.avif) with far more detail. With `dusk` (the same frame at sunset) the evening falls as you keep scrolling.
 */
export default function Break({ tall, src, dusk, alt, caption, pos }: { tall?: boolean; src: string; dusk?: string; alt: string; caption: string; pos: string }) {
  const root = useRef<HTMLElement>(null);
  const t = useT();
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia(root);
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const trigger = root.current;
      gsap.fromTo(".frame", { clipPath: "inset(12% 10% 12% 10%)" }, { clipPath: "inset(0% 0% 0% 0%)", ease: "none", scrollTrigger: { trigger, start: "top 90%", end: "top top", scrub: true } });
      gsap.fromTo(".pic", { scale: 1.18 }, { scale: 1, ease: "none", scrollTrigger: { trigger, start: "top bottom", end: "bottom top", scrub: true } });
      gsap.fromTo(".tone", { filter: "grayscale(1)" }, { filter: "grayscale(0)", ease: "none", scrollTrigger: { trigger, start: "top 55%", end: "top top", scrub: true } });
      gsap.fromTo(".tone", { filter: "grayscale(0)" }, { filter: "grayscale(1)", ease: "none", immediateRender: false, scrollTrigger: { trigger, start: "bottom 75%", end: "bottom 15%", scrub: true } });
      if (dusk) gsap.fromTo(".dusk", { opacity: 0 }, { opacity: 1, ease: "none", scrollTrigger: { trigger, start: "top top", end: "bottom 115%", scrub: true } });
    });
    return () => mm.revert();
  }, [dusk]);
  return (
    <section ref={root} data-theme-zone="dark" className={dusk ? "h-[210svh] motion-reduce:h-auto" : ""}>
      <figure className="sticky top-0 h-svh overflow-hidden motion-reduce:relative">
        <div className="frame absolute inset-0 overflow-hidden">
          <div className="tone absolute inset-0"><div className="pic absolute inset-0">
            <Pic wide tall={tall} src={src} alt={alt} fill sizes="(min-width:768px) 100vw, 170vw" className="object-cover" style={{ objectPosition: pos }} />
            {dusk && <Pic wide src={dusk} alt="" fill sizes="(min-width:768px) 100vw, 170vw" className="dusk object-cover" style={{ objectPosition: pos }} />}
          </div></div>
          <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-[#0d1433]/85 to-transparent" />
          <figcaption className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-x-8 gap-y-2 p-6 pb-24 text-white md:px-16 md:pb-28">
            <span className="max-w-[16ch] text-[clamp(2rem,4.8vw,4.75rem)] leading-[1.1]">{caption}</span>
            <span className="text-base">{t("הדמיה", "Rendering")}</span>
          </figcaption>
        </div>
      </figure>
    </section>
  );
}
