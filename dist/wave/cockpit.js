// Optional audiovisual controls. Race and card state are read only.
(() => {
  const cam = document.getElementById("wakeCamera"),
    sound = document.getElementById("wakeAudio");
  // Switching scenes is confined to the pre-race or paused settings dialog.
  const view = document.getElementById("waveView");
  function refreshView() {
    const api = window.WaveRiders3D;
    const unavailable = !api || api.state.reason === "unavailable";
    view.disabled = unavailable;
    view.value = unavailable || api.state.mode === "2d" ? "2d" : "auto";
    cam.setAttribute("aria-pressed", String(!!api?.state.scene?.aerial));
  }
  view.addEventListener("change", () => {
    window.WaveRiders3D?.setMode(view.value);
    refreshView();
  });
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", refreshView, { once: true });
  else refreshView();
  cam.onclick = () => {
    const controller = window.WaveRiders3D?.state;
    if (!controller?.scene) return;
    controller.scene.aerial = !controller.scene.aerial;
    cam.setAttribute("aria-pressed", String(controller.scene.aerial));
    controller.stale = true;
  };
  let ctx,
    bus,
    engine,
    spray,
    filter,
    on = false,
    lastRace,
    score,
    boosted;
  function connect() {
    ctx = new AudioContext();
    bus = ctx.createGain();
    bus.gain.value = 0;
    bus.connect(ctx.destination);
    engine = ctx.createOscillator();
    engine.type = "triangle";
    engine.frequency.value = 53;
    const volume = ctx.createGain();
    volume.gain.value = 0.125;
    engine.connect(volume).connect(bus);
    engine.start();
    const samples = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate),
      v = samples.getChannelData(0);
    for (let i = 0; i < v.length; i++) v[i] = Math.random() * 2 - 1;
    const water = ctx.createBufferSource();
    water.buffer = samples;
    water.loop = true;
    filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 780;
    spray = ctx.createGain();
    spray.gain.value = 0.11;
    water.connect(filter).connect(spray).connect(bus);
    water.start();
  }
  function ding(freq, delay) {
    const note = ctx.createOscillator(),
      env = ctx.createGain(),
      at = ctx.currentTime + delay;
    note.frequency.value = freq;
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(0.075, at + 0.009);
    env.gain.exponentialRampToValueAtTime(0.0001, at + 0.32);
    note.connect(env).connect(bus);
    note.start(at);
    note.stop(at + 0.33);
  }
  function update() {
    if (!on) return;
    const live =
        mode === "racing" && !paused && !document.hidden && !cardHeld(),
      t = ctx.currentTime;
    bus.gain.setTargetAtTime(live ? 0.74 : 0, t, 0.032);
    if (!live) return;
    const boost = race.boost > 0,
      speed = Math.min(1, Math.max(0, race.speed * 8));
    if (lastRace === race) {
      if (boost && !boosted)
        [523, 659, 784, 1047].forEach((n, i) => ding(n, i * 0.076));
      else if (score < race.correct) ding(660, 0);
    }
    lastRace = race;
    score = race.correct;
    boosted = boost;
    engine.frequency.setTargetAtTime(
      46 + speed * 45 + Math.sin(t * 10) * 1.7 + (boost ? 56 : 0),
      t,
      0.096,
    );
    filter.frequency.setTargetAtTime(
      580 + speed * 1350 + (boost ? 1850 : 0),
      t,
      0.15,
    );
    spray.gain.setTargetAtTime(boost ? 0.28 : 0.1 + speed * 0.052, t, 0.12);
  }
  let timer;
  sound.onclick = () => {
    try {
      if (!ctx) connect();
      on = !on;
      if (on) {
        ctx.resume();
        update();
        timer = setInterval(update, 70);
      } else {
        clearInterval(timer);
        bus.gain.setTargetAtTime(0, ctx.currentTime, 0.012);
      }
      sound.setAttribute("aria-pressed", String(on));
    } catch {
      sound.hidden = true;
    }
  };
  document.addEventListener("visibilitychange", update);
  window.addEventListener("pagehide", () => {
    if (ctx) ctx.suspend();
  });
  window.addEventListener("pageshow", () => {
    if (on) ctx.resume();
  });
})();
