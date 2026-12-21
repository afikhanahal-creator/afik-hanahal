/**
 * Massing model of the planned Isaacson medical center, in metres: x = east, z = south, y = up.
 * Read from the architects' rendering (SHAPE Architects): a glass podium with a low wing toward Derech Ramatayim,
 * a tower of stacked glass volumes with planted terraces between them, about 20 floors. Indicative only, not a construction model.
 * The surroundings are laid out from the satellite view (Google Maps, measured with its scale bar; the middle of the plot = 0, 0):
 * Jabotinsky to the north with a car park and the pyramid-roofed leisure centre beyond it, Derech Ramatayim (Route 402) to the east
 * with farms and greenhouses across it, the senior residence and then the Azrieli (Margalit) mall to the west, Park HaKvasim and Be'er Isaacson to the south.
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
  const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 48), cone = new THREE.ConeGeometry(0.5, 1, 48);
  const pyr = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1, false, Math.PI / 4); // a four-sided roof over a 1 x 1 square
  const geos = { box, leaf, cyl, cone, pyr };
  const batches = new Map<string, { g: keyof typeof geos; m: keyof typeof mats; mx: THREE.Matrix4[]; c: THREE.Color[] }>();
  // the model's base, in metres from the middle of the plot: the mall to the north, the farms east of Derech Ramatayim, the park to the south
  const X0 = -250, X1 = 140, Z0 = -215, Z1 = 215;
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

  // ---- the ground, measured on the satellite view -----------------------------------------------------
  cube(X0, X1, Z0, Z1, -3, 0, "#e7e3db"); cube(X0, X1, Z0, Z1, -3.2, -2.6, "#2a3040"); // the model's base
  const pick = <T,>(a: readonly T[]) => a[(rand() * a.length) | 0];
  const carCols = ["#f4f4f2", "#f4f4f2", "#f4f4f2", "#dadcdf", "#c3c7cc", "#8f959c", "#3b4047", "#22262b", "#b9c6d2", "#7a2c2c", "#2f4a6b", "#5b6b52"];
  const car = (x: number, z: number, along: boolean) => {
    const l = 4.2 + rand() * 0.7, w = 1.8 + rand() * 0.15, h = 1.15 + rand() * 0.35, c = pick(carCols);
    put("box", "metal", [x, 0.25 + h / 2, z], along ? [l, h, w] : [w, h, l], c, (rand() - 0.5) * 0.06);
    put("box", "metal", [x, 0.25 + h + 0.28, z], along ? [l * 0.52, 0.56, w * 0.9] : [w * 0.9, 0.56, l * 0.52], "#262b31", (rand() - 0.5) * 0.06);
  };
  /** A car park: stalls in pairs of rows facing each other, with a tree island now and then and empty stalls here and there. */
  const lot = (x0: number, x1: number, z0: number, z1: number, rows: number[], fill: number, islands = true) => {
    cube(x0, x1, z0, z1, 0.02, 0.1, "#7d8188");
    for (const z of rows) {
      for (let x = x0 + 2; x < x1 - 2; x += 2.6) {
        if (islands && Math.abs(((x - x0) % 31) - 15) < 1.3) { cube(x - 1.3, x + 1.3, z - 5, z + 5, 0.1, 0.35, "#a8b58c"); tree(x, z, 5.5 + rand() * 3.5, 0.35); continue; }
        cube(x - 1.3, x - 1.2, z - 4.8, z + 4.8, 0.1, 0.11, "#f2f2ee");
        if (rand() < fill) car(x, z - 2.5, false);
        if (rand() < fill) car(x, z + 2.5, false);
      }
    }
  };
  const tree = (x: number, z: number, h = 7, y = 0) => {
    const kind = rand();
    if (kind < 0.14) { // a cypress
      put("box", "matte", [x, y + 0.8, z], [0.3, 1.6, 0.3], "#6e604f");
      for (let i = 0; i < 5; i++) { const r = h * (0.17 - i * 0.022); put("leaf", "leaf", [x, y + h * (0.3 + i * 0.15), z], [r, h * 0.2, r], pick(["#4f6e3d", "#56763f", "#476636"]), rand() * 3); }
      return;
    }
    const crown = kind < 0.55 ? 0.38 : kind < 0.85 ? 0.46 : 0.3, lean = (rand() - 0.5) * 0.25;
    put("box", "matte", [x, y + h * 0.3, z], [0.3 + h * 0.02, h * 0.6, 0.3 + h * 0.02], pick(["#80705f", "#75685a", "#8a7a67"]));
    const r = h * crown, n = 16 + ((rand() * 14) | 0), cols = kind < 0.55 ? ["#6d8f50", "#7d9e5c", "#5d7f45", "#93ad6a"] : kind < 0.85 ? ["#5f7d48", "#6a8a4c", "#4f6d3c"] : ["#8aa565", "#9cb574", "#7f9a5a"];
    for (let i = 0; i < n; i++) {
      const a = rand() * 6.28, d = Math.sqrt(rand()) * r * 0.75, sz = r * (0.26 + rand() * 0.26);
      put("leaf", "leaf", [x + Math.cos(a) * d + lean * h * 0.3, y + h * 0.76 + (rand() - 0.4) * r * 0.9, z + Math.sin(a) * d], [sz, sz * 0.85, sz], pick(cols), rand() * 3);
    }
  };
  const scatter = (x0: number, x1: number, z0: number, z1: number, n: number, h0: number, h1: number, keep = (_x: number, _z: number) => true) => {
    for (let i = 0; i < n; i++) { const x = x0 + rand() * (x1 - x0), z = z0 + rand() * (z1 - z0); if (keep(x, z)) tree(x, z, h0 + rand() * (h1 - h0)); }
  };
  const house = (x: number, z: number, w: number, d: number, h: number, roof: string, ry = 0) => {
    put("box", "matte", [x, h / 2, z], [w, h, d], pick(["#ece8e1", "#e6e0d5", "#efe9df"]), ry);
    put("box", "matte", [x, h + 0.9, z], [w + 0.6, 1.8, d + 0.6], roof, ry);
  };
  const block = (x0: number, x1: number, z0: number, z1: number, h: number, roof = "#cfc9bf", wall = "#ebe8e2") => {
    cube(x0, x1, z0, z1, 0, h, wall); cube(x0 - 0.35, x1 + 0.35, z0 - 0.35, z1 + 0.35, h, h + 0.9, roof);
    for (let f = 3.2; f < h - 1; f += 3.2) cube(x0 - 0.12, x1 + 0.12, z0 - 0.12, z1 + 0.12, f, f + 0.25, "#d9d4cb"); // floor lines
  };

  // Derech Ramatayim (Route 402): three lanes each way, a planted median, a bus bay by the plot
  cube(43, 75, Z0, Z1, 0.02, 0.09, "#666a72"); cube(57.6, 60.4, Z0, Z1, 0.09, 0.5, "#a9b78f");
  for (let z = Z0 + 4; z < Z1; z += 11 + rand() * 9) if (z < -56 || z > -28) tree(59, z, 5.5 + rand() * 2.5, 0.5);
  for (let z = Z0; z < Z1; z += 9) { if (z > -53 && z < -29) continue; for (const x of [48.3, 53, 64.8, 69.6]) cube(x - 0.13, x + 0.13, z, z + 4.2, 0.09, 0.11, "#f2f2ee"); }
  for (let i = 0; i < 34; i++) { const z = Z0 + rand() * (Z1 - Z0); if (z > -56 && z < -26) continue; car(pick([45.8, 50.6, 55.3, 62.5, 67.2, 72.2]), z, false); }
  cube(40.5, 43, Z0, Z1, 0.02, 0.22, "#d8d3c9"); cube(75, 79, Z0, Z1, 0.02, 0.22, "#d8d3c9");
  cube(41.2, 42.8, 33, 41, 0.22, 2.9, "#9fb3c2", "lit"); cube(40.9, 43.1, 32.6, 41.4, 2.9, 3.1, "#5d6670"); // the bus stop by the park
  // Jabotinsky: two lanes each way and a narrow island, meeting Derech Ramatayim at a T
  cube(X0, 43, -51, -31, 0.02, 0.09, "#666a72"); cube(X0, -22, -41.6, -40.4, 0.09, 0.35, "#b9c3a5");
  for (let x = X0; x < 40; x += 9) for (const z of [-46, -36]) cube(x, x + 4.2, z - 0.13, z + 0.13, 0.09, 0.11, "#f2f2ee");
  for (let i = 0; i < 16; i++) { const x = X0 + rand() * (40 - X0); car(x, pick([-48.5, -43.6, -38.4, -33.5]), true); }
  for (let z = -50; z < -32; z += 2.2) { cube(36, 41.5, z, z + 1, 0.09, 0.11, "#f2f2ee"); cube(z + 92, z + 93, -55.5, -51.2, 0.09, 0.11, "#f2f2ee"); }
  for (let x = 44; x < 74; x += 2.2) { cube(x, x + 1, -56, -52, 0.09, 0.11, "#f2f2ee"); cube(x, x + 1, -30, -26, 0.09, 0.11, "#f2f2ee"); }
  cube(X0, 40.5, -55, -51, 0.02, 0.22, "#d8d3c9"); cube(X0, 40.5, -31, -28.5, 0.02, 0.22, "#d8d3c9");
  cube(-21, -13, -30.6, -28.8, 0.22, 2.9, "#9fb3c2", "lit"); cube(-21.4, -12.6, -31, -28.4, 2.9, 3.1, "#5d6670"); // the bus stop on Jabotinsky
  // north of Jabotinsky, across the road: a car park, and the leisure centre with its white pyramid roof and tennis courts (measured on the satellite view)
  lot(-57, 40, -137, -56, [-128, -113, -98, -83, -68], 0.78);
  cube(-62, -57, -150, -55, 0.02, 0.12, "#7d8188"); cube(40, 43, -137, -56, 0.02, 0.22, "#d8d3c9");
  block(-38, 24, -210, -150, 6.5, "#dcd8cf", "#efece6");
  put("pyr", "matte", [-7, 6.5 + 9, -180], [56, 18, 56], "#f6f6f3", 0.2); // the pyramid roof
  cube(-38.4, 24.4, -150.6, -149.6, 0.2, 4.2, "#a9bccb", "lit"); // the restaurant fronts toward the car park
  block(24, 40, -178, -152, 5, "#e4e0d7"); cube(-20, 12, -150, -143, 4.2, 4.7, "#f1f2f3");
  cube(-84, -62, Z0, -172, 0.02, 0.12, "#b5604a"); for (const z of [-204, -188]) cube(-84, -62, z - 0.15, z + 0.15, 0.12, 0.14, "#f2f2ee"); cube(-73.2, -72.8, Z0, -172, 0.12, 0.14, "#f2f2ee"); // tennis courts
  cube(-60, -40, Z0, -190, 0.02, 0.1, "#9fb27b"); scatter(-60, -40, -213, -160, 8, 6, 10);
  // north-west: a car park, the small red-roof house, the high school with solar panels on its roofs
  lot(-108, -64, -122, -62, [-110, -92, -74], 0.7, false);
  house(-121, -86, 9, 17, 5.5, "#b75a3e", 0.04);
  block(-214, -178, -170, -128, 11, "#cfc9bf"); block(-176, -148, -160, -118, 9, "#d2ccc1"); block(-240, -218, -168, -132, 8, "#cfc9bf");
  for (let x = -212; x < -180; x += 3.6) put("box", "metal", [x, 12.4, -149], [3, 0.2, 36], "#2d3a52", 0);
  for (let x = -174; x < -150; x += 3.6) put("box", "metal", [x, 10.4, -139], [3, 0.2, 36], "#2d3a52", 0);
  scatter(-250, -112, -112, -58, 26, 6, 12); scatter(-146, -112, -200, -172, 8, 6, 10); scatter(-250, -150, -213, -176, 10, 7, 12);
  // west of the plot: the lane along it and a car park, then the Azrieli (Margalit) mall, a long block on Jabotinsky with solar panels over its roof
  cube(-57, -43, -28.5, 31, 0.02, 0.09, "#6f737a"); cube(-43, -41, -28.5, 31, 0.02, 0.22, "#d8d3c9");
  lot(-148, -60, -27, -6, [-17], 0.85, false);
  block(X0, -154, -27, 16, 14, "#d9d5cc", "#f0ede7");
  cube(-154.2, -153.6, -24, 13, 0.2, 6, "#a9bccb", "lit"); cube(X0, -154, -27.6, -27, 0.2, 5, "#a9bccb", "lit"); // the mall's glass fronts: toward the car park, and along Jabotinsky
  cube(-153.6, -146, -12, 2, 6, 6.6, "#f1f2f3"); for (const z of [-11, 1]) cube(-146.8, -146.2, z - 0.3, z + 0.3, 0.2, 6, "#f1f2f3"); // the entrance canopy
  for (let x = X0 + 4; x < -160; x += 3.4) for (const z of [-17, 4]) put("box", "metal", [x, 15.2, z], [2.8, 0.2, 15], "#2d3a52", 0); // solar panels
  cube(X0 + 6, -162, -7.5, -5.5, 14.9, 16.4, "#b9cbd6", "glass"); // the skylight along the mall's hall
  cube(X0, -150, 18, 30, 0.02, 0.09, "#6f737a"); cube(-156, -148, 30, Z1, 0.02, 0.09, "#6f737a"); // Nachlieli St. behind the mall, and the lane west of the residence
  // the senior residence ("עד 120"): seven-floor wings with tiled roofs around courtyards, a round tower at its south end
  const wing = (x0: number, x1: number, z0: number, z1: number, h = 24) => {
    block(x0, x1, z0, z1, h, "#b4553c", "#efe7d8");
    cube(x0 + 2.2, x1 - 2.2, z0 + 2.2, z1 - 2.2, h + 0.9, h + 1.3, "#cfc9bf"); // the flat middle of the roof inside the tiles
  };
  wing(-107, -84, -4, 58); wing(-146, -107, 8, 30, 21);
  wing(-142, -122, 58, 150); wing(-104, -84, 58, 150); wing(-122, -104, 58, 76, 21); wing(-122, -104, 132, 150, 21);
  cube(-122, -104, 76, 132, 0.02, 0.12, "#d9cfb8"); scatter(-121, -105, 80, 130, 9, 5, 9); // the courtyard
  for (let y = 0; y < 62; y += 3.1) { put("cyl", "matte", [-113, y + 1.4, 190], [30, 2.8, 30], "#a98a72"); put("cyl", "matte", [-113, y + 2.95, 190], [31.4, 0.3, 31.4], "#e3d6c3"); } // the round tower
  put("cyl", "matte", [-113, 63, 190], [18, 3, 18], "#8f7461");
  cube(-146, -84, 150, 174, 0.02, 0.08, "#b8c49b"); scatter(-146, -84, 152, 172, 10, 6, 11); scatter(-146, -108, 32, 56, 6, 6, 10);
  // further west: rows of houses with red tiled roofs
  for (const x of [-236, -212, -188, -166]) for (let z = 46; z < 208; z += 25) house(x + (rand() - 0.5), z + (rand() - 0.5) * 2, 15, 18, 6.2, pick(["#c4573d", "#bb5238", "#c96044"]), (rand() - 0.5) * 0.04);
  scatter(-250, -158, 36, 212, 22, 4, 8, (x, z) => { const k = [-236, -212, -188, -166].some((c) => Math.abs(x - c) < 9); return !k; });
  // south: Park HaKvasim, the dog garden, Be'er Isaacson's old well house, the playground, paths
  cube(-60, 40.5, 31, Z1, 0.02, 0.07, "#9fb27b");
  for (const [a, b, c, d] of [[-50, 38, 52, 55], [-14, -11, 31, Z1], [10, 13, 70, Z1], [-50, 13, 96, 99]] as const) cube(a, b, c, d, 0.07, 0.1, "#d6c7a6");
  cube(-40, -20, 36, 54, 0.07, 0.12, "#e2d3ad"); for (const [a, b, c, d] of [[-40.2, -19.8, 35.8, 36.2], [-40.2, -19.8, 53.8, 54.2], [-40.2, -39.8, 36, 54], [-20.2, -19.8, 36, 54]] as const) cube(a, b, c, d, 0, 1.4, "#8a8f94"); // the dog garden and its fence
  cube(6, 17, 60, 70, 0.07, 3.2, "#e7e2d8"); cube(5.4, 17.6, 59.4, 70.6, 3.2, 3.7, "#c8bfae"); cube(9, 14, 63, 67, 3.7, 6.5, "#d9d1c2"); // the well house
  cube(-30, -12, 162, 182, 0.07, 0.15, "#d9c9a3"); put("box", "matte", [-21, 2.2, 172], [9, 4.4, 7], "#2f5fa8"); put("box", "matte", [-21, 4.8, 172], [10, 0.4, 8], "#3c6db9"); // the playground's shade
  scatter(-58, 39, 32, 48, 26, 6, 12); scatter(-58, 39, 56, Z1 - 3, 70, 5, 13, (x, z) => !(x > -41 && x < -19 && z < 56) && !(x > 4 && x < 19 && z > 58 && z < 72) && !(x > -31 && x < -11 && z > 160 && z < 184));
  cube(-84, -60, 31, Z1, 0.02, 0.07, "#9fb27b"); scatter(-82, -62, 34, Z1 - 3, 18, 6, 12);
  // east of Derech Ramatayim: farmhouses, a kindergarten, greenhouses, net houses, an orchard
  house(96, -128, 16, 30, 6, "#b9b2a6", 0.02); block(108, 140, -146, -100, 7, "#c4b49c"); house(112, -76, 12, 10, 5, "#b75a3e", -0.05);
  house(118, 10, 11, 13, 5.5, "#b5593c", 0.06); house(98, 28, 9, 8, 4.5, "#bf6a4a", -0.08); house(110, -18, 7, 9, 4.6, "#c9a98c", 0.03);
  block(100, 124, 50, 66, 4.5, "#c45f45", "#f1ece2"); cube(100, 124, 66, 78, 0.02, 0.4, "#d9c9a3"); // the kindergarten and its yard
  for (const [x, z0, z1] of [[129, 40, 90], [134.6, 42, 88]] as const) { cube(x - 2.6, x + 2.6, z0, z1, 0, 2.6, "#eef1f2"); cube(x - 1.6, x + 1.6, z0, z1, 2.6, 3.6, "#f6f7f7"); } // greenhouses
  cube(126, 140, 92, 120, 0, 5.4, "#2f3538", "glass"); // the net house
  cube(79, X1, Z0, Z1, 0.02, 0.06, "#c9c09f");
  scatter(82, 138, -210, -150, 16, 6, 10); scatter(82, 100, -95, 40, 18, 6, 11); scatter(126, 140, -95, 40, 7, 5, 9);
  for (let z = 92; z < Z1 - 3; z += 6.5) for (let x = 84; x < 122; x += 5.5 + rand() * 1.2) tree(x + (rand() - 0.5), z + (rand() - 0.5), 3.4 + rand() * 1.4); // the orchard

  // ---- the plot: a podium, a wing toward the junction, the tower -------------------
  cube(-43, 40.5, -28.5, 31, 0.06, 0.3, "#e3dfd6"); // the plot, today the car park: about 5 dunams at the corner
  for (const [x, z, h] of [[-38, 26, 7], [-24, 27, 6], [-9, 26.5, 7.5], [9, 27, 6.5], [24, 26, 8], [35, 20, 6], [35, 4, 7], [36, -14, 6.5], [-38, -24, 6], [-20, -25, 7]] as const) tree(x, z, h, 0.3);
  shrubs(-40, 38, 19, 29, 0.3, 46);
  glassBox(-30, 14, -22, 18, 0.3, 3, 1.6); // the podium: entrance, lobby, outpatient clinics
  cube(-30.5, 14.5, -22.5, 18.5, 12.6, 13.2, "#f4f5f6");
  glassBox(10, 34, -18, 6, 4.4, 2, 1.6); // the low wing toward Derech Ramatayim
  cube(10, 34, -18, 6, 12.6, 13, "#f4f5f6"); shrubs(13, 32, -16, 4, 13, 46);
  for (const x of [16, 28]) cube(x - 0.4, x + 0.4, -15, 3, 0.3, 4.4, "#f4f5f6"); // columns under the wing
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
  return { group, setNight: (n: number) => { mats.lit.emissiveIntensity = n * 1.15; }, height: y + 4 };
}

/** Small gradient sky used for reflections by the offline renders (scripts/stage.ts). */
export function skyEnv(renderer: THREE.WebGLRenderer, night = false) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { a: { value: new THREE.Color(night ? "#10232b" : "#4f8cc9") }, b: { value: new THREE.Color(night ? "#3d5a60" : "#f4f7fa") }, c: { value: new THREE.Color(night ? "#0d171c" : "#a7a99a") } },
    vertexShader: "varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "varying vec3 p;uniform vec3 a,b,c;void main(){gl_FragColor=vec4(p.y>0.?mix(b,a,pow(p.y,.5)):c,1.);}",
  })));
  const g = new THREE.PMREMGenerator(renderer);
  const t = g.fromScene(s).texture;
  g.dispose();
  return t;
}
