// Metres in the horse's sagittal plane. x is forward, y is up.
// The race owns every result and deadline. This module samples its public score.
export const tau = Math.PI * 2;
const { sin, cos, atan2, acos, min, max, hypot, exp } = Math;
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
export const cycle = (x) => x - Math.floor(x);
export const mix = (a, b, t) => a + t * (b - a);
export function joint(a, b, l1, l2, bend) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    r = clamp(hypot(dx, dy), Math.abs(l1 - l2) + 1e-5, l1 + l2 - 1e-5);
  const theta =
    atan2(dy, dx) +
    bend * acos(clamp((l1 * l1 + r * r - l2 * l2) / (2 * l1 * r), -1, 1));
  return [a[0] + l1 * cos(theta), a[1] + l1 * sin(theta)];
}
// Stride timing: trailing hind, leading hind, trailing fore, leading fore, flight.
export const contacts = [0, 0.158, 0.353, 0.511];
const toeHeight = 0.057,
  ground = 0.225;
// Swing keys: time, reach from shoulder or hip, clearance, hoof pitch, cannon rake.
const hind = [
  [0, -0.62, 0, 0, -0.46],
  [0.09, -0.91, 0.17, -0.97, -0.76],
  [0.22, -0.99, 0.36, -1.38, -1.04],
  [0.43, -0.63, 0.45, -1.42, -0.79],
  [0.64, 0.038, 0.4, -0.96, -0.12],
  [0.82, 0.52, 0.27, -0.33, 0.32],
  [0.94, 0.71, 0.11, 0.04, 0.49],
  [1, 0.64, 0, 0, 0.46],
];
const fore = [
  [0, -0.52, 0, 0, -0.42],
  [0.09, -0.79, 0.13, -1.02, -0.7],
  [0.25, -0.77, 0.37, -1.55, -1.25],
  [0.405, -0.47, 0.62, -1.92, -1.6],
  [0.56, -0.08, 0.66, -1.88, -1.2],
  [0.7, 0.56, 0.56, -1.12, -0.31],
  [0.86, 1, 0.34, -0.28, 0.66],
  [0.95, 0.91, 0.13, 0.04, 0.69],
  [1, 0.74, 0, 0, 0.62],
];
function hermite(keys, t) {
  let j = 1;
  while (j < keys.length - 1 && keys[j][0] < t) j++;
  const a = keys[j - 1],
    b = keys[j],
    pre = keys[max(0, j - 2)],
    post = keys[min(j + 1, keys.length - 1)];
  const interval = b[0] - a[0],
    v = clamp((t - a[0]) / interval),
    w = 1 - v;
  return [1, 2, 3, 4].map((i) => {
    const da = (b[i] - pre[i]) / (b[0] - pre[0]),
      db = (post[i] - a[i]) / (post[0] - a[0]);
    return (
      a[i] * w * w * (1 + 2 * v) +
      b[i] * v * v * (1 + 2 * w) +
      interval * w * v * (da * w - db * v)
    );
  });
}
export function hoof(index, phase, stride = 5.6) {
  const u = cycle(phase - contacts[index]),
    isFront = index >= 2,
    base = isFront ? 0.625 : -0.68;
  const range = stride / 5.6;
  let x, y, pitch, rake;
  if (u <= ground) {
    x = (isFront ? 0.74 : 0.64) * range - u * stride;
    y = pitch = 0;
    rake = mix(isFront ? 0.62 : 0.46, isFront ? -0.42 : -0.46, u / ground);
  } else {
    [x, y, pitch, rake] = hermite(
      isFront ? fore : hind,
      (u - ground) / (1 - ground),
    );
    x *= range;
  }
  return {
    x: x + base,
    y: toeHeight + max(0, y),
    pitch,
    rake,
    stance: u <= ground,
  };
}
export function pose(phase, effort = 0, run = 1, idle = 0, stride = 5.6) {
  const a = phase * tau;
  const bounce =
    run * 0.083 * cos(a + 0.88) + (1 - run) * 0.009 * sin(idle * 2.2);
  const tilt = run * 0.085 * sin(a + 0.06);
  const lift = (x) => bounce + x * tilt;
  const neckAngle =
    -0.08 -
    run * 0.22 +
    run * 0.117 * sin(a + 2.65) -
    0.037 * effort +
    (1 - run) * 0.026 * sin(idle * 2);
  const base = [0.49, 1.38 + lift(0.49)],
    poll = [
      base[0] + 0.1 + 0.91 * cos(0.89 + neckAngle),
      base[1] + 0.91 * sin(0.89 + neckAngle),
    ];
  const nod = -0.05 + run * 0.22 + run * 0.074 * sin(a + 2.28);
  const bit = [
    poll[0] + 0.434 * cos(nod) + 0.421 * sin(nod),
    poll[1] + 0.434 * sin(nod) - 0.421 * cos(nod),
  ];
  const legs = contacts.map((_, i) => {
    const target = hoof(i, phase, stride),
      front = i >= 2,
      side = i % 2 ? 1 : -1;
    const foot = [
      mix((front ? 0.62 : -0.69) + side * 0.095, target.x, run),
      mix(toeHeight, target.y, run),
    ];
    const pitch = run * target.pitch,
      angle = run * target.rake;
    const pastern = 0.46 + pitch * 0.66;
    const ankle = [
      foot[0] - 0.136 * sin(pastern),
      foot[1] + 0.136 * cos(pastern),
    ];
    let root, knee, middle;
    if (front) {
      root = [0.636, 1.288 + lift(0.62)];
      const angle = clamp((ankle[0] - 0.62) * 0.68, -0.52, 0.54);
      middle = [
        root[0] - 0.136 + 0.362 * sin(angle),
        root[1] - 0.36 * cos(angle),
      ];
      knee = joint(middle, ankle, 0.438, 0.397, 1);
    } else {
      root = [-0.68, 1.39 + lift(-0.68)];
      knee = [ankle[0] - 0.43 * sin(angle), ankle[1] + 0.43 * cos(angle)];
      middle = joint(root, knee, 0.498, 0.518, 1);
    }
    return {
      front,
      side,
      root,
      middle,
      knee,
      ankle,
      foot,
      pitch,
      stance: target.stance && run > 0.96,
    };
  });
  const hip = [
    -0.24 - 0.058 * run * cos(a + 0.55) - 0.044 * effort,
    1.755 + 0.052 * run + bounce * 0.31,
  ];
  const shoulder = [
    hip[0] + 0.485 + run * 0.06,
    hip[1] + 0.331 - run * 0.159 - 0.062 * effort + 0.022 * run * sin(a),
  ];
  const skull = [shoulder[0] + 0.167, shoulder[1] + 0.142];
  const hand = [
    0.685 + 0.043 * run * sin(a + 0.33),
    1.67 + lift(0.52) + 0.035 * cos(a) * run,
  ];
  const elbow = joint(shoulder, hand, 0.303, 0.285, -1);
  const boot = [0.014, 1.164 + lift(0.04)];
  const knee = joint(hip, boot, 0.451, 0.432, 1);
  return {
    bounce,
    tilt,
    base,
    poll,
    nod,
    bit,
    legs,
    hip,
    shoulder,
    skull,
    hand,
    elbow,
    boot,
    knee,
  };
}
export class Motion {
  constructor() {
    this.travel = 0;
    this.elapsed = 0;
    this.split = 0;
    this.velocity = 0;
    this.power = 0;
    this.impulse = 0;
    this.run = 0;
    this.count = 0;
    this.idle = 0;
    this.speed = 0;
    this.hit = 0;
    this.horses = [0, 0.48].map((phase) => ({ phase, stride: 5.6, meters: 0 }));
  }
  advance(dt, { player, opponent, rate }, status = {}, reduced = false) {
    if (status.paused || status.holding || dt <= 0) return [];
    dt = clamp(dt, 0, 0.18);
    if (status.waiting) {
      this.idle += reduced ? 0 : dt;
      return [];
    }
    if (player > this.count) {
      this.impulse = 1;
      this.count = player;
      this.hit = 0.86;
    }
    const events = [],
      target = (2 / Math.PI) * Math.atan((player - opponent) * 0.88);
    while (dt > 1e-8) {
      const step = min(dt, 1 / 120);
      dt -= step;
      this.elapsed += step;
      this.hit = max(0, this.hit - step);
      this.impulse *= exp(-2.45 * step);
      this.power += (this.impulse - this.power) * (1 - exp(-step * 15));
      this.run = clamp(this.elapsed / 0.51);
      const k = 6.1,
        delta = this.split - target,
        b = this.velocity + k * delta,
        e = exp(-step * k);
      this.split = target + (delta + b * step) * e;
      this.velocity = (this.velocity - k * b * step) * e;
      this.speed +=
        (this.run * (9.85 + rate * 0.055 + this.power * 1.75) - this.speed) *
        (1 - exp(-step * 8));
      const meters = this.speed * step;
      this.travel += meters;
      for (let j = 0; j < 2; j++) {
        const horse = this.horses[j],
          gain = clamp(this.velocity * (j ? -1 : 1) * 1.58, -2.4, 2.4);
        const velocity = max(0, this.speed + gain);
        const before = horse.phase;
        horse.stride +=
          (clamp(5.48 + (velocity - 10) * 0.122, 5.18, 6.11) - horse.stride) *
          (1 - exp(-step * 4));
        horse.meters += velocity * step;
        horse.phase += (velocity * step) / horse.stride;
        if (!reduced && this.run > 0.85)
          for (let n = 0; n < 4; n++)
            if (
              Math.floor(before - contacts[n]) <
              Math.floor(horse.phase - contacts[n])
            )
              events.push({ horse: j, leg: n });
      }
    }
    return events;
  }
}
