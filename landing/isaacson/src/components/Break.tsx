"use client";
import { useEffect, useRef } from "react";
import { later } from "@/lib/later";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Pic from "./Pic";
import { useT } from "@/lib/i18n";

/**
 * Full-screen atmosphere picture between two sections. It is black and white while it arrives and leaves, and in colour
 * while it is the thing on screen. `tall`: the phone gets an upright cut (name-v.avif), and the picture stands there at 4:5 instead of filling the screen: stretched to a whole phone screen its 852 source lines turned to mush. With `dusk` (the same frame at sunset) the evening falls as you keep scrolling.
 */
export default function Break({ tall, src, dusk, alt, caption, pos, label }: { tall?: boolean; src: string; dusk?: string; alt: string; caption: string; pos: string; label?: string }) {
  const root = useRef<HTMLElement>(null);
  const t = useT();
  useEffect(() => later(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia(root);
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const trigger = root.current;
      // the lower phone picture is whole on the screen earlier: it is wide and in colour by then, and stays so until it leaves
      const low = tall && innerWidth < 768, full = low ? "top 22%" : "top top";
      gsap.fromTo(".frame", { clipPath: "inset(12% 10% 12% 10%)" }, { clipPath: "inset(0% 0% 0% 0%)", ease: "none", scrollTrigger: { trigger, start: "top 90%", end: full, scrub: true } });
      gsap.fromTo(".pic", { scale: 1.08 }, { scale: 1, ease: "none", scrollTrigger: { trigger, start: "top bottom", end: "bottom top", scrub: true } });
      gsap.fromTo(".tone", { filter: "grayscale(1)" }, { filter: "grayscale(0)", ease: "none", scrollTrigger: { trigger, start: low ? "top 70%" : "top 55%", end: full, scrub: true } });
      gsap.fromTo(".tone", { filter: "grayscale(0)" }, { filter: "grayscale(1)", ease: "none", immediateRender: false, scrollTrigger: { trigger, start: low ? "bottom 45%" : "bottom 75%", end: low ? "bottom 8%" : "bottom 15%", scrub: true } });
      if (dusk) gsap.fromTo(".dusk", { opacity: 0 }, { opacity: 1, ease: "none", scrollTrigger: { trigger, start: "top top", end: "bottom 115%", scrub: true } });
    });
    return () => mm.revert();
  }), [dusk, tall]);
  return (
    <section ref={root} data-theme-zone="dark" className={dusk ? "h-[210svh] motion-reduce:h-auto" : ""}>
      <figure className={"sticky top-0 h-svh overflow-hidden motion-reduce:relative" + (tall ? " max-md:aspect-[4/5] max-md:h-auto" : "")}>
        <div className="frame absolute inset-0 overflow-hidden">
          <div className="tone absolute inset-0"><div className="pic absolute inset-0">
            <Pic wide tall={tall} src={src} alt={alt} fill sizes="(min-width:768px) 100vw, 170vw" className="object-cover" style={{ objectPosition: pos }} />
            {dusk && <Pic wide src={dusk} alt="" fill sizes="(min-width:768px) 100vw, 170vw" className="dusk object-cover" style={{ objectPosition: pos }} />}
          </div></div>
          <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-[#0b1a14]/85 to-transparent" />
          <figcaption className={"absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-x-8 gap-y-2 p-6 text-white max-md:justify-center max-md:text-center md:px-16 md:pb-28" + (tall ? "" : " max-md:pb-24")}>
            <span className="t-h2 max-w-[14ch] max-md:w-full max-md:max-w-none">{caption}</span>
            <span className="t-small !opacity-90">{label ?? t("הדמיה", "Rendering")}</span>
          </figcaption>
        </div>
      </figure>
    </section>
  );
}
