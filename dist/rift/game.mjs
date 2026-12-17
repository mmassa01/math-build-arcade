import { flight } from "./world.mjs";
import { biomes } from "./sky.mjs";
const $ = (id) => document.getElementById(id),
  L = window.ArcadeLearning,
  solo = parent === window;
if (!L.active && solo) location.replace("../?play=rift");
else if (L.active) mountFlight();

function mountFlight() {
  const send = (data) => {
    if (!solo) parent.postMessage({ ...data, game: "rift" }, location.origin);
  };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const render = flight($("view")),
    round = ArcadeRound.mount({ settings: "#options", output: "clock" });
  const entry = ArcadeNumberEntry.mount($("choices"), {
    canAnswer: () => !demo && running() && state === "live",
    onAnswer: (n) => answer(n, performance.now()),
  });
  let state = "deck",
    paused = false,
    demo = false,
    gate = null,
    q = null,
    start = 0,
    frame = performance.now(),
    t = 0,
    age = 10,
    roll = false,
    level = 0,
    score = 0,
    attempt = 0,
    streak = 0,
    session = "",
    msgUntil = 0,
    coins = 0,
    wait = 0,
    muted = true,
    synth = null,
    hidden = false,
    bot = 0,
    done = false;
  const running = () =>
    !paused &&
    !document.hidden &&
    !L.idle &&
    state !== "deck" &&
    state !== "over";
  const original = solo ? ArcadePractice : null;
  let renderKey = "",
    lastRender = -100,
    discards = 0;
  if (solo) {
    for (let k of original.pathways)
      $("skill").add(new Option(original.names[k], k));
    $("skill").value = original.getPathway();
  } else {
    $("skill").add(new Option(L.pathwayName, L.pathway));
    $("skill").disabled = true;
  }
  function sound(type) {
    if (muted || !synth || document.hidden) return;
    const now = synth.currentTime;
    const tone = (f, to, d, len, v, w = "sine") => {
      const osc = synth.createOscillator(),
        a = synth.createGain(),
        time = now + d;
      osc.type = w;
      osc.frequency.setValueAtTime(f, time);
      osc.frequency.exponentialRampToValueAtTime(to, time + len);
      a.gain.setValueAtTime(0.0001, time);
      a.gain.exponentialRampToValueAtTime(v, time + 0.02);
      a.gain.exponentialRampToValueAtTime(0.0001, time + len);
      osc.connect(a);
      a.connect(synth.destination);
      osc.start(time);
      osc.stop(time + len + 0.01);
    };
    if (type === "miss") {
      tone(260, 164, 0, 0.35, 0.06);
      return;
    }
    if (type === "boost" || type === "roll")
      tone(78, 601, 0, 0.57, 0.08, "triangle");
    const notes =
      type === "roll"
        ? [392, 494, 587, 784, 988]
        : type === "finish"
          ? [330, 494, 587, 659, 784, 988, 1318]
          : type === "start"
            ? [330, 440, 659]
            : [440, 660];
    notes.forEach((f, i) => tone(f, f * 1.01, 0.084 * i, 0.31, 0.087));
  }
  $("sound").onclick = () => {
    try {
      synth ??= new AudioContext();
      muted = !muted;
      if (!muted) synth.resume();
      else synth.suspend();
      $("waves").style.display = muted ? "none" : "";
      $("cross").style.display = muted ? "" : "none";
      $("sound").setAttribute(
        "aria-label",
        muted ? "Turn sound on" : "Turn sound off",
      );
      sound("start");
    } catch {
      $("sound").hidden = true;
    }
  };
  $("waves").style.display = "none";
  function announce(msg, len = 1) {
    $("message").textContent = msg;
    msgUntil = t + len;
  }
  function dots(n, count) {
    return Array.from({ length: n }, (_, j) =>
      j < count ? '<i class="on"></i>' : "<i></i>",
    ).join("");
  }
  function hud() {
    $("zone").textContent =
      String(level + 1).padStart(2, "0") + " / " + biomes[level][0];
    $("meter").innerHTML = dots(8, score % 8);
    $("gates").textContent = demo
      ? "Demo · No saves"
      : score < 24
        ? score + " / 24 gates"
        : score + " gates � Trophy won";
    $("streak").innerHTML = "Roll " + dots(4, streak % 4);
    $("award").hidden = demo;
    $("coins").textContent = coins;
  }
  function stop() {
    if (L.idle) L.resumeIdle();
    discards = 0;
    if (!muted) synth?.resume();
    gate?.cancel();
    gate = null;
    entry.discard();
    L.flush();
    entry.reset();
    round.stop();
    q = null;
    paused = false;
    age = 10;
    roll = false;
    level = score = attempt = streak = coins = bot = 0;
    done = false;
    wait = 0;
    announce("");
    $("sheet").close();
  }
  function view(play) {
    document.body.classList.toggle("play", play);
    $("menu").hidden = play;
    for (const id of ["hud", "console", "stats", "pause"]) $(id).hidden = !play;
    $("demoExit").hidden = !play || !demo;
    $("clock").hidden = demo;
  }
  function deck() {
    stop();
    state = "deck";
    view(false);
    $("go").focus({ preventScroll: true });
  }
  function launch(isDemo) {
    stop();
    demo = isDemo;
    session =
      Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
    if (solo && original.getPathway() !== $("skill").value && !demo)
      original.setPathway($("skill").value);
    if (solo && demo) window.riftDemoPath = $("skill").value;
    L.begin(demo);
    send({ type: "arcade-mode", mode: demo ? "demo" : "play" });
    state = "count";
    view(true);
    hud();
    sound("start");
    gate = ArcadeNumberEntry.startGate($("choices"), {
      title: demo ? "Demo flight" : "Prepare for launch",
      auto: true,
      count: demo ? 1 : 3,
      isPaused: () => paused,
      onStart: () => {
        round.start(demo);
        frame = performance.now();
        deal();
      },
    });
  }
  function deal() {
    q = L.next();
    if (!q || q.completed) {
      finish();
      return;
    }
    entry.set(q);
    entry.setEnabled(!demo);
    state = "live";
    start = performance.now();
    L.shown(q);
  }
  function answer(n, now) {
    if (!running() || state !== "live" || !q) return;
    let ms = Math.max(0, now - start),
      timeout = ms >= 3000 && !demo,
      ok = !timeout && q.answer === n;
    const card = q;
    q = null;
    state = "impact";
    wait = ok ? 0.81 : 0.24;
    if (demo) entry.showDemo(n);
    const result = L.record(card, ok, Math.min(ms, 3000), { timeout });
    if (L.idle) return;
    entry.resolve(ok, { timeout });
    if (!result.accepted) {
      streak = 0;
      announce("New card");
      hud();
      return;
    }
    ++attempt;
    if (ok) {
      score++;
      streak++;
      age = 0;
      roll = streak % 4 === 0;
      level = Math.floor(score / 8) % 3;
      sound(roll ? "roll" : "boost");
      if (!demo) {
        let id = session + ":" + attempt;
        if (solo) ArcadeEconomy.reward(10, "rift:" + id);
        else send({ type: "arcade-reward", amount: 10, id });
        coins += 10;
      }
      announce(
        score % 24 === 0
          ? "All worlds cleared!"
          : score % 8 === 0
            ? "Entering " + biomes[level][0]
            : roll
              ? "Barrel roll!"
              : demo
                ? "Gate cleared!"
                : "+10 coins",
        score % 8 === 0 ? 1.6 : 0.84,
      );
    } else {
      streak = 0;
      sound("miss");
      announce(
        "Recharge · " + card.text.replace(/\s*=.*$/, "") + " = " + card.answer,
        entry.holdMs / 1000,
      );
    }
    hud();
  }
  function finish() {
    if (done) return;
    done = true;
    round.stop();
    entry.discard();
    L.flush();
    q = null;
    state = "over";
    sound("finish");
    const won = score >= 24;
    if (!demo) {
      if (solo) {
        if (won) ArcadeEconomy.complete("rift");
      } else send({ type: "arcade-complete", won });
    }
    $("kicker").textContent = demo
      ? "Demo · No progress saved"
      : "Flight report";
    $("heading").textContent = won ? "Rift champion!" : "Great flight!";
    $("detail").textContent = won
      ? "You cleared all three worlds!"
      : 24 - score + " more gates to clear all three worlds.";
    const r =
      solo && !demo
        ? original.roundSummary()
        : { answered: attempt - discards, correct: score };
    $("results").innerHTML = [
      [r.answered, "Cards"],
      [r.correct, "Correct"],
      [coins, "Coins"],
    ]
      .map(([n, s]) => "<span><b>" + n + "</b>" + s + "</span>")
      .join("");
    $("resume").hidden = true;
    $("retry").textContent = "Fly again";
    $("sheet").showModal();
    $("retry").focus();
  }
  function pause() {
    if (!running() || state === "over") return;
    paused = true;
    gate?.setPaused(true);
    entry.setPaused(true);
    if (state === "live") {
      entry.discard();
      q = null;
      state = "redeal";
    }
    synth?.suspend();
    $("kicker").textContent = biomes[level][0];
    $("heading").textContent = "Paused";
    $("detail").textContent = demo
      ? "Demo flight. No progress is saved."
      : "Clear 24 gates to win the trophy.";
    $("results").replaceChildren();
    $("resume").hidden = false;
    $("retry").textContent = "Restart";
    $("sheet").showModal();
  }
  function resume() {
    $("sheet").close();
    paused = false;
    frame = performance.now();
    gate?.setPaused(false);
    entry.setPaused(false);
    if (!muted) synth?.resume();
    if (state === "redeal") deal();
  }
  function loop(now) {
    const dt = Math.max(0, (now - frame) * 0.001);
    frame = now;
    if (!document.hidden && !paused && !L.idle && state !== "over") {
      t += Math.min(dt, 0.075);
      age += Math.min(dt, 0.1);
      if (t >= msgUntil && $("message").textContent) announce("");
      if (state === "live") {
        let ms = Math.max(0, now - start);
        entry.setRemaining(3 - ms * 0.001);
        if (demo && ms >= 1260) {
          bot++;
          answer(bot === 3 ? ArcadeNumberEntry.wrong(q.answer) : q.answer, now);
        } else if (!demo && ms >= 3000) answer(null, now);
        if (!demo && !L.idle && round.tick(dt) && state === "live") finish();
      } else if (state === "impact") {
        if (!entry.holding) round.tick(dt);
        wait -= Math.min(dt, 0.1);
        if (wait <= 0 && entry.visibleReady) {
          if ((demo && score >= 24) || (!demo && !round.running)) finish();
          else deal();
        }
      }
      const key = [state === "deck", level, innerWidth, innerHeight].join("/");
      if (
        key !== renderKey ||
        (!reduced && now - lastRender >= (state === "deck" ? 30 : 12))
      ) {
        render({ t, menu: state === "deck", age, roll, level, reduced });
        renderKey = key;
        lastRender = now;
      }
    }
    requestAnimationFrame(loop);
  }
  $("go").onclick = () => launch(false);
  $("watch").onclick = () => launch(true);
  $("demoExit").onclick = deck;
  $("pause").onclick = pause;
  $("resume").onclick = resume;
  $("retry").onclick = () => {
    if (!muted) synth?.resume();
    launch(false);
  };
  $("return").onclick = () => {
    if (!muted) synth?.resume();
    deck();
  };
  $("sheet").oncancel = (e) => {
    e.preventDefault();
    if (paused) resume();
    else deck();
  };
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("sheet").open && state !== "deck") {
      e.preventDefault();
      pause();
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      hidden = performance.now();
      synth?.suspend();
    } else {
      const now = performance.now();
      if (hidden !== false && state === "live") start += now - hidden;
      hidden = false;
      frame = now;
      if (!muted && !paused) synth?.resume();
    }
  });
  document.addEventListener("arcade-idle-pause", () => {
    state = "idle";
    discards += 2;
    entry.discard();
    q = null;
    streak = 0;
    hud();
  });
  document.addEventListener("arcade-idle-resume", () => {
    frame = performance.now();
    deal();
  });
  document.addEventListener("arcade-practice-done", () => {
    paused = true;
    entry.setPaused(true);
  });
  window.addEventListener("message", (e) => {
    if (solo || e.origin !== location.origin || e.source !== parent) return;
    const d = e.data || {};
    if (d.type === "arcade-pause") pause();
    if (d.type === "arcade-command" && d.action === "demo") launch(true);
    if (d.type === "arcade-command" && d.action === "play") deck();
  });
  send({ type: "arcade-ready" });
  view(false);
  requestAnimationFrame(loop);
}
