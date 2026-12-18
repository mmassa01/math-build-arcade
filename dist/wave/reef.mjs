import * as T from "../store/vendor/three.module.min.js";
const { sin, cos, PI, min, max } = Math;
const tau = 2 * PI;
const mod = (s, l) => s - l * Math.floor(s / l);
const clamp = (x) => min(1, max(0, x));
// Sample the same racing line at the camera and at each course marker.
const center = (s) =>
  10 * sin((tau * s) / 240) + 4 * sin((tau * s) / 120 + 0.7);
export const bend = (distance, z) => center(distance - z) - center(distance);
export const segmentZ = (distance, at) => mod(distance - at + 342, 384) - 342;

// One vertex-colored mesh per section. No extra draw call per frond or rock.
function painter(seed) {
  const p = [],
    colors = [],
    temp = new T.Vector3(),
    m = new T.Matrix4(),
    r = new T.Quaternion(),
    v = new T.Vector3();
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const cube = new T.BoxGeometry(),
    leaf = new T.OctahedronGeometry(),
    stone = new T.DodecahedronGeometry(1, 0),
    pole = new T.CylinderGeometry(1, 1, 1, 7);
  function dab(geo, color, x, y, z, a, b, c, rx = 0, ry = 0, rz = 0) {
    if (rx instanceof T.Quaternion) r.copy(rx);
    else r.setFromEuler(new T.Euler(rx, ry, rz));
    m.compose(v.set(x, y, z), r, temp.set(a, b, c));
    const co = new T.Color(color),
      attr = geo.attributes.position,
      index = geo.index;
    for (let i = 0; i < (index ? index.count : attr.count); i++) {
      temp.fromBufferAttribute(attr, index ? index.getX(i) : i).applyMatrix4(m);
      p.push(temp.x, temp.y, temp.z);
      colors.push(co.r, co.g, co.b);
    }
  }
  const box = (...args) => dab(cube, ...args),
    rock = (...args) => dab(stone, ...args);
  function bar(color, x, y, z, X, Y, Z, radius) {
    const dir = new T.Vector3(X - x, Y - y, Z - z);
    const len = dir.length();
    dab(
      pole,
      color,
      (x + X) / 2,
      (y + Y) / 2,
      (z + Z) / 2,
      radius,
      len,
      radius,
      new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        dir.normalize(),
      ),
    );
  }
  function palm(x, y, z, h) {
    const tilt = (random() - 0.5) * 0.74,
      tx = x + tilt * h * 0.75,
      ty = y + h;
    bar("#835039", x, y - 0.5, z, x + tilt * h * 0.24, y + h * 0.5, z, 0.23);
    bar("#ab7642", x + tilt * h * 0.24, y + h * 0.5, z, tx, ty, z, 0.175);
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4,
        len = h * (0.42 + random() * 0.23),
        co = ["#356b31", "#8fc733", "#20744d", "#519c37"][i % 4];
      let prev = [tx, ty, z];
      for (let j = 1; j <= 4; j++) {
        const t = j / 4,
          next = [
            tx + cos(a) * len * t,
            ty + len * (t * (0.95 + (i % 3) * 0.19) - 1.36 * t * t),
            z + sin(a) * len * t,
          ];
        const dx = next[0] - prev[0],
          dy = next[1] - prev[1],
          dz = next[2] - prev[2];
        const span = Math.hypot(dx, dy, dz);
        dab(
          leaf,
          co,
          (prev[0] + next[0]) * 0.5,
          (prev[1] + next[1]) * 0.5,
          (prev[2] + next[2]) * 0.5,
          span * 0.79,
          0.096,
          0.52 * (1.18 - t * 0.86),
          new T.Quaternion().setFromUnitVectors(
            new T.Vector3(1, 0, 0),
            new T.Vector3(dx, dy, dz).normalize(),
          ),
        );
        prev = next;
      }
    }
  }
  function mesh() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    leaf.dispose();
    cube.dispose();
    stone.dispose();
    pole.dispose();
    const material = new T.MeshLambertMaterial({
      vertexColors: true,
      side: T.DoubleSide,
    });
    material.onBeforeCompile = (shader) => {
      shader.vertexShader =
        "varying vec3 shoreP;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n shoreP=position;",
        );
      shader.fragmentShader =
        `varying vec3 shoreP;
    float fleck(vec3 p){
     p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
    }
    float grain(vec3 p){
     vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
     vec3 x=vec3(1,0,0),y=x.yxz,z=x.yzx;
     return mix(mix(mix(fleck(i),fleck(i+x),f.x),mix(fleck(i+y),fleck(i+y+x),f.x),f.y),
      mix(mix(fleck(i+z),fleck(i+z+x),f.x),mix(fleck(i+y+z),fleck(i+y+z+x),f.x),f.y),f.z);
    }
    ` +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
     vec3 uvw=shoreP*vec3(.87,1.6,.87);
     float moss=grain(uvw)+.56*grain(uvw*3.7)+.31*grain(uvw*14.);
     if(diffuseColor.g>diffuseColor.r && diffuseColor.g>diffuseColor.b){
       diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.21,.35,.38),vec3(.42,.76,.07),smoothstep(.68,1.64,moss));
     }else if(diffuseColor.r>diffuseColor.b && diffuseColor.b<.32){
       diffuseColor.rgb*=.36+1.02*moss;
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.4,.077),smoothstep(1.22,1.6,moss)*smoothstep(1.,4.,shoreP.y));
     }
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.9,.92),.84*(1.-smoothstep(.05,.5,shoreP.y+.23*moss)));
    `,
        );
    };
    return new T.Mesh(g, material);
  }
  return { box, rock, bar, palm, mesh, random };
}
function island(index, side) {
  const { box, rock, bar, palm, mesh, random } = painter(91 + index);
  const tall = index === 1 || index === 4;
  for (let n = 0; n < 16; n++) {
    const z = n * 2.6 - 20,
      h =
        (1 + sin(n * 1.42) * 0.35) *
        (tall ? 10 : 2.6) *
        (0.9 + random() * 0.52);
    const x = side * (19 + random() * 6);
    rock("#f5cb86", x, -0.4, z, 10, 1.7, 6);
    rock(
      ["#71544a", "#805e44", "#99765c", "#725344"][n % 4],
      x,
      h * 0.31,
      z,
      5.7,
      h * 0.72,
      5.3,
      0,
      n,
      0.1,
    );
    rock(n % 2 ? "#388153" : "#6caa39", x, h * 0.9, z, 5.6, 1 + h * 0.15, 5);
    for (let j = 0; j < 4; j++)
      rock(
        ["#236f46", "#84ae37", "#287852"][j % 3],
        x + random() * 7 - 3.5,
        h * 0.94 + random(),
        z + random() * 4,
        2.4,
        1.8,
        2.6,
      );
    if (n % 4 === 0)
      palm(side * (14.1 + random() * 2), 0.42, z, 5.6 + random() * 4);
  }
  if (!tall) {
    box("#743f22", side * 12, 1, 0, 4, 0.55, 21);
    for (let i = -10; i <= 10; i += 2) {
      box("#70432d", side * 10.5, 0.23, i, 0.36, 3.5, 0.4);
      box("#ffebb7", side * 10.5, 1.83, i, 0.39, 0.32, 0.44);
      for (let j = 0; j < 4; j++) {
        const z = i + random() * 1.7,
          x = side * (11.25 + random() * 1.7);
        box(
          ["#08b6c8", "#ffe75d", "#ec4228", "#def7ff"][j],
          x,
          1.86,
          z,
          0.47,
          1.08,
          0.42,
        );
        rock(j % 2 ? "#ffb77e" : "#a26139", x, 2.57, z, 0.23, 0.27, 0.23);
      }
    }
    for (const z of [-8, 0, 8]) {
      bar("#fff1ce", side * 10.8, 1, z, side * 10.8, 7, z, 0.086);
      for (let i = 0; i < 8; i++)
        box(
          i === 7 ? "#fff9cf" : index % 2 ? "#00a6ba" : "#ff5535",
          side * 10.79,
          5.73 - i * 0.072,
          z + 0.17 * i,
          0.13,
          2.32 - i * 0.18,
          0.19,
        );
    }
  }
  if (index === 3) {
    // Lighthouse above the breakwater.
    for (let i = 0; i < 6; i++)
      rock(
        i % 2 ? "#ff4e37" : "#fff4cf",
        side * 20,
        4 + i * 2,
        1,
        3.3 - i * 0.23,
        3,
        3.3 - i * 0.23,
      );
    box("#122746", side * 20, 15.5, 1, 5, 0.5, 5);
    box("#ffdc47", side * 20, 17.2, 1, 2.8, 3, 2.8);
    rock("#b72f2b", side * 20, 19, 1, 3, 1.2, 3);
  }
  if (tall) {
    for (let j = 0; j < 46; j++) {
      const z = random() * 40 - 20,
        x = side * (12 + random() * 4),
        size = 0.45 + random() * 1.83;
      if (Math.abs(z - 1) < 6)
        rock("#dbffff", x, 0.2, z, size, 0.3 + random() * 0.55, 1.1);
      else {
        rock(
          j % 2 ? "#ad8c6c" : "#a18271",
          x,
          0.45,
          z,
          size,
          size * 1.24,
          size,
          0,
          j,
          0.27,
        );
        rock("#62903a", x, size * 1.34, z, size, 0.57, size);
      }
    }
    for (let j = 0; j < 15; j++) {
      const z = j - 6;
      rock("#82665a", side * (15.15 - (z - 1) * 0.41), 5.3, z, 2.34, 7.6, 1.89);
      rock(
        "#7d6958",
        side * (14.9 - (z - 1) * 0.41),
        10.6,
        z,
        1.65,
        1.61,
        1.49,
      );
      rock(
        "#57843e",
        side * (14.8 - (z - 1) * 0.41),
        12.2,
        z,
        1.8,
        0.83 + random(),
        1.27,
      );
    }
  }
  const land = mesh();
  if (tall) {
    const falls = new T.Mesh(
      new T.PlaneGeometry(14, 12, 1, 1),
      new T.ShaderMaterial({
        transparent: true,
        side: T.DoubleSide,
        depthWrite: false,
        uniforms: { time: { value: 0 } },
        vertexShader:
          "varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `varying vec2 q;uniform float time;void main(){
     float x=q.x+.006*sin(24.*q.y+time*3.);float y=q.y+time*.79;
     float r=.5+.5*sin(343.*x+2.*sin(y*11.+x*160.));
     float edge=smoothstep(.0,.09,q.x)*smoothstep(.0,.09,1.-q.x);
     float fog=1.-smoothstep(.0,.17,q.y);
     float alpha=edge*(.84+.16*sin(x*56.))*(.79+.13*r+.08*sin(y*30.+120.*x));
     gl_FragColor=vec4(mix(vec3(.49,.86,.96),vec3(1.),clamp(r*.47+fog,0.,1.)),alpha);
   }`,
      }),
    );
    falls.position.set(side * 12.48, 5.88, 1);
    falls.rotation.y = -side * 1.18;
    land.add(falls);
  }
  return land;
}
function bridge() {
  const { box, bar, mesh } = painter(38);
  for (const s of [-1, 1]) {
    const x = s * 15.8;
    for (const z of [-2, 2]) {
      box("#f8ebcc", x, 9, z, 1.2, 21, 1.1);
      box("#fa4c28", x, 18, z, 1.3, 2, 1.2);
      for (let j = 1; j <= 7; j++)
        for (const k of [-1, 1])
          bar("#ffe9b1", x, 18 - j * 0.35, z, x + 2 * j * k, 7.4, z, 0.072);
    }
    box("#ff593b", x, 18, 0, 1.4, 1.3, 6.4);
  }
  box("#0b394b", 0, 6.8, 0, 87, 1.5, 5);
  box("#ff562e", 0, 7.2, 2.54, 87, 0.85, 0.1);
  for (let i = -40; i < 42; i += 2) box("#ffeda5", i, 7.7, 2.55, 1, 0.15, 0.18);
  return mesh();
}
function dolphin() {
  const { bar, rock, mesh } = painter(73);
  const skin = "#42778c";
  rock(skin, 0, 0, 0, 0.29, 0.32, 1.09);
  rock("#bde5ed", 0, -0.148, -0.14, 0.252, 0.22, 0.88);
  rock(skin, 0, -0.05, -0.925, 0.1, 0.082, 0.36);
  rock(skin, 0, 0.012, 0.91, 0.15, 0.155, 0.66);
  rock(skin, 0, 0.295, 0.035, 0.05, 0.32, 0.17, 0.51);
  for (const s of [-1, 1]) {
    rock(skin, 0.24 * s, -0.15, 0.05, 0.38, 0.046, 0.13, 0, -0.6 * s, -0.5 * s);
    rock(skin, 0.22 * s, -0.09, 1.37, 0.38, 0.058, 0.15, 0, -0.51 * s);
    rock("#081e31", s * 0.161, 0.055, -0.71, 0.04, 0.04, 0.04);
  }
  return mesh();
}
export function course(scene) {
  const pieces = [0, 1, 2, 3, 4, 5].map((i) => island(i, i % 2 ? 1 : -1));
  pieces.push(bridge());
  const distances = [49, 103, 175, 213, 293, 347, 145];
  const fish = [dolphin(), dolphin(), dolphin()];
  scene.add(...pieces, ...fish);
  return (distance, time, reduced, run) => {
    const d = reduced ? 0 : distance;
    pieces.forEach((piece, i) => {
      const z = segmentZ(d, distances[i]);
      piece.position.set(bend(d, z), 0, z);
      piece.visible = z < 40 && z > -303;
      if (piece.children.length)
        piece.children[0].material.uniforms.time = reduced ? 0 : time;
    });
    for (const [i, f] of fish.entries()) {
      const phase = mod(d - 45 - i * 5, 162) / 29;
      f.visible = !reduced && run && phase < 1;
      if (!f.visible) continue;
      const side = Math.floor((d - 45 - i * 5) / 162) % 2 ? -1 : 1;
      f.position.set(
        side * (4.3 + i * 0.69 + phase),
        -1.1 + 11 * phase * (1 - phase),
        -12 + phase * 11 + i * 0.6,
      );
      f.rotation.set(
        Math.atan((1 - 2 * phase) * 1.68),
        side * 0.14,
        side * 0.24,
      );
    }
  };
}
