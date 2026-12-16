let known: boolean | undefined;
/** Can this device run the live 3D comfortably? Asked once: every check costs a WebGL context. */
export function capable() {
  if (known !== undefined) return known;
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if ((n.deviceMemory ?? 8) <= 2 || n.hardwareConcurrency <= 2 || n.connection?.saveData) return (known = false);
  try {
    const g = document.createElement("canvas").getContext("webgl2");
    known = !!g;
    g?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch { known = false; }
  return known;
}
