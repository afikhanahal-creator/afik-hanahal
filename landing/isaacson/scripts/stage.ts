// Offline path: averages many passes with jittered sun / sky directions for soft shadows and ambient occlusion.
import * as THREE from "three";
import { createSite, skyEnv } from "../src/lib/tower";

const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const site = createSite();
scene.add(site.group);
const envs = [skyEnv(renderer), skyEnv(renderer, true)];
const mk = (s: number) => {
  const l = new THREE.DirectionalLight("#fff", 1);
  l.castShadow = true; l.shadow.mapSize.set(s, s);
  Object.assign(l.shadow.camera, { left: -330, right: 330, top: 330, bottom: -330, near: 1, far: 1200 });
  l.shadow.bias = -0.0006; l.shadow.normalBias = 0.06;
  scene.add(l, l.target); return l;
};
const sun = mk(4096), sky = mk(2048), amb = new THREE.AmbientLight("#fff", 0.2);
scene.add(amb);
const cam = new THREE.PerspectiveCamera(24, 1, 10, 2000);
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene().add(quad), qc = new THREE.Camera();
const vs = "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}";
const add = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: "varying vec2 v;uniform sampler2D t;void main(){gl_FragColor=min(texture2D(t,v),vec4(6.));}", uniforms: { t: { value: null } }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, transparent: true });
const out = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: `varying vec2 v;uniform sampler2D t;uniform float n,ex;
vec3 neutral(vec3 c){float s=.8-.04,d=.15;float x=min(c.r,min(c.g,c.b));float o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<s)return c;float k=1.-s;float np=1.-k*k/(p+k-s);c*=np/p;float g=1.-1./(d*(p-np)+1.);return mix(c,vec3(np),g);}
void main(){vec4 c=texture2D(t,v)/n;vec3 r=neutral(c.rgb/max(c.a,1e-4)*ex);r=mix(r*12.92,1.055*pow(max(r,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,r));gl_FragColor=vec4(r*c.a,c.a);}`, uniforms: { t: { value: null }, n: { value: 1 }, ex: { value: 1 } }, depthTest: false, blending: THREE.NoBlending });

let h = 1; const halton = (i: number, b: number) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
type Shot = { w: number; h: number; az: number; el: number; dist: number; ty: number; tx?: number; tz?: number; fov?: number; night?: number; blue?: number; n: number; q: number };
const place = (o: Shot) => {
  const t = new THREE.Vector3(o.tx ?? 0, o.ty, o.tz ?? 0), az = (o.az * Math.PI) / 180, el = (o.el * Math.PI) / 180;
  cam.fov = o.fov ?? 24; cam.aspect = o.w / o.h; cam.clearViewOffset();
  cam.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(o.dist).add(t); cam.lookAt(t); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
};
/** Where points of the model land in a frame of the same camera, in pixels: for drawing roads, labels and the plot's outline over a render. */
(window as any).project = (o: Shot, pts: [number, number, number][]) => { place(o); return pts.map(([x, y, z]) => { const v = new THREE.Vector3(x, y, z).project(cam); return [Math.round(((v.x + 1) / 2) * o.w * 10) / 10, Math.round(((1 - v.y) / 2) * o.h * 10) / 10]; }); };
(window as any).shot = async (o: Shot) => {
  const t = new THREE.Vector3(o.tx ?? 0, o.ty, o.tz ?? 0), az = (o.az * Math.PI) / 180, el = (o.el * Math.PI) / 180, night = o.night ?? 0, blue = o.blue ?? 0;
  renderer.setPixelRatio(1); renderer.setSize(o.w, o.h, false); renderer.setClearColor(0, 0);
  cam.fov = o.fov ?? 24; cam.aspect = o.w / o.h;
  cam.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(o.dist).add(t); cam.lookAt(t);
  site.setNight(night); scene.environment = envs[night > 0.5 ? 1 : 0]; scene.environmentIntensity = night > 0.5 ? 0.35 : 0.22;
  const a = new THREE.WebGLRenderTarget(o.w, o.h, { type: THREE.HalfFloatType, samples: 4 });
  const b = new THREE.WebGLRenderTarget(o.w, o.h, { type: THREE.FloatType, depthBuffer: false });
  renderer.setRenderTarget(b); renderer.clear();
  sun.color.set(blue ? "#b4d2c6" : night ? "#bfd3ca" : "#fff0dc"); sun.intensity = blue ? 0.8 : night ? 0.5 : 3.1;
  sky.color.set(blue ? "#93bfb1" : night ? "#93b3a7" : "#dbe9ea"); amb.color.set(blue ? "#8bb8a8" : night ? "#86a297" : "#eef2ef"); amb.intensity = blue ? 0.32 : night ? 0.2 : 0.42;
  for (let i = 0; i < o.n; i++) {
    h = i + 1;
    const sa = halton(h, 2) * 6.283, sr = Math.sqrt(halton(h, 3)) * 0.035;
    sun.position.set(0.86 + Math.cos(sa) * sr, 0.78 + Math.sin(sa) * sr, -0.3 + Math.cos(sa * 2) * sr).normalize().multiplyScalar(560);
    const z = 0.06 + 0.94 * halton(h, 5), p = halton(h, 7) * 6.283, r = Math.sqrt(1 - z * z);
    sky.position.set(r * Math.cos(p), z, r * Math.sin(p)).multiplyScalar(560); sky.intensity = blue ? 0.95 : night ? 0.6 : 1.75;
    cam.setViewOffset(o.w, o.h, halton(h, 2) - 0.5, halton(h, 3) - 0.5, o.w, o.h);
    renderer.autoClear = true; renderer.setRenderTarget(a); renderer.render(scene, cam);
    add.uniforms.t.value = a.texture; quad.material = add as any; renderer.autoClear = false; renderer.setRenderTarget(b); renderer.render(qs, qc);
  }
  renderer.setRenderTarget(null); renderer.autoClear = true;
  out.uniforms.t.value = b.texture; out.uniforms.n.value = o.n; out.uniforms.ex.value = blue ? 1.45   : night ? 1.5 : 1.06; quad.material = out as any; renderer.render(qs, qc);
  const blob: Blob = await new Promise((r) => renderer.domElement.toBlob((x) => r(x!), "image/webp", o.q));
  a.dispose(); b.dispose();
  const bytes = new Uint8Array(await blob.arrayBuffer()); let s = ""; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
};
(window as any).gpu = () => { const g = renderer.getContext(), x = g.getExtension("WEBGL_debug_renderer_info"); return [x && g.getParameter(x.UNMASKED_RENDERER_WEBGL), renderer.info.render.triangles]; };
