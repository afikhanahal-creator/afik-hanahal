"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { capable } from "@/lib/capable";
import { useT } from "@/lib/i18n";

/** A building that turns slowly and follows the scroll a little. The still picture is there at once; the live model fades in over the same pose. */
export default function Solo({ className = "" }: { className?: string }) {
  const t = useT(), box = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = box.current!, c = cv.current!;
    if (!capable() || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let off = false, raf = 0, seen = false, stop = () => {};
    const view = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); });
    let wake = () => {};
    const near = new IntersectionObserver(async ([e]) => {
      if (!e.isIntersecting) return;
      near.disconnect();
      const { mountSolo, START, LAP } = await import("@/lib/solo");
      if (off) return;
      const small = innerWidth < 768, m = mountSolo(c, !small);
      const fit = () => { m.size(el.clientWidth, el.clientHeight, Math.min(devicePixelRatio, small ? 1.5 : 1.75)); };
      const ro = new ResizeObserver(fit);
      fit(); ro.observe(el);
      let last = 0, a = START, shown = false;
      const tick = (now: number) => {
        raf = 0;
        if (!seen || off) return;
        raf = requestAnimationFrame(tick);
        const calm = document.documentElement.classList.contains("a11y-noanim");
        if (shown && calm) return;
        a += (Math.min(now - last, 50) / 1000) * ((Math.PI * 2) / LAP); last = now;
        const r = el.getBoundingClientRect(), p = (r.top + r.height / 2) / innerHeight - 0.5;
        m.render(shown ? a : START, Math.max(-0.5, Math.min(0.5, p)) * 0.22);
        if (!shown) { shown = true; a = START; setOn(true); }
      };
      wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
      if (seen) wake();
      stop = () => { ro.disconnect(); m.dispose(); };
    }, { rootMargin: "900px" });
    near.observe(el); view.observe(el);
    return () => { off = true; cancelAnimationFrame(raf); near.disconnect(); view.disconnect(); stop(); };
  }, []);
  return (
    <div ref={box} role="img" aria-label={t("מודל תלת־ממד של בניין אחד בפרויקט, מסתובב לאט", "3D model of one building in the project, turning slowly")} className={`solo ${className}`} data-on={on}>
      <Image src="/media/solo.webp" alt="" fill sizes="(min-width:768px) 40vw, 80vw" className="object-contain" />
      <canvas ref={cv} className="absolute inset-0 size-full" />
    </div>
  );
}
