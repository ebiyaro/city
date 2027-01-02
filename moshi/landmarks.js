// Local coordinates in metres. Use the same pooled box and light batches as the original parcels.
export function landmark(k, box, lights, tree) {
  const cream = 0xfff3da,
    glass = 0x29728c,
    steel = 0x21435a,
    wood = 0xb96b45,
    sea = 0x35b9c4,
    gold = 0xf1ae44;
  const lamp = (x, z, y, w, d, h, c = 0xffd693, r = 0) =>
    box(x, z, y, w, d, h, c, r, 0, lights);
  const ring = (x, z, y, a, b, h, c, n = 24) => {
    for (let i = 0; i < n; i++) {
      const t = (i * Math.PI * 2) / n,
        cos = Math.cos(t),
        sin = Math.sin(t);
      box(
        x + a * cos,
        z + b * sin,
        y,
        (Math.hypot(a * sin, b * cos) * 6.6) / n,
        2,
        h,
        c,
        Math.atan2(-b * cos, -a * sin),
      );
    }
  };
  switch (k) {
    case 5: {
      // Ferris wheel with painted cabins and twin supports
      box(0, 0, 0.5, 93, 59, 1, 0x94c584);
      box(0, 1, 1, 49, 19, 6, glass);
      for (const z of [-6, 6])
        for (const sign of [-1, 1])
          box(sign * 10, z, 24, 51, 2, 2, cream, 0, sign * Math.atan2(46, 20));
      for (let i = 0; i < 32; i++) {
        const t = (i * Math.PI) / 16,
          c = Math.cos(t),
          s = Math.sin(t);
        for (const z of [-2.8, 2.8])
          box(
            39 * c,
            z,
            46 + 39 * s,
            8,
            0.65,
            1.65,
            i % 8 < 4 ? 0xff9784 : 0xffdd90,
            0,
            t + Math.PI / 2,
            lights,
          );
        const color = [0xee5848, gold, sea, 0x548ce0][i % 4];
        for (const z of [-2, 2])
          box(39 * c, z, 46 + 39 * s, 8, 1.3, 1.4, cream, 0, t + Math.PI / 2);
        box(19 * c, 0, 46 + 19 * s, 39, 0.6, 0.6, cream, 0, t);
        box(39 * c, 0, 43 + 39 * s, 4.1, 6, 4, color);
        box(39 * c, 0, 44 + 39 * s, 4.3, 6.2, 1.7, steel);
        lamp(39 * c, 0, 43 + 39 * s, 4.4, 6.3, 1, color);
      }
      box(0, 0, 43, 7, 15, 7, 0xe55346);
      for (const x of [-35, 35]) {
        box(x, 22, 1, 18, 11, 6, wood);
        box(x, 22, 7, 19, 13, 1, gold);
      }
      break;
    }
    case 6: // Aquarium with wave roof
      box(0, 0, 0.5, 80, 51, 16, glass);
      box(0, 27, 0.55, 65, 10, 0.35, sea);
      for (let i = -9; i <= 9; i++) {
        const x = i * 4.3,
          h = 21 + 5 * Math.cos(i * 0.5);
        box(x, 0, 14, 4.4, 53, h - 14, sea);
        box(x, 0, h, 4.5, 57, 1.4, cream);
        box(x, 26, 1, 0.7, 1, 14, cream);
        lamp(x, 26, 13, 4.3, 1.4, 0.9, 0x41e8ff);
      }
      box(0, 27, 6, 22, 11, 1.6, cream);
      break;
    case 7: // Gallery with offset roof plates and skylights
      for (let i = 0; i < 3; i++) {
        const r = (i - 1) * 0.21,
          y = 0.5 + i * 7;
        box(0, 0, y, 48, 34, 7, glass, r);
        box(0, 0, y + 3, 58, 39, 5, cream, r);
        lamp(0, 0, y + 2.5, 49, 35, 0.6, 0xffcf79, r);
      }
      for (let j = -2; j <= 2; j++) box(j * 9, 0, 22.5, 4, 20, 1, steel, 0.21);
      break;
    case 8: // Brick market halls
      for (const x of [-21, 0, 21]) {
        box(x, 0, 0.5, 18, 42, 9, wood);
        for (const side of [-1, 1])
          box(x + side * 4.6, 0, 11, 11, 46, 1, 0xb73f2b, 0, -side * 0.45);
        box(x, 0, 13, 3, 38, 1.6, cream);
        box(x, 21, 1, 12, 1, 6, steel);
        for (let i = -3; i <= 3; i++)
          box(x + i * 2.5, 23, 6, 2.5, 5, 1, i % 2 ? cream : 0xdf4e36);
        lamp(x, 22, 3, 10, 1, 2);
      }
      break;
    case 9: // Lookout
      box(0, 0, 0.5, 33, 30, 8, glass);
      box(0, 0, 8, 9, 9, 111, cream);
      for (let i = 0; i < 4; i++) box(0, 0, 8, 5, 5, 98, steel, i * 0.785);
      for (let j = 0; j < 3; j++) {
        const y = 92 + j * 7;
        box(0, 0, y, 28, 28, 6, glass, j * 0.19);
        box(0, 0, y + 6, 30, 30, 1, cream, j * 0.19);
        lamp(0, 0, y, 29, 29, 1, 0x85efff, j * 0.19);
      }
      box(0, 0, 119, 1.6, 1.6, 27, 0xe05a37);
      lamp(0, 0, 146, 2, 2, 2, 0xff4238);
      break;
    case 10: // Apartments
      for (let i = 0; i < 13; i++) {
        const y = 1 + i * 3.5;
        box(0, 0, y, 51, 28, 3.5, glass);
        box(0, 0, y, 55, 33, 0.8, cream);
        for (const x of [-24, -12, 0, 12, 24]) {
          box(x, 0, y, 1, 32, 3.5, wood);
          if ((i + x / 12) % 3 === 0) lamp(x, 15, y + 1, 5, 0.6, 1.7);
        }
      }
      box(0, 0, 46, 55, 33, 1, cream);
      box(0, 0, 47, 40, 25, 0.6, 0x80ae60);
      break;
    case 11: // Integrated resort and sky garden
      box(0, 0, 0.6, 121, 78, 12, 0xdec398);
      box(0, 20, 13, 98, 30, 1, 0x82b773);
      box(0, 18, 14, 77, 17, 0.6, sea);
      for (const x of [-38, 38])
        for (let i = 0; i < 21; i++) {
          const y = 12 + i * 4;
          box(x, -14, y, 32, 33, 4, i % 2 ? 0x29526a : 0x32637b);
          box(x, -14, y + 3, 33, 34, 0.7, i % 5 === 0 ? gold : 0x7698a3);
          if (i % 5 === 0) lamp(x, -14, y + 2, 34, 35, 1.1);
          for (let j = -3; j <= 3; j++) {
            if (Math.sin(i * 47 + j * 9 + x) > 0.05)
              lamp(x + j * 4.2, -14, y + 0.55, 3, 33.4, 2.2, 0xffdc95);
            if (Math.sin(i * 93 + j * 5 + x) > 0.14)
              lamp(x, -14 + j * 4.3, y + 0.55, 32.6, 3.2, 2.2, 0xffc778);
          }
        }
      for (const x of [-38, 38]) {
        for (const k of [-16, -8, 0, 8, 16])
          box(x + k, -14, 12, 1, 35, 84, k % 16 === 0 ? 0xeacf94 : 0x95b8bb);
        for (const k of [-12, -6, 0, 6, 12])
          box(x, -14 + k, 12, 34, 0.75, 84, 0x95b8bb);
      }
      box(0, -14, 96, 115, 37, 7, glass);
      box(0, -14, 103, 118, 40, 2, gold);
      box(0, -14, 105, 112, 34, 1, 0x74ac71);
      box(0, -14, 106, 76, 28, 0.5, cream);
      box(0, -18, 106.5, 70, 15, 0.45, sea);
      for (let x = -30; x <= 30; x += 5) {
        box(x, -5, 106.5, 2.5, 5, 0.6, 0xffdba5);
        lamp(x, -10, 106.6, 2, 0.5, 0.5, 0x9dffff);
      }
      for (const x of [-47, 47])
        for (const z of [-24, -14, -4]) tree(x, z, 106);
      for (const x of [-46, 46])
        for (let z = 10; z <= 32; z += 11) tree(x, z, 13);
      lamp(0, -14, 96, 116, 38, 1.6);
      lamp(0, -18, 106.99, 70, 15, 0.14, 0x47deee);
      lamp(0, 18, 14.6, 77, 17, 0.16, 0x59d9ec);
      break;
    case 12: // Concert arena
      box(0, 0, 0.5, 67, 46, 21, glass);
      ring(0, 0, 1, 42, 30, 19, steel);
      for (let i = 0; i < 8; i++)
        ring(
          0,
          0,
          19 + i * 1.7,
          43 - i * 5,
          31 - i * 3.6,
          2.2,
          i % 2 ? 0xdb9a58 : cream,
        );
      for (let i = 0; i < 32; i++) {
        const a = (i * Math.PI) / 16,
          x = 42 * Math.cos(a),
          z = 30 * Math.sin(a);
        box(x, z, 1, 2, 2, 20, cream);
        lamp(x, z, 6, 2.2, 2.2, 13, 0xffa454);
      }
      break;
    case 13: // School
      box(0, -18, 0.5, 74, 18, 15, cream);
      for (let i = 0; i < 4; i++)
        box(0, -18, 2 + i * 3.5, 72, 18.4, 1.8, glass);
      box(-28, 12, 1, 19, 31, 11, wood);
      box(-28, 12, 12, 21, 33, 1, steel);
      box(10, 12, 0.5, 48, 33, 0.3, 0x68ad72);
      box(10, 12, 0.8, 1, 32, 0.1, cream);
      for (const z of [-3, 27]) box(10, z, 0.8, 46, 1, 0.1, cream);
      break;
    case 14: // Conservatory
      box(0, 0, 0.5, 70, 48, 0.4, 0x83b866);
      for (const x of [-21, 0, 21])
        for (let j = 0; j < 12; j++) {
          const a = ((j + 0.5) * Math.PI) / 12,
            y = 1 + (x ? 11 : 17) * Math.sin(a);
          box(
            x + 10 * Math.cos(a),
            0,
            y,
            4.7,
            39,
            0.9,
            j % 2 ? 0x66c6b6 : 0x449c9b,
            0,
            a + Math.PI / 2,
          );
          for (const z of [-19, 0, 19])
            box(
              x + 10.6 * Math.cos(a),
              z,
              y + 0.6,
              4.7,
              0.65,
              1,
              cream,
              0,
              a + Math.PI / 2,
            );
        }
      break;
  }
}
