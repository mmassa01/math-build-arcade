// A presentation model only. All scoring, clocks and lane results belong to Race.
(function (root) {
  const pi = Math.PI,
    R = 50,
    straight = 74,
    half = straight + pi * R,
    length = 2 * half;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  function path(s, lane = 0) {
    const u = ((s % length) + length) % length,
      side = u >= half ? -1 : 1,
      f = u % half,
      theta = clamp((f - straight) / R, 0, pi),
      sn = Math.sin(theta),
      cs = Math.cos(theta);
    return {
      x: side * (R + lane) * cs,
      z: side * (straight / 2 - Math.min(straight, f) - (R + lane) * sn),
      angle: theta + (side < 0 ? pi : 0),
    };
  }
  // Compress only distant leads. There is no temporary second fact or spring past the target.
  function separation(gap, style) {
    const scale = style === "big" ? 1.98 : style === "compact" ? 0.5 : 1.16;
    return 5.6 * (2 / Math.PI) * Math.atan(gap * scale);
  }
  class Drive {
    constructor() {
      this.s = 60;
      this.distance = 0;
      this.age = 0;
      this.speed = 0;
      this.split = 0;
      this.v = 0;
      this.lift = 0;
      this.power = 0;
      this.kick = 0;
      this.cars = [0, 1].map((i) => ({
        gold: !!i,
        offset: 0,
        front: 0,
        rear: 0,
        slide: 0,
        lean: 0,
        steer: 0,
        speed: 0,
        spin: 0,
      }));
      this.place(0, false);
    }
    place(dt, low) {
      const smooth = (k) => 1 - Math.exp(-k * dt);
      for (const c of this.cars) {
        const side = c.gold ? -1 : 1,
          old = c.offset;
        c.offset = (side * this.split) / 2;
        const at = this.s + c.offset,
          cur = ((at % half) + half) % half;
        const entry = clamp((cur - straight + 12) / 24),
          exit = clamp((half - cur) / 22);
        const bend = Math.sin((entry * exit * pi) / 2);
        const thrust = c.gold ? 0 : this.lift;
        const lane =
          side * (2.36 + 0.18 * bend) +
          0.34 * Math.sin(at * 0.041) -
          0.16 * thrust;
        const p = path(at, lane);
        c.x = p.x;
        c.z = p.z;
        c.angle = p.angle;
        c.lane = lane;
        c.bend = bend;
        c.speed = Math.max(
          0,
          (this.speed + (dt ? (c.offset - old) / dt : 0)) *
            (1 + (lane * bend) / R),
        );
        const slip = low ? 0 : bend * 0.15 + thrust * 0.14;
        c.spin = slip;
        c.slide +=
          ((low
            ? 0
            : (0.38 + 0.045 * Math.sin(at * 0.18 + side)) * bend +
              0.046 * thrust) *
            clamp(c.speed / 12) -
            c.slide) *
          smooth(6);
        c.steer = -c.slide * 1.16 + 0.035 * bend;
        c.lean +=
          ((low ? 0 : bend * 0.055 * clamp(c.speed / 19)) - c.lean) * smooth(8);
        // Wheel angle integrates actual rolling distance. Only driven wheels slip on clay.
        c.front += dt * c.speed;
        c.rear += dt * c.speed * (1 + slip);
      }
    }
    update(s) {
      const race = s.race;
      if (this.race !== race) {
        Object.assign(this, new Drive());
        this.race = race;
        this.previous = race?.correct || 0;
      }
      if (!race || s.paused || !["racing", "finish"].includes(s.mode))
        return this;
      let dt = clamp(s.dt, 0, 0.12);
      if (race.correct > this.previous) {
        this.kick = 1;
        this.previous = race.correct;
      }

      const target = separation(race.gap, s.passing);
      while (dt > 1e-8) {
        const d = Math.min(1 / 120, dt);
        dt -= d;
        this.age += d;
        // Critically damped follow. Peak gain occurs early and settles through the next card.
        const k = s.passing === "big" ? 7 : s.passing === "compact" ? 5 : 5.7,
          dx = this.split - target,
          b = this.v + k * dx,
          q = Math.exp(-k * d);
        this.split = target + (dx + b * d) * q;
        this.v = (this.v - k * b * d) * q;
        this.kick *= Math.exp(-2.2 * d);
        this.lift += (this.kick - this.lift) * (1 - Math.exp(-d * 13));
        this.power +=
          ((race.boost > 0 ? 1 : 0) - this.power) * (1 - Math.exp(-d * 6));
        const speed =
          s.mode === "finish"
            ? 16
            : 21 +
              Math.tanh(race.gap * 0.32) * 2 +
              this.power * 5 +
              this.lift * 7;
        this.speed += (speed - this.speed) * (1 - Math.exp(-d * 3.6));
        this.distance += this.speed * d;
        this.s = 60 + this.distance;
        this.place(d, s.reduced);
      }
      return this;
    }
  }
  const api = { path, length, Drive, clamp, separation };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ClayDrive = api;
})(globalThis);
