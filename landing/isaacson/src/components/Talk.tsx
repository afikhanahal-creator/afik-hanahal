"use client";
import WeightTitle from "./WeightTitle";
import { useEffect, useRef, useState } from "react";
import Pic from "./Pic";
import { asset } from "@/lib/asset";
import { useLang, useT } from "@/lib/i18n";

const V = 5; // raise when the film is replaced under the same name

/**
 * Israel Ben-Yehuda on the plot. The film starts by itself once it is on screen, with sound and captions, and stops when it leaves.
 * A browser that forbids sound before the visitor has touched the page plays it silent, and the first tap or key anywhere turns the sound on;
 * it starts to download only as it comes near, so it never competes with the top of the page. Whoever mutes it stays muted.
 * A phone that refuses to play a film by itself (Low Power Mode) shows the picture under it and the same button, never a play icon.
 */
export default function Talk() {
  const t = useT(), lang = useLang();
  const v = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(true);
  const [shown, setShown] = useState(true); // false: the phone refused, the picture under it shows
  const [cue, setCue] = useState("");
  const [big, setBig] = useState(false); // the film on the whole screen
  useEffect(() => {
    if (!big) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setBig(false); };
    document.documentElement.classList.add("talk-big"); addEventListener("keydown", esc);
    return () => { document.documentElement.classList.remove("talk-big"); removeEventListener("keydown", esc); };
  }, [big]);
  // the captions are drawn by the page, large and the same on every phone: the browser's own caption box is small and differs from one phone to another
  useEffect(() => {
    const el = v.current!, tracks = [...el.textTracks];
    const mine = tracks.find((x) => x.language === lang) ?? tracks[0];
    tracks.forEach((x) => { x.mode = x === mine ? "hidden" : "disabled"; });
    const show = () => setCue([...(mine.activeCues ?? [])].map((c) => (c as VTTCue).text).join("\n"));
    mine.addEventListener("cuechange", show); show();
    return () => mine.removeEventListener("cuechange", show);
  }, [lang]);
  useEffect(() => {
    const el = v.current!, html = document.documentElement;
    const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    let seen = false, byHand = false;
    // a phone may refuse the first try (the film isn't loaded yet, or it wants a touch first): the next scroll or touch tries again, so nobody has to press a button
    let busy = false, last = 0;
    const again = () => { if (seen && !byHand && !busy && el.paused && !saving && !html.classList.contains("a11y-noanim") && !matchMedia("(prefers-reduced-motion: reduce)").matches && Date.now() - last > 400) tryPlay(); };
    let blocked = false; // the browser refused sound: silent until the visitor touches the page
    const loud = () => el.dataset.quiet !== "1";
    const start = () => {
      el.muted = !loud() || blocked;
      return el.play().catch((e: DOMException) => { if (el.muted || e.name !== "NotAllowedError") throw e; blocked = true; el.muted = true; return el.play(); });
    };
    const tryPlay = (): Promise<void> => { busy = true; last = Date.now(); return start().then(() => setShown(true), () => { if (el.paused) setShown(false); }).finally(() => { busy = false; }); };
    const evs = ["touchend", "pointerup", "scroll", "canplay"] as const;
    evs.forEach((k) => (k === "canplay" ? el : window).addEventListener(k, again, { passive: true }));
    // the first real touch of the page (a scroll isn't one) is the permission to play with sound
    const safari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
    let primed = false;
    const touched = (e: Event) => {
      const act = (navigator as { userActivation?: { isActive: boolean } }).userActivation;
      if ((act ? !act.isActive : e.type === "touchend") || !loud() || (e.target as Element | null)?.closest?.("[data-sound]")) return;
      blocked = false;
      if (seen && !el.paused && el.muted) {
        if (el.currentTime < 12) el.currentTime = 0;
        el.muted = false;
        el.play().catch(() => { blocked = true; el.muted = true; el.play().catch(() => {}); });
      } else if (!seen && !primed && safari && !saving) { primed = true; el.muted = false; el.play().catch(() => {}); el.pause(); } // Safari gives its permission to the film itself
    };
    const taps = ["click", "touchend", "keydown"] as const;
    taps.forEach((k) => window.addEventListener(k, touched, { passive: true }));
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting && !saving) { el.preload = "auto"; near.disconnect(); } }, { rootMargin: "1600px 0px" });
    const view = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      if (!seen) { if (!el.paused) el.pause(); return; }
      if (byHand || saving || html.classList.contains("a11y-noanim") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      tryPlay();
    }, { threshold: 0.2 });
    near.observe(el); view.observe(el);
    const sync = () => { setPaused(el.paused); setMuted(el.muted); };
    const mark = () => { byHand = true; };
    el.addEventListener("play", sync); el.addEventListener("pause", sync); el.addEventListener("volumechange", sync); el.addEventListener("by-hand", mark);
    return () => { taps.forEach((k) => window.removeEventListener(k, touched)); evs.forEach((k) => (k === "canplay" ? el : window).removeEventListener(k, again)); near.disconnect(); view.disconnect(); el.removeEventListener("play", sync); el.removeEventListener("pause", sync); el.removeEventListener("volumechange", sync); el.removeEventListener("by-hand", mark); };
  }, []);
  const sound = () => {
    const el = v.current!;
    if (el.muted) { el.muted = false; el.currentTime = 0; } else el.muted = true;
    el.dataset.quiet = el.muted ? "1" : "";
    el.play().then(() => setShown(true), () => {});
  };
  const stop = () => {
    const el = v.current!;
    el.dispatchEvent(new Event("by-hand"));
    if (el.paused) el.play().then(() => setShown(true), () => {}); else el.pause();
  };
  const src = (k: string) => `${asset(`/media/${k}.mp4`)}?v=${V}`;
  return (
    <section id="ben-yehuda" data-theme-zone="dark" aria-labelledby="by-h" className="px-6 pb-10 pt-14 md:px-16 md:pb-24 md:pt-28">
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-end lg:gap-20">
        <div>
          <WeightTitle id="by-h" className="t-h2 max-w-[16ch]" lines={t("ישראל בן יהודה, על המגרש ועל העיר", "Israel Ben-Yehuda, on the plot and the city")} />
          <div className="mt-7 md:mt-10"><div className="talk-slot"><div className="talk-frame" data-big={big} data-lenis-prevent={big || undefined} onClick={(e) => { if (big && e.target === e.currentTarget) setBig(false); }}><div className="talk-box">
            <Pic src="/media/talk-poster.webp" alt="" fill sizes="(min-width:1024px) 58vw, 100vw" />
            <video ref={v} muted playsInline preload="none" poster={asset("/media/talk-poster-m.webp") + "?v=2"} disablePictureInPicture disableRemotePlayback
              aria-label={t("סרטון: ישראל בן יהודה במגרש החניה בפינת ז׳בוטינסקי ודרך רמתיים", "Video: Israel Ben-Yehuda at the car park at Jabotinsky and Derech Ramatayim")}
              style={{ visibility: shown ? "visible" : "hidden" }}>
              <source src={src("talk-a")} type='video/mp4; codecs="av01.0.08M.08"' />
              <source src={src("talk-h")} type='video/mp4; codecs="hvc1.1.6.L120.90"' />
              <source src={src("talk")} type="video/mp4" />
              <track kind="captions" srcLang="he" label="עברית" src={asset("/media/talk-he.vtt") + "?v=" + V} />
              <track kind="captions" srcLang="en" label="English" src={asset("/media/talk-en.vtt") + "?v=" + V} />
            </video>
            {cue && shown && <p aria-hidden className="talk-cue"><span>{cue}</span></p>}
          </div>
            {big && shown && <button type="button" data-sound className="talk-size talk-sound" onClick={sound} aria-pressed={!muted} aria-label={muted ? t("הפעלת הקול", "Turn the sound on") : t("השתקה", "Mute")}>
              <svg viewBox="0 0 24 24" aria-hidden><path d="M4 9h4l5-4v14l-5-4H4z" />{muted ? <path d="M17 9l5 6M22 9l-5 6" /> : <path d="M17 8.5a5 5 0 0 1 0 7M19.5 6a8.5 8.5 0 0 1 0 12" />}</svg>
              <span>{muted ? t("הפעלת קול", "Sound on") : t("השתקה", "Mute")}</span>
            </button>}
            <button type="button" className="talk-size" onClick={() => setBig(!big)} aria-pressed={big} aria-label={big ? t("הקטנת הסרטון", "Make the film smaller") : t("הגדלת הסרטון למסך מלא", "Make the film full screen")}>
              <svg viewBox="0 0 24 24" aria-hidden>{big ? <path d="m6 6 12 12M18 6 6 18" /> : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />}</svg>
              <span>{big ? t("סגירה", "Close") : t("הגדלה", "Enlarge")}</span>
            </button>
            {big && <p className="talk-turn">{t("לתמונה גדולה יותר, סובבו את הטלפון", "For a larger picture, turn your phone")}</p>}
          </div></div></div>
          <div className="mt-4 flex flex-wrap gap-2 max-md:justify-center">
              <button type="button" data-sound onClick={sound} className="sound" aria-pressed={!muted}>
                <svg viewBox="0 0 24 24" aria-hidden><path d="M4 9h4l5-4v14l-5-4H4z" />{muted ? <path d="M17 9l5 6M22 9l-5 6" /> : <path d="M17 8.5a5 5 0 0 1 0 7M19.5 6a8.5 8.5 0 0 1 0 12" />}</svg>
                {muted ? t("צפייה עם קול", "Watch with sound") : t("השתקה", "Mute")}
              </button>
              {shown && <button type="button" data-sound onClick={stop} className="sound">{paused ? t("המשך", "Resume") : t("עצירה", "Pause")}</button>}
            </div>
        </div>
        <div className="max-md:text-center">
          <blockquote className="t-pull">{t("״שטח אדיר שישרת את העיר הזאת בשנים הקרובות: מרכז רפואי אחד גדול.״", "“A vast site that will serve this city in the coming years: one large medical center.”")}</blockquote>
          <div className="rule mt-10 pt-8">
            <p className="t-h3">{t("ישראל בן יהודה", "Israel Ben-Yehuda")}</p>
            <p className="t-small mt-1 !opacity-80">{t("מייסד ומנכ״ל, אפיק הנחל", "Founder & CEO, Afik Hanahal")}</p>
            <p className="t-body mt-5 opacity-85 max-md:text-pretty">{t("כמעט 30 שנה בעולם הנדל״ן, אחרי שנים של עשייה ציבורית. מייצג בעלי קרקע מול רוכשים, קבוצות וחברות בנייה, ומוביל תוכניות של שינוי ייעוד, השבחת קרקע והתחדשות עירונית עד העלייה לקרקע.",
              "Nearly 30 years in real estate, after years of public service. He represents landowners before buyers, groups and construction companies, and leads plans for rezoning, land enhancement and urban renewal through to breaking ground.")}</p>
            <p className="t-body mt-4 opacity-85">{t("הוד השרון היא העיר שלו: הוא חי בה 75 שנה, ומכיר את הקרקעות, השכונות והתוכניות שלה מקרוב.", "Hod HaSharon is his city: he has lived there for 75 years and knows its land, neighborhoods and plans closely.")}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
