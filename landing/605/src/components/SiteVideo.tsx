"use client";
import { useEffect, useRef } from "react";
import { asset } from "@/lib/asset";

export default function SiteVideo({ src, poster, label, contain }: { src: string; poster: string; label: string; contain?: boolean }) {
  const v = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = v.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting && !document.documentElement.classList.contains("a11y-noanim")) el.play().catch(() => {}); else el.pause(); });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <video ref={v} src={asset(src)} poster={asset(poster)} muted loop playsInline autoPlay preload="none" onClick={(e) => { const el = e.currentTarget; if (el.paused) el.play().catch(() => {}); else el.pause(); }} className={"absolute inset-0 size-full " + (contain ? "object-contain" : "object-cover")} aria-label={label} />;
}
