// Проверка боевой ссылки: игра должна грузиться и коннектиться с GitHub Pages.
import puppeteer from "puppeteer-core";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const errs = [];
const b = await puppeteer.launch({ executablePath: "/usr/bin/chromium", headless: "new",
  args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const p = await b.newPage();
await p.setViewport({ width: 1600, height: 900 });
p.on("pageerror", e => errs.push("pageerror: " + e.message));
p.on("console", m => { if (m.type() === "error") errs.push("console: " + m.text()) });
await p.goto("https://themrgrench.github.io/grench-arena/#room=live-probe&slot=p1", { waitUntil: "networkidle2" });
await p.waitForFunction("document.getElementById('netdot').classList.contains('on')", { timeout: 30000 });
const info = await p.evaluate(() => ({ room: ROOM_ID, broker: BROKER_NAME,
  slotPreselected: !!document.querySelector(".slot.sel"), btn: document.getElementById("gotxt").textContent }));
console.log("живая страница:", info);
await p.type("#nick", "Гренч");
await p.click("#go");
await sleep(1500);
const st = await p.evaluate(() => ({ started: document.getElementById("start").classList.contains("hidden"),
  hp: G.p.hp, room: ROOM_ID, seen: G.seen.size }));
console.log("после входа:", st);
await p.screenshot({ path: "./shots/shot-live.png" });
await b.close();
if (errs.length) { console.log("ОШИБКИ:"); errs.forEach(e => console.log("  ✖", e)); process.exit(1) }
if (!st.started || st.seen < 20) { console.log("✖ игра не запустилась"); process.exit(1) }
console.log("✓ боевая ссылка работает");
