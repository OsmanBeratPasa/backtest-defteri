"use strict";
// Görünüm denetimi. Takım değildir; elle çalıştırılır:
//
//   node test/kos.js test/olcum/bakis.js
//
// Tur 5'te eklenen parçaların sahnelerini açık ve koyu temada test/cikti/bakis-<tema>-<sahne>.png olarak yazar:
// seçili kutu + çubuk, renk seçici, Fibonacci + ayar penceresi, polyline, sabit aralık hacim profili (+ penceresi),
// Göstergeler menüsü, hacim profili göstergesi, Long (hazır, bekleyen emir, açık işlem) + işlem kartı, dar ekran.
// Görüntülere gözle bakılır: üst üste binen, taşan, kontrastı düşük, hizasız bir şey var mı. Bir şey sınamaz
// (yalnızca "sayfada hata yok"); bayt bayt karşılaştırma için gorunus.js + karsilastir.js.
const { DEPO, SAAT, replayKonumu, ac, nokta } = require("../takimlar/_yardimci");

module.exports = async (t) => {
  const S = 14400, T = (k) => SAAT - k * S;
  const CIZIMLER = { BTCUSDT: [
    { id: "k1", tur: "kutu", n: [{ t: T(100), p: 44500 }, { t: T(85), p: 43500 }], stil: { metin: "Talep bölgesi" } },
    { id: "f1", tur: "fib", n: [{ t: T(62), p: 42000 }, { t: T(47), p: 44800 }] },
    { id: "p1", tur: "polyline", n: [{ t: T(140), p: 43000 }, { t: T(130), p: 42000 }, { t: T(120), p: 43000 }], kapali: true },
    { id: "p2", tur: "polyline", n: [{ t: T(118), p: 41300 }, { t: T(108), p: 40600 }, { t: T(98), p: 41700 }, { t: T(90), p: 41000 }] },
    { id: "h1", tur: "hacim-araligi", sure: S, n: [{ t: T(40), p: 44000 }, { t: T(22), p: 43000 }] },
  ] };
  const s = await ac(t, { [DEPO.konum]: replayKonumu(), [DEPO.cizim]: CIZIMLER });
  const g = await s.kutu("#grafik");
  const i0 = await s.calistir(() => durum.i);
  const bos = () => s.fare("mouseMoved", 5, 5);
  const bildirimBitsin = () => s.bekleKosul(() => !document.querySelector("#toast").children.length, { ad: "bildirim bitsin", sure: 9000 });
  const K = (alan) => `#cizim-cubugu [data-stil-alan="${alan}"]`;

  for (const koyu of [false, true]) {
    const tema = koyu ? "koyu" : "acik";
    const cek = async (ad, bildirimle = false) => {
      if (!bildirimle) await bildirimBitsin();
      await s.bekle(250);
      await s.kare(3);
      await s.ekranGoruntusu(t.cikti(`bakis-${tema}-${ad}.png`));
    };
    const cizimeTikla = async (geri, p, cift = false) => {
      const n = await nokta(s, i0 - geri, p);
      await (cift ? s.ciftTikla(n.x, n.y) : s.tikla(n.x, n.y));
      await bos();
    };
    await s.tema(koyu);
    await s.kare(4);

    // Seçili kutu + çubuk; renk seçici ve dolgu seçici açık.
    await cizimeTikla(92, 44000);
    await cek("1-kutu");
    await s.ogeyeTikla(K("renk")); await bos();
    await cek("2-renk-secici");
    await s.tus("Escape");
    await s.ogeyeTikla(K("dolgu")); await bos();
    await cek("2-dolgu-secici");
    await s.tus("Escape");
    await s.ogeyeTikla('#cizim-cubugu [data-stil="sablon"]'); await bos();
    await cek("2-sablon-menu");
    await s.tus("Escape"); await s.tus("Escape");

    // Fibonacci: seçili; ayar penceresi (çift tık).
    await cizimeTikla(55, 43400);
    await cek("3-fib");
    await s.ogeyeTikla('#cizim-cubugu [data-cubuk="ayar"]'); await bos();
    await s.calistir(() => document.activeElement?.blur());
    await cek("3-fib-pencere");
    await s.tus("Escape"); await s.tus("Escape");

    // Polyline: kapalı (dolgulu) ve açık.
    await cizimeTikla(130, 42600);
    await cek("4-polyline-kapali");
    await s.tus("Escape");
    await cizimeTikla(108, 40600);
    await cek("4-polyline-acik");
    await s.tus("Escape");

    // Sabit aralık hacim profili: seçili; ayar penceresi.
    const h = await s.calistir(() => { const c = cizimler().find((x) => x.id === "h1"), k = haKutu(c), r = document.querySelector("#grafik").getBoundingClientRect(); return { x: r.left + (k.sol + k.sag) / 2, y: r.top + (k.ust + k.alt) / 2 }; });
    await s.tikla(h.x, h.y); await bos();
    await cek("5-hacim-araligi");
    await s.ciftTikla(h.x, h.y); await bos();
    await cek("5-hacim-araligi-pencere");
    await s.tus("Escape"); await s.tus("Escape");

    // Göstergeler menüsü; hacim profili göstergesi açık.
    await s.ogeyeTikla("#gostergeler"); await bos();
    await cek("6-gosterge-menu");
    await s.ogeyeTikla("#hacim-profili-ac"); await bos();
    await s.bekle(600);
    await cek("6-gosterge-menu-hacim-acik");
    await s.tus("Escape");
    await cek("7-hacim-profili");

    // Long: hazır (piyasa emri) → bekleyen emir (giriş aşağı taşınır) → iptal; yeni Long → açık işlem.
    await s.tus("l");
    await s.tikla(g.x + g.w * 0.55, g.y + g.h * 0.62); await bos();
    await cek("8-long-hazir", true);
    const giris = await s.calistir(() => { const c = cizimler().find((x) => x.tur === "long" && x.durum === "acik"), r = document.querySelector("#grafik").getBoundingClientRect();
      return { x: r.left + (xHesapla(c.n[0].t) + xHesapla(c.n[1].t)) / 2, y: r.top + yHesapla(c.n[0].p) }; });
    await s.surukle(giris.x, giris.y, giris.x, giris.y + 45); await bos();
    await cek("8-long-bekleyen");
    await s.boyut(900, 700); await s.kare(4);
    await cek("8-long-bekleyen-dar");
    await s.boyut(1400, 900); await s.kare(4);
    await s.tus("Delete");
    await s.kare(3);
    await s.tus("l");
    await s.tikla(g.x + g.w * 0.55, g.y + g.h * 0.62); await bos();
    await s.tus("ArrowRight"); await bos();
    await cek("9-long-acik", true);
    await cek("9-long-acik-bildirimsiz");
    // Sonraki tema için temizlik: işlem iptal (deftere yazılmaz), gösterge kapalı, replay başa.
    await s.tus("Delete");
    await s.kare(3);
    await s.tus("Escape");
    await s.ogeyeTikla("#gostergeler");
    await s.ogeyeTikla("#hacim-profili-ac");
    await s.tus("Escape");
    await s.calistir(() => { for (const c of cizimler().filter((x) => x.tur === "long")) cizimler().splice(cizimler().indexOf(c), 1); cizimKaydet(); yenidenCiz(); });
  }
  await s.tema(false);
  t.esit(s.hatalar, [], "sayfada hata yok");
};
module.exports.zamanAsimi = 300000;
