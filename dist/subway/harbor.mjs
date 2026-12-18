import * as T from "../store/vendor/three.module.min.js";
import { box, sphere, material, batchStatic } from "./models.mjs?v=harbor-1";
import { clamp, mix } from "./motion.mjs?v=harbor-1";
const { sin, cos, PI } = Math,
  tau = 2 * PI;
function rng(seed) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function layer(i) {
  const c = document.createElement("canvas"),
    w = (c.width = 1536),
    h = (c.height = 768),
    g = c.getContext("2d"),
    random = rng(419);
  const [top, mid, haze, far, near, sea] = [
    ["#0873d6", "#3ccaff", "#ffecba", "#a9cae9", "#5e9ac3", "#22a5c8"],
    ["#5139aa", "#ff7590", "#ffdc86", "#d6789f", "#825c92", "#914b98"],
    ["#060f40", "#3b36aa", "#ff70b2", "#5f439e", "#372977", "#171658"],
  ][i];
  const grad = g.createLinearGradient(0, 0, 0, 354);
  grad.addColorStop(0, top);
  grad.addColorStop(0.595, mid);
  grad.addColorStop(0.99, haze);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  const glow = (x, y, r, color) => {
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, color);
    f.addColorStop(1, color.slice(0, 7) + "00");
    g.fillStyle = f;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  };
  if (i === 2) {
    const stars = rng(44);
    for (let j = 0; j < 720; j++) {
      const x = stars() * w,
        y = stars() * 260,
        r = stars() ** 5 * 2 + 0.6;
      g.fillStyle = "#fffbe3";
      g.globalAlpha = stars();
      g.fillRect(x, y, r, r);
      if (r > 2.4) glow(x, y, 10, "#66ffff");
    }
    g.globalAlpha = 1;
  }
  const x = 992,
    y = [182, 248, 154][i],
    rad = [46, 61, 36][i];
  glow(x, y, 274, i === 2 ? "#7daaff" : "#ffffcb");
  glow(x, y, 105, "#fffad2");
  g.fillStyle = "#fffce3";
  g.beginPath();
  g.arc(x, y, rad, 0, tau);
  g.fill();
  for (let j = 0; j < 23; j++) {
    let x = random() * w,
      y = 84 + random() * 194,
      s = 20 + random() * 38;
    const f = g.createLinearGradient(x, y - s, x, y + 18);
    f.addColorStop(0, "#fffbee");
    f.addColorStop(1, i ? "#ffb677" : "#b1eaf9");
    g.globalAlpha = [0.8, 0.48, 0.097][i];
    g.fillStyle = f;
    g.beginPath();
    for (let k = 0; k < 9; k++) {
      const r = s * (random() * 0.48 + 0.22) * sin(((k + 1) * PI) / 10);
      g.moveTo(x + (k - 4) * s * 0.39 + r, y);
      g.ellipse(x + (k - 4) * s * 0.39, y - r * 0.35, r * 1.18, r, 0, 0, tau);
    }
    g.ellipse(x, y, s * 2.3, s * 0.12, 0, 0, tau);
    g.fill();
  }
  g.globalAlpha = 1;
  for (let k = 0; k < 2; k++) {
    g.fillStyle = k ? near : far;
    g.beginPath();
    g.moveTo(0, 373);
    for (let x = 0; x <= w + 16; x += 16) {
      let y =
        306 + k * 21 + 13 * sin(x / 42 + k) + 16 * cos(x / 92) + random() * 9;
      g.lineTo(x, y);
    }
    g.lineTo(w, 368);
    g.fill();
  }
  const dark = i === 2 ? "#1d2255" : near;
  for (let j = 0; j < 145; j++) {
    let x = random() * w,
      width = 8 + random() * 28,
      height = 13 + random() ** 2 * 79;
    g.fillStyle = dark;
    g.fillRect(x, 358 - height, width, height);
    g.fillStyle = haze;
    g.globalAlpha = i === 2 ? 0.85 : 0.38;
    g.fillRect(x, 358 - height, 3, height);
    for (let k = 0; k < height - 6; k += 7)
      if (random() > 0.47) g.fillRect(x + 4, 354 - k, width * 0.64, 2);
    g.globalAlpha = 1;
  }
  g.fillStyle = sea;
  g.fillRect(0, 358, w, 410);
  return new T.CanvasTexture(c);
}
function sky(scene) {
  const sky = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthWrite: false,
      depthTest: false,
      uniforms: {
        day: { value: layer(0) },
        gold: { value: layer(1) },
        night: { value: layer(2) },
        zone: { value: 0 },
        aspect: { value: 1 },
        offset: { value: 0 },
        pitch: { value: 0 },
      },
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}`,
      fragmentShader: `varying vec2 v;uniform sampler2D day,gold,night;uniform float zone,aspect,offset,pitch;
  void main(){vec2 uv=vec2((v.x-.5)*min(1.,aspect*.46)+.5+offset,v.y-.12+pitch);vec3 c=mix(texture2D(day,uv).rgb,texture2D(gold,uv).rgb,min(zone,1.));c=mix(c,texture2D(night,uv).rgb,max(zone-1.,0.));gl_FragColor=vec4(c,1.);}`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -100;
  scene.add(sky);
  return sky.material.uniforms;
}
function beam(parent, from, to, r, mat) {
  const d = to.clone().sub(from),
    p = from.clone().addScaledVector(d, 0.5);
  const m = box(parent, p.x, p.y, p.z, r, d.length(), r, mat);
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
  return m;
}
const basic = (color) => new T.MeshBasicMaterial({ color, toneMapped: false });
// The train passes the pier at the same depth as the waterfront palms.
// Recycle only well behind the lens, beyond the fog on the next stretch.
export function pierZ(travel) {
  const period = 432;
  const distance = travel * 0.56;
  return (
    86 - distance + period * Math.floor((distance + period - 124) / period)
  );
}
export function wheel(parent) {
  const white = material("#ffefca"),
    lights = basic("#ffdb62"),
    coral = material("#f95531"),
    cabin = material("#056884");
  const hub = new T.Group(),
    wheel = new T.Group();
  parent.add(hub);
  hub.add(wheel);
  hub.name = "Boardwalk pier";
  hub.position.set(23, 6.7, pierZ(0));
  const deck = new T.Group();
  const timber = material("#643c38");
  box(deck, 0, -13, 0, 22, 0.82, 5.7, timber);
  box(deck, 0, -12.78, -2.9, 22, 0.24, 0.12, lights);
  for (let i = -10; i <= 10; i += 4) {
    box(deck, i, -15.6, -2, 0.49, 4.9, 0.5, timber);
    box(deck, i, -15.6, 2, 0.49, 4.9, 0.5, timber);
  }
  batchStatic(deck);
  hub.add(deck);
  hub.rotation.y = 0.52;
  for (const sign of [-1, 1])
    beam(
      hub,
      new T.Vector3(0, 0, -0.7),
      new T.Vector3(sign * 5, -12.6, -0.7),
      0.64,
      white,
    );
  for (const r of [10.4, 11.1, 2])
    wheel.add(
      new T.Mesh(
        new T.TorusGeometry(r, 0.115, 6, 80),
        r === 11.1 ? lights : coral,
      ),
    );
  // Gondolas swing from the rotating rim and hang upright under gravity.
  const cars = new T.InstancedMesh(
    new T.BoxGeometry(1.59, 1.19, 1.48),
    material("#ffffff"),
    18,
  );
  const glass = new T.InstancedMesh(
    new T.BoxGeometry(1.33, 0.47, 1.53),
    basic("#ffeeae"),
    18,
  );
  const pose = new T.Object3D();
  hub.add(cars, glass);
  for (let i = 0; i < 18; i++) {
    const a = (tau * i) / 18,
      x = 10.83 * sin(a),
      y = 10.83 * cos(a);
    beam(wheel, new T.Vector3(), new T.Vector3(x, y, 0), 0.086, white);
    cars.setColorAt(i, (i % 2 ? coral : cabin).color);
    sphere(wheel, x, y, -0.59, 0.24, 0.24, 0.2, lights);
  }
  sphere(wheel, 0, 0, -0.14, 1.46, 1.46, 0.67, coral);
  sphere(wheel, 0, 0, -0.75, 0.76, 0.76, 0.32, lights);
  batchStatic(wheel);
  return (travel, t) => {
    hub.position.z = pierZ(travel);
    hub.visible = hub.position.z > -29 && hub.position.z < 370;
    wheel.rotation.z = t * 0.165;
    if (!hub.visible) return;
    for (let i = 0; i < 18; i++) {
      const a = (tau * i) / 18 - wheel.rotation.z;
      pose.rotation.z = 0.043 * sin(t * 1.85 + i * 2.2);
      pose.position.set(10.83 * sin(a), 10.83 * cos(a) - 0.63, 0);
      pose.updateMatrix();
      cars.setMatrixAt(i, pose.matrix);
      pose.position.y += 0.17;
      pose.updateMatrix();
      glass.setMatrixAt(i, pose.matrix);
    }
    cars.instanceMatrix.needsUpdate = glass.instanceMatrix.needsUpdate = true;
  };
}
function palms(scene) {
  const root = new T.Group(),
    bark = material("#a45239"),
    leaf = [material("#027e74"), material("#38ae68"), material("#92d239")];
  for (const s of [-1, 1])
    for (let j = 0; j < 3; j++) {
      const x = 15 * s,
        y = 3 + 3 * j,
        z = j * 33;
      beam(
        root,
        new T.Vector3(x + 2 * s, -11, z),
        new T.Vector3(x, y, z),
        0.52,
        bark,
      );
      for (let k = 0; k < 11; k++) {
        let a = k * 2.4,
          length = k % 2 ? 3.4 : 4.6,
          lift = k % 2 ? 1.79 : 0.55;
        const v = [],
          verts = [];
        for (let l = 0; l <= 6; l++) {
          let p = l / 6,
            d = length * p,
            yy = y + p * lift + sin(p * Math.PI) * 1.07 - p * p * 1.52,
            wide = 0.64 * sin(PI * p);
          for (let side of [-1, 1])
            v.push([
              x + cos(a) * d + side * wide * sin(a),
              yy + side * 0.1,
              z + sin(a) * d - side * wide * cos(a),
            ]);
          const n = l * 2;
          if (l)
            for (const m of [n - 2, n, n - 1, n - 1, n, n + 1])
              verts.push(...v[m]);
        }
        const b = new T.BufferGeometry();
        b.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
        b.computeVertexNormals();
        const mat = leaf[k % 3];
        mat.side = T.DoubleSide;
        root.add(new T.Mesh(b, mat));
      }
    }
  batchStatic(root);
  scene.add(root);
  let other = root.clone();
  scene.add(other);
  return [root, other];
}
function roads(scene) {
  const group = new T.Group(),
    rail = material("#24516c"),
    sun = basic("#fff4d3"),
    amber = basic("#ff8632"),
    aqua = basic("#4ffffa");
  for (let side of [-1, 1]) {
    for (let j = 0; j < 7; j++) {
      let z = j * 10;
      box(group, 6.24 * side, 0.65, z, 0.145, 1.23, 0.145, rail);
      box(group, 6.24 * side, 1.32, z, 0.19, 0.28, 0.19, sun);
      box(group, 5.41 * side, 0.217, z, 0.13, 0.041, 4.6, amber);
      for (let k = 0; k < 3; k++) {
        let m = box(
          group,
          5.86 * side,
          0.211,
          z - 2 + k * 0.56,
          0.59,
          0.03,
          0.16,
          sun,
        );
        m.rotation.y = -side * 0.48;
      }
      box(group, 6.31 * side, 0.98, z, 0.068, 0.068, 8.45, aqua);
    }
  }
  batchStatic(group);
  scene.add(group);
  const copies = [group, group.clone(), group.clone()];
  scene.add(...copies.slice(1));
  return copies;
}
function birds(scene) {
  const list = [],
    mat = basic("#fff6d5");
  for (let j = 0; j < 7; j++) {
    const g = new T.Group();
    const wings = [];
    for (let s of [-1, 1]) {
      const geo = new T.BufferGeometry();
      geo.setAttribute(
        "position",
        new T.Float32BufferAttribute(
          [
            0,
            0,
            0,
            1.03 * s,
            0.15,
            -0.16,
            0.35 * s,
            0,
            0.28,
            0,
            0,
            0,
            0.35 * s,
            0,
            0.28,
            1.03 * s,
            0.15,
            -0.16,
          ],
          3,
        ),
      );
      const m = new T.Mesh(geo, mat);
      g.add(m);
      wings.push(m);
    }
    scene.add(g);
    list.push([g, wings]);
  }
  return list;
}
function water(scene) {
  const m = new T.ShaderMaterial({
    uniforms: { t: { value: 0 }, zone: { value: 0 } },
    vertexShader: `varying vec3 v;void main(){v=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}`,
    fragmentShader: `varying vec3 v;uniform float t,zone;
 void main(){vec2 p=v.xz;float waves=sin(p.x*.52+sin(p.y*1.5+t)+p.y*4.+t)*.44+sin(p.x*.88+p.y*9.-t*2.)*.29+sin(p.y*13.+1.3*t+cos(p.x*1.7))*.27;
 vec3 hue=mix(vec3(.016,.55,.73),vec3(.67,.275,.60),min(zone,1.));hue=mix(hue,vec3(.067,.082,.33),max(zone-1.,0.));
 float glint=pow(max(.0,1.-abs(v.x+v.z*.32)/28.),3.);
 gl_FragColor=vec4(hue+waves*.064+(.12+smoothstep(.55,.96,waves))*(glint*vec3(1.,.85,.53)+vec3(.22,.37,.38)),1.);}`,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(1200, 960), m);
  mesh.position.set(0, -10.965, 250);
  mesh.rotation.x = -PI / 2;
  scene.add(mesh);
  return m.uniforms;
}
export function harbor(view) {
  const { scene } = view,
    background = sky(scene),
    ocean = water(scene),
    ferris = wheel(scene),
    trees = palms(scene),
    fence = roads(scene),
    flock = birds(scene);
  const fog = ["#ffdebd", "#ffaf87", "#714dc1"].map((c) => new T.Color(c)),
    light = ["#ffead2", "#ff9f64", "#9c9aff"].map((c) => new T.Color(c));
  const jet = new T.Group(),
    charcoal = material("#162850"),
    paint = material("#fa4934"),
    lightbox = basic("#fffac2");
  for (let j = 0; j < 4; j++) {
    const x = j * 12;
    box(jet, x, 0, 0, 11.82, 2.7, 2.5, paint, 0.42);
    box(jet, x, 0.27, -1.24, 11.53, 1.46, 0.14, charcoal, 0.12);
    for (let k = -4; k <= 4; k++)
      box(jet, x + k * 1.21, 0.28, -1.34, 0.94, 0.81, 0.09, lightbox);
  }
  batchStatic(jet);
  scene.add(jet);
  const bridge = new T.Group();
  box(bridge, 0, 9.5, 74, 196, 1.54, 3.4, charcoal);
  box(bridge, 0, 9.62, 72.27, 196, 0.21, 0.15, lightbox);
  for (let s of [-1, 1])
    for (let i = 0; i < 5; i++)
      box(bridge, s * (10 + i * 16), -1, 74, 1.7, 21, 2.7, charcoal);
  batchStatic(bridge);
  scene.add(bridge);
  const night = basic("#ffd473"),
    glints = new T.InstancedMesh(
      new T.BoxGeometry(0.94, 0.86, 0.08),
      night,
      1600,
    );
  glints.frustumCulled = false;
  scene.add(glints);
  const points = [],
    rng1 = rng(934),
    dummy = new T.Object3D();
  for (const v of view.city)
    for (let j = 1; j < v.floors; j++)
      for (let k = -2; k <= 2; k++)
        if (rng1() > 0.52)
          points.push([
            v,
            k * 1.22,
            j * 3 + 1.55,
            -v.wall.geometry.parameters.depth / 2 - 0.09,
          ]);
  glints.count = points.length;
  let session,
    pierStart = 0;
  return (m, camera, run) => {
    if (session !== run) {
      session = run;
      pierStart = m.travel;
    }
    const t = m.reduced ? 0 : m.t,
      d = m.district,
      i = Math.min(1, Math.floor(d)),
      w = d - i;
    background.zone.value = ocean.zone.value = d;
    background.aspect.value = camera.aspect;
    background.offset.value = -m.side * 0.006;
    background.pitch.value = 0;
    ocean.t.value = t;
    scene.fog.color.copy(fog[i]).lerp(fog[i + 1], w);
    view.sun.color.copy(light[i]).lerp(light[i + 1], w);
    view.sun.intensity = 2.3 - d * 0.63;
    view.fill.intensity = 1.85 - d * 0.41;
    view.rim.intensity = 1.35 + d * 0.55;
    view.rim.color.setRGB(0.43 + 0.08 * d, 0.87 - 0.26 * d, 1);
    ferris(m.travel - pierStart, t);
    jet.position.set(110 - ((t * 11) % 262), 11.6, 74);
    for (const [i, tree] of trees.entries())
      tree.position.z = ((i * 99 + 198 - ((m.travel * 0.56) % 198)) % 198) - 46;
    for (const [i, part] of fence.entries())
      part.position.z = ((i * 70 + 210 - (m.travel % 210)) % 210) - 73;
    for (const [j, [g, wings]] of flock.entries()) {
      let a = t * 0.14 + 0.07 * j;
      g.position.set(
        25 * sin(a) - 8,
        10 + cos(a * 3) * 1.4 + (j % 3) * 1.86,
        42 + j * 3 + sin(a) * 8,
      );
      wings[0].rotation.z = -0.34 - 0.5 * sin(t * 5 + j);
      wings[1].rotation.z = -wings[0].rotation.z;
    }
    glints.visible = d > 0.58;
    if (glints.visible) {
      night.color
        .setRGB(1, 0.64, 0.25)
        .multiplyScalar(clamp((d - 0.58) * 1.46));
      for (let j = 0; j < points.length; j++) {
        const [v, x, y, z] = points[j];
        dummy.position.set(x, y, z).add(v.group.position);
        dummy.updateMatrix();
        glints.setMatrixAt(j, dummy.matrix);
      }
      glints.instanceMatrix.needsUpdate = true;
    }
  };
}
