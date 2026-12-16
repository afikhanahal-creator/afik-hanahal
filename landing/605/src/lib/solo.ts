/** One building of the model on a round base, turning slowly. Plain three.js, so it shares the code the apartment picker loads anyway. */
import * as THREE from "three";
import { createSite, skyEnv } from "./model";

export const START = -0.9, LAP = 48; // radians, seconds for a full turn

export function mountSolo(canvas: HTMLCanvasElement, high: boolean) {
  const gl = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  gl.toneMapping = THREE.NeutralToneMapping;
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true;
  const scene = new THREE.Scene(), site = createSite({ detail: high ? "high" : "low", solo: true }), env = skyEnv(gl);
  scene.environment = env; scene.environmentIntensity = 0.3;
  const sun = new THREE.DirectionalLight("#fff0dc", 3);
  sun.position.set(-60, 85, 55); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.06;
  Object.assign(sun.shadow.camera, { left: -27, right: 27, top: 34, bottom: -27, near: 20, far: 220 });
  // the camera stays put and the model turns: the light is a child of the model, so its shadows are drawn once
  const table = new THREE.Group().add(site.group, sun, sun.target);
  scene.add(table, new THREE.HemisphereLight("#e4eefb", "#8f8c8a", 1.9));
  const cam = new THREE.PerspectiveCamera(22, 1, 10, 400);
  const render = (angle: number, tilt = 0) => {
    const el = 0.3 + tilt;
    cam.position.set(0, 13.5 + Math.sin(el) * 132, Math.cos(el) * 132); cam.lookAt(0, 13.5, 0);
    table.rotation.y = angle; gl.render(scene, cam);
  };
  return {
    render,
    size(w: number, h: number, dpr: number) { gl.setPixelRatio(dpr); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); },
    info: () => gl.info.render.triangles,
    dispose() { site.dispose(); env.dispose(); gl.dispose(); },
  };
}
