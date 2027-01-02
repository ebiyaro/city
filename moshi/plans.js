import { axis, rotate, issue, sizes } from "./layout.js?v=16";
function check(ok) {
  if (!ok) throw Error("案の形式または容量を確認してください");
}
function position(u, v) {
  const [x, z] = rotate(u, v, axis);
  return [x - 163, z - 149];
}
export const themes = [
  "海まで続く森",
  "海風のスタジアム",
  "一泊したくなる港",
  "潮風テラス",
];
export const examples = [
  [
    [14, 55, -188],
    [7, -108, 20],
    [1, 54, 42],
    [16, -210, 167],
    [1, -243, -135],
    [19, 15, 200],
  ],
  [
    [4, -121, 29],
    [12, 87, -6],
    [5, 52, -197],
    [8, -218, 179],
    [2, -104, 179],
    [16, 61, 171],
    [9, 197, -93],
  ],
  [
    [15, -215, 206],
    [11, -118, 4],
    [18, 103, -12],
    [0, -244, -130],
    [5, 35, 160],
    [6, 54, -205],
    [2, -92, 157],
    [14, 193, -105],
    [8, -241, 22],
  ],
  [
    [23, 53, -300],
    [20, 74, -242, 3],
    [24, 44, -163, 3],
    [21, 79, -78],
    [22, -53, -24, 3],
    [20, 164, -83, 2],
    [1, 44, 22],
  ],
];
export function example(i, site) {
  const plan = examples[i].map(([k, u, v, q = 0]) => {
    const [x, z] = position(u, v);
    return { x, z, k, q };
  });
  const layers = [{ type: i === 0 ? "wood" : "grass", fill: true }];
  function paint(type, radius, ...points) {
    layers.push({
      type,
      radius,
      points: points.map((p) => position(...p).map((n) => Math.round(n) || 0)),
    });
  }
  if (i === 3) {
    paint("wood", 38, [-267, -247], [-245, 247], [11, 226], [130, 143]);
    paint("wood", 24, [-174, -49], [-152, 86], [54, 92], [190, -16]);
    paint("wood", 24, [322, -233], [337, -505]);
    paint("wood", 15, [8, -245], [8, -284]);
    paint("paving", 21, [80, -271], [85, -130], [63, -94], [2, -71]);
    paint("flower", 10, [109, -307], [112, -225], [102, -139]);
    paint("flower", 12, [-138, 36], [-12, 60], [70, 65], [125, 31]);
    paint(
      "walk",
      6,
      [91, -328],
      [94, -277],
      [109, -226],
      [93, -175],
      [98, -126],
      [147, -121],
      [197, -99],
      [210, -52],
      [147, -13],
      [112, 36],
      [53, 67],
      [-99, 60],
      [-129, 0],
      [-108, -87],
    );
    paint("walk", 6, [8, -119], [8, -200], [28, -262], [94, -277]);
    paint("walk", 6, [-6, -87], [0, -44], [34, -31], [111, -39], [147, -13]);
    paint(
      "road",
      9,
      [-304, 307],
      [-222, 192],
      [-164, 145],
      [-99, 111],
      [-99, 60],
    );
  } else if (i) {
    paint(
      "wood",
      35,
      [-286, -270],
      [-290, 264],
      [-200, 289],
      [80, 295],
      [157, 163],
    );
    paint("wood", 31, [12, -312], [9, -123], [-95, -73], [-211, -68]);
    paint("wood", 36, [165, -111], [230, -95], [340, -254], [339, -529]);
    paint("wood", 23, [93, -294], [100, -119], [160, -53]);
    paint("wood", 24, [-267, 254], [-182, 261], [-96, 249], [46, 241]);
    paint("paving", 21, [-226, 112], [-93, 115], [73, 105], [144, 28]);
    paint("paving", 12, [54, 76], [51, -180]);
    paint("wood", 11, [-232, 78], [-169, 87], [-48, 85], [68, 77], [119, 55]);
    paint(
      "road",
      10,
      [-309, 323],
      [-289, 290],
      [-272, 236],
      [-275, 144],
      [-258, 108],
      [-201, 115],
      [-88, 115],
      [72, 105],
      [142, 56],
      [176, -19],
      [217, -51],
    );
    paint(
      "walk",
      7,
      [-311, 295],
      [-163, 272],
      [-70, 241],
      [83, 238],
      [147, 124],
      [142, 56],
    );
    paint("walk", 6, [1, 242], [-12, 88], [-9, -70], [44, -116], [50, -293]);
  } else {
    paint(
      "grass",
      60,
      [-229, 132],
      [-97, 99],
      [66, 140],
      [136, 39],
      [175, -65],
    );
    paint(
      "grass",
      38,
      [-234, -212],
      [-221, -38],
      [-96, 9],
      [43, -90],
      [62, -270],
    );
    paint("flower", 18, [-175, 60], [-99, 53], [-16, 74], [36, 103], [112, 97]);
    paint("flower", 14, [-237, 238], [-137, 172], [-10, 154]);
    paint(
      "walk",
      6,
      [-300, 333],
      [-261, 263],
      [-128, 188],
      [-130, 112],
      [-189, 52],
      [-219, -36],
      [-240, -205],
    );
    paint(
      "walk",
      6,
      [-130, 112],
      [-64, 88],
      [47, 137],
      [108, 108],
      [153, 34],
      [164, -57],
      [98, -100],
      [55, -126],
      [55, -293],
    );
    paint("walk", 6, [47, 137], [-15, 16], [55, -126]);
  }
  paint(
    "walk",
    6,
    [-298, 312],
    [-300, 51],
    [-306, -282],
    [-201, -282],
    [-198, -84],
    [-108, -87],
    [8, -119],
    [9, -331],
    [106, -331],
    [113, -117],
    [262, -151],
    [312, -220],
    [308, -551],
    [411, -551],
    [416, -235],
    [236, 47],
    [89, 303],
    [-298, 312],
  );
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
  // Encode integer brush coordinates as small deltas. Preserve arc and snapped points exactly.
  const strokes = data.layers.map((s) => {
    if (!s.points?.every((p) => !p || p.every(Number.isInteger))) return s;
    let x = 0,
      z = 0;
    const points = s.points.map((p) => {
      if (!p) return null;
      const delta = [p[0] - x, p[1] - z];
      [x, z] = p;
      return delta;
    });
    return { ...s, points, delta: true };
  });
  const raw = JSON.stringify([14, data.plan, strokes]);
  check(raw.length <= limit);
  const stream = new Blob([raw])
    .stream()
    .pipeThrough(new CompressionStream("deflate"));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  check(bytes.length <= 9000);
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}
export async function decode(code, site) {
  check(/^[a-zA-Z0-9_-]{1,12000}$/.test(code));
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
  const data = JSON.parse(await new Blob(chunks).text());
  if (data[0] === 14) {
    for (const s of data[2]) {
      if (!s.delta) continue;
      let x = 0,
        z = 0;
      s.points = s.points.map((p) => {
        if (p === null) return null;
        check(
          Array.isArray(p) && p.length === 2 && p.every(Number.isSafeInteger),
        );
        return [(x += p[0]), (z += p[1])];
      });
    }
    data[0] = 1;
  }
  return validate(data, site);
}
