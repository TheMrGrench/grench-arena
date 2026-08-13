#!/usr/bin/env node
// Стереть арену: убрать retained-снапшоты обоих игроков с брокера.
// Нужно, если прошлая партия закончилась победой и её хвост мешает начать новую.
//   node master/reset.mjs
import mqtt from "mqtt";
import { BASE, BROKER } from "./config.mjs";

const c = mqtt.connect(BROKER, { connectTimeout: 8000, reconnectPeriod: 0 });
c.on("connect", () => {
  let left = 2;
  for (const slot of ["p1", "p2"])
    c.publish(`${BASE}/p/${slot}`, "", { retain: true, qos: 1 }, () => {
      console.log(`  стёрт слот ${slot}`);
      if (--left === 0) { console.log("арена чиста — можно начинать заново"); c.end(true, () => process.exit(0)) }
    });
});
c.on("error", e => { console.error("брокер недоступен:", e.message); process.exit(1) });
setTimeout(() => { console.error("таймаут"); process.exit(1) }, 12000);
