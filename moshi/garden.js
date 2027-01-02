// The painted surface stays independent of the building plan. Coordinates are
// in metres, projected onto a single canvas over the pier's bounding box.
import * as T from "./lib.js?v=3";
import { axis, dims } from "./layout.js";
const colors = {
  grass: "#96bf67",
  wood: "#84ad54",
  flower: "#adbf68",
  paving: "#d2cabe",
};
// Distinguish untouched lawn (automatic planting) from hand-cleared grass.
const baseLawn = "#97bf67";
const rgb = (color) => Number.parseInt(color.slice(1), 16);
const autoGrass = rgb(baseLawn),
  wood = rgb(colors.wood),
  flower = rgb(colors.flower);
const key = "moshimachi.garden.1";
export function createGarden(site, ground, inside, scene) {
  const canvas = document.createElement("canvas");
  const left = -760,
    top = -610;
  canvas.width = 1310;
  canvas.height = 820;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.translate(-left, -top);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  ground.material.color.set(0xffffff);
  ground.material.map = texture;
  const { position, uv } = ground.geometry.attributes;
  for (let i = 0; i < position.count; i++)
    uv.setXY(
      i,
      (position.getX(i) - left) / canvas.width,
      1 - (-position.getY(i) - top) / canvas.height,
    );
  let layers = [],
    current = null,
    greenery = null;
  try {
    const data = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(data))
      layers = data.filter(
        (s) =>
          s &&
          Object.hasOwn(colors, s.type) &&
          (s.fill || (Array.isArray(s.points) && Number.isFinite(s.radius))),
      );
  } catch {}
  const outline = new Path2D();
  for (const [x, z] of site) outline.lineTo(x, z);
  outline.closePath();
  function edge(width, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = "round";
    ctx.stroke(outline);
  }
  function apply(stroke, start = 0) {
    ctx.fillStyle = colors[stroke.type];
    if (stroke.fill) {
      ctx.fillRect(left, top, canvas.width, canvas.height);
      return;
    }
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = stroke.radius * 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let i = start; i < stroke.points.length; i++) {
      const p = stroke.points[i];
      if (p === null) continue;
      if (i === start || !stroke.points[i - 1]) {
        ctx.moveTo(...p);
        ctx.lineTo(p[0] + 0.01, p[1]);
      } else ctx.lineTo(...p);
    }
    ctx.stroke();
    // Vary grove edges deterministically on the same terrain after reload.
    if (stroke.type === "wood") {
      for (let i = start; i < stroke.points.length; i++) {
        const to = stroke.points[i];
        if (!to) continue;
        const from = stroke.points[i - 1] || to;
        const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
        for (let t = 0; t <= length; t += 9) {
          const a = (i * 17 + t) * 2.4;
          const r = stroke.radius * 0.92;
          ctx.beginPath();
          ctx.arc(
            from[0] + ((to[0] - from[0]) * t) / (length || 1) + Math.cos(a) * r,
            from[1] + ((to[1] - from[1]) * t) / (length || 1) + Math.sin(a) * r,
            Math.min(11, r * 0.38),
            0,
            2 * Math.PI,
          );
          ctx.fill();
        }
      }
    }
  }
  function redraw() {
    ctx.fillStyle = baseLawn;
    ctx.fillRect(left, top, canvas.width, canvas.height);
    for (const stroke of layers) apply(stroke);
    // Preserve a continuous waterfront walk, including after a flood fill.
    edge(24, "#c3b79c");
    edge(22, "#f1e2c5");
    edge(9, "#d3c7b1");
    texture.needsUpdate = true;
  }
  function commit(stroke) {
    layers.push(stroke);
    redraw();
    return persist();
  }
  function persist() {
    try {
      localStorage.setItem(key, JSON.stringify(layers));
      return true;
    } catch {
      return false;
    }
  }
  function begin(type, radius) {
    current = { type, radius, points: [] };
  }
  function paint(p) {
    if (!current) return false;
    const pts = current.points,
      last = pts.at(-1);
    if (!p || !inside(site, p.x, p.z)) {
      if (last) pts.push(null);
      return false;
    }
    if (last && Math.hypot(last[0] - p.x, last[1] - p.z) < 2) return false;
    pts.push([Math.round(p.x), Math.round(p.z)]);
    apply(current, Math.max(0, pts.length - 2));
    texture.needsUpdate = true;
    return true;
  }
  function end(cancel) {
    const s = current;
    current = null;
    if (!s || !s.points.length) return null;
    if (cancel) {
      redraw();
      return null;
    }
    return commit(s);
  }
  function fill(type) {
    return commit({ type, fill: true });
  }
  function undo() {
    layers.pop();
    redraw();
    return persist();
  }

  // Keep generated planting deterministic, so clearing a building reveals
  // exactly the same grove. Exclude a crown's width around lots and roads.
  let state = 731;
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const samples = [];
  for (let x = left; x < left + canvas.width; x += 11)
    for (let z = top; z < top + canvas.height; z += 11) {
      const a = x + random() * 9,
        b = z + random() * 9;
      if (!inside(site, a, b)) continue;
      const border = Math.min(
        ...site.map(([u, v], i) => {
          const [X, Z] = site[(i + 1) % site.length],
            dx = X - u,
            dz = Z - v;
          const t = Math.max(
            0,
            Math.min(1, ((a - u) * dx + (b - v) * dz) / (dx * dx + dz * dz)),
          );
          return Math.hypot(a - u - t * dx, b - v - t * dz);
        }),
      );
      if (border > 16)
        samples.push({
          x: a,
          z: b,
          border,
          r: random(),
          scale: random(),
          phase: random(),
        });
    }
  const coordinate = new T.Object3D();
  const preview = { value: new T.Vector3(0, 0, 0) };
  const extent = { value: new T.Vector3(0, 0, 0) };
  function planting(g, n, shade) {
    const material = new T.MeshLambertMaterial();
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { preview, extent });
      shader.vertexShader =
        "uniform vec3 preview, extent;\n" +
        shader.vertexShader.replace(
          "#include <project_vertex>",
          `
 vec2 offset=instanceMatrix[3].xz-preview.xy;
 vec2 pos=mat2(cos(preview.z),-sin(preview.z),sin(preview.z),cos(preview.z))*offset;
 if(extent.z>0. && all(lessThan(abs(pos),extent.xy)))transformed=vec3(0.);
 #include <project_vertex>`,
        );
    };
    const mesh = new T.InstancedMesh(g, material, n);
    mesh.castShadow = shade;
    mesh.count = 0;
    return mesh;
  }
  function put(mesh, x, y, z, w, h, d, color, angle) {
    coordinate.position.set(x, y, z);
    coordinate.scale.set(w, h, d);
    coordinate.rotation.y = angle;
    coordinate.updateMatrix();
    mesh.setMatrixAt(mesh.count, coordinate.matrix);
    mesh.setColorAt(mesh.count++, new T.Color(color));
  }
  function rebuild(plan, roads) {
    if (greenery) {
      greenery.removeFromParent();
      for (const m of greenery.children) {
        m.geometry.dispose();
        m.material.dispose();
        m.dispose();
      }
    }
    greenery = new T.Group();
    const areas = plan
      .map((p) => {
        const [w, d] = dims(p);
        return { x: p.x, z: p.z, w, d, angle: axis };
      })
      .concat(roads);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const trunks = planting(new T.BoxGeometry(), samples.length, false);
    const crowns = planting(
      new T.IcosahedronGeometry(0.53, 0),
      samples.length,
      true,
    );
    const blooms = planting(
      new T.IcosahedronGeometry(0.54, 0),
      samples.length * 6,
      false,
    );
    const palette = [0x3d844f, 0x549343, 0x84af4d, 0x2b7551, 0x649e45];
    for (const { x, z, border, r, scale, phase } of samples) {
      const i = 4 * (Math.floor(x - left) + canvas.width * Math.floor(z - top));
      const value = (pixels[i] << 16) | (pixels[i + 1] << 8) | pixels[i + 2];
      if (value !== wood && value !== flower && value !== autoGrass) continue;
      let clearance = Infinity;
      for (const a of areas) {
        const dx = x - a.x,
          dz = z - a.z,
          c = Math.cos(a.angle),
          s = Math.sin(a.angle);
        clearance = Math.min(
          clearance,
          Math.max(
            Math.abs(dx * c + dz * s) - a.w / 2,
            Math.abs(-dx * s + dz * c) - a.d / 2,
          ),
        );
        if (clearance < 7) break;
      }
      if (clearance < 7) continue;
      if (value === flower) {
        for (let i = 0; i < 6; i++) {
          const u = phase * 6 + i * 2.4;
          put(
            blooms,
            x + (1.2 + i * 0.61) * Math.cos(u),
            4.48,
            z + (1.2 + i * 0.61) * Math.sin(u),
            2.4 + scale,
            1.05,
            2.4 + scale,
            [0xf6adb6, 0xffde65, 0xfff5da, 0xdf7289][
              Math.floor((scale * 4 + i * 0.22) % 4)
            ],
            u,
          );
        }
        continue;
      }
      if (
        value === autoGrass &&
        r > (border < 26 ? 0.69 : clearance < 18 ? 0.48 : 0.015)
      )
        continue;
      if (value === wood && r > 0.85) continue;
      const size = 7 + 5 * scale;
      put(trunks, x, 6.5, z, 1, 5, 1, 0x695642, 0);
      put(
        crowns,
        x,
        7 + size * 0.47,
        z,
        size,
        size * (0.86 + phase * 0.55),
        size,
        palette[Math.floor(phase * 5)],
        r * 6,
      );
    }
    for (const m of [trunks, crowns, blooms]) {
      if (m.count) greenery.add(m);
      else {
        m.dispose();
        m.geometry.dispose();
        m.material.dispose();
      }
    }
    scene.add(greenery);
  }
  function mask(p) {
    if (!p) {
      extent.value.z = 0;
      return;
    }
    const [w, d] = dims(p);
    preview.value.set(p.x, p.z, axis);
    extent.value.set(w / 2 + 7, d / 2 + 7, 1);
  }
  redraw();
  function replace(next) {
    layers = next;
    redraw();
    return persist();
  }
  return {
    begin,
    paint,
    end,
    fill,
    undo,
    rebuild,
    mask,
    replace,
    snapshot: () => layers.slice(),
    get count() {
      return layers.length;
    },
  };
}
