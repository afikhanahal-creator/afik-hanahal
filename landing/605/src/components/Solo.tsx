"use client";
import { useEffect, useRef, useState } from "react";
import { capable, pace, saveData } from "@/lib/gl";
import { asset } from "@/lib/asset";
import { V } from "@/lib/image-loader";
import Pic from "./Pic";
import { useT } from "@/lib/i18n";

/** Browsers that draw the film with a clear background. Safari and every browser on an iPhone don't. */
const films = () => !!document.createElement("video").canPlayType('video/webm; codecs="vp9"') && (!/applewebkit/i.test(navigator.userAgent) || /chrome|chromium/i.test(navigator.userAgent));

/** A building that turns slowly and follows the scroll a little. The still picture is there at once; the live model fades in over the same pose.
 *  Without a graphics card behind the browser the same turn is shown as a short film. */
export default function Solo({ className = "" }: { className?: string }) {
  const t = useT(), box = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = box.current!;
    if (saveData() || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let off = false, raf = 0, seen = false, tries = 0, film: HTMLVideoElement | null = null;
    let stop = () => {}, wake = () => {};
    const calm = () => document.documentElement.classList.contains("a11y-noanim");
    const view = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); if (film) { if (seen && !calm()) film.play().catch(() => {}); else film.pause(); } });

    const roll = () => {
      stop(); stop = () => {}; wake = () => {}; setOn(false);
      if (off || film) return;
      if (!films()) return; // the picture stays
      film = document.createElement("video");
      Object.assign(film, { muted: true, loop: true, playsInline: true, preload: "auto", src: `${asset("/media/solo-spin.webm")}?v=${V}` });
      film.className = "solo-live"; film.setAttribute("aria-hidden", "true");
      film.addEventListener("playing", () => setOn(true), { once: true });
      el.append(film); if (seen && !calm()) film.play().catch(() => {});
    };

    const build = async () => {
      if (!capable()) return roll();
      try {
        const { mountSolo, START, LAP } = await import("@/lib/solo");
        if (off) return;
        const c = document.createElement("canvas"), small = innerWidth < 768, m = mountSolo(c, !small);
        if (!m) return roll();
        c.className = "solo-live absolute inset-0 size-full"; el.append(c);
        let dead = false, scale = 1, last = 0, a = START, shown = false;
        const fit = () => { m.size(el.clientWidth || 1, el.clientHeight || 1, Math.min(devicePixelRatio, small ? 1.5 : 1.75) * scale); };
        const ro = new ResizeObserver(fit), tempo = pace((k) => { scale = k; fit(); }, () => { if (films()) roll(); });
        fit(); ro.observe(el);
        stop = () => { dead = true; cancelAnimationFrame(raf); raf = 0; ro.disconnect(); m.dispose(); c.remove(); };
        // a phone takes the graphics memory back now and then: the picture returns, and the model is built again
        c.addEventListener("webglcontextlost", (e) => {
          e.preventDefault(); if (dead) return;
          stop(); wake = () => {}; setOn(false);
          const again = () => { if (document.hidden || off) return; document.removeEventListener("visibilitychange", again); if (++tries < 4) build(); };
          document.addEventListener("visibilitychange", again); setTimeout(again, 400);
        });
        await m.warm();
        if (off || dead) return;
        const tick = (now: number) => {
          raf = 0;
          if (!seen || dead) return;
          raf = requestAnimationFrame(tick);
          if (shown && calm()) return;
          const ms = now - last; last = now;
          if (shown) tempo(ms);
          if (dead) return;
          a += (Math.min(ms, 50) / 1000) * ((Math.PI * 2) / LAP);
          const r = el.getBoundingClientRect(), p = (r.top + r.height / 2) / innerHeight - 0.5;
          m.render(shown ? a : START, Math.max(-0.5, Math.min(0.5, p)) * 0.22);
          if (!shown) { shown = true; a = START; setOn(true); }
        };
        wake = () => { if (!raf && !dead) { last = performance.now(); raf = requestAnimationFrame(tick); } };
        if (seen) wake();
      } catch (e) { console.warn("3D", e); roll(); }
    };
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); build(); } }, { rootMargin: "1400px" });
    near.observe(el); view.observe(el);
    return () => { off = true; near.disconnect(); view.disconnect(); stop(); film?.remove(); };
  }, []);
  return (
    <div ref={box} role="img" aria-label={t("מודל תלת־ממד של בניין אחד בפרויקט, מסתובב לאט", "3D model of one building in the project, turning slowly")} className={`solo ${className}`} data-on={on}>
      <Pic src="/media/solo.webp" alt="" fill sizes="(min-width:768px) 40vw, 80vw" className="object-contain" />
    </div>
  );
}
