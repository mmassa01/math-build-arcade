// Optional Web Audio cues. Only listen to presentation events; never schedule gameplay.
(function () {
  const toggle = document.getElementById("sound");
  let context,
    active = false,
    bus,
    noise,
    wasInAir = false,
    lastTime = -1;
  if (!toggle || !window.AudioContext) {
    if (toggle) toggle.hidden = true;
    return;
  }
  function silence() {
    if (!context) return;
    bus?.disconnect();
    bus = context.createGain();
    bus.gain.value = 0.42;
    bus.connect(context.destination);
  }
  function tone(hz, end, vol, duration, delay = 0, shape = "sine") {
    if (!active) return;
    const osc = context.createOscillator(),
      gain = context.createGain(),
      t = context.currentTime + delay;
    osc.type = shape;
    osc.frequency.setValueAtTime(hz, t);
    osc.frequency.exponentialRampToValueAtTime(end, t + duration);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(t);
    osc.stop(t + duration + 0.01);
  }
  function whoosh() {
    if (!active) return;
    let s = context.createBufferSource(),
      amp = context.createGain(),
      filter = context.createBiquadFilter(),
      t = context.currentTime;
    s.buffer = noise;
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(430, t);
    filter.frequency.exponentialRampToValueAtTime(3900, t + 0.38);
    amp.gain.setValueAtTime(0.001, t);
    amp.gain.exponentialRampToValueAtTime(0.18, t + 0.18);
    amp.gain.exponentialRampToValueAtTime(0.001, t + 0.54);
    s.connect(filter);
    filter.connect(amp);
    amp.connect(bus);
    s.start(t);
  }
  toggle.onclick = () => {
    try {
      if (!context) {
        context = new AudioContext();
        noise = context.createBuffer(
          1,
          context.sampleRate * 0.6,
          context.sampleRate,
        );
        let r = 453;
        const a = noise.getChannelData(0);
        for (let i = 0; i < a.length; i++)
          a[i] = (r = Math.imul(r, 16807) >>> 0) / 2147483648 - 1;
      }
      active = !active;
      silence();
      if (active) {
        context.resume();
        tone(520, 780, 0.21, 0.16);
        tone(784, 1047, 0.15, 0.18, 0.09);
      } else context.suspend();
      toggle.setAttribute("aria-pressed", String(active));
      toggle.setAttribute("aria-label", active ? "Mute sound" : "Enable sound");
    } catch {
      toggle.hidden = true;
    }
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) silence();
  });
  window.SkyrailSound = {
    event(type, d) {
      if (!active) return;
      if (type === "mode") {
        silence();
        lastTime = -1;
        wasInAir = false;
      }
      if (type === "route" || type === "jump") whoosh();
      if (type === "coin") {
        const f = [523, 659, 784, 1047][d.index - 1] || 784;
        tone(f, 1.01 * f, 0.23, 0.26);
        tone(f * 2, f * 2, 0.056, 0.16);
      }
      if (type === "land" && d.superJump) tone(1046, 1568, 0.14, 0.38, 0.084);
      if (type === "miss") tone(330, 220, 0.13, 0.22);
      if (type === "complete")
        for (let i = 0; i < 5; i++) {
          let hz = [392, 523, 659, 784, 1046][i];
          tone(hz, hz, 0.26, 0.55, 0.12 * i);
        }
    },
    step(m) {
      if (!active) return;
      if (m.air < 0.1 && m.idle < 0.1 && m.t - lastTime > 0.17) {
        lastTime = m.t;
        tone(
          wasInAir ? 134 : 98,
          41,
          wasInAir ? 0.24 : 0.082,
          0.085,
          0,
          "triangle",
        );
      }
      wasInAir = m.air > 0.1;
    },
    silence,
  };
})();
