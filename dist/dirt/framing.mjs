import * as T from "../store/vendor/three.module.min.js";
export function aim(camera, d, aspect, reduced) {
  const { path, clamp } = globalThis.ClayDrive;
  // Track the midpoint so both cars stay in sight as the lead changes.
  const pos = path(d.s),
    fwd = new T.Vector3(-Math.sin(pos.angle), 0, -Math.cos(pos.angle)),
    right = new T.Vector3(-fwd.z, 0, fwd.x);
  const bend = d.cars[0].bend,
    narrow = clamp((1.55 - aspect) / 0.75),
    run = clamp(d.age * 0.62),
    launch = reduced ? 0 : 1 - run * run * (3 - 2 * run);
  const behind = 10.2 + 2.7 * narrow + 0.48 * Math.abs(d.split) - launch * 0.8;
  camera.position
    .set(pos.x, 3.49 + 2.29 * narrow - launch * 1.4, pos.z)
    .addScaledVector(fwd, -behind)
    .addScaledVector(right, reduced ? 0 : -0.77 * bend - 1.7 * launch);
  const look = new T.Vector3(
    pos.x,
    1.49 + 0.59 * narrow - 0.27 * launch,
    pos.z,
  ).addScaledVector(right, 0.34 * Math.sin(d.s * 0.041));
  camera.lookAt(look);
  camera.fov =
    Math.max(33.5, (2 * Math.atan(0.548 / aspect) * 180) / Math.PI) +
    (reduced ? 0 : d.power * 3.2 + d.lift * 1.7);
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
