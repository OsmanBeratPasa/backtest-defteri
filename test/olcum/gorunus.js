"use strict";
// Görünüş karşılaştırması. Takım değildir; elle çalıştırılır. 28 belirli sahnenin (çizimler, seçili çizim çubuğu,
// menüler, Fibonacci ayar paneli (varsayılan stil ve çizimin kendi ayarı), yapım önizlemeleri, Emir bölümü, sağ sütun
// kapalı, koyu tema, dar ekran, zaman dilimleri) ekran görüntüsünü
// GORUNUS_KLASOR klasörüne yazar. Görünüşü değiştirmemesi gereken bir işten (ör. dosyalara bölme) ÖNCE ve SONRA
// çalıştırılır; iki klasör karsilastir.js ile karşılaştırılır. Aynı kodda iki koşu bayt bayt aynı görüntü verir.
//
//   GORUNUS_KLASOR=test/cikti/once  node test/kos.js test/olcum/gorunus.js
//   GORUNUS_KLASOR=test/cikti/sonra node test/kos.js test/olcum/gorunus.js
//   node test/olcum/karsilastir.js test/cikti/once test/cikti/sonra
const path = require("node:path");
const { PENCERE, DEPO, SAAT, ac, yenile, depoYaz, nokta } = require("../takimlar/_yardimci");

module.exports = async (t) => {
  const klasor = process.env.GORUNUS_KLASOR && path.resolve(process.env.GORUNUS_KLASOR);
  if (!klasor) throw new Error("GORUNUS_KLASOR yok");
  const S = 14400, T = (k) => SAAT - k * S;
  const FIB = { seviyeler: [
      { d: 0, renk: "#787b86", acik: true }, { d: 0.236, renk: "#f23645", acik: true }, { d: 0.5, renk: "#4caf50", acik: false },
      { d: 0.618, renk: "#112233", acik: true }, { d: 0.705, renk: "#00bcd4", acik: true }, { d: 1, renk: "#787b86", acik: true }, { d: 1.272, renk: "#e91e63", acik: true } ],
    fiyat: true, dolgu: true, uzat: false, ters: false };
  const CIZIMLER = { BTCUSDT: [
      { id: "y1", tur: "yatay", n: [{ t: T(70), p: 45250.5 }] },
      { id: "p1", tur: "polyline", n: [{ t: T(140), p: 43000 }, { t: T(130), p: 42000 }, { t: T(120), p: 43000 }], kapali: true },
      { id: "p2", tur: "polyline", n: [{ t: T(112), p: 42500 }, { t: T(104), p: 41800 }, { t: T(98), p: 42900 }] },
      { id: "k1", tur: "kutu", n: [{ t: T(100), p: 44500 }, { t: T(85), p: 43500 }] },
      { id: "f1", tur: "fib", n: [{ t: T(60), p: 42000 }, { t: T(45), p: 44800 }] },
      { id: "a1", tur: "avwap", n: [{ t: T(30), p: 43900 }] },
      { id: "l1", tur: "long", durum: "kapali", kilit: true, kilitli: true, zd: "4h", stratejiId: "s1", girisMumu: T(26),
        n: [{ t: T(25), p: 43800 }, { t: T(15), p: 45000 }, { t: T(15), p: 43200 }], cikis: 45000, cikisT: T(18), neden: "hedef", islemId: "eski1" },
      { id: "s2", tur: "short", durum: "acik", kilit: false, zd: "4h", stratejiId: "s1", girisMumu: T(1), not: "eski not",
        n: [{ t: T(0), p: 46100 }, { t: T(-12), p: 44900 }, { t: T(-12), p: 46700 }] },
  ] };
  const DEFTER = { stratejiler: [{ id: "s1", ad: "Kırılım", kart: "H3" }], islemler: [{ id: "eski1", olusturma: 1704000000000, stratejiId: "s1", parite: "BTCUSDT", zd: "4h", tarih: "2024-01-05", yon: "long", giris: 43800, stop: 43200, hedef: 45000, cikis: 45000, link: "", not: "Replay · hedef" }] };
  const depo = {
    [DEPO.ayar]: { vwap: true, rvwap: true, capa: { "4h": "hafta" }, rvwapPencere: "7", fib: FIB, stratejiId: "s1", kartKucuk: false },
    [DEPO.cizim]: CIZIMLER, [DEPO.defter]: DEFTER,
    [DEPO.oturum]: { islemler: [{ id: "eski1", yon: "long", giris: 43800, stop: 43200, hedef: 45000, cikis: 45000 }] },
    [DEPO.konum]: { parite: "BTCUSDT", zd: "4h", replay: true, saat: SAAT },
  };
  const s = await ac(t, depo);
  const g = await s.kutu("#grafik");
  const i0 = await s.calistir(() => durum.i);
  const bos = async () => { await s.fare("mouseMoved", 5, 5); };
  // Kısa mesajlar alt şeritte (Masa); görüntü kararlı olsun diye kalkması beklenir.
  const bildirimBitsin = async () => { await s.bekleKosul(() => document.querySelector("#serit-mesaj").hidden, { ad: "mesaj bitsin", sure: 9000 }); };
  let sira = 0;
  const cek = async (ad, bekle = 250) => {
    await bildirimBitsin();
    await s.bekle(bekle);
    await s.kare(3);
    await s.ekranGoruntusu(path.join(klasor, `${String(++sira).padStart(2, "0")}-${ad}.png`));
  };
  await s.tema(false);
  await bos();
  await cek("replay-acik");
  // Seçili kutu, Fibonacci, polyline, pozisyonlar
  let p = await nokta(s, i0 - 92, 44000);
  await s.tikla(p.x, p.y); await bos();
  await cek("secili-kutu");
  p = await nokta(s, i0 - 52, 43400);
  await s.tikla(p.x, p.y); await bos();
  await cek("secili-fib");
  p = await nokta(s, i0 - 125, 42500);
  await s.tikla(p.x, p.y); await bos();
  await cek("secili-polyline");
  p = await nokta(s, i0 + 5, 46300);
  await s.tikla(p.x, p.y); await bos();
  await cek("secili-acik-pozisyon");
  p = await nokta(s, i0 - 20, 44000);
  await s.tikla(p.x, p.y); await bos();
  await cek("secili-kapali-pozisyon");
  p = await nokta(s, i0 - 70, 45250.5);
  await s.tikla(p.x - 200, p.y);
  await cek("secili-yatay-uzerinde");
  await s.tus("Escape"); await bos();
  // Menüler
  await s.ogeyeTikla("#gostergeler"); await bos();
  await cek("gosterge-menu", 500);
  await s.tus("Escape");
  await s.ogeyeTikla('[popovertarget="yardim"]'); await bos();
  await cek("yardim", 500);
  await s.tus("Escape");
  await s.ogeyeTikla("#tarih-ac"); await bos();
  await cek("tarih-menu", 500);
  await s.tus("Escape");
  // Fibonacci ayar penceresi (sekmeli pencere, js/cizim/araclar/fib.js). Araç düğmesine çift tık: yeni çizimlerin
  // varsayılan stili. Çizime çift tık: o çizimin kendi ayarı.
  const k = await s.kutu('#araclar [data-arac="fib"]');
  await s.ciftTikla(k.ox, k.oy); await bos();
  await s.calistir(() => document.activeElement.blur());
  await cek("fib-ayar", 700);
  await s.tus("Escape"); await s.tus("Escape");
  p = await nokta(s, i0 - 52, 43400);
  await s.ciftTikla(p.x, p.y); await bos();
  await s.calistir(() => document.activeElement.blur());
  await cek("fib-ayar-cizim", 700);
  await s.tus("Escape"); await s.tus("Escape");
  // Araç seçili + ipucu
  await s.tus("k");
  const kp = await s.kutu('#araclar [data-arac="polyline"]');
  await s.fare("mouseMoved", kp.ox, kp.oy);
  await cek("arac-secili-ipucu");
  // Kutu yapım önizlemesi
  await s.tikla(g.x + 300, g.y + 200);
  await s.fare("mouseMoved", g.x + 420, g.y + 300);
  await cek("kutu-yapim");
  await s.tus("Escape");
  // Polyline yapım önizlemesi (kapanacak)
  await s.tus("p");
  await s.tikla(g.x + 300, g.y + 500); await s.tikla(g.x + 380, g.y + 560); await s.tikla(g.x + 460, g.y + 500);
  await s.fare("mouseMoved", g.x + 520, g.y + 540);
  await cek("polyline-yapim");
  await s.fare("mouseMoved", g.x + 301, g.y + 501);
  await cek("polyline-kapanis-onizleme");
  await s.tus("Escape");
  await s.tus("Delete");
  // Sağ sütun kapalı: emir şeritte kısa özet
  await s.ogeyeTikla("#sag-dugme"); await bos();
  await cek("sag-kapali");
  await s.ogeyeTikla("#sag-dugme");
  // İlerle: kilit
  await s.tus("ArrowRight"); await bos();
  await cek("kilitli-islem");
  // Koyu tema
  await s.tema(true); await s.bekle(100); await bos();
  await cek("koyu");
  await s.ogeyeTikla("#gostergeler"); await bos();
  await cek("koyu-gosterge-menu", 500);
  await s.tus("Escape");
  p = await nokta(s, i0 - 92, 44000);
  await s.tikla(p.x, p.y); await bos();
  await cek("koyu-secili-kutu");
  await s.tus("Escape");
  await s.tema(false); await s.bekle(100);
  // Dar ekran
  await s.boyut(820, 700); await s.bekle(200); await bos();
  await cek("dar");
  await s.boyut(PENCERE.genislik, PENCERE.yukseklik); await s.bekle(200);
  // Açık işlem engeli (bildirim bitince) ve zaman dilimleri
  await depoYaz(s, { [DEPO.cizim]: { BTCUSDT: CIZIMLER.BTCUSDT.filter((c) => c.id !== "s2") } });
  await yenile(s);
  for (const zd of ["1h", "1D", "15m", "4h"]) {
    await s.ogeyeTikla(`#zd-secici input[value="${zd}"]`);
    await s.bekleKosul((z) => durum.zd === z && !!durum.mumlar && window.VERI["BTCUSDT_" + z] === durum.mumlar, { ad: zd, sure: 20000 }, zd);
    await s.calistir(() => document.activeElement.blur()); await bos();
    await cek(`zd-${zd}`);
  }
  await s.tus("r");
  await s.fare("mouseMoved", g.x + 700, g.y + 300);
  await cek("baslangic-secimi", 300);
  await s.tus("Escape");
  await s.ogeyeTikla("#replay-bitir");
  await s.bekleKosul(() => !durum.replay, { ad: "bitir" }); await bos();
  await cek("replay-kapali");
  t.esit(s.hatalar, [], "sayfada hata yok");
  t.bilgi(`${sira} görüntü: ${klasor}`);
};
module.exports.zamanAsimi = 300000;
