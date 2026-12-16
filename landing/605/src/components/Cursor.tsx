"use client";
import { useEffect, useRef } from "react";
import gsap from "gsap";

/**
 * A ball that trails the mouse. It opens into a disc with a word over [data-cursor], grows over anything clickable and
 * pulls [data-magnetic] elements toward it. Mouse only: touch screens and reduced motion never get it.
 * It is a popover so it can sit above the full-screen dialogs, which live in the browser's top layer.
 */
export default function Cursor() {
  const ball = useRef<HTMLDivElement>(null), word = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    const el = ball.current!;
    if (!el.showPopover) return;
    const to = { x: 0, y: 0 }, at = { x: 0, y: 0 };
    let line: Element | null = null; // the form line the ball is sitting on
    let shown = false, pulled: HTMLElement | null = null;
    const release = () => { if (pulled) gsap.to(pulled, { x: 0, y: 0, duration: 0.9, ease: "elastic.out(1, .4)", overwrite: true }); pulled = null; };
    const look = (t: EventTarget | null) => {
      const n = t instanceof Element ? t : null;
      const label = n?.closest<HTMLElement>("[data-cursor]")?.dataset.cursor;
      const mode = label ? "word" : n?.closest("a, button, summary") ? "link" : n?.closest("label.line-fx") ? "line" : "dot";
      line = mode === "line" ? n!.closest("label.line-fx") : null;
      if (label) word.current!.textContent = label;
      el.dataset.mode = mode;
      el.toggleAttribute("data-on-card", !!n?.closest(".lead-card"));
      el.toggleAttribute("data-in-dialog", !!n?.closest("dialog"));
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      to.x = e.clientX; to.y = e.clientY;
      if (!shown) { shown = true; Object.assign(at, to); el.showPopover(); }
      look(e.target);
      const m = (e.target as Element).closest?.<HTMLElement>("[data-magnetic]") ?? null;
      if (m !== pulled) release();
      if (m) {
        pulled = m;
        const r = m.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
        gsap.to(m, { x: x * 0.28, y: y * 0.28, duration: 0.5, ease: "power3.out", overwrite: true });
      }
    };
    // the round links colour in, and the lines light up, from the side the mouse entered
    const enter = (e: PointerEvent) => {
      const l = (e.target as Element).closest?.<HTMLElement>(".line-fx");
      if (l && !l.contains(e.relatedTarget as Node | null)) l.style.setProperty("--lx", `${e.clientX - l.getBoundingClientRect().left}px`);
      const c = (e.target as Element).closest?.<HTMLElement>(".circle");
      if (!c || c.contains(e.relatedTarget as Node | null)) return;
      const r = c.getBoundingClientRect();
      c.style.setProperty("--mx", `${e.clientX - r.left}px`);
      c.style.setProperty("--my", `${e.clientY - r.top}px`);
    };
    const tick = () => {
      if (!shown) return;
      const dx = to.x - at.x, dy = (line ? line.getBoundingClientRect().bottom : to.y) - at.y, k = 1 - Math.pow(0.82, gsap.ticker.deltaRatio());
      at.x += dx * k; at.y += dy * k;
      const s = Math.min(Math.hypot(dx, dy) / 260, 0.35);
      el.style.transform = `translate3d(${at.x}px,${at.y}px,0)`;
      (el.firstElementChild as HTMLElement).style.transform =
        "translate(-50%,-50%)" + (el.dataset.mode === "dot" ? ` rotate(${Math.atan2(dy, dx)}rad) scale(${1 + s},${1 - s})` : "");
    };
    const out = () => { el.dataset.mode = "none"; release(); };
    const down = () => el.setAttribute("data-down", ""), up = () => el.removeAttribute("data-down");
    const scrolled = () => { if (shown) look(document.elementFromPoint(to.x, to.y)); };
    // a dialog that opens later covers the ball, so bring it back on top
    const top = new MutationObserver((l) => {
      if (shown && l.some((m) => m.target instanceof HTMLDialogElement)) { el.hidePopover(); el.showPopover(); scrolled(); }
    });
    top.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"] });
    const page = document.documentElement;
    addEventListener("pointermove", move, { passive: true });
    addEventListener("pointerover", enter, { passive: true });
    addEventListener("pointerdown", down);
    addEventListener("pointerup", up);
    addEventListener("scroll", scrolled, { passive: true });
    page.addEventListener("pointerleave", out);
    gsap.ticker.add(tick);
    return () => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerover", enter);
      removeEventListener("pointerdown", down);
      removeEventListener("pointerup", up);
      removeEventListener("scroll", scrolled);
      page.removeEventListener("pointerleave", out);
      top.disconnect();
      gsap.ticker.remove(tick);
      release();
    };
  }, []);
  return <div ref={ball} popover="manual" aria-hidden className="ball" data-mode="dot"><div className="ball-in"><span ref={word} /></div></div>;
}
