// Общая конфигурация для инструментов мастера.
// Комната должна совпадать с той, в которой играет твой человек.
// Если он открыл ссылку с #room=... — передай то же значение сюда:
//   ARENA_ROOM=своё-слово node master/peek.mjs
export const ROOM_ID = process.env.ARENA_ROOM || "gr3b9ae8c8867bb6e4db";
export const BASE    = `grench-arena/v2/${ROOM_ID}`;
export const BROKER  = "wss://broker.emqx.io:8084/mqtt";

// Способности. side "a" = ангел (помогает СВОЕМУ игроку),
//               side "d" = демон (гадит ЧУЖОМУ игроку).
export const POWERS = {
  heal:    {side:"a", cost:3, desc:"вернуть 40% здоровья"},
  shield:  {side:"a", cost:3, desc:"щит на 30 урона, 4 хода"},
  bless:   {side:"a", cost:4, desc:"+50% урона, 4 хода"},
  haste:   {side:"a", cost:4, desc:"+2 очка действия, 3 хода"},
  reveal:  {side:"a", cost:2, desc:"раскрыть карту вокруг"},
  cleanse: {side:"a", cost:2, desc:"снять порчу/тьму/ярость и ловушки рядом"},
  gift:    {side:"a", cost:5, desc:"сундук рядом (оружие или зелье)"},
  smite:   {side:"a", cost:6, desc:"испепелить всех мобов в радиусе 3 (кроме босса)"},

  spawn:   {side:"d", cost:4, desc:"стая из 3 мобов рядом с жертвой"},
  trap:    {side:"d", cost:2, desc:"4 ловушки вокруг (по 9 урона)"},
  curse:   {side:"d", cost:3, desc:"−1 очко действия, 3 хода"},
  dark:    {side:"d", cost:3, desc:"обзор падает до 3 клеток, 4 хода"},
  lock:    {side:"d", cost:4, desc:"запечатать следующую дверь на 4 хода"},
  enrage:  {side:"d", cost:5, desc:"мобы быстрее и злее, 4 хода"},
  hunter:  {side:"d", cost:7, desc:"Ловчий: 55 ОЗ, 14 урона, преследует через весь данж"},
  quake:   {side:"d", cost:6, desc:"−30% текущего здоровья (не убивает насмерть)"},
};
