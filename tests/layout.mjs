// node tests/layout.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { issue, axis, rotate, snap } from "../moshi/layout.js";
const [, shore] = JSON.parse(
  readFileSync(new URL("../moshi/shore.json", import.meta.url)),
);
const p = { x: -163, z: -149, k: 0, q: 0 };
assert.equal(issue(p, [], shore), "");
assert(issue(p, [p], shore));
assert(issue({ ...p, x: 600 }, [], shore));
for (let q = 0; q < 4; q++) {
  const [x, z] = rotate(90, 1, axis);
  const a = snap({ ...p, x: p.x + x, z: p.z + z, q }, [p]);
  assert.equal(issue(a, [p], shore), "");
  assert(
    Math.abs(Math.hypot(a.x - p.x, a.z - p.z) - (q % 2 ? 82 : 88)) < 0.001,
  );
}
assert(
  issue(
    { ...p, k: 4 },
    [],
    [
      [-400, -400],
      [0, -400],
      [0, 0],
      [-150, 0],
      [-150, -135],
      [-160, -135],
      [-160, 0],
      [-400, 0],
    ],
  ),
);
console.log("Placement checks passed");

for (let k = 5; k < 20; k++)
  for (let q = 0; q < 4; q++) {
    const building = { ...p, k, q };
    assert.equal(issue(building, [], shore), "");
    assert.ok(issue(building, [p], shore));
  }

import { dims } from "../moshi/layout.js";
const resort = { ...p, k: 11 };
assert.deepEqual(dims(resort), [148, 110]);
assert.deepEqual(dims({ ...resort, size: "large" }), [185, 137.5]);
assert.deepEqual(dims({ ...resort, size: "small", q: 1 }), [82.5, 111]);
assert.deepEqual(dims({ ...p, k: 4, size: "small" }), [172, 144]);
const [dx, dz] = rotate(124, 0, axis);
const neighbor = { ...p, x: p.x + dx, z: p.z + dz };
assert.equal(issue(resort, [neighbor], shore), "");
assert.ok(issue({ ...resort, size: "large" }, [neighbor], shore));
