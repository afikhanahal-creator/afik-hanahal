/**
 * Procedural massing model of plot 605 (5 buildings), in metres.
 * x = east, z = south, y = up. Built from the typical / 6th / 7th floor plans in the
 * project presentation, so it is indicative only, not a construction model.
 * Framework-free: used by the live unit picker and by scripts/render (offline frames).
 */
import * as THREE from "three";

export type Dir = "NE" | "SE" | "SW" | "NW";
type Rect = [number, number, number, number]; // u0,u1,v0,v1

export const BUILDINGS = [
  { id: 1, x: -20, z: -26, ox: -1, oz: -1 },
  { id: 2, x: -20, z: 26, ox: -1, oz: 1 },
  { id: 3, x: 19, z: 28, ox: 1, oz: 1 },
  { id: 4, x: 19, z: -28, ox: 1, oz: -1 },
  { id: 5, x: 19, z: 0, ox: -1, oz: 1 },
] as const;

export const FLOOR_H = 3.2;
export const floorY = (f: number) => (f === 0 ? 0 : 5.3 + (f - 1) * FLOOR_H);

/** Volume of one apartment: a quadrant of one floor. */
export function unitBox(buildingId: number, floor: number, dir: Dir) {
  const b = BUILDINGS.find((x) => x.id === buildingId)!;
  const sx = dir.endsWith("E") ? 1 : -1;
  const sz = dir.startsWith("S") ? 1 : -1;
  const ex = floor >= 6 && sx === b.ox ? 5.15 : 11.15;
  const ez = floor >= 6 && sz === b.oz ? 7.15 : 10.7;
  const size = new THREE.Vector3(ex - 0.2, FLOOR_H - 0.1, ez - 0.2);
  return {
    size,
    center: new THREE.Vector3(b.x + sx * (0.2 + size.x / 2), floorY(floor) + FLOOR_H / 2 + 0.1, b.z + sz * (0.2 + size.z / 2)),
    out: new THREE.Vector3(sx, 0, sz).normalize(),
  };
}

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const C = {
  wall: "#dfe0e6", band: "#fbfbfd", deck: "#a98f79", slab: "#70757f", rail: "#2a2d36", shutter: "#33363f",
  roof: "#b9bcc4", louvre: "#7b7f89", asphalt: "#5a5f6b", pave: "#c3b3ab", stone: "#d8d5d1", grass: "#7f9c58",
  bike: "#4f86bd", line: "#f4f5f7",
};

/** The sky the windows reflect, written straight into the shader. A reflection texture (PMREM) costs up to several seconds of set-up on a slow graphics card. */
const GLSL_SKY = `uniform float uNight;
vec3 skyAt(float y){ vec3 a=mix(vec3(.1144,.3095,.6308),vec3(.0116,.0242,.1119),uNight), b=mix(vec3(.8880,.9216,.9560),vec3(.0612,.1003,.2747),uNight); return mix(b,a,sqrt(max(y,0.))); }
vec3 groundAt(){ return mix(vec3(.3231,.3515,.2747),vec3(.0070,.0103,.0331),uNight); }
void main() {`;
const GLSL_LIGHT = `{ vec3 rw=inverseTransformDirection(reflect(-geometryViewDir,normal),viewMatrix), nw=inverseTransformDirection(normal,viewMatrix);
vec3 soft=mix(groundAt(),skyAt(.45),.5+.5*rw.y), clear=mix(groundAt(),skyAt(rw.y),smoothstep(-.06,.06,rw.y));
radiance+=mix(clear,soft,smoothstep(.1,.7,material.roughness))*.3; iblIrradiance+=mix(groundAt(),skyAt(.45),.5+.5*nw.y)*.3*PI; }
#include <lights_fragment_end>`;

export function createSite(opts: { detail?: "high" | "low"; solo?: boolean; sky?: boolean } = {}) {
  const high = opts.detail !== "low";
  const rand = rng(605);
  const group = new THREE.Group();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const col = new THREE.Color();

  const mats = {
    matte: new THREE.MeshStandardMaterial({ roughness: 0.92 }),
    glass: new THREE.MeshStandardMaterial({ color: "#71809a", roughness: 0.14, metalness: 0.3 }),
    lit: new THREE.MeshStandardMaterial({ color: "#8f97a8", roughness: 0.2, metalness: 0.2, emissive: "#ffc477", emissiveIntensity: 0 }),
    lamp: new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#ffdca0", emissiveIntensity: 0 }),
    leaf: new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }),
  };
  const uNight = { value: 0 };
  const skied = (m: THREE.MeshStandardMaterial) => {
    if (opts.sky) { m.onBeforeCompile = (s) => { s.uniforms.uNight = uNight; s.fragmentShader = s.fragmentShader.replace("void main() {", GLSL_SKY).replace("#include <lights_fragment_end>", GLSL_LIGHT); }; m.customProgramCacheKey = () => "sky"; }
    return m;
  };
  Object.values(mats).forEach(skied);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const railGeo = railPanel(high ? 7 : 5);
  const leafGeo = new THREE.IcosahedronGeometry(1, high ? 1 : 0);
  const geos = { box, rail: railGeo, leaf: leafGeo };
  const batches = new Map<string, { g: keyof typeof geos; m: keyof typeof mats; mx: THREE.Matrix4[]; c: THREE.Color[] }>();

  function put(g: keyof typeof geos, m: keyof typeof mats, p: [number, number, number], s: [number, number, number], color = "#ffffff", ry = 0) {
    const k = g + m;
    if (!batches.has(k)) batches.set(k, { g, m, mx: [], c: [] });
    const b = batches.get(k)!;
    q.setFromEuler(e.set(0, ry, 0));
    b.mx.push(m4.compose(new THREE.Vector3(...p), q, new THREE.Vector3(...s)).clone());
    b.c.push(col.set(color).clone());
  }
  const leafCols = ["#5f8046", "#6f9150", "#4e7040", "#86a35c"];
  function blob(x: number, y: number, z: number, r: number, cols = leafCols, n = high ? 14 : 4) {
    for (let i = 0; i < n; i++) {
      const a = rand() * 6.28, d = Math.sqrt(rand()) * r * 0.75;
      const s = r * (high ? 0.24 + rand() * 0.24 : 0.38 + rand() * 0.3);
      put("leaf", "leaf", [x + Math.cos(a) * d, y + (rand() - 0.4) * r * 0.9, z + Math.sin(a) * d], [s, s * 0.85, s], cols[Math.floor(rand() * cols.length)], rand() * 3);
    }
  }
  function tree(x: number, z: number, h = 5.5, cols = leafCols) {
    put("box", "matte", [x, h * 0.3, z], [0.28, h * 0.6, 0.28], "#7a6656");
    blob(x, h * 0.78, z, h * 0.36, cols, high ? 60 : 10);
  }

  // ---- buildings -----------------------------------------------------------
  const full: Rect[] = [
    [-10, 7.5, -8.5, 8.5], [7.5, 10.5, 0.5, 5.2], [7.5, 10.5, -10.3, -4.6], [1, 7.5, -10.3, -8.5],
    [3.6, 7, 8.5, 9.6], [-11, -10, 3.6, 9.2], [-10, -7.4, 8.5, 10.2], [-11, -10, -9.3, -3.4], [-9.3, -3, -10.3, -8.5],
  ];
  const six: Rect[] = [[-10, 5, -8.5, 7], [-11, -10, 3.6, 9.2], [-10, -7.4, 7, 10.2], [-11, -10, -9.3, -3.4], [-9.3, -3, -10.3, -8.5]];
  const seven: Rect[] = [[-10, 2.4, -8.5, 5], [-11, -10, -1, 5], [-9.3, -3, -10.3, -8.5]];
  const eight: Rect[] = [[-10, 0.4, -8.5, 3.2]];
  const rectsAt = (f: number) => (f <= 5 ? full : f === 6 ? six : f === 7 ? seven : f === 8 ? eight : []);
  const inside = (rs: Rect[], u: number, v: number) => rs.some((r) => u > r[0] && u < r[1] && v > r[2] && v < r[3]);
  // balconies: rect + the side that touches the wall
  const balconies: { r: Rect; open: ("u+" | "u-" | "v+" | "v-")[]; max: number }[] = [
    { r: [-7.2, -2.1, 8.5, 11], open: ["v+", "u+", "u-"], max: 6 },
    { r: [-1.7, 3.4, 8.5, 11], open: ["v+", "u+", "u-"], max: 5 },
    { r: [7.5, 11.2, -4.4, 0.3], open: ["u+"], max: 5 },
    { r: [-2.8, 0.8, -11, -8.5], open: ["v-"], max: 6 },
  ];

  // solo: one building alone, in the middle of a round base
  for (const b of opts.solo ? [{ ...BUILDINGS[2], x: 0, z: 0 }] : BUILDINGS) {
    const X = (u: number) => b.x + b.ox * u, Z = (v: number) => b.z + b.oz * v;
    const bx = (r: Rect, y0: number, y1: number, color: string, grow = 0, m: keyof typeof mats = "matte") =>
      put("box", m, [X((r[0] + r[1]) / 2), (y0 + y1) / 2, Z((r[2] + r[3]) / 2)], [r[1] - r[0] + grow * 2, y1 - y0, r[3] - r[2] + grow * 2], color);

    // walk the exposed perimeter of a set of rects
    const perimeter = (rs: Rect[], step: number, cb: (u: number, v: number, nu: number, nv: number, len: number, i: number) => void) => {
      for (const r of rs) {
        const sides: [number, number, number, number, number, number][] = [
          [r[1], 1, 0, r[2], r[3], 0], [r[0], -1, 0, r[2], r[3], 0], [r[3], 0, 1, r[0], r[1], 1], [r[2], 0, -1, r[0], r[1], 1],
        ];
        for (const [p, nu, nv, a, z, ax] of sides) {
          const n = Math.max(1, Math.round((z - a) / step)), len = (z - a) / n;
          for (let i = 0; i < n; i++) {
            const t = a + len * (i + 0.5);
            const u = ax ? t : p, v = ax ? p : t;
            if (!inside(rs, u + nu * 0.3, v + nv * 0.3)) cb(u, v, nu, nv, len, i);
          }
        }
      }
    };

    for (let f = 0; f <= 8; f++) {
      const rs = rectsAt(f), y = floorY(f), top = floorY(f + 1);
      for (const r of rs) {
        bx(r, y, top, f === 8 ? C.band : C.wall);
        bx(r, top - 0.32, top + 0.12, C.band, 0.07);
      }
      // windows, aligned vertically because the type depends on the position only
      perimeter(rs, 2.15, (u, v, nu, nv) => {
        const onBalcony = balconies.some((k) => f >= 1 && f <= k.max && u + nu * 0.4 > k.r[0] && u + nu * 0.4 < k.r[1] && v + nv * 0.4 > k.r[2] && v + nv * 0.4 < k.r[3]);
        const terrace = f >= 6 && inside(rectsAt(f - 1), u + nu * 0.5, v + nv * 0.5);
        const h = Math.abs(Math.sin(u * 12.9 + v * 78.2) * 43758.5) % 1;
        let w = 1.35, hh = 2.35, cy = y + 1.45;
        if (onBalcony || terrace) { w = 1.95; hh = 2.35; cy = y + 1.35; }
        else if (nu < 0 && Math.abs(v) < 3.4 && f > 0 && f < 8) {
          if (v > 0 && v < 2.4) { put("box", "matte", [X(u + nu * 0.03), (y + top) / 2, Z(v)], [0.12, top - y, 1.5], C.louvre); if (high) for (let k = 0; k < 9; k++) put("box", "matte", [X(u + nu * 0.09), y + 0.2 + k * 0.35, Z(v)], [0.08, 0.1, 1.5], C.shutter); return; }
          w = 0.7; hh = 0.8; cy = y + 1.9;
        } else if (h < 0.2) return;
        else if (h < 0.42) { w = 0.65; hh = 0.75; cy = y + 1.9; }
        else if (h < 0.74) w = 0.6;
        else w = 1.2;
        if (f === 0) cy = y + 1.75;
        const lit = rand() < 0.42;
        const sx = nu ? 0.1 : w, sz = nu ? w : 0.1;
        put("box", lit ? "lit" : "glass", [X(u + nu * 0.02), cy, Z(v + nv * 0.02)], [sx, hh, sz], lit ? ["#ffffff", "#f3ece4", "#dfe3ea"][Math.floor(rand() * 3)] : "#ffffff");
        if (hh > 1) put("box", "matte", [X(u + nu * 0.05), cy + hh / 2 + 0.12, Z(v + nv * 0.05)], [nu ? 0.12 : w + 0.06, 0.3, nu ? w + 0.06 : 0.12], C.shutter);
        if (high && w > 1.3) put("box", "matte", [X(u + nu * 0.08), cy, Z(v + nv * 0.08)], [0.06, hh, 0.06], C.shutter);
      });
      // terraces on top of this floor, where the next floor steps back
      if (f >= 5 && f < 8) {
        const up = rectsAt(f + 1);
        for (const r of rs) bx(r, top + 0.12, top + 0.17, C.deck, -0.12);
        perimeter(rs, 1, (u, v, nu, nv, len) => {
          if (inside(up, u - nu * 0.4, v - nv * 0.4)) return;
          put("rail", "matte", [X(u - nu * 0.1), top + 0.15, Z(v - nv * 0.1)], [len, 1, 1], C.rail, nu ? Math.PI / 2 : 0);
          if (rand() < 0.3) blob(X(u - nu * 0.5), top + 0.55, Z(v - nv * 0.5), 0.5 + rand() * 0.4, leafCols, high ? 7 : 2);
        });
      }
    }
    // roof
    const ry = floorY(9);
    bx([-10.08, 1.7, -8.58, 4.4], ry - 0.2, ry + 0.9, C.band);
    bx([-9.8, 1.4, -8.3, 4.1], ry + 0.9, ry + 0.94, C.roof);
    bx([-7.5, -3.5, -4, 0], ry + 0.9, ry + 2.3, C.band);

    for (const k of balconies) {
      for (let f = 1; f <= k.max; f++) {
        const y = floorY(f), r = k.r;
        bx(r, y - 0.28, y + 0.05, C.slab);
        bx(r, y + 0.05, y + 0.08, C.deck, -0.08);
        for (const s of k.open) {
          const isU = s[0] === "u", p = isU ? (s === "u+" ? r[1] - 0.06 : r[0] + 0.06) : s === "v+" ? r[3] - 0.06 : r[2] + 0.06;
          const a = isU ? r[2] : r[0], z = isU ? r[3] : r[1], n = Math.round(z - a), len = (z - a) / n;
          for (let i = 0; i < n; i++) {
            const t = a + len * (i + 0.5);
            put("rail", "matte", [X(isU ? p : t), y + 0.05, Z(isU ? t : p)], [len, 1, 1], C.rail, isU ? Math.PI / 2 : 0);
            if (rand() < 0.3) blob(X(isU ? p - Math.sign(p) * 0.4 : t), y + 0.5, Z(isU ? t : p - Math.sign(p) * 0.4), 0.4 + rand() * 0.45, leafCols, high ? 7 : 2);
          }
        }
      }
    }
    // pergolas
    const perg = (u0: number, u1: number, v0: number, v1: number, y: number) => {
      const n = 9;
      for (let i = 0; i < n; i++) bx([u0, u1, v0 + ((v1 - v0) * i) / n, v0 + ((v1 - v0) * i) / n + 0.12], y, y + 0.12, C.rail);
      for (const u of [u0, u1 - 0.12]) bx([u, u + 0.12, v0, v1], y - 0.12, y, C.rail);
      for (const u of [u0, u1 - 0.12]) bx([u, u + 0.12, v1 - 0.12, v1], y - 2.7, y, C.rail);
    };
    perg(-4.5, 0.5, 7, 8.4, floorY(6) + 2.85);
    perg(-5, 0, 5, 6.9, floorY(7) + 2.85);
    perg(5, 7.3, -4, 2, floorY(6) + 2.85);
    perg(2.4, 4.8, -5, -0.5, floorY(7) + 2.85);
    // private gardens
    for (let i = 0; i < 26; i++) {
      const s = Math.floor(rand() * 2), t = rand() * 24 - 12;
      blob(X(s ? 13.2 : t), 0.7, Z(s ? t : 13), 0.7 + rand() * 0.5, leafCols, high ? 8 : 3);
    }
  }

  const scenery = () => {
  // ---- low central block between the two western buildings --------------------
  put("box", "matte", [-21, 2.2, 0], [15, 4.4, 15], "#c9cbd2");
  put("box", "matte", [-21, 4.42, 0], [14.2, 0.1, 14.2], "#9a9ea8");
  for (const s of [-1, 1]) {
    put("box", "matte", [-21 + s * 7.3, 4.7, 0], [0.4, 0.6, 15], "#d6d8de");
    put("box", "matte", [-21, 4.7, s * 7.3], [15, 0.6, 0.4], "#d6d8de");
  }

  };

  // ---- ground ---------------------------------------------------------------
  const plate = (w: number, d: number, r: number, y: number, h: number, color: string, x = 0, z = 0) => {
    const s = new THREE.Shape(), a = w / 2, b = d / 2;
    s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -Math.PI / 2, 0, false);
    s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, Math.PI / 2, false);
    s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI, false);
    s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5, false);
    const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 20 });
    g.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(g, skied(new THREE.MeshStandardMaterial({ color, roughness: 0.95 })));
    mesh.position.set(x, y - h, z);
    mesh.receiveShadow = true; mesh.castShadow = !opts.solo; // the base would only shade its own rim
    group.add(mesh);
  };
  if (opts.solo) {
    // a square garden: a path around the house and out to the gate, lawns, hedges, benches and lamps
    plate(45, 45, 3.5, -0.2, 1.5, "#8bb0d5"); plate(43.8, 43.8, 3, -0.1, 0.3, C.pave); plate(38.6, 38.6, 1.6, 0.06, 0.3, C.grass); plate(27.5, 27.5, 1.2, 0.12, 0.2, C.stone);
    for (const a of [-1, 1]) for (let i = 0; i < 4; i++) { put("box", "matte", [a * 2.2, 0.14, a * (14.6 + i * 1.5)], [3, 0.08, 1.1], C.stone); put("box", "matte", [a * (14.6 + i * 1.5), 0.14, a * -2.2], [1.1, 0.08, 3], C.stone); }
    const lilac = ["#b39cc4", "#a28bb6", "#c5b1d1"], gold = ["#c9b64e", "#b4a646", "#8d9b48"], rust = ["#c2604a", "#cf7a5c", "#a9523f"];
    for (const [x, z, c] of [[-16.6, -16.6, leafCols], [16.6, -16.6, lilac], [16.6, 16.6, leafCols], [-16.6, 16.6, gold], [-16.8, 5.5, leafCols], [16.8, 6.5, rust], [7.5, -16.8, leafCols], [-7.5, 16.8, leafCols]] as const) tree(x, z, 4.6 + rand() * 1.2, c as string[]);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 13; k++) {
      const t = -17.4 + k * 2.9, e = 18.6 * (i < 2 ? -1 : 1);
      if (Math.abs(t) < 4.2) continue; // the gates
      blob(i % 2 ? e : t, 0.5, i % 2 ? t : e, 0.95, leafCols, high ? 7 : 3);
    }
    for (const [x, z, r] of [[-11, -16.4, 0], [11, 16.4, 0], [16.4, -8, Math.PI / 2], [-16.4, -8, Math.PI / 2]] as const) { put("box", "matte", [x, 0.5, z], [2.2, 0.12, 0.6], C.deck, r); put("box", "matte", [x, 0.26, z], [1.9, 0.4, 0.3], C.shutter, r); }
    for (const x of [-20.4, 20.4]) for (const z of [-20.4, 20.4]) { put("box", "matte", [x, 1.5, z], [0.14, 3, 0.14], C.shutter); put("box", "lamp", [x, 3.05, z], [0.5, 0.16, 0.5]); }
  } else {
  scenery();
  plate(112, 118, 14, -0.22, 1.8, "#8bb0d5");
  plate(111, 117, 13.6, -0.16, 0.5, C.asphalt);
  plate(84, 92, 13, 0.0, 0.3, C.pave, 1);
  plate(78, 86, 11, 0.1, 0.3, C.grass, 1);
  plate(68, 76, 5, 0.14, 0.2, C.stone, 1);
  plate(13, 92, 3, 0.02, 0.3, C.grass, 47.5); // green strip, east
  put("box", "matte", [-51.5, -0.08, 0], [2.6, 0.12, 86], C.bike);
  for (let z = -40; z <= 40; z += 5) {
    put("box", "matte", [-45.6, -0.14, z], [0.16, 0.06, 2.4], C.line);
    put("box", "matte", [-51.5, -0.01, z], [0.1, 0.02, 1.6], C.line);
  }
  for (let x = -32; x <= 36; x += 5) for (const z of [-52.5, 52.5]) put("box", "matte", [x, -0.14, z], [2.4, 0.06, 0.16], C.line);
  for (let i = 0; i < 6; i++) put("box", "matte", [-48.5 + i * 1.1, -0.13, 43], [0.6, 0.06, 3.6], C.line);

  const pink = ["#b39cc4", "#a28bb6", "#c5b1d1"], red = ["#c2604a", "#cf7a5c", "#a9523f"], yel = ["#c9b64e", "#b4a646", "#8d9b48"];
  for (let i = 0; i < 9; i++) tree(-39.3, -36 + i * 9, 5 + rand() * 1.4, i % 4 === 2 ? red : i % 4 === 0 ? pink : leafCols);
  for (let i = 0; i < 8; i++) { tree(-30 + i * 9, -44.4, 5 + rand(), i % 3 === 1 ? yel : leafCols); tree(-30 + i * 9, 44.4, 5 + rand(), i % 3 === 0 ? pink : leafCols); }
  for (let i = 0; i < 15; i++) tree(44 + rand() * 7, -42 + i * 6, 4.6 + rand() * 2.6, i % 5 === 0 ? yel : leafCols);
  for (const [x, z, c] of [[-9, -5, leafCols], [-5, 8, pink], [0, -14, leafCols], [1, 15, red], [-2, 0, leafCols], [-11, 12, leafCols], [3, -26, leafCols], [2, 30, yel], [-30, 11, red], [-30, -11, pink]] as const) tree(x, z, 5.2 + rand(), c as string[]);
  for (let i = 0; i < 120; i++) {
    const t = i / 120, p = t * 4 - Math.floor(t * 4), s = Math.floor(t * 4);
    const x = s === 0 ? -36.8 : s === 2 ? 38.8 : -30 + p * 62, z = s === 1 ? -41 : s === 3 ? 41 : -34 + p * 68;
    blob(x, 0.45, z, 0.85, leafCols, high ? 5 : 2);
  }
  const car = (x: number, z: number, ry: number, c: string) => {
    put("box", "matte", [x, 0.42, z], [4.5, 0.62, 1.85], c, ry);
    put("box", "glass", [x, 0.95, z], [2.4, 0.5, 1.6], "#ffffff", ry);
    put("box", "matte", [x, 1.22, z], [2, 0.08, 1.5], c, ry);
  };
  const H = Math.PI / 2;
  car(-43.6, -20, H, "#26345f"); car(-47.4, 8, H, "#f1f2f5"); car(-43.6, 30, H, "#4b4f5a");
  car(-12, 50.6, 0, "#a92f36"); car(16, 54.4, 0, "#eceef2"); car(6, -50.8, 0, "#8fb0aa"); car(28, -54.2, 0, "#30343f");
  for (const z of [-30, -6, 18, 38]) {
    put("box", "matte", [-41.4, 3.2, z], [0.12, 6.4, 0.12], C.shutter);
    put("box", "matte", [-42.2, 6.4, z], [1.8, 0.1, 0.14], C.shutter);
    put("box", "lamp", [-42.7, 6.32, z], [0.7, 0.08, 0.22]);
  }

  }

  for (const b of batches.values()) {
    const mesh = new THREE.InstancedMesh(geos[b.g], mats[b.m], b.mx.length);
    b.mx.forEach((m, i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, b.c[i]); });
    mesh.castShadow = b.m !== "lamp"; mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    // picking is done against dedicated unit volumes, never against the scenery
    mesh.raycast = () => {};
    group.add(mesh);
  }

  return {
    group,
    setNight(t: number) {
      uNight.value = t;
      mats.lit.emissiveIntensity = t * 1.1;
      mats.lamp.emissiveIntensity = t * 4;
    },
    dispose() {
      group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
    },
  };
}

function railPanel(posts: number) {
  const parts: [number, number, number, number, number, number][] = [[0, 1.05, 0, 1, 0.05, 0.06], [0, 0.1, 0, 1, 0.04, 0.04]];
  for (let i = 0; i < posts; i++) parts.push([-0.43 + (i * 0.858) / (posts - 1), 0.56, 0, 0.028, 0.95, 0.028]);
  const pos: number[] = [], nor: number[] = [];
  for (const [x, y, z, w, h, d] of parts) {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed().translate(x, y, z);
    pos.push(...(g.attributes.position.array as unknown as number[])); nor.push(...(g.attributes.normal.array as unknown as number[]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/** Small gradient sky used for reflections by the offline renders (scripts/stage.ts). */
export function skyEnv(renderer: THREE.WebGLRenderer, night = false) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { a: { value: new THREE.Color(night ? "#1c2b5e" : "#5f97d0") }, b: { value: new THREE.Color(night ? "#46598f" : "#f2f6fa") }, c: { value: new THREE.Color(night ? "#141a33" : "#9aa08f") } },
    vertexShader: "varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "varying vec3 p;uniform vec3 a,b,c;void main(){gl_FragColor=vec4(p.y>0.?mix(b,a,pow(p.y,.5)):c,1.);}",
  })));
  const g = new THREE.PMREMGenerator(renderer);
  const t = g.fromScene(s).texture;
  g.dispose();
  return t;
}
