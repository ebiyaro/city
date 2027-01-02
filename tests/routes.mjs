import assert from "node:assert/strict";
import { arc, crossing, snapEnd } from "../moshi/routes.js";
const a = [0, 0],
  b = [100, 0];
for (const f of [-1, -0.35, 0.1, 1]) {
  const { points, radius } = arc(a, b, f);
  assert.deepEqual(points[0], a);
  assert.deepEqual(points.at(-1), b);
  for (const [x, y] of points)
    assert.ok(
      Math.abs(Math.hypot(x - 50, y - 25 * (f - 1 / f)) - radius) < 1e-6,
    );
}
assert.equal(arc(a, b, 0).radius, Infinity);
assert.deepEqual(crossing(a, b, [40, -10], [40, 30]), [40, 0]);
assert.deepEqual(crossing(a, b, [50, 0], [50, 30]), [50, 0]);
assert.equal(crossing(a, b, [10, 4], [80, 4]), null);
assert.deepEqual(snapEnd([40, 8], [{ points: [a, b] }]), [40, 0]);

import { joinedPaths } from "../moshi/routes.js";
const road = (...points) => ({ type: "road", points });
const left = road([0, 0], [40, 0]),
  right = road([110, 15], [60, 4]);
const pair = [left, right];
const chain = joinedPaths(pair);
assert.equal(chain.length, 1);
assert.deepEqual(chain[0].points.at(-1), [110, 15]);
assert.equal(left.points.length, 2);
assert.equal(joinedPaths(pair, () => false).length, 2);
assert.equal(joinedPaths([left, road([0, 13], [40, 13])]).length, 2);
assert.equal(joinedPaths([left, { ...right, type: "walk" }]).length, 2);
assert.equal(joinedPaths([left, road([70, 0], [90, 0])]).length, 2);
