"use client";
import { useEffect, useRef, useState, type RefObject } from "react";
import Image from "next/image";
import Pic from "./Pic";
import gsap from "gsap";
import { asset } from "@/lib/asset";
import { OFFICE, bookLink } from "@/lib/data";
import { useLang, useT, type Txt } from "@/lib/i18n";
import BuildingSequence, { type Turn } from "./BuildingSequence";
import { Halves } from "./ui";

const LINE = 0.42; // how far down the screen the lit word stands
type Props = { dlg: RefObject<HTMLDialogElement | null>; links: [string, Txt][]; cur: number; open: boolean; onClose: () => void };

/** Full-screen menu. The list has a start (the project) and an end (talk to us): the wheel, a drag or the arrow keys move it and turn the building with it, and past either end it gives a little and comes back. Like a picker: the word that reaches the line lights up, and the list settles on a word when it is let go. A mouse lights the word it points at. */
export default function Menu({ dlg, links, cur, open, onClose }: Props) {
  const t = useT(), he = useLang() === "he", home = he ? "/" : "/en/";
  const list = useRef<HTMLDivElement>(null), go = useRef<(k: number) => void>(() => {});
  const [hot, setHot] = useState<number | null>(null); // the word under the mouse
  const [at, setAt] = useState(cur); // the word on the line
  const [turn] = useState<Turn>(() => ({ current: 0.7 }));
  const close = () => dlg.current?.close();

  useEffect(() => {
    if (!open) return;
    const d = dlg.current!, el = list.current!, still = matchMedia("(prefers-reduced-motion: reduce)").matches, n = links.length;
    const row = () => (el.children[0] as HTMLElement).offsetHeight || 1, max = () => row() * (n - 1);
    const fit = (x: number) => Math.min(max(), Math.max(0, x));
    const give = (x: number) => { const f = fit(x); return f + (x - f) * 0.3; }; // past an end the list only gives a little
    let to = cur * row(), y = still ? to : to + (cur > 0 ? -1 : 1) * row() * 1.2, v = 0, moved = false, last = 0, lit = -1; // it opens on the section the reader is in
    let drag: { y: number; from: number; id: number } | null = null;
    const tick = () => {
      const h = row();
      if (!drag) {
        if (to < 0 || to > max()) { v = 0; to += (fit(to) - to) * (still ? 1 : 0.18); } // back from beyond an end
        else if (Math.abs(v) > 0.6) { to = give(to + v); v *= 0.94; }
        else if (performance.now() - last > 140) to += (Math.round(to / h) * h - to) * 0.2;
      }
      y += (to - y) * (still ? 1 : 1 - Math.pow(0.9, gsap.ticker.deltaRatio()));
      const k = Math.round(fit(y) / h);
      el.style.transform = `translate3d(0,${el.parentElement!.clientHeight * LINE - h / 2 - y}px,0)`;
      if (k !== lit) setAt((lit = k));
      turn.current = 0.42 + 0.56 * (fit(y) / (max() || 1)); // the building turns from the first word to the last
      turn.draw?.();
    };
    go.current = (k) => { v = 0; to = fit(k * row()); };
    const wheel = (e: WheelEvent) => { e.preventDefault(); to = fit(to + e.deltaY * (e.deltaMode ? 30 : 0.8)); last = performance.now(); v = 0; setHot(null); };
    const down = (e: PointerEvent) => { drag = { y: e.clientY, from: to, id: e.pointerId }; moved = false; v = 0; };
    const move = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (Math.abs(e.clientY - drag.y) > 8) moved = true;
      if (!moved) return;
      const next = give(drag.from - (e.clientY - drag.y));
      v = still ? 0 : next - to;
      to = next;
      last = performance.now();
    };
    const up = () => { if (performance.now() - last > 70) v = 0; drag = null; }; // a finger that stopped before lifting leaves no momentum
    // letting go of a drag over a link must not open it
    const click = (e: MouseEvent) => { if (moved && (e.target as Element).closest(".loop")) { e.preventDefault(); e.stopPropagation(); } };
    const native = (e: Event) => e.preventDefault();
    const keys = (e: KeyboardEvent) => {
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key], edge = { Home: 0, End: n - 1 }[e.key];
      if (step === undefined && edge === undefined) return;
      e.preventDefault();
      // the focus goes with the list, so Enter opens the word that is lit; it stops at the first and the last
      const k = edge ?? Math.min(n - 1, Math.max(0, Math.round(to / row()) + step!));
      (el.children[k].firstElementChild as HTMLElement).focus({ preventScroll: true });
    };
    d.addEventListener("wheel", wheel, { passive: false });
    d.addEventListener("pointerdown", down);
    d.addEventListener("click", click, true);
    d.addEventListener("keydown", keys);
    d.addEventListener("dragstart", native);
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      d.removeEventListener("wheel", wheel);
      d.removeEventListener("pointerdown", down);
      d.removeEventListener("click", click, true);
      d.removeEventListener("keydown", keys);
      d.removeEventListener("dragstart", native);
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
    };
  }, [open, dlg, links, turn, cur]);

  return (
    <dialog ref={dlg} tabIndex={-1} data-lenis-prevent onClose={() => { setHot(null); onClose(); }} aria-label={t("תפריט", "Menu")} className="menu curtain m-0 h-dvh max-h-none w-full max-w-none overflow-hidden text-white">
      <div aria-hidden className="menu-view">
        {open && <>
          <Pic wide src="/media/blue-hood.webp" alt="" fill loading="eager" sizes="(min-width:768px) 100vw, 230vw" className="object-cover" />
          {["a", "b"].map((k) => <Pic wide key={k} src={`/media/blue-lights-${k}.webp`} alt="" fill loading="eager" sizes="(min-width:768px) 100vw, 230vw" className={`object-cover twinkle twinkle-${k}`} />)}
        </>}
      </div>
      <div aria-hidden className="menu-art">
        <BuildingSequence turn={turn} className="w-full" />
      </div>
      <nav className="loop absolute inset-0 overflow-hidden" onScroll={(e) => { e.currentTarget.scrollTop = 0; }}>
        <div ref={list} className="loop-list">
          {links.map(([h, n], k) => (
            <div key={h} className="loop-row">
              <a href={h} data-cursor={t("פתיחה", "Open")} data-on={hot !== null ? hot === k : k === at} aria-current={k === cur ? "true" : undefined} onClick={close}
                onPointerMove={(e) => { if (e.pointerType === "mouse") setHot(k); }} onPointerLeave={() => setHot(null)}
                onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) { setHot(null); go.current(k); } }}>{t(n)}</a>
            </div>
          ))}
        </div>
      </nav>
      <div className="menu-foot">
        <a href={`mailto:${OFFICE.email}`} dir="ltr" data-magnetic className="border-b border-white pb-1.5 text-lg leading-none md:text-xl">{OFFICE.email}</a>
        <span className="flex flex-wrap gap-x-6 gap-y-2"><a href={bookLink(he ? "he" : "en")} className="link">{t("קביעת שיחה", "Book a call")}</a><a href={`tel:${OFFICE.tel}`} dir="ltr" className="link tabular-nums">{OFFICE.tel}</a><a href={asset(he ? "/en/" : "/")} lang={he ? "en" : "he"} hrefLang={he ? "en" : "he"} className="link sm:hidden">{he ? "English" : "עברית"}</a><a href={home} className="link">{t("לאתר אפיק הנחל", "Afik Hanahal website")}</a></span>
      </div>
      <button type="button" onClick={close} data-split className="halves absolute end-4 top-4 leading-none md:end-8 md:top-6"><Halves>{t("סגירה", "Close")}</Halves></button>
    </dialog>
  );
}
