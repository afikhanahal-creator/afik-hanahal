"use client";
import { useEffect, useRef, useState } from "react";
import { asset } from "@/lib/asset";
import { useLang, useT, type Txt } from "@/lib/i18n";
import Menu from "./Menu";
import { Halves } from "./ui";

const LINKS: [string, Txt][] = [["#building", ["הבניין", "The building"]], ["#value", ["מה זה נותן לאזור", "What it brings"]], ["#location", ["המיקום והגישה", "Location and access"]], ["#isaacson", ["משפחת איזקסון", "The Isaacson family"]], ["#ben-yehuda", ["ישראל בן יהודה", "Israel Ben-Yehuda"]], ["#contact", ["דברו איתנו", "Talk to us"]]];

// the short names for the pill on top: a phone has no room for the full ones
const SHORT: Txt[] = [["הבניין", "The building"], ["לאזור", "The area"], ["המיקום", "Location"], ["המשפחה", "The family"], ["בן יהודה", "Ben-Yehuda"], ["דברו איתנו", "Contact"]];

export default function Header() {
  const dlg = useRef<HTMLDialogElement>(null);
  const t = useT(), he = useLang() === "he";
  const [cur, setCur] = useState(-1);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let raf = 0, tops: number[] = [];
    // where each section starts on the page, measured when the page changes size, never while it scrolls (a measure there forces a layout on every frame)
    const measure = () => { tops = LINKS.map(([h]) => document.querySelector(h)!.getBoundingClientRect().top + scrollY); };
    const read = () => {
      raf = 0;
      let k = -1;
      tops.forEach((y, i) => { if (y - scrollY <= innerHeight / 2) k = i; });
      setCur(k);
    };
    const on = () => { raf ||= requestAnimationFrame(read); };
    const ro = new ResizeObserver(() => { measure(); on(); });
    ro.observe(document.body);
    measure(); on();
    addEventListener("scroll", on, { passive: true });
    return () => { removeEventListener("scroll", on); cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);
  return (
    <header className="fixed inset-x-0 top-0 z-40 flex items-center justify-between gap-3 p-4 md:px-8 md:py-6">
      <a href="#top" data-magnetic className="relative flex min-w-0 gap-[.4em] overflow-hidden rounded-full border border-fg bg-bg px-4 py-3 leading-none sm:px-5">
        <span className="font-bold">{t("איזקסון", "Isaacson")}</span>
        {/* the name of the section on screen rolls in here */}
        <span key={cur} className="roll min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">{cur < 0 ? t("הוד השרון", "Hod HaSharon") : <><span className="text-accent">/</span> <span className="md:hidden">{t(SHORT[cur])}</span><span className="max-md:hidden">{t(LINKS[cur][1])}</span></>}</span>
        <span className="sr-only">{t(", לראש העמוד", ", back to top")}</span>
      </a>
      <div className="flex flex-none items-stretch gap-2 leading-none">
        <div className="hidden items-stretch overflow-hidden rounded-full border border-fg bg-bg sm:flex">
          <a href="#contact" className="pill hidden place-content-center px-5 md:grid">{t("דברו איתנו", "Talk to us")}</a>
          <a href={asset(he ? "/en/" : "/")} lang={he ? "en" : "he"} hrefLang={he ? "en" : "he"} className="pill grid place-content-center px-4 md:border-s md:border-fg">{he ? "EN" : "עב"}</a>
        </div>
        <button type="button" aria-haspopup="dialog" onClick={() => { const d = dlg.current; d?.showModal(); d?.focus(); setOpen(true); }} className="halves"><Halves>{t("תפריט", "Menu")}</Halves></button>
      </div>
      <Menu dlg={dlg} links={LINKS} cur={Math.max(cur, 0)} open={open} onClose={() => setOpen(false)} />
    </header>
  );
}
