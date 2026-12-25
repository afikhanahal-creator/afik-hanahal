"use client";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n";

/**
 * The model itself, live: drag to turn it, pinch or scroll to come closer, switch between day and evening.
 * three.js and the model are downloaded only when the button is pressed, so the page stays light for everyone else.
 */
export default function Play3D() {
  const t = useT();
  const dlg = useRef<HTMLDialogElement>(null), box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false), [ready, setReady] = useState(false), [night, setNight] = useState(false);
  const api = useRef<{ night: (n: boolean) => void } | null>(null);
  useEffect(() => {
    if (!open) return;
    let stop = () => {};
    let dead = false;
    (async () => {
      const [THREE, { OrbitControls }, { createSite, skyEnv }] = await Promise.all([import("three"), import("three/examples/jsm/controls/OrbitControls.js"), import("@/lib/tower")]);
      if (dead) return;
      const el = box.current!;
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1;
      el.appendChild(renderer.domElement);
      const scene = new THREE.Scene(), site = createSite();
      scene.add(site.group);
      const envs = [skyEnv(renderer, false), skyEnv(renderer, true)];
      const sun = new THREE.DirectionalLight("#fff0dc", 3);
      sun.position.set(430, 390, -150); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
      Object.assign(sun.shadow.camera, { left: -330, right: 330, top: 330, bottom: -330, near: 1, far: 1200 });
      const hemi = new THREE.HemisphereLight("#e4efec", "#8d8a7f", 0.9);
      scene.add(sun, sun.target, hemi);
      const cam = new THREE.PerspectiveCamera(30, 1, 5, 3000);
      const wide = el.clientWidth > el.clientHeight; // a wide screen starts closer, a tall phone needs the distance to fit the plot
      if (wide) cam.position.set(300, 250, -430); else cam.position.set(440, 380, -640);
      const ctl = new OrbitControls(cam, renderer.domElement);
      ctl.target.set(-60, 16, 0); ctl.enableDamping = true; ctl.dampingFactor = 0.08; ctl.enablePan = false;
      ctl.minDistance = 150; ctl.maxDistance = 1300; ctl.minPolarAngle = 0.25; ctl.maxPolarAngle = 1.45; ctl.autoRotate = !matchMedia("(prefers-reduced-motion: reduce)").matches; ctl.autoRotateSpeed = 0.6;
      ctl.addEventListener("start", () => { ctl.autoRotate = false; });
      const light = (n: boolean) => {
        site.setNight(n ? 1 : 0); scene.environment = envs[n ? 1 : 0]; scene.environmentIntensity = n ? 0.35 : 0.25;
        sun.color.set(n ? "#bfd3ca" : "#fff0dc"); sun.intensity = n ? 0.45 : 3; hemi.intensity = n ? 0.28 : 0.9; hemi.color.set(n ? "#86a297" : "#e4efec");
        renderer.toneMappingExposure = n ? 1.45 : 1;
      };
      light(false); api.current = { night: light };
      const size = () => { const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
      const ro = new ResizeObserver(size); ro.observe(el); size();
      let raf = 0;
      const loop = () => { ctl.update(); renderer.render(scene, cam); raf = requestAnimationFrame(loop); };
      loop(); setReady(true);
      stop = () => { cancelAnimationFrame(raf); ro.disconnect(); ctl.dispose(); envs.forEach((e) => e.dispose()); site.group.traverse((o) => { const m = o as { geometry?: { dispose(): void } }; m.geometry?.dispose(); }); renderer.dispose(); renderer.domElement.remove(); api.current = null; };
    })();
    return () => { dead = true; stop(); setReady(false); setNight(false); };
  }, [open]);
  return (
    <>
      <button type="button" className="play-btn" onClick={() => { dlg.current?.showModal(); setOpen(true); }}>
        <svg viewBox="0 0 24 24" aria-hidden><path d="M12 3 4 7.500v9L12 21l8-4.500v-9zM4 7.500 12 12l8-4.500M12 12v9" /></svg>
        {t("לסובב את המודל בעצמכם", "Turn the model yourself")}
      </button>
      <dialog ref={dlg} data-lenis-prevent aria-label={t("המודל בתלת־ממד", "The model in 3D")} onClose={() => setOpen(false)} className="zoom-dlg play-dlg">
        <div className="zoom-bar">
          <div className="flex items-center gap-2">
            <button type="button" className="sound" aria-pressed={night} onClick={() => { const n = !night; setNight(n); api.current?.night(n); }}>{night ? t("חזרה ליום", "Back to day") : t("מעבר לערב", "Switch to evening")}</button>
            <p className="t-small max-md:hidden">{t("גררו כדי לסובב, גלגלו או צבטו כדי להתקרב", "Drag to turn, scroll or pinch to come closer")}</p>
          </div>
          <button type="button" onClick={() => dlg.current?.close()} className="close-x" aria-label={t("סגירה", "Close")}><svg viewBox="0 0 24 24" aria-hidden><path d="m6 6 12 12M18 6 6 18" /></svg><span>{t("סגירה", "Close")}</span></button>
        </div>
        <div ref={box} className="play-stage">{open && !ready && <p className="t-body" role="status">{t("המודל נטען…", "Loading the model…")}</p>}</div>
        <p className="t-small pb-4 text-center md:hidden">{t("גררו כדי לסובב, צבטו כדי להתקרב", "Drag to turn, pinch to come closer")}</p>
      </dialog>
    </>
  );
}
