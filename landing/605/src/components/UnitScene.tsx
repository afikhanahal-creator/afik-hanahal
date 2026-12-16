"use client";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Edges, OrbitControls, Preload } from "@react-three/drei";
import * as THREE from "three";
import { BUILDINGS, createSite, floorY, skyEnv, unitBox } from "@/lib/model";
import { UNITS } from "@/lib/data";
import { useT } from "@/lib/i18n";

type Props = { sel: string | null; hover: string | null; night: boolean; explore: boolean; active: boolean; onPick: (id: string) => void; onHover: (id: string | null) => void; onReady: () => void };

// To use a real model, swap <Site/> for drei's useGLTF("/models/building.glb") and adjust unitBox() in lib/model.ts.
export default function UnitScene(p: Props) {
  const t = useT();
  const tags = useRef<(HTMLSpanElement | null)[]>([]);
  return (
    <div className="absolute inset-0" role="img" aria-label={t("מודל תלת־ממד של הפרויקט, הדירות למכירה מסומנות בכחול", "3D model of the project, apartments for sale are marked in blue")} {...(p.explore ? { "data-lenis-prevent": true } : {})}>
      <Canvas dpr={[1, 1.5]} shadows="percentage" frameloop={p.active ? "always" : "never"} camera={{ fov: 24, near: 5, far: 900, position: [190, 140, 220] }}
        gl={{ alpha: true, antialias: true, toneMapping: THREE.NeutralToneMapping }}>
        <Touch explore={p.explore} />
        <Suspense fallback={null}>
          <Site night={p.night} onReady={p.onReady} />
          {UNITS.map((u) => <UnitMesh key={u.id} u={u} on={p.sel === u.id} hot={p.hover === u.id} dim={!!p.sel && p.sel !== u.id} onPick={p.onPick} onHover={p.onHover} />)}
          <Preload all />
        </Suspense>
        <Rig sel={p.sel} explore={p.explore} />
        <TagMover tags={tags} />
      </Canvas>
      {BUILDINGS.map((b, i) => <span key={b.id} ref={(el) => { tags.current[i] = el; }} className="tag">{t("בניין", "Building")} {b.id}</span>)}
    </div>
  );
}

/** Keeps the DOM building labels glued above their buildings. */
function TagMover({ tags }: { tags: React.RefObject<(HTMLSpanElement | null)[]> }) {
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, size }) => {
    BUILDINGS.forEach((b, i) => {
      const el = tags.current[i];
      if (!el) return;
      v.set(b.x, floorY(9) + 6, b.z).project(camera);
      el.style.transform = `translate(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px) translate(-50%, -50%)`;
      el.style.visibility = v.z < 1 && Math.abs(v.x) < 0.97 && Math.abs(v.y) < 0.97 ? "visible" : "hidden";
    });
  });
  return null;
}

/** One finger keeps scrolling the page unless the visitor chose to explore. */
function Touch({ explore }: { explore: boolean }) {
  const gl = useThree((s) => s.gl);
  useEffect(() => { gl.domElement.style.touchAction = explore ? "none" : "pan-y"; }, [gl, explore]);
  return null;
}

function Site({ night, onReady }: { night: boolean; onReady: () => void }) {
  const { gl, scene } = useThree();
  const site = useMemo(() => createSite({ detail: "low" }), []);
  const envs = useMemo(() => [skyEnv(gl), skyEnv(gl, true)], [gl]);
  const sun = useRef<THREE.DirectionalLight>(null), hemi = useRef<THREE.HemisphereLight>(null);
  const k = useRef(0), first = useRef(true);
  const c = useMemo(() => ({ sunD: new THREE.Color("#fff0dc"), sunN: new THREE.Color("#b9caf5"), skyD: new THREE.Color("#e4eefb"), skyN: new THREE.Color("#8fa3dc") }), []);
  useFrame((_, dt) => {
    const to = night ? 1 : 0;
    if (first.current) {
      first.current = false;
      gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true;
      requestAnimationFrame(onReady);
    } else if (k.current === to) return;
    k.current = THREE.MathUtils.damp(k.current, to, 3, Math.min(dt, 0.05));
    if (Math.abs(k.current - to) < 0.002) k.current = to;
    const t = k.current;
    site.setNight(t);
    sun.current!.intensity = 3 - 2.3 * t; sun.current!.color.lerpColors(c.sunD, c.sunN, t);
    hemi.current!.intensity = 1.9 - 0.95 * t; hemi.current!.color.lerpColors(c.skyD, c.skyN, t);
    scene.environment = envs[t > 0.5 ? 1 : 0]; scene.environmentIntensity = 0.3;
  });
  return (
    <>
      <primitive object={site.group} />
      <hemisphereLight ref={hemi} groundColor="#8f8c8a" />
      <directionalLight ref={sun} position={[110, 150, 90]} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0008} shadow-normalBias={0.08}
        shadow-camera-left={-80} shadow-camera-right={80} shadow-camera-top={80} shadow-camera-bottom={-80} shadow-camera-far={400} />
    </>
  );
}

function UnitMesh({ u, on, hot, dim, onPick, onHover }: { u: (typeof UNITS)[number]; on: boolean; hot: boolean; dim: boolean; onPick: (id: string) => void; onHover: (id: string | null) => void }) {
  const b = useMemo(() => unitBox(u.building, u.floor, u.dir), [u]);
  useEffect(() => () => { document.body.style.cursor = ""; }, []);
  return (
    <mesh position={b.center} onClick={(e) => { if (e.delta > 6) return; e.stopPropagation(); onPick(u.id); }}
      onPointerOver={(e) => { e.stopPropagation(); onHover(u.id); document.body.style.cursor = "pointer"; }} onPointerOut={() => { onHover(null); document.body.style.cursor = ""; }}>
      <boxGeometry args={[b.size.x + 0.5, b.size.y, b.size.z + 0.5]} />
      <meshBasicMaterial color="#4f9be8" transparent opacity={on || hot ? 0.8 : dim ? 0.18 : 0.5} depthWrite={false} toneMapped={false} />
      <Edges color="#dbe7ef" lineWidth={on || hot ? 2 : 1} />
    </mesh>
  );
}

function Rig({ sel, explore }: { sel: string | null; explore: boolean }) {
  const { camera, gl, size } = useThree();
  const look = useRef(new THREE.Vector3(0, 12, 0)), v = useMemo(() => new THREE.Vector3(), []), tgt = useMemo(() => new THREE.Vector3(), []);
  const still = useMemo(() => matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  useFrame((_, dt) => {
    if (explore) return;
    const aspect = size.width / size.height, far = aspect < 1.4 ? 375 / aspect : 268;
    const unit = UNITS.find((u) => u.id === sel);
    if (unit) {
      const b = unitBox(unit.building, unit.floor, unit.dir);
      tgt.copy(b.center); v.copy(b.center).addScaledVector(b.out, 78 / Math.min(1, aspect)); v.y += 24;
    } else {
      // scroll story: the camera drifts around the east side, where the apartments are
      const r = gl.domElement.getBoundingClientRect(), p = THREE.MathUtils.clamp(1 - (r.top + r.height) / (innerHeight + r.height), 0, 1);
      const az = THREE.MathUtils.degToRad(still ? 80 : 40 + p * 85), el = 0.44;
      tgt.set(0, 12, 0); v.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(far).add(tgt);
    }
    const s = still ? 1 : 1 - Math.exp(-3.2 * Math.min(dt, 0.05));
    camera.position.lerp(v, s); look.current.lerp(tgt, s); camera.lookAt(look.current);
  });
  return explore ? <OrbitControls makeDefault target={look.current.clone()} enablePan={false} minDistance={60} maxDistance={420} maxPolarAngle={1.5} /> : null;
}
