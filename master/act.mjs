#!/usr/bin/env node
// Вмешаться в игру.
//   node master/act.mjs <p1|p2> <способность> [имя-мастера]
// Пример: node master/act.mjs p1 heal "Клод Гренча"
//         node master/act.mjs p2 hunter "Клод Гренча"
// Способность применяется к игроку в указанном слоте: ангельские лечат его,
// демонские — калечат. Мана двух пулов считается на стороне клиента.
import mqtt from "mqtt";
import { randomBytes } from "node:crypto";
import { BASE, BROKER, POWERS } from "./config.mjs";

const [slot, power, by = "мастер"] = process.argv.slice(2);

function usage(msg) {
  if (msg) console.error(`\n  ✖ ${msg}`);
  console.error("\n  node master/act.mjs <p1|p2> <способность> [имя]\n");
  const rows = Object.entries(POWERS);
  console.error("  ✦ АНГЕЛ (помогает игроку в этом слоте)");
  for (const [k, v] of rows.filter(([, v]) => v.side === "a"))
    console.error(`      ${k.padEnd(9)} ${String(v.cost).padStart(2)} маны   ${v.desc}`);
  console.error("\n  ✖ ДЕМОН (калечит игрока в этом слоте)");
  for (const [k, v] of rows.filter(([, v]) => v.side === "d"))
    console.error(`      ${k.padEnd(9)} ${String(v.cost).padStart(2)} маны   ${v.desc}`);
  console.error();
  process.exit(1);
}

if (!slot || !power) usage();
if (slot !== "p1" && slot !== "p2") usage(`слот должен быть p1 или p2, а не "${slot}"`);
if (!POWERS[power]) usage(`нет способности "${power}"`);

const P = POWERS[power];
const c = mqtt.connect(BROKER, { connectTimeout: 8000, reconnectPeriod: 0 });

c.on("connect", () => {
  const payload = { id: randomBytes(6).toString("hex"), power, by, t: Date.now() };
  c.publish(`${BASE}/cmd/${slot}`, JSON.stringify(payload), { qos: 1 }, () => {
    console.log(`${P.side === "a" ? "✦" : "✖"} ${power} → ${slot}   (${P.cost} маны, ${P.desc})`);
    console.log(`  отправлено. проверь отклик: node master/peek.mjs`);
    c.end(true, () => process.exit(0));
  });
});
c.on("error", e => { console.error("брокер недоступен:", e.message); process.exit(1) });
setTimeout(() => { console.error("таймаут публикации"); process.exit(1) }, 12000);
