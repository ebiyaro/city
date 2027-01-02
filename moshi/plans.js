import { axis, rotate, issue, sizes } from "./layout.js?v=12";
function check(ok) {
  if (!ok) throw Error("案の形式または容量を確認してください");
}
function position(u, v) {
  const [x, z] = rotate(u, v, axis);
  return [x - 163, z - 149];
}
export const examples = [
  [
    [14, -144, 48],
    [7, -24, 48],
    [1, 88, 48],
    [16, 0, 179],
  ],
  [
    [4, -104, 54],
    [12, 83, 41],
    [5, 82, 193],
    [8, -120, 191],
  ],
  [
    [15, -150, 179],
    [11, 0, 48],
    [18, 155, 0],
    [0, -153, 31],
    [5, 3, 182],
  ],
];
export function example(i, site) {
  const plan = examples[i].map(([k, u, v]) => {
    const [x, z] = position(u, v);
    return { x, z, k, q: 0 };
  });
  const layers = [
    { type: i === 0 ? "wood" : "grass", fill: true },
    {
      type: i === 0 ? "grass" : "wood",
      radius: 48,
      points: [
        [-212, 2],
        [-120, 76],
        [10, 82],
        [158, 22],
      ].map((p) => position(...p)),
    },
    {
      type: i === 0 ? "walk" : "road",
      radius: 12,
      points: [
        position(-213, i === 1 ? 135 : 120),
        position(139, i === 1 ? 135 : 120),
      ],
    },
  ];
  return validate([1, plan, layers], site);
}
function validate([version, items, strokes], site) {
  check(
    version === 1 &&
      Array.isArray(items) &&
      items.length <= 100 &&
      Array.isArray(strokes) &&
      strokes.length <= 400,
  );
  const plan = [],
    layers = [];
  for (const { x, z, k, q, size } of items) {
    const p = { x, z, k, q, size };
    check(
      Number.isFinite(x) &&
        Number.isFinite(z) &&
        Number.isInteger(k) &&
        sizes[k] &&
        Number.isInteger(q) &&
        q >= 0 &&
        q < 4 &&
        [undefined, "small", "medium", "large"].includes(size) &&
        !issue(p, plan, site),
    );
    plan.push(p);
  }
  let count = 0;
  const route = (t) => t === "road" || t === "walk";
  for (const { type, points, radius, fill, index } of strokes) {
    const brush = ["grass", "flower", "wood", "paving"].includes(type);
    check(brush || route(type) || type === "remove");
    if (fill === true) {
      check(brush);
      layers.push({ type, fill });
      continue;
    }
    check(
      Array.isArray(points) &&
        points.length >= (route(type) ? 2 : 1) &&
        Number.isFinite(radius) &&
        radius >= 1 &&
        radius <= 68,
    );
    count += points.length;
    check(count <= 3000);
    for (const p of points)
      check(
        (brush && p === null) ||
          (Array.isArray(p) &&
            p.length === 2 &&
            p.every(Number.isFinite) &&
            p[0] >= -762 &&
            p[0] <= 552 &&
            p[1] >= -612 &&
            p[1] <= 212),
      );
    const s = { type, points, radius };
    if (type === "remove") {
      check(Number.isInteger(index) && route(layers[index]?.type));
      s.index = index;
    }
    layers.push(s);
  }
  return { plan, layers };
}
const limit = 120000;
export async function encode(plan, layers, site) {
  const data = validate([1, plan, layers], site);
  const raw = JSON.stringify([1, data.plan, data.layers]);
  check(raw.length <= limit);
  const stream = new Blob([raw])
    .stream()
    .pipeThrough(new CompressionStream("deflate"));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  check(bytes.length <= 1350);
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}
export async function decode(code, site) {
  check(/^[a-zA-Z0-9_-]{1,1800}$/.test(code));
  const bytes = Uint8Array.from(
    atob(code.replaceAll("-", "+").replaceAll("_", "/")),
    (c) => c.charCodeAt(0),
  );
  const reader = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream("deflate"))
    .getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      check(size <= limit);
      chunks.push(value);
    }
  } finally {
    await reader.cancel();
  }
  return validate(JSON.parse(await new Blob(chunks).text()), site);
}
