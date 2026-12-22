"use client";
import { type RefObject } from "react";
import { asset } from "@/lib/asset";
import { OFFICE, bookLink } from "@/lib/data";
import { useLang, useT, type Txt } from "@/lib/i18n";
import Pic from "./Pic";
import { Halves } from "./ui";

type Props = { dlg: RefObject<HTMLDialogElement | null>; links: [string, Txt][]; cur: number; open: boolean; onClose: () => void };

/** Full-screen menu, one layer: the rendering stands clear in its own part, the names on a plain ground in theirs, and nothing lies over anything. The section on screen is marked. */
export default function Menu({ dlg, links, cur, open, onClose }: Props) {
  const t = useT(), he = useLang() === "he";
  const close = () => dlg.current?.close();
  return (
    <dialog ref={dlg} tabIndex={-1} data-lenis-prevent onClose={onClose} aria-label={t("תפריט", "Menu")} className="menu curtain m-0 h-dvh max-h-none w-full max-w-none text-white">
      <div className="menu-grid">
        {/* asked for only once the menu opens */}
        <div aria-hidden className="menu-pic">{open && <Pic wide src="/media/render.webp" alt="" fill sizes="(min-width:768px) 50vw, 100vw" className="object-cover" />}</div>
        <div className="menu-side">
          <nav aria-label={t("פרקי העמוד", "Page sections")}>
            <ul className="menu-list">
              {links.map(([h, n], k) => (
                <li key={h} style={{ "--k": k } as React.CSSProperties}>
                  <a href={h} aria-current={k === cur ? "true" : undefined} onClick={close}>
                    <span>{t(n)}</span>
                    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M4 12h16M13 5l7 7-7 7" /></svg>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="menu-foot">
            <a href={bookLink(he ? "he" : "en")} className="menu-book">{t("קביעת שיחה", "Book a call")}</a>
            <p>
              <a href={`tel:${OFFICE.tel}`} dir="ltr" className="tabular-nums">{OFFICE.tel}</a>
              <a href={asset(he ? "/en/" : "/")} lang={he ? "en" : "he"} hrefLang={he ? "en" : "he"}>{he ? "English" : "עברית"}</a>
              <a href={he ? "/" : "/en/"}>{t("אפיק הנחל", "Afik Hanahal")}</a>
            </p>
          </div>
        </div>
      </div>
      <button type="button" onClick={close} data-split className="halves fixed end-4 top-4 leading-none md:end-8 md:top-6"><Halves>{t("סגירה", "Close")}</Halves></button>
    </dialog>
  );
}
