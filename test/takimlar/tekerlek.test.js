"use strict";

// Tekerlekle yakınlaştırma/uzaklaştırma (2026-11-26, Osman: "tekerlekle yakınlaştırırken grafik başka yere ışınlanıyor"):
// farenin altındaki mum yerinde kalmalı; sondayken de geriye kaydırılmışken de, grafiğe verilen dilim (pencere) değişse de.
// Hata: dilim denetimi kütüphanenin iki adımlı yakınlaştırmasının arasına giriyor ve sol uç değişince görünüm geri
// konmuyordu; uzaklaştırınca görünüm binlerce mum öteye sıçrıyordu (js/grafik.js pencereyiDegistir, pencere denetimi).
const { PENCERE, hazirBekle } = require("./_yardimci");

module.exports = async (t) => {
  const s = await t.sayfa("replay.html", PENCERE);
  await hazirBekle(s);
  await s.bekle(300);
  const gorunum = () => s.calistir(() => { const r = gorunenDizi(); return { a: +r.from.toFixed(1), b: +r.to.toFixed(1), ofset: durum.ofset, bitis: durum.bitis }; });
  const k = await s.kutu("#grafik");
  const x = k.x + k.w * 0.5, y = k.y + k.h * 0.4;
  const altindaki = () => s.calistir((x) => xtenDizi(x - document.querySelector("#grafik").getBoundingClientRect().left), x);

  for (const [ad, geri] of [["sonda", 0], ["3000 mum geride", 3000], ["9000 mum geride", 9000]]) {
    if (geri) await s.calistir((g) => gorunumuKur(durum.i - g - 150, durum.i - g), geri);
    await s.bekle(300);
    const sorunlar = [];
    let pencereDegisti = 0;
    for (const [yon, n] of [[-1, 8], [1, 30], [-1, 30], [1, 12]]) {
      for (let j = 0; j < n; j++) {
        const once = await altindaki(), g0 = await gorunum();
        await s.tekerlek(x, y, yon * 100);
        await s.bekle(60);
        const sonra = await altindaki(), g1 = await gorunum();
        if (g1.ofset !== g0.ofset || g1.bitis !== g0.bitis) pencereDegisti++;
        if (Math.abs(sonra - once) > 2) sorunlar.push(`${yon < 0 ? "yakınlaştır" : "uzaklaştır"}: ${once} → ${sonra} (${JSON.stringify(g0)} → ${JSON.stringify(g1)})`);
      }
    }
    t.esit(sorunlar, [], `${ad}: tekerlekte farenin altındaki mum yerinde kalır (pencere ${pencereDegisti} kez değişti)`);
    if (geri) t.dogru(pencereDegisti > 0, `${ad}: sınama pencere değişimini kapsıyor`);
  }
  t.esit(s.hatalar, [], "sayfada hata yok");
};
