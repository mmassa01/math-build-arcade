import * as T from "../store/vendor/three.module.min.js";
import { Motion, clamp } from "./gallop.mjs?v=derby1";
import { horse } from "./thoroughbred.mjs?v=derby1";
import { course, footprints } from "./downs-track.mjs?v=derby1";

function makeView() {
  const canvas = document.createElement("canvas");
  canvas.className = "downsCanvas";
  canvas.setAttribute("aria-hidden", "true");
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(29, 1, 0.1, 178);
  const track = course(scene),
    fx = footprints(scene);
  const pace = horse({ coat: "#525565", silk: "#178be9" }, true);
  let me,
    key,
    host,
    behind = false,
    quality = 1,
    slow = 0;
  scene.add(pace.root);
  const cache = new Map(),
    wrap = document.createElement("div");
  wrap.className = "downsScene";
  wrap.append(canvas);
  const badges = ["YOU", "PACE"].map((name, i) => {
    const e = document.createElement("span");
    e.className = "downsTag " + (i ? "blue" : "gold");
    e.textContent = name;
    wrap.append(e);
    return e;
  });
  const camera = document.getElementById("raceCamera");
  camera.onclick = () => {
    behind = !behind;
    camera.textContent = behind ? "Side view" : "Chase cam";
    camera.setAttribute("aria-pressed", String(behind));
  };
  function detach() {
    host?.classList.remove("downsLive");
    wrap.remove();
    host = null;
    camera.hidden = true;
  }
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    detach();
  });
  function render(el, d, look, events, dt, reduced, closing) {
    if (renderer.getContext().isContextLost()) return;
    if (host !== el) {
      detach();
      host = el;
      host.append(wrap);
      host.classList.add("downsLive");
      camera.hidden = false;
    }
    const newKey = JSON.stringify(look);
    if (key !== newKey) {
      if (me) scene.remove(me.root);
      key = newKey;
      if (!cache.has(key)) cache.set(key, horse(look));
      me = cache.get(key);
      scene.add(me.root);
      if (cache.size > 4) {
        const first = cache.keys().next().value;
        const entry = cache.get(first);
        entry.root.traverse((o) => {
          if (o.isMesh) {
            o.geometry.dispose();
            if (o.material.map) {
              o.material.map.dispose();
              o.material.dispose();
            }
          }
        });
        cache.delete(first);
      }
    }
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    const aspect = w / h;
    if (dt > 0.055 && d.elapsed > 0 && ++slow > 24 && quality > 0.84) {
      slow = 0;
      quality -= 0.16;
    }
    const ratio =
      Math.min(1.75, devicePixelRatio || 1, Math.sqrt(1500000 / (w * h))) *
      quality;
    const width = Math.round(w * ratio),
      height = Math.round(h * ratio);
    if (canvas.width !== width || canvas.height !== height)
      renderer.setSize(width, height, false);
    const power = reduced ? 0 : d.power;
    const lanes = [me.root, pace.root];
    if (behind) {
      const distance = 11.4 + Math.abs(d.split) * 2.6;
      cam.position.set(-distance, 3.9 - 0.27 * power, -3.6);
      cam.lookAt(0, 1.46, -3.6);
      cam.fov =
        Math.max(28, (2 * Math.atan(0.565 / aspect) * 180) / Math.PI) +
        2 * power;
      me.root.position.set(d.split * 3.9, 0, 0);
      pace.root.position.set(-d.split * 3.9, 0, -7.2);
    } else {
      // Project the two hoof planes separately so that a tie reads as a tie.
      const zoom = clamp((1.12 - aspect) * 0.62, 0, 0.22);
      cam.fov = 28 + zoom * 32 + power * 0.85;
      cam.position.set(0, 5.6, 10);
      cam.rotation.set(-0.301, 0, 0);
      const margin = Math.max(
        0,
        Math.tan((cam.fov * Math.PI) / 360) * aspect * 10.68 - 2.08,
      );
      const range = Math.min(4.45, margin * 0.92);
      me.root.position.set(range * d.split, 0, 0);
      pace.root.position.set(-range * d.split * 1.57, 0, -7.2);
    }
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    track(d, behind, closing, reduced);
    const poses = [
      me.update(d.horses[0], d, reduced),
      pace.update(d.horses[1], d, reduced),
    ];
    fx(d, lanes, poses, events, cam, dt, look.trail);
    renderer.render(scene, cam);
    for (let i = 0; i < 2; i++) {
      const p = lanes[i].position.clone();
      p.y = 2.34;
      if (!behind) {
        if (!i) {
          p.x -= aspect > 1.95 ? 1.89 : 1.3;
          p.y = 1.96;
        } else p.x -= 0.58;
      }
      p.project(cam);
      const tag = badges[i];
      tag.style.left = clamp(0.5 + p.x * 0.5, 0.1, 0.9) * w + "px";
      tag.style.top = Math.max(22, (0.5 - 0.5 * p.y) * h) + "px";
    }
    const hit = !reduced && d.hit > 0.02;
    badges[0].textContent = hit ? "YOU  +1" : "YOU";
    wrap.classList.toggle("surging", hit);
    wrap.dataset.camera = behind ? "chase" : "side";
  }
  return { render, detach };
}
const low = matchMedia("(prefers-reduced-motion: reduce)");
let view,
  last = 0,
  race,
  d,
  look,
  oldTrack,
  failed = false;
function loop(now) {
  const dt = Math.max(0, Math.min(0.16, (now - last) / 1000));
  last = now;
  try {
    const el = document.querySelector(".track2");
    const active =
      typeof K !== "undefined" &&
      K.stage === "race" &&
      K.R &&
      !K.R.finished &&
      el &&
      window.HorseRaceStatus;
    if (active && !failed) {
      const info = window.HorseRaceStatus(),
        snap = window.RacePaceSnapshot();
      if (info.waiting) {
        const label = document.querySelector(".race-skill");
        if (label && label.textContent !== "Ready at the gate")
          label.textContent = "Ready at the gate";
      }
      const stable = stableOf(K.sid);
      if (race !== K.R) {
        race = K.R;
        d = new Motion();
        window.DownsMotion = d;
      }
      if (el !== oldTrack) {
        oldTrack = el;
        look = {
          coat: stable.coat || "#B5651D",
          silk: stable.silk || "#f2b705",
          gear: gearFor(stable),
          trail: trailOf(K.sid),
        };
      }
      const stopped = info.paused || info.holding || document.hidden;
      const hits = d.advance(dt, snap, info, low.matches);
      window.DownsSound?.(d, hits, info);
      if (!stable.ride || stable.ride === "horse") {
        view ??= makeView();
        const timer = document.querySelector(".horse-controls .roundClock");
        const secs = timer?.textContent.match(/^(\d+):(\d+)/);
        const remaining = info.automated
          ? null
          : secs
            ? Number(secs[1]) * 60 + Number(secs[2])
            : null;
        if (remaining != null && remaining <= 5 && d.closeAt == null)
          d.closeAt = d.elapsed + remaining;
        view.render(
          el,
          d,
          look,
          hits,
          stopped || info.waiting ? 0 : dt,
          low.matches,
          d.closeAt == null ? null : d.closeAt - d.elapsed,
        );
      } else view?.detach();
    } else {
      view?.detach();
      oldTrack = null;
    }
  } catch (e) {
    console.warn("Tiger Downs will use the compatible course.", e);
    failed = true;
    document.getElementById("downsAudio").hidden = true;
    view?.detach();
  }
  if (!failed) requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
