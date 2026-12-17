import * as T from "../store/vendor/three.module.min.js";
import { clamp } from "./motion.mjs?v=harbor-1";
export function bloom() {
  const c = document.createElement("canvas");
  c.width = c.height = 96;
  const g = c.getContext("2d"),
    f = g.createRadialGradient(48, 48, 0, 48, 48, 48);
  for (const [p, a] of [
    [0, 1],
    [0.16, 0.68],
    [0.43, 0.2],
    [1, 0],
  ])
    f.addColorStop(p, "rgba(255,255,255," + a + ")");
  g.fillStyle = f;
  g.fillRect(0, 0, 96, 96);
  return new T.CanvasTexture(c);
}
export function flare(parent, map, color, x, y, z, size) {
  const o = new T.Sprite(
    new T.SpriteMaterial({
      color,
      map,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  o.position.set(x, y, z);
  o.scale.setScalar(size);
  parent.add(o);
  return o;
}
export function effects(scene, glow) {
  const shadow = new T.Mesh(
    new T.PlaneGeometry(2.8, 2.15),
    new T.MeshBasicMaterial({
      color: 0x100b27,
      map: glow,
      transparent: true,
      depthWrite: false,
      opacity: 0.86,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  scene.add(shadow);
  const pix = new T.InstancedMesh(
      new T.OctahedronGeometry(1),
      new T.MeshBasicMaterial({ toneMapped: false }),
      128,
    ),
    dummy = new T.Object3D(),
    particles = [];
  pix.frustumCulled = false;
  pix.count = 0;
  scene.add(pix);
  const colors = ["#ffffd9", "#ffc000", "#ff7112", "#78ffff", "#ffffff"].map(
    (c) => new T.Color(c),
  );
  const trail = [];
  for (let j = 0; j < 2; j++) {
    const geo = new T.BufferGeometry(),
      pos = new Float32Array(3 * 2 * 22),
      col = [],
      ind = [];
    geo.setAttribute("position", new T.BufferAttribute(pos, 3));
    for (let k = 0; k < 22; k++) {
      let b = 1 - k / 21;
      for (let a = 0; a < 2; a++)
        col.push(j ? 1 : 0.17, j ? 0.42 : 0.95, j ? 0.035 : 1, b);
      if (k) {
        let l = 2 * k;
        ind.push(l - 2, l - 1, l, l, l - 1, l + 1);
      }
    }
    geo.setIndex(ind);
    geo.setAttribute("color", new T.Float32BufferAttribute(col, 4));
    const mesh = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        side: T.DoubleSide,
        depthWrite: false,
        toneMapped: false,
        blending: T.AdditiveBlending,
      }),
    );
    mesh.frustumCulled = false;
    scene.add(mesh);
    trail.push({ mesh, pos, path: [] });
  }
  const stream = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshBasicMaterial({
      color: 0xfff6bd,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    42,
  );
  scene.add(stream);
  stream.frustumCulled = false;
  const halo = new T.Mesh(
    new T.RingGeometry(0.83, 1, 42),
    new T.MeshBasicMaterial({
      color: 0x7cffff,
      side: T.DoubleSide,
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
    }),
  );
  scene.add(halo);
  halo.rotation.x = -Math.PI / 2;
  let pending = 0,
    wasAir = false,
    beat = 0,
    ring = 1;
  function spray(x, y, n, gold) {
    for (let i = 0; i < n; i++) {
      const a = i * 2.399,
        r = 1 + ((i * 13) % 11) * 0.38;
      particles.push({
        x,
        y,
        z: 0.05,
        dx: Math.cos(a) * r,
        dy: Math.sin(a) * r + (gold ? 2.5 : 1),
        dz: -(i % 6) * 0.64,
        age: 0,
        life: gold ? 0.54 : 0.34,
        c: gold ? i % 3 : 3 + (i % 2),
      });
    }
  }
  return {
    event(type) {
      if (type === "mode") {
        particles.length = 0;
        for (const a of trail) a.path = [];
        pending = 0;
        ring = 1;
        wasAir = false;
      }
      if (type === "coin") pending += 11;
      if (type === "miss") pending = 0;
    },
    draw(m, runner, dt) {
      const { x, y } = runner.position;
      shadow.position.set(x, 0.224 + m.shadowY, 0);
      shadow.material.opacity = 0.88 / (1 + Math.abs(y - m.shadowY) * 0.51);
      stream.visible = !m.reduced && m.boost > 0.13;
      if (stream.visible) {
        stream.material.opacity = clamp((m.boost - 0.13) * 0.53);
        for (let i = 0; i < 42; i++) {
          const a = i * 2.39;
          dummy.position.set(
            x * 0.5 + Math.cos(a) * 5.8,
            y + 2 + Math.sin(a) * 3.89,
            29 - ((i * 7.15 + m.t * 42) % 36),
          );
          dummy.scale.set(0.012, 0.012, 1 + m.boost * 3);
          dummy.updateMatrix();
          stream.setMatrixAt(i, dummy.matrix);
        }
        stream.instanceMatrix.needsUpdate = true;
      }
      if (!m.reduced && dt > 0) {
        if (pending) spray(x, y + 1.5, pending, true);
        if (wasAir && m.air < 0.18) {
          spray(x, y + 0.14, 17, false);
          ring = 0;
          halo.position.set(x, y + 0.06, 0);
        }
        if (
          Math.floor(beat * 2) !== Math.floor(m.beat * 2) &&
          m.idle < 0.1 &&
          m.air < 0.1
        )
          spray(x + (beat > 0.5 ? 0.17 : -0.17), y + 0.14, 3, false);
      }
      beat = m.beat;
      wasAir = m.air >= 0.18;
      pending = 0;
      ring += dt * 2.9;
      halo.visible = ring < 1 && !m.reduced;
      halo.material.opacity = (1 - ring) * 0.85;
      halo.scale.setScalar(0.22 + ring * 1.24);
      for (let k = 0; k < 2; k++) {
        const { mesh, pos, path } = trail[k];
        mesh.visible =
          !m.reduced && m.idle < 0.2 && (m.boost > 0.072 || m.air > 0.28);
        if (dt > 0) {
          for (let p of path) p.z -= dt * 12.5;
          const track = runner.userData.limbs[k].ankle;
          const v = track.getWorldPosition(new T.Vector3());
          v.z -= 0.125;
          v.y += 0.04;
          path.unshift(v);
          if (path.length > 22) path.pop();
        }
        if (mesh.visible && path.length) {
          for (let j = 0; j < 22; j++) {
            const v = path[Math.min(j, path.length - 1)],
              r = (1 - j / 22) * (0.043 + m.superLift * 0.046);
            pos.set([v.x - r, v.y, v.z, v.x + r, v.y + 0.019, v.z], 6 * j);
          }
          mesh.geometry.attributes.position.needsUpdate = true;
          mesh.material.opacity = clamp(0.81 * m.boost + 0.54 * m.air);
        }
      }
      dummy.rotation.set(0, 0, 0);
      let k = 0;
      for (let j = particles.length - 1; j >= 0; j--) {
        const p = particles[j];
        p.age += dt;
        if (p.age > p.life || k >= 128) {
          particles.splice(j, 1);
          continue;
        }
        p.x += p.dx * dt;
        p.y += p.dy * dt;
        p.z += p.dz * dt;
        p.dy -= 9 * dt;
        const s = (1 - p.age / p.life) * 0.061;
        dummy.position.set(p.x, p.y, p.z);
        dummy.scale.set(s, s * 1.55, s);
        dummy.rotation.z = j + p.age * 3;
        dummy.updateMatrix();
        pix.setMatrixAt(k, dummy.matrix);
        pix.setColorAt(k++, colors[p.c]);
      }
      pix.count = k;
      pix.instanceMatrix.needsUpdate = true;
      if (pix.instanceColor) pix.instanceColor.needsUpdate = true;
    },
  };
}
