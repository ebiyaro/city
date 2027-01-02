// Signed bulge = sagitta / half chord. Both ends stay fixed as the radius changes.
export function arc(a, b, bulge) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    half = Math.hypot(dx, dy) / 2;
  if (!bulge || !half) return { points: [a, b], radius: Infinity };
  const radius = (half * (1 + bulge * bulge)) / (2 * Math.abs(bulge));
  const sweep = 4 * Math.atan(bulge),
    n = Math.max(4, Math.ceil(Math.abs(sweep) * Math.sqrt(radius)));
  const h = (half * (bulge - 1 / bulge)) / 2;
  const points = [a];
  for (let i = 1; i < n; i++) {
    const t = sweep * (i / n - 0.5),
      u = radius * Math.sin(t) * Math.sign(bulge),
      v = h + radius * Math.cos(t) * Math.sign(bulge);
    points.push([
      a[0] + ((u + half) * dx - v * dy) / (2 * half),
      a[1] + ((u + half) * dy + v * dx) / (2 * half),
    ]);
  }
  points.push(b);
  return { points, radius };
}
export function crossing(a, b, c, d) {
  const x = b[0] - a[0],
    y = b[1] - a[1],
    u = d[0] - c[0],
    v = d[1] - c[1],
    det = x * v - y * u;
  if (!det) return null;
  const t = ((c[0] - a[0]) * v - (c[1] - a[1]) * u) / det;
  const s = ((c[0] - a[0]) * y - (c[1] - a[1]) * x) / det;
  if (t < 0 || s < 0 || t > 1 || s > 1) return null;
  return [a[0] + x * t, a[1] + y * t];
}
export function snapEnd(p, paths, limit = 10) {
  let best = p;
  for (const { points } of paths)
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i - 1],
        dx = points[i][0] - x,
        dy = points[i][1] - y;
      const t = Math.max(
        0,
        Math.min(
          1,
          ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy || 1),
        ),
      );
      const q = [x + t * dx, y + t * dy],
        dist = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (dist < limit) {
        limit = dist;
        best = q;
      }
    }
  return best;
}
export function pathOf({ points }) {
  const path = new Path2D();
  path.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) path.lineTo(...points[i]);
  return path;
}
// Draw each surface across the whole network before adding markings.
export function drawNetwork(ctx, routes) {
  const roads = [],
    walks = [];
  for (const s of routes)
    (s.type === "road" ? roads : walks).push({ ...s, path: pathOf(s) });
  ctx.save();
  ctx.lineJoin = ctx.lineCap = "round";
  function coat(list, width, color, dash = []) {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.setLineDash(dash);
    for (const { path } of list) ctx.stroke(path);
  }
  coat(walks, 8, "#ae926d");
  coat(walks, 6.6, "#f3dfb9");
  coat(walks, 4.6, "#e6c797");
  ctx.lineCap = "butt";
  coat(walks, 4.6, "#cba977", [0.55, 3.1]);
  ctx.lineCap = "round";
  coat(roads, 16, "#ede6d7");
  coat(roads, 11, "#526278");
  coat(roads, 1, "#fcf1cb", [5, 7]);
  ctx.setLineDash([]);
  // Use local buckets so long freehand paths only check nearby segments.
  const buckets = new Map(),
    junctions = [],
    zebras = [];
  for (const line of [...roads, ...walks]) {
    const pts = line.points;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1],
        b = pts[i],
        seen = new Set();
      for (
        let x = Math.floor(Math.min(a[0], b[0]) / 48);
        x <= Math.floor(Math.max(a[0], b[0]) / 48);
        x++
      )
        for (
          let y = Math.floor(Math.min(a[1], b[1]) / 48);
          y <= Math.floor(Math.max(a[1], b[1]) / 48);
          y++
        ) {
          const key = x * 100 + y;
          if (!buckets.has(key)) buckets.set(key, []);
          const bucket = buckets.get(key);
          for (const other of bucket) {
            if (seen.has(other) || (other.line === line && i - other.i < 2))
              continue;
            seen.add(other);
            const p = crossing(a, b, other.a, other.b);
            if (!p) continue;
            if (line.type === "road") {
              junctions.push(p);
              ctx.fillStyle = "#526278";
              ctx.beginPath();
              ctx.arc(...p, 5.5, 0, Math.PI * 2);
              ctx.fill();
            } else
              zebras.push({
                p,
                angle: Math.atan2(
                  other.b[1] - other.a[1],
                  other.b[0] - other.a[0],
                ),
              });
          }
          if (line.type === "road") bucket.push({ line, i, a, b });
        }
    }
  }
  for (const { p, angle } of zebras) {
    if (junctions.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 10))
      continue;
    ctx.save();
    ctx.translate(...p);
    ctx.rotate(angle);
    ctx.fillStyle = "#526278";
    ctx.fillRect(-3, -5, 6, 10);
    ctx.fillStyle = "#fff7df";
    for (let i = -4; i <= 4; i += 2) ctx.fillRect(-2.5, i - 0.55, 5, 1.1);
    ctx.restore();
  }
  ctx.restore();
}
