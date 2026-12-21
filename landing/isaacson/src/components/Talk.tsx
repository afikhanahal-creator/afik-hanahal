"use client";
import { useEffect, useRef, useState } from "react";
import Pic from "./Pic";
import { asset } from "@/lib/asset";
import { useLang, useT } from "@/lib/i18n";

const V = 1; // raise when the film is replaced under the same name

/**
 * Israel Ben-Yehuda on the plot. The film starts by itself, silent and with captions, once it is on screen, and stops when it leaves;
 * it starts to download only as it comes near, so it never competes with the top of the page. A tap on "sound" plays it with sound from the start.
 * A phone that refuses to play a film by itself (Low Power Mode) shows the picture under it and the same button, never a play icon.
 */
export default function Talk() {
  const t = useT(), lang = useLang();
  const v = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(true);
  const [shown, setShown] = useState(true); // false: the phone refused, the picture under it shows
  const [cue, setCue] = useState("");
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
    const tryPlay = () => el.play().then(() => setShown(true), () => { if (el.paused) setShown(false); });
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting && !saving) { el.preload = "auto"; near.disconnect(); } }, { rootMargin: "900px 0px" });
    const view = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      if (!seen) { if (!el.paused) el.pause(); return; }
      if (byHand || saving || html.classList.contains("a11y-noanim") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      tryPlay();
    }, { threshold: 0.45 });
    near.observe(el); view.observe(el);
    const sync = () => { setPaused(el.paused); setMuted(el.muted); };
    const mark = () => { byHand = true; };
    el.addEventListener("play", sync); el.addEventListener("pause", sync); el.addEventListener("volumechange", sync); el.addEventListener("by-hand", mark);
    return () => { near.disconnect(); view.disconnect(); el.removeEventListener("play", sync); el.removeEventListener("pause", sync); el.removeEventListener("volumechange", sync); el.removeEventListener("by-hand", mark); };
  }, []);
  const sound = () => {
    const el = v.current!;
    if (el.muted) { el.muted = false; el.currentTime = 0; }
    else el.muted = true;
    el.play().then(() => setShown(true), () => {});
  };
  const stop = () => {
    const el = v.current!;
    el.dispatchEvent(new Event("by-hand"));
    if (el.paused) el.play().then(() => setShown(true), () => {}); else el.pause();
  };
  const src = (k: string) => `${asset(`/media/${k}.mp4`)}?v=${V}`;
  return (
    <section id="ben-yehuda" data-theme-zone="dark" aria-labelledby="by-h" className="px-6 py-24 md:px-16 md:py-40">
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-end lg:gap-20">
        <div>
          <p className="t-kicker">{t("מהשטח", "On the ground")}</p>
          <h2 id="by-h" data-reveal className="t-h2 mt-4 max-w-[16ch]">{t("ישראל בן יהודה, על המגרש ועל העיר", "Israel Ben-Yehuda, on the plot and the city")}</h2>
          <div className="talk-frame mt-10">
            <Pic src="/media/talk-poster.webp" alt="" fill sizes="(min-width:1024px) 58vw, 100vw" className="object-cover" />
            <video ref={v} muted playsInline preload="none" poster={asset("/media/talk-poster-m.webp") + "?v=1"} disablePictureInPicture disableRemotePlayback
              aria-label={t("סרטון: ישראל בן יהודה במגרש החניה בפינת ז׳בוטינסקי ודרך רמתיים", "Video: Israel Ben-Yehuda at the car park at Jabotinsky and Derech Ramatayim")}
              style={{ visibility: shown ? "visible" : "hidden" }}>
              <source src={src("talk-h")} type='video/mp4; codecs="hvc1.1.6.L120.90"' />
              <source src={src("talk")} type="video/mp4" />
              <track kind="captions" srcLang="he" label="עברית" src={asset("/media/talk-he.vtt")} />
              <track kind="captions" srcLang="en" label="English" src={asset("/media/talk-en.vtt")} />
            </video>
            {cue && shown && <p aria-hidden className="talk-cue"><span>{cue}</span></p>}
            <div className="absolute inset-x-3 top-3 flex flex-wrap gap-2 md:inset-x-4 md:top-4">
              <button type="button" onClick={sound} className="sound !static" aria-pressed={!muted}>
                <svg viewBox="0 0 24 24" aria-hidden><path d="M4 9h4l5-4v14l-5-4H4z" />{muted ? <path d="M17 9l5 6M22 9l-5 6" /> : <path d="M17 8.5a5 5 0 0 1 0 7M19.5 6a8.5 8.5 0 0 1 0 12" />}</svg>
                {muted ? t("צפייה עם קול", "Watch with sound") : t("השתקה", "Mute")}
              </button>
              {shown && <button type="button" onClick={stop} className="sound !static">{paused ? t("המשך", "Resume") : t("עצירה", "Pause")}</button>}
            </div>
          </div>
          <p className="t-small mt-3">{t("כתוביות בעברית ובאנגלית. דקה וחצי.", "Hebrew and English captions. A minute and a half.")}</p>
        </div>
        <div>
          <blockquote className="t-lead">{t("״שטח אדיר שישרת את העיר הזאת בשנים הקרובות: מרכז רפואי אחד גדול.״", "“A vast site that will serve this city in the coming years: one large medical center.”")}</blockquote>
          <div className="rule mt-10 pt-8">
            <p className="t-h3">{t("ישראל בן יהודה", "Israel Ben-Yehuda")}</p>
            <p className="t-small mt-1 !opacity-80">{t("מייסד ומנכ״ל, אפיק הנחל", "Founder & CEO, Afik Hanahal")}</p>
            <p className="t-body mt-5 opacity-85">{t("כמעט 30 שנה בעולם הנדל״ן, אחרי שנים של עשייה ציבורית. מייצג בעלי קרקע מול רוכשים, קבוצות וחברות בנייה, ומוביל תוכניות של שינוי ייעוד, השבחת קרקע והתחדשות עירונית עד העלייה לקרקע.",
              "Nearly 30 years in real estate, after years of public service. He represents landowners before buyers, groups and construction companies, and leads plans for rezoning, land enhancement and urban renewal through to breaking ground.")}</p>
            <p className="t-body mt-4 opacity-85">{t("הוד השרון היא העיר שלו: הוא חי בה 75 שנה, ומכיר את הקרקעות, השכונות והתוכניות שלה מקרוב.", "Hod HaSharon is his city: he has lived there for 75 years and knows its land, neighborhoods and plans closely.")}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
