import { journeys, locate } from "./promenade.js?v=15";
import {
  joinedPaths,
  arc,
  drawNetwork,
  pathOf,
  snapEnd,
} from "./routes.js?v=10";
// The painted surface stays independent of the building plan. Coordinates are
// in metres, projected onto a single canvas over the pier's bounding box.
import * as T from "./lib.js?v=3";
import { axis, dims } from "./layout.js?v=16";
const colors = {
  road: "#526278",
  walk: "#edcf98",
  remove: "#000000",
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
export function createGarden(site, ground, inside, scene, store, initial) {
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
    const data = JSON.parse(store.getItem(key)) ?? initial;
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
  function route(s) {
    return s.type === "road" || s.type === "walk";
  }
  let automatic = [],
    pending = null;
  function paths() {
    return [...automatic, ...visibleRoutes().map(({ s }) => s)];
  }
  let parcels = [];
  // Link each entrance to the nearest segment, only over short gaps.
  function plazas() {
    const network = paths();
    ctx.save();
    ctx.clip(outline);
    ctx.lineCap = "round";
    for (const p of parcels) {
      const [w, d] = dims(p);
      ctx.save();
      ctx.translate(p.x, p.z);
      ctx.rotate(axis);
      ctx.fillStyle = "#d6cbb6";
      ctx.beginPath();
      ctx.roundRect(-w / 2 - 5, -d / 2 - 5, w + 10, d + 10, 10);
      ctx.fill();
      ctx.restore();
      let end,
        dist = Infinity;
      for (const { points } of network) {
        for (let i = 1; i < points.length; i++) {
          const [x, z] = points[i - 1],
            a = points[i][0] - x,
            b = points[i][1] - z;
          const t = Math.min(
            1,
            Math.max(0, ((p.x - x) * a + (p.z - z) * b) / (a * a + b * b || 1)),
          );
          const u = x + a * t,
            v = z + b * t,
            r = Math.hypot(u - p.x, v - p.z);
          if (r < dist) {
            end = [u, v];
            dist = r;
          }
        }
      }
      if (dist < Math.max(w, d) / 2 + 61) {
        ctx.beginPath();
        ctx.moveTo(p.x, p.z);
        ctx.lineTo(...end);
        ctx.strokeStyle = "#e0d2b9";
        ctx.lineWidth = 11;
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  function setRoads(lines, plan) {
    parcels = plan;
    automatic = lines;
    redraw();
  }
  function bend(value) {
    const { points, radius } = arc(...pending.ends, value);
    pending.points = points;
    redraw(pending);
    return { radius, valid: points.every(([x, z]) => inside(site, x, z)) };
  }
  function finishArc(save) {
    const stroke = pending;
    pending = null;
    if (save && stroke) {
      delete stroke.ends;
      return commit(stroke);
    }
    redraw();
    return null;
  }
  function visibleRoutes() {
    const removed = new Set(
      layers.filter((s) => s.type === "remove").map((s) => s.index),
    );
    return layers
      .map((s, index) => ({ s, index }))
      .filter(({ s, index }) => route(s) && !removed.has(index));
  }
  function redraw(extra) {
    ctx.fillStyle = baseLawn;
    ctx.fillRect(left, top, canvas.width, canvas.height);
    for (const stroke of layers)
      if (!route(stroke) && stroke.type !== "remove") apply(stroke);
    plazas();
    drawNetwork(
      ctx,
      joinedPaths(extra ? [...paths(), extra] : paths(), ([x, z]) =>
        inside(site, x, z),
      ),
    );
    if (extra) {
      for (const [x, z] of extra.ends) {
        ctx.beginPath();
        ctx.arc(x, z, 7, 0, 2 * Math.PI);
        ctx.fillStyle = "#136659";
        ctx.fill();
        ctx.strokeStyle = "white";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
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
      store.setItem(key, JSON.stringify(layers));
      return true;
    } catch {
      return false;
    }
  }
  let backdrop;
  function begin(type, radius, mode) {
    current = { type, radius, points: [] };
    if (route(current)) {
      current.mode = mode;
      if (mode === 2) current.type = "remove";
      else {
        if (!backdrop) {
          backdrop = document.createElement("canvas");
          backdrop.width = canvas.width;
          backdrop.height = canvas.height;
        }
        backdrop.getContext("2d").drawImage(canvas, 0, 0);
      }
    }
  }
  function paint(p) {
    if (!current) return false;
    const pts = current.points,
      last = pts.at(-1);
    if (current.type === "remove") {
      if (p && !pts.length) pts.push([p.x, p.z]);
      return false;
    }
    if (route(current)) {
      if (!p || !inside(site, p.x, p.z)) return false;
      const next = [Math.round(p.x), Math.round(p.z)];
      if (
        last &&
        Math.hypot(last[0] - p.x, last[1] - p.z) < (current.mode === 1 ? 3 : 2)
      )
        return false;
      if (current.mode !== 1 && pts.length > 1) pts.pop();
      pts.push(next);
      ctx.drawImage(backdrop, left, top);
      texture.needsUpdate = true;
      if (pts.length > 1) drawNetwork(ctx, [current]);
      return true;
    }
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
    if (s.type === "remove") {
      const [x, z] = s.points[0];
      ctx.save();
      ctx.lineWidth = 26;
      ctx.lineCap = "round";
      const found = visibleRoutes()
        .reverse()
        .find(({ s }) => ctx.isPointInStroke(pathOf(s), x - left, z - top));
      ctx.restore();
      if (!found) return null;
      s.index = found.index;
    }
    if (route(s) && s.points.length < 2) {
      redraw();
      return null;
    }
    if (route(s)) {
      const lines = paths();
      for (const i of [0, s.points.length - 1]) {
        const snapped = snapEnd(s.points[i], lines);
        if (inside(site, ...snapped)) s.points[i] = snapped;
      }
      if (
        s.mode !== 1 &&
        Math.hypot(...s.points[0].map((v, i) => v - s.points[1][i])) < 4
      ) {
        redraw();
        return null;
      }
      if (s.mode === 4) {
        pending = { ...s, ends: s.points };
        return "bend";
      }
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
  let halos,
    lampHeads,
    evening = false;
  function setEvening(value) {
    evening = value;
    if (halos) halos.visible = value;
    if (lampHeads) lampHeads.material.emissive.set(value ? 0xffc578 : 0);
  }
  let animate = null,
    streetViews = [];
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
    // Leave room for tree crowns beside the paths, not just their trunks.
    const offsets = visibleRoutes().length
      ? [
          5,
          -5,
          5 * canvas.width,
          -5 * canvas.width,
          4 * canvas.width + 4,
          4 * canvas.width - 4,
          -4 * canvas.width + 4,
          -4 * canvas.width - 4,
        ]
      : [];
    const pathColors = new Set([
      rgb(colors.road),
      rgb(colors.walk),
      0xede6d7,
      0xae926d,
      0xf3dfb9,
      0xe6c797,
      0xcba977,
      0xfcf1cb,
    ]);
    function space(x, z, count = areas.length) {
      let clearance = Infinity;
      for (let j = 0; j < count; j++) {
        const a = areas[j];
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
      return clearance;
    }
    function surface(x, z) {
      const i = 4 * (Math.floor(x - left) + canvas.width * Math.floor(z - top));
      return (pixels[i] << 16) | (pixels[i + 1] << 8) | pixels[i + 2];
    }
    // Space furniture by distance along the path, independent of touch frequency.
    const furniture = planting(new T.BoxGeometry(), 1200, true);
    lampHeads = planting(new T.BoxGeometry(), 400, false);
    // One instanced translucent falloff for all pools of light.
    halos = planting(new T.BoxGeometry(), 400, false);
    halos.material.dispose();
    halos.material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 v;void main(){v=position.xz*2.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 v;void main(){float a=max(0.,1.-length(v));gl_FragColor=vec4(1.,.68,.26,.68*a*a);}`,
    });
    setEvening(evening);
    const placed = [];
    const carriageways = joinedPaths(paths()).filter((s) => s.type === "road");
    for (const { s } of visibleRoutes()) {
      const road = s.type === "road",
        offset = road ? 9.5 : 5.3;
      let next = 12;
      for (let i = 1; i < s.points.length && placed.length < 400; i++) {
        const [ax, az] = s.points[i - 1],
          dx = s.points[i][0] - ax,
          dz = s.points[i][1] - az;
        const length = Math.hypot(dx, dz);
        if (!length) continue;
        for (; next < length && placed.length < 400; next += 26) {
          const x = ax + (next * dx - offset * dz) / length,
            z = az + (next * dz + offset * dx) / length;
          const location = [x, z];
          if (
            !inside(site, x, z) ||
            (!road && snapEnd(location, carriageways, 11) !== location) ||
            space(x, z) < 3 ||
            pathColors.has(surface(x, z)) ||
            placed.some((p) => Math.hypot(p.x - x, p.z - z) < 15)
          )
            continue;
          placed.push({ x, z });
          if (!road && placed.length % 3 === 0) {
            const angle = -Math.atan2(dz, dx);
            put(furniture, x, 4.6, z, 3.8, 0.48, 1.15, 0xad6337, angle);
            put(
              furniture,
              x - (0.5 * dz) / length,
              5.05,
              z + (0.5 * dx) / length,
              3.8,
              0.7,
              0.2,
              0x794622,
              angle,
            );
          } else {
            put(furniture, x, 6.1, z, 0.36, 4.2, 0.36, 0x364758, 0);
            put(lampHeads, x, 8.35, z, 2.15, 1.3, 2.15, 0xffedbe, 0);
            put(halos, x, 4.18, z, 32, 0.04, 32, 0xffffff, 0);
          }
        }
        next -= length;
      }
    }
    for (const { x, z, border, r, scale, phase } of samples) {
      const i = 4 * (Math.floor(x - left) + canvas.width * Math.floor(z - top));
      const value = (pixels[i] << 16) | (pixels[i + 1] << 8) | pixels[i + 2];
      if (
        offsets.some((delta) => {
          const j = i + 4 * delta;
          return pathColors.has(
            (pixels[j] << 16) | (pixels[j + 1] << 8) | pixels[j + 2],
          );
        })
      )
        continue;
      if (value !== wood && value !== flower && value !== autoGrass) continue;
      const clearance = space(x, z);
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
    for (const m of [trunks, crowns, blooms, furniture, lampHeads, halos]) {
      if (m.count) greenery.add(m);
      else {
        m.dispose();
        m.geometry.dispose();
        m.material.dispose();
      }
    }
    // Single instanced mesh for all pedestrians and cars. Do not place them
    // in buildings, off the quay or on a road crossed by a footpath.
    const routes = paths();
    const visitors = journeys([
      ...routes,
      ...routes
        .filter((s) => s.type === "road")
        .map((s) => ({ ...s, type: "sidewalk" })),
    ]);
    streetViews = visitors
      .map((person) => {
        const { x, z, angle } = locate(person, 0);
        const u = Math.cos(angle),
          v = -Math.sin(angle);
        if (space(x, z, plan.length) < 4 || !inside(site, x, z)) return null;
        let score = person.road ? 2 : person.sidewalk ? -2 : 0;
        for (const p of plan) {
          const forward = (p.x - x) * u + (p.z - z) * v;
          if (
            forward > 25 &&
            forward < 220 &&
            Math.abs((p.x - x) * v - (p.z - z) * u) < 95
          )
            score++;
        }
        return { x, z, u, v, score };
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score);

    const people = planting(new T.BoxGeometry(), 96 * 9, false);
    people.frustumCulled = false;
    const paletteCoats = [
      0xf47b48, 0xf6e9db, 0x4ebcbe, 0xffcc43, 0x5362a6, 0xef6081,
    ];
    animate = visitors.length
      ? (time) => {
          people.count = 0;
          for (let i = 0; i < visitors.length; i++) {
            const person = visitors[i],
              { x, z, angle } = locate(person, time);
            if (
              !inside(site, x, z) ||
              space(x, z, plan.length) < (person.road ? 3 : 1)
            )
              continue;
            const color = paletteCoats[i % paletteCoats.length];
            const c = Math.cos(angle),
              s = Math.sin(angle);
            function part(a, b, y, w, h, d, tint) {
              put(
                people,
                x + c * a + s * b,
                4 + y,
                z - s * a + c * b,
                w,
                h,
                d,
                tint,
                angle,
              );
            }
            if (person.road) {
              part(0, 0, 0.63, 4.55, 0.84, 1.92, i % 3 ? 0xf2eee7 : color);
              part(-0.17, 0, 1.23, 2.78, 0.61, 1.72, 0x27435a);
              part(-0.17, 0, 1.57, 2.38, 0.13, 1.73, i % 3 ? 0xf2eee7 : color);
              for (const a of [-1.43, 1.43])
                part(a, 0, 0.34, 0.64, 0.61, 2.02, 0x1a2531);
              part(-2.29, 0, 0.72, 0.09, 0.21, 1.65, 0xff4939);
              for (const side of [-1, 1])
                part(2.29, 0.65 * side, 0.73, 0.1, 0.25, 0.43, 0xfff6be);
            } else {
              if (
                surface(x, z) === rgb(colors.road) ||
                (person.sidewalk && surface(x, z) !== 0xede6d7)
              )
                continue;
              const stride = 0.15 * Math.sin(time * 6 + i);
              for (const side of [-1, 1])
                part(
                  stride * side,
                  0.13 * side,
                  0.39,
                  0.21,
                  0.77,
                  0.19,
                  0x24354b,
                );
              part(0, 0, 1.08, 0.4, 0.8, 0.56, color);
              part(0, 0, 1.67, 0.38, 0.39, 0.36, 0xe4b18d);
              part(
                -0.04,
                0,
                1.85,
                0.43,
                0.18,
                0.4,
                i % 4 ? 0x49352e : 0xffefce,
              );
            }
          }
          people.instanceMatrix.needsUpdate = true;
          if (people.instanceColor) people.instanceColor.needsUpdate = true;
        }
      : null;
    animate?.(0);
    if (animate) greenery.add(people);
    else {
      people.geometry.dispose();
      people.material.dispose();
      people.dispose();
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
    setEvening,
    setRoads,
    get streetViews() {
      return streetViews;
    },
    tick(time) {
      if (!animate) return false;
      animate(time);
      return true;
    },
    blank(value) {
      greenery.visible = !value;
      if (!value) {
        redraw();
        return;
      }
      ctx.fillStyle = baseLawn;
      ctx.fillRect(left, top, canvas.width, canvas.height);
      edge(24, "#c3b79c");
      edge(22, "#f1e2c5");
      edge(9, "#d3c7b1");
      texture.needsUpdate = true;
    },
    bend,
    finishArc,
    snapshot: () => layers.slice(),
    get count() {
      return layers.length;
    },
  };
}
