"use client";
import { useEffect, useRef } from "react";
import Pic from "./Pic";
import { asset } from "@/lib/asset";
import { V } from "@/lib/image-loader";
import { useT } from "@/lib/i18n";

const FILM_V = 11; // raise it when a film file is replaced under the same name
// the poster is the picture already under the film, so it comes from the cache
const poster = (k: string) => `${asset(`/media/hero-view-${k}.avif`)}?v=${V}`;

/**
 * Runs in the page's HTML right after the film, before any script of the app.
 * - It asks the film to play at once: a film that only has autoplay waits until the browser thinks the whole film will download in time; play() starts on the first seconds.
 * - A phone that blocks playing by itself (an iPhone on Low Power Mode) gets the film on the first touch.
 * - A phone that says it plays HEVC and then can't decode it gets the plain H.264 file.
 * - The film is on screen from the start (an iPhone doesn't start a film it can't see), with its own first frame as the poster: the same picture as the one under it, so it looks as if that picture starts moving.
 * - If the phone still refuses, the page gets "film-blocked" and shows a button that starts it.
 * Nothing starts with "stop animations" or data saving. The phone's own "reduce motion" doesn't stop it: a slow, silent film, and the site's menu stops it.
 */
const BOOT = `(function(){var v=document.currentScript.previousElementSibling,h=document.documentElement,m=matchMedia("(max-width: 767px)").matches,c=navigator.connection,ev=["touchend","pointerup","click","keydown"];v.muted=true;v.poster=m?"${poster("p")}":"${poster("w")}";if((c&&c.saveData)||h.classList.contains("a11y-noanim")){v.removeAttribute("autoplay");v.preload="none";v.pause();return}
var on=function(){if(h.classList.contains("film-blocked"))h.classList.remove("film-blocked");v.classList.add("on")};
var kick=function(){if(h.classList.contains("a11y-noanim")||scrollY>innerHeight)return;var p=v.play();if(p&&p.then)p.then(function(){ev.forEach(function(e){removeEventListener(e,kick,true)})},function(){})};
var go=function(){var p=v.play();if(p&&p.catch)p.catch(function(){if(v.paused&&!h.classList.contains("film-blocked"))h.classList.add("film-blocked");ev.forEach(function(e){addEventListener(e,kick,{capture:true,passive:true})})})};
var plain=function(){if(v.dataset.plain)return;v.dataset.plain="1";var s=v.getElementsByTagName("source");v.src=s[m?1:3].src;v.load();go()};
v.addEventListener("playing",on);v.addEventListener("error",plain);var s0=v.getElementsByTagName("source");s0[s0.length-1].addEventListener("error",plain);
setTimeout(function(){if(!v.paused&&v.readyState>2&&v.currentTime===0&&/-h\\.mp4/.test(v.currentSrc))plain()},6000);
go()})()`;

/**
 * The opening film, sunrise to night, across the whole screen. It is written into the page's HTML with autoplay, so it starts as soon as the
 * browser reads the page, without waiting for the app. The picture under it is the film's own first frame: it is there with the page, and it
 * stays when a film can't or shouldn't play (data saving, "stop animations", a phone that blocks playing).
 */
export default function HeroFilm({ alt }: { alt: string }) {
  const box = useRef<HTMLDivElement>(null), t = useT();
  const src = (k: string) => `${asset(`/media/hero-${k}.mp4`)}?v=${FILM_V}`;
  // HEVC first (40% smaller: every iPhone and Mac, and most phones play it), H.264 for the rest; the browser takes the first one it can play
  const HEVC = `type='video/mp4; codecs="hvc1.1.6.L120.90"'`;
  // React leaves out the muted attribute, and without it no browser plays a film by itself: so the film is plain HTML
  const html = `<video autoplay muted loop playsinline preload="auto" disablepictureinpicture disableremoteplayback tabindex="-1" aria-hidden="true" class="hero-film"><source media="(max-width: 767px)" src="${src("phone-h")}" ${HEVC}><source media="(max-width: 767px)" src="${src("phone")}" type="video/mp4"><source src="${src("wide-h")}" ${HEVC}><source src="${src("wide")}" type="video/mp4"></video><script>${BOOT}</script>`;
  useEffect(() => {
    const v = box.current!.querySelector("video")!, html = document.documentElement;
    const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saving) return;
    const phone = matchMedia("(max-width: 767px)");
    // it plays while the opening is on screen (its own stretch of scroll, then the zoom out of it): further down the scroll belongs to the 3D building
    const sync = () => {
      const want = scrollY < innerHeight * 1.05 && !document.hidden && !html.classList.contains("a11y-noanim");
      if (!want) { if (!v.paused) v.pause(); } else if (v.paused) v.play().catch(() => { if (v.paused && !html.classList.contains("film-blocked")) html.classList.add("film-blocked"); }); // refused: the button starts it (only once: the class change itself calls sync again)
    };
    const on = () => (v.requestVideoFrameCallback ? v.requestVideoFrameCallback(() => v.classList.add("on")) : v.classList.add("on"));
    const turn = () => { v.classList.remove("on"); if (v.dataset.plain) v.src = v.getElementsByTagName("source")[phone.matches ? 1 : 3].src; v.load(); sync(); }; // a source is chosen when the film loads, so a new width loads it again
    v.muted = true;
    v.addEventListener("playing", on);
    v.addEventListener("pause", sync); // a phone that stops the film by itself (Low Power Mode) gets it back, or the button
    if (!v.paused && v.readyState > 2) on();
    sync();
    const watch = new MutationObserver(sync);
    watch.observe(html, { attributes: true, attributeFilter: ["class"] });
    phone.addEventListener("change", turn);
    addEventListener("scroll", sync, { passive: true }); addEventListener("pageshow", sync); addEventListener("touchend", sync, { passive: true });
    document.addEventListener("visibilitychange", sync);
    return () => {
      v.removeEventListener("playing", on); v.removeEventListener("pause", sync); watch.disconnect(); phone.removeEventListener("change", turn);
      removeEventListener("scroll", sync); removeEventListener("pageshow", sync); removeEventListener("touchend", sync); document.removeEventListener("visibilitychange", sync);
      v.pause();
    };
  }, []);
  return (
    <>
      <Pic wide src="/media/hero-view.webp" alt={alt} fill loading="eager" fetchPriority="high" sizes="100vw" className="hero-still" />
      <div ref={box} className="contents" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: html }} />
      <button type="button" className="film-play" onClick={() => box.current?.querySelector("video")?.play().catch(() => {})}>
        <svg aria-hidden viewBox="0 0 16 16" width="14" height="14" fill="currentColor"><path d="M4 2.5v11l9-5.5z" /></svg>
        {t("הפעלת הסרטון", "Play the film")}
      </button>
    </>
  );
}
