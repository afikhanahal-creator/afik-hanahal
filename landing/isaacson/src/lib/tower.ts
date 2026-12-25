/**
 * Massing model of the planned Isaacson medical center, in metres: x = east, z = south, y = up; the middle of the plot = 0, 0.
 * The building is read from the architects' rendering, which looks from the north-east over the junction (the camera's last view here):
 * every glass volume of the tower stands on ONE footprint, its facades on one line (never a wider volume); only the terrace floors between
 * them step back. 20 floors: an open ground floor, 3 of the podium, a terrace floor, 9, a terrace floor, 5. The low wing floats on columns on
 * the Jabotinsky side (north) and runs west past the tower, with a garden on its roof. Indicative only, not a construction model.
 * The surroundings were measured on Google Maps' satellite view (2.02 px a metre, 2026-12-22). South of Jabotinsky, west of the plot: the
 * "Ad 120" senior residence, then the Azrieli (Margalit) mall. North of it, across the road: a car park, the Sportan country club and the
 * restaurants under and beside its white pyramid roof, tennis courts, and the Hadarim high school.
 * The places people know carry one colour each by their use (USE); everything else stays neutral, so they are read at a glance.
 */
import * as THREE from "three";

function rng(seed: number) {
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
}

export const FLOOR = 4.1;
/** One colour per use, all from the page's family: shop, home, sport, food, school. The labels over the model carry the same dots. */
export const USE = { shop: "#4a7d6c", home: "#bd7356", sport: "#9ccab8", food: "#dcb88c", school: "#d8cba4" };

export function createSite() {
  const rand = rng(1071);
  const group = new THREE.Group();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
  // evening light behind glass: bright under the ceiling, softer toward the floor of every pane
  const glow = new THREE.DataTexture(new Uint8Array(Array.from({ length: 16 }, (_, i) => { const v = Math.round(255 * (0.4 + 0.6 * (i / 15) ** 1.3)); return [v, v, v, 255]; }).flat()), 1, 16);
  glow.magFilter = glow.minFilter = THREE.LinearFilter; glow.colorSpace = THREE.NoColorSpace; glow.needsUpdate = true;
  const mats = {
    matte: new THREE.MeshStandardMaterial({ roughness: 0.9 }),
    glass: new THREE.MeshStandardMaterial({ roughness: 0.14, metalness: 0.12 }),
    soft: new THREE.MeshStandardMaterial({ roughness: 0.14, metalness: 0.12, emissive: "#ffcb8e", emissiveMap: glow, emissiveIntensity: 0 }),
    lit: new THREE.MeshStandardMaterial({ roughness: 0.14, metalness: 0.12, emissive: "#ffd09a", emissiveMap: glow, emissiveIntensity: 0 }),
    metal: new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.2 }),
    leaf: new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }),
  };
  const box = new THREE.BoxGeometry(1, 1, 1), leaf = new THREE.IcosahedronGeometry(1, 1);
  const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 48), cone = new THREE.ConeGeometry(0.5, 1, 48);
  const pyr = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1, false, Math.PI / 4); // a four-sided roof over a 1 x 1 square
  const geos = { box, leaf, cyl, cone, pyr };
  const batches = new Map<string, { g: keyof typeof geos; m: keyof typeof mats; mx: THREE.Matrix4[]; c: THREE.Color[] }>();
  // the model's base, in metres from the middle of the plot
  const X0 = -282, X1 = 140, Z0 = -244, Z1 = 262;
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
  const shrubs = (x0: number, x1: number, z0: number, z1: number, y: number, n: number, size = 1) => {
    for (let i = 0; i < n; i++) { const s = (0.6 + rand() * 0.9) * size; put("leaf", "leaf", [x0 + rand() * (x1 - x0), y + s * 0.5, z0 + rand() * (z1 - z0)], [s, s * 0.8, s], leafCols[(rand() * 4) | 0], rand() * 3); }
  };

  const WHITE = "#ffffff";
  /** Clean glass (the office, 2026-12-23): no dark pane by day or by night, every window lit in the evening. It still darkens a little from the sky at its top to the park at its foot, as it does in the rendering. */
  const glassAt = (y: number, side: number) => {
    const k = Math.min(1, Math.max(0, y / 84)), a = new THREE.Color("#a3c4c0"), b = new THREE.Color("#c4dee1"), c = new THREE.Color("#e6f3f6");
    const g = k < 0.5 ? a.lerp(b, k * 2) : b.lerp(c, k * 2 - 1);
    return "#" + g.multiplyScalar((0.97 + rand() * 0.06) * (side ? 1.1 : 1)).getHexString();
  };
  /** A curtain wall on four sides: single panes between slim fins, a fine line at every floor, a white frame round each face. */
  const glassBox = (x0: number, x1: number, z0: number, z1: number, y0: number, floors: number, fin = 1.45) => {
    const y1 = y0 + floors * FLOOR;
    cube(x0 + 0.45, x1 - 0.45, z0 + 0.45, z1 - 0.45, y0 + 0.1, y1 - 0.1, "#86a19b");
    const face = (a: number, b: number, at: number, alongX: boolean, o: number) => {
      const n = Math.max(2, Math.round((b - a) / fin)), w = (b - a) / n;
      for (let i = 0; i < n; i++) for (let f = 0; f < floors; f++) {
        const u = a + w * (i + 0.5), y = y0 + (f + 0.5) * FLOOR, m = rand() < 0.62 ? "lit" : "soft", c = glassAt(y, alongX ? 0 : 1);
        if (alongX) put("box", m, [u, y, at - o * 0.3], [w, FLOOR, 0.12], c); else put("box", m, [at - o * 0.3, y, u], [0.12, FLOOR, w], c);
      }
      for (let i = 1; i < n; i++) { const u = a + w * i; if (alongX) put("box", "metal", [u, (y0 + y1) / 2, at - o * 0.05], [0.11, y1 - y0, 0.42], WHITE); else put("box", "metal", [at - o * 0.05, (y0 + y1) / 2, u], [0.42, y1 - y0, 0.11], WHITE); }
      for (let f = 1; f < floors; f++) { const y = y0 + f * FLOOR; if (alongX) put("box", "metal", [(a + b) / 2, y, at - o * 0.14], [b - a, 0.17, 0.26], "#dfe5e4"); else put("box", "metal", [at - o * 0.14, y, (a + b) / 2], [0.26, 0.17, b - a], "#dfe5e4"); }
    };
    face(x0, x1, z0, true, -1); face(x0, x1, z1, true, 1); face(z0, z1, x0, false, -1); face(z0, z1, x1, false, 1);
    for (const y of [y0, y1]) cube(x0 - 0.18, x1 + 0.18, z0 - 0.18, z1 + 0.18, y - (y === y0 ? 0.12 : 0.42), y + (y === y0 ? 0.42 : 0.12), WHITE, "metal"); // the frame: below, above and at the corners
    for (const x of [x0, x1]) for (const z of [z0, z1]) cube(x - 0.24, x + 0.24, z - 0.24, z + 0.24, y0, y1, WHITE, "metal");
    return y1;
  };
  /** A terrace floor: clear glass set back on every side, columns at its edge, planting and a glass rail along the outside. */
  const terrace = (x0: number, x1: number, z0: number, z1: number, y: number, inset: number, green: number) => {
    cube(x0 + inset, x1 - inset, z0 + inset, z1 - inset, y, y + FLOOR, "#b9d2cf", "lit");
    for (let u = x0 + inset; u <= x1 - inset + 0.1; u += (x1 - x0 - inset * 2) / 6) for (const z of [z0 + inset, z1 - inset]) cube(u - 0.09, u + 0.09, z - 0.09, z + 0.09, y, y + FLOOR, "#a9bcb7", "metal");
    for (let u = z0 + inset; u <= z1 - inset + 0.1; u += (z1 - z0 - inset * 2) / 5) for (const x of [x0 + inset, x1 - inset]) cube(x - 0.09, x + 0.09, u - 0.09, u + 0.09, y, y + FLOOR, "#a9bcb7", "metal");
    for (const x of [x0 + 1.5, (x0 + x1) / 2, x1 - 1.5]) for (const z of [z0 + 1.5, z1 - 1.5]) put("cyl", "metal", [x, y + FLOOR / 2, z], [0.7, FLOOR, 0.7], "#dfe4e2");
    if (green) for (const [a, b, c, d] of [[x0, x1, z0, z0 + 0.9], [x0, x1, z1 - 0.9, z1], [x0, x0 + 0.9, z0, z1], [x1 - 0.9, x1, z0, z1]] as const) { cube(a + 0.25, b - 0.25, c + 0.25, d - 0.25, y, y + 0.5, "#d8ddd8"); const n = Math.round(((b - a) + (d - c)) * green); shrubs(a + 0.4, b - 0.4, c + 0.4, d - 0.4, y + 0.4, n, 0.55); }
    for (const [a, b, c, d] of [[x0, x1, z0, z0 + 0.06], [x0, x1, z1 - 0.06, z1], [x0, x0 + 0.06, z0, z1], [x1 - 0.06, x1, z0, z1]] as const) cube(a, b, c, d, y, y + 1.05, "#c9dad9", "glass"); // the rail
    return y + FLOOR;
  };

  // ---- the ground, measured on the satellite view -----------------------------------------------------
  cube(X0, X1, Z0, Z1, -3, 0, "#e9e6de"); cube(X0, X1, Z0, Z1, -3.2, -2.6, "#1d352d"); // the model's base
  const pick = <T,>(a: readonly T[]) => a[(rand() * a.length) | 0];
  const carCols = ["#f4f4f2", "#f4f4f2", "#f4f4f2", "#dadcdf", "#c3c7cc", "#8f959c", "#3b4047", "#22262b", "#c6cdc9", "#a9afab", "#5f6a65", "#5b6b52"];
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
  for (let i = 0; i < 40; i++) { const z = Z0 + rand() * (Z1 - Z0); if (z > -56 && z < -26) continue; car(pick([45.8, 50.6, 55.3, 62.5, 67.2, 72.2]), z, false); }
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
  // ---- north of Jabotinsky, across the road ----
  lot(-58, 33, -104, -56, [-96, -80, -64], 0.8); lot(-95, -61, -92, -56, [-83, -66], 0.7, false);
  cube(33, 43, -138, -56, 0.02, 0.22, "#d8d3c9");
  // Sportan: the club's hall under a white pyramid roof set at 45 degrees, its tent hall behind it on the lawn, the tennis courts beside it
  const turnQ = Math.PI / 4;
  put("box", "matte", [-19, 3, -146], [42, 6, 42], "#eef4f0", turnQ); put("box", "matte", [-19, 6.3, -146], [43.4, 0.8, 43.4], USE.sport, turnQ);
  put("pyr", "matte", [-19, 14.6, -146], [40, 16, 40], "#ffffff", turnQ); put("pyr", "matte", [-19, 7.6, -146], [42.8, 1.8, 42.8], USE.sport, turnQ);
  cube(-54, 32, Z0, -166, 0.02, 0.08, "#a9bd86"); put("cyl", "matte", [-16, 0.12, -178], [20, 0.12, 20], "#e2ddd1");
  put("box", "matte", [-11, 2.4, -204], [34, 4.8, 28], "#eef4f0", 0.18); put("box", "matte", [-11, 5, -204], [35.4, 0.7, 29.4], USE.sport, 0.18); put("pyr", "matte", [-11, 10.8, -204], [30, 11, 25], "#ffffff", 0.18);
  for (let z = -236; z < -168; z += 5.4) for (const x of [11, 16.5, 22]) { put("box", "matte", [x, 1.3, z], [0.12, 2.6, 0.12], "#d8d3c9"); put("box", "matte", [x, 2.6, z], [3.6, 0.16, 3.6], "#ffffff"); } // sunshades on the lawn
  cube(-83, -59, Z0 + 2, -120, 0.02, 0.12, USE.sport);
  for (const z of [-226, -196, -166, -136]) { cube(-78, -64, z - 12, z + 12, 0.12, 0.15, "#7db5a1"); for (const x of [-78, -71, -64]) cube(x - 0.12, x + 0.12, z - 12, z + 12, 0.15, 0.17, "#ffffff"); for (const d of [-12, 0, 12]) cube(-78, -64, z + d - 0.12, z + d + 0.12, 0.15, 0.17, "#ffffff"); }
  // the restaurants: the round terrace in front of the pyramid and the low wings on both its sides
  put("cyl", "matte", [-19, 1.7, -122], [44, 3.4, 44], "#f3ece0"); put("cyl", "matte", [-19, 3.6, -122], [45.4, 0.7, 45.4], USE.food); put("cyl", "lit", [-19, 1.7, -122], [44.4, 2.4, 44.4], "#ffffff");
  block(4, 24, -154, -118, 4.6, USE.food, "#f3ece0"); block(-57, -42, -139, -118, 4.4, USE.food, "#f3ece0"); cube(4.5, 23.5, -118.2, -117.4, 0.4, 3.8, "#ffffff", "lit"); cube(-56.5, -42.5, -118.2, -117.4, 0.4, 3.6, "#ffffff", "lit");
  // the Hadarim high school: wide low wings around a hall with a glass pyramid, a wing toward the club, the sports hall to the west
  block(-185, -160, -140, -96, 8, USE.school, "#f4eedd"); block(-160, -134, -132, -92, 9.6, USE.school, "#f4eedd"); block(-134, -110, -140, -98, 8, USE.school, "#f4eedd"); block(-110, -94, -127, -99, 6.6, USE.school, "#f4eedd"); block(-104, -90, -169, -146, 5.6, USE.school, "#f4eedd");
  put("pyr", "metal", [-147, 13.4, -113], [17, 6, 17], "#ffffff");
  block(-256, -214, -138, -107, 9, USE.school, "#f4eedd"); for (let x = -252; x < -216; x += 6) cube(x, x + 3, -137, -108, 9.9, 10.7, "#efe2bd");
  cube(-190, -88, -234, -179, 0.02, 0.1, "#dccfb4"); // the open field behind the school
  cube(-277, -267, Z0, -51, 0.02, 0.09, "#6f737a"); // Shvil HaTichon
  house(-227, -203, 18, 13, 4.6, "#cfc3b4", 0.02); house(-245, -178, 12, 10, 4.4, "#cfc3b4");
  scatter(-262, -112, -88, -58, 34, 6, 12); scatter(-262, -196, -238, -150, 18, 6, 11); scatter(-86, -84, -236, -120, 9, 7, 10); scatter(-108, -88, -142, -100, 4, 5, 8); scatter(-52, 30, -240, -226, 9, 5, 9); scatter(26, 32, -224, -160, 7, 5, 9);
  // ---- south of Jabotinsky, west of the plot ----
  cube(-57, -43, -28.5, 31, 0.02, 0.09, "#6f737a"); cube(-43, -41, -28.5, 31, 0.02, 0.22, "#d8d3c9");
  lot(-126, -60, -27, -3, [-15], 0.85, false);
  // the Azrieli (Margalit) mall: one long block on Jabotinsky, a light roof with plant on it and a glass strip over the hall
  block(-277, -132, -24, 20, 14, USE.shop, "#e4efe9"); cube(-274, -135, -21, 17, 14.9, 15.1, "#6d9b8b");
  cube(-277.2, -131.8, -24.7, -24, 0.3, 5.2, "#ffffff", "lit"); cube(-132, -131.3, -20, 16, 0.3, 6, "#ffffff", "lit");
  cube(-131.4, -124.5, -11, 5, 6, 6.6, "#ffffff"); for (const z of [-10, 4]) cube(-125.2, -124.6, z - 0.3, z + 0.3, 0.2, 6, "#ffffff"); // the entrance canopy
  cube(-228, -190, -7, 5, 15, 17.2, "#d4e8e0", "glass");
  for (let i = 0; i < 34; i++) { const x = -270 + rand() * 132, z = pick([-16, -13, 9, 13]) + rand() * 2, w = 2.5 + rand() * 5; if (x > -232 && x < -188 && Math.abs(z) < 9) continue; put("box", "matte", [x, 16, z], [w, 1.8, 2.4], pick(["#f4f5f3", "#e6eae7", "#d5dcd8"])); }
  cube(X0, -131, 26, 38, 0.02, 0.09, "#6f737a"); cube(-143, -131, 38, Z1, 0.02, 0.09, "#6f737a"); // Nachlieli and Tvas streets
  // the senior residence ("Ad 120"): four seven-floor arms meeting in the middle, tiled edges around flat roofs
  const wing = (x0: number, x1: number, z0: number, z1: number, h = 24) => {
    block(x0, x1, z0, z1, h, USE.home, "#f3e8dc");
    cube(x0 + 2.4, x1 - 2.4, z0 + 2.4, z1 - 2.4, h + 0.9, h + 1.3, "#dcb9a5"); // the flat middle of the roof inside the tiles
    for (let f = 1.2; f < h - 2; f += 3.2) cube(x0 - 0.2, x1 + 0.2, z0 - 0.2, z1 + 0.2, f, f + 1.15, "#a9b3ac");
  };
  wing(-127, -106, 12, 58); wing(-96, -75, 0, 52); wing(-117, -83, 50, 86, 27); wing(-125, -107, 84, 134); wing(-96, -75, 84, 134); wing(-108, -95, 122, 134, 18);
  cube(-107, -96, 86, 122, 0.02, 0.12, "#e2d7bf"); scatter(-106, -97, 88, 120, 5, 5, 8);
  cube(-130, -60, 134, Z1, 0.02, 0.08, "#b8c49b"); scatter(-128, -64, 138, 156, 10, 6, 11); scatter(-74, -62, 36, 134, 14, 6, 11);
  for (const [cx, cz] of [[-97, 177], [-95, 238]] as const) { // the two round towers south of it
    for (let y = 0; y < 62; y += 3.1) { put("cyl", "matte", [cx, y + 1.4, cz], [31, 2.8, 31], "#cfcabf"); put("cyl", "matte", [cx, y + 2.95, cz], [33, 0.3, 33], "#f4f2ec"); }
    put("cyl", "matte", [cx, 63.4, cz], [19, 3.4, 19], "#dedad0");
  }
  // further west: rows of houses, neutral on purpose so the known places stand out
  for (const x of [-268, -219, -197, -175, -154]) for (const z of [50, 74, 98, 122, 160, 184, 208, 232]) house(x + (rand() - 0.5), z + (rand() - 0.5), 16, 19, 6.2, pick(["#d3c4b6", "#cdbdae", "#d8cbbe"]), (rand() - 0.5) * 0.04);
  scatter(-258, -232, 42, 256, 26, 4, 8); scatter(-282, -146, 136, 147, 12, 4, 8);
  // south: Park HaKvasim, the dog garden, Be'er Isaacson's old well house, the playground, paths
  cube(-60, 40.5, 31, Z1, 0.02, 0.07, "#a9bd86");
  for (const [a, b, c, d] of [[-50, 38, 52, 55], [-14, -11, 31, Z1], [10, 13, 70, Z1], [-50, 13, 96, 99]] as const) cube(a, b, c, d, 0.07, 0.1, "#d6c7a6");
  cube(-40, -20, 36, 54, 0.07, 0.12, "#e2d3ad"); for (const [a, b, c, d] of [[-40.2, -19.8, 35.8, 36.2], [-40.2, -19.8, 53.8, 54.2], [-40.2, -39.8, 36, 54], [-20.2, -19.8, 36, 54]] as const) cube(a, b, c, d, 0, 1.4, "#8a8f94"); // the dog garden and its fence
  cube(6, 17, 60, 70, 0.07, 3.2, "#e7e2d8"); cube(5.4, 17.6, 59.4, 70.6, 3.2, 3.7, "#c8bfae"); cube(9, 14, 63, 67, 3.7, 6.5, "#d9d1c2"); // the well house
  cube(-30, -12, 162, 182, 0.07, 0.15, "#d9c9a3"); put("box", "matte", [-21, 2.2, 172], [9, 4.4, 7], "#3c7f6c"); put("box", "matte", [-21, 4.8, 172], [10, 0.4, 8], "#5fa98f"); // the playground's shade
  scatter(-58, 39, 32, 48, 26, 6, 12); scatter(-58, 39, 56, Z1 - 3, 84, 5, 13, (x, z) => !(x > -41 && x < -19 && z < 56) && !(x > 4 && x < 19 && z > 58 && z < 72) && !(x > -31 && x < -11 && z > 160 && z < 184));
  cube(-75, -60, 31, 134, 0.02, 0.07, "#a9bd86");
  // east of Derech Ramatayim: farmhouses, a kindergarten, greenhouses, net houses, an orchard
  house(96, -128, 16, 30, 6, "#b9b2a6", 0.02); block(108, 140, -146, -100, 7, "#c4b49c"); house(112, -76, 12, 10, 5, "#d3c4b6", -0.05);
  house(118, 10, 11, 13, 5.5, "#cdbdae", 0.06); house(98, 28, 9, 8, 4.5, "#d8cbbe", -0.08); house(110, -18, 7, 9, 4.6, "#d3c4b6", 0.03);
  block(100, 124, 50, 66, 4.5, "#d3c4b6", "#f1ece2"); cube(100, 124, 66, 78, 0.02, 0.4, "#d9c9a3"); // the kindergarten and its yard
  for (const [x, z0, z1] of [[129, 40, 90], [134.6, 42, 88]] as const) { cube(x - 2.6, x + 2.6, z0, z1, 0, 2.6, "#eef1f2"); cube(x - 1.6, x + 1.6, z0, z1, 2.6, 3.6, "#f6f7f7"); } // greenhouses
  cube(126, 140, 92, 120, 0, 5.4, "#2f3538", "glass"); // the net house
  cube(79, X1, Z0, Z1, 0.02, 0.06, "#c9c09f");
  scatter(82, 138, -240, -150, 22, 6, 10); scatter(82, 100, -95, 40, 18, 6, 11); scatter(126, 140, -95, 40, 7, 5, 9);
  for (let z = 92; z < Z1 - 3; z += 7) for (let x = 84; x < 122; x += 5.5 + rand() * 1.2) tree(x + (rand() - 0.5), z + (rand() - 0.5), 3.4 + rand() * 1.4); // the orchard

  // ---- the plot: an open ground floor, the podium, the low wing over the plaza, the tower ----------------
  cube(-43, 40.5, -28.5, 31, 0.06, 0.3, "#e3dfd6"); // the plot, today the car park: about 5 dunams at the corner
  for (const [x, z, h] of [[-38, 26, 7], [-24, 27, 6], [-9, 26.5, 7.5], [9, 27, 6.5], [24, 26, 8], [35, 20, 6], [35, 4, 7], [27, 12, 6], [-39.5, 6, 7]] as const) tree(x, z, h, 0.3);
  shrubs(-40, 38, 20, 29, 0.3, 46);
  // the plaza toward the junction: paving in bands, long planters, benches, a few young trees
  for (let x = 8; x < 40; x += 4) cube(x, x + 0.22, -28, 18, 0.3, 0.33, "#cfcabd");
  for (let z = -26; z < 18; z += 4) cube(6.5, 40, z, z + 0.22, 0.3, 0.33, "#cfcabd");
  for (const [x0, x1, z0, z1] of [[13, 23, -24, -21.5], [28, 37, -14, -11.5], [13, 22, -6, -3.5], [28, 37, -26, -23.5]] as const) {
    cube(x0, x1, z0, z1, 0.3, 0.85, "#e9e7e0"); cube(x0 + 0.25, x1 - 0.25, z0 + 0.25, z1 - 0.25, 0.85, 0.95, "#6f8a52"); shrubs(x0 + 0.5, x1 - 0.5, z0 + 0.5, z1 - 0.5, 0.9, 16); tree((x0 + x1) / 2, (z0 + z1) / 2, 5.6, 0.8);
    cube(x0, x1, z1 + 0.5, z1 + 1.05, 0.3, 0.78, "#a98a67");
  }
  const T = { x0: -27, x1: 5, z0: -13, z1: 15 }, G = 5.6; // the one footprint of the tower, and the height of the open ground floor
  cube(T.x0 - 1, T.x1 - 2.6, T.z0 + 2.6, T.z1 - 2.6, 0.3, G, "#a3bfba", "lit"); // the lobby, set back behind the columns
  for (let x = T.x0 - 3; x <= T.x1 - 0.4; x += 6.9) for (const z of [T.z0 + 0.7, T.z1 - 0.7]) cube(x - 0.42, x + 0.42, z - 0.42, z + 0.42, 0.3, G, WHITE);
  for (let z = T.z0 + 0.7; z <= T.z1; z += 6.65) cube(T.x1 - 1.12, T.x1 - 0.28, z - 0.42, z + 0.42, 0.3, G, WHITE);
  let y = glassBox(T.x0 - 4, T.x1, T.z0, T.z1, G, 3); // the podium: flush with the tower on the east and the north
  // the low wing: two floors over the plaza, columns under it, a garden on it
  const W = { x0: -34.5, x1: -0.4, z0: -27, z1: T.z0 };
  const roof = glassBox(W.x0, W.x1, W.z0, W.z1 + 0.4, G, 2, 1.6);
  for (let x = W.x0 + 1.4; x <= W.x1; x += 6.2) for (const z of [W.z0 + 1.3, W.z0 + 8]) cube(x - 0.4, x + 0.4, z - 0.4, z + 0.4, 0.3, G, WHITE);
  cube(W.x0 + 1.5, W.x1 - 9, W.z0 + 8.2, W.z1, 0.3, G, "#a3bfba", "lit"); // the clinics' own entrance, under the wing
  cube(W.x0 + 0.5, W.x1 - 0.5, W.z0 + 0.5, W.z1, roof, roof + 0.3, "#7d9a5c"); cube(W.x0 + 3, W.x1 - 3, W.z1 - 4.4, W.z1 - 2.2, roof + 0.3, roof + 0.36, "#ddd6c6");
  for (const [a, b, c, d] of [[W.x0, W.x1, W.z0 - 0.1, W.z0 + 0.35], [W.x0 - 0.1, W.x0 + 0.35, W.z0, W.z1], [W.x1 - 0.35, W.x1 + 0.1, W.z0, W.z1]] as const) cube(a, b, c, d, roof, roof + 0.75, WHITE, "metal");
  shrubs(W.x0 + 1.4, W.x1 - 1.4, W.z0 + 1.4, W.z1 - 5, roof + 0.3, 95, 0.7); for (const x of [-30, -23.5, -15, -7]) tree(x, W.z0 + 5 + (x % 3), 3.6, roof + 0.3);
  const podium = y;
  y = terrace(T.x0, T.x1, T.z0, T.z1, y, 3.2, 1.6);
  y = glassBox(T.x0, T.x1, T.z0, T.z1, y, 9);
  y = terrace(T.x0, T.x1, T.z0, T.z1, y, 3.2, 0);
  y = glassBox(T.x0, T.x1, T.z0, T.z1, y, 5);
  glassBox(T.x0 - 4, T.x0 - 0.3, -3, 13, podium, 14, 1.6); // the slim stair and lift volume behind, a little lower than the roof
  for (const [a, b, c, d] of [[T.x0, T.x1, T.z0, T.z0 + 0.4], [T.x0, T.x1, T.z1 - 0.4, T.z1], [T.x0, T.x0 + 0.4, T.z0, T.z1], [T.x1 - 0.4, T.x1, T.z0, T.z1]] as const) cube(a, b, c, d, y, y + 1.1, WHITE, "metal"); // the parapet
  cube(T.x0 + 0.4, T.x1 - 0.4, T.z0 + 0.4, T.z1 - 0.4, y, y + 0.2, "#cfd3cf"); cube(-20, -3, -5, 8, y, y + 2.8, "#d3d8d5"); for (const x of [-17, -12.5, -8]) put("cyl", "metal", [x, y + 3.1, 1.5], [2.6, 0.7, 2.6], "#aeb6b2"); // plant, set back so the street never sees it

  for (const b of batches.values()) {
    const im = new THREE.InstancedMesh(geos[b.g], mats[b.m], b.mx.length);
    b.mx.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, b.c[i]); });
    im.castShadow = im.receiveShadow = true;
    group.add(im);
  }
  return { group, setNight: (n: number) => { mats.lit.emissiveIntensity = n * 1; mats.soft.emissiveIntensity = n * 0.8; }, height: y + 4 };
}

/** Small gradient sky used for reflections by the offline renders (scripts/stage.ts). */
export function skyEnv(renderer: THREE.WebGLRenderer, night = false) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { a: { value: new THREE.Color(night ? "#12281f" : "#86b0b4") }, b: { value: new THREE.Color(night ? "#4a665b" : "#f6f8f5") }, c: { value: new THREE.Color(night ? "#0f1a16" : "#a7a99a") } },
    vertexShader: "varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "varying vec3 p;uniform vec3 a,b,c;void main(){gl_FragColor=vec4(p.y>0.?mix(b,a,pow(p.y,.5)):c,1.);}",
  })));
  const g = new THREE.PMREMGenerator(renderer);
  const t = g.fromScene(s).texture;
  g.dispose();
  return t;
}
