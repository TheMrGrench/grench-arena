#!/usr/bin/env node
// Снять текущее состояние обоих игроков + последние отклики на вмешательства.
//   node master/peek.mjs
import mqtt from "mqtt";
import { BASE, BROKER } from "./config.mjs";

const players = {};
const events  = [];
const c = mqtt.connect(BROKER, { connectTimeout: 8000, reconnectPeriod: 0 });

c.on("connect", () => c.subscribe([`${BASE}/p/+`, `${BASE}/log`]));
c.on("message", (t, raw) => {
  let d; try { d = JSON.parse(raw.toString()) } catch { return }
  if (t.endsWith("/log")) { events.push(d); return }
  players[t.split("/").pop()] = d;
});
c.on("error", e => { console.error("брокер недоступен:", e.message); process.exit(1) });

setTimeout(() => {
  const now = Date.now();
  const bar = (v, m, w = 16) => {
    const f = Math.max(0, Math.min(1, v / (m || 1)));
    return "█".repeat(Math.round(f * w)).padEnd(w, "·");
  };

  for (const slot of ["p1", "p2"]) {
    const p = players[slot];
    console.log(`\n── ${slot} ${"─".repeat(46)}`);
    if (!p) { console.log("   не в сети"); continue }
    const age = Math.round((now - p.t) / 1000);
    console.log(`   ${p.name}${age > 20 ? `   ⚠ данные ${age}с назад (вышел?)` : ""}${p.won ? "   ★ ПОБЕДИЛ" : ""}`);
    console.log(`   ОЗ    ${bar(p.hp, p.maxhp)} ${p.hp}/${p.maxhp}`);
    console.log(`   путь  ${bar(p.depth, 8)} комната ${p.depth}/8   ход ${p.turn}`);
    console.log(`   урон ${p.dmg}  зелья ${p.potions}  убито ${p.kills}  ОД ${p.ap}  ловушек рядом ${p.traps}`);
    const fx = Object.entries(p.fx || {}).filter(([, v]) => v > 0).map(([k, v]) => `${k}:${v}`);
    console.log(`   эффекты: ${fx.length ? fx.join("  ") : "чисто"}`);
    console.log(`   мана — ангел ${p.mana?.angel ?? "?"}/12, демон ${p.mana?.demon ?? "?"}/12`);
    const near = (p.mobsNear || []).sort((a, b) => a.d - b.d).slice(0, 5);
    console.log(`   рядом:   ${near.length ? near.map(m => `${m.nm}(${m.hp}ОЗ, ${m.d})`).join(", ") : "пусто"}`);
  }

  if (events.length) {
    console.log(`\n── отклики ${"─".repeat(40)}`);
    for (const e of events.slice(-6)) console.log(`   [${e.slot}] ${e.cmd} от ${e.by} → ${e.result}`);
  }
  console.log();
  process.exit(0);
}, 2600);
