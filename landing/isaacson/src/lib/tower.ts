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
  // the model's base, in metres from the middle of the plot: the mall to the west, Derech Ramatayim to the east, Jabotinsky to the north, the park to the south
  const X0 = -190, X1 = 128, Z0 = -112, Z1 = 118;
  const put = (g: keyof typeof geos, m: keyof typeof mats, p: [number, number, number], s: [number, number, number], color = "#ffffff", ry = 0) => {
    if (p[0] < X0 || p[0] > X1 || p[2] < Z0 || p[2] > Z1) return;
    const k = g + m;
    if (!batches.has(k)) batches.set(k, { g, m, mx: [], c: [] });
    const b = batches.get(k)!;
    q.setFromEuler(e.set(0, ry, 0));
    b.mx.push(m4.compose(new THREE.Vector3(...p), q, new THREE.Vector3(...s)).clone());
    b.c.push(col.set(color).clone());
  };
  const cube = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, color: string, m: keyof typeof mats = "matte") => {
    x0 = Math.max(x0, X0); x1 = Math.min(x1, X1); z0 = Math.max(z0, Z0); z1 = Math.min(z1, Z1);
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

  // ---- the ground, laid out from the satellite view (Google Maps): 1 px of the screenshot ≈ 0.45 m -------------
  cube(X0, X1, Z0, Z1, -3, 0, "#e4e0d8"); cube(X0, X1, Z0, Z1, -3.2, -2.6, "#2a3040"); // the model's base
  const carCols = ["#f3f3f1", "#f3f3f1", "#d9dbde", "#9aa0a6", "#3a3f46", "#1f2328", "#b8c4cf", "#7d2b2b", "#2f4a6b"];
  const car = (x: number, z: number, along: boolean) => { const c = carCols[(rand() * carCols.length) | 0]; put("box", "metal", [x, 0.75, z], along ? [4.4, 1.2, 1.8] : [1.8, 1.2, 4.4], c); put("box", "metal", [x, 1.55, z], along ? [2.4, 0.6, 1.6] : [1.6, 0.6, 2.4], "#2b3138"); };
  // Derech Ramatayim (Route 402): three lanes each way and a planted median, east of the plot
  cube(66, 104, Z0, Z1, 0.02, 0.09, "#6c7078"); cube(83.5, 86.5, Z0, Z1, 0.09, 0.45, "#a9b78f");
  for (let z = Z0; z < Z1; z += 9) { for (const x of [72, 78, 92, 98]) cube(x - 0.15, x + 0.15, z, z + 4, 0.09, 0.11, "#f2f2ee"); }
  for (let z = Z0 + 6; z < Z1; z += 16) tree(85, z, 6.5);
  for (let i = 0; i < 26; i++) { const lane = [69, 75, 81, 89, 95, 101][(rand() * 6) | 0], z = Z0 + rand() * (Z1 - Z0); if (z > -64 && z < -30) continue; car(lane, z, false); }
  cube(104, X1, Z0, Z1, 0.02, 0.2, "#d9d5cc"); for (let z = Z0 + 4; z < Z1; z += 13) tree(109, z, 7);
  // Jabotinsky: two lanes each way, north of the plot, across Derech Ramatayim
  cube(X0, X1, -64, -34, 0.02, 0.09, "#6c7078"); cube(X0, 66, -49.6, -48.4, 0.09, 0.3, "#a9b78f");
  for (let x = X0; x < X1; x += 9) { if (x > 62 && x < 106) continue; for (const z of [-56.5, -41.5]) cube(x, x + 4, z - 0.15, z + 0.15, 0.09, 0.11, "#f2f2ee"); }
  for (let i = 0; i < 18; i++) { const z = [-60, -53, -45, -38][(rand() * 4) | 0], x = X0 + rand() * (X1 - X0); if (x > 62 && x < 106) continue; car(x, z, true); }
  for (let x = X0 + 6; x < 62; x += 14) tree(x, -31.5, 6.5);
  // the junction's crossings
  for (const [a, b, c, d] of [[60, 66, -64, -34], [104, 110, -64, -34]] as const) for (let z = c + 1; z < d; z += 2.2) cube(a, b, z, z + 1, 0.09, 0.11, "#f2f2ee");
  // the mall (Azrieli Hod HaSharon, "Margalit") along Jabotinsky, west of the plot, and its parking in front
  cube(X0, -166, -30, 8, 0, 13, "#e9e6e0"); cube(X0, -166, -30, 8, 13, 14.2, "#d4d1cb"); cube(-182, -174, -22, 0, 14.2, 16.5, "#c7c3bb");
  cube(X0, -166, -32, -30, 0, 4.5, "#bfc9cf", "lit"); // the shop fronts
  cube(-166, -48, -31, -4, 0.02, 0.12, "#82868d"); // the mall's car park between it and the plot
  for (let x = -160; x < -52; x += 2.7) for (const z of [-26, -10]) if (rand() > 0.18) car(x, z, false);
  for (let x = -160; x < -52; x += 22) tree(x, -18, 6);
  // the plot today is the public car park: the building stands on it, the rest is its plaza
  // the residential building south-west of the plot (cross-shaped, about 8 floors)
  const block = (x0: number, x1: number, z0: number, z1: number, h: number, roof = "#c9b9ab") => { cube(x0, x1, z0, z1, 0, h, "#ebe8e2"); cube(x0 - 0.4, x1 + 0.4, z0 - 0.4, z1 + 0.4, h, h + 1.2, roof); };
  block(-124, -84, -2, Z1, 26, "#c9a493"); block(-150, -60, 40, 62, 26, "#c9a493"); block(-146, -124, 0, 22, 22, "#c9a493");
  // the street of houses with red roofs west of it
  cube(X0, -150, 8, 14, 0.02, 0.09, "#7a7e86");
  for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) block(-186 + j * 10, -179 + j * 10, 20 + i * 13, 30 + i * 13, 7, "#c06a4c");
  // Park HaKvasim and Be'er Isaacson, south of the plot
  cube(-84, 66, 31, Z1, 0.02, 0.07, "#9db07a");
  for (let i = 0; i < 60; i++) { const x = -80 + rand() * 142, z = 36 + rand() * 80; if (Math.hypot(x - 15, z - 68) > 10) tree(x, z, 6 + rand() * 5); }
  cube(10, 20, 64, 72, 0.07, 3, "#e7e2d8"); cube(9.4, 20.6, 63.4, 72.6, 3, 3.5, "#cfc8bb"); // the old well
  // north of Jabotinsky: the Hadarim school and its sports center, a car park, the shops by the junction
  block(-170, -84, -112, -74, 12, "#d4d1cb"); block(X0, -172, -112, -82, 15, "#e1ded8");
  cube(-66, 50, -110, -72, 0.02, 0.12, "#82868d"); for (let x = -60; x < 46; x += 2.7) for (const z of [-102, -84]) if (rand() > 0.3) car(x, z, false);
  block(-66, 62, Z0, -112, 16, "#d4d1cb");
  block(112, X1, -112, -70, 18); block(112, X1, -20, 30, 12); block(112, X1, 60, Z1, 22);

  // ---- the plot: a podium, a wing toward the junction, the tower -------------------
  cube(-43, 62, -32, 31, 0.06, 0.3, "#e3dfd6"); // the plot: about 4 dunams at the corner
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
