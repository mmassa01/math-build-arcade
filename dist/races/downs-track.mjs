import * as T from "../store/vendor/three.module.min.js";
import {
  group,
  oval,
  box,
  mesh,
  paint,
  bake,
} from "./thoroughbred.mjs?v=derby1";
import { clamp, cycle, tau } from "./gallop.mjs?v=derby1";
const mod = (x, d) => cycle(x / d) * d;
function seeded() {
  let state = 315;
  return () =>
    (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
}
function surface() {
  const rand = seeded();
  const tile = paint(1024, 1024, (c, w, h) => {
    c.fillStyle = "#bc6943";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = i % 2 ? "#fbb56814" : "#4e1f1c0d";
      c.fillRect(0, rand() * h, w, 1 + rand() * 17);
    }
    for (let i = 0; i < 87000; i++) {
      c.fillStyle = ["#8437193d", "#ffdf9952", "#561f2327", "#ffac713b"][i % 4];
      c.fillRect(rand() * w, rand() * h, rand() * 4 + 1, rand() * 2.2 + 0.5);
    }
    for (let i = 0; i < 290; i++) {
      const x = rand() * w,
        y = rand() * h;
      c.beginPath();
      c.ellipse(x, y, rand() * 11 + 8, 5, rand() * 0.35 - 0.16, -2.1, 2.1);
      c.strokeStyle = "#642a2d40";
      c.lineWidth = 2.7;
      c.stroke();
      c.strokeStyle = "#ffdd893b";
      c.lineWidth = 1;
      c.stroke();
    }
  });
  tile.anisotropy = 8;
  tile.wrapS = tile.wrapT = T.RepeatWrapping;
  return tile;
}
function back(scene, texture) {
  const banner = new T.MeshBasicMaterial({ map: texture, side: T.DoubleSide });
  texture.wrapS = T.MirroredRepeatWrapping;
  texture.repeat.set(12, 0.455);
  texture.offset.set(0.5, 0.545);
  mesh(scene, new T.PlaneGeometry(355, 4.45), banner, 0, 2.225, -18);
  const sky = paint(32, 512, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#228bea");
    g.addColorStop(0.47, "#66c4ff");
    g.addColorStop(1, "#fff4d4");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
  const end = mesh(
    scene,
    new T.PlaneGeometry(270, 61),
    new T.MeshBasicMaterial({ map: sky, fog: false }),
    72,
    12,
    0,
  );
  end.rotation.y = -Math.PI / 2;
  const treeMat = new T.MeshLambertMaterial({ color: 0xffffff });
  const trees = new T.InstancedMesh(
    new T.DodecahedronGeometry(1, 1),
    treeMat,
    330,
  );
  const rnd = seeded(),
    temp = new T.Object3D();
  for (let i = 0; i < 330; i++) {
    const r = 1.4 + rnd() * 2.5;
    if (i < 165)
      temp.position.set(57 + rnd() * 12, rnd() * 3, -55 + 110 * rnd());
    else temp.position.set(-120 + 240 * rnd(), 2.3 + 2 * rnd(), 18 + rnd() * 4);
    temp.scale.set(r * 0.8, r, r);
    temp.rotation.y = rnd() * 3;
    temp.updateMatrix();
    trees.setMatrixAt(i, temp.matrix);
    trees.setColorAt(
      i,
      new T.Color([0x569745, 0x226744, 0x698f32, 0x244f41][i % 4]),
    );
  }
  scene.add(trees);
}
function pennants(scene) {
  const groupRow = group(scene);
  for (let i = -10; i < 11; i++) {
    const x = i * 5.5,
      side = i % 2 === 0;
    box(groupRow, 0xfbefe1, x, 1.09, -11.6, 0.052, 2.18, 0.052);
    oval(groupRow, 0xffbd3a, x, 2.215, -11.6, 0.085, 0.085, 0.085);
    box(
      groupRow,
      side ? 0x03655c : 0xf5af1f,
      x - 0.42,
      1.835,
      -11.59,
      0.81,
      0.535,
      0.03,
    );
    box(groupRow, 0xfff4c4, x - 0.413, 1.67, -11.565, 0.799, 0.06, 0.014);
  }
  bake(groupRow);
  return groupRow;
}
function roseHedge(scene) {
  const rand = seeded(),
    map = paint(1024, 128, (c, w, h) => {
      c.fillStyle = "#347142";
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 8800; i++) {
        const x = rand() * w,
          y = rand() * h;
        c.fillStyle = ["#104239", "#1c6249", "#307146", "#579b3c", "#90ad44"][
          i % 5
        ];
        c.beginPath();
        c.ellipse(x, y, 2 + rand() * 6, 3.8, rand() * 4, 0, tau);
        c.fill();
      }
      for (let i = 0; i < 280; i++) {
        const x = rand() * w,
          y = rand() * 55 + 7;
        c.fillStyle = ["#ff4f42", "#ffa924", "#fff8e1"][i % 3];
        c.beginPath();
        c.arc(x, y, rand() * 4 + 2, 0, tau);
        c.fill();
      }
    });
  map.wrapS = T.RepeatWrapping;
  map.repeat.x = 26;
  mesh(
    scene,
    new T.PlaneGeometry(156, 0.67),
    new T.MeshBasicMaterial({ map }),
    0,
    0.34,
    -11,
  );
  box(scene, 0x49813d, 0, 0.646, -11.5, 156, 0.12, 0.98);
  return map;
}
export function course(scene) {
  scene.background = new T.Color(0x73c4fb);
  const skyLight = new T.HemisphereLight(0xfffaf2, 0xffc196, 1.25);
  scene.add(skyLight);
  const sun = new T.DirectionalLight(0xfff2d5, 2.24);
  sun.position.set(-6, 9, 5);
  scene.add(sun);
  const rim = new T.DirectionalLight(0xffe6ae, 1.64);
  rim.position.set(1, 6, -6);
  scene.add(rim);
  scene.fog = new T.Fog(0xffead3, 29, 88);
  const sand = surface();
  sand.repeat.set(21, 2);
  const track = mesh(
    scene,
    new T.PlaneGeometry(168, 16),
    new T.MeshLambertMaterial({ map: sand }),
    0,
    0,
    -3.4,
  );
  track.rotation.x = -Math.PI * 0.5;
  box(scene, 0x77b644, 0, -0.065, 0, 185, 0.11, 94);
  const flags = pennants(scene),
    hedge = roseHedge(scene);
  const pano = new T.TextureLoader().load(
    new URL("./horse-art/championship-course-v37.webp", import.meta.url).href,
  );
  back(scene, pano);
  const rails = group(scene),
    posts = group(scene);
  for (const z of [-9.61, 3.62]) {
    box(rails, 0xfff9dd, 0, 0.866, z, 162, 0.092, 0.134);
    box(rails, 0xe8d6af, 0, 0.435, z, 162, 0.049, 0.082);
    for (let n = -25; n <= 25; n++) {
      box(posts, 0xfef9e8, n * 3, 0.41, z, 0.095, 0.89, 0.105);
      box(posts, 0x095551, n * 3, 0.793, z, 0.115, 0.105, 0.126);
    }
  }
  for (const z of [-8.78, -3.64, 2.51]) {
    box(rails, 0xf5e0b1, 0, 0.002, z, 157, 0.004, 0.042);
  }
  bake(rails);
  bake(posts);
  const line = group(scene);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 56; j++)
      box(
        line,
        (i + j) % 2 ? 0xfff2cc : 0x1c2e32,
        i * 0.23,
        0.011,
        2.77 - j * 0.23,
        0.231,
        0.009,
        0.231,
      );
  bake(line);
  const gate = group(scene);
  for (const z of [-10.1, 3.9]) {
    box(gate, 0x064c4c, 0, 3.36, z, 0.31, 6.72, 0.3);
    for (let j = 0; j < 9; j++)
      box(gate, 0xffc742, 0, 1 + j * 0.54, z, 0.351, 0.115, 0.343);
  }
  box(gate, 0x00423e, 0, 6.46, -3.1, 0.35, 1.1, 14.4);
  bake(gate);
  const sign = paint(1024, 100, (c, w, h) => {
    c.fillStyle = "#07443d";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#ffdf80";
    c.font = "italic 900 79px Arial";
    c.textAlign = "center";
    c.fillText("TIGER  DOWNS", w / 2, 78);
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 41; i++)
        if ((i < 7 || i > 33) && (i + j) % 2)
          c.fillRect(i * 25, j * 25, 25, 25);
  });
  mesh(
    gate,
    new T.PlaneGeometry(14.4, 1.22),
    new T.MeshBasicMaterial({ map: sign }),
    -0.184,
    6.46,
    -3.1,
  ).rotation.y = -Math.PI / 2;
  const stands = group(scene);
  const rand = seeded();
  const crowd = paint(1536, 256, (c, w, h) => {
    c.fillStyle = "#113b3a";
    c.fillRect(0, 0, w, h);
    const shirts = [
      "#186e67",
      "#fec631",
      "#fff5dd",
      "#cc3634",
      "#fdf2d2",
      "#1871b4",
      "#3f4262",
    ];
    for (let j = 0; j < 10; j++)
      for (let i = 0; i < 88; i++) {
        const x = i * 17.6 + rand() * 7,
          y = 12 + j * 26 + rand() * 7;
        c.fillStyle = shirts[Math.floor(rand() * shirts.length)];
        c.fillRect(x - 7, y, 14, 19);
        c.fillStyle = ["#562c22", "#ffa878", "#bd6d48", "#ffcd9b"][
          Math.floor(rand() * 4)
        ];
        c.beginPath();
        c.arc(x, y - 5, 5, 0, tau);
        c.fill();
        c.fillStyle = rand() < 0.4 ? "#371f29" : "#fff5dc";
        c.fillRect(x - 6, y - 11, 12, 4);
      }
  });
  crowd.wrapS = T.RepeatWrapping;
  crowd.repeat.x = 144 / 13;
  crowd.anisotropy = 8;
  const seating = mesh(
    stands,
    new T.PlaneGeometry(144, 4.65),
    new T.MeshBasicMaterial({ map: crowd, side: T.DoubleSide }),
    12,
    2.49,
    10,
  );
  seating.rotation.x = 0.56;
  const structure = group(stands);
  for (let j = -4; j <= 5; j++) {
    const x = j * 13;
    box(structure, 0xfff8db, x, 3, 8, 0.23, 6, 0.23);
    box(structure, 0xfcf4df, x, 5.92, 9.7, 12.99, 0.21, 7.3, 0.045);
    box(structure, 0x07524d, x, 5.71, 6.12, 13, 0.41, 0.16);
    box(structure, 0xffc42d, x, 5.54, 6.05, 13, 0.08, 0.19);
    box(structure, 0x07524d, x, 0.64, 7.4, 13, 1.28, 0.14);
    box(structure, 0xffc42d, x, 1.27, 7.4, 13, 0.08, 0.18);
  }
  bake(structure);
  const repeatGate = gate.clone();
  scene.add(repeatGate);
  return (d, behind, remaining, reduced) => {
    const s = reduced ? 0 : d.travel;
    stands.visible = behind;
    stands.position.x = -mod(s, 13);
    repeatGate.position.x = 68 - mod(s + 31, 96);
    repeatGate.visible =
      behind &&
      repeatGate.position.x > -4 &&
      (remaining == null || remaining > 5);
    posts.position.x = -mod(s, 3);
    flags.position.x = -mod(s, 11);
    hedge.offset.x = mod(s / 6, 1);
    pano.offset.x = 0.5 + mod(s / 75, 2);
    sand.offset.x = mod(s / 8, 1);
    // A single finish stripe approaches only in the closing seconds.
    line.visible = gate.visible =
      remaining != null && remaining < 4.9 && !reduced;
    if (line.visible)
      line.position.x = gate.position.x = remaining * 11.2 - 0.3;
    gate.visible = gate.visible && behind;
  };
}
function softMap() {
  return paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 1, 64, 64, 63);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.45, "#ffffffaa");
    g.addColorStop(1, "#ffffff00");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
}
export function footprints(scene) {
  const alpha = softMap(),
    rnd = seeded();
  const prints = [];
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 5; j++) {
      const mark = mesh(
        scene,
        new T.PlaneGeometry(1, 1),
        new T.MeshBasicMaterial({
          map: alpha,
          transparent: true,
          depthWrite: false,
          color: 0x29110d,
        }),
        0,
        0.018,
        0,
      );
      mark.rotation.x = -Math.PI / 2;
      prints.push(mark);
    }
  const N = 164,
    temp = new T.Object3D(),
    debris = new T.InstancedMesh(
      new T.DodecahedronGeometry(1, 0),
      new T.MeshLambertMaterial(),
      N,
    );
  const mist = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      map: alpha,
      transparent: true,
      depthWrite: false,
      opacity: 0.41,
    }),
    N,
  );
  for (const o of [debris, mist]) {
    scene.add(o);
    o.frustumCulled = false;
  }
  let pool = [],
    last = null;
  return (d, horses, poses, hits, cam, dt, trail) => {
    if (d !== last) {
      last = d;
      pool = [];
    }
    for (let i = 0; i < 2; i++) {
      const at = horses[i].position;
      for (let j = 0; j < 5; j++) {
        const m = prints[i * 5 + j],
          l = poses[i].legs[j];
        if (l) {
          m.scale.set(0.35 + l.foot[1] * 0.41, 0.225 + l.foot[1] * 0.35, 1);
          m.position.set(at.x + l.foot[0], 0.018, at.z + l.side * 0.18);
          m.material.opacity = 0.79 * clamp(1 - l.foot[1] * 1.87);
        } else {
          m.position.set(at.x - 0.28, 0.019, at.z - 0.09);
          m.scale.set(3.33, 1.11, 1);
          m.material.opacity = 0.5 - poses[i].bounce * 0.72;
        }
      }
    }
    for (const e of hits) {
      const p = horses[e.horse].position;
      for (let k = 0; k < 11; k++)
        pool.push({
          x: p.x + poses[e.horse].legs[e.leg].foot[0],
          z: p.z + (e.leg % 2 ? 0.18 : -0.18),
          life: 0,
          dir: rnd() * 2 - 1,
          kick: 1.7 + rnd() * 1.9,
          size: 0.017 + rnd() * 0.039,
          kind: k % 3 === 0,
          color: e.horse
            ? 0x8b452b
            : trail === "gold"
              ? 0xffbe14
              : trail === "flame"
                ? 0xff5418
                : trail === "rainbow"
                  ? new T.Color().setHSL(rnd(), 0.85, 0.57)
                  : trail === "sparkle"
                    ? 0xffffff
                    : 0x743723,
        });
    }
    let a = 0,
      b = 0;
    for (const p of pool) {
      p.life += dt;
      p.x -= dt * (d.speed + 1.55);
      const t = p.life;
      if (p.kind && a < N) {
        temp.position.set(p.x, 0.064 + 0.49 * t, p.z + p.dir * t);
        temp.quaternion.copy(cam.quaternion);
        const r = (0.14 + 2.57 * t) * clamp(1 - t / 0.61);
        temp.scale.set(r * 1.8, r, 1);
        temp.updateMatrix();
        mist.setMatrixAt(a, temp.matrix);
        mist.setColorAt(a++, new T.Color(0xffd298));
      } else if (t * 8 < p.kick && b < N) {
        temp.position.set(p.x, t * (p.kick - 8 * t), p.z + p.dir * t);
        temp.rotation.set(t * 13, t * 22, t * 18);
        temp.scale.setScalar(p.size * (1 - t * 1.65));
        temp.updateMatrix();
        debris.setMatrixAt(b, temp.matrix);
        debris.setColorAt(b++, new T.Color(p.color));
      }
    }
    pool = pool.filter((p) => p.life < 0.61);
    for (const [o, n] of [
      [mist, a],
      [debris, b],
    ]) {
      o.count = n;
      o.instanceMatrix.needsUpdate = true;
      if (n) o.instanceColor.needsUpdate = true;
    }
  };
}
