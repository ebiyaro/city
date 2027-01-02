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
