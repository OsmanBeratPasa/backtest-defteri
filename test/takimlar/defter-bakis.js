"use strict";

// Defter'in görünüşü: ~300 örnek işlemle koyu ve açık temada ekran görüntüleri (gözle bakmak için).
// "Bütün takımlar"a girmez; elle çalıştırılır:
//   node test/kos.js test/takimlar/defter-bakis.js
// Çıktı: test/cikti/defter-<tema>-<sahne>.png. Örnek veri yalnızca test tarayıcısının boş deposuna yazılır.
const { DEPO, depoYaz } = require("./_yardimci");
const { ornekDefter } = require("./defter-ornek");

module.exports = async (t) => {
  const { defter, cizimler } = ornekDefter(300);
  const W = 1366, H = 768;
  for (const koyu of [true, false]) {
    const tema = koyu ? "koyu" : "acik";
    const s = await t.sayfa("index.html", { genislik: W, yukseklik: H });
    await s.tema(koyu);
    // Boş durum.
    await s.yenile();
    await s.kare(2);
    await s.ekranGoruntusu(t.cikti(`defter-${tema}-bos.png`));
    await depoYaz(s, { [DEPO.defter]: defter, [DEPO.cizim]: cizimler, "backtest-defter-ayar": { sonYedek: Date.now() - 9 * 86400000 } });
    await s.yenile();
    await s.kare(3);
    const tasma = () => s.calistir(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight, iw: innerWidth, ih: innerHeight }));
    const goruntu = async (ad) => {
      await s.kare(3);
      const o = await tasma();
      t.dogru(o.w <= o.iw && o.h <= o.ih, `${tema} ${ad}: sayfa taşmıyor (${JSON.stringify(o)})`);
      await s.ekranGoruntusu(t.cikti(`defter-${tema}-${ad}.png`));
    };
    await goruntu("islemler");
    // Ayrıntı paneli: üçüncü satır.
    const satir = await s.kutu(".df-t-satir:nth-child(3)");
    await s.tikla(satir.x + 300, satir.oy);
    await goruntu("ayrinti");
    // Toplu işlem: iki satır işaretli.
    await s.ogeyeTikla(".df-t-satir:nth-child(5) .k-sec input");
    await s.ogeyeTikla(".df-t-satir:nth-child(6) .k-sec input");
    await goruntu("toplu");
    await s.ogeyeTikla("[data-birak]");
    // Süzgeç: bir strateji ve Long.
    await s.ogeyeTikla('.df-sec[data-alan="strateji"][data-deger="s-spring"]');
    await s.ogeyeTikla('.df-sec[data-alan="yon"][data-deger="long"]');
    await goruntu("suzgec");
    await s.ogeyeTikla("[data-temizle]");
    await s.ogeyeTikla('[data-sekme="stratejiler"]');
    await goruntu("stratejiler");
    await s.ogeyeTikla('[data-strateji="s-spring"]');
    await goruntu("strateji-panel");
    await s.ogeyeTikla("#panel [data-kapat]");
    await s.ogeyeTikla('[data-sekme="cozumleme"]');
    await goruntu("cozumleme");
    await s.calistir(() => { const k = document.querySelector("#bolum-cozumleme"); k.scrollTop = document.querySelector(".df-isi-kap").getBoundingClientRect().top - k.getBoundingClientRect().top + k.scrollTop - 60; });
    await goruntu("cozumleme-isi");
    await s.calistir(() => { document.querySelector("#bolum-cozumleme").scrollTop = 1e6; });
    await goruntu("cozumleme-alt");
    await s.ogeyeTikla("#islem-ekle");
    await goruntu("form");
    await s.ogeyeTikla('[data-sekme="islemler"]');
    t.esit(s.hatalar, [], `${tema}: sayfada hata yok`);
    await s.kapat();
  }
};
module.exports.zamanAsimi = 240000;
