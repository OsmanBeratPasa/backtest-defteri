"use strict";

// Duman testi: sayfa açılıyor mu, veri geliyor mu, replay bir mum ilerliyor mu, sayfada hata var mı.
// Koşucunun kendisini de sınar (fare, klavye, sayfada kod çalıştırma, tarayıcısız betik).
module.exports = async (t) => {
  const s = await t.sayfa("replay.html");
  await s.bekleKosul(() => !!durum.mumlar, { ad: "veri yüklendi" });
  await s.kare();

  t.dogru(await s.calistir(() => durum.mumlar.length > 1000), "mumlar yüklendi");
  t.esit(await s.calistir(() => durum.replay), false, "sayfa replay kapalı açılır");
  t.dogru(await s.calistir(() => durum.i === durum.mumlar.length - 1), "replay kapalıyken son mum açık");

  // Replay'i klavyeden başlat (R), grafiğin ortasındaki mumu tıkla, → ile bir mum aç.
  const g = await s.kutu("#grafik");
  await s.tus("r");
  t.esit(await s.calistir(() => durum.secim), true, "R başlangıç seçimini açar");
  await s.tikla(g.x + g.w * 0.5, g.y + g.h * 0.4);
  await s.kare();
  t.esit(await s.calistir(() => durum.replay), true, "tıklanan mumda replay başlar");
  const once = await s.calistir(() => durum.i);
  t.dogru(await s.calistir(() => durum.bitis <= durum.i), "grafiğe verilen son mum açılmış son mumu geçmez");
  await s.tus("ArrowRight");
  t.esit(await s.calistir(() => durum.i), once + 1, "→ bir mum açar");

  // Sayfa yenilenince replay kaldığı yerden sürer (tarayıcı deposu takım içinde korunur).
  await s.yenile();
  await s.bekleKosul(() => !!durum.mumlar, { ad: "yenilemeden sonra veri" });
  t.esit(await s.calistir(() => [durum.replay, durum.i]), [true, once + 1], "yenilemeden sonra replay aynı mumda");

  t.esit(s.hatalar, [], "sayfada hata yok");

  // Tarayıcısız: ortak.js'teki R hesabı (plandaki örnek: 67 250 / 66 100 / 69 550 → brüt +2R).
  const b = t.betik("test/takimlar/_sahte-dom.js", "ortak.js");
  const h = b.calistir(() => hesapla({ yon: "long", giris: 67250, stop: 66100, hedef: 69550, cikis: 69550 }));
  t.yakin(h.brut, 2, 1e-9, "brüt R");
  t.yakin(h.net, 2 - (0.01 * 67250) / 1150, 1e-9, "net R = brüt − %1 maliyet");
};
