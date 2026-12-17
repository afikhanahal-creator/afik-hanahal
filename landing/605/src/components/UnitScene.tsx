"use client";
import { useEffect, useRef } from "react";
import { BUILDINGS } from "@/lib/model";
import { mountPicker, type View } from "@/lib/picker";
import { useT } from "@/lib/i18n";

type Props = View & { active: boolean; onPick: (id: string) => void; onHover: (id: string | null) => void; onReady: () => void; onLost: () => void };

export default function UnitScene({ sel, hover, night, explore, active, ...on }: Props) {
  const t = useT(), box = useRef<HTMLDivElement>(null), tags = useRef<(HTMLSpanElement | null)[]>([]);
  const cb = useRef(on), m = useRef<ReturnType<typeof mountPicker>>(null);
  useEffect(() => { cb.current = on; });
  useEffect(() => {
    try { m.current = mountPicker(box.current!, tags.current, { pick: (i) => cb.current.onPick(i), hover: (i) => cb.current.onHover(i), ready: () => cb.current.onReady(), lost: () => cb.current.onLost() }); } catch (e) { console.warn("3D", e); }
    if (!m.current) cb.current.onLost();
    return () => { m.current?.dispose(); m.current = null; };
  }, []);
  useEffect(() => { m.current?.set({ sel, hover, night, explore }); }, [sel, hover, night, explore]);
  useEffect(() => { m.current?.seen(active); }, [active]);
  return (
    <div ref={box} className="absolute inset-0" role="img" aria-label={t("מודל תלת־ממד של הפרויקט, הדירות למכירה מסומנות בכחול", "3D model of the project, apartments for sale are marked in blue")} {...(explore ? { "data-lenis-prevent": true } : {})}>
      {BUILDINGS.map((b, i) => <span key={b.id} ref={(el) => { tags.current[i] = el; }} className="tag">{t("בניין", "Building")} {b.id}</span>)}
    </div>
  );
}
