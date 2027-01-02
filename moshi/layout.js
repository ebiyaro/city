// A pier-aligned basis shared by snapping, collision and rendering.
// Unit vectors match the Yamashita Park promenade in view.js.
export const axis = Math.atan2(0.565, 0.825);
export const sizes = [
  [72, 60],
  [72, 60],
  [72, 60],
  [72, 60],
  [172, 144],
  [116, 88],
  [102, 78],
  [84, 68],
  [88, 64],
  [60, 60],
  [76, 62],
  [148, 110],
  [108, 82],
  [100, 84],
  [88, 68],
  [98, 78],
  [138, 94],
  [82, 82],
  [110, 86],
  [96, 82],
  [54, 46],
  [74, 66],
  [94, 76],
  [46, 44],
  [88, 60],
];
export function rotate(x, z, a) {
  return [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)];
}
export function dims(p) {
  const d = sizes[p.k].map((v) => v * parcelScale(p));
  return p.q % 2 ? [d[1], d[0]] : d;
}
export function local(a, b) {
  return rotate(a.x - b.x, a.z - b.z, -axis);
}
export function snap(p, others) {
  let best = Infinity,
    result = p;
  const [w, d] = dims(p);
  for (const o of others) {
    const [a, b] = dims(o),
      [u, v] = local(p, o);
    for (const [i, j] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const x = i * ((w + a) / 2 + 16),
        z = j * ((d + b) / 2 + 16),
        err = Math.hypot(x - u, z - v);
      if (err < best && err < 43) {
        const [dx, dz] = rotate(x, z, axis);
        result = { ...p, x: o.x + dx, z: o.z + dz };
        best = err;
      }
    }
  }
  return result;
}
export function issue(p, others, shore) {
  const [w, d] = dims(p),
    W = w / 2 + 3,
    D = d / 2 + 3;
  const r = shore.map(([x, z]) => local({ x, z }, p));
  let inside = false;
  for (let i = 0; i < r.length; i++) {
    const [a, b] = r[i],
      [c, e] = r[(i + 1) % r.length];
    if (b > 0 != e > 0 && a - (b * (c - a)) / (e - b) > 0) inside = !inside;
    if (
      Math.min(a, c) <= W &&
      Math.max(a, c) >= -W &&
      Math.min(b, e) <= D &&
      Math.max(b, e) >= -D &&
      Math.abs(a * e - b * c) <= W * Math.abs(e - b) + D * Math.abs(c - a)
    )
      return "岸壁から少し離してください";
  }
  if (!inside) return "ふ頭の内側に移動してください";
  for (const o of others) {
    const [a, b] = dims(o),
      [u, v] = local(p, o);
    if (Math.abs(u) < (a + w) / 2 + 4 && Math.abs(v) < (b + d) / 2 + 4)
      return "隣の施設と重なっています";
  }
  return "";
}
export function parcelScale(p) {
  return p.k === 4
    ? 1
    : p.size === "small"
      ? 0.75
      : p.size === "large"
        ? 1.25
        : 1;
}
