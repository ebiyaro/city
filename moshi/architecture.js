// A single surface mesh per landmark. Rings describe the changing floor plan
// at successive heights. The second mesh only carries illuminated strips.
import * as T from "./lib.js?v=3";
export function sculpt(group, k, dusk) {
  const shell = { p: [], c: [] },
    light = { p: [], c: [] };
  const ivory = 0xfbf4df,
    blue = 0x286483,
    aqua = 0x67c1c6,
    copper = 0xce8245;
  const power = (x, n) => Math.sign(x) * Math.abs(x) ** n;
  function ring(y, w, d, { x = 0, z = 0, turn = 0, p = 1, wave = 0 } = {}) {
    return Array.from({ length: 40 }, (_, j) => {
      const a = (j * Math.PI) / 20,
        u = w * power(Math.cos(a), p),
        v = d * power(Math.sin(a), p);
      return [
        x + u * Math.cos(turn) - v * Math.sin(turn),
        y + wave * Math.cos(2 * a),
        z + v * Math.cos(turn) + u * Math.sin(turn),
      ];
    });
  }
  function band(a, b, color, lit = false) {
    const mesh = lit ? light : shell;
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      const c = new T.Color(typeof color === "function" ? color(i) : color);
      mesh.p.push(...a[i], ...b[i], ...b[j], ...a[i], ...b[j], ...a[j]);
      for (let n = 0; n < 6; n++) mesh.c.push(c.r, c.g, c.b);
    }
  }
  function cap(y, w, d, o, color) {
    band(ring(y, w, d, o), ring(y, 0, 0, { ...o, wave: 0 }), color);
  }
  function floor(y, h, w, d, o, trim, glass, glow) {
    band(ring(y, w, d, o), ring(y + h - 0.6, w, d, o), glass);
    const lip = ring(y + h - 0.6, w + 1, d + 1, o);
    band(ring(y + h - 0.6, w, d, o), lip, trim);
    band(lip, ring(y + h, w + 1, d + 1, o), trim);
    cap(y + h, w + 1, d + 1, o, trim);
    if (glow)
      band(
        ring(y + h - 0.65, w + 1.08, d + 1.08, o),
        ring(y + h + 0.02, w + 1.08, d + 1.08, o),
        glow,
        true,
      );
  }
  if (k === 15) {
    // Sail hotel: convex seaward edge, sloping terraces
    floor(0.5, 8, 35, 27, { p: 0.55 }, ivory, blue, 0xffd199);
    for (let i = 0; i < 24; i++) {
      const f = i / 24,
        w = 4 + 24 * Math.sqrt(1 - f);
      floor(
        8.5 + 4 * i,
        4,
        w,
        16 - 9 * f,
        { x: w - 26, p: 0.64 },
        ivory,
        i % 3 ? 0x4394b4 : blue,
        i % 4 === 3 ? 0xffd39c : 0,
      );
    }
  }
  if (k === 16) {
    // Three folded, overlapping shells
    floor(0.5, 10, 49, 31, { p: 0.48 }, ivory, blue, 0xffb47d);
    for (const j of [-1, 1, 0]) {
      const x = j * 29;
      for (let i = 0; i < 15; i++) {
        const curve = (t) =>
          ring(
            11 + t * (32 - 8 * Math.abs(j)),
            21 * (1 - t * 0.92),
            34 * (1 - t * t * 0.96),
            {
              x: x * (1 + t * 0.14),
              z: -23 * t,
              wave: 6 * Math.sin(Math.PI * t),
            },
          );
        if (i === 1) band(curve(0.05), curve(0.08), 0xffd095, true);
        band(curve(i / 15), curve((i + 1) / 15), (n) =>
          n % 5 === 0 ? 0xa7c2ca : ivory,
        );
      }
      cap(43 - 8 * Math.abs(j), 1.7, 1.4, { x: x * 1.14, z: -23 }, ivory);
    }
  }
  if (k === 17) {
    // Rotating floor plates
    for (let i = 0; i < 36; i++) {
      const r = 18 + 2 * Math.cos(i * 0.18);
      floor(
        0.5 + i * 4,
        4,
        r,
        r,
        { turn: i * 0.035, p: 0.36 },
        i % 6 === 5 ? copper : 0xaff0eb,
        0x20567a,
        i % 6 === 5 ? 0x5df8ff : 0,
      );
    }
  }
  if (k === 18) {
    // A stepped garden reaching the waterfront
    for (let i = 0; i < 8; i++) {
      const o = { z: -i * 3, p: 0.36 },
        w = 41 - i * 2,
        d = 32 - i * 3;
      floor(0.5 + 5 * i, 5, w, d, o, ivory, 0x426f78, 0xffc378);
      cap(5.55 + 5 * i, w - 0.6, d - 0.6, o, 0x74a65b);
    }
  }
  if (k === 19) {
    // Planetarium with a copper ribbed geodesic roof
    floor(0.5, 8, 35, 32, {}, copper, blue, 0xffd483);
    floor(8.5, 5, 30, 30, {}, ivory, blue, 0x6df4ff);
    band(ring(14, 28.3, 28.3), ring(15, 28.3, 28.3), 0x6defff, true);
    const dome = (a) =>
      ring(13.5 + 26 * Math.sin(a), 28 * Math.cos(a), 28 * Math.cos(a));
    for (let i = 0; i < 14; i++)
      band(dome((i * Math.PI) / 28), dome(((i + 1) * Math.PI) / 28), (n) =>
        n % 5 === 0 ? copper : (i + n) % 2 ? 0x4098aa : aqua,
      );
  }
  for (const mesh of [shell, light]) {
    if (!mesh.p.length) continue;
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(mesh.p, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(mesh.c, 3));
    g.computeVertexNormals();
    const Material =
      mesh === light ? T.MeshBasicMaterial : T.MeshLambertMaterial;
    const m = new T.Mesh(
      g,
      new Material({ vertexColors: true, side: T.DoubleSide }),
    );
    if (mesh === light) {
      m.name = "lights";
      m.visible = dusk;
    } else m.castShadow = m.receiveShadow = true;
    group.add(m);
  }
}
