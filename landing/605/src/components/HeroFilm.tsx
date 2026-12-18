"use client";
import { useEffect, useRef } from "react";
import Pic from "./Pic";
import { asset } from "@/lib/asset";

const FILM_V = 11; // raise it when a film file is replaced under the same name

/** Runs in the page's HTML right after the film, before any script of the app: a film nobody should see doesn't start, and the film shows itself on the first frame the screen really draws, which is the picture under it, so it looks as if that picture starts moving. */
const BOOT = `(function(){var v=document.currentScript.previousElementSibling,h=document.documentElement,c=navigator.connection;v.muted=true;if(matchMedia("(prefers-reduced-motion: reduce)").matches||(c&&c.saveData)||h.classList.contains("a11y-noanim")){v.removeAttribute("autoplay");v.preload="none";v.pause();return}var on=function(){v.requestVideoFrameCallback?v.requestVideoFrameCallback(function(){v.classList.add("on")}):v.classList.add("on")};v.addEventListener("playing",on,{once:true});if(!v.paused&&v.readyState>2)on()})()`;

/**
 * The opening film, sunrise to night, across the whole screen. It is written into the page's HTML with autoplay, so it starts as soon as the
 * browser reads the page, without waiting for the app. The picture under it is the film's own first frame: it is there with the page, and it
 * stays when a film can't or shouldn't play (reduced motion, data saving, "stop animations", a phone that blocks playing).
 */
export default function HeroFilm({ alt }: { alt: string }) {
  const box = useRef<HTMLDivElement>(null);
  const src = (k: string) => `${asset(`/media/hero-${k}.mp4`)}?v=${FILM_V}`;
  // HEVC first (40% smaller: every iPhone and Mac, and most phones play it), H.264 for the rest; the browser takes the first one it can play
  const HEVC = `type='video/mp4; codecs="hvc1.1.6.L120.90"'`;
  // React leaves out the muted attribute, and without it no browser plays a film by itself: so the film is plain HTML
  const html = `<video autoplay muted loop playsinline preload="auto" disablepictureinpicture disableremoteplayback tabindex="-1" aria-hidden="true" class="hero-film"><source media="(max-width: 767px)" src="${src("phone-h")}" ${HEVC}><source media="(max-width: 767px)" src="${src("phone")}" type="video/mp4"><source src="${src("wide-h")}" ${HEVC}><source src="${src("wide")}" type="video/mp4"></video><script>${BOOT}</script>`;
  useEffect(() => {
    const v = box.current!.querySelector("video")!, still = matchMedia("(prefers-reduced-motion: reduce)"), html = document.documentElement;
    const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (still.matches || saving) return;
    const phone = matchMedia("(max-width: 767px)");
    // it plays while the opening is on screen (its own stretch of scroll, then the zoom out of it): further down the scroll belongs to the 3D building
    const sync = () => {
      const want = scrollY < innerHeight * (phone.matches ? 1.65 : 2.75) && !document.hidden && !html.classList.contains("a11y-noanim");
      if (!want) { if (!v.paused) v.pause(); } else if (v.paused) v.play().catch(() => {});
    };
    const on = () => (v.requestVideoFrameCallback ? v.requestVideoFrameCallback(() => v.classList.add("on")) : v.classList.add("on"));
    const turn = () => { v.classList.remove("on"); v.load(); sync(); }; // a source is chosen when the film loads, so a new width loads it again
    v.muted = true;
    v.addEventListener("playing", on);
    if (!v.paused && v.readyState > 2) on();
    sync();
    const watch = new MutationObserver(sync);
    watch.observe(html, { attributes: true, attributeFilter: ["class"] });
    phone.addEventListener("change", turn);
    addEventListener("scroll", sync, { passive: true }); addEventListener("pageshow", sync); addEventListener("touchend", sync, { passive: true });
    document.addEventListener("visibilitychange", sync);
    return () => {
      v.removeEventListener("playing", on); watch.disconnect(); phone.removeEventListener("change", turn);
      removeEventListener("scroll", sync); removeEventListener("pageshow", sync); removeEventListener("touchend", sync); document.removeEventListener("visibilitychange", sync);
      v.pause();
    };
  }, []);
  return (
    <>
      <Pic wide src="/media/hero-view.webp" alt={alt} fill loading="eager" fetchPriority="high" sizes="100vw" className="hero-still" />
      <div ref={box} className="contents" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: html }} />
    </>
  );
}
