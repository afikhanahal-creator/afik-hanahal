"use client";
import { useEffect, useRef } from "react";
import Pic from "./Pic";
import { asset } from "@/lib/asset";
import { V } from "@/lib/image-loader";

/**
 * The opening film, sunrise to night, across the whole screen. The picture under it is the film's own first frame: it is there with the page,
 * and it stays when a film can't or shouldn't play (reduced motion, data saving, "stop animations", a phone that blocks playing).
 */
export default function HeroFilm({ alt }: { alt: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current!, still = matchMedia("(prefers-reduced-motion: reduce)"), html = document.documentElement;
    const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (still.matches || saving) return;
    const phone = matchMedia("(max-width: 767px)");
    const pick = () => { const u = asset(`/media/hero-${phone.matches ? "phone" : "wide"}.mp4`) + "?v=" + V; if (v.getAttribute("src") !== u) { v.classList.remove("on"); v.src = u; } };
    // it plays only while the opening is on screen: further down the scroll belongs to the 3D building
    const sync = () => {
      const want = scrollY < innerHeight * 1.05 && !document.hidden && !html.classList.contains("a11y-noanim");
      if (!want) { if (!v.paused) v.pause(); } else if (v.paused) { if (!v.src) pick(); v.play().catch(() => {}); }
    };
    const on = () => v.classList.add("on");
    const turn = () => { if (v.src) { pick(); sync(); } };
    v.muted = true; // React doesn't write the attribute, and Safari asks for it
    v.addEventListener("playing", on);
    const begin = () => sync();
    // the page itself first, then the film
    if (document.readyState === "complete") begin(); else addEventListener("load", begin, { once: true });
    const watch = new MutationObserver(sync);
    watch.observe(html, { attributes: true, attributeFilter: ["class"] });
    phone.addEventListener("change", turn);
    addEventListener("scroll", sync, { passive: true }); addEventListener("pageshow", sync); addEventListener("touchend", sync, { passive: true });
    document.addEventListener("visibilitychange", sync);
    return () => {
      v.removeEventListener("playing", on); removeEventListener("load", begin); watch.disconnect(); phone.removeEventListener("change", turn);
      removeEventListener("scroll", sync); removeEventListener("pageshow", sync); removeEventListener("touchend", sync); document.removeEventListener("visibilitychange", sync);
      v.pause();
    };
  }, []);
  return (
    <>
      <Pic wide src="/media/hero-view.webp" alt={alt} fill loading="eager" fetchPriority="high" sizes="100vw" className="hero-still" />
      <video ref={ref} muted loop playsInline preload="none" disablePictureInPicture disableRemotePlayback tabIndex={-1} aria-hidden className="hero-film" />
    </>
  );
}
