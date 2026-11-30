"use strict";

// Tur 18: yatay ışın aracı (js/cizim/araclar/yatay-isin.js) ve grafik özelleştirme (js/grafik-ayar.js).
const { DEPO, replayKonumu, ac, yenile, depoOku, cizimListesi } = require("./_yardimci");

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
  t.esit(await s.calistir(() => [...document.querySelectorAll(".ga-pencere [data-ga]")].map((e) => e.dataset.ga)),
    ["zemin", "izgaraGoster", "izgara", "yukari", "asagi", "sifirla"], "boş yerde sağ tık: arka plan, ızgara, mum renkleri, sıfırla");

  const secenek = () => s.calistir(() => { const o = grafik.options(); return { zemin: o.layout.background.color, izgara: o.grid.vertLines.color, yukari: mumSerisi.options().upColor }; });
  const once = await secenek();
  await s.calistir(() => gaOzelYaz({ zemin: "#102030", yukari: "#00ff00" }));
  await s.kare(2);
  let o = await secenek();
  t.esit([o.zemin, o.yukari], ["#102030", "#00ff00"], "arka plan ve mum rengi anında uygulanır");
  t.esit(await s.calistir(() => hacimSerisi.data().at(-1).color.startsWith("rgba(")), true, "hacim çubukları yeniden boyanır");
  await s.calistir(() => gaOzelYaz({ izgaraGizli: true }));
  t.esit((await secenek()).izgara, "rgba(0,0,0,0)", "ızgara gizlenir");

  // Yenileme: kalır; tema başına saklanır.
  await yenile(s);
  o = await secenek();
  t.esit([o.zemin, o.yukari, o.izgara], ["#102030", "#00ff00", "rgba(0,0,0,0)"], "yenilemede özelleştirme kalır");
  const tema = await s.calistir(() => etkinTema());
  t.esit(Object.keys((await depoOku(s, DEPO.ayar)).grafikRenk), [tema], "o anki tema için saklanır");

  // Varsayılana dön.
  await s.sagTikla(x, Math.round(g.y + g.h * 0.7));
  await s.kare(2);
  await s.ogeyeTikla('.ga-pencere [data-ga="sifirla"]');
  await s.kare(2);
  t.esit(await secenek(), once, "varsayılana dön Masa renklerine döner");
  t.esit((await depoOku(s, DEPO.ayar)).grafikRenk, undefined, "ayarda alan kalmaz");
};
