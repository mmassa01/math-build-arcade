// Generated locally from the same hoof contact events as the dust.
(() => {
  const button = document.getElementById("downsAudio");
  let audio,
    bus,
    noise,
    enabled = false,
    current,
    count = 0,
    started = false;
  function stop() {
    if (bus) bus.gain.setTargetAtTime(0, audio.currentTime, 0.012);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  button.onclick = async () => {
    try {
      if (!audio) {
        audio = new (window.AudioContext || window.webkitAudioContext)();
        bus = audio.createGain();
        bus.gain.value = 0;
        bus.connect(audio.destination);
        noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
        const buffer = noise.getChannelData(0);
        for (let j = 0; j < buffer.length; j++)
          buffer[j] = Math.random() * 2 - 1;
      }
      await audio.resume();
      enabled = !enabled;
      if (!enabled) stop();
      button.setAttribute("aria-pressed", String(enabled));
      button.setAttribute(
        "aria-label",
        enabled ? "Mute race sound" : "Enable race sound",
      );
    } catch {
      button.disabled = true;
      button.title = "Audio is unavailable";
    }
  };
  function note(hz, end, delay, duration, volume, hiss = false) {
    const t = audio.currentTime + delay;
    const voice = hiss ? audio.createBufferSource() : audio.createOscillator(),
      amp = audio.createGain();
    if (hiss) {
      voice.buffer = noise;
      const filter = audio.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = hz;
      filter.Q.value = 0.72;
      voice.connect(filter).connect(amp);
    } else {
      voice.type = "triangle";
      voice.frequency.setValueAtTime(hz, t);
      voice.frequency.exponentialRampToValueAtTime(end, t + duration);
      voice.connect(amp);
    }
    amp.connect(bus);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(volume, t + 0.004);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    voice.start(t);
    voice.stop(t + duration + 0.01);
  }
  window.DownsSound = (d, hits, status) => {
    if (current !== d) {
      current = d;
      count = 0;
      started = false;
      stop();
    }
    if (enabled && !status.paused && !status.waiting && !document.hidden) {
      const now = audio.currentTime;
      bus.gain.setTargetAtTime(0.34, now, 0.025);
      if (!started) {
        started = true;
        note(740, 738, 0, 0.39, 0.18);
        note(1108, 1112, 0.085, 0.28, 0.135);
      }
      if (d.count > count) {
        note(660, 660, 0, 0.17, 0.16);
        note(988, 988, 0.065, 0.29, 0.146);
        if (d.count % 4 === 0) note(1319, 1319, 0.143, 0.27, 0.135);
      }
      for (const [i, e] of hits.entries()) {
        const weight = (e.horse ? 0.37 : 1) * (e.leg % 2 ? 0.77 : 1),
          delay = i * 0.024;
        note(147 + e.leg * 16, 58 + e.leg * 6, delay, 0.126, 0.42 * weight);
        note(650 + 240 * e.leg, 0, delay, 0.112, 0.247 * weight, true);
        note(2700, 0, delay + 0.013, 0.072, 0.061 * weight, true);
      }
    }
    count = d.count;
    if (status.paused || status.holding) stop();
  };
})();
