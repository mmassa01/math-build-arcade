import * as T from "../store/vendor/three.module.min.js";
import { box, geo, bar, paint, batch } from "./garage.mjs?v=thunder1";
const { path, length } = globalThis.ClayDrive;
const pi = Math.PI;
function ribbon(
  root,
  lane,
  y,
  lane2,
  y2,
  material,
  repeat = 1,
  start = 0,
  end = length,
) {
  const p = [],
    uv = [],
    idx = [],
    N = Math.ceil((end - start) / 1.5);
  for (let i = 0; i <= N; i++) {
    const s = start + ((end - start) * i) / N,
      a = path(s, lane),
      b = path(s, lane2);
    p.push(a.x, y, a.z, b.x, y2, b.z);
    uv.push(0, (i / N) * repeat, 1, (i / N) * repeat);
    const j = i * 2;
    if (i > 0) idx.push(j - 2, j - 1, j, j - 1, j + 1, j);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const strip = geo(root, g, material);
  strip.material.side = T.DoubleSide;
  return strip;
}
function bands(g, w, h, stops) {
  const fill = g.createLinearGradient(0, 0, 0, h);
  for (const [y, c] of stops) fill.addColorStop(y, c);
  g.fillStyle = fill;
  g.fillRect(0, 0, w, h);
}
function skyMap(rand) {
  return paint(4096, 1024, (c, w, h) => {
    bands(c, w, h, [
      [0, "#26457e"],
      [0.25, "#4495da"],
      [0.58, "#80c6ee"],
      [0.81, "#ffdaa3"],
      [0.95, "#ff9476"],
      [1, "#b27883"],
    ]);
    for (let i = 0; i < 88; i++) {
      const x = rand() * w,
        y = 230 + rand() * 480;
      for (let j = 0; j < 11; j++) {
        const r = 8 + rand() * 36;
        c.fillStyle = j < 5 ? "#fff4de43" : "#fff7ed25";
        c.beginPath();
        c.ellipse(x + rand() * 219, y + rand() * 29, r * 2.4, r, 0, 0, pi * 2);
        c.fill();
      }
    }
    const x = w * 0.66,
      y = h * 0.785;
    const flare = c.createRadialGradient(x, y, 20, x, y, 483);
    flare.addColorStop(0, "#fffeda");
    flare.addColorStop(0.15, "#ffd87699");
    flare.addColorStop(1, "#ffa65a00");
    c.fillStyle = flare;
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#fffdec";
    c.beginPath();
    c.arc(x, y, 47, 0, pi * 2);
    c.fill();
    for (let i = 0; i < 3; i++) {
      c.fillStyle = ["#ae8083", "#905c69", "#623d4a"][i];
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x <= w + 220;) {
        let y = 852 + i * 50 + rand() * 48;
        c.lineTo(x, y);
        x += 62;
        c.lineTo(x, y - 20);
        c.lineTo(x + 17, y - 25 - rand() * 74);
        c.lineTo(x + 49, y - 46 - rand() * 46);
        c.lineTo(x + 70, y - 39);
        x += 70 + Math.floor(rand() * 70);
      }
      c.lineTo(w, h);
      c.fill();
    }
  });
}
function signs() {
  const t = paint(2048, 128, (c, w, h) => {
    for (let i = 0; i < 4; i++) {
      c.save();
      c.translate(i * 512, 0);
      c.fillStyle = ["#06254d", "#f24a23", "#092753", "#00b1b6"][i];
      c.fillRect(0, 0, 512, h);
      c.fillStyle = "#fff5dc";
      c.font = "italic 1000 69px Arial";
      c.fillText(["THUNDER", "VORTEX", "BOLT  07", "DIRT GP"][i], 16, 89, 375);
      for (let y = 0; y < 6; y++)
        for (let x = 0; x < 5; x++)
          if ((x + y) % 2) c.fillRect(402 + x * 22, y * 22, 22, 22);
      c.restore();
    }
  });
  t.wrapT = T.RepeatWrapping;
  return t;
}
function crowdMap(rand) {
  const map = paint(1024, 512, (c, w, h) => {
    c.fillStyle = "#1b2234";
    c.fillRect(0, 0, w, h);
    for (let j = 0; j < 18; j++) {
      c.fillStyle = "#45546a";
      c.fillRect(0, j * 29, 1024, 4);
      for (let i = 0; i < 80; i++) {
        if (i % 27 < 3 || rand() < 0.11) continue;
        const x = i * 13 + rand() * 5,
          y = j * 29 + rand() * 8;
        c.fillStyle = ["#f5d295", "#faa681", "#ba6f52", "#693e34"][
          Math.floor(rand() * 4)
        ];
        c.fillRect(x + 2, y, 7, 8);
        c.fillStyle = [
          "#ea293e",
          "#248ad0",
          "#f3d52a",
          "#1a4159",
          "#ffffff",
          "#00d3ce",
          "#ff913b",
        ][Math.floor(rand() * 7)];
        c.fillRect(x, y + 7, 11, 14);
        c.fillRect(x + 1, y - 1, 9, 3);
      }
    }
  });
  map.wrapS = T.RepeatWrapping;
  return map;
}
function stands(root, rand) {
  const map = crowdMap(rand);
  const fence = paint(64, 64, (c) => {
    c.strokeStyle = "#32425a98";
    c.lineWidth = 1.4;
    for (let i = -64; i <= 64; i += 16) {
      c.beginPath();
      c.moveTo(i, 0);
      c.lineTo(i + 64, 64);
      c.moveTo(i, 64);
      c.lineTo(i + 64, 0);
      c.stroke();
    }
  });
  fence.wrapS = fence.wrapT = T.RepeatWrapping;
  const m = signs();
  const ad = ribbon(
    root,
    9,
    0.14,
    9,
    1.27,
    new T.MeshBasicMaterial({ map: m }),
    12,
  );
  // Text runs along the wall rather than across its height.
  const uv = ad.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, -uv.getY(i), uv.getX(i));
  m.wrapS = T.RepeatWrapping;
  const net = ribbon(
    root,
    9.14,
    1.35,
    9.14,
    4.65,
    new T.MeshBasicMaterial({
      map: fence,
      transparent: true,
      depthWrite: false,
    }),
    106,
  );
  net.renderOrder = 1;
  for (let d = 0; d < length; d += length / 2) {
    const begin = d + 3,
      end = d + 123;
    const crowd = ribbon(
      root,
      12,
      1.4,
      21,
      9,
      new T.MeshBasicMaterial({ map }),
      3.5,
      begin,
      end,
    );
    const uv = crowd.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i));
    for (const [x, h, x2, h2, c] of [
      [21, 0, 21, 11, 0x29334a],
      [12, 0, 12, 1.4, 0x282e3a],
      [11, 10.1, 22, 11, 0x12213a],
      [10.9, 9.8, 10.9, 10.34, 0xff6240],
      [11, 9.74, 11, 9.83, 0xfffcdc],
    ])
      ribbon(root, x, h, x2, h2, c, 1, begin, end);
    for (let s = begin; s <= end; s += 10) {
      const p = path(s, 12);
      bar(root, [p.x, 0, p.z], [p.x, 10.3, p.z], 0.093, 0x6a7080);
    }
  }
}
function lights(root) {
  const inst = new T.InstancedMesh(
    new T.SphereGeometry(0.21, 7, 5),
    new T.MeshBasicMaterial({ color: 0xfffdee }),
    16 * 21,
  );
  let n = 0;
  for (let k = 0; k < 16; k++) {
    const p = path((k * length) / 16, 12),
      g = new T.Group();
    root.add(g);
    g.position.set(p.x, 0, p.z);
    g.rotation.y = p.angle;
    box(g, 0, 7, 0, 0.22, 14, 0.22, 0x273347);
    box(g, 0, 14, 0, 0.43, 1.94, 4.5, 0x343748);
    g.updateMatrix();
    for (let a = -3; a <= 3; a++)
      for (let b = -1; b <= 1; b++) {
        inst.setMatrixAt(
          n++,
          new T.Matrix4()
            .makeTranslation(-0.28, 14 + b * 0.57, a * 0.607)
            .premultiply(g.matrix),
        );
      }
    flatten(root, g);
  }
  root.add(inst);
}
function flatten(root, g) {
  g.updateMatrix();
  for (const m of [...g.children]) {
    m.applyMatrix4(g.matrix);
    root.add(m);
  }
  root.remove(g);
}
export function speedway(scene) {
  const world = new T.Group();
  scene.add(world);
  let seed = 103;
  const rand = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const sky = geo(
    scene,
    new T.SphereGeometry(370, 64, 20, 0, 2 * pi, 0, pi * 0.535),
    new T.MeshBasicMaterial({
      map: skyMap(rand),
      side: T.BackSide,
      fog: false,
      depthWrite: false,
    }),
  );
  const skyUV = sky.geometry.attributes.uv;
  for (let i = 0; i < skyUV.count; i++)
    skyUV.setY(i, Math.min(1, skyUV.getY(i) * 3.1));
  scene.fog = new T.FogExp2(0xffc59c, 0.0098);
  scene.add(new T.HemisphereLight(0xfff4f0, 0xe6a988, 1.7));
  const sun = new T.DirectionalLight(0xffedd2, 2.11);
  sun.position.set(-9, 12, 5);
  scene.add(sun);
  const rim = new T.DirectionalLight(0xb3dcff, 1.1);
  rim.position.set(5, 2, -5);
  scene.add(rim);
  const tex = new T.TextureLoader().load(
    new URL("./art/clay-v42.webp", import.meta.url).href,
  );
  tex.wrapS = tex.wrapT = T.MirroredRepeatWrapping;
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.repeat.x = 2;
  ribbon(
    world,
    -9,
    0,
    9,
    0,
    new T.MeshLambertMaterial({ map: tex, color: 0xfcdbc1 }),
    52,
  );
  const streak = paint(1024, 1024, (c, w, h) => {
    for (const mid of [252, 385, 602, 745]) {
      const g = c.createLinearGradient(mid - 100, 0, mid + 100, 0);
      g.addColorStop(0, "#380f1100");
      g.addColorStop(0.5, "#37132445");
      g.addColorStop(1, "#29091400");
      c.fillStyle = g;
      c.fillRect(mid - 100, 0, 200, h);
    }
    for (let i = 0; i < 400; i++) {
      c.strokeStyle = i % 4 ? "#4e202435" : "#ffcd8e57";
      c.lineWidth = 0.5 + rand() * 3;
      const x = rand() * w,
        y = rand() * h;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + rand() * 7, y + rand() * 390);
      c.stroke();
    }
  });
  streak.wrapT = T.RepeatWrapping;
  ribbon(
    world,
    -9,
    0.006,
    9,
    0.006,
    new T.MeshBasicMaterial({
      map: streak,
      transparent: true,
      depthWrite: false,
    }),
    16,
  );
  box(world, 0, -0.32, 0, 370, 0.46, 396, 0x79833c);
  for (const [a, b, c, d, e] of [
    [-9, 0.01, -8.8, 0.01, 0xffe1aa],
    [8.35, 0.01, 8.53, 0.01, 0xf1c386],
    [9.04, 0, 9.04, 1.4, 0xe7e3dc],
    [9, 1.33, 9.4, 1.38, 0xe2d3ca],
    [-10, 0.02, -10.35, 0.16, 0xce9c62],
  ])
    ribbon(world, a, b, c, d, e);
  for (let i = 0; i < 110; i++) {
    const p = path((i * length) / 110, 9.15);
    box(world, p.x, 2.99, p.z, 0.083, 3.44, 0.083, 0x383242);
    if (i % 2 === 0) {
      const r = path((i * length) / 110, -9.77);
      geo(
        world,
        new T.CylinderGeometry(0.54, 0.62, 0.4, 16),
        i % 4 ? 0xf15b41 : 0xffefcf,
        r.x,
        0.2,
        r.z,
      );
    }
  }
  for (let j = 0; j < 3; j++)
    for (let k = 0; k < 36; k++) {
      const p = path(55 + j * 0.5, k * 0.5 - 8.75);
      box(
        world,
        p.x,
        0.013,
        p.z,
        0.504,
        0.012,
        0.502,
        (k + j) % 2 ? 0x30252c : 0xfff0da,
      );
    }
  // Track marshal lights, pennants and gantry span the start straight.
  for (const s of [55, 55 + length * 0.5]) {
    const p = path(s),
      g = new T.Group();
    world.add(g);
    g.position.set(p.x, 0, p.z);
    g.rotation.y = p.angle;
    for (const a of [-1, 1]) {
      box(g, a * 9.4, 3.85, 0, 0.55, 7.7, 0.62, 0x172237);
      box(g, a * 9.38, 3.9, 0.33, 0.39, 7.52, 0.03, 0xe34a1e);
    }
    box(g, 0, 7.44, 0, 19.6, 1.95, 0.49, 0x13203d);
    const banner = paint(1536, 156, (c, w, h) => {
      c.fillStyle = "#112144";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#ffd444";
      for (let j = 0; j < 4; j++)
        for (let k = 0; k < 39; k++)
          if ((k < 7 || k > 31) && (j + k) % 2)
            c.fillRect(k * 39, j * 39, 39, 39);
      c.textAlign = "center";
      c.font = "italic 1000 108px Arial";
      c.fillStyle = "#fff";
      c.fillText("THUNDER  VALLEY", w / 2, 116, 939);
    });
    geo(
      g,
      new T.PlaneGeometry(19.5, 1.94),
      new T.MeshBasicMaterial({ map: banner }),
      0,
      7.44,
      0.26,
    );
    for (let i = -2; i <= 2; i++)
      box(g, i * 0.79, 6.28, 0, 0.57, 0.21, 0.24, 0x00ffa8);
    flatten(world, g);
  }
  for (let i = 0; i < 49; i++) {
    const p = path((length * i) / 49, -19 - rand() * 9);
    const tent = new T.Group();
    tent.position.set(p.x, 0, p.z);
    tent.rotation.y = p.angle;
    world.add(tent);
    box(tent, -0.75, 0.93, 0, 1.42, 1.94, 4.28, 0x263447);
    for (const a of [-1, 1]) {
      box(tent, 1.63, 1, 1.71 * a, 0.087, 2.2, 0.087, 0xaaaaaa);
      box(tent, 0, 1, 1.8 * a, 3.37, 1.92, 0.085, 0xe8deca);
    }
    box(tent, 0.68, 0.38, 0, 1.49, 0.64, 2.35, 0x534b4d);
    box(tent, 0.68, 0.72, 0, 1.48, 0.12, 2.42, 0xffeaac);
    box(tent, 0, 2, 0, 3.62, 0.31, 3.94, 0xfaf5ed);
    flatten(world, tent);
    geo(
      world,
      new T.CylinderGeometry(0.4, 3.62, 1.3, 4),
      [0x2170d6, 0xe52d42, 0xffda4c][i % 3],
      p.x,
      2.67,
      p.z,
    ).rotation.y = pi / 4 + p.angle;
  }
  for (let k = 0; k < 90; k++) {
    const p = path((length * k) / 90, 10.3);
    const pole = new T.Group();
    world.add(pole);
    pole.position.set(p.x, 0, p.z);
    pole.rotation.y = p.angle;
    box(pole, 0, 3, 0, 0.075, 6.91, 0.075, 0x464350);
    box(
      pole,
      0,
      5.87,
      0.92,
      0.067,
      1.1,
      1.83,
      [0xff4c21, 0x0c69c2, 0xffb90e][k % 3],
    );
    box(pole, 0, 5.56, 0.92, 0.077, 0.18, 1.83, 0xffffff);
    flatten(world, pole);
  }
  stands(world, rand);
  lights(world);
  batch(world);
  return sky;
}
