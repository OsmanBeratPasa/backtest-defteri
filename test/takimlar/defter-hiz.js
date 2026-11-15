"use strict";

// Defter'in hızı: 3 000 örnek işlemle tablo ve süzgeç tepki süreleri (elle çalıştırılır, "bütün takımlar"a girmez):
//   node test/kos.js test/takimlar/defter-hiz.js
// Süre: tıklamadan sonraki karenin çizilmesine kadar (stil, yerleşim ve boyama dahil), 9 denemenin ortancası.
const { DEPO, depoYaz } = require("./_yardimci");
const { ornekDefter } = require("./defter-ornek");

module.exports = async (t) => {
  const { defter, cizimler } = ornekDefter(3000, 13);
  const s = await t.sayfa("index.html", { genislik: 1366, yukseklik: 768 });
  await depoYaz(s, { [DEPO.defter]: defter, [DEPO.cizim]: cizimler });
  await s.yenile();
  await s.kare(3);
  t.esit(await s.calistir(() => document.querySelectorAll(".df-t-satir").length), 3000, "3 000 satır");
  // Bir işlemi n kez ölçer: f sayfada çalışır, ardından iki kare beklenir (boyama bitti).
  const olc = (ad, kod, n = 9) => s.calistir(async (kod, n) => {
    const f = new Function(kod), sureler = [];
    const kare = () => new Promise((coz) => requestAnimationFrame(() => setTimeout(coz, 0)));
    for (let k = 0; k < n; k++) {
      await kare();
      const t0 = performance.now();
      f();
      await kare();
      sureler.push(performance.now() - t0);
    }
    sureler.sort((a, b) => a - b);
    return Math.round(sureler[Math.floor(n / 2)] * 10) / 10;
  }, kod, n).then((ms) => { t.bilgi(`${ad}: ${ms} ms`); return ms; });

  const sonuc = {};
  sonuc.acilis = await s.calistir(async () => {
    const t0 = performance.now();
    dfYenile(true);
    await new Promise((coz) => requestAnimationFrame(() => setTimeout(coz, 0)));
    return Math.round((performance.now() - t0) * 10) / 10;
  });
  t.bilgi(`depoyu okuyup baştan çizme (3 000 işlem): ${sonuc.acilis} ms`);
  sonuc.suzgec = await olc("süzgeç: strateji aç/kapa", `document.querySelector('.df-sec[data-alan="strateji"][data-deger="s-spring"]').click()`);
  sonuc.suzgec2 = await olc("süzgeç: yön aç/kapa", `document.querySelector('.df-sec[data-alan="yon"][data-deger="long"]').click()`);
  sonuc.sirala = await olc("sıralama: Net R", `document.querySelector('[data-sirala="net"]').click()`);
  sonuc.sirala2 = await olc("sıralama: Strateji", `document.querySelector('[data-sirala="strateji"]').click()`);
  await s.calistir(() => document.querySelector("[data-tablo]").focus());
  sonuc.ok = await olc("klavye: ↓ (imleç)", `document.querySelector("[data-tablo]").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }))`);
  sonuc.hepsi = await olc("Ctrl+A / işaretleri kaldır", `const d = document.querySelector("[data-tablo]"); d.dispatchEvent(new KeyboardEvent("keydown", { key: "a", ctrlKey: true, bubbles: true })); document.querySelector("[data-birak]").click();`, 5);
  sonuc.cozumleme = await olc("sekme: Çözümleme ↔ İşlemler", `document.querySelector('[data-sekme="cozumleme"]').click(); document.querySelector('[data-sekme="islemler"]').click();`, 5);
  await s.calistir(() => document.querySelector('[data-sekme="cozumleme"]').click());
  sonuc.suzgecCoz = await olc("süzgeç (Çözümleme açıkken)", `document.querySelector('.df-sec[data-alan="yon"][data-deger="short"]').click()`);
  t.dogru(sonuc.suzgec < 200 && sonuc.sirala < 200, "süzgeç ve sıralama 200 ms'nin altında");
  t.esit(s.hatalar, [], "sayfada hata yok");
};
module.exports.zamanAsimi = 240000;
