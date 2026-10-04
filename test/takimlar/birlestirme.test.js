"use strict";

// Birleştirme aşamasında (E4) düzeltilen kusurların testleri:
//  - bildirim (#toast) ekrandayken altındaki çizim sürüklenebiliyor (bildirim fare olaylarını geçirir);
//  - ince zaman diliminde çizilen çizim kaba dilimde yerinde duruyor (diziX kesirli indekste ara değer verir).
const { DEPO, SAAT, replayKonumu, ac, veriBekle, cizimListesi } = require("./_yardimci");

module.exports = async (t) => {
  // ─── Bildirim tıklamayı yutmuyor ───────────────────────────────────────────
  let s = await ac(t, { [DEPO.konum]: replayKonumu() });
  // Uzun bir bildirim: kutusu fiyat ekseninden sola, grafiğin içine taşar. Altına bir dikdörtgen konur.
  const yer = await s.calistir(() => {
    bildir("İşlem kapandı: hedef. Bu bildirim ekrandayken altındaki çizim tutulabilmeli.");
    const b = document.querySelector("#toast .alert").getBoundingClientRect();
    const g = document.querySelector("#grafik").getBoundingClientRect();
    const x = Math.round(b.left + 30), y = Math.round(b.top + b.height / 2);
    const a = noktaBul(x - 260 - g.left, y - 90 - g.top), c = noktaBul(x + 40 - g.left, y + 60 - g.top);
    cizimler().push({ id: 9001, tur: "kutu", n: [a, c] });
    cizimKaydet();
    yenidenCiz();
    return { x, y, genislik: b.width, ustteki: document.elementFromPoint(x, y)?.closest("#toast, #grafik")?.id ?? null };
  });
  await s.kare();
  t.dogru(yer.genislik > 100, `bildirim ekranda (${yer.genislik} px)`);
  t.esit(yer.ustteki, "grafik", "bildirimin üstündeki nokta grafiğe ait (bildirim fareyi geçirir)");
  const once = (await cizimListesi(s))[0].n;
  await s.surukle(yer.x, yer.y, yer.x - 120, yer.y - 50);
  await s.kare();
  const sonra = (await cizimListesi(s))[0].n;
  t.esit(await s.calistir(() => document.querySelectorAll("#toast .alert").length), 1, "sürükleme bittiğinde bildirim hâlâ ekranda");
  t.dogru(sonra[0].t < once[0].t && sonra[1].t < once[1].t && sonra[0].p > once[0].p && sonra[1].p > once[1].p,
    `bildirimin altındaki dikdörtgen gövdesinden sürüklendi (${JSON.stringify(once)} → ${JSON.stringify(sonra)})`);
  t.esit(s.hatalar, [], "sayfada hata yok (bildirim)");
};
