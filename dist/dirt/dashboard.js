// Passive dashboard. No callbacks into the race, cards, or reward service.
(() => {
  const $ = (id) => document.getElementById(id),
    audio = $("motor"),
    meter = $("lapLights");
  let litAt = 0;
  let ctx,
    bus,
    engine,
    gain,
    rush,
    filter,
    on = false,
    current = null,
    previous = 0,
    phase = "",
    lastMarker = -1;
  const leds = Array.from({ length: 8 }, () =>
    meter.appendChild(document.createElement("i")),
  );
  function sound() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    bus = ctx.createGain();
    bus.gain.value = 0;
    bus.connect(ctx.destination);
    gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(bus);
    // Layer the firing pulses with a quieter filtered road-noise channel.
    engine = [0.5, 1, 1.006, 2, 3].map((ratio, i) => {
      const osc = ctx.createOscillator(),
        v = ctx.createGain();
      v.gain.value = [0.29, 0.32, 0.17, 0.13, 0.09][i];
      osc.type = i === 1 ? "triangle" : "sine";
      osc.connect(v).connect(gain);
      osc.start();
      return { osc, ratio };
    });
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate),
      a = buffer.getChannelData(0);
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 0.76;
    rush = ctx.createGain();
    rush.gain.value = 0;
    noise.connect(filter).connect(rush).connect(bus);
    noise.start();
  }
  function tone(freq, end, delay, duration, volume) {
    const start = ctx.currentTime + delay,
      osc = ctx.createOscillator(),
      v = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.value = freq;
    osc.frequency.exponentialRampToValueAtTime(end, start + duration);
    v.gain.setValueAtTime(0.001, start);
    v.gain.exponentialRampToValueAtTime(volume, start + 0.008);
    v.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(v).connect(bus);
    osc.start(start);
    osc.stop(start + duration + 0.01);
  }
  function quiet() {
    if (ctx) bus.gain.setTargetAtTime(0, ctx.currentTime, 0.014);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) quiet();
  });
  audio.onclick = async () => {
    try {
      if (!ctx) sound();
      await ctx.resume();
      on = !on;
      audio.setAttribute("aria-pressed", String(on));
      audio.setAttribute(
        "aria-label",
        on ? "Mute engine" : "Enable engine sound",
      );
      if (!on) quiet();
    } catch {
      audio.disabled = true;
      audio.title = "Sound unavailable";
    }
  };
  window.ClayDashboard = (s, d) => {
    const count = s.race?.correct || 0;
    if (current !== s.race) {
      current = s.race;
      previous = 0;
      phase = "";
      lastMarker = -1;
    }
    const live =
      !s.paused &&
      !document.hidden &&
      ["racing", "finish", "countdown"].includes(s.mode);
    const hit = count > previous;
    if (hit) litAt = d.age;
    const lit =
      count > 0 && count % 8 === 0 && (d.age - litAt < 0.75 || !s.race.active)
        ? 8
        : count % 8;
    if (lit !== lastMarker) {
      const filled = lit;
      leds.forEach((el, i) => el.classList.toggle("lit", i < filled));
      $("lapCount").textContent = filled + " / 8";
      lastMarker = lit;
    }
    document.body.classList.toggle("nitro", d.power > 0.15);
    if (ctx && live && on) {
      const t = ctx.currentTime,
        car = d.cars[0];
      bus.gain.setTargetAtTime(0.32, t, 0.04);
      const rpm =
        51 +
        car.speed * 2.5 +
        31 * d.lift +
        12 * d.power +
        1.3 * Math.sin(d.age * 21);
      for (const { osc, ratio } of engine)
        osc.frequency.setTargetAtTime(rpm * ratio, t, 0.063);
      gain.gain.setTargetAtTime(
        0.108 + 0.092 * d.lift + 0.04 * d.power,
        t,
        0.06,
      );
      filter.frequency.setTargetAtTime(
        450 + 630 * car.bend + 1600 * d.power,
        t,
        0.12,
      );
      rush.gain.setTargetAtTime(
        0.011 + 0.13 * car.slide + 0.048 * d.power,
        t,
        0.05,
      );
      if (hit) {
        tone(670, 940, 0, 0.14, 0.19);
        tone(1150, 1460, 0.068, 0.23, 0.16);
        if (s.race.boost > 1.6) tone(190, 1070, 0, 0.47, 0.16);
      }
      if (phase !== s.mode && s.mode === "racing")
        tone(460, 920, 0, 0.31, 0.23);
      if (phase !== s.mode && s.mode === "finish")
        for (const [i, n] of [523, 659, 784, 1047].entries())
          tone(n, n, i * 0.12, 0.32, 0.27);
    } else quiet();
    previous = count;
    phase = s.mode;
  };
})();
