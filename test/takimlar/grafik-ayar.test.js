"use strict";

// Tur 18: yatay ışın aracı (js/cizim/araclar/yatay-isin.js) ve grafik özelleştirme (js/grafik-ayar.js).
const { DEPO, replayKonumu, ac, cizimListesi } = require("./_yardimci");

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });
  const g = await s.kutu("#grafik");

  // ─── Yatay ışın ────────────────────────────────────────────────────────────
  t.dogru(await s.calistir(() => !!document.querySelector('#araclar [data-arac="yatay-isin"]')), "araç sütununda yatay ışın düğmesi");
  await s.tus("j");
  t.esit(await s.calistir(() => cizim.arac), "yatay-isin", "J yatay ışını seçer");
  const x = Math.round(g.x + g.w * 0.5), y = Math.round(g.y + g.h * 0.4);
  await s.tikla(x, y);
  await s.kare(2);
  let l = await cizimListesi(s);
  t.esit([l.length, l[0]?.tur, l[0]?.n.length], [1, "yatay-isin", 1], "tek tıkla bir ışın konur");
  const isabet = (dx) => s.calistir((dx) => {
    const c = cizimler()[0], xx = xHesapla(c.n[0].t), yy = yHesapla(c.n[0].p);
    return cizim.turler["yatay-isin"].isabet(c, xx + dx, yy);
  }, dx);
  t.esit([await isabet(-40), await isabet(0), await isabet(200)], [null, "govde", "govde"], "ışın başlangıcın solunda yok, sağında var");
  t.esit(await s.calistir(() => { const c = cizimler()[0], e = cizim.turler["yatay-isin"].eksen(c); return e.p === c.n[0].p; }), true, "fiyat eksende etiketlenir");
  t.esit(await s.calistir(() => cizim.turler["yatay-isin"].tutamaklar(cizimler()[0]).map((h) => [h.ti, h.pi])), [[0, 0]], "başlangıç tutamağı zaman ve fiyatı taşır");
  await s.tus("Escape");

  // ─── Grafik ayarları ───────────────────────────────────────────────────────
  // Çizimin üstünde sağ tık: silinir, pencere açılmaz.
  const yer = await s.calistir(() => { const r = document.querySelector("#grafik").getBoundingClientRect(), c = cizimler()[0];
    return { x: Math.round(r.left + xHesapla(c.n[0].t) + 60), y: Math.round(r.top + yHesapla(c.n[0].p)) }; });
  await s.sagTikla(yer.x, yer.y);
  await s.kare(2);
  t.esit([(await cizimListesi(s)).length, await s.calistir(() => !!document.querySelector(".ga-pencere"))], [0, false], "çizimin üstünde sağ tık siler, pencere açılmaz");
  await s.sagTikla(x, Math.round(g.y + g.h * 0.7));
  await s.kare(2);
  t.esit(await s.calistir(() => !!document.querySelector(".sag-menu-kutu")), true, "boş yerde sağ tık menü açar");
  await s.calistir(() => document.querySelector('[data-sag-menu="gorunum"]')?.scrollIntoView({ block: "nearest" }));
  await s.kare(1);
  await s.ogeyeTikla('[data-sag-menu="gorunum"]');
  await s.kare(2);
  t.esit(await s.calistir(() => document.querySelector(".ga-pencere #ga-baslik")?.textContent),
    "Görünüm ayarları", "sağ tık menüsünden görünüm ayarları açılır");
  await s.tus("Escape");
  t.esit(s.hatalar, [], "sayfada hata yok");
};
