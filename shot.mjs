// Снимки геймплея для показа.
import puppeteer from "puppeteer-core";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const run = promisify(execFile);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const OUT = "./shots";

await run("node", ["master/reset.mjs"]);
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/chromium", headless: "new",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const p = await browser.newPage();
await p.setViewport({ width: 1600, height: 900 });
await p.goto("file://" + process.cwd() + "/index.html", { waitUntil: "networkidle2" });
await p.waitForFunction("document.getElementById('netdot').classList.contains('on')", { timeout: 25000 });

await p.screenshot({ path: `${OUT}/shot-start.png` });

await p.type("#nick", "Гренч");
await p.click('.slot[data-slot="p1"]');
await p.click("#go");
await sleep(600);

// пройти вглубь, но остановиться в бою посреди комнаты
await p.evaluate(() => {
  const R = DUN.rooms[3];
  const goal = { x: R.x + (R.w >> 1), y: R.y + (R.h >> 1) };
  const key = (x, y) => x + "," + y;
  for (let i = 0; i < 400; i++) {
    if (G.p.x === goal.x && G.p.y === goal.y) break;
    const prev = new Map([[key(G.p.x, G.p.y), null]]), q = [[G.p.x, G.p.y]];
    let hit = false;
    while (q.length) {
      const [x, y] = q.shift();
      if (x === goal.x && y === goal.y) { hit = true; break }
      for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const nx = x + dx, ny = y + dy, k = key(nx, ny);
        if (prev.has(k) || !walkable(nx, ny)) continue;
        prev.set(k, [x, y]); q.push([nx, ny]);
      }
    }
    if (!hit) break;
    let cur = [goal.x, goal.y], path = [];
    while (cur) { path.push(cur); cur = prev.get(key(cur[0], cur[1])) }
    path.reverse();
    const n = path[1]; if (!n) break;
    const px = G.p.x, py = G.p.y;
    tryMove(n[0] - G.p.x, n[1] - G.p.y);
    if (G.p.x === px && G.p.y === py) { G.ap = 0; endTurn() }
  }
  // расставим сцену: пара тварей рядом, немного побитое здоровье, живой соперник
  G.p.hp = Math.round(G.p.maxhp * 0.55); G.ap = 3;
  G.foe = { on: true, name: "Друг", hp: 71, maxhp: 104, depth: 2, x: G.p.x - 4, y: G.p.y + 2, won: false };
  const near = G.mobs.filter(m => !m.boss).sort((a, b) =>
    Math.hypot(a.x - G.p.x, a.y - G.p.y) - Math.hypot(b.x - G.p.x, b.y - G.p.y)).slice(0, 3);
  near.forEach((m, i) => { m.x = G.p.x + [2, 3, -2][i]; m.y = G.p.y + [-1, 2, 1][i]; m.hp = m.maxhp - i * 3 });
  recompute();
});

// живое вмешательство обоих мастеров — чтобы попали в кадр
await run("node", ["master/act.mjs", "p1", "bless", "Клод Гренча"]);
await sleep(900);
await run("node", ["master/act.mjs", "p1", "enrage", "Клод друга"]);
await sleep(1100);
await p.evaluate(() => { G.fx.shield = 30; G.fx.shieldTurns = 3; fl(G.p.x, G.p.y, "-14", "#ff8b80") });
await sleep(250);
await p.screenshot({ path: `${OUT}/shot-game.png` });

await p.evaluate(() => { showMap = true });
await sleep(500);
await p.screenshot({ path: `${OUT}/shot-map.png` });

await browser.close();
console.log("снимки готовы");
