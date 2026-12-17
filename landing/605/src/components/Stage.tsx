"use client";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import BuildingSequence, { type Turn } from "./BuildingSequence";
import Pic from "./Pic";
import { Label } from "./ui";
import { FACTS } from "@/lib/data";
import { asset } from "@/lib/asset";
import { useT } from "@/lib/i18n";

/** Full-width sunset picture that dissolves into the project section: one sticky building, dark to light. The camera starts over the roofs and comes down to the street around it. */
export default function Stage() {
  const root = useRef<HTMLElement>(null);
  const t = useT();
  const [turn] = useState<Turn>(() => ({ current: 1 }));
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia(root);
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const cam = { p: 0 }; // 0..1 along the camera's way; it glides after the scroll, so a flick on a phone stays smooth
      const way = (s: number) => gsap.utils.clamp(0, 1, (s - 0.3) / 0.62);
      const look = { x: 0 }; // the mouse turns the building a little on top of the scroll
      const draw = () => { turn.current = cam.p + look.x * 0.07; turn.draw?.(); };
      const from = innerWidth < 768 ? 98 : 64; // where the colour starts: the top of the picture, or just under the figures
      const digits = gsap.utils.toArray<HTMLElement>(".digit", root.current!);
      const sway = (e: PointerEvent) => {
        if (e.pointerType !== "mouse" || scrollY > innerHeight * 3) return;
        const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5;
        gsap.to(look, { x, duration: 1.1, ease: "power3.out", overwrite: true, onUpdate: draw });
        digits.forEach((d, i) => gsap.to(d, { x: -x * (18 + i * 14), y: -y * (10 + i * 8), duration: 1.2, ease: "power3.out", overwrite: "auto" }));
      };
      addEventListener("pointermove", sway, { passive: true });
      gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: root.current, start: "top top", end: "bottom bottom", scrub: true, onUpdate: (s) => { gsap.to(cam, { p: way(s.progress), duration: 0.3, ease: "power2.out", overwrite: true, onUpdate: draw }); } },
      })
        // the title loosens as the page moves: every figure rises at its own pace and the star turns
        .to(".hero-num", { yPercent: -5, duration: 0.38 }, 0)
        .to(".hero-word", { yPercent: -12, duration: 0.38 }, 0)
        .to(".drift", { yPercent: (i: number) => [-4, -9, -6, -16][i], xPercent: (i: number) => [-4, 0, 3, innerWidth < 768 ? 0 : 10][i], rotate: (i: number) => [-3, 0, 3, innerWidth < 768 ? 8 : 70][i], duration: 0.38 }, 0)
        .to(".hero-scene", { scale: 1.22, duration: 0.38 }, 0)
        .to(".hero-copy", { autoAlpha: 0, duration: 0.07 }, 0.2)
        .to([".hero-sky", ".hero-scene"], { autoAlpha: 0, duration: 0.1 }, 0.27)
        .to(".hero-num", { opacity: 0, duration: 0.1 }, 0.27) // opacity alone: the page's title stays there for screen readers
        // the sunset has the first half screen of scrolling to itself; the building comes in while the sunset is still leaving, so there is never an empty screen between them
        .fromTo(".stage-building", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.06 }, 0.28)
        .fromTo(".stage-building", { scale: 0.8, yPercent: 18 }, { scale: 1, yPercent: 0, duration: 0.16, ease: "power2.out" }, 0.28)
        .fromTo(".stage-place", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.08 }, 0.29)
        .fromTo([".stage-place img", ".stage-color img"], { scale: 1.16, xPercent: -3 }, { scale: 1.04, xPercent: 2, duration: 0.71 }, 0.29)
        .fromTo(".stage-color", { visibility: "hidden" }, { visibility: "inherit", duration: 0.01 }, 0.29)
        // the full colour runs down the picture, from the sea to the fields, as far as the reader has scrolled. Two opposite moves: the soft edge travels, the picture stands still
        .fromTo(".stage-wipe", { y: 0, yPercent: -from }, { y: 0, yPercent: 0, duration: 0.54 }, 0.38)
        .fromTo(".stage-still", { y: 0, yPercent: from }, { y: 0, yPercent: 0, duration: 0.54 }, 0.38)
        .fromTo(".facts-label", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.07 }, 0.41)
        .fromTo(".fact", { autoAlpha: 0, y: 60 }, { autoAlpha: 1, y: 0, duration: 0.1, stagger: 0.08 }, 0.42)
        .to({}, { duration: 0.1 }, 0.9);
      return () => { removeEventListener("pointermove", sway); gsap.killTweensOf([look, cam]); };
    });
    return () => mm.revert();
  }, [turn]);
  return (
    <section ref={root} id="top" className="relative h-[350svh] motion-reduce:h-auto">
      {/* the first views of the building come with the page itself, before the script runs */}
      {["00", "08"].flatMap((n) => [
        <link key={"m" + n} rel="preload" as="image" type="image/avif" media="(max-width: 767px)" fetchPriority="low" href={asset(`/media/orbit/v2/m/${n}.avif`)} />,
        <link key={"d" + n} rel="preload" as="image" type="image/avif" media="(min-width: 768px)" fetchPriority="low" href={asset(`/media/orbit/v2/d/${n}.avif`)} />,
      ])}
      <div data-theme-zone="dark" className="pointer-events-none absolute inset-x-0 top-0 h-[37.5%] motion-reduce:h-[42%]" />
      <div data-theme-zone="light" className="pointer-events-none absolute inset-x-0 bottom-0 h-[62.5%] motion-reduce:h-[58%]" />
      <div id="project" className="absolute top-[62%] motion-reduce:top-1/2" />
      <div className="sticky top-0 h-svh overflow-hidden motion-reduce:static motion-reduce:h-auto motion-reduce:pb-16">
        <div className="hero-sky absolute inset-x-0 top-0 h-svh" />
        <div className="hero-scene back"><Pic wide src="/media/dusk-west.webp" alt={t("הדמיה של בנייני מגרש 605 בשעת שקיעה", "Rendering of the Plot 605 buildings at sunset")} fill loading="eager" fetchPriority="high" sizes="(min-width:768px) 100vw, 105vw" className="hero-pic" /></div>
        <h1 className="hero-num pointer-events-none absolute inset-x-0 top-[max(5.25rem,9svh)] text-center text-white motion-reduce:relative motion-reduce:top-0 motion-reduce:h-svh motion-reduce:pt-[12svh]">
          <span className="hero-word block text-[clamp(2.25rem,min(4.6vw,7svh),4.25rem)] leading-none">{t("מגרש", "Plot")}</span>
          <span className="block text-[min(50vw,56svh)] leading-[.86] md:-mt-[.07em] md:text-[min(48vw,54svh)] tracking-[-.04em]"><span className="sr-only">605</span><span aria-hidden className="inline-flex" dir="ltr">{["6", "0", "5", "*"].map((d, i) => <span key={d} className={"drift inline-block" + (d === "*" ? " text-[#ffc98a] max-md:text-[.5em]" : "")}><span className="digit inline-block" style={{ animationDelay: `${0.05 + i * 0.07}s` }}>{d}</span></span>)}</span></span>
        </h1>
        <div aria-hidden className="hero-scene front pointer-events-none" style={{ maskImage: `url(${asset("/media/dusk-west-mask.webp")})` }}><Pic wide src="/media/dusk-west.webp" alt="" fill loading="eager" fetchPriority="high" sizes="(min-width:768px) 100vw, 105vw" className="hero-pic" /></div>
        <div className="hero-copy pointer-events-none absolute inset-x-0 top-0 h-svh bg-gradient-to-t from-[#0d1433] via-[#0d143366] via-35% to-transparent to-60%" />
        {/* the place itself, in soft colour, strongest at the sea: the sea, Netanya and the neighborhood behind the model */}
        <div aria-hidden className="stage-place"><Pic wide src="/media/stage-place.webp" alt="" fill fetchPriority="low" sizes="(min-width:768px) 100vw, 260vw" className="object-cover" /></div>
        <div aria-hidden className="stage-color"><div className="stage-wipe"><div className="stage-still"><Pic wide src="/media/stage-place.webp" alt="" fill fetchPriority="low" sizes="(min-width:768px) 100vw, 260vw" className="object-cover" /></div></div></div>
        <BuildingSequence turn={turn} label={t("הדמיית תלת־ממד של חמשת הבניינים במגרש 605", "3D rendering of the five buildings on Plot 605")} className="stage-building absolute left-1/2 max-w-none -translate-x-1/2 motion-reduce:relative motion-reduce:bottom-0" />
        <div className="hero-copy absolute inset-x-0 bottom-0 flex items-end p-6 pb-24 text-white md:px-16 md:pb-28 motion-reduce:bottom-auto motion-reduce:top-0 motion-reduce:h-svh motion-reduce:content-end">
          <p className="hero-line max-w-[17ch] text-2xl leading-snug md:text-3xl">{t("132 דירות בחבצלת השרון, קרוב לים", "132 homes in Havatzelet HaSharon, close to the sea")}</p>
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
