/**
 * Massing model of the planned Isaacson medical center, in metres: x = east, z = south, y = up.
 * Read from the architects' rendering (SHAPE Architects): a glass podium with a low wing toward Derech Ramatayim,
 * a tower of stacked glass volumes with planted terraces between them, about 20 floors. Indicative only, not a construction model.
 * The surroundings are drawn as a quiet white model: Jabotinsky to the north, Derech Ramatayim to the east, the park to the south.
 */
import * as THREE from "three";

function rng(seed: number) {
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
}

export const FLOOR = 4.1;

export function createSite() {
  const rand = rng(1071);
  const group = new THREE.Group();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
  const mats = {
    matte: new THREE.MeshStandardMaterial({ roughness: 0.9 }),
    glass: new THREE.MeshStandardMaterial({ color: "#8fa6b8", roughness: 0.06, metalness: 0.55 }),
    lit: new THREE.MeshStandardMaterial({ color: "#9aabba", roughness: 0.1, metalness: 0.4, emissive: "#ffd6a0", emissiveIntensity: 0 }),
    metal: new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.2 }),
    leaf: new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }),
  };
  const box = new THREE.BoxGeometry(1, 1, 1), leaf = new THREE.IcosahedronGeometry(1, 1);
  const geos = { box, leaf };
  const batches = new Map<string, { g: keyof typeof geos; m: keyof typeof mats; mx: THREE.Matrix4[]; c: THREE.Color[] }>();
  const R = 86; // half the model's base: the plot and what touches it
  const put = (g: keyof typeof geos, m: keyof typeof mats, p: [number, number, number], s: [number, number, number], color = "#ffffff", ry = 0) => {
    if (Math.abs(p[0]) > R || Math.abs(p[2]) > R) return;
    const k = g + m;
    if (!batches.has(k)) batches.set(k, { g, m, mx: [], c: [] });
    const b = batches.get(k)!;
    q.setFromEuler(e.set(0, ry, 0));
    b.mx.push(m4.compose(new THREE.Vector3(...p), q, new THREE.Vector3(...s)).clone());
    b.c.push(col.set(color).clone());
  };
  const cube = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, color: string, m: keyof typeof mats = "matte") => {
    x0 = Math.max(x0, -R); x1 = Math.min(x1, R); z0 = Math.max(z0, -R); z1 = Math.min(z1, R);
    if (x1 <= x0 || z1 <= z0) return;
    put("box", m, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [x1 - x0, y1 - y0, z1 - z0], color);
  };
  const leafCols = ["#6d8f50", "#7d9e5c", "#5d7f45", "#93ad6a"];
  const tree = (x: number, z: number, h = 7, y = 0) => {
    put("box", "matte", [x, y + h * 0.3, z], [0.35, h * 0.6, 0.35], "#80705f");
    const r = h * 0.38;
    for (let i = 0; i < 26; i++) {
      const a = rand() * 6.28, d = Math.sqrt(rand()) * r * 0.75, s = r * (0.28 + rand() * 0.24);
      put("leaf", "leaf", [x + Math.cos(a) * d, y + h * 0.78 + (rand() - 0.4) * r * 0.9, z + Math.sin(a) * d], [s, s * 0.85, s], leafCols[(rand() * 4) | 0], rand() * 3);
    }
  };
  const shrubs = (x0: number, x1: number, z0: number, z1: number, y: number, n: number) => {
    for (let i = 0; i < n; i++) { const s = 0.6 + rand() * 0.9; put("leaf", "leaf", [x0 + rand() * (x1 - x0), y + s * 0.5, z0 + rand() * (z1 - z0)], [s, s * 0.8, s], leafCols[(rand() * 4) | 0], rand() * 3); }
  };

  /** A glass volume: floor slabs as white bands, vertical aluminium fins every 1.5 m, the glass set back behind them. */
  const glassBox = (x0: number, x1: number, z0: number, z1: number, y0: number, floors: number, fin = 1.5) => {
    const y1 = y0 + floors * FLOOR;
    cube(x0 + 0.3, x1 - 0.3, z0 + 0.3, z1 - 0.3, y0, y1, "#ffffff", "lit");
    for (let f = 0; f <= floors; f++) cube(x0, x1, z0, z1, y0 + f * FLOOR - 0.22, y0 + f * FLOOR + 0.22, "#f4f5f6");
    const fins = (a: number, b: number, at: number, alongX: boolean, out: number) => {
      const n = Math.max(2, Math.round((b - a) / fin));
      for (let i = 1; i < n; i++) {
        const u = a + ((b - a) * i) / n;
        if (alongX) put("box", "metal", [u, (y0 + y1) / 2, at + out * 0.18], [0.1, y1 - y0, 0.42], "#e9ecef");
        else put("box", "metal", [at + out * 0.18, (y0 + y1) / 2, u], [0.42, y1 - y0, 0.1], "#e9ecef");
      }
    };
    fins(x0, x1, z0, true, -1); fins(x0, x1, z1, true, 1); fins(z0, z1, x0, false, -1); fins(z0, z1, x1, false, 1);
    return y1;
  };
  /** A planted terrace floor between two glass volumes. */
  const terrace = (x0: number, x1: number, z0: number, z1: number, y: number, inset: number) => {
    cube(x0, x1, z0, z1, y - 0.5, y, "#f4f5f6");
    cube(x0 + inset, x1 - inset, z0 + inset, z1 - inset, y, y + FLOOR, "#ffffff", "lit");
    put("box", "matte", [(x0 + x1) / 2, y + 1.05, z0 + 0.1], [x1 - x0, 1.1, 0.06], "#dfe6ea");
    shrubs(x0 + 0.8, x1 - 0.8, z0 + 0.8, z0 + inset - 0.4, y, 22); shrubs(x0 + 0.8, x0 + inset - 0.4, z0 + 1, z1 - 1, y, 14);
    return y + FLOOR;
  };

  // ---- the ground -------------------------------------------------------------
  cube(-R, R, -R, R, -3, 0, "#e4e0d8"); cube(-R, R, -R, R, -3.2, -2.6, "#2a3040"); // the model's base
  // the park to the south and south-west, with Be'er Isaacson in it
  cube(-150, 70, 40, 200, 0.01, 0.06, "#9db07a");
  for (let i = 0; i < 70; i++) { const x = -140 + rand() * 200, z = 48 + rand() * 140; if (Math.hypot(x + 20, z - 90) > 14) tree(x, z, 6 + rand() * 5); }
  cube(-26, -14, 84, 96, 0.06, 3.4, "#e7e2d8"); cube(-26.6, -13.4, 83.4, 96.6, 3.4, 3.9, "#cfc8bb"); // the old well house
  // roads: Jabotinsky (east-west, north of the plot) and Derech Ramatayim (north-south, east of it), with their islands and lines
  cube(-260, 260, -62, -34, 0.02, 0.08, "#70747c"); cube(-260, 260, -48.6, -47.4, 0.08, 0.3, "#b9c3a5");
  cube(58, 104, -260, 260, 0.03, 0.09, "#70747c"); cube(80, 82, -260, -64, 0.09, 0.4, "#b9c3a5"); cube(80, 82, -32, 260, 0.09, 0.4, "#b9c3a5");
  for (let x = -250; x < 250; x += 9) { if (x > 54 && x < 106) continue; cube(x, x + 4, -41.2, -40.8, 0.08, 0.1, "#f2f2ee"); cube(x, x + 4, -55.2, -54.8, 0.08, 0.1, "#f2f2ee"); }
  for (let z = -250; z < 250; z += 9) { if (z > -66 && z < -30) continue; for (const x of [69, 92]) cube(x - 0.2, x + 0.2, z, z + 4, 0.09, 0.11, "#f2f2ee"); }
  for (let z = -250; z < 250; z += 14) { tree(107 + rand() * 2, z, 6 + rand() * 2); tree(55 - rand() * 2, z + 7, 6 + rand() * 2); }
  for (let x = -250; x < 250; x += 15) { if (x > 50 && x < 110) continue; tree(x, -31 + rand(), 6 + rand() * 2); tree(x + 7, -65 - rand(), 6 + rand() * 2); }

  // ---- the neighbours, as a quiet white model ---------------------------------
  const block = (x0: number, x1: number, z0: number, z1: number, h: number, roof = "#c9b9ab") => { cube(x0, x1, z0, z1, 0, h, "#ebe8e2"); cube(x0 - 0.4, x1 + 0.4, z0 - 0.4, z1 + 0.4, h, h + 1.2, roof); };
  block(-92, -72, -24, 30, 22); block(-72, -48, 8, 28, 22); block(-92, -62, 30, 70, 18); // the residential building west of the plot
  block(-240, -100, -28, 8, 14, "#d4d1cb"); // the mall along Jabotinsky
  block(-120, -40, -150, -76, 16, "#d4d1cb"); block(-30, 40, -140, -80, 10, "#d4d1cb"); block(-10, 40, -200, -150, 7);
  for (let i = 0; i < 10; i++) block(-205 + (i % 5) * 24, -190 + (i % 5) * 24, 40 + ((i / 5) | 0) * 26, 56 + ((i / 5) | 0) * 26, 9, "#c4927b");
  block(120, 160, -150, -110, 18); block(126, 150, -90, -40, 12); block(122, 170, 30, 70, 9, "#c4927b"); block(128, 160, 100, 150, 30);
  block(-30, -10, -240, -210, 62); block(-2, 18, -236, -206, 66); block(40, 58, -232, -214, 50); // the towers north of the junction

  // ---- the plot: a podium, a wing toward the junction, the tower -------------------
  cube(-40, 54, -30, 40, 0.06, 0.3, "#e3dfd6"); // the plaza
  for (const [x, z] of [[-34, 34], [-20, 36], [-6, 36], [8, 36], [22, 36], [36, 34], [48, 24], [48, 6]] as const) tree(x, z, 6.5);
  shrubs(-38, 52, 26, 38, 0.3, 60);
  glassBox(-30, 14, -22, 18, 0.3, 3, 1.6); // the podium: entrance, lobby, outpatient clinics
  cube(-30.5, 14.5, -22.5, 18.5, 12.6, 13.2, "#f4f5f6");
  glassBox(10, 46, -18, 6, 4.4, 2, 1.6); // the low wing toward Derech Ramatayim
  cube(10, 46, -18, 6, 12.6, 13, "#f4f5f6"); shrubs(14, 44, -16, 4, 13, 70);
  for (const x of [14, 26, 38]) cube(x - 0.4, x + 0.4, -15, 3, 0.3, 4.4, "#f4f5f6"); // columns under the wing
  let y = 13.2;
  y = glassBox(-22, 4, -16, 10, y, 6);
  y = terrace(-24, 6, -18, 12, y, 2.4);
  y = glassBox(-30, 8, -20, 12, y, 5); // the middle volume reaches out west
  y = terrace(-26, 6, -19, 11, y, 2.6);
  y = glassBox(-20, 6, -17, 11, y, 6);
  cube(-20.4, 6.4, -17.4, 11.4, y, y + 0.6, "#f4f5f6"); cube(-12, 0, -9, 3, y + 0.6, y + 4, "#d7dbdf"); // the roof and its plant room

  for (const b of batches.values()) {
    const im = new THREE.InstancedMesh(geos[b.g], mats[b.m], b.mx.length);
    b.mx.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, b.c[i]); });
    im.castShadow = im.receiveShadow = true;
    group.add(im);
  }
  return { group, setNight: (n: number) => { mats.lit.emissiveIntensity = n * 0.9; }, height: y + 4 };
}

/** Small gradient sky used for reflections by the offline renders (scripts/stage.ts). */
export function skyEnv(renderer: THREE.WebGLRenderer, night = false) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { a: { value: new THREE.Color(night ? "#1c2b5e" : "#4f8cc9") }, b: { value: new THREE.Color(night ? "#46598f" : "#f4f7fa") }, c: { value: new THREE.Color(night ? "#141a33" : "#a7a99a") } },
    vertexShader: "varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "varying vec3 p;uniform vec3 a,b,c;void main(){gl_FragColor=vec4(p.y>0.?mix(b,a,pow(p.y,.5)):c,1.);}",
  })));
  const g = new THREE.PMREMGenerator(renderer);
  const t = g.fromScene(s).texture;
  g.dispose();
  return t;
}
