import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { example, encode, decode } from "../moshi/plans.js";
import { issue } from "../moshi/layout.js";
import { description, service } from "../moshi/share.js";
const [, site] = JSON.parse(
  readFileSync(new URL("../moshi/shore.json", import.meta.url)),
);
async function verify({ plan, layers }) {
  const code = await encode(plan, layers, site);
  const url = service + "?v=14#p=" + code;
  const intent = new URL(description("案", "", url).href);
  assert.equal(intent.searchParams.get("url"), url);
  assert.deepEqual(await decode(code, site), { plan, layers });
  console.log(plan.length, "facilities", url.length, "characters");
}
for (let i = 0; i < 3; i++) await verify(example(i, site));
const plan = [];
for (let k = 0; k < 20; k++) {
  search: for (let radius = 0; radius < 600; radius += 10)
    for (let a = 0; a < 6.28; a += 0.22) {
      const p = {
        k,
        q: k % 4,
        size: "medium",
        x: -163 + radius * Math.cos(a),
        z: -149 + radius * Math.sin(a),
      };
      if (!issue(p, plan, site)) {
        plan.push(p);
        break search;
      }
    }
}
assert.equal(plan.length, 20);
await verify({
  plan,
  layers: [
    {
      type: "road",
      points: [
        [-163, -149],
        [-120, -91],
      ],
      radius: 32,
    },
    { type: "remove", index: 0, radius: 32, points: [[-162, -149]] },
    { type: "flower", radius: 25, points: [[-100, -100], null, [-90, -99]] },
  ],
});
for (const invalid of [
  [2, [], []],
  [1, [plan[0], plan[0]], []],
  [1, [{ ...plan[0], k: 99 }], []],
  [1, [], [{ type: "road", radius: 1, points: [null, null] }]],
  [1, [], [{ type: "unknown", fill: true }]],
]) {
  const z = new Blob([JSON.stringify(invalid)])
    .stream()
    .pipeThrough(new CompressionStream("deflate"));
  await assert.rejects(
    decode(
      Buffer.from(await new Response(z).arrayBuffer()).toString("base64url"),
      site,
    ),
  );
}
await assert.rejects(decode("A".repeat(1801), site));
// Old links use absolute point coordinates. Keep v13 imports working.
const legacy = new Blob([JSON.stringify([1, plan, []])])
  .stream()
  .pipeThrough(new CompressionStream("deflate"));
assert.deepEqual(
  await decode(
    Buffer.from(await new Response(legacy).arrayBuffer()).toString("base64url"),
    site,
  ),
  { plan, layers: [] },
);
const detailed = example(2, site);
for (let i = 0; i < 6; i++) {
  detailed.layers.push({
    type: "flower",
    radius: 16,
    points: Array.from({ length: 60 }, (_, j) => [
      j * 3 - 230,
      Math.round(-155 + Math.sin(j / 8 + i) * 20 + i * 6),
    ]),
  });
}
await verify(detailed);
assert.ok((await encode(detailed.plan, detailed.layers, site)).length < 1800);
await assert.rejects(decode("A".repeat(12001), site));
