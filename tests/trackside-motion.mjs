import assert from "node:assert/strict";
import { Group } from "../dist/store/vendor/three.module.min.js";
import { wheel, pierZ } from "../dist/subway/harbor.mjs";
import { frameAt, framing } from "../dist/races/downs.mjs";
import { readFileSync } from "node:fs";

const stage = new Group();
const update = wheel(stage);
const pier = stage.getObjectByName("Boardwalk pier");
let last = Infinity,
  wraps = 0;
for (let distance = 0; distance < 2500; distance += 1.25) {
  update(distance, distance / 16);
  const pos = pier.position.z;
  assert.equal(pos, pierZ(distance));
  if (pos > last) {
    assert(last < -29 && pos > 370 && !pier.visible);
    wraps++;
  } else if (Number.isFinite(last)) assert(Math.abs(pos - last + 0.7) < 1e-8);
  last = pos;
}
assert(wraps >= 3);
update(85, 4);
const z = pier.position.z;
const spin = pier.children[0].rotation.z;
update(85, 4);
assert.equal(pier.position.z, z);
assert.equal(pier.children[0].rotation.z, spin);
update(91, 5);
assert(pier.position.z < z && pier.children[0].rotation.z > spin);
update(0, 0);
assert.equal(pier.position.z, pierZ(0));

assert.equal(
  new Set(Array.from({ length: 200 }, (_, i) => frameAt(i / 200))).size,
  8,
);
for (const [w, h] of [
  [1075, 354],
  [995, 281],
  [367, 267],
  [410, 228],
  [1260, 510],
  [360, 420],
]) {
  for (const lens of [0, 0.5, 1, 1.32]) {
    for (let j = -100; j <= 100; j++) {
      const [a, b] = framing(w, h, j / 100, lens);
      assert.equal(Math.sign(a.nose - b.nose), Math.sign(j));
      for (const l of [a, b]) {
        assert(l.nose - l.width * 0.981 >= 0 && l.nose + l.width * 0.019 <= w);
        assert(l.y < h && l.y - 0.7 * l.width > 20);
      }
    }
  }
}
const code = readFileSync("dist/races/downs.mjs", "utf8");
assert.match(code, /HorseRaceCinema/);
assert.doesNotMatch(code, /thoroughbred\.mjs/);
console.log(
  "PASS pier travel, off-camera reset, wheel rotation, original gallop frames, lead and clearances",
);
