import assert from "node:assert/strict";
import { journeys, locate } from "../moshi/promenade.js";
const road = {
  type: "road",
  points: [
    [0, 0],
    [0, 0],
    [100, 0],
    [100, 200],
  ],
};
assert.equal(
  journeys([
    {
      ...road,
      points: [
        [0, 0],
        [1, 0],
      ],
    },
  ]).length,
  0,
);
assert.equal(journeys(Array(100).fill(road)).length, 96);
const car = journeys([road])[0];
assert.equal(car.length, 300);
for (let second = 0; second < 200; second++) {
  const { x, z, angle } = locate(car, second);
  assert.ok(Number.isFinite(angle));
  assert.ok(x >= 1 && x <= 103 && z >= -3 && z <= 199);
}
const walker = journeys([
  {
    type: "walk",
    points: [
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
      [0, 0],
    ],
  },
])[0];
const start = locate(walker, 0),
  end = locate(walker, walker.length / walker.speed);
assert.ok(Math.hypot(start.x - end.x, start.z - end.z) < 1e-7);
