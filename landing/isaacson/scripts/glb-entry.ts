// Builds the model once more in a page and hands it over as one .glb file (scripts/export-glb.mjs).
// Every instanced batch is baked into plain meshes with vertex colours, so Blender and any other 3D program open it as it is.
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { createSite } from "../src/lib/tower";

(window as any).glb = async () => {
  const site = createSite(), out = new THREE.Scene(), m4 = new THREE.Matrix4(), c = new THREE.Color(), v = new THREE.Vector3(), nm = new THREE.Matrix3();
  out.name = "Isaacson Medical Center";
  site.group.children.forEach((o) => {
    const im = o as THREE.InstancedMesh, mat = im.material as THREE.MeshStandardMaterial;
    const leafy = im.geometry.type === "IcosahedronGeometry";
    const g = (leafy ? new THREE.IcosahedronGeometry(1, 0) : im.geometry).toNonIndexed();
    const P = g.getAttribute("position"), N = g.getAttribute("normal"), n = P.count, total = n * im.count;
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
    for (let i = 0; i < im.count; i++) {
      im.getMatrixAt(i, m4); nm.getNormalMatrix(m4); im.getColorAt(i, c);
      for (let j = 0; j < n; j++) {
        const o3 = (i * n + j) * 3;
        v.fromBufferAttribute(P, j).applyMatrix4(m4); pos[o3] = v.x; pos[o3 + 1] = v.y; pos[o3 + 2] = v.z;
        v.fromBufferAttribute(N, j).applyMatrix3(nm).normalize(); nor[o3] = v.x; nor[o3 + 1] = v.y; nor[o3 + 2] = v.z;
        col[o3] = c.r; col[o3 + 1] = c.g; col[o3 + 2] = c.b;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const shape = im.geometry.type === "CylinderGeometry" ? "Mall drum" : im.geometry.type === "ConeGeometry" ? "Mall cone" : "";
    const name = leafy ? "Trees" : shape || (mat.emissive.getHex() ? "Lit glass" : mat.metalness > 0.5 ? "Glass" : mat.metalness > 0.1 ? "Metal and cars" : "Buildings and ground");
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, color: mat.color.clone(), roughness: mat.roughness, metalness: mat.metalness, flatShading: mat.flatShading }));
    mesh.name = name;
    out.add(mesh);
  });
  const buf = (await new GLTFExporter().parseAsync(out, { binary: true })) as ArrayBuffer;
  const b = new Uint8Array(buf); let s = ""; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return btoa(s);
};
