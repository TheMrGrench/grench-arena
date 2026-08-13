// Прогон игры вживую: два клиента в одном браузере (p1 и p2),
// проверка ходов, боя и доставки вмешательства мастера.
import puppeteer from "puppeteer-core";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const run = promisify(execFile);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const URL = "file://" + process.cwd() + "/index.html";

const errors = [];
console.log("→ чищу арену от хвостов прошлых прогонов…");
await run("node", ["master/reset.mjs"]);

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/chromium",
  headless: "new",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--window-size=1600,900"],
});

async function open(slot, nick) {
  const p = await browser.newPage();
  await p.setViewport({ width: 1600, height: 900 });
  p.on("pageerror", e => errors.push(`[${slot}] pageerror: ${e.message}`));
  p.on("console", m => { if (m.type() === "error") errors.push(`[${slot}] console: ${m.text()}`) });
  await p.goto(URL, { waitUntil: "networkidle2" });
  await p.waitForFunction("document.getElementById('netdot').classList.contains('on')", { timeout: 25000 });
  await p.type("#nick", nick);
  await p.click(`.slot[data-slot="${slot}"]`);
  await p.click("#go");
  await sleep(700);
  return p;
}

console.log("→ подключаю двух игроков…");
const p1 = await open("p1", "Гренч");
const p2 = await open("p2", "Друг");
console.log("✓ оба в данже");

const st = p => p.evaluate(() => ({
  hp: G.p.hp, maxhp: G.p.maxhp, ap: G.ap, x: G.p.x, y: G.p.y, depth: G.depth,
  turn: G.turn, mobs: G.mobs.length, kills: G.p.kills, dmg: G.p.dmg,
  fx: JSON.parse(JSON.stringify(G.fx)), manaA: G.manaA, manaD: G.manaD,
  foe: G.foe.on ? G.foe.name : null, vis: G.vis.size, seen: G.seen.size,
  toasts: [...document.querySelectorAll(".toast")].map(t => t.textContent),
  log: [...document.querySelectorAll("#log div")].map(d => d.textContent),
}));

console.log("старт p1:", await st(p1));

// --- проверка, что оба клиента сели на ОДИН брокер ---
const br1 = await p1.evaluate(() => BROKER_NAME);
const br2 = await p2.evaluate(() => BROKER_NAME);
console.log(`брокер: p1=${br1}  p2=${br2}`);
if (br1 !== br2) errors.push(`клиенты на разных брокерах (${br1} / ${br2}) — они не увидят друг друга`);

// --- ходьба по маршруту к логову ---
const walk = (page, steps, stopDepth = 99) => page.evaluate((n, stop) => {
  const R = DUN.rooms[DUN.rooms.length - 1];
  const key = (x, y) => x + "," + y;
  for (let i = 0; i < n && !G.won && G.depth < stop; i++) {
    // в логове цель — сам босс, иначе вход в логово
    const boss = G.mobs.find(m => m.boss);
    const goal = (G.depth >= R.i && boss) ? { x: boss.x, y: boss.y }
                                          : { x: R.x + 2, y: R.y + (R.h >> 1) };
    const prev = new Map([[key(G.p.x, G.p.y), null]]);
    const q = [[G.p.x, G.p.y]];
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
    if (!hit) { G.ap = 0; endTurn(); continue }           // дверь заперта — ждём
    let cur = [goal.x, goal.y], path = [];
    while (cur) { path.push(cur); cur = prev.get(key(cur[0], cur[1])) }
    path.reverse();
    const nxt = path[1];
    if (!nxt) break;
    const px = G.p.x, py = G.p.y;
    if (G.p.hp < G.p.maxhp * 0.4 && G.p.potions > 0) drink();
    tryMove(nxt[0] - G.p.x, nxt[1] - G.p.y);
    if (G.p.x === px && G.p.y === py) { G.ap = 0; endTurn() }  // застряли — конец хода
  }
  return { depth: G.depth, x: G.p.x, hp: G.p.hp, turn: G.turn,
           kills: G.p.kills, won: G.won, seen: G.seen.size };
}, steps, stopDepth);

// Первый прогон намеренно останавливается перед логовом: вмешательства
// надо проверять в ЖИВОЙ партии, после победы игра всё блокирует.
console.log("\n→ бот идёт вглубь (честные статы, до 5-й комнаты)…");
const a = await walk(p1, 700, 5);
console.log("итог:", a);
if (a.depth === 0) errors.push("игрок не продвинулся ни в одну комнату");
if (a.seen < 400) errors.push("карта почти не раскрылась, туман войны сломан");

// --- видит ли соперника ---
await sleep(2600);
const b = await st(p1);
console.log("соперник виден как:", b.foe);
if (!b.foe) errors.push("снапшот соперника не доехал");

// --- вмешательство мастера: демон бьёт p1 ---
console.log("\n→ проверяю отказ при нехватке маны…");
await p1.evaluate(() => { G.manaD = 1 });
await run("node", ["master/act.mjs", "p1", "quake", "тест"]);
await sleep(2200);
const poor = await st(p1);
if (poor.manaD > 2) errors.push("мана списалась, хотя её не хватало");
console.log("мана демона осталась:", poor.manaD, "(отказ отработал)");

console.log("\n→ мастер шлёт quake на p1…");
await p1.evaluate(() => { G.manaD = 12 });
const hpBefore = (await st(p1)).hp;
const { stdout } = await run("node", ["master/act.mjs", "p1", "quake", "тест"]);
console.log(stdout.trim());
await sleep(2500);
const c = await st(p1);
console.log("здоровье:", hpBefore, "→", c.hp, "| мана демона: 12 →", c.manaD);
console.log("тосты:", c.toasts);
if (c.hp >= hpBefore) errors.push("quake не снял здоровье");
if (c.manaD !== 6) errors.push(`мана демона списалась неверно: 12 → ${c.manaD}, ждали 6`);
if (!c.toasts.some(t => t.includes("Толчок"))) errors.push("тост о вмешательстве не показался");

// --- вмешательство ангела: heal ---
console.log("\n→ мастер шлёт heal на p1…");
await p1.evaluate(() => { G.manaA = 12 });
await run("node", ["master/act.mjs", "p1", "heal", "тест"]);
await sleep(2500);
const d = await st(p1);
console.log("здоровье:", c.hp, "→", d.hp, "| мана ангела:", c.manaA, "→", d.manaA);
if (d.hp <= c.hp) errors.push("heal не вылечил");

// --- дубль той же команды не должен сработать дважды ---
console.log("\n→ проверяю защиту от дублей…");
const dupe = await p1.evaluate(() => {
  const before = G.p.hp;
  const cmd = { id: "dupe-test", power: "heal", by: "тест" };
  G.p.hp = Math.max(1, G.p.hp - 40);
  applyPower(cmd); const once = G.p.hp;
  applyPower(cmd); const twice = G.p.hp;
  return { once, twice, ok: once === twice };
});
console.log("применено один раз:", dupe.ok, dupe);
if (!dupe.ok) errors.push("команда применилась повторно");

// --- бой: подгоняем моба вплотную и бьём ---
console.log("\n→ проверяю бой…");
const fight = await p1.evaluate(async () => {
  const m = G.mobs.find(o => !o.boss);
  if (!m) return { skip: true };
  m.x = G.p.x + 1; m.y = G.p.y;
  const before = m.hp; G.ap = 4;
  tryMove(1, 0);
  const gone = !G.mobs.includes(m);
  return { before, after: gone ? 0 : m.hp, gone, ap: G.ap, kills: G.p.kills };
});
console.log("удар:", fight);
if (!fight.skip && fight.after === fight.before) errors.push("удар не нанёс урона");

// --- смерть не должна зацикливаться ---
console.log("\n→ проверяю смерть…");
const death = await Promise.race([
  p1.evaluate(() => { G.p.hp = 1; hurtMe(999, "тест"); return { hp: G.p.hp, depth: G.depth, dying: G.dying } }),
  sleep(5000).then(() => "ЗАВИС"),
]);
console.log("после смерти:", death);
if (death === "ЗАВИС") errors.push("смерть уходит в бесконечную рекурсию");

// --- второго тоже прогоняем, чтобы было что показать на скриншоте ---
await walk(p2, 260, 4);
await run("node", ["master/act.mjs", "p2", "bless", "тест"]);
await run("node", ["master/act.mjs", "p2", "spawn", "тест"]);
await sleep(2200);

// --- дойти до босса и убить: проверка финала гонки ---
console.log("\n→ прогон до конца (боту выданы читерские статы)…");
await p1.evaluate(() => { G.p.dmg = 80; G.p.maxhp = 900; G.p.hp = 900; G.p.potions = 9 });
const fin = await walk(p1, 2500);
console.log("финал:", fin);
if (!fin.won) errors.push(`до логова не добрался: комната ${fin.depth}/8`);
else {
  await sleep(600);
  const endVisible = await p1.evaluate(() => !document.getElementById("end").classList.contains("hidden"));
  const foeSees = await p2.evaluate(() => G.foe.won);
  console.log("экран победы:", endVisible, "| соперник увидел проигрыш:", foeSees);
  if (!endVisible) errors.push("экран победы не показался");
  if (!foeSees) errors.push("сопернику не доехала весть о поражении");
}

await p1.screenshot({ path: "./shots/shot-end.png" });
await p2.screenshot({ path: "./shots/shot-game.png" });
await p2.evaluate(() => { showMap = true });
await sleep(400);
await p2.screenshot({ path: "./shots/shot-map.png" });

await browser.close();
console.log("\n" + "═".repeat(52));
if (errors.length) { console.log("ПРОБЛЕМЫ:"); errors.forEach(e => console.log("  ✖ " + e)); process.exit(1) }
console.log("✓ всё прошло");
