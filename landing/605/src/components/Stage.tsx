"use client";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import BuildingSequence, { type Turn } from "./BuildingSequence";
import HeroFilm from "./HeroFilm";
import Pic from "./Pic";
import { Label } from "./ui";
import { FACTS } from "@/lib/data";
import { asset } from "@/lib/asset";
import { useT } from "@/lib/i18n";

/** Full-width film, sunrise to night, that dissolves into the project section: one sticky building, dark to light. The camera starts over the roofs and comes down to the street around it. */
/** The film's hold, in timeline units (1 unit = 2.5 screens of scroll). Changing one means changing the section's height and its zones below too. */
export const HERO_H = { phone: 0.25, wide: 0.72 };

export default function Stage() {
  const root = useRef<HTMLElement>(null);
  const t = useT();
  const [turn] = useState<Turn>(() => ({ current: 1 }));
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia(root);
    mm.add({ ok: "(prefers-reduced-motion: no-preference)", phone: "(max-width: 767px)" }, (ctx) => {
      if (!ctx.conditions!.ok) return;
      const cam = { p: 0 }; // 0..1 along the camera's way; it glides after the scroll, so a flick on a phone stays smooth
      // the film's own stretch of scroll before anything else moves (timeline units: 1 = the rest of the scene = 2.5 screens).
      // On a phone a short one: two swipes and the reader is on the building, nobody is made to sit through the film. The section's height follows (HERO_H)
      const H = ctx.conditions!.phone ? HERO_H.phone : HERO_H.wide;
      const way = (s: number) => gsap.utils.clamp(0, 1, (s * (1 + H) - H - 0.3) / 0.62);
      const look = { x: 0 }; // the mouse turns the building a little on top of the scroll
      const draw = () => { turn.current = cam.p + look.x * 0.07; turn.draw?.(); };
      const from = innerWidth < 768 ? 98 : 64; // where the colour starts: the top of the picture, or just under the figures
      const digits = gsap.utils.toArray<HTMLElement>(".digit", root.current!);
      const sway = (e: PointerEvent) => {
        if (e.pointerType !== "mouse" || scrollY > innerHeight * 5) return;
        const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5;
        gsap.to(look, { x, duration: 1.1, ease: "power3.out", overwrite: true, onUpdate: draw });
        digits.forEach((d, i) => gsap.to(d, { x: -x * (18 + i * 14), y: -y * (10 + i * 8), duration: 1.2, ease: "power3.out", overwrite: "auto" }));
      };
      addEventListener("pointermove", sway, { passive: true });
      gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: root.current, start: "top top", end: "bottom bottom", scrub: true, onUpdate: (s) => { gsap.to(cam, { p: way(s.progress), duration: 0.3, ease: "power2.out", overwrite: true, onUpdate: draw }); } },
      })
        // the film has the first screens of scroll to itself (two on a computer, half a screen on a phone): it only comes a little closer
        .to(".hero-scene", { scale: 1.06, duration: H }, 0)
        .to(".hero-num", { yPercent: -2, duration: H }, 0)
        // the title loosens as the page moves: every figure rises at its own pace and the star turns
        .to(".hero-num", { yPercent: -5, duration: 0.38 }, H)
        .to(".hero-word", { yPercent: -12, duration: 0.38 }, H)
        .to(".drift", { yPercent: (i: number) => [-4, -9, -6, -16][i], xPercent: (i: number) => [-4, 0, 3, innerWidth < 768 ? 0 : 10][i], rotate: (i: number) => [-3, 0, 3, innerWidth < 768 ? 8 : 70][i], duration: 0.38 }, H)
        .to(".hero-scene", { scale: 1.22, duration: 0.38 }, H)
        .to(".hero-copy", { autoAlpha: 0, duration: 0.07 }, H + 0.2)
        .to([".hero-sky", ".hero-scene"], { autoAlpha: 0, duration: 0.1 }, H + 0.27)
        .to(".hero-num", { opacity: 0, duration: 0.1 }, H + 0.27) // opacity alone: the page's title stays there for screen readers
        // the film leaves over half a screen; the building comes in while the sunset is still leaving, so there is never an empty screen between them
        .fromTo(".stage-building", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.06 }, H + 0.28)
        .fromTo(".stage-building", { scale: 0.8, yPercent: 18 }, { scale: 1, yPercent: 0, duration: 0.16, ease: "power2.out" }, H + 0.28)
        .fromTo(".stage-place", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.08 }, H + 0.29)
        .fromTo([".stage-place img", ".stage-color img"], { scale: 1.16, xPercent: -3 }, { scale: 1.04, xPercent: 2, duration: 0.71 }, H + 0.29)
        .fromTo(".stage-color", { visibility: "hidden" }, { visibility: "inherit", duration: 0.01 }, H + 0.29)
        // the full colour runs down the picture, from the sea to the fields, as far as the reader has scrolled. Two opposite moves: the soft edge travels, the picture stands still
        .fromTo(".stage-wipe", { y: 0, yPercent: -from }, { y: 0, yPercent: 0, duration: 0.54 }, H + 0.38)
        .fromTo(".stage-still", { y: 0, yPercent: from }, { y: 0, yPercent: 0, duration: 0.54 }, H + 0.38)
        .fromTo(".facts-label", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.07 }, H + 0.41)
        .fromTo(".fact", { autoAlpha: 0, y: 60 }, { autoAlpha: 1, y: 0, duration: 0.1, stagger: 0.08 }, H + 0.42)
        .to({}, { duration: 0.1 }, H + 0.9);
      return () => { removeEventListener("pointermove", sway); gsap.killTweensOf([look, cam]); };
    });
    return () => mm.revert();
  }, [turn]);
  return (
    <section ref={root} id="top" className="relative h-[412svh] md:h-[530svh] motion-reduce:h-auto md:motion-reduce:h-auto">
      {/* the first views of the building come with the page itself, before the script runs */}
      {["00", "08"].flatMap((n) => [
        <link key={"m" + n} rel="preload" as="image" type="image/avif" media="(max-width: 767px)" fetchPriority="low" href={asset(`/media/orbit/v2/m/${n}.avif`)} />,
        <link key={"d" + n} rel="preload" as="image" type="image/avif" media="(min-width: 768px)" fetchPriority="low" href={asset(`/media/orbit/v2/d/${n}.avif`)} />,
      ])}
      <div data-theme-zone="dark" className="pointer-events-none absolute inset-x-0 top-0 h-[46.9%] md:h-[58.7%] motion-reduce:h-[42%] md:motion-reduce:h-[42%]" />
      <div data-theme-zone="light" className="pointer-events-none absolute inset-x-0 bottom-0 h-[53.1%] md:h-[41.3%] motion-reduce:h-[58%] md:motion-reduce:h-[58%]" />
      <div id="project" className="absolute top-[51.2%] md:top-[62%] motion-reduce:top-1/2 md:motion-reduce:top-1/2" />
      <div className="sticky top-0 h-svh overflow-hidden motion-reduce:static motion-reduce:h-auto motion-reduce:pb-16">
        <div className="hero-sky absolute inset-x-0 top-0 h-svh" />
        <div className="hero-scene"><HeroFilm alt={t("הדמיה: מבט מרחפן על חמשת הבניינים במגרש 605, עם הים והחוף מאחור", "Rendering: a drone view of the five buildings on Plot 605, with the sea and the beach behind them")} /></div>
        <div className="hero-copy hero-shade pointer-events-none absolute inset-x-0 top-0 h-svh" />
        {/* on a phone the title stands in the sky; on a wide screen at the bottom, so the buildings stay clear */}
        <h1 className="hero-num pointer-events-none absolute inset-x-0 top-[max(5.25rem,10svh)] text-center text-white md:top-auto md:bottom-[calc(1svh+4.5rem)] md:px-16 md:text-start motion-reduce:relative motion-reduce:top-0 motion-reduce:bottom-auto motion-reduce:h-svh motion-reduce:pt-[max(5.25rem,10svh)] md:motion-reduce:flex md:motion-reduce:flex-col md:motion-reduce:justify-end md:motion-reduce:pt-0 md:motion-reduce:pb-[calc(1svh+4.5rem)]">
          <span className="hero-word block text-[clamp(2rem,min(3.4vw,6svh),3.5rem)] leading-none">{t("מגרש", "Plot")}</span>
          <span className="block text-[min(46vw,25svh)] leading-[.86] tracking-[-.04em] md:text-[min(max(14vw,9rem),30svh)]"><span className="sr-only">605</span><span aria-hidden className="inline-flex" dir="ltr">{["6", "0", "5", "*"].map((d, i) => <span key={d} className={"drift inline-block" + (d === "*" ? " text-[#ffc98a] max-md:text-[.5em]" : "")}><span className="digit inline-block" style={{ animationDelay: `${0.05 + i * 0.07}s` }}>{d}</span></span>)}</span></span>
        </h1>
        {/* the place itself, in soft colour, strongest at the sea: the sea, Netanya and the neighborhood behind the model */}
        <div aria-hidden className="stage-place"><Pic wide src="/media/stage-place.webp" alt="" fill fetchPriority="low" sizes="(min-width:768px) 100vw, 260vw" className="object-cover" /></div>
        <div aria-hidden className="stage-color"><div className="stage-wipe"><div className="stage-still"><Pic wide src="/media/stage-place.webp" alt="" fill fetchPriority="low" sizes="(min-width:768px) 100vw, 260vw" className="object-cover" /></div></div></div>
        <BuildingSequence turn={turn} label={t("הדמיית תלת־ממד של חמשת הבניינים במגרש 605", "3D rendering of the five buildings on Plot 605")} className="stage-building absolute left-1/2 max-w-none -translate-x-1/2 motion-reduce:relative motion-reduce:bottom-0" />
        <div className="hero-copy hero-text pointer-events-none absolute inset-x-0 top-0 h-svh text-white">
          <p className="hero-line max-w-[17ch] text-2xl leading-snug md:text-3xl">{t("132 דירות בחבצלת השרון, קרוב לים", "132 homes in Havatzelet HaSharon, close to the sea")}</p>
          <small className="hero-note text-xs md:text-sm">{t("הדמיה להמחשה בלבד", "Illustration only")}</small>
        </div>
        <div className="pointer-events-none absolute inset-0 px-6 md:px-16 motion-reduce:static">
          <div className="facts-label absolute top-[13svh] max-md:hidden motion-reduce:static"><Label>{t("הפרויקט", "The project")}</Label></div>
          <dl className="absolute inset-x-6 bottom-24 flex justify-between gap-3 md:inset-x-16 md:bottom-auto md:top-[20svh] motion-reduce:static">
            {FACTS.map((f) => (
              <div key={f.n} className="fact flex flex-col-reverse max-md:text-center">
                <dt className="mt-1.5 text-[1.0625rem] md:mt-0 md:text-2xl">{t(f.t)}</dt>
                <dd className="text-[min(19.5vw,5rem)] md:text-[clamp(3.5rem,11vw,10rem)] leading-none tracking-[-.04em]">{f.n}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
