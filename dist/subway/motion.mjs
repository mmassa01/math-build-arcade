// Visual state only. The lane, contact height and jump progress always come from the engine.
const { sin, cos, exp, atan2, acos, PI, min, max, hypot } = Math;
export const clamp = (x, a = 0, b = 1) => max(a, min(b, x));
export const smooth = (x) => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
export const mix = (a, b, w) => a + (b - a) * w;
const tau = PI * 2;
// Closed-form critical damping. Decay stays consistent across display refresh rates.
export class Spring {
  constructor(x = 0) {
    this.x = x;
    this.v = 0;
  }
  follow(target, k, dt) {
    const offset = this.x - target,
      b = this.v + k * offset,
      d = exp(-k * dt);
    this.x = target + (offset + dt * b) * d;
    this.v = (this.v - k * dt * b) * d;
    return this.x;
  }
}
// Two links in the runner's local sagittal plane. Positive z is forward.
export function solveLeg(drop, z) {
  const upper = 0.44,
    lower = 0.4,
    r = clamp(hypot(drop, z), 0.052, 0.8399);
  const alpha = acos(
    clamp((upper * upper + r * r - lower * lower) / (2 * upper * r), -1, 1),
  );
  const beta = acos(
    clamp((upper * upper + lower * lower - r * r) / (2 * upper * lower), -1, 1),
  );
  return { hip: -atan2(z, drop) - alpha, knee: PI - beta };
}
export function animateBody(rig, m) {
  const { body, torso, head, limbs, pelvis, streamers } = rig;
  const { beat, lean, air, kick, impact, crouch, idle, t, boost, miss, spin } =
    m;
  const stride = beat * tau,
    swing = sin(stride),
    land = impact * 0.134 + crouch * 0.085 + miss * 0.065;
  const step = (1 - air) * (1 - idle);
  const wave =
    sin(stride * 2 - 1.7) * 0.045 * step + sin(t * 2.8) * 0.013 * idle;
  const hipY = 0.89 + wave - land + air * 0.07;
  pelvis.position.y = hipY - 0.03;
  pelvis.rotation.y = swing * 0.13 * step;
  torso.position.y = hipY + 0.085;
  torso.rotation.set(
    0.163 + boost * 0.16 + land * 1.16 + air * 0.115 - 0.095 * idle,
    -swing * 0.215 * step + lean * 0.31 + air * 0.15,
    -lean * 0.26 + 0.047 * swing * step,
  );
  head.position.set(
    lean * 0.097,
    hipY + 0.958 - 0.06 * boost,
    0.149 + 0.126 * boost + 0.155 * land,
  );
  head.rotation.set(
    -0.06 + wave * 0.5 + land * 0.86,
    lean * 0.48 + sin(t * 0.96) * 0.26 * idle,
    -lean * 0.14,
  );
  body.rotation.y = spin;
  body.rotation.z = -lean * 0.12;
  for (const l of limbs) {
    const s = l.side,
      p = (beat + (s === 1 ? 0.5 : 0)) % 1;
    // Drive the heel backwards through stance, then lift it high and swing forward.
    const stance = 0.22,
      q = clamp((p - stance) / (1 - stance)),
      contact = p < stance;
    let z = contact
      ? 0.332 - (0.664 * p) / stance
      : -0.332 * cos(q * PI) - 0.295 * sin(q * tau);
    let up = contact ? 0 : sin(PI * q) ** 2 * (0.375 + 0.175 * sin(q * tau));
    z = mix(z, s * 0.081, idle);
    up *= 1 - idle;
    z = mix(z, s === 1 ? 0.33 + 0.12 * kick : -0.43 + 0.12 * kick, air);
    up = mix(up, s === 1 ? 0.315 + 0.145 * kick : 0.12 + 0.1 * kick, air);
    const angles = solveLeg(hipY - 0.131 - up, z);
    l.hip.position.y = hipY;
    l.hip.rotation.set(angles.hip, 0, s * 0.05 + lean * 0.09);
    l.knee.rotation.x = angles.knee;
    l.ankle.rotation.x =
      -(angles.hip + angles.knee) +
      0.73 * sin(PI * q) * (1 - q) * step -
      0.1 * air * s;
    const pump = sin(tau * p + 1.15) * step;
    l.shoulder.position.y = hipY + 0.58;
    l.shoulder.position.z = 0.06 - pump * 0.056;
    l.shoulder.rotation.set(
      0.37 + 0.83 * pump + 0.15 * boost - air * (0.46 + s * 0.85),
      0.1 * s,
      s * (0.115 + 0.88 * air + 0.33 * Math.abs(lean) + 0.2 * land),
    );
    l.elbow.rotation.x = -1.25 + 0.29 * pump + 0.72 * air + 0.96 * idle;
  }
  for (const [j, joint] of streamers.entries()) {
    joint.rotation.x =
      j === 0 ? -0.39 + 0.055 * boost : sin(t * 15 - j * 0.93) * 0.13 + 0.026;
    joint.rotation.y =
      cos(t * 8 - j * 0.6) * 0.12 - lean * (j === 0 ? 0.45 : 0.062);
    joint.rotation.z = sin(t * 9 - j * 0.31) * 0.1;
  }
}
export class Motion {
  constructor() {
    this.reset();
  }
  reset() {
    this.t = 0;
    this.distance = 0;
    this.beat = 0.11;
    this.lean = new Spring();
    this.side = new Spring();
    this.lift = new Spring();
    this.fov = new Spring();
    this.impact = 0;
    this.boost = 0;
    this.miss = 0;
    this.flare = 0;
    this.idle = 1;
    this.lastJump = false;
    this.prevLane = 0;
    this.airMix = 0;
    this.lastRoute = 0;
    this.district = 0;
    this.lastHeight = 0;
    this.superTime = 2;
  }
  event(type, d = {}) {
    if (type === "mode") this.reset();
    if (type === "route") {
      this.boost = d.superJump ? 1.32 : 0.8;
      this.lastRoute = d.lane;
      if (d.superJump) this.superTime = 0;
    }
    if (type === "coin") this.flare = 1;
    if (type === "miss") this.miss = 1;
  }
  sample(e, dt, reduced = false) {
    const pose = e.pose(),
      jump = pose.jump,
      ready = e.phase === "waiting" || e.mode === "ready";
    dt = clamp(dt, 0, 0.1);
    if (e.paused || dt === 0) return this.frame;
    this.t += dt;
    this.superTime += dt;
    this.idle = mix(this.idle, +ready, 1 - exp(-10 * dt));
    const advance = clamp(e.world * 16 - this.distance, 0, 4);
    this.distance = e.world * 16;
    this.beat =
      (this.beat +
        (advance / (7.65 + Math.min(3.9, e.mastered * 0.122)) +
          0.42 * dt * this.boost) *
          (1 - this.idle)) %
      1;
    const y = max(0, pose.roof + pose.lift) * 3.35;
    const change = (pose.lane - this.prevLane) / dt;
    this.prevLane = pose.lane;
    const lean = this.lean.follow(clamp(-change * 0.4, -1, 1), 21, dt);
    const p = jump?.p || 0;
    let air = jump ? smooth(p * 5) * smooth((1 - p) * 4.5) : 0;
    // Short celebratory hop on a four-coin route, independent of train support.
    const vault = sin(PI * clamp(this.superTime / 0.74)) ** 2;
    const hop = vault * (1 - smooth(y / 1.5)) * 0.76;
    air = max(air, vault);
    if (
      (this.lastJump && !jump) ||
      (this.superTime >= 0.74 && this.superTime - dt < 0.74 && y < 0.2)
    )
      this.impact = 1;
    this.impact *= exp(-dt * 10);
    this.flare *= exp(-dt * 6);
    this.miss *= exp(-dt * 4.6);
    this.boost *= exp(-dt * 2.65);
    this.lastJump = !!jump;
    const intensity = reduced ? 0 : 1;
    const side = this.side.follow(-pose.lane * 3.5, 14, dt),
      lift = this.lift.follow(y, 18, dt);
    const fov = this.fov.follow(this.boost * 6 + air * 1.7, 15, dt) * intensity;
    this.district = mix(
      this.district,
      min(2, Math.floor(e.mastered / 8)),
      1 - exp(-dt * 1.32),
    );
    const t = this.t;
    return (this.frame = {
      t,
      beat: this.beat,
      lean: lean * (reduced ? 0.32 : 1),
      air,
      kick: sin(PI * p),
      impact: this.impact,
      crouch: jump && p < 0.17 ? sin((PI * p) / 0.17) : 0,
      idle: this.idle,
      boost: this.boost,
      flare: this.flare,
      miss: this.miss,
      spin: 0,
      side,
      lift,
      y,
      hop: hop * intensity,
      fov,
      bank: lean * 0.041 * intensity,
      district: this.district,
      travel: e.world * (reduced ? 4 : 16),
      lane: pose.lane,
      superLift: vault * intensity,
      shadowY: pose.roof * 3.35,
      reduced,
    });
  }
}
