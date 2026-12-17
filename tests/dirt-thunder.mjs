import { createRequire } from "node:module";
import assert from "node:assert/strict";
import * as T from "../dist/store/vendor/three.module.min.js";
import { aim } from "../dist/dirt/framing.mjs";
const require = createRequire(import.meta.url);
const { Drive, separation, path, length } =
  (globalThis.ClayDrive = require("../dist/dirt/drive.js"));
const { Race } = require("../dist/dirt/engine.js");
const eq = (a, b) => assert(Math.abs(a - b) < 1e-6, a + " vs " + b);
for (const offset of [-9, 0, 9])
  for (const s of [0, 74, length / 2, 74 + length / 2, length]) {
    const a = path(s, offset),
      b = path(s + length, offset);
    eq(a.x, b.x);
    eq(a.z, b.z);
  }
let previous = 0;
for (const passing of ["compact", "smooth", "big"]) {
  const aimDistance = separation(1, passing);
  assert(aimDistance > previous && aimDistance < 4.1);
  previous = aimDistance;
  let match;
  for (const hz of [24, 30, 60, 120]) {
    const d = new Drive(),
      race = { correct: 0, gap: 0, boost: 0 },
      state = { race, mode: "racing", dt: 1 / hz, passing };
    for (let i = 0; i < hz; i++) d.update(state);
    race.correct++;
    race.gap = 1;
    for (let i = 0; i < hz * 2; i++) {
      const before = d.split,
        front = d.cars[0].front;
      d.update(state);
      assert(
        d.split >= before && d.split <= aimDistance && d.cars[0].front > front,
      );
      if (i === 0) assert(d.split < 0.15);
      if (i + 1 === hz / 2)
        assert(d.split > aimDistance * 0.64 && d.split < aimDistance * 0.9);
    }
    assert(aimDistance - d.split < 0.003);
    assert(d.cars[0].rear > d.cars[0].front);
    if (match) eq(match, d.split);
    match = d.split;
    const frozen = JSON.stringify(d);
    d.update({ ...state, paused: true, dt: 17 });
    assert.equal(JSON.stringify(d), frozen);
    d.update({
      ...state,
      mode: "countdown",
      race: { correct: 0, gap: 0, boost: 0 },
    });
    assert.deepEqual(
      [d.age, d.split, d.lift, d.power, d.cars[0].rear],
      [0, 0, 0, 0, 0],
    );
  }
}
const camera = new T.PerspectiveCamera(42, 1, 0.15, 530);
let frames = 0;
for (const aspect of [0.79, 1.29, 1.62, 2.1, 3.7]) {
  const d = new Drive(),
    race = { correct: 0, gap: 0, boost: 0 };
  for (const g of [0, -100, -1, 1, 100]) {
    race.gap = g;
    for (let j = 0; j < 430; j++) {
      d.update({ race, mode: "racing", dt: 0.061 });
      aim(camera, d, aspect, false);
      let rightEdge = -Infinity,
        leftEdge = Infinity;
      for (const c of d.cars)
        for (const side of [-1, 1])
          for (const z of [-1, 1])
            for (const y of [0, 2.65]) {
              const p = new T.Vector3(
                side * (y ? 1.06 : 1.33),
                y,
                z * (y ? 0.95 : 1.5),
              );
              p.applyAxisAngle(new T.Vector3(0, 1, 0), c.angle + c.slide)
                .add(new T.Vector3(c.x, 0, c.z))
                .project(camera);
              assert(
                Math.abs(p.x) < 1 && Math.abs(p.y) < 1,
                "full vehicle in frame",
              );
              if (c.gold) rightEdge = Math.max(rightEdge, p.x);
              else leftEdge = Math.min(leftEdge, p.x);
            }
      assert(rightEdge < leftEdge, "racing lines stay separate");
      frames++;
    }
  }
}
const race = new Race({ laps: 3 }),
  drive = new Drive();
while (race.active) {
  race.answer(race.question.answer);
  for (let i = 0; i < 40; i++) {
    race.update(0.02);
    const before = JSON.stringify(race);
    drive.update({ race, mode: "racing", dt: 0.02, reduced: true });
    assert.equal(before, JSON.stringify(race));
    assert.equal(drive.cars[0].slide, 0);
  }
}
assert.deepEqual([race.correct, race.coins, race.won], [24, 240, true]);
console.log(
  "PASS three passing distances, four refresh rates, pause, restart, unmodified rewards and camera frames",
  frames,
);
