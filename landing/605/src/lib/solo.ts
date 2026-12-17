/** One building of the model on a square garden, turning slowly. Plain three.js, so it shares the code the apartment picker loads anyway. */
import * as THREE from "three";
import { createSite } from "./model";
import { context } from "./gl";

export const START = -0.9, LAP = 48; // radians, seconds for a full turn

/** Null when the browser gives no WebGL. */
export function mountSolo(canvas: HTMLCanvasElement, high: boolean) {
  const ctx = context(canvas);
  if (!ctx) return null;
  const gl = new THREE.WebGLRenderer({ canvas, context: ctx });
  gl.toneMapping = THREE.NeutralToneMapping;
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true;
  const scene = new THREE.Scene(), site = createSite({ detail: high ? "high" : "low", solo: true, sky: true });
  const sun = new THREE.DirectionalLight("#fff0dc", 3);
  sun.position.set(-60, 85, 55); sun.castShadow = true; sun.shadow.mapSize.setScalar(high ? 2048 : 1024); sun.shadow.bias = -0.0008; sun.shadow.normalBias = high ? 0.06 : 0.1;
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 36, bottom: -34, near: 20, far: 220 });
  // the camera stays put and the model turns: the light is a child of the model, so its shadows are drawn once
  const table = new THREE.Group().add(site.group, sun, sun.target);
  scene.add(table, new THREE.HemisphereLight("#e4eefb", "#8f8c8a", 1.9));
  const cam = new THREE.PerspectiveCamera(22, 1, 10, 500);
  const render = (angle: number, tilt = 0) => {
    const el = 0.3 + tilt;
    cam.position.set(0, 12 + Math.sin(el) * 164, Math.cos(el) * 164); cam.lookAt(0, 12, 0);
    table.rotation.y = angle; gl.render(scene, cam);
  };
  return {
    render,
    /** Builds the shaders off the main thread where the browser can. */
    warm: () => { cam.position.set(0, 60, 157); cam.lookAt(0, 12, 0); return gl.compileAsync(scene, cam).catch(() => {}); },
    size(w: number, h: number, dpr: number) { gl.setPixelRatio(dpr); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); },
    info: () => gl.info.render.triangles,
    dispose() { site.dispose(); gl.dispose(); gl.forceContextLoss(); },
  };
}
