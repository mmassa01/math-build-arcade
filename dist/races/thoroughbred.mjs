import * as T from "../store/vendor/three.module.min.js";
import { pose, tau } from "./gallop.mjs?v=derby1";
const { sin, cos, atan2, hypot } = Math;
const dark = 0x20141b,
  brass = 0xffba42,
  white = 0xfff9e8,
  leather = 0x442326;
const sphere = new T.SphereGeometry(1, 18, 12);
const materials = new Map();
function mat(color) {
  if (color?.isMaterial) return color;
  if (!materials.has(color))
    materials.set(
      color,
      new T.MeshPhongMaterial({ color, specular: 0x29232a, shininess: 21 }),
    );
  return materials.get(color);
}
export function group(p) {
  const g = new T.Group();
  p?.add(g);
  return g;
}
export function mesh(p, g, c, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(g, mat(c));
  p.add(m);
  m.position.set(x, y, z);
  return m;
}
export function oval(p, c, x, y, z, w, h, d, angle = 0) {
  const o = mesh(p, sphere, c, x, y, z);
  o.scale.set(w, h, d);
  o.rotation.z = angle;
  return o;
}
export function box(p, c, x, y, z, w, h, d) {
  return mesh(p, new T.BoxGeometry(w, h, d), c, x, y, z);
}
export function paint(w, h, fn) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  fn(c.getContext("2d"), w, h);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
// Make a tapered, elliptical cross section along an anatomical profile.
// Each section gives forward, height, vertical radius and half width.
function form(p, c, sections) {
  const n = 18,
    v = [],
    idx = [];
  const keys = [0, 1, 2, 3].map(
    (i) =>
      new T.CatmullRomCurve3(sections.map((r, j) => new T.Vector3(j, r[i], 0))),
  );
  const rows = sections.length * 3;
  for (let j = 0; j <= rows; j++) {
    const [x, y, h, w] = keys.map((k) => k.getPoint(j / rows).y);
    for (let i = 0; i < n; i++) {
      const a = (i * tau) / n;
      v.push(x, y + cos(a) * h, sin(a) * w);
      const t = j * n + i,
        u = j * n + ((i + 1) % n);
      if (j) idx.push(t - n, u - n, t, t, u - n, u);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return mesh(p, g, c);
}
function link(p, col, r, tip = r, bulge = 1, depth = 0.85) {
  const profile = [
    [-0.054, 0.08],
    [0, 0.79],
    [0.18, 1],
    [0.39, bulge],
    [0.72, 0.96],
    [1, 0.77],
    [1.054, 0.08],
  ];
  const a = profile.map(([y, f]) => new T.Vector2((r + (tip - r) * y) * f, y));
  const m = mesh(p, new T.LatheGeometry(a, 12), col);
  return (from, to, z, z2 = z) => {
    const dx = to[0] - from[0],
      dy = to[1] - from[1];
    m.position.set(from[0], from[1], z);
    m.quaternion.setFromUnitVectors(
      up,
      new T.Vector3(dx, dy, z2 - z).normalize(),
    );
    m.scale.set(1, hypot(dx, dy, z2 - z), depth);
  };
}
const up = new T.Vector3(0, 1, 0);
function fixed(p, col, r, a, b, z) {
  link(p, col, r, r, 1, 1)(a, b, z);
}
// Static trim and anatomy are combined in local coordinates for one draw.
export function bake(g) {
  const xyz = [],
    norm = [],
    tint = [],
    ix = [];
  for (const o of [...g.children]) {
    if (
      !o.isMesh ||
      o.material.map ||
      o.material.transparent ||
      !o.material.isMeshPhongMaterial
    )
      continue;
    o.updateMatrix();
    const geo = o.geometry.clone().applyMatrix4(o.matrix),
      start = xyz.length / 3;
    const att = geo.attributes;
    xyz.push(...att.position.array);
    norm.push(...att.normal.array);
    for (let i = 0; i < att.position.count; i++)
      tint.push(...o.material.color.toArray());
    for (let i = 0; i < (geo.index?.count ?? att.position.count); i++)
      ix.push(start + (geo.index ? geo.index.getX(i) : i));
    g.remove(o);
    geo.dispose();
  }
  if (xyz.length) {
    const geo = new T.BufferGeometry();
    for (const [key, arr] of Object.entries({
      position: xyz,
      normal: norm,
      color: tint,
    }))
      geo.setAttribute(key, new T.Float32BufferAttribute(arr, 3));
    geo.setIndex(ix);
    mesh(
      g,
      geo,
      new T.MeshPhongMaterial({
        vertexColors: true,
        shininess: 25,
        specular: 0x28212a,
      }),
    );
  }
}
function head(p, coat, bridle) {
  const g = group(p);
  form(g, coat, [
    [-0.153, -0.04, 0.018, 0.008],
    [-0.117, -0.041, 0.139, 0.1],
    [0.005, -0.048, 0.19, 0.142],
    [0.142, -0.053, 0.167, 0.133],
    [0.247, -0.063, 0.124, 0.102],
    [0.44, -0.101, 0.087, 0.091],
    [0.556, -0.116, 0.088, 0.098],
    [0.605, -0.113, 0.012, 0.009],
  ]).rotation.z = -0.57;
  oval(g, 0x463137, 0.414, -0.407, 0, 0.147, 0.096, 0.108, -0.57);
  oval(g, white, 0.27, -0.128, 0, 0.296, 0.029, 0.029, -0.8);
  for (const side of [-1, 1]) {
    const ear = oval(
      g,
      coat,
      0.013,
      0.17,
      0.065 * side,
      0.044,
      0.153,
      0.048,
      -0.32,
    );
    ear.rotation.x = side * 0.22;
    oval(g, 0x3c1c1a, 0.037, 0.187, 0.087 * side, 0.015, 0.098, 0.028, -0.32);
    oval(g, dark, 0.126, -0.04, 0.132 * side, 0.045, 0.032, 0.016, 0.11);
    oval(g, white, 0.138, -0.029, 0.146 * side, 0.009, 0.009, 0.006);
    oval(g, 0x1c1315, 0.468, -0.373, 0.095 * side, 0.042, 0.022, 0.011, -0.49);
    fixed(g, dark, 0.009, [0.381, -0.46], [0.49, -0.453], 0.081 * side);
    fixed(g, bridle, 0.017, [-0.057, 0.072], [0.043, -0.186], 0.139 * side);
    fixed(g, bridle, 0.014, [0.043, -0.186], [0.404, -0.416], 0.113 * side);
    fixed(g, bridle, 0.02, [0.321, -0.395], [0.432, -0.241], 0.096 * side);
    fixed(g, bridle, 0.015, [-0.008, 0.084], [0.188, 0.009], 0.117 * side);
    for (const [x, y] of [
      [0.04, -0.182],
      [0.397, -0.421],
    ]) {
      mesh(
        g,
        new T.TorusGeometry(0.031, 0.008, 6, 16),
        brass,
        x,
        y,
        0.126 * side,
      );
    }
  }
  oval(g, 0x1f161c, -0.065, 0.085, 0, 0.138, 0.051, 0.105, 0.47);
  bake(g);
  return g;
}
function fabric(silk, gear, gold) {
  const map = paint(300, 172, (c, w, h) => {
    c.fillStyle = silk;
    c.fillRect(0, 0, w, h);
    c.fillStyle = gear.blanket === "gold" ? "#ffc532" : "#fffae4";
    c.fillRect(0, 0, w, 10);
    c.fillRect(0, h - 12, w, 12);
    for (let j = 0; j < 3; j++) {
      if (gear.blanket === "stars") {
        c.font = "42px Arial";
        c.fillText("★", 6, 56 + j * 45);
      }
      if (gear.blanket === "check")
        for (let k = 0; k < 6; k++)
          c.fillRect(j * 23, k * 23 + 15, ((j + k) % 2) * 23, 23);
      if (gear.blanket === "stripes") c.fillRect(13 + j * 21, 0, 10, h);
      if (gear.blanket === "tiger") {
        c.fillStyle = "#151627";
        c.beginPath();
        c.moveTo(0, j * 49 + 10);
        c.lineTo(92, j * 49 + 40);
        c.lineTo(0, j * 49 + 40);
        c.fill();
      }
    }
    c.fillStyle = "#10263a";
    c.beginPath();
    c.arc(152, 85, 67, 0, tau);
    c.fill();
    c.textAlign = "center";
    c.fillStyle = "#fff8da";
    c.font = "italic 1000 119px Arial";
    c.fillText(gold ? "2" : "7", 148, 125);
  });
  return new T.MeshBasicMaterial({ map });
}
function trunk(root, coat, silk, gear, pace) {
  const g = group(root);
  form(g, coat, [
    [-1.064, 1.292, 0.008, 0.003],
    [-1.003, 1.29, 0.194, 0.177],
    [-0.88, 1.29, 0.301, 0.257],
    [-0.669, 1.288, 0.345, 0.303],
    [-0.44, 1.282, 0.291, 0.261],
    [-0.15, 1.24, 0.314, 0.297],
    [0.142, 1.236, 0.357, 0.334],
    [0.431, 1.269, 0.369, 0.298],
    [0.664, 1.291, 0.322, 0.235],
    [0.81, 1.25, 0.223, 0.167],
    [0.87, 1.27, 0.012, 0.007],
  ]);
  oval(g, leather, -0.063, 1.575, 0, 0.385, 0.067, 0.291, -0.045);
  oval(g, dark, -0.329, 1.615, 0, 0.164, 0.054, 0.239, -0.108);
  const pad = fabric(silk, gear, pace);
  for (const side of [-1, 1]) {
    oval(g, leather, 0.23, 1.241, side * 0.314, 0.034, 0.337, 0.022, -0.096);
    box(g, silk, -0.175, 1.424, 0.293 * side, 0.79, 0.327, 0.067).rotation.z =
      -0.018;
    const cloth = mesh(
      g,
      new T.PlaneGeometry(0.794, 0.328),
      pad,
      -0.176,
      1.425,
      side * 0.36,
    );
    cloth.rotation.y = side < 0 ? Math.PI : 0;
    fixed(g, leather, 0.018, [0.31, 1.534], [0.79, 1.098], 0.25 * side);
    oval(g, brass, 0.64, 1.228, 0.265 * side, 0.041, 0.042, 0.018);
  }
  bake(g);
  return g;
}
function makeLeg(root, coat, gear, silk, index) {
  const front = index >= 2,
    side = index % 2 ? 1 : -1,
    shade = new T.Color(coat).multiplyScalar(side > 0 ? 1 : 0.68);
  const far = side < 0,
    leg = group(root),
    z = side * (front ? 0.177 : 0.182);
  const upper = link(leg, shade, front ? 0.198 : 0.243, 0.113, 1.046, 0.92);
  const lower = link(leg, shade, front ? 0.101 : 0.139, 0.064, 1, 0.89);
  const shin = link(leg, 0x39242a, 0.057, 0.043, 1, 0.87);
  const sockColor =
    gear.wraps === "silk"
      ? silk
      : gear.wraps === "white"
        ? white
        : index === 1 || index === 2
          ? white
          : 0x39242a;
  const sock = link(leg, sockColor, 0.051, 0.048, 1, 0.96);
  const ankle = oval(leg, sockColor, 0, 0, z, 0.06, 0.061, 0.052);
  const kneecap = oval(
    leg,
    shade,
    0,
    0,
    z,
    0.068,
    front ? 0.078 : 0.089,
    0.058,
  );
  const pastern = link(leg, sockColor, 0.048, 0.045);
  const hoof = group(leg);
  mesh(
    hoof,
    new T.CylinderGeometry(0.056, 0.079, 0.11, 14),
    far ? 0x17151b : 0x27212a,
    0,
    0,
    0,
  ).scale.z = 0.87;
  mesh(
    hoof,
    new T.CylinderGeometry(0.08, 0.081, 0.01, 14),
    0x6d6875,
    0,
    -0.05,
    0,
  ).scale.z = 0.88;
  bake(hoof);
  return (l) => {
    const { root: a, middle: b, knee: c, ankle: d, foot: f } = l;
    const top = [
      a[0] + (front ? -0.077 : 0.006),
      a[1] + (front ? 0.139 : 0.031),
    ];
    upper(top, b, z * 0.79, z);
    lower(b, c, z);
    shin(c, d, z);
    sock([c[0] * 0.59 + d[0] * 0.41, c[1] * 0.59 + d[1] * 0.41], d, z);
    kneecap.position.set(...c, z);
    ankle.position.set(...d, z);
    pastern(d, f, z);
    hoof.position.set(...f, z);
    hoof.rotation.z = l.pitch;
  };
}
function rider(root, silk, gear) {
  const torso = link(root, silk, 0.135, 0.149, 1.05, 1.07);
  const seat = oval(root, white, 0, 0, 0, 0.148, 0.125, 0.143);
  const collar = link(root, white, 0.117, 0.111);
  const skull = group(root),
    cap = gear.helmet === "gold" ? 0xffcc38 : silk;
  oval(skull, 0xd69467, 0, 0, 0, 0.11, 0.142, 0.104, -0.2);
  oval(skull, 0x282231, -0.035, 0.002, 0, 0.105, 0.132, 0.11);
  oval(skull, cap, 0, 0.075, 0, 0.141, 0.129, 0.139);
  oval(skull, cap, 0.12, 0.05, 0, 0.099, 0.019, 0.114, -0.061);
  oval(skull, 0x13253c, 0.052, -0.008, 0, 0.098, 0.044, 0.117);
  if (gear.helmet === "stripe")
    oval(skull, white, 0, 0.09, 0, 0.146, 0.126, 0.023);
  for (const s of [-1, 1]) {
    oval(skull, 0x4cacc8, 0.094, -0.002, 0.095 * s, 0.045, 0.023, 0.017);
    if (gear.helmet === "stars")
      oval(skull, white, 0, 0.104, 0.134 * s, 0.033, 0.033, 0.004);
  }
  bake(skull);
  const parts = [-1, 1].map((s) => {
    const thigh = link(root, white, 0.119, 0.078, 1.02),
      boot = link(root, dark, 0.073, 0.049),
      shoe = oval(root, dark, 0, 0, 0, 0.117, 0.051, 0.051, -0.13);
    const strap = link(root, leather, 0.013),
      iron = mesh(root, new T.TorusGeometry(0.072, 0.01, 6, 16), brass);
    const arm = link(root, silk, 0.079, 0.061),
      forearm = link(root, silk, 0.069, 0.045);
    const stripe = link(root, white, 0.07, 0.067),
      glove = oval(root, dark, 0, 0, 0, 0.067, 0.055, 0.052);
    const rein = link(root, leather, 0.009, 0.009, 1, 1);
    return (p) => {
      const { hip, knee, boot: foot, hand, shoulder, elbow, bit } = p;
      thigh(hip, knee, 0.141 * s, 0.344 * s);
      boot(knee, foot, 0.344 * s, 0.363 * s);
      shoe.position.set(foot[0] + 0.045, foot[1], 0.363 * s);
      iron.position.set(foot[0] + 0.06, foot[1] + 0.014, 0.402 * s);
      strap([-0.08, 1.57 + p.bounce], foot, 0.349 * s, 0.394 * s);
      arm(shoulder, elbow, 0.123 * s, 0.206 * s);
      forearm(elbow, hand, 0.206 * s, 0.168 * s);
      stripe(
        [elbow[0] * 0.79 + hand[0] * 0.21, elbow[1] * 0.79 + hand[1] * 0.21],
        [elbow[0] * 0.61 + hand[0] * 0.39, elbow[1] * 0.61 + hand[1] * 0.39],
        s * 0.2,
      );
      glove.position.set(...hand, s * 0.168);
      rein(hand, bit, 0.161 * s, 0.129 * s);
    };
  });
  return (p) => {
    torso(p.hip, p.shoulder, 0);
    collar(p.shoulder, p.skull, 0);
    skull.position.set(...p.skull, 0);
    seat.position.set(...p.hip, 0);
    for (const update of parts) update(p);
  };
}
export function horse(look, pace = false) {
  const root = group(),
    coat = look.coat,
    silk = look.silk,
    gear = look.gear || {};
  const body = trunk(root, coat, silk, gear, pace);
  const neck = link(root, coat, 0.299, 0.127, 1.04, 0.7);
  const face = head(root, coat, dark),
    jockey = rider(root, silk, gear);
  const legs = [0, 1, 2, 3].map((i) => makeLeg(root, coat, gear, silk, i));
  const mane = Array.from({ length: 14 }, (_, i) =>
    oval(
      root,
      gear.mane === "beads" && i % 2 ? silk : dark,
      0,
      0,
      0,
      gear.mane && gear.mane !== "plain" ? 0.049 : 0.145,
      0.046,
      0.062,
    ),
  );
  const tail = Array.from({ length: 12 }, (_, i) =>
    link(
      root,
      i === 1 && gear.tail && gear.tail !== "none" ? silk : dark,
      0.078 - i * 0.0047,
      0.076 - i * 0.0048,
      1,
      1,
    ),
  );
  const bow =
    gear.tail === "bow" ? oval(root, silk, 0, 0, 0, 0.081, 0.125, 0.093) : null;
  function update(h, d, reduced) {
    const phase = reduced ? 0.17 : h.phase,
      run = reduced ? 0 : d.run,
      f = phase * tau,
      power = pace ? 0 : d.power;
    const p = pose(phase, power, run, d.idle, h.stride);
    body.position.y = p.bounce;
    body.rotation.z = p.tilt;
    neck(p.base, p.poll, 0);
    face.position.set(...p.poll, 0);
    face.rotation.z = p.nod;
    for (let i = 0; i < 4; i++) legs[i](p.legs[i]);
    jockey(p);
    for (let i = 0; i < mane.length; i++) {
      const t = i / 14,
        dx = p.poll[0] - p.base[0],
        dy = p.poll[1] - p.base[1];
      mane[i].position.set(
        p.base[0] + dx * t - 0.153 + 0.071 * t,
        p.base[1] +
          dy * t +
          0.224 -
          0.113 * t +
          0.027 * sin(f - i * 0.85) * run,
        0,
      );
      mane[i].rotation.z = 0.17 + sin(f - i * 0.69) * 0.19 * run;
    }
    const x0 = -0.908 * cos(p.tilt) - 1.413 * sin(p.tilt),
      y0 = 1.413 * cos(p.tilt) - 0.908 * sin(p.tilt) + p.bounce;
    let point = [x0, y0];
    for (let i = 0; i < tail.length; i++) {
      const t = (i + 1) / 12;
      const next = [
        x0 - t * (0.48 + 0.632 * run) - 0.043 * sin(t * 3),
        y0 -
          t * (1.04 - 0.78 * run) +
          0.11 * sin(f - 5 * t) * t * run +
          0.075 * sin(t * 5),
      ];
      tail[i](
        [
          point[0] + (point[0] - next[0]) * 0.21,
          point[1] + (point[1] - next[1]) * 0.21,
        ],
        next,
        0,
      );
      if (i === 1 && bow) bow.position.set(...next, 0);
      point = next;
    }
    return p;
  }
  return { root, update };
}
