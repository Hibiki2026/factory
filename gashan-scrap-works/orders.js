"use strict";

const recipes = [
  { id: "bracket", name: "固定金具", reward: 25, angle: 90, holes: 2,
    upgrade: "プレスの投入口が広がる", drawing: "M10 60h38V18h13v54H10z" },
  { id: "rail", name: "ガイドレール", reward: 40, angle: 60, holes: 3,
    upgrade: "ベルトに脱輪防止ガイドを装着", drawing: "M8 40l8-11 11 11 34-18 6 10-42 24z M8 40v10l17 17 42-23V32" },
  { id: "tray", name: "供給トレー", reward: 55, angle: 75, holes: 4,
    upgrade: "供給機の排出間隔が短くなる", drawing: "M7 40l40-20 21 10-40 23z M7 40l5 16 16 10 35-18 5-18 M28 53v13" }
];
const orderStages = ["blank", "cut", "fold", "rivet", "ship"];
const stageNames = { blank: "材料", cut: "切断", fold: "曲げ", rivet: "リベット", ship: "納品" };
const safeQty = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;
function initOrders(data, produced) {
  const counts = recipes.map((_, i) => safeQty(data?.counts?.[i]));
  const stock = Number.isSafeInteger(data?.stock) && data.stock >= 0 ? data.stock : produced;
  const j = data?.job;
  let job = null;
  if (j && Number.isInteger(j.product) && recipes[j.product] && orderStages.includes(j.stage)) {
    job = { product: j.product, stage: j.stage, rivets: safeQty(j.rivets) & ((1 << recipes[j.product].holes) - 1) };
  }
  return { stock, counts, job };
}
function blueprint(orderBook) {
  const product = orderBook.job.product, run = orderBook.counts[product], r = recipes[product];
  return { ...r, angle: r.angle + [0,-15,15][run % 3], cut: [126,106,145][(run+product)%3] };
}
