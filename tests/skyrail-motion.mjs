import assert from "node:assert/strict";
import * as T from "../dist/store/vendor/three.module.min.js";
import { Motion, Spring, solveLeg } from "../dist/subway/motion.mjs";
import {
  createRunner,
  poseRunner,
  STATION_CLEARANCE,
  ROOF_HEIGHT,
} from "../dist/subway/models.mjs";
import { createRequire } from "node:module";
const { Engine } = createRequire(import.meta.url)("../dist/subway/engine.js");
for (const z of [-0.4, -0.18, 0, 0.21, 0.39]) {
  const { hip, knee } = solveLeg(0.61, z);
  assert(
    Math.abs(0.44 * Math.cos(hip) + 0.4 * Math.cos(hip + knee) - 0.61) < 1e-8,
  );
  assert(
    Math.abs(-0.44 * Math.sin(hip) - 0.4 * Math.sin(hip + knee) - z) < 1e-8,
  );
}
for (const rate of [24, 30, 60, 120]) {
  const a = new Spring(),
    b = new Spring();
  a.follow(4, 16, 0.5);
  for (let k = 0; k < rate / 2; k++) b.follow(4, 16, 1 / rate);
  assert(Math.abs(a.x - b.x) < 1e-9);
}
const avatars = ["runner", "bunny", "dino", "robot", "astro"].map((model) =>
  createRunner({ model }),
);
let evaluations = 0;
for (const dt of [0.016, 0.04, 0.1, 0.25]) {
  const motion = new Motion(),
    engine = new Engine({
      random: () => 0.41,
      emit: (type, data) => motion.event(type, data),
    });
  engine.start("demo");
  let maxY = 0,
    encountered = new Set();
  for (let step = 0; step < 130 / dt && engine.phase !== "won"; step++) {
    engine.tick(dt);
    const before = JSON.stringify(engine);
    const m = motion.sample(engine, dt);
    assert.equal(JSON.stringify(engine), before);
    for (const k of [
      "t",
      "beat",
      "lean",
      "air",
      "kick",
      "impact",
      "side",
      "y",
      "fov",
      "bank",
      "district",
    ])
      assert(Number.isFinite(m[k]));
    assert(Math.abs(m.y - engine.height * ROOF_HEIGHT) < 1e-6);
    if (engine.jump) encountered.add(engine.jump.kind);
    if (step % 4 === 0) {
      for (let a of avatars) {
        poseRunner(a, m.t, { motion: m });
        const bounds = new T.Box3().setFromObject(a);
        maxY = Math.max(maxY, bounds.max.y + 0.18 + m.y + m.hop);
        assert(maxY < STATION_CLEARANCE - 0.12, "Outfit must clear station");
      }
    }
    if (step === 13) {
      engine.paused = true;
      const held = motion.sample(engine, 0.25);
      assert.deepEqual(held, m);
      engine.paused = false;
    }
    evaluations++;
  }
  assert(encountered.has("up") && encountered.has("down"));
  assert.equal(engine.mastered, 24);
  assert.equal(engine.coins, 240);
  assert.equal(engine.phase, "won");
  engine.start("play");
  const frame = motion.sample(engine, 0.016, true);
  assert.equal(frame.fov, 0);
  assert.equal(frame.bank, 0);
  assert.equal(frame.district, 0);
  assert.equal(frame.flare, 0);
  assert.equal(frame.lean, 0);
}
console.log(
  "PASS camera rate independence, ankle placement, station clearance, pause, restart and motion-only simulation",
  evaluations,
);
