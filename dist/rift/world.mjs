import * as T from "../store/vendor/three.module.min.js";
import { paintSky, seed, biomes } from "./sky.mjs";
import { glowTexture, buildShip } from "./ship.mjs";
const tau = Math.PI * 2,
  { sin, cos, min, max } = Math;
const smooth = (x) => {
  x = max(0, min(1, x));
  return x * x * (3 - 2 * x);
};
export function flight(canvas) {
  const skies = [paintSky(0)],
    rand = seed(55);
  function sky(i) {
    return (skies[i] ??= paintSky(i));
  }
  // A lightweight projection also runs if the browser has disabled WebGL.
  let gl;
  try {
    gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: true,
      powerPreference: "high-performance",
    });
  } catch {}
  if (!gl) return fallback(canvas, sky);
  const r = new T.WebGLRenderer({
      canvas,
      context: gl,
      antialias: true,
      alpha: false,
    }),
    scene = new T.Scene(),
    cam = new T.PerspectiveCamera(57, 1, 0.18, 235);
  const env = biomes.map((_, i) => (i ? null : new T.CanvasTexture(skies[0])));
  const waterUniforms = {
    sky: { value: env[0] },
    time: { value: 0 },
    res: { value: new T.Vector2() },
    tone: { value: new T.Color() },
    shift: { value: 0 },
    road: { value: 0 },
  };
  const water = new T.ShaderMaterial({
    uniforms: waterUniforms,
    vertexShader: `varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec3 p;uniform sampler2D sky;uniform vec2 res;uniform vec3 tone;uniform float time,shift,road;
 float hash(vec2 u){return fract(sin(dot(u,vec2(174.37,289.29)))*43758.54);}
 float n(vec2 u){vec2 i=floor(u),f=fract(u);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
 void main(){vec2 uv=gl_FragCoord.xy/res;float d=clamp((.61-uv.y)*1.68,0.,1.);vec2 u=vec2(p.x,(p.z-road));float ripple=n(u*vec2(1.,7.)+time*.8)*.55+n(u*vec2(.41,3.1)-time*.55)*.32+n(u*vec2(.83,13.))* .18;
 vec2 q=vec2((uv.x-.5-shift)*.77+.5,.43+.88*d+(ripple-.53)*(.24+d*.53));q.x+=.085*(ripple-.5);
 vec3 c=texture2D(sky,q).rgb;c=mix(c,vec3(.04,.013,.16),.22+d*.66);
 float glint=pow(max(0.,1.-abs(uv.x-.5-shift+.11*(ripple-.52))*5.),5.)*(.17+.86*smoothstep(.48,.74,ripple));
 float rails=exp(-abs(abs(p.x+1.75*(ripple-.5))-6.25)*1.5);
 c+=glint*vec3(1.,.67,.4)+tone*rails*(ripple+.15);
 c+=.22*tone*step(.82,ripple);c=mix(c,vec3(.92,.57,.64),smoothstep(44.,148.,-p.z)*.78);gl_FragColor=vec4(c,1.);}`,
  });
  function mesh(p, geo, mat, x = 0, y = 0, z = 0) {
    let m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    p.add(m);
    return m;
  }
  const basic = (color, extra = {}) =>
    new T.MeshBasicMaterial({ color, ...extra });
  const plane = mesh(scene, new T.PlaneGeometry(480, 330), water, 0, 0, -110);
  plane.rotation.x = -Math.PI / 2;
  scene.fog = new T.FogExp2(0xfe8fbf, 0.014);
  const sun = new T.DirectionalLight(0xffecd3, 3.2);
  sun.position.set(-6, 10, 3);
  scene.add(sun, new T.HemisphereLight(0xc4daff, 0xbb68ff, 1.93));
  const rim = new T.DirectionalLight(0xff9963, 4.6);
  rim.position.set(2, 2, -6);
  scene.add(rim);
  const ship = buildShip(glowTexture());
  scene.add(ship.root);
  const glow = glowTexture(),
    neon = basic(0x57ffff),
    trim = basic(0xff6525),
    hull = new T.MeshStandardMaterial({
      color: 0x25224d,
      metalness: 0.46,
      roughness: 0.42,
      flatShading: true,
    }),
    chrome = new T.MeshStandardMaterial({ color: 0x8171aa, flatShading: true }),
    hot = basic(0xffffff);
  function flare(p, x, y, z, w, h, c) {
    let a = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        color: c,
        transparent: true,
        opacity: 0.84,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    a.position.set(x, y, z);
    a.scale.set(w, h, 1);
    p.add(a);
    return a;
  }
  const cube = new T.BoxGeometry(1, 1, 1),
    temp = new T.Object3D();
  function batch(p, geo, mat, fn) {
    const list = [];
    fn((x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) => {
      temp.position.set(x, y, z);
      temp.rotation.set(rx, ry, rz);
      temp.scale.set(w, h, d);
      temp.updateMatrix();
      list.push(temp.matrix.clone());
    });
    let m = new T.InstancedMesh(geo, mat, list.length);
    list.forEach((a, i) => m.setMatrixAt(i, a));
    m.frustumCulled = false;
    p.add(m);
    return m;
  }
  // Each pylon is assembled from faceted rock, luminous seams and strips of windows.
  const coast = new T.Group();
  scene.add(coast);
  const forms = [],
    seams = [],
    lit = [],
    windows = [];
  for (let side of [-1, 1])
    for (let j = 0; j < 96; j++) {
      let x = side * (11.5 + rand() ** 1.8 * 41),
        z = 16 - j * 1.48,
        y = 2 + rand() ** 2.4 * min(23, Math.abs(x) * 0.75),
        a = side * (rand() - 0.38) * 0.47,
        w = 0.85 + rand() * 3;
      forms.push([x, y * 0.28, z, w, y * 1.55, w, 0, 0.3, a]);
      if (j % 3 !== 0) {
        seams.push([
          x - side * w * 0.55,
          y * 0.42,
          z + w * 0.5,
          0.094,
          y * 0.85,
          0.1,
          0,
          0,
          a,
        ]);
        for (let k = 0; k < 6; k++)
          windows.push([
            x + side * 0.14 * k,
            y * 0.35 + k * 0.36,
            z + w * 0.66,
            0.46,
            0.085,
            0.1,
            0,
            0,
            a,
          ]);
      }
    }
  const rocks = [
    new T.CylinderGeometry(0.72, 0.94, 1, 5),
    new T.CylinderGeometry(0.045, 1.24, 1.41, 4),
    new T.DodecahedronGeometry(0.72, 0),
  ];
  const peaks = batch(coast, rocks[0], hull, (add) =>
    forms.forEach((s) => add(...s)),
  );
  batch(coast, cube, neon, (add) => seams.forEach((s) => add(...s)));
  const city = batch(coast, cube, trim, (add) =>
    windows.forEach((s) => add(...s)),
  );
  batch(coast, cube, hull, (add) => {
    for (let s of [-1, 1])
      for (let j = 0; j < 28; j++) {
        let z = 14 - j * 5;
        add(s * 6.38, 0.18, z, 0.51, 0.68, 4.96);
        add(s * 6.55, 0.81, z, 0.25, 1.59, 0.5, 0, 0, -s * 0.27);
      }
  });
  batch(coast, cube, neon, (add) => {
    for (let s of [-1, 1])
      for (let j = 0; j < 28; j++) {
        add(s * 6.21, 0.57, 14 - j * 5, 0.16, 0.07, 4.91);
        add(s * 6.58, 1.17, 14 - j * 5, 0.34, 0.49, 0.53, 0, 0, -s * 0.27);
      }
  });
  batch(coast, cube, hot, (add) => {
    for (let s of [-1, 1])
      for (let j = 0; j < 28; j++)
        add(s * 6.01, 0.34, 14 - j * 5, 0.08, 0.09, 3.14);
  });
  // Wrap per instance along the flight path, keeping the surface continuous.
  let road = 0;
  const drift = { value: 0 };
  for (let m of [hull, trim, neon, hot]) {
    m.onBeforeCompile = (shader) => {
      shader.uniforms.drift = drift;
      shader.vertexShader =
        "uniform float drift;\n" +
        shader.vertexShader.replace(
          "#include <project_vertex>",
          `#include <project_vertex>
 #ifdef USE_INSTANCING
 if(modelMatrix[3][1]<-9.){vec4 track=instanceMatrix*vec4(transformed,1.);track.z+=16.-mod(16.-instanceMatrix[3].z-drift,140.)-instanceMatrix[3].z;track.y+=10.;mvPosition=modelViewMatrix*track;gl_Position=projectionMatrix*mvPosition;}
 #endif`,
        );
    };
  }
  coast.position.y = -10;
  function hoop() {
    let root = new T.Group();
    scene.add(root);
    let rotor = new T.Group();
    root.add(rotor);
    function hoopBand(radius, width, mat) {
      mesh(rotor, new T.TorusGeometry(radius, width, 8, 88), mat);
    }
    hoopBand(4.74, 0.35, hull);
    hoopBand(4.41, 0.107, neon);
    hoopBand(4.28, 0.035, hot);
    hoopBand(5.18, 0.057, trim);
    for (const [m, h, w, offset, total] of [
      [chrome, 0.38, 1.28, 4.92, 16],
      [neon, 0.26, 1.18, 4.8, 16],
      [hot, 0.17, 0.065, 4.62, 104],
      [hull, 0.72, 0.42, 4.94, 8],
    ]) {
      batch(rotor, cube, m, (add) => {
        for (let j = 0; j < total; j++) {
          let a = (j * tau) / total;
          add(sin(a) * offset, cos(a) * offset, 0.34, w, h, 0.2, 0, 0, -a);
        }
      });
    }
    for (let j = 0; j < 6; j++) {
      let a = (j * tau) / 6;
      flare(rotor, 4.34 * sin(a), 4.34 * cos(a), 0.55, 3.38, 2.22, 0x20eaff);
    }
    let haze = mesh(
      root,
      new T.RingGeometry(3.9, 5.6, 72),
      basic(0x72fcff, {
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
        blending: T.AdditiveBlending,
        side: T.DoubleSide,
      }),
    );
    return { root, rotor, haze };
  }
  const rings = [hoop(), hoop(), hoop()];
  const sparks = batch(scene, cube, hot, (add) => {
    for (let j = 0; j < 110; j++) {
      let angle = rand() * tau,
        r = 2.8 + rand() * 6;
      add(
        r * cos(angle),
        3.3 + r * sin(angle),
        -rand() * 46,
        0.012,
        0.012,
        rand() * 2.4,
      );
    }
  });
  const burst = batch(scene, new T.OctahedronGeometry(0.17), neon, (add) => {
    for (let j = 0; j < 105; j++) {
      let angle = rand() * tau,
        r = rand() * 6.6;
      add(
        r * cos(angle),
        r * sin(angle),
        rand() * 6,
        rand() * 1.5,
        rand(),
        rand() * 4,
        angle,
        angle,
        0,
      );
    }
  });
  // The streak bonus sends the pilot through a rotating tunnel of illuminated ribs.
  const tunnelMat = basic(0x7affff, {
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const tunnel = batch(scene, cube, tunnelMat, (add) => {
    for (let i = 0; i < 18; i++)
      for (let j = 0; j < 12; j++) {
        const a = (tau * j) / 12 + i * 0.113;
        add(
          5.32 * cos(a),
          5.32 * sin(a),
          -i * 2.25,
          0.055,
          2.26,
          0.09,
          0,
          0,
          a,
        );
      }
  });
  let stage = -1,
    width = 0,
    height = 0,
    ratio = 1,
    prevMenu = false,
    prevT = 0;
  return ({ t, menu, level, age, roll, reduced }) => {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!h || !w) return;
    const tall = w / h < 1.09,
      offset = menu && !tall ? 0.187 : 0;
    if (w !== width || h !== height || menu !== prevMenu) {
      width = w;
      height = h;
      prevMenu = menu;
      ratio = min(devicePixelRatio || 1, 1.65, Math.sqrt(1940000 / (w * h)));
      r.setPixelRatio(ratio);
      r.setSize(w, h, false);
      waterUniforms.res.value.set(canvas.width, canvas.height);
      cam.aspect = w / h;
      cam.fov = tall ? 68 : 57;
      cam.setViewOffset(w, h, -offset * w, 0, w, h);
      waterUniforms.shift.value = offset;
      stage = -1;
    }
    if (stage !== level) {
      stage = level;
      const colors = biomes[level];
      peaks.geometry = rocks[level];
      city.visible = level === 0;
      env[level] ??= new T.CanvasTexture(sky(level));
      let tex = env[level];
      tex.colorSpace = T.SRGBColorSpace;
      tex.needsUpdate = true;
      const sw = min(1, (w / h) * 0.536),
        sh = 1.01;
      tex.repeat.set(sw, sh);
      tex.offset.set(0.5 - sw * (0.5 + offset), -0.178);
      scene.background = tex;
      waterUniforms.sky.value = tex;
      neon.color.set(colors[5]);
      trim.color.set(colors[6]);
      hull.color.set(colors[7]);
      waterUniforms.tone.value.copy(neon.color);
      scene.fog.color.set(colors[3]);
    }
    const phase = reduced ? 1 : min(1, age / 0.77),
      speed = reduced ? 0 : sin(phase * Math.PI),
      drive = smooth(phase),
      u = reduced ? 0 : t;
    road += max(0, min(0.08, t - prevT)) * (menu ? 2.8 : 10 + 65 * speed);
    prevT = t;
    drift.value = waterUniforms.road.value = reduced ? 0 : road % 140;
    waterUniforms.time.value = u;
    cam.position.set(0.33 * sin(0.53 * u), 5.5, 10 + speed * 0.64);
    cam.rotation.set(
      -0.123,
      0.013 * sin(u * 0.53),
      0.017 * sin(u * 0.7) + speed * (roll ? 0.069 : 0.022),
    );
    for (let j = 0; j < 3; j++) {
      const a = rings[j],
        n = j - (phase < 1 ? drive : 0),
        z = -13 - 25 * n;
      a.root.position.set(
        n * 0.77 * sin(0.7 * u + n),
        4.19 + 0.33 * cos(n * 1.3 + u * 0.5),
        z,
      );
      a.rotor.rotation.z = u * 0.24 + j * 0.34 + drive * 1.57;
      a.haze.material.opacity = 0.099 + speed * 0.22;
    }
    const s = ship.root,
      scale = menu
        ? tall
          ? min(0.39, (w / h) * 0.61)
          : min(0.713, (0.42 * w) / h)
        : min(0.535, (w / h) * 0.61);
    s.scale.setScalar(scale);
    s.position.set(
      (menu && !tall ? 0.16 : 0) +
        (menu ? 0.255 : 0.47) * sin(0.7 * u) +
        speed * 0.36,
      (menu && tall ? 3.8 : 3.28) + 0.106 * sin(2 * u) + speed * 0.64,
      menu ? 2.35 : 2.7,
    );
    s.rotation.set(
      0.115 + 0.032 * cos(u) + speed * 0.15,
      menu ? -0.29 + 0.085 * sin(0.6 * u) : 0.088 * sin(0.7 * u),
      0.12 * sin(0.7 * u + 0.9) +
        (menu ? -0.23 : 0) +
        (roll && !reduced ? -tau * drive : speed * 0.42),
    );
    ship.fire(u, speed, level);
    tunnel.visible = roll && speed > 0.1;
    if (tunnel.visible) {
      tunnelMat.color.copy(neon.color);
      tunnelMat.opacity = speed * 0.78;
      tunnel.rotation.z = -drive * 1.22;
      tunnel.position.set(0, 4, 4 + drive * 16);
    }
    sparks.visible = speed > 0.08;
    sparks.position.z = 10 * drive;
    sparks.scale.z = 0.25 + speed;
    burst.visible = speed > 0.2;
    burst.position.set(0, 4, -12 + drive * 19);
    burst.scale.setScalar(0.3 + drive * 1.22);
    burst.rotation.z = u;
    r.render(scene, cam);
  };
}
function fallback(canvas, sky) {
  const g = canvas.getContext("2d");
  return ({ t, menu, level, age, roll, reduced }) => {
    const w = (canvas.width = canvas.clientWidth),
      h = (canvas.height = canvas.clientHeight);
    if (!h || !w) return;
    const x = w * (menu && w > h * 1.09 ? 0.68 : 0.5),
      y = h * 0.49,
      d = min(w, h),
      p = reduced ? 0 : min(1, age / 0.8);
    g.drawImage(sky(level), 0, 0, 1600, 513, 0, 0, w, y);
    g.save();
    g.translate(0, h);
    g.scale(1, -1);
    g.drawImage(sky(level), 0, 0, 1600, 513, 0, 0, w, h - y);
    g.fillStyle = "#15135788";
    g.fillRect(0, 0, w, h - y);
    g.restore();
    g.translate(x, y);
    g.strokeStyle = biomes[level][5];
    g.shadowColor = g.strokeStyle;
    g.shadowBlur = 11;
    for (let j = 0; j < 3; j++) {
      let r = (d * 0.195) / (1 + j - p * 0.94);
      g.lineWidth = r * 0.09;
      g.beginPath();
      g.arc(0, 0, r, 0, tau);
      g.stroke();
      g.setLineDash([r * 0.27, r * 0.14]);
      g.beginPath();
      g.arc(
        0,
        0,
        r * 1.17,
        reduced ? 0 : t * 0.3,
        (reduced ? 0 : t * 0.3) + tau,
      );
      g.stroke();
      g.setLineDash([]);
    }
    g.translate(0, h * 0.21);
    g.scale(d / 450, d / 450);
    g.rotate(reduced ? 0 : 0.15 * sin(t) + (roll ? p * tau : 0));
    function poly(a, c) {
      g.fillStyle = c;
      g.beginPath();
      a.forEach(([x, y]) => g.lineTo(x, y));
      g.closePath();
      g.fill();
    }
    for (const s of [1, -1]) {
      g.save();
      g.scale(s, 1);
      poly(
        [
          [0, -67],
          [120, 33],
          [24, 16],
          [0, 31],
        ],
        "#effdff",
      );
      poly(
        [
          [28, -25],
          [121, 34],
          [80, 18],
        ],
        "#ff5720",
      );
      poly(
        [
          [17, 20],
          [48, 20],
          [33, 90],
        ],
        "#48faff",
      );
      poly(
        [
          [14, 24],
          [23, -19],
          [59, -48],
          [48, 25],
        ],
        "#332963",
      );
      poly(
        [
          [18, 21],
          [42, -21],
          [35, 19],
        ],
        "#ff4822",
      );
      g.restore();
    }
    poly(
      [
        [0, -56],
        [-17, 2],
        [0, 24],
        [17, 2],
      ],
      "#043e6c",
    );
  };
}
