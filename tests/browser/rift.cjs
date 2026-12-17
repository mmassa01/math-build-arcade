// Run against the export or the integrated arcade. No real profiles or live service.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const file = process.argv[2],
  integrated = process.argv[3] === "arcade";
const startTime = new Date("2026-07-07T12:00:00");
(async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.RIFT_HEADLESS || undefined,
    args: ["--disable-webgl"],
  });
  try {
    const p = await browser.newPage({
      viewport: { width: 1024, height: 650 },
      reducedMotion: "reduce",
    });
    let errors = [];
    p.on("pageerror", (e) => {
      console.error(e.message);
      errors.push(e.message);
    });
    await p.clock.install({ time: startTime });
    await p.clock.pauseAt(new Date(+startTime + 1500));
    await p.goto(file, { waitUntil: "load" });
    const run = async (n) => {
      await p.clock.runFor(n);
    };
    await run(120);
    if (integrated) {
      await p
        .locator('[data-open="rift"][data-action="play"]')
        .evaluate((e) => e.click());
      await p.waitForSelector("#game", { state: "attached" });
      await p
        .frameLocator("#game")
        .locator("#go")
        .waitFor({ state: "attached", timeout: 5500 });
    }
    let f = integrated ? p.frame({ url: /rift\/index/ }) : p;
    const click = (id) =>
      f.evaluate((id) => document.getElementById(id).click(), id);
    const summary = () =>
      p.evaluate(() => ({
        coins: ArcadeEconomy.getState().coins,
        summary: ArcadePractice.roundSummary(),
        trophies: ArcadeEconomy.getState().trophies,
        ms: ArcadePractice.checkStatus().elapsedMs,
      }));
    const read = (id) =>
      f.evaluate((id) => document.getElementById(id).textContent, id);
    const settle = async (ms = 1020) => {
      await f.evaluate(() => {
        for (let a of document.getAnimations())
          if (a.effect.target?.classList.contains("number-flying-card"))
            a.finish();
      });
      await run(ms);
    };
    const current = () =>
      f.evaluate(() => {
        const a = document.querySelector(".card-console-card .number-problem"),
          txt = a.getAttribute("aria-label"),
          part = ArcadeNumberEntry.parse(txt);
        if (!part) return { txt };
        let { top: x, bottom: y, operator: o } = part;
        x = +x;
        y = +y;
        return {
          txt,
          o,
          n: { "+": x + y, "−": x - y, "×": x * y, "÷": x / y }[o],
          enabled: !document.querySelector(".number-input").disabled,
        };
      });
    async function type(correct = true, touch = false) {
      const a = await current();
      assert(a.enabled, JSON.stringify(a));
      assert(Number.isInteger(a.n), a.txt);
      const value = String(
        correct ? a.n : (a.n + 1) % 10 ** String(a.n).length,
      ).padStart(String(a.n).length, "0");
      if (touch)
        await f.evaluate((v) => {
          for (let n of v)
            Array.from(document.querySelectorAll(".number-key"))
              .find((k) => k.textContent === n)
              .click();
        }, value);
      else for (let n of value) await p.keyboard.press(n);
    }
    const before = await summary();
    await click("watch");
    await run(2900);
    await settle(1300);
    await click("demoExit");
    assert.deepEqual(await summary(), before);
    console.log("PASS demo and exit without reward or check change");
    await click("go");
    await run(2850);
    assert.equal((await summary()).summary.answered, 0);
    await run(400);
    console.log("first card", await current());
    await type();
    await settle();
    assert.equal((await summary()).coins, 10);
    if (integrated) {
      assert.equal(await p.locator("#toast.show").count(), 0, "No duplicate reward over the flight clock");
    }
    assert.equal((await summary()).summary.correct, 1);
    await type(false, true);
    await run(900);
    assert(await f.evaluate(() => !!document.querySelector(".is-holding")));
    await run(760);
    await settle(330);
    await click("pause");
    let time = await read("clock");
    await run(4100);
    assert.equal(await read("clock"), time);
    await click("resume");
    await run(2850);
    assert((await current()).enabled);
    await type(true, true);
    await settle();
    console.log(
      "PASS keyboard, pad, correction, pause and full window on resume",
    );
    for (let j = 0; j < 3; j++) {
      await run(430);
      await type();
      if (j === 2) assert.equal(await read("message"), "Barrel roll!");
      await settle();
    }
    await run(3100);
    await run(1600);
    await settle(280);
    await run(3200);
    await run(1600);
    await settle(280);
    await run(3300);
    assert(
      await f.evaluate(() => !!document.getElementById("arcadeIdleResume")),
    );
    assert.equal((await summary()).summary.answered, 6);
    await click("arcadeIdleResume");
    await run(120);
    console.log("PASS idle pause drops 3 unattended timeouts");
    await click("pause");
    await click("retry");
    await run(3180);
    assert.equal(await read("coins"), "0");
    let ops = new Set();
    for (let i = 0; i < 34; i++) {
      let c = await current();
      ops.add(c.o);
      await run(2390);
      await type(true, true);
      await settle(920);
      if (i === 7) assert.match(await read("zone"), /Icefall/);
      if (i === 15) assert.match(await read("zone"), /Nova Reach/);
      if (i === 23) assert.match(await read("zone"), /Solar Bay/);
    }
    assert.equal(ops.size, 4);
    for (let i = 0; i < 5; i++) {
      if (await f.evaluate(() => document.getElementById("sheet").open)) break;
      await run(2300);
      if ((await current()).enabled) await type(true, true);
      await settle(980);
    }
    const after = await summary();
    console.log("round", after);
    assert(after.trophies.includes("rift"));
    assert.equal(after.coins, 50 + after.summary.correct * 10);
    assert.equal(after.ms, 90000);
    assert.match(await read("heading"), /champion/);
    if (integrated) {
      await run(1500);
      assert(await p.locator("#resultsDialog").evaluate((e) => e.open));
      await p.locator("#resultsHome").evaluate((e) => e.click());
      await run(150);
      assert(await p.locator("#room").evaluate((e) => e.hidden));
      for (const path of ["?play=rift", "?demo=rift", "rift/"]) {
        await p.goto(new URL(path, file).href, { waitUntil: "load" });
        const game = p.frameLocator("#game");
        await game
          .locator(path === "?demo=rift" ? "#demoExit" : "#go")
          .waitFor({ state: "visible", timeout: 10000 });
        assert.match(
          p.url(),
          path === "?demo=rift" ? /\?demo=rift$/ : /\?play=rift$/,
        );
        await p.locator("#back").evaluate((e) => e.click());
        await run(160);
        assert(await p.locator("#room").evaluate((e) => e.hidden));
      }
    } else {
      await p.reload();
      await run(200);
      assert.equal((await summary()).coins, after.coins);
    }
    assert.deepEqual(errors, []);
    console.log(
      "PASS restart, mixed operations, 3 worlds, check clock, rewards, trophy, results, return or reload",
    );
  } finally {
    await browser.close();
  }
})();
