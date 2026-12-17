/** The apartment picker: the whole site, the apartments for sale in blue, a camera that follows the scroll. Plain three.js, drawn only when something changes. */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { BUILDINGS, createSite, floorY, unitBox } from "./model";
import { UNITS } from "./data";
import { context, pace } from "./gl";

export type View = { sel: string | null; hover: string | null; night: boolean; explore: boolean };
type On = { pick: (id: string) => void; hover: (id: string | null) => void; ready: () => void; lost: () => void };

/** Null when the browser gives no WebGL. */
export function mountPicker(box: HTMLElement, tags: (HTMLElement | null)[], on: On) {
  const canvas = document.createElement("canvas"), ctx = context(canvas);
  if (!ctx) return null;
  canvas.className = "absolute inset-0 size-full"; box.prepend(canvas);
  const small = innerWidth < 768;
  const gl = new THREE.WebGLRenderer({ canvas, context: ctx });
  gl.toneMapping = THREE.NeutralToneMapping;
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 5, 900), site = createSite({ detail: "low", sky: true });
  const sun = new THREE.DirectionalLight("#fff0dc", 3), hemi = new THREE.HemisphereLight("#e4eefb", "#8f8c8a", 1.9);
  sun.position.set(110, 150, 90); sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1024 : 2048); sun.shadow.bias = -0.0008; sun.shadow.normalBias = small ? 0.16 : 0.08;
  Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, far: 400 });
  scene.add(site.group, sun, hemi);
  const sunD = new THREE.Color("#fff0dc"), sunN = new THREE.Color("#b9caf5"), skyD = new THREE.Color("#e4eefb"), skyN = new THREE.Color("#8fa3dc");

  const units = UNITS.map((u) => {
    const b = unitBox(u.building, u.floor, u.dir), g = new THREE.BoxGeometry(b.size.x + 0.5, b.size.y, b.size.z + 0.5);
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: "#4f9be8", transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false }));
    mesh.position.copy(b.center); mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: "#dbe7ef", toneMapped: false })));
    scene.add(mesh);
    return { id: u.id, mesh, b };
  });

  let v: View = { sel: null, hover: null, night: false, explore: false }, dirty = true, dead = false, raf = 0, seen = true, last = 0, k = 0, scale = 1, shown = false, orbit: OrbitControls | null = null, w = 1, h = 1;
  const look = new THREE.Vector3(0, 12, 0), to = new THREE.Vector3(), tgt = new THREE.Vector3(), p3 = new THREE.Vector3();
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("a11y-noanim");
  const size = () => {
    w = box.clientWidth || 1; h = box.clientHeight || 1;
    gl.setPixelRatio(Math.min(devicePixelRatio, 1.5) * scale); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); dirty = true;
  };
  const tempo = pace((s) => { scale = s; size(); });

  /** Where the camera should be now; `jump` goes there at once. */
  const aim = (dt: number, jump = false) => {
    const aspect = w / h, u = units.find((x) => x.id === v.sel);
    if (u) { tgt.copy(u.b.center); to.copy(u.b.center).addScaledVector(u.b.out, 78 / Math.min(1, aspect)); to.y += 24; }
    else {
      // scroll story: the camera drifts around the east side, where the apartments are
      const r = box.getBoundingClientRect(), p = THREE.MathUtils.clamp(1 - (r.top + r.height) / (innerHeight + r.height), 0, 1);
      const az = THREE.MathUtils.degToRad(still() ? 80 : 40 + p * 85), el = 0.44;
      tgt.set(0, 12, 0); to.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(aspect < 1.4 ? 375 / aspect : 268).add(tgt);
    }
    if (cam.position.distanceToSquared(to) < 0.0004 && look.distanceToSquared(tgt) < 0.0004) return;
    const s = jump || still() ? 1 : 1 - Math.exp(-3.2 * dt);
    cam.position.lerp(to, s); look.lerp(tgt, s); cam.lookAt(look); dirty = true;
  };
  const light = (dt: number) => {
    const n = v.night ? 1 : 0;
    if (k === n) return;
    k = THREE.MathUtils.damp(k, n, 3, dt); if (Math.abs(k - n) < 0.002) k = n;
    site.setNight(k);
    sun.intensity = 3 - 2.3 * k; sun.color.lerpColors(sunD, sunN, k); hemi.intensity = 1.9 - 0.95 * k; hemi.color.lerpColors(skyD, skyN, k);
    dirty = true;
  };
  const draw = () => {
    gl.render(scene, cam); dirty = false;
    BUILDINGS.forEach((b, i) => {
      const el = tags[i];
      if (!el) return;
      p3.set(b.x, floorY(9) + 6, b.z).project(cam);
      el.style.transform = `translate(${((p3.x + 1) / 2) * w}px, ${((1 - p3.y) / 2) * h}px) translate(-50%, -50%)`;
      el.style.visibility = p3.z < 1 && Math.abs(p3.x) < 0.97 && Math.abs(p3.y) < 0.97 ? "visible" : "hidden";
    });
  };
  let moving = false;
  const tick = (now: number) => {
    raf = dead || !seen ? 0 : requestAnimationFrame(tick);
    if (dead) return;
    const ms = now - last, dt = Math.min(ms / 1000, 0.05); last = now;
    if (orbit) orbit.update(); else aim(dt);
    light(dt);
    if (dirty) { if (moving) tempo(ms); draw(); moving = true; } else moving = false;
  };
  const wake = () => { if (!raf && !dead && shown && seen) { last = performance.now(); moving = false; raf = requestAnimationFrame(tick); } };

  // picking an apartment on the model itself
  const ray = new THREE.Raycaster(), at = new THREE.Vector2(); let down: [number, number] | null = null;
  const hit = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); ray.setFromCamera(at.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), cam); const o = ray.intersectObjects(units.map((u) => u.mesh), false)[0]?.object; return units.find((u) => u.mesh === o)?.id ?? null; };
  const hover = (id: string | null) => { if (id !== v.hover) { canvas.style.cursor = id ? "pointer" : ""; on.hover(id); } };
  canvas.addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY]; });
  canvas.addEventListener("pointerup", (e) => { const d = down; down = null; if (!d || Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 6) return; const id = hit(e); if (id) on.pick(id); });
  canvas.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" && !down) hover(hit(e)); });
  canvas.addEventListener("pointerleave", () => hover(null));
  // a phone takes the graphics memory back now and then: the picture returns, and the model is built again
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); if (!dead) on.lost(); });

  const ro = new ResizeObserver(() => { size(); if (shown && !raf && !dead) draw(); });
  size(); ro.observe(box); aim(0, true); canvas.style.touchAction = "pan-y";
  // the shaders are built off the main thread where the browser can, so the page keeps scrolling
  gl.compileAsync(scene, cam).catch(() => {}).then(() => {
    if (dead) return;
    aim(0, true); draw(); shown = true;
    requestAnimationFrame(() => { if (!dead) { on.ready(); wake(); } });
  });

  return {
    set(n: View) {
      const was = v.explore; v = n; dirty = true;
      for (const u of units) { const hot = n.sel === u.id || n.hover === u.id; u.mesh.material.opacity = hot ? 0.8 : n.sel ? 0.18 : 0.5; }
      if (n.explore !== was) {
        canvas.style.touchAction = n.explore ? "none" : "pan-y";
        if (n.explore) { orbit = new OrbitControls(cam, canvas); Object.assign(orbit, { enableDamping: true, enablePan: false, minDistance: 60, maxDistance: 420, maxPolarAngle: 1.5 }); orbit.target.copy(look); orbit.addEventListener("change", () => { dirty = true; }); }
        else { orbit?.dispose(); orbit = null; canvas.style.touchAction = "pan-y"; }
      }
      wake();
    },
    seen(s: boolean) { seen = s; wake(); },
    dispose() {
      dead = true; cancelAnimationFrame(raf); ro.disconnect(); orbit?.dispose(); site.dispose();
      for (const u of units) { u.mesh.geometry.dispose(); u.mesh.material.dispose(); }
      gl.dispose(); gl.forceContextLoss(); canvas.remove();
    },
  };
}
