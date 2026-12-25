"use client";
import { useEffect, useRef } from "react";
import Pic from "./Pic";
import { asset } from "@/lib/asset";
import { V } from "@/lib/image-loader";

const FILM_V = 9; // raise it when a film file is replaced under the same name
// the poster is the picture already under the film, so it comes from the cache
const poster = (k: string) => `${asset(`/media/hero-view-${k}.avif`)}?v=${V}`; // -p on a phone, -w on a big screen

/**
 * Runs in the page's HTML right after the film, before any script of the app.
 * - It asks the film to play at once: a film that only has autoplay waits until the browser thinks the whole film will download in time; play() starts on the first seconds.
 * - An iPhone or a Mac that blocks films starting by themselves (Low Power Mode) gets the same film as a moving picture: Safari plays an MP4 inside an <img>,
 *   silent and looping, and a picture is never blocked. Any other phone that refuses gets the film on the first touch.
 * - A phone that says it plays HEVC and then can't decode it gets the plain H.264 file.
 * - The film is on screen from the start (an iPhone doesn't start a film it can't see), with its own first frame as the poster: the same picture as the one under it, so it looks as if that picture starts moving.
 * A film that doesn't play is hidden at once, so a phone never draws its own play icon over it: the picture under it (its first frame) shows.
 * Nothing starts with "stop animations" or data saving. The phone's own "reduce motion" doesn't stop it: a slow, silent film, and the site's menu stops it.
 */
const BOOT = `(function(){var v=document.currentScript.previousElementSibling,h=document.documentElement,m=matchMedia("(max-width: 767px)").matches,c=navigator.connection,ev=["touchend","pointerup","click","keydown"];v.muted=true;v.dataset.p=m?v.dataset.pm:v.dataset.pd;v.poster=m?"${poster("p")}":"${poster("w")}";if((c&&c.saveData)||h.classList.contains("a11y-noanim")){v.removeAttribute("autoplay");v.preload="none";v.pause();return}
var hide=function(){if(v.paused)v.style.visibility="hidden"},on=function(){v.style.visibility="";v.classList.add("on")},apple=navigator.vendor==="Apple Computer, Inc.";
var still=function(){if(!apple||v.dataset.img||h.classList.contains("a11y-noanim"))return;v.dataset.img="1";var i=document.createElement("img");i.className="hero-film hero-img";i.alt="";i.setAttribute("aria-hidden","true");i.onload=function(){v.pause();v.style.display="none"};i.onerror=function(){i.remove()};i.src=v.dataset.p;v.parentNode.insertBefore(i,v.nextSibling)};v._still=still;
var kick=function(){if(h.classList.contains("a11y-noanim")||scrollY>innerHeight)return;v.style.visibility="";var p=v.play();if(p&&p.then)p.then(function(){ev.forEach(function(e){removeEventListener(e,kick,true)})},hide)};
var go=function(){var p=v.play();if(p&&p.catch)p.catch(function(){hide();if(v.paused)still();ev.forEach(function(e){addEventListener(e,kick,{capture:true,passive:true})})})};
var plain=function(){if(v.dataset.plain)return;v.dataset.plain="1";v.src=v.dataset.p;v.load();go()};
v.addEventListener("playing",on);v.addEventListener("error",plain);var s0=v.getElementsByTagName("source");s0[s0.length-1].addEventListener("error",plain);
setTimeout(function(){if(!v.paused&&v.readyState>2&&v.currentTime===0&&/-[ha]\\.mp4/.test(v.currentSrc))plain()},6000);
setTimeout(function(){if(v.paused&&scrollY<innerHeight){hide();still()}},2500);go()})()`;

/**
 * The opening film, sunrise to night, across the whole screen. It is written into the page's HTML with autoplay, so it starts as soon as the
 * browser reads the page, without waiting for the app. The picture under it is the film's own first frame: it is there with the page, and it
 * stays when a film can't or shouldn't play (data saving, "stop animations", a phone that blocks playing).
 */
export default function HeroFilm({ alt }: { alt: string }) {
  const box = useRef<HTMLDivElement>(null);
  const src = (k: string) => `${asset(`/media/${k}.mp4`)}?v=${FILM_V}`;
  // AV1 first (a third of the H.264 file: Chrome, Edge, Firefox, Android and the newer iPhones), then HEVC (every other iPhone and Mac), H.264 for the rest; the browser takes the first one it can play
  const AV1 = `type='video/mp4; codecs="av01.0.08M.08"'`;
  const HEVC = `type='video/mp4; codecs="hvc1.1.6.L120.90"'`;
  // 4K only where the screen itself has the pixels for it: a big retina screen or a 4K monitor
  const BIG = "(min-width: 2200px), (min-width: 1500px) and (min-resolution: 1.5dppx)";
  // React leaves out the muted attribute, and without it no browser plays a film by itself: so the film is plain HTML
  const html = `<video autoplay muted loop playsinline preload="auto" disablepictureinpicture disableremoteplayback tabindex="-1" aria-hidden="true" class="hero-film" data-pm="${src("hero-m")}" data-pd="${src("hero")}"><source src="${src("hero-m-a")}" media="(max-width: 767px)" ${AV1}><source src="${src("hero-m-h")}" media="(max-width: 767px)" ${HEVC}><source src="${src("hero-m")}" media="(max-width: 767px)" type="video/mp4"><source src="${src("hero-4k-a")}" media="${BIG}" ${AV1.replace("08M", "12M")}><source src="${src("hero-4k-h")}" media="${BIG}" ${HEVC.replace("L120", "L150")}><source src="${src("hero-a")}" ${AV1}><source src="${src("hero-h")}" ${HEVC}><source src="${src("hero")}" type="video/mp4"></video><script>${BOOT}</script>`;
  useEffect(() => {
    const v = box.current!.querySelector("video")!, html = document.documentElement;
    const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saving) return;
    const phone = matchMedia("(max-width: 767px)");
    // it plays while the opening is on screen (its own stretch of scroll, then the zoom out of it): further down the scroll belongs to the 3D building
    const sync = () => {
      const want = scrollY < innerHeight * 1.05 && !document.hidden && !html.classList.contains("a11y-noanim");
      const img = box.current?.querySelector<HTMLImageElement>(".hero-img");
      if (img) { img.style.visibility = want ? "" : "hidden"; return; } // a picture can't pause: hidden, it stops
      if (!want) { if (!v.paused) v.pause(); } else if (v.paused) v.play().catch(() => { if (v.paused) { v.style.visibility = "hidden"; (v as HTMLVideoElement & { _still?: () => void })._still?.(); } }); // refused: the picture under it shows, never a play icon, and on an iPhone the moving picture
    };
    const on = () => { v.style.visibility = ""; return v.requestVideoFrameCallback ? v.requestVideoFrameCallback(() => v.classList.add("on")) : v.classList.add("on"); };
    const turn = () => { v.classList.remove("on"); if (v.dataset.plain) v.src = (phone.matches ? v.dataset.pm : v.dataset.pd)!; v.load(); sync(); }; // a source is chosen when the film loads, so a new width loads it again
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
      <Pic wide src="/media/hero-view.webp" alt={alt} fill loading="eager" fetchPriority="high" sizes="100vw" className="hero-still object-cover" />
      <div ref={box} className="contents" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: html }} />
    </>
  );
}
