// Local dimensions in metres. All pieces share the parcel's geometry batches.
export function waterfront(k, box, lights, tree) {
  const ivory = 0xfff1d5,
    cedar = 0xb46b40,
    slat = 0xdb9e66,
    blue = 0x28748a,
    ink = 0x203d50,
    coral = 0xe85a3c,
    teal = 0x0b958e;
  const glow = (x, z, y, w, d, h, color = 0xffce80, r = 0) =>
    box(x, z, y, w, d, h, color, r, 0, lights);
  function arc(
    z,
    r,
    y,
    h,
    depth,
    color,
    span = Math.PI * 2,
    n = 24,
    lit = false,
  ) {
    for (let i = 0; i < n; i++) {
      const t = span * ((i + 0.5) / n - 0.5);
      const args = [
        r * Math.sin(t),
        z + r * Math.cos(t),
        y,
        ((r * span) / n) * 1.05,
        depth,
        h,
        color,
        t,
      ];
      if (lit) glow(...args);
      else box(...args);
    }
  }
  function table(x, z, c) {
    box(x, z, 0.62, 0.16, 0.16, 3.4, ink);
    box(x, z, 1.44, 1.6, 1.6, 0.16, ivory);
    for (const a of [-1, 1]) {
      box(x + 1.27 * a, z, 0.62, 0.58, 0.7, 0.52, cedar);
      box(x + 1.52 * a, z, 1.14, 0.12, 0.7, 0.56, slat);
    }
    box(x, z, 3.62, 4.6, 4.6, 0.23, c);
    box(x, z, 3.85, 3.6, 3.6, 0.2, c);
    box(x, z, 4.05, 2, 2, 0.2, ivory);
    glow(x, z, 3.51, 1.4, 1.4, 0.12);
  }
  function shop(x, z, w, d, h, c) {
    box(x, z, 0.5, w, d, h, blue);
    box(x, z, h + 0.5, w + 1.6, d + 1.6, 0.55, ivory);
    for (let i = -3; i <= 3; i++)
      box(x + (i * w) / 6, z, 0.5, 0.27, d + 0.3, h, cedar);
    box(x, z + d / 2 + 0.9, h - 0.42, w + 1, 2.5, 0.4, c);
    glow(x, z + d / 2 + 0.19, 1, w, 0.14, h - 1.7, 0xffb968);
    for (const sign of [-1, 1])
      box(
        x + sign * (w / 2 - 0.32),
        z + d / 2 + 1.8,
        0.55,
        0.23,
        0.23,
        h - 0.8,
        ink,
      );
    box(x, z + d / 2 + 0.31, 0.5, 2.35, 0.16, 3.1, ink);
    box(x, z + d / 2 + 0.44, 0.65, 1.94, 0.12, 2.65, blue);
  }
  if (k === 20) {
    // Two levels, a wraparound deck and shaded dining facing the path.
    box(0, 3, 0.43, 31, 29, 0.21, slat);
    shop(0, -6, 27, 13, 5.3, coral);
    shop(-4, -7, 16, 10, 10.2, teal);
    for (let i = 0; i < 7; i++) box(6 + i * 1.27, -6, 9, 0.6, 12, 0.35, cedar);
    for (const x of [6, 13.6]) box(x, -1, 6, 0.26, 0.26, 3, ink);
    for (const x of [-10, -3.4, 3.4, 10])
      for (const z of [6, 13]) table(x, z, x < 0 === z < 10 ? coral : ivory);
  } else if (k === 21) {
    // Shallow reflecting pool and two concentric rows of illuminated jets.
    for (let i = 0; i < 29; i++) {
      const z = (i - 14) * 1.45;
      box(0, z, 0.46, 2 * Math.sqrt(21.5 ** 2 - z * z), 1.5, 0.27, 0x36c3c5);
    }
    arc(0, 21.7, 0.48, 0.47, 1.45, ivory, 2 * Math.PI, 40);
    for (const r of [0, 9, 16]) {
      const n = r === 0 ? 1 : r === 9 ? 8 : 16;
      for (let i = 0; i < n; i++) {
        const x = r * Math.sin((i * 2 * Math.PI) / n),
          z = r * Math.cos((i * 2 * Math.PI) / n);
        const h = r === 0 ? 13 : r === 9 ? 6 : 3.6;
        if (!r) {
          for (let j = -2; j <= 2; j++) {
            const height = h - 1.8 * Math.abs(j);
            box(j * 0.62, 0, 0.74, 0.56, 0.8, height, 0xb7eeff);
            glow(j * 0.62, 0, 0.75, 0.61, 0.83, height * 0.84, 0x87eeff);
          }
          continue;
        }
        // Faceted parabolas, aimed inwards from each nozzle.
        const angle = (i * 2 * Math.PI) / n,
          reach = r === 9 ? 6 : 4;
        for (let j = 0; j < 7; j++) {
          const u = j / 7,
            v = (j + 1) / 7;
          const y = 4 * h * u * (1 - u),
            Y = 4 * h * v * (1 - v);
          const radius = r - (reach * (u + v)) / 2;
          const args = [
            radius * Math.sin(angle),
            radius * Math.cos(angle),
            0.74 + (y + Y) / 2 - 0.13,
            Math.hypot(Y - y, reach / 7) + 0.14,
            0.31,
            0.31,
            0xd4ffff,
            angle + Math.PI / 2,
            Math.atan2(Y - y, reach / 7),
          ];
          box(...args);
          if (j % 2 === 0) box(...args, lights);
        }
        glow(x, z, 0.75, 1.1, 1.1, 0.19, r === 9 ? 0x8effea : 0x75cbff);
      }
    }
    for (const x of [-23, 23]) for (const z of [-20, 20]) tree(x, z, 0.55);
  } else if (k === 22) {
    // Tiered lawn and an outdoor stage under a fan-shaped shell.
    box(0, -12, 0.45, 38, 15, 1.3, cedar);
    box(0, -18, 1.75, 35, 1, 9, ink);
    for (let i = -8; i <= 8; i++) {
      const y = 15 - Math.abs(i) * 0.6;
      box(i * 2.3, -12, y, 2.45, 17, 0.68, ivory);
      box(i * 2.3, -18, 1.75, 0.35, 0.5, y - 1.75, slat);
      glow(i * 2.3, -4, y - 0.32, 2.35, 0.55, 0.4);
    }
    for (const x of [-16, 16]) box(x, -5, 1.75, 0.7, 0.7, 9, ink);
    for (let i = 0; i < 7; i++) {
      arc(-12, 17 + i * 2.9, 0.44, 1 + i * 0.67, 3.25, 0x7cab53, 2.04, 18);
      arc(-12, 16.6 + i * 2.9, 1.45 + i * 0.67, 0.38, 0.98, slat, 2.04, 18);
    }
  } else if (k === 23) {
    // Lookout with a spiral of red and ivory cladding and an open gallery.
    for (let i = 0; i < 9; i++) {
      const r = 6.6 - 0.37 * i;
      for (let j = 0; j < 16; j++) {
        const a = (j * Math.PI) / 8;
        box(
          r * Math.sin(a),
          r * Math.cos(a),
          0.44 + i * 4,
          2 * r * Math.tan(Math.PI / 16),
          1.1,
          4.06,
          (j + i * 2) % 16 < 7 ? coral : ivory,
          a,
        );
      }
    }
    box(0, 0, 36, 13, 13, 1.2, ink);
    box(0, 0, 37.2, 8, 8, 5, blue);
    glow(0, 0, 37.4, 8.2, 8.2, 4.6, 0xffdc8b);
    for (const a of [-4, 4])
      for (const b of [-4, 4]) box(a, b, 37, 0.35, 0.35, 5.4, ink);
    box(0, 0, 42, 11, 11, 1.8, coral);
    box(0, 0, 43.8, 7, 7, 1.7, coral);
    box(0, 0, 45.5, 0.5, 0.5, 4.5, ink);
    for (const x of [-10, 10]) table(x, 10, teal);
  } else if (k === 24) {
    // Seaside market with paired gables and a central covered arcade.
    for (let i = -1; i <= 1; i++) {
      const x = i * 21;
      shop(x, -5, 18, 27, 6, [teal, coral, teal][i + 1]);
      for (const a of [-1, 1])
        box(x + a * 4.7, -5, 8.1, 11.2, 29, 0.7, 0xb94733, 0, -a * 0.39);
      for (const a of [-1, 1]) table(x + 4 * a, 16, i ? ivory : coral);
      for (let j = -3; j <= 3; j++)
        box(x + j * 2.2, -5, 6.6, 0.6, 26, 3.3 - Math.abs(j) * 0.87, cedar);
    }
  }
}
