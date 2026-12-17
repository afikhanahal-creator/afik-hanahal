"use client";
import Image from "next/image";
import Pic from "./Pic";
import dynamic from "next/dynamic";
import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { DIR_NAME, UNITS, nis, unitInfo } from "@/lib/data";
import { useLang, useT } from "@/lib/i18n";
import { capable, saveData } from "@/lib/gl";
import { asset } from "@/lib/asset";
import { V } from "@/lib/image-loader";
import { Label } from "./ui";

const load = () => import("./UnitScene");
const Scene = dynamic(load, { ssr: false });

/** If the 3D cannot start, only the 3D goes: the page and the list stay. */
class Guard extends Component<{ fail: () => void; children: ReactNode }> {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  componentDidCatch() { this.props.fail(); }
  render() { return this.state.bad ? null : this.props.children; }
}

export default function Units() {
  const t = useT(), lang = useLang();
  const box = useRef<HTMLDivElement>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [night, setNight] = useState(false);
  const [explore, setExplore] = useState(false);
  const [live, setLive] = useState<"wait" | "ask" | "on" | "off">("wait");
  const [ready, setReady] = useState(false);
  const [inView, setInView] = useState(false);
  const [run, setRun] = useState(0); // the model is built again when the browser takes its memory back, three times at most

  useEffect(() => {
    const near = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      near.disconnect();
      // phones start from the still image and load the 3D only on request; without WebGL the apartments are shown in pictures
      const ok = capable(), ask = innerWidth < 768 || saveData();
      if (ok && !saveData()) load().catch(() => {});
      setLive(!ok ? "off" : ask ? "ask" : "on");
    }, { rootMargin: "1600px" });
    const view = new IntersectionObserver(([e]) => setInView(e.isIntersecting));
    // fetch the 3D code while the visitor is still on the first screens, so it opens at once
    const idle = setTimeout(() => { if (innerWidth >= 768 && !saveData() && capable()) load().catch(() => {}); }, 3500);
    near.observe(box.current!); view.observe(box.current!);
    return () => { clearTimeout(idle); near.disconnect(); view.disconnect(); };
  }, []);

  const lost = () => {
    setReady(false); setExplore(false);
    const again = () => { if (document.hidden) return; document.removeEventListener("visibilitychange", again); if (run >= 3) setLive("off"); else setRun(run + 1); };
    document.addEventListener("visibilitychange", again); setTimeout(again, 300);
  };
  const unit = UNITS.find((u) => u.id === sel), info = unit && unitInfo(unit);
  const pick = (id: string | null) => { setSel(id); setExplore(false); if (id && live === "ask") setLive("on"); };
  const place = (u: (typeof UNITS)[number]) => t(`בניין ${u.building}, קומה ${u.floor}`, `Building ${u.building}, floor ${u.floor}`);
  const still = (x: string) => `${asset(`/media/unit-${sel}.${x}`)}?v=${V}`;
  const ask = () => window.dispatchEvent(new CustomEvent("pick-unit", { detail: `${place(unit!)}, ${t(DIR_NAME[unit!.dir])}` }));

  return (
    <section id="units" data-theme-zone="dark" className="scroll-mt-10 px-6 pb-6 pt-12 md:scroll-mt-0 md:px-16 md:py-36">
      <Label>{t("בחירת דירה", "Choose an apartment")}</Label>
      {/* two lines without a comma on a phone, one line with it from there up (the reveal keeps every <br>, so one heading can't do both) */}
      <h2 data-reveal className="mt-4 text-[2.5rem] leading-[1.08] md:hidden">{t("8 דירות", "8 apartments")}<br />{t("5 חדרים למכירה", "5 rooms, for sale")}</h2>
      <h2 data-reveal className="mt-4 whitespace-nowrap text-[clamp(2.5rem,4.6vw,5rem)] leading-[1.08] max-md:hidden">{t("8 דירות, 5 חדרים למכירה", "8 apartments, 5 rooms, for sale")}</h2>
      <div className="mt-5 grid gap-6 md:mt-12 md:gap-8 lg:grid-cols-[1fr_22rem] lg:gap-12">
        <div>
        <div ref={box} data-live={live === "on"} className="relative max-md:-mx-6 max-md:aspect-[11/6] max-md:overflow-hidden max-md:data-[live=true]:aspect-[6/5] md:aspect-[7/5] lg:aspect-auto lg:h-[40rem]">
          {!(ready && live === "on") && <Pic src="/media/picker-poster.webp" alt={t("הדמיית המתחם ממזרח", "Rendering of the complex from the east")} fill sizes="(min-width:1024px) 70vw, 100vw" data-hide={live === "off" && !!sel} className="unit-still object-cover data-[hide=true]:opacity-0 md:object-contain" />}
          {live === "off" && sel && <picture key={sel}><source type="image/avif" srcSet={still("avif")} /><img src={still("webp")} alt={t(`הדמיית הדירה: ${place(unit!)}`, `Rendering of the apartment: ${place(unit!)}`)} className="unit-view absolute inset-0 size-full object-contain" /></picture>}
          {live === "on" && <Guard key={run} fail={() => setLive("off")}><Scene sel={sel} hover={hover} night={night} explore={explore} active={inView || !ready} onPick={pick} onHover={setHover} onReady={() => setReady(true)} onLost={lost} /></Guard>}
          {live === "on" && (
            <div className="absolute inset-x-0 bottom-0 z-10 flex flex-wrap justify-center gap-2">
              <button type="button" className="chip bg-bg" onClick={() => setNight(!night)}>{night ? t("מעבר ליום", "Switch to day") : t("מעבר ללילה", "Switch to night")}</button>
              <button type="button" className="chip bg-bg" onClick={() => setExplore(!explore)}>{explore ? t("סיום סיבוב חופשי", "Stop free rotation") : t("סיבוב חופשי", "Rotate freely")}</button>
            </div>
          )}
        </div>
        {live === "ask" && <button type="button" className="btn mx-auto mt-3 block text-base! whitespace-nowrap" onClick={() => setLive("on")}>{t("הצגה בתלת־ממד", "View in 3D")}</button>}
        </div>
        <div aria-live="polite">
          {unit && info ? (
            <div className="border-t border-fg/30 pt-5">
              <button type="button" className="link" onClick={() => pick(null)}>{t("חזרה לכל הדירות", "Back to all apartments")}</button>
              <h3 className="mt-4 text-3xl md:mt-6 md:text-4xl leading-tight">{place(unit)}</h3>
              <dl className="mt-6 text-lg">
                {([[t("חדרים", "Rooms"), "5"], [t("שטח", "Area"), t(info.sqm)], [t("מרפסת", "Balcony"), t(info.balcony)], [t("כיוון", "Direction"), t(DIR_NAME[unit.dir])], [t("עלות משוערת", "Estimated cost"), info.price ? nis(info.price, lang) : t("לפי פנייה", "On request")]]).map(([k, v]) => (
                  <div key={k} className="flex justify-between border-t border-fg/20 py-3"><dt>{k}</dt><dd className="tabular-nums">{v}</dd></div>
                ))}
              </dl>
              <p className="mt-3 opacity-80">{t(info.note)}{info.price && " " + t("האומדן כולל קרקע, בנייה וכלליות, ואינו סופי.", "The estimate covers land, construction and general costs, and is not final.")}</p>
              <a href="#contact" onClick={ask} className="btn mt-6 max-md:mx-auto max-md:block max-md:w-fit">{t("לפרטים על הדירה", "Ask about this apartment")}</a>
            </div>
          ) : (
            <ul className="border-t border-fg/30">
              {UNITS.map((u) => (
                <li key={u.id}>
                  <button type="button" onClick={() => pick(u.id)} onMouseEnter={() => setHover(u.id)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(u.id)} onBlur={() => setHover(null)} data-hot={hover === u.id}
                    className="unit line-fx flex w-full items-baseline justify-between border-b border-fg/30 py-3.5 text-start text-lg md:py-4 md:text-xl">
                    <span>{place(u)}</span><span className="text-[.9375rem] opacity-80 md:text-base">{t(DIR_NAME[u.dir])}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <p className="mt-5 max-w-[70ch] text-[.9375rem] opacity-80 max-md:text-center max-md:text-balance md:mt-8 md:text-base">{t("המודל נבנה לפי תוכניות הקומות וההדמיות, להמחשה בלבד. מיקום הדירות במודל משוער.", "The model was built from the floor plans and renderings, for illustration only. Apartment positions in the model are approximate.")}</p>
    </section>
  );
}
