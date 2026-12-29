// Mobile battle regression test.
// Usage: npm run test:battle
//        node tests/battle-regression.mjs --url=https://semuaide.github.io/elemora/ --live
import assert from "node:assert/strict";
import fs, { existsSync } from "node:fs";
import fsp from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "playwright-core";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const external = args.find((a) => a.startsWith("--url="))?.slice(6);
const liveOnly = args.includes("--live");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let server;
let base = external;
if (!base) {
  const dist = path.join(root, "dist");
  const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".txt": "text/plain",
    ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml" };
  server = http.createServer(async (req, res) => {
    try {
      let p = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
      if (!p.startsWith("/elemora/")) throw new Error("not found");
      p = p.slice("/elemora/".length) || "index.html";
      const file = path.resolve(dist, p);
      if (!file.startsWith(dist + path.sep)) throw new Error("not found");
      const data = await fsp.readFile(file);
      res.writeHead(200, { "Content-Type": mime[path.extname(file)] || "application/octet-stream" });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end("Not found");
    }
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  base = "http://127.0.0.1:" + server.address().port + "/elemora/";
}

const executablePath = process.env.CHROME_PATH ||
  ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find(existsSync);
const errors = [];
const warnings = [];
let browser;
let faultMode = false;

async function openPage(factor = 1) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
    if (m.type() === "warning" && !faultMode) warnings.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("response", (r) => { if (r.status() >= 400) errors.push(r.status() + " " + r.url()); });
  if (factor !== 1) {
    await page.addInitScript((factor) => {
      const realNow = Date.now.bind(Date);
      const start = realNow();
      Date.now = () => start + Math.floor((realNow() - start) * factor);
      const timeout = window.setTimeout.bind(window);
      window.setTimeout = (fn, ms = 0, ...rest) => timeout(fn, Math.max(0, Number(ms) || 0) / factor, ...rest);
      const interval = window.setInterval.bind(window);
      window.setInterval = (fn, ms = 0, ...rest) => interval(fn, Math.max(4, (Number(ms) || 0) / factor), ...rest);
    }, factor);
  }
  const response = await page.goto(base, { waitUntil: "networkidle" });
  assert.equal(response.status(), 200);
  await page.waitForFunction(() => window.__ELEMORA__);
  await page.evaluate(() => {
    const a = window.__ELEMORA__;
    a.tutorialStep = null;
    a.save.bgmEnabled = false;
    a.render();
    window.__initialSave = JSON.stringify(a.save);
  });
  return page;
}

async function startBattle(page, opts) {
  await page.evaluate((o) => {
    const a = window.__ELEMORA__;
    a.save = JSON.parse(window.__initialSave);
    a.save.battleSpeed = o.speed ?? 1;
    a.autoBattle = false;
    // Give teams enough strength to compete with later bosses.
    const scale = Math.min(5, 1 + Math.max(0, o.stage - 1) / 9);
    for (const c of a.save.creatures) {
      c.level = Math.min(30, Math.max(1, o.stage));
      if (o.adjustTeam !== false) {
        for (const k of Object.keys(c.baseStats)) {
          if (k !== "spd") c.baseStats[k] = Math.round(c.baseStats[k] * scale * (o.strong ? 1.5 : 1));
        }
        c.baseStats.spd = Math.round(c.baseStats.spd * Math.min(scale, 3));
      }
    }
    a.navigate("battle");
    a.startStageBattle(o.stage);
    window.__problems = [];
    const b = a.battle;
    const original = b.resolveRound.bind(b);
    b.resolveRound = () => {
      const dead = new Set([...b.playerUnits, ...b.enemyUnits].filter((u) => !u.alive || u.hp <= 0).map((u) => u.uid));
      const ev = original();
      for (const e of ev) {
        if (e.type === "attack" && (dead.has(e.actorUid) || dead.has(e.targetUid))) {
          window.__problems.push("Attack involving a fainted unit: " + e.logText);
        }
        if (e.type === "ko") dead.add(e.targetUid);
      }
      return ev;
    };
  }, opts);
}

async function waitReward(page, limit = 6000) {
  await page.waitForSelector(".reward-screen", { timeout: limit });
  return page.evaluate(() => {
    const a = window.__ELEMORA__;
    return { screen: a.screen, anim: a.isAnimating, result: a.result,
      unlocked: [...a.save.unlockedBookIds], consolation: [...a.save.consolationBookIds],
      wins: a.save.wins, losses: a.save.losses };
  });
}

function checkReward(r) {
  assert.equal(r.screen, "result");
  assert.equal(r.anim, false);
  assert.ok(r.result);
  if (r.result.won) {
    assert.equal(r.result.isConsolation, false);
    assert.ok(r.unlocked.includes(r.result.bookId), "Win must unlock a book");
  } else {
    assert.equal(r.result.isConsolation, true);
    assert.ok(r.consolation.includes(r.result.bookId), "Loss must give a consolation book");
  }
  assert.equal(r.wins + r.losses, 1, "Rewards must be granted exactly once");
}

async function playBattle(page, c) {
  await startBattle(page, c);
  const started = Date.now();
  if (c.auto) await page.locator("#btnAuto").click();
  let lastRound = -1;
  while (Date.now() - started < 60000) {
    const st = await page.evaluate((auto) => {
      const a = window.__ELEMORA__;
      const b = a.battle;
      const problems = [...window.__problems];
      if (a.screen === "result") return { done: true, problems };
      if (a.screen !== "battle") return { problems: ["Unexpected screen " + a.screen] };
      const snap = a.playbackEvent?.snapshot;
      const displayed = [...b.playerUnits, ...b.enemyUnits].filter((u) => {
        const v = snap?.[u.uid] ?? u;
        return v.alive && v.hp > 0;
      });
      const chips = document.querySelectorAll(".spd-chip").length;
      if (chips !== displayed.length) problems.push("SPD order count " + chips + " differs from living units " + displayed.length);
      if (!auto && !a.isAnimating && b.status === "planning") {
        const end = document.querySelector("#btnEndTurn");
        if (!end || end.disabled) problems.push("End-turn button locked on player turn");
        for (const card of b.playerHand) {
          const el = Array.from(document.querySelectorAll("[data-play-card]")).find((e) => e.dataset.playCard === card.instanceId);
          const current = b.playerHand.some((x) => x.instanceId === card.instanceId);
          if (el && current && b.playerEnergy >= card.cardDef.cost) {
            if (el.classList.contains("cant-afford")) problems.push("Affordable card locked");
            el.click();
          }
        }
        document.querySelector("#btnEndTurn")?.click();
      }
      return { done: false, problems, round: b.round };
    }, c.auto);
    assert.deepEqual(st.problems, [], JSON.stringify(c));
    if (st.round) lastRound = st.round;
    if (st.done) {
      const reward = await waitReward(page);
      checkReward(reward);
      return { ...c, won: reward.result.won, rounds: lastRound, ms: Date.now() - started };
    }
    await sleep(60);
  }
  throw new Error("Battle did not reach reward screen: " + JSON.stringify(c));
}

try {
  const launch = { headless: true, args: ["--no-sandbox"] };
  if (executablePath) launch.executablePath = executablePath;
  browser = await chromium.launch(launch);

  const home = await fetch(base);
  assert.equal(home.status, 200);
  assert.match(await home.text(), /<meta[^>]+name="robots"[^>]+content="noindex,\s*nofollow"/i);
  const robots = await fetch(new URL("robots.txt", base));
  assert.equal(robots.status, 200);
  assert.match(await robots.text(), /User-agent:\s*\*\s*Disallow:\s*\//i);

  const real = await openPage(1);
  if (liveOnly) {
    const r = await playBattle(real, { stage: 1, auto: true, speed: 2 });
    console.log("Live auto battle:", r);
    const r4 = await playBattle(real, { stage: 4, auto: true, speed: 1 });
    console.log("Live stage 4:", r4);
  } else {
    // Real-time reproduction of the reported stage 4, round 6.
    for (const speed of [1, 2]) {
      await startBattle(real, { stage: 4, speed, adjustTeam: false });
      await real.evaluate(() => {
        const a = window.__ELEMORA__, b = a.battle;
        b.round = 6;
        for (const u of b.playerUnits) {
          if (u.name !== "Riakoi") { u.hp = 0; u.alive = false; }
          else { u.hp = 508; u.maxHp = 508; u.spd = 99; }
        }
        b.playerHand = b.playerHand.filter((c) => b.playerUnits.some((u) => u.uid === c.ownerUid && u.alive));
        b.enemyUnits[0].hp = 0;
        b.enemyUnits[1].hp = 0;
        b.enemyUnits[2].hp = 1;
        b.playerEnergy = 10;
        a.render();
      });
      const t0 = Date.now();
      await real.locator("#btnAuto").click();
      await real.waitForTimeout(100);
      const mid = await real.evaluate(() => ({
        screen: window.__ELEMORA__.screen,
        status: window.__ELEMORA__.battle.status,
        chips: [...document.querySelectorAll(".spd-chip")].map((e) => e.textContent),
        hp: window.__ELEMORA__.battle.enemyUnits.map((u) => u.hp),
      }));
      if (mid.screen === "battle" && mid.status === "won") {
        assert.equal(mid.chips.length, 1, "Only Riakoi should remain in SPD order");
        // Tapping the remaining control opens the reward screen immediately.
        await real.locator("#btnEndTurn").click({ timeout: 3000 });
      }
      const reward = await waitReward(real, 3000);
      checkReward(reward);
      assert.equal(reward.result.won, true);
      console.log("Stage 4, round 6, " + speed + "x:", Date.now() - t0, "ms");
    }

    // Leave one real-time reproduction untouched to verify automatic completion.
    await startBattle(real, { stage: 4, speed: 1, adjustTeam: false });
    await real.evaluate(() => {
      const a = window.__ELEMORA__, b = a.battle;
      b.round = 6;
      for (const u of b.playerUnits) if (u.name !== "Riakoi") { u.hp = 0; u.alive = false; }
      for (const u of b.enemyUnits) { u.hp = 1; u.shield = 0; }
      b.playerUnits.find((u) => u.name === "Riakoi").spd = 99;
      b.playerEnergy = 10;
      a.render();
    });
    let t0 = Date.now();
    await real.locator("#btnAuto").click();
    checkReward(await waitReward(real, 3000));
    console.log("Stage 4 automatic reward:", Date.now() - t0, "ms");
  }

  const cases = [];
  const stages = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 18, 24, 30, 36];

  // Poison and burn deaths, including a following regeneration status.
  if (!liveOnly) {
    for (const side of ["enemy", "player"]) {
      for (const status of ["poison", "burn"]) {
        await startBattle(real, { stage: 4, speed: 1 });
        await real.evaluate(({ side, status }) => {
          const a = window.__ELEMORA__, b = a.battle;
          const victims = side === "enemy" ? b.enemyUnits : b.playerUnits;
          for (const u of victims) {
            u.hp = 5; u.element = "api";
            u.statuses = [
              { type: status, stacks: 2, duration: 2 },
              { type: "regen", stacks: 1, duration: 2 },
            ];
          }
          b.enemyHand = [];
          b.planEnemyTurn = () => { b.enemyQueue = {}; };
          a.render();
        }, { side, status });
        await real.locator("#btnEndTurn").click();
        const r = await waitReward(real, 3000);
        checkReward(r);
        assert.equal(r.result.won, side === "enemy");
      }
    }
    console.log("Status-death wins and losses: 4 passed");

    faultMode = true;
    // Idle state with inconsistent HP and alive flags: watchdog must finish.
    for (const side of ["enemy", "player"]) {
      await startBattle(real, { stage: 6, speed: 1 });
      await real.evaluate((side) => {
        const b = window.__ELEMORA__.battle;
        for (const u of side === "enemy" ? b.enemyUnits : b.playerUnits) { u.hp = 0; u.alive = true; }
      }, side);
      const r = await waitReward(real, 3000);
      checkReward(r);
      assert.equal(r.result.won, side === "enemy");
      await real.evaluate(() => window.__ELEMORA__.finishBattle(true));
      checkReward(await waitReward(real));
    }

    // Animation promises that never resolve.
    for (const final of [false, true]) {
      await startBattle(real, { stage: 4, speed: 2 });
      await real.evaluate((final) => {
        const a = window.__ELEMORA__, b = a.battle;
        if (final) for (const u of b.enemyUnits) { u.hp = 1; u.shield = 0; }
        const original = a.animationDelay.bind(a);
        a.animationDelay = () => { a.animationDelay = original; return new Promise(() => {}); };
        a.render();
      }, final);
      if (final) {
        await real.locator("#btnAuto").click();
        checkReward(await waitReward(real, 3000));
      } else {
        await real.locator("#btnEndTurn").click();
        await real.waitForFunction(() => {
          const a = window.__ELEMORA__;
          return !a.isAnimating && a.battle.status === "planning" && !document.querySelector("#btnEndTurn")?.disabled;
        }, null, { timeout: 18000 });
        const card = real.locator("[data-play-card]:not(.cant-afford)").first();
        assert.equal(await card.count(), 1);
        await card.click();
        assert.ok(await real.evaluate(() => window.__ELEMORA__.battle.getTotalQueuedCount()) > 0);
        await real.locator("#btnAuto").click();
        checkReward(await waitReward(real, 60000));
      }
    }

    await startBattle(real, { stage: 4, speed: 2 });
    await real.evaluate(() => {
      const a = window.__ELEMORA__;
      for (const u of a.battle.enemyUnits) { u.hp = 1; u.shield = 0; }
      const original = a.playEventFx;
      a.playEventFx = () => { a.playEventFx = original; throw new Error("Injected animation error"); };
      a.render();
    });
    await real.locator("#btnAuto").click();
    checkReward(await waitReward(real, 3000));

    // Leaving a battle must cancel its pending animations.
    await startBattle(real, { stage: 2, speed: 1 });
    await real.locator("#btnAuto").click();
    await real.locator("#btnFlee").click();
    await real.waitForTimeout(1200);
    assert.equal(await real.evaluate(() => window.__ELEMORA__.screen), "map");
    faultMode = false;
    console.log("Watchdog, stalled animation, animation error and exit tests passed");
    await real.context().close();

    for (const stage of stages) {
      for (const auto of [true, false]) {
        for (const speed of [1, 2]) {
          cases.push({ stage, auto, speed, strong: stage > 10 });
        }
      }
    }
    const results = [];
    let next = 0;
    const workers = Array.from({ length: 4 }, async () => {
      const page = await openPage(8);
      try {
        while (next < cases.length) {
          const c = cases[next++];
          const r = await playBattle(page, c);
          results.push(r);
          console.log("PASS " + results.length + "/" + cases.length + " stage=" + c.stage +
            " auto=" + (c.auto ? "on" : "off") + " speed=" + c.speed + "x " +
            (r.won ? "win" : "loss") + " " + r.ms + "ms");
        }
      } catch (e) {
        next = cases.length;
        throw e;
      } finally {
        await page.context().close();
      }
    });
    const settled = await Promise.allSettled(workers);
    const failed = settled.filter((x) => x.status === "rejected");
    if (failed.length) throw failed[0].reason;
    assert.equal(results.length, cases.length);
    console.log("Matrix:", results.length, "battles;", results.filter((r) => r.won).length, "wins;",
      results.filter((r) => !r.won).length, "losses; max", Math.max(...results.map((r) => r.ms)), "ms");
    fs.mkdirSync(path.join(root, "tmp"), { recursive: true });
    fs.writeFileSync(path.join(root, "tmp", "battle-regression-results.json"), JSON.stringify(results, null, 2));
  } else {
    await real.context().close();
  }
  assert.deepEqual(errors, [], "Browser console errors");
  assert.deepEqual(warnings, [], "Unexpected recovery warnings");
  console.log("All tests passed at 390x844 with 0 console errors.");
} finally {
  if (browser) await browser.close();
  if (server) await new Promise((r) => server.close(r));
}
