import * as T from "../store/vendor/three.module.min.js";
const white = 0xffffff,
  black = 0x131826,
  chrome = 0x9aa9ba;
export function paint(w, h, fn) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  fn(c.getContext("2d"), w, h);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
export function geo(parent, g, color, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(
    g,
    color?.isMaterial
      ? color
      : new T.MeshPhongMaterial({ color, shininess: 24 }),
  );
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
export function box(p, x, y, z, w, h, d, color) {
  return geo(p, new T.BoxGeometry(w, h, d), color, x, y, z);
}
export function bar(p, a, b, r, col) {
  const start = new T.Vector3(...a),
    end = new T.Vector3(...b),
    v = end.sub(start);
  const t = geo(
    p,
    new T.CylinderGeometry(r, r, v.length(), 8),
    col,
    ...start.addScaledVector(v, 0.5).toArray(),
  );
  t.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize());
  return t;
}
// Bake static parts into one set of indexed buffers per material family.
export function batch(parent) {
  const items = parent.children.filter(
    (i) =>
      i.isMesh &&
      !i.material.map &&
      i.material.isMeshPhongMaterial &&
      !i.material.transparent,
  );
  if (items.length < 2) return;
  let xyz = [],
    normal = [],
    color = [],
    indices = [];
  for (const m of items) {
    m.updateMatrix();
    const g = m.geometry.clone().applyMatrix4(m.matrix),
      a = g.attributes,
      n = a.position.count,
      offset = xyz.length / 3;
    xyz.push(...a.position.array);
    normal.push(...a.normal.array);
    for (let j = 0; j < n; j++) color.push(...m.material.color.toArray());
    for (let j = 0; j < (g.index?.count ?? n); j++)
      indices.push(offset + (g.index ? g.index.getX(j) : j));
    parent.remove(m);
    g.dispose();
  }
  const g = new T.BufferGeometry();
  for (const [key, a] of Object.entries({ position: xyz, normal, color }))
    g.setAttribute(key, new T.Float32BufferAttribute(a, 3));
  g.setIndex(indices);
  return geo(
    parent,
    g,
    new T.MeshPhongMaterial({
      vertexColors: true,
      shininess: 27,
      specular: 0x363442,
    }),
  );
}
const group = (p) => {
  const g = new T.Group();
  p.add(g);
  return g;
};
function tireMap() {
  const t = paint(1024, 256, (c, w, h) => {
    c.fillStyle = "#25232a";
    c.fillRect(0, 0, w, h);
    for (let i = -1; i < 33; i++)
      for (let r = 0; r < 5; r++) {
        const x = i * 32 + (r % 2) * 16,
          y = r * 51;
        c.fillStyle = "#0d0c13";
        c.fillRect(x, y, 32, 51);
        c.save();
        c.translate(x, y);
        c.transform(1, 0, (r - 2) * 0.085, 1, 0, 0);
        c.fillStyle = r % 2 ? "#353136" : "#393437";
        c.fillRect(1, 1, 28, 46);
        c.fillStyle = "#544b47";
        c.fillRect(1, 2, 3, 42);
        c.restore();
      }
    for (let i = 0; i < 2900; i++) {
      c.fillStyle = i % 3 ? "#ca86562c" : "#100f193b";
      c.fillRect(
        Math.random() * w,
        Math.random() * h,
        Math.random() * 6,
        Math.random() * 5,
      );
    }
  });
  t.wrapS = T.RepeatWrapping;
  return t;
}
let rubber, sideMap, shadow;
function wheel(root, side, rear, closed, trim) {
  const mount = group(root),
    spin = group(mount);
  const r = closed
    ? rear
      ? 0.41
      : 0.37
    : rear
      ? side > 0
        ? 0.53
        : 0.495
      : 0.355;
  const width = closed ? 0.335 : rear ? 0.59 : 0.315;
  rubber ??= tireMap();
  sideMap ??= paint(256, 256, (c, w, h) => {
    c.fillStyle = "#1c1c23";
    c.fillRect(0, 0, w, h);
    c.translate(128, 128);
    c.lineWidth = 3;
    c.strokeStyle = "#44404a";
    for (const r of [82, 114]) {
      c.beginPath();
      c.arc(0, 0, r, 0, Math.PI * 2);
      c.stroke();
    }
    c.font = "900 19px Arial";
    c.fillStyle = "#fff2d5";
    c.textAlign = "center";
    for (let i = 0; i < 2; i++) {
      c.save();
      c.rotate(-0.64);
      for (const l of "VORTEX") {
        c.fillText(l, 0, -87);
        c.rotate(0.25);
      }
      c.restore();
      c.rotate(Math.PI);
    }
  });
  // Rounded bead and shoulder, tread around the spin axis, recessed alloy wheel.
  const pts = [
    [-0.5, 0.84],
    [-0.494, 0.93],
    [-0.434, 0.994],
    [-0.265, 1],
    [0.265, 1],
    [0.434, 0.994],
    [0.494, 0.93],
    [0.5, 0.84],
  ].map(([x, y]) => new T.Vector2(r * y, width * x));
  const tire = geo(
    spin,
    new T.LatheGeometry(pts, 48),
    new T.MeshPhongMaterial({ map: rubber, specular: 0x121015, shininess: 7 }),
  );
  tire.rotation.z = -Math.PI / 2;
  const sidewall = new T.MeshPhongMaterial({ map: sideMap, shininess: 9 });
  for (const dir of [-1, 1]) {
    const x = dir * width * 0.495;
    const wall = geo(
      spin,
      new T.CircleGeometry(0.88 * r, 40),
      sidewall,
      x,
      0,
      0,
    );
    wall.rotation.y = (dir * Math.PI) / 2;
    const hub = geo(
      spin,
      new T.CylinderGeometry(r * 0.56, r * 0.56, width * 0.14, 32),
      black,
      x,
      0,
      0,
    );
    hub.rotation.z = Math.PI / 2;
    const rim = geo(
      spin,
      new T.TorusGeometry(0.54 * r, r * 0.054, 6, 36),
      dir === side ? trim : chrome,
      x * 1.13,
      0,
      0,
    );
    rim.rotation.y = Math.PI / 2;
    for (let j = 0; j < 6; j++) {
      const a = (j * Math.PI) / 3;
      box(
        spin,
        x * 1.13,
        Math.sin(a) * r * 0.32,
        Math.cos(a) * r * 0.32,
        0.026,
        r * 0.106,
        r * 0.43,
        0x808796,
      ).rotation.x = -a;
    }
    bar(spin, [0, 0, 0], [x * 1.25, 0, 0], r * 0.166, 0xc4ccde);
  }
  batch(spin);
  const pad = shade(root, width * 2.5, r * 2, 0.88);
  return { mount, spin, side, rear, r, pad };
}
function shade(p, w, h, opacity) {
  shadow ??= paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "#180b08");
    g.addColorStop(0.58, "#1b0a09cd");
    g.addColorStop(1, "#23120d00");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const o = geo(
    p,
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({
      transparent: true,
      map: shadow,
      depthWrite: false,
      opacity,
    }),
    0,
    0.014,
    0,
  );
  o.rotation.x = -Math.PI / 2;
  return o;
}
function livery(col, accent, number, word) {
  const map = paint(512, 150, (ctx, w, h) => {
    ctx.fillStyle = "#091428";
    ctx.fillRect(0, 0, w, h);
    ctx.transform(1, 0, -0.27, 1, 34, 0);
    for (const [x, l, c] of [
      [-80, 224, col],
      [144, 11, "white"],
      [164, 24, accent],
      [416, 10, accent],
      [438, 100, col],
    ]) {
      ctx.fillStyle = c;
      ctx.fillRect(x, 0, l, h);
    }
    ctx.fillStyle = "#0e1632";
    ctx.font = "1000 124px Arial";
    ctx.fillText(number, 0, 119, 135);
    ctx.fillStyle = "#fff";
    ctx.fillText(number, -5, 113, 135);
    ctx.font = "1000 61px Arial";
    ctx.fillText(word, 206, 87, 196);
    ctx.fillStyle = accent;
    ctx.fillRect(209, 100, 182, 9);
  });
  return new T.MeshPhongMaterial({ map, emissiveMap: map, emissive: 0x444444 });
}
export function makeCar(gold, gear) {
  const root = new T.Group(),
    body = group(root),
    model = gold ? "" : gear?.model,
    closed = ["rally", "stock", "rocket"].includes(model),
    buggy = model === "buggy",
    col = gold ? "#ffab00" : gear?.model ? gear.color : "#0072ff",
    accent = gold
      ? "#ff5020"
      : gear?.trim?.id?.endsWith("neon")
        ? gear.trim.color
        : "#00edff",
    num = gold ? "24" : "07",
    word = gold ? "GOLD" : "BOLT",
    logo = livery(col, accent, num, word);
  const tires = [];
  shade(root, 3.4, 5.2, 0.78);
  box(body, 0, 0.46, 0, 1.05, 0.32, 3.34, black);
  box(body, 0, 0.73, -0.56, 1.05, 0.52, 2.12, col);
  for (const rear of [false, true]) {
    bar(
      body,
      [-1, 0.42, rear ? 1.04 : -1.13],
      [1, 0.42, rear ? 1.04 : -1.13],
      0.066,
      black,
    );
    for (const side of [-1, 1]) {
      const wh = wheel(root, side, rear, closed, accent);
      wh.mount.position.set(
        side * (closed ? 0.89 : rear ? 1.03 : 0.98),
        wh.r,
        rear ? 1.04 : -1.13,
      );
      wh.pad.position.set(wh.mount.position.x, 0.022, wh.mount.position.z);
      tires.push(wh);
      bar(
        body,
        [side * 0.39, 0.36, 0],
        [side * 0.92, 0.39, wh.mount.position.z],
        0.033,
        chrome,
      );
      bar(
        body,
        [side * 0.43, 0.92, wh.mount.position.z * 0.56],
        [side * 0.84, 0.41, wh.mount.position.z],
        0.05,
        0xb7b9c2,
      );
    }
  }
  if (!closed) {
    // Cage, driver, fuel cell, rear push bar, split exhaust headers.
    box(body, 0, 1.08, 0.16, 0.84, 0.75, 1.04, 0x121c2a);
    geo(body, new T.SphereGeometry(0.253, 16, 10), white, 0, 1.404, 0.16);
    for (const a of [-1, 1]) {
      const x = 0.48 * a;
      bar(body, [x, 0.65, -0.91], [x, 1.66, -0.28], 0.047, black);
      bar(body, [x, 1.66, -0.28], [x, 1.66, 0.56], 0.047, chrome);
      bar(body, [x, 1.66, 0.56], [x, 0.49, 1.44], 0.047, black);
      bar(body, [x, 1.66, 0.55], [-x, 0.66, 0.65], 0.035, chrome);
      bar(body, [x, 0.58, 1.1], [x, 0.55, 1.88], 0.036, chrome);
      bar(body, [x, 0.48, -0.65], [a * 1.06, 0.44, 0.49], 0.047, black);
      bar(body, [x, 0.47, 0.58], [a * 1.06, 0.44, 0.49], 0.04, chrome);
      for (let j = 0; j < 3; j++)
        bar(
          body,
          [x, 0.84, -0.95 + j * 0.2],
          [0.71 * a, 0.47, -0.19 + j * 0.17],
          0.057,
          0xabb2c3,
        );
      bar(
        body,
        [0.71 * a, 0.47, -0.24],
        [0.72 * a, 0.46, 0.59],
        0.086,
        0x514b51,
      );
      box(body, x, 0.84, -0.14, 0.12, 0.22, 1.55, accent);
      box(body, a * 0.41, 0.95, 1.09, 0.054, 0.28, 0.63, black).rotation.x =
        0.4;
    }
    bar(body, [-0.48, 0.55, 1.88], [0.48, 0.55, 1.88], 0.042, chrome);
    for (const a of [-1, 1]) {
      bar(body, [a * 0.25, 0.35, 1.77], [a * 0.51, 0.74, 1.48], 0.036, chrome);
      box(body, a * 0.38, 0.85, 1.55, 0.12, 0.13, 0.16, 0xff3620);
      bar(body, [a * 0.48, 0.62, 1.62], [a * 0.85, 0.47, 1.044], 0.033, chrome);
      bar(body, [a * 0.386, 0.96, 1.06], [a * 0.68, 0.48, 1.04], 0.074, accent);
      for (let j = 0; j < 6; j++)
        bar(
          body,
          [a * (0.394 + 0.04 * j), 0.941 - 0.063 * j, 1.06],
          [a * (0.411 + 0.04 * j), 0.919 - 0.063 * j, 1.055],
          0.084,
          black,
        );
    }
    const tank = geo(
      body,
      new T.SphereGeometry(1, 20, 13),
      col,
      0,
      0.816,
      1.12,
    );
    tank.scale.set(0.48, 0.47, 0.64);
    box(body, 0, 0.8, 1.74, 0.675, 0.305, 0.072, black);
    geo(body, new T.PlaneGeometry(0.65, 0.28), logo, 0, 0.8, 1.78);
    box(body, 0, 1.286, 1.12, 0.25, 0.042, 0.26, black);
    box(body, 0, 0.48, -1.77, 1.61, 0.12, 0.51, col).rotation.x = 0.22;
  } else {
    const style = model === "stock",
      rally = model === "rally";
    box(body, 0, 0.68, 0, 1.77, 0.54, 3.56, col);
    box(body, 0, 0.95, -0.09, 1.68, 0.18, 3.14, col);
    const cab = geo(
      body,
      new T.CylinderGeometry(0.86, 1.22, rally ? 0.7 : 0.52, 4),
      0x162844,
      0,
      1.18,
      0.18,
    );
    cab.rotation.y = Math.PI / 4;
    cab.scale.z = rally ? 1.39 : 1.06;
    box(
      body,
      0,
      rally ? 1.55 : 1.44,
      0.17,
      1.37,
      0.076,
      rally ? 1.78 : 1.34,
      col,
    );
    box(body, 0, 0.682, 1.796, 1.78, 0.35, 0.05, black);
    geo(body, new T.PlaneGeometry(0.92, 0.28), logo, 0, 0.7, 1.825);
    for (const a of [-1, 1]) {
      box(body, 0.68 * a, 0.73, 1.84, 0.362, 0.14, 0.051, 0xff2831);
      box(body, a * 0.89, 0.59, 0, 0.08, 0.23, 1.37, style ? white : accent);
      box(body, 0.27 * a, 1.051, -1.23, 0.16, 0.04, 0.74, white);
    }
  }
  const high = !closed && !buggy,
    height = high ? 2.02 : buggy ? 1.65 : model === "rally" ? 1.62 : 1.32,
    z = high ? 0.19 : 1.48;
  const wide = high ? 2.05 : 1.87,
    deep = high ? 1.51 : 0.48;
  for (const a of [-1, 1]) {
    bar(
      body,
      [0.44 * a, 0.89, z + 0.14],
      [0.68 * a, height, z + 0.1],
      0.036,
      black,
    );
    if (high)
      bar(
        body,
        [0.44 * a, 1.3, -0.35],
        [0.64 * a, height, -0.47],
        0.032,
        chrome,
      );
    box(
      body,
      a * wide * 0.5,
      height + 0.081,
      z,
      0.048,
      high ? 0.56 : 0.24,
      deep + 0.06,
      col,
    ).rotation.x = -0.086;
    if (high) {
      const side = geo(
        body,
        new T.PlaneGeometry(deep, 0.49),
        logo,
        a * (wide * 0.5 + 0.026),
        height + 0.1,
        z,
      );
      side.rotation.y = (a * Math.PI) / 2;
    }
  }
  box(body, 0, height, z, wide, 0.126, deep, col).rotation.x = -0.16;
  box(body, 0, height + 0.043, z + deep * 0.48, wide, 0.09, 0.11, accent);
  box(body, 0, height + 0.168, z + deep * 0.5, wide, 0.32, 0.05, black);
  geo(
    body,
    new T.PlaneGeometry(wide * 0.99, 0.309),
    logo,
    0,
    height + 0.17,
    z + deep * 0.5 + 0.026,
  );
  if (high) {
    const plate = geo(
      body,
      new T.PlaneGeometry(wide * 0.97, deep * 0.86),
      logo,
      0,
      height + 0.084,
      z,
    );
    plate.rotation.x = -Math.PI / 2 - 0.16;
  }
  if (!gold && gear?.trim?.id?.endsWith("neon")) {
    const glow = shade(root, 3.9, 4.5, 0.52);
    glow.material.color.set(accent).multiplyScalar(12);
    glow.material.blending = T.AdditiveBlending;
    glow.position.y = 0.027;
  }
  if (!gold && gear?.trim?.id?.endsWith("stars")) {
    const badge = paint(128, 128, (c) => {
      c.font = "110px Arial";
      c.fillStyle = "#ffe16b";
      c.fillText("★", 6, 101);
    });
    geo(
      body,
      new T.PlaneGeometry(0.32, 0.32),
      new T.MeshBasicMaterial({ map: badge, transparent: true }),
      0.03,
      height + 0.165,
      z + deep * 0.5 + 0.033,
    );
  }
  batch(body);
  return { root, body, tires, high };
}
export function driveCar(car, c, d, low) {
  const hit = c.gold ? 0 : d.lift;
  car.root.position.set(c.x, 0, c.z);
  car.root.rotation.y = c.angle + c.slide;
  car.body.rotation.z = -c.lean;
  car.body.rotation.x = low ? 0 : hit * 0.054 + 0.006 * Math.sin(c.front * 2.1);
  car.body.position.y = low
    ? 0
    : 0.014 * Math.sin(c.front * 2.75) +
      0.009 * Math.cos(c.front * 4.75) -
      hit * 0.045;
  for (const w of car.tires) {
    w.mount.rotation.y = w.rear ? 0 : c.steer;
    w.spin.rotation.x = -(w.rear ? c.rear : c.front) / w.r;
  }
}
