import assert from "node:assert/strict";
import { Motion, pose, hoof, contacts } from "../dist/races/gallop.mjs";
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, [a, b].join(" vs "));
for (const stride of [5.18, 5.6, 6.11]) {
  for (const [leg, at] of contacts.entries()) {
    const start = hoof(leg, at, stride);
    for (let j = 1; j < 22; j++) {
      const t = j / 100,
        planted = hoof(leg, at + t, stride);
      assert(planted.stance);
      close(planted.x + stride * t, start.x);
      close(planted.y, start.y);
    }
  }
  let airborne = 0,
    last;
  for (let n = 0; n <= 1000; n++) {
    const p = pose(n / 1000, 1, 1, 0, stride);
    assert(!/null/.test(JSON.stringify(p)));
    if (p.legs.every((l) => !l.stance)) airborne++;
    for (const [i, l] of p.legs.entries()) {
      assert(l.foot[1] >= 0.057);
      if (last)
        assert(
          Math.hypot(...l.foot.map((x, j) => x - last.legs[i].foot[j])) < 0.014,
        );
    }
    last = p;
  }
  assert(airborne >= 260 && airborne <= 266);
}
function trial(rate, hz, reduced = false) {
  const m = new Motion(),
    events = [];
  const ahead = Object.freeze({ player: 1, opponent: 0, rate }),
    tie = Object.freeze({ ...ahead, player: 0 });
  m.advance(0.1, tie, { waiting: true });
  assert.equal(m.travel, 0);
  for (let i = 0; i < 3 * hz; i++) {
    events.push(...m.advance(1 / hz, i < hz ? tie : ahead, {}, reduced));
    if (i === hz) {
      assert(m.split > 0 && m.split < 0.03);
      assert(m.power > 0);
    }
  }
  const original = JSON.stringify(m);
  for (const state of [{ paused: true }, { holding: true }]) {
    m.advance(0.1, tie, state);
    assert.equal(original, JSON.stringify(m));
  }
  for (let j = 0; j < 2; j++) {
    const steps = events.filter((e) => e.horse === j).map((e) => e.leg);
    if (reduced) assert.equal(steps.length, 0);
    else {
      assert(steps.length > 12);
      steps.slice(1).forEach((leg, i) => assert.equal(leg, (steps[i] + 1) % 4));
    }
  }
  assert(m.split > 0.4 && m.split < 0.5);
  assert.equal(m.count, 1);
  return [m.travel, m.split, m.horses[0].phase, m.horses[1].phase];
}
for (const rate of [10, 20, 30, 40]) {
  const ref = trial(rate, 120);
  for (const sample of [
    trial(rate, 60),
    trial(rate, 30),
    trial(rate, 30, true),
  ])
    sample.forEach((v, i) => close(v, ref[i]));
}
console.log(
  "Tiger Downs gait, foot planting, lead, frame rates, pause and reduced effects passed",
);
