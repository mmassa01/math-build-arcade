import assert from "node:assert/strict";
import { WaveScene } from "../dist/wave/scene3d.mjs";
import { bend, segmentZ } from "../dist/wave/reef.mjs";
for (let s = 0; s < 3000; s += 0.25) {
  assert(Math.abs(segmentZ(s, 49) - segmentZ(s + 384, 49)) < 0.001);
  assert(Math.abs(bend(s, -10)) < 5);
  assert(Math.abs(bend(s, 0)) < 0.001);
}
const renderer = {
  setPixelRatio() {},
  setSize() {},
  render() {},
  info: { render: {} },
  dispose() {},
};
const scene = new WaveScene({}, { renderer });
scene.resize(900, 420, 1);
for (const fps of [20, 30, 60]) {
  const race = {
    correct: 0,
    attempts: 0,
    boost: 0,
    speed: 0.05,
    playerDistance: 0,
    laps: 3,
    gap: 0,
  };
  const state = {
    race,
    gear: null,
    mode: "countdown",
    paused: false,
    reduced: false,
    turn: 0,
    visualGap: 0,
    dt: 1 / fps,
    w: 900,
    h: 420,
    sparks: [],
  };
  function run(seconds) {
    const before = JSON.stringify(race);
    for (let i = 0; i < Math.round(seconds * fps); i++)
      scene.frame(state, state.dt);
    assert.equal(JSON.stringify(race), before);
  }
  run(0.1);
  assert.equal(scene.landings, 0);
  state.mode = "racing";
  scene.aerial = false;
  run(1);
  race.correct = race.attempts = 4;
  race.boost = 2;
  race.playerDistance = 0.5;
  run(0.48);
  assert(scene.player.air > 0.98);
  assert.equal(scene.pace.air, 0);
  state.paused = true;
  const frozen = () => [
    scene.player.air,
    scene.distance,
    scene.jumpClock,
    scene.player.group.position.y,
  ];
  const initial = frozen();
  run(1);
  assert.deepEqual(frozen(), initial);
  state.paused = false;
  scene.aerial = true;
  run(1.5);
  assert.equal(scene.landings, 1);
  assert.equal(scene.player.air, 0);
  assert(scene.cameraBlend > 0.99);
  race.boost = 0;
  race.playerDistance = 2;
  race.correct = race.attempts = 16;
  run(3);
  assert(scene.dusk > 0.8);
  state.reduced = true;
  race.boost = 2;
  run(0.48);
  assert.equal(scene.player.air, 0);
  run(1);
  assert.equal(scene.landings, 1);
}
scene.dispose();
console.log(
  "PASS Breaker Bay course wrap, jump, pause, touchdown, aerial view, dusk, reduced motion and read-only race state at 20, 30 and 60 fps",
);
