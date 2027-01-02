// Decorative movement along the player's paths, in metres. Keep the same
// visitors when a plan is reloaded. A closed loop needs no end turnaround.
export function journeys(paths) {
  const visitors = [];
  for (const { type, points } of paths) {
    const road = type === "road",
      sidewalk = type === "sidewalk",
      segments = [];
    let length = 0;
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1],
        dx = points[i][0] - x,
        dz = points[i][1] - z;
      const d = Math.hypot(dx, dz);
      if (!d) continue;
      segments.push({ x, z, start: length, u: dx / d, v: dz / d });
      length += d;
    }
    if (length < (road ? 44 : 12)) continue;
    const loop = points[0].every((v, i) => v === points.at(-1)[i]);
    const count = Math.min(36, Math.ceil(length / (road ? 85 : 29)));
    for (let i = 0; i < count && visitors.length < 96; i++) {
      const offset = (i + 0.24 + 0.17 * Math.sin(23 * i)) / count;
      visitors.push({
        road,
        sidewalk,
        length,
        segments,
        loop,
        offset,
        direction: i % 2 ? 1 : -1,
        speed: road ? 6 : 1.25,
      });
    }
  }
  return visitors;
}
export function locate(visitor, time) {
  const { road, length, segments, loop, offset, direction, speed } = visitor;
  const margin = loop ? 0 : road ? 4 : 1;
  const span = length - margin * 2;
  // Follow a half circle between the two lanes at an open end.
  const turn = road && !loop ? Math.PI * 2.45 : 0;
  let progress = offset + (direction * time * speed) / (span + turn);
  const reversed = !loop && Math.abs(Math.floor(progress) % 2) === 1;
  progress -= Math.floor(progress);
  const along = progress * (span + turn);
  const s =
    margin + (reversed ? span - Math.min(span, along) : Math.min(span, along));
  let lo = 0,
    hi = segments.length;
  while (hi - lo > 1) {
    const mid = (hi + lo) >> 1;
    if (segments[mid].start <= s) lo = mid;
    else hi = mid;
  }
  const { x, z, u, v, start } = segments[lo];
  const sign = reversed ? -direction : direction;
  const side = sign * (road ? 2.45 : visitor.sidewalk ? 6.7 : 0.92);
  const theta = turn ? Math.max(0, along - span) / 2.45 : 0;
  const center = s - start + Math.sin(theta) * 2.45 * (reversed ? -1 : 1);
  return {
    x: x + u * center + side * v * Math.cos(theta),
    z: z + v * center - side * u * Math.cos(theta),
    angle: Math.atan2(-v * sign, u * sign) - direction * theta,
  };
}
