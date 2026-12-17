import * as T from "../store/vendor/three.module.min.js";
export function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d"),
    f = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, a] of [
    [0, 1],
    [0.13, 0.85],
    [0.34, 0.32],
    [0.66, 0.075],
    [1, 0],
  ])
    f.addColorStop(at, "rgba(255,255,255," + a + ")");
  g.fillStyle = f;
  g.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
}
export function buildShip(glow) {
  const root = new T.Group(),
    fins = [],
    jets = [],
    lights = [];
  const paint = (color) =>
      new T.MeshStandardMaterial({
        color,
        metalness: 0.22,
        roughness: 0.38,
        side: T.DoubleSide,
        flatShading: true,
      }),
    hot = (color) => new T.MeshBasicMaterial({ color, side: T.DoubleSide });
  const white = paint(0xf9faff),
    gun = paint(0x343457),
    dark = paint(0x131730),
    orange = paint(0xff4722),
    gold = paint(0xffae13),
    blue = hot(0x38faff),
    core = hot(0xffffff),
    glass = paint(0x0b4161);
  function add(p, geo, m, x = 0, y = 0, z = 0) {
    let a = new T.Mesh(geo, m);
    a.position.set(x, y, z);
    p.add(a);
    return a;
  }
  // Each station is one cross section through a sculpted octagonal fuselage.
  function body(parent, x, y, stations, mat) {
    const points = [];
    function ring([z, w, h, dy = 0]) {
      return [
        [-0.52, 1],
        [0.52, 1],
        [1, 0.21],
        [0.89, -0.55],
        [0.46, -1],
        [-0.46, -1],
        [-0.89, -0.55],
        [-1, 0.21],
      ].map(([u, v]) => [x + w * u, y + dy + h * v, z]);
    }
    const rings = stations.map(ring);
    for (let k = 0; k < rings.length - 1; k++) {
      const a = rings[k],
        b = rings[k + 1];
      for (let i = 0; i < 8; i++) {
        let j = (i + 1) % 8;
        points.push(...a[i], ...b[i], ...a[j], ...a[j], ...b[i], ...b[j]);
      }
    }
    for (let i = 1; i < 7; i++)
      for (let a of [rings[0], rings.at(-1)])
        points.push(...a[0], ...a[i], ...a[i + 1]);
    let geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geo.computeVertexNormals();
    add(parent, geo, mat);
  }
  function blade(p, pts, m, t = 0.09) {
    const a = [];
    for (let i = 1; i < pts.length - 1; i++)
      a.push(...pts[0], ...pts[i], ...pts[i + 1]);
    for (let i = 0; i < pts.length; i++) {
      let b = pts[i],
        e = pts[(i + 1) % pts.length],
        under = ([x, y, z]) => [x, y - t, z];
      a.push(...b, ...e, ...under(b), ...e, ...under(b), ...under(e));
    }
    let geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(a, 3));
    geo.computeVertexNormals();
    add(p, geo, m);
  }
  body(
    root,
    0,
    0,
    [
      [-3.5, 0.02, 0.025],
      [-1.64, 0.56, 0.39],
      [-0.1, 0.79, 0.49],
      [1.54, 0.64, 0.35],
      [2, 0.38, 0.2],
    ],
    white,
  );
  body(
    root,
    0,
    0.16,
    [
      [-3.12, 0.06, 0.02, -0.1],
      [-1.48, 0.21, 0.28],
      [-0.09, 0.33, 0.38],
      [1.7, 0.16, 0.2],
      [2.1, 0.08, 0.1],
    ],
    orange,
  );
  body(
    root,
    0,
    0.46,
    [
      [-1.94, 0.06, 0.05, -0.14],
      [-0.74, 0.39, 0.4],
      [0.18, 0.42, 0.43],
      [0.77, 0.21, 0.11],
    ],
    dark,
  );
  body(
    root,
    0,
    0.48,
    [
      [-1.78, 0.08, 0.05, -0.095],
      [-0.71, 0.365, 0.41],
      [0.095, 0.391, 0.43],
      [0.32, 0.32, 0.33],
    ],
    glass,
  );
  for (const s of [-1, 1]) {
    const mirror = (pts) => pts.map(([x, y, z]) => [s * x, y, z]);
    blade(
      root,
      mirror([
        [0.33, 0.05, -1.8],
        [1.3, 0, -1.12],
        [3.92, -0.15, 1.84],
        [1.6, 0.02, 1.19],
        [0.34, 0, 1.54],
      ]),
      gun,
      0.24,
    );
    blade(
      root,
      mirror([
        [1.3, 0.12, -0.96],
        [3.88, -0.085, 1.85],
        [1.65, 0.085, 1.1],
      ]),
      white,
    );
    blade(
      root,
      mirror([
        [1.64, 0.16, -0.61],
        [3.63, 0, 1.43],
        [3.15, 0.03, 1.2],
        [1.65, 0.16, -0.15],
      ]),
      orange,
    );
    blade(
      root,
      mirror([
        [1.9, 0.12, 0.58],
        [3.34, 0.0, 1.39],
        [2.92, 0.04, 1.27],
        [1.85, 0.12, 0.92],
      ]),
      dark,
    );
    blade(
      root,
      mirror([
        [1.8, 0.09, 1.15],
        [3.91, -0.056, 1.83],
        [3.84, -0.07, 1.89],
        [1.8, 0.04, 1.24],
      ]),
      blue,
      0.04,
    );
    const fin = new T.Group();
    root.add(fin);
    fin.position.set(s * 1.39, 0.29, 0.33);
    fins.push(fin);
    blade(
      fin,
      mirror([
        [0, 0, -0.68],
        [0.62, 1.57, 1.42],
        [0.62, 1.54, 1.86],
        [0, 0, 1.22],
      ]),
      orange,
      0.12,
    );
    blade(
      fin,
      mirror([
        [0.085, 0.13, -0.25],
        [0.5, 1.185, 1.28],
        [0.52, 1.185, 1.53],
        [0.065, 0.13, 1.01],
      ]),
      white,
      0.03,
    );
    blade(
      fin,
      mirror([
        [0.55, 1.29, 1.06],
        [0.62, 1.58, 1.4],
        [0.62, 1.58, 1.91],
        [0.55, 1.29, 1.8],
      ]),
      dark,
    );
    let x = s * 1.28;
    body(
      root,
      x,
      0,
      [
        [-2.04, 0.01, 0.02],
        [-1.02, 0.41, 0.46],
        [0.68, 0.61, 0.59],
        [1.66, 0.51, 0.51],
      ],
      white,
    );
    body(
      root,
      x,
      0,
      [
        [-0.76, 0.52, 0.48],
        [0.12, 0.59, 0.61],
        [0.43, 0.62, 0.6],
      ],
      orange,
    );
    body(
      root,
      x,
      0,
      [
        [1.18, 0.59, 0.59],
        [1.42, 0.61, 0.61],
        [1.87, 0.44, 0.43],
      ],
      dark,
    );
    for (const [z, r, m] of [
      [1.49, 0.578, gun],
      [1.65, 0.532, orange],
      [1.8, 0.476, gun],
      [1.9, 0.434, blue],
      [1.94, 0.357, dark],
      [1.99, 0.313, core],
    ]) {
      let a = add(root, new T.CylinderGeometry(r, r, 0.095, 12), m, x, 0, z);
      a.rotation.x = Math.PI / 2;
    }
    for (let j = 0; j < 4; j++) {
      const a = add(
        root,
        new T.BoxGeometry(0.31, 0.08, 0.085),
        j === 3 ? blue : gun,
        x,
        0.572,
        0.54 + j * 0.147,
      );
      a.rotation.z = s * 0.07;
    }
    for (const [r, len, color] of [
      [0.32, 3.5, 0x009bff],
      [0.25, 2.6, 0x23fcff],
      [0.17, 1.53, 0xffffff],
    ]) {
      let mat = hot(color);
      mat.transparent = true;
      mat.opacity = 0.69;
      mat.blending = T.AdditiveBlending;
      mat.depthWrite = false;
      let a = add(root, new T.ConeGeometry(r, len, 10), mat, x, 0, 2 + len / 2);
      a.rotation.x = Math.PI / 2;
      jets.push([a, len]);
    }
    for (const [xx, yy, zz, size, col] of [
      [x, 0, 2.16, 2.8, 0x1bafff],
      [s * 3.79, -0.05, 1.9, 0.9, 0x2ffaff],
      [s * 2, 1.83, 2.19, 0.61, 0xff5c2c],
    ]) {
      const a = new T.Sprite(
        new T.SpriteMaterial({
          map: glow,
          color: col,
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      );
      a.position.set(xx, yy, zz);
      a.scale.setScalar(size);
      root.add(a);
      lights.push([a, size]);
    }
    body(
      root,
      s * 3.79,
      -0.07,
      [
        [0.78, 0.02, 0.02],
        [1.47, 0.131, 0.125],
        [2.12, 0.09, 0.09],
      ],
      orange,
    );
    for (let j = 0; j < 3; j++)
      add(
        root,
        new T.BoxGeometry(0.055, 0.065, 0.64),
        j === 1 ? gold : gun,
        s * (0.55 + j * 0.12),
        0.39,
        1.035,
      );
  }
  body(
    root,
    0,
    0.1,
    [
      [0.63, 0.46, 0.44],
      [1.38, 0.36, 0.34],
      [2.34, 0.16, 0.19],
    ],
    gun,
  );
  for (let j = 0; j < 5; j++)
    add(
      root,
      new T.BoxGeometry(0.39 - j * 0.045, 0.052, 0.075),
      j === 4 ? blue : orange,
      0,
      0.508 - j * 0.05,
      1.16 + j * 0.21,
    );
  return {
    root,
    fire(t, power, stage) {
      for (const [a, len] of jets) {
        a.scale.y = 0.54 + 0.064 * Math.sin(t * 46) + power * 0.75;
        a.position.z = 2 + (a.scale.y * len) / 2;
      }
      for (const [a, w] of lights)
        a.scale.setScalar(w * (1 + 0.4 * power + 0.055 * Math.sin(26 * t)));
      for (let i = 0; i < 2; i++)
        fins[i].rotation.z = (i ? 1 : -1) * (0.18 - 0.65 * power);
      orange.color.setHex([0xff4722, 0xff1572, 0xff8804][stage]);
    },
  };
}
