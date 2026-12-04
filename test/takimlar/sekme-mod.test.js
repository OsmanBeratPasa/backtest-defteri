"use strict";

// Sekme başına mod (Tur 33, js/sekme.js): Osman "Ana canlı, backtest sekmesi replay; ikisini ayır" dedi.
// Her sekme kendi modunu tutar: canlı mı replay mi, replay saati, zaman dilimi, replay oturumu. Sekmeden çıkarken
// kaydedilir, girerken uygulanır; kaydı olmayan sekme grafiği olduğu gibi devralır; yenilemede kalır; kapatılınca silinir.
const { DEPO, SAAT, ac, yenile, depoOku } = require("./_yardimci");

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: { parite: "BTCUSDT", zd: "1h", replay: false } });
  const durumu = () => s.calistir(() => ({
    aktif: sekmeKaydi().aktif, replay: durum.replay, zd: durum.zd, sonda: durum.i === durum.mumlar.length - 1,
    saat: durum.replay ? replaySaati() : null, islem: oturum.islemler.length,
  }));
  const bekle = (ad, f, ...a) => s.bekleKosul(f, { ad, sure: 20000 }, ...a).then(() => s.kare(3));

  let d = await durumu();
  t.esit([d.replay, d.zd, d.sonda], [false, "1h", true], "açılış: Ana canlı (replay kapalı, son mumda)");

  // ─── Yeni sekme grafiği olduğu gibi devralır ───────────────────────────────
  await s.ogeyeTikla("#sekmeler [data-sekme-ekle]");
  await s.kare(3);
  d = await durumu();
  const bt = d.aktif;
  t.dogru(bt !== "ana" && !d.replay && d.zd === "1h", "yeni sekme kaydı yok: Ana'nın canlı hâlini devralır");

  // Backtest sekmesinde replay başlar, 4h'e geçilir, oturuma bir işlem düşer.
  await s.calistir((saat) => { durum.replay = true; return yukleVeKonumla("BTCUSDT", "4h", saat); }, SAAT);
  await bekle("4h replay", () => durum.zd === "4h" && durum.replay);
  await s.calistir(() => { oturumaEkle({ id: "o1", yon: "long", giris: 100, stop: 90, hedef: 120, cikis: 120, neden: "hedef" }); });
  d = await durumu();
  t.esit([d.replay, d.zd, d.saat, d.islem], [true, "4h", SAAT, 1], "backtest sekmesi: 4h replay, oturumda 1 işlem");

  // ─── Ana'ya dönüş: canlı, 1h, oturum yok ───────────────────────────────────
  await s.ogeyeTikla('#sekmeler [data-sekme="ana"]');
  await bekle("Ana canlı", () => !durum.replay && durum.zd === "1h");
  d = await durumu();
  t.esit([d.aktif, d.replay, d.zd, d.sonda, d.islem], ["ana", false, "1h", true, 0], "Ana'ya geçince canlı (1h, son mum), backtest oturumu görünmez");
  t.dogru(await s.calistir(() => !document.querySelector("#replay-sec").classList.contains("aktif")), "Replay düğmesi Ana'da sönük");

  // ─── Backtest sekmesine dönüş: kaldığı yer ─────────────────────────────────
  await s.ogeyeTikla(`#sekmeler [data-sekme="${bt}"]`);
  await bekle("backtest replay", () => durum.replay && durum.zd === "4h");
  d = await durumu();
  t.esit([d.aktif, d.replay, d.zd, d.saat, d.islem], [bt, true, "4h", SAAT, 1], "backtest sekmesi kendi replay saatine, zaman dilimine ve oturumuna döner");

  // Replay'de ilerleyip Ana'ya gidip dönünce yeni saat korunur.
  await s.calistir(() => { mumAc(); mumAc(); durumYaz(); });
  const ileri = await s.calistir(() => replaySaati());
  t.esit(ileri, SAAT + 2 * 14400, "iki mum ilerlendi");
  await s.ogeyeTikla('#sekmeler [data-sekme="ana"]');
  await bekle("Ana canlı 2", () => !durum.replay);
  await s.ogeyeTikla(`#sekmeler [data-sekme="${bt}"]`);
  await bekle("backtest replay 2", () => durum.replay);
  t.esit((await durumu()).saat, ileri, "sekmeler arası gidip gelince replay ilerlemesi kaybolmaz");

  // ─── Yenileme: etkin sekme ve modu kalır; Ana'nın modu da kayıtlı ─────────
  await yenile(s);
  await bekle("yenilendi", () => durum.replay && durum.zd === "4h");
  d = await durumu();
  t.esit([d.aktif, d.replay, d.saat], [bt, true, ileri], "yenilemede backtest sekmesi replay'de, aynı saatte");
  const kayit = (await depoOku(s, DEPO.ayar))?.sekmeModu || {};
  t.esit(kayit["BTCUSDT~ana"], { replay: false, zd: "1h" }, "Ana'nın modu ayarda: canlı, 1h");
  await s.ogeyeTikla('#sekmeler [data-sekme="ana"]');
  await bekle("Ana canlı 3", () => !durum.replay && durum.zd === "1h");
  t.dogru((await durumu()).sonda, "yenilemeden sonra da Ana canlı");

  // ─── Açık işlem varken sekme değişmez (mod da değişmez) ────────────────────
  await s.ogeyeTikla(`#sekmeler [data-sekme="${bt}"]`);
  await bekle("backtest replay 3", () => durum.replay);
  await s.calistir(() => { const m = durum.mumlar[durum.i]; cizimler().push({ id: "l1", tur: "long", durum: "acik", n: [{ t: m[0], p: m[4] }, { t: m[0], p: m[4] * 1.01 }, { t: m[0], p: m[4] * 0.99 }] }); });
  t.esit(await s.calistir(() => [sekmeGec("ana"), durum.replay]), [false, true], "açık işlem varken sekme ve mod değişmez");
  await s.calistir(() => { cizimListesiYaz(cizimler().filter((c) => c.id !== "l1")); cizimKaydet(); });

  // ─── Sekme kapatılınca modu silinir, Ana'nın modu uygulanır ────────────────
  await s.calistir((id) => sekmeKapat(id), bt);
  await bekle("kapatınca Ana", () => !durum.replay && durum.zd === "1h");
  d = await durumu();
  t.esit([d.aktif, d.replay, d.sonda], ["ana", false, true], "etkin backtest sekmesi kapatılınca Ana'ya, canlıya geçer");
  t.esit(Object.keys((await depoOku(s, DEPO.ayar))?.sekmeModu || {}), ["BTCUSDT~ana"], "kapatılan sekmenin modu ayardan silinir");

  t.esit(s.hatalar, [], "sayfada hata yok");
};
