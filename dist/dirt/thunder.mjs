import * as T from "../store/vendor/three.module.min.js";
import { makeCar, driveCar, paint } from "./garage.mjs?v=thunder1";
import { speedway } from "./speedway.mjs?v=thunder1";
import { aim } from "./framing.mjs?v=thunder1";
function dustSystem(scene) {
  const map = paint(96, 96, (c) => {
    const g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
    g.addColorStop(0, "#ffffffc9");
    g.addColorStop(0.38, "#fffaff7c");
    g.addColorStop(1, "#ffffff00");
    c.fillStyle = g;
    c.fillRect(0, 0, 96, 96);
  });
  const capacity = 184,
    cloud = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({
        map,
        transparent: true,
        depthWrite: false,
        opacity: 0.22,
      }),
      capacity,
    );
  const rocks = new T.InstancedMesh(
    new T.TetrahedronGeometry(1),
    new T.MeshLambertMaterial({ color: 0x813619 }),
    capacity,
  );
  const tmp = new T.Object3D(),
    point = new T.Vector3(),
    dust = new T.Color();
  cloud.frustumCulled = rocks.frustumCulled = false;
  scene.add(cloud, rocks);
  let seed = 11;
  function rand() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const particles = Array.from({ length: capacity }, (_, i) => ({
    i,
    age: rand(),
    side: i % 2 ? 1 : -1,
    gold: i % 4 < 2,
    life: 0.25 + rand() * 0.34,
  }));
  return (d, cars, camera, dt, reduced) => {
    let n = 0,
      r = 0;
    for (const p of particles) {
      if (dt > 0) p.age += dt;
      if (p.age >= p.life && d.speed > 1 && dt > 0 && !reduced) {
        const car = cars[+p.gold],
          state = d.cars[+p.gold];
        point
          .set(p.side * (car.high ? 1.02 : 0.91), 0.087, 1.55)
          .applyQuaternion(car.root.quaternion)
          .add(car.root.position);
        p.x = point.x;
        p.z = point.z;
        p.age = rand() * dt;
        p.active = true;
        p.vy = rand() * 3.6 + 1.4;
        p.size = (0.58 + rand()) * (1 + state.spin * 2.2);
        p.v = new T.Vector3(
          p.side * rand() * 3,
          0,
          rand() * 4 + 1,
        ).applyQuaternion(car.root.quaternion);
      }
      if (!p.active || reduced || p.age >= p.life) continue;
      const t = p.age / p.life,
        x = p.x + p.v.x * p.age,
        z = p.z + p.v.z * p.age;
      tmp.position.set(x, 0.15 + p.age * p.vy * 0.47, z);
      tmp.quaternion.copy(camera.quaternion);
      const size = p.size * (0.33 + t * 2.3) * (1 - t ** 3);
      tmp.scale.set(size * 1.35, size, 1);
      tmp.updateMatrix();
      cloud.setMatrixAt(n, tmp.matrix);
      dust.set(p.i % 3 ? 0xf09c62 : 0xffcd89);
      cloud.setColorAt(n++, dust);
      if (p.i % 3 && p.vy > p.age * 8) {
        tmp.position.set(x, p.age * (p.vy - 8 * p.age), z + 0.04);
        tmp.scale.setScalar(0.037 * p.size);
        tmp.rotation.set(t * 3, t * 12, t * 6);
        tmp.updateMatrix();
        rocks.setMatrixAt(r++, tmp.matrix);
      }
    }
    cloud.count = n;
    rocks.count = r;
    cloud.instanceMatrix.needsUpdate = rocks.instanceMatrix.needsUpdate = true;
    if (n) cloud.instanceColor.needsUpdate = true;
  };
}
function flames(root) {
  const g = new T.Group();
  root.add(g);
  const map = paint(100, 200, (c, w, h) => {
    const grd = c.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, "#ffffff");
    grd.addColorStop(0.2, "#73fafa");
    grd.addColorStop(0.6, "#137dff");
    grd.addColorStop(1, "#6136ff00");
    c.fillStyle = grd;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(w, 0);
    c.lineTo(w / 2, h);
    c.fill();
  });
  const m = new T.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
  });
  for (const side of [-1, 1])
    for (const a of [0, 1.57, 0.6]) {
      const v = new T.Mesh(new T.PlaneGeometry(0.33, 2.7), m);
      v.geometry.translate(0, -1.35, 0);
      v.geometry.rotateX(-Math.PI / 2);
      v.rotation.z = a;
      v.position.set(0.36 * side, 0.49, 1.8);
      g.add(v);
    }
  return g;
}
function init(host) {
  const canvas = document.createElement("canvas");
  canvas.className = "clayWorld";
  canvas.setAttribute("aria-hidden", "true");
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(42, 1, 0.15, 530);
  const sky = speedway(scene),
    dust = dustSystem(scene),
    cars = [makeCar(false, null), makeCar(true, null)];
  let lastStatic = null;
  let jets = flames(cars[0].root),
    key = "",
    quality = 1,
    slow = 0,
    prevRace = null;
  for (const car of cars) scene.add(car.root);
  host.after(canvas);
  const labels = ["YOU", "GOLD"].map((name, i) => {
    const e = document.createElement("span");
    e.textContent = name;
    e.className = "driverTag" + (i ? " gold" : "");
    canvas.after(e);
    return e;
  });
  function show(visible) {
    canvas.hidden = !visible;
    for (const l of labels) l.hidden = !visible;
    host.dataset.renderer = visible ? "thunder" : "dirt-cinema";
  }
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    show(false);
  });
  const models = new Map([["", cars[0]]]);
  function render(s, d) {
    if (renderer.getContext().isContextLost()) return false;
    const { w, h, reduced, gear } = s,
      aspect = w / h;
    const id = (gear?.model || "") + (gear?.trim?.id || "");
    const freeze = s.paused || s.mode === "countdown";
    if (
      freeze &&
      lastStatic &&
      s.race === lastStatic.race &&
      w === lastStatic.w &&
      h === lastStatic.h &&
      id === key &&
      lastStatic.wait-- <= 0 &&
      canvas.hidden === false
    )
      return true;
    if (!freeze) lastStatic = null;
    else if (
      !lastStatic ||
      s.race !== lastStatic.race ||
      w !== lastStatic.w ||
      h !== lastStatic.h ||
      id !== key
    )
      lastStatic = { w, h, race: s.race, wait: 5 };
    if (id !== key) {
      key = id;
      scene.remove(cars[0].root);
      if (!models.has(key)) models.set(key, makeCar(false, gear));
      cars[0] = models.get(key);
      scene.add(cars[0].root);
      cars[0].root.add(jets);
    }
    if (
      s.mode === "racing" &&
      !s.paused &&
      s.dt > 0.055 &&
      ++slow > 25 &&
      quality > 0.85
    ) {
      quality -= 0.15;
      slow = 0;
    }
    const scale =
      Math.min(devicePixelRatio || 1, 1.8, Math.sqrt(1700000 / (w * h))) *
      quality;
    const cw = Math.round(w * scale),
      ch = Math.round(h * scale);
    if (canvas.width !== cw || canvas.height !== ch)
      renderer.setSize(cw, ch, false);
    for (let i = 0; i < 2; i++) driveCar(cars[i], d.cars[i], d, reduced);
    const burn = Math.max(d.power, d.lift * 0.76);
    jets.visible = burn > 0.09 && !reduced;
    jets.scale.z =
      (0.38 + d.power * 0.6) * (0.91 + 0.13 * Math.sin(d.age * 39));
    jets.children[0].material.opacity = burn;
    aim(camera, d, aspect, reduced);
    sky.position.copy(camera.position);
    if (prevRace !== s.race) {
      prevRace = s.race;
      dust(d, cars, camera, 1, true);
    }
    dust(d, cars, camera, freeze ? 0 : s.dt, reduced);
    renderer.render(scene, camera);
    for (let i = 0; i < 2; i++) {
      const point = cars[i].root.position.clone();
      point.y = cars[i].high ? 2.67 : 2.13;
      point.project(camera);
      labels[i].style.left = (point.x * 0.5 + 0.5) * w + "px";
      labels[i].style.top = (0.5 - point.y * 0.5) * h - 2 + "px";
    }
    show(true);
    return true;
  }
  return { render, show, renderer };
}
let scene,
  failed = false;
window.ThunderValley = (s, d) => {
  if (failed) return false;
  try {
    scene ??= init(s.canvas);
    if (scene.render(s, d)) return true;
  } catch (e) {
    failed = true;
    console.warn("Using Canvas dirt track", e);
    scene?.show(false);
  }
  return false;
};
