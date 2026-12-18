import { Motion, clamp, cycle } from "./gallop.mjs?v=classic2";

// Start each stride with the hind feet coming down. The original drawings
// already contain the rider's seat, hand and rein motion. Never stretch a limb.
const poses = [6, 7, 0, 1, 2, 3, 4, 5];
export function frameAt(phase) {
  const p = cycle(phase);
  return poses[
    p < 0.13
      ? 0
      : p < 0.25
        ? 1
        : p < 0.34
          ? 2
          : p < 0.415
            ? 3
            : p < 0.557
              ? 4
              : p < 0.707
                ? 5
                : p < 0.87
                  ? 6
                  : 7
  ];
}
export function framing(w, h, split, lens) {
  const small = clamp((1.94 - w / h) * 1.3);
  const size = Math.min(
    w * (0.33 + 0.13 * small + 0.068 * lens),
    h * (0.633 + 0.101 * lens),
    505,
  );
  const other = size * (0.8 + 0.055 * small);
  // Both noses share a start line. Reserve the whole horse at each extreme.
  const x = (w + size * 0.93) * 0.5;
  const span = Math.min(size * 0.84, Math.max(0, (w - size) * 0.46));
  return [size, other].map((width, i) => ({
    width,
    nose: x + (i ? -1 : 1) * span * split,
    y: h * (i ? 0.551 + 0.019 * lens : 0.911 + 0.007 * lens),
  }));
}

function strip(ctx, image, sourceY, sourceH, y, height, offset, width) {
  const tile = (height * image.naturalWidth) / sourceH;
  let x = -(offset % (tile * 2));
  for (let n = 0; x < width; n++, x += tile) {
    if (x + tile < 0) continue;
    ctx.save();
    ctx.translate(n % 2 ? x + tile : x, y);
    if (n % 2) ctx.scale(-1, 1);
    ctx.drawImage(
      image,
      0,
      sourceY,
      image.naturalWidth,
      sourceH,
      0,
      0,
      tile + 0.55,
      height,
    );
    ctx.restore();
  }
}
function finishMark(ctx, x, h) {
  ctx.save();
  ctx.translate(x, 0);
  const unit = h * 0.025;
  for (let i = 0; i < 20; i++)
    for (let j = 0; j < 3; j++) {
      ctx.fillStyle = (i + j) % 2 ? "#fff8dc" : "#153036";
      ctx.fillRect(
        (j - 1) * unit,
        h * 0.503 + i * unit,
        unit + 0.4,
        unit + 0.5,
      );
    }
  ctx.fillStyle = "#fff8dc";
  ctx.fillRect(-unit * 0.36, h * 0.225, unit * 0.78, h * 0.34);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = "#cf3130";
    ctx.fillRect(
      -unit * 0.36,
      h * 0.225 + i * unit * 2.7,
      unit * 0.78,
      unit * 1.34,
    );
  }
  ctx.fillStyle = "#113c35";
  ctx.strokeStyle = "#ffdd79";
  ctx.lineWidth = 2;
  ctx.fillRect(-unit * 4.5, h * 0.15, unit * 9, unit * 3.1);
  ctx.strokeRect(-unit * 4.5, h * 0.15, unit * 9, unit * 3.1);
  ctx.font = "900 " + unit * 1.62 + "px system-ui";
  ctx.fillStyle = "#fff8dc";
  ctx.textAlign = "center";
  ctx.fillText("FINISH", 0, h * 0.203);
  ctx.restore();
}

function makeView() {
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d", { alpha: false });
  canvas.className = "downsCanvas";
  canvas.setAttribute("role", "img");
  canvas.setAttribute(
    "aria-label",
    "Tiger Downs. Your horse in the near lane and the pace horse in the far lane.",
  );
  const wrap = document.createElement("div");
  wrap.className = "downsScene";
  wrap.append(canvas);
  const badges = ["YOU", "PACE"].map((name, i) => {
    const b = document.createElement("span");
    b.className = "downsTag " + (i ? "blue" : "gold");
    b.textContent = name;
    wrap.append(b);
    return b;
  });
  let savedArt,
    close = false,
    host,
    prev,
    lens = 0,
    pool = [],
    seed = 42;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const camera = document.getElementById("raceCamera");
  camera.onclick = () => {
    close = !close;
    camera.textContent = close ? "Wide view" : "Rail cam";
    camera.setAttribute("aria-pressed", String(close));
  };
  function detach() {
    host?.classList.remove("downsLive");
    wrap.remove();
    host = null;
    camera.hidden = true;
  }
  function render(el, d, look, hits, dt, reduced, remaining) {
    const art = window.HorseRaceCinema?.broadcast?.();
    if (!art) {
      detach();
      return;
    }
    savedArt = art;
    if (host !== el) {
      detach();
      host = el;
      host.append(wrap);
      host.classList.add("downsLive");
      camera.hidden = false;
    }
    const first = prev !== d;
    if (first) {
      prev = d;
      pool = [];
      lens = +close;
    }
    const w = el.clientWidth,
      h = el.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(
      2,
      Math.max(1, devicePixelRatio || 1),
      Math.sqrt(2400000 / (w * h)),
    );
    const bw = Math.round(w * ratio),
      bh = Math.round(h * ratio);
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    ctx.setTransform(bw / w, 0, 0, bh / h, 0, 0);
    ctx.imageSmoothingEnabled = true;
    const final = remaining != null && remaining < 4.7;
    const desired = close ? 1 : final ? 0.48 : 0;
    if (reduced || !d.elapsed) lens = desired;
    else if (dt) lens += (desired - lens) * (1 - Math.exp(-dt * 5));
    const power = reduced ? 0 : d.power;
    const lanes = framing(w, h, d.split, lens + power * 0.32);
    const dist = reduced ? 0 : d.travel;
    const pano = art.course,
      H = pano.naturalHeight;
    // Distant grandstand, near rail and running surface have different depths.
    const horizon = h * (0.451 + 0.031 * lens);
    const m = h * 0.152;
    strip(ctx, pano, 0, H * 0.56, 0, horizon + 1, dist * m * 0.126, w);
    strip(ctx, pano, H * 0.56, H * 0.44, horizon, h - horizon + 1, dist * m, w);
    const light = ctx.createLinearGradient(0, horizon, 0, h);
    light.addColorStop(0, "#51251524");
    light.addColorStop(0.47, "#feb56108");
    light.addColorStop(1, "#5d230f3b");
    ctx.fillStyle = light;
    ctx.fillRect(0, horizon, w, h - horizon);
    if (final && !reduced)
      finishMark(
        ctx,
        Math.max(...lanes.map((l) => l.nose)) +
          Math.max(0, remaining - 0.1) * h * 1.4,
        h,
      );
    if (reduced) pool = [];
    for (const p of pool) {
      p.t += dt;
      p.x -= dt * (d.speed + 0.8) * m * (p.i ? 0.84 : 1);
      p.y += p.v * dt;
      p.v -= dt * 425;
    }
    pool = pool.filter((p) => p.t < p.life);
    for (const e of hits) {
      const l = lanes[e.horse],
        x = l.nose - l.width * [0.73, 0.69, 0.25, 0.33][e.leg];
      for (let i = 0; i < 9; i++) {
        pool.push({
          i: e.horse,
          x: x + rand() * 12,
          y: 0,
          v: 32 + rand() * 66,
          life: 0.26 + rand() * 0.23,
          t: 0,
          smoke: i < 3,
          scale: rand() * 0.7 + 0.5,
          color: e.horse
            ? "#6e3718"
            : look.trail === "gold"
              ? "#ffce44"
              : look.trail === "rainbow"
                ? "hsl(" + rand() * 360 + ",85%,62%)"
                : look.trail === "flame"
                  ? "#ff742b"
                  : look.trail === "sparkle"
                    ? "#ffeeba"
                    : "#753e23",
        });
      }
    }
    for (const i of [1, 0]) {
      const l = lanes[i],
        horse = d.horses[i],
        phase = horse.phase;
      const f = reduced || !d.elapsed ? 0 : frameAt(phase);
      const { cw, ch, y: top, h: height } = art.crop;
      const scale = l.width / cw,
        ox = l.nose - l.width * 0.981;
      const flight =
        reduced || !d.elapsed
          ? 0
          : Math.max(0, -Math.cos(phase * Math.PI * 2 - 1.87));
      const bob =
        reduced || !d.elapsed
          ? 0
          : Math.cos(phase * Math.PI * 2 + 1.22) * 0.012 * l.width;
      const ground = l.y;
      const oy =
        ground - height * scale + Math.min(0.012 * l.width, bob + 5 * scale);
      const sx = (f % 4) * cw,
        sy = Math.floor(f / 4) * ch + top;
      const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      shade.addColorStop(0, "#381c0ec9");
      shade.addColorStop(1, "#381c0e00");
      ctx.save();
      ctx.translate(l.nose - 0.47 * l.width, ground - 0.006 * l.width);
      ctx.scale(l.width * 0.49, l.width * 0.052);
      ctx.fillStyle = shade;
      ctx.globalAlpha = 0.91 - 0.26 * flight;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
      for (const p of pool)
        if (p.i === i) {
          const u = p.t / p.life;
          const py = ground - (Math.max(0, p.y) * l.width) / 320;
          ctx.globalAlpha = (1 - u) * (p.smoke ? 0.3 : 0.83);
          if (p.smoke) {
            const r = (0.014 + u * 0.078) * p.scale * l.width;
            const dust = ctx.createRadialGradient(p.x, py, 0, p.x, py, r);
            dust.addColorStop(0, "#ffdfac");
            dust.addColorStop(1, "#efbd7700");
            ctx.fillStyle = dust;
            ctx.fillRect(p.x - r, py - r, 2 * r, 2 * r);
          } else {
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x, py, 2.4 * p.scale, 2.1 * p.scale);
          }
        }
      ctx.globalAlpha = 1;
      ctx.drawImage(
        art.riders[i],
        sx,
        sy,
        cw,
        height,
        ox,
        oy,
        l.width,
        height * scale,
      );
      const badge = badges[i];
      badge.style.left =
        clamp(l.nose - l.width * (i ? 0.48 : 0.925), 34, w - 34) + "px";
      badge.style.top =
        Math.max(22, ground - height * scale * (i ? 1 : 0.66) - 3) + "px";
      badge.dataset.stride = f;
    }
    // Trackside fence stays below the hooves in both cameras.
    const y = h * 0.955,
      spacing = Math.max(82, h * 0.51);
    ctx.fillStyle = "#88572c";
    ctx.fillRect(0, y + 3, w, 4);
    ctx.fillStyle = "#fff5d9";
    for (let x = -((dist * m * 1.24) % spacing); x < w; x += spacing)
      ctx.fillRect(x, y, spacing * 0.058, h - y);
    ctx.fillRect(0, y, w, Math.max(3, h * 0.014));
    badges[0].textContent = d.hit > 0 ? "YOU  +1" : "YOU";
    wrap.classList.toggle("surging", d.hit > 0);
    wrap.dataset.camera = close ? "rail" : "wide";
  }
  function finish() {
    const card = document.querySelector("#app .sign");
    if (!host || !card || card.querySelector(".downsFinish")) return;
    const art = savedArt;
    if (!art || !host.classList.contains("downsLive")) return;
    const shot = document.createElement("canvas");
    shot.className = "downsFinish";
    shot.width = 1280;
    shot.height = 370;
    shot.setAttribute("aria-hidden", "true");
    const c = shot.getContext("2d");
    const { course, crop, riders } = art;
    const H = course.naturalHeight,
      W = course.naturalWidth;
    c.drawImage(course, W * 0.095, 0, W * 0.81, H * 0.93, 0, 0, 1280, 370);
    finishMark(c, 910, 370);
    c.fillStyle = "#451e0d55";
    c.beginPath();
    c.ellipse(650, 347, 178, 12, 0, 0, Math.PI * 2);
    c.fill();
    c.drawImage(
      riders[0],
      0,
      crop.y,
      crop.cw,
      crop.h,
      425,
      347 - (449 * crop.h) / crop.cw,
      449,
      (449 * crop.h) / crop.cw,
    );
    const medal = card.firstElementChild;
    card.classList.add("downsResult");
    card.prepend(shot);
    if (medal) medal.classList.add("downsMedal");
    if (!low.matches) {
      const shower = document.createElement("div");
      shower.className = "downsConfetti";
      shower.setAttribute("aria-hidden", "true");
      for (let j = 0; j < 45; j++) {
        const flake = document.createElement("i");
        flake.style.cssText =
          "left:" +
          rand() * 100 +
          "%;background:" +
          ["#ffd767", "#fff5d9", "#d03b2b", "#1aa68b"][j % 4] +
          ";animation-delay:" +
          rand() * 0.82 +
          "s;animation-duration:" +
          (1.1 + rand() * 0.86) +
          "s;";
        shower.append(flake);
      }
      card.append(shower);
    }
  }
  return { render, detach, finish };
}

const low = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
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
        // The exhibition uses a finite deck instead of the timed clock.
        if (
          info.automated &&
          race.i === race.items.length - 1 &&
          d.closeAt == null
        )
          d.closeAt = d.elapsed + 1.25;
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
      if (typeof K !== "undefined" && K.stage === "done") view?.finish();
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
if (typeof window !== "undefined") requestAnimationFrame(loop);
