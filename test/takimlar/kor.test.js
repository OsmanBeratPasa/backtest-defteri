"use strict";

// Kör başlangıç (Tur 15, js/kor.js): rastgele başlangıç, seans boyunca tarihin gizlenmesi, eski çizimlerin gizlenmesi,
// yenilemede seansın sürmesi, bitince gerçek aralığın Olaylar'a yazılması, kör seansta kapanan işlemin defter işareti.
const { DEPO, ac, yenile, depoYaz, depoOku, gorunur, metin, nokta } = require("./_yardimci");

const KOR = "backtest-replay-kor";
const TARIH = /\d{2}\.\d{2}(\.\d{4})?|\b(19|20)\d{2}\b/; // 12.03 / 12.03.2021 / 2021

module.exports = async (t) => {
  // Önceki bir oturumdan kalmış bir çizim: kör seansta görünmemeli.
  const eski = { id: "eski-yatay", tur: "yatay", n: [{ t: Date.UTC(2022, 0, 1) / 1000, p: 40000 }] };
  const s = await ac(t, { [DEPO.cizim]: { BTCUSDT: [eski] } });
  const g = await s.kutu("#grafik");
  const gizliMi = (id) => s.calistir((id) => cizimGizliMi(cizimler().find((c) => c.id === id)), id);
  const eksen = () => s.calistir(() => {
    const o = grafik.options(), t = durum.mumlar[durum.i][0];
    return { tik: [0, 1, 2, 3].map((tur) => o.timeScale.tickMarkFormatter(t, tur, "tr-TR")), imlec: o.localization.timeFormatter(t) };
  });

  t.esit(await s.calistir(() => [korAcik(), !!document.querySelector("#kor-dugme"), document.body.classList.contains("kor")]), [false, true, false],
    "açılış: kör kapalı, düğme üst araçlarda");
  t.esit(await gizliMi("eski-yatay"), false, "kör kapalıyken eski çizim görünür");
  let e = await eksen();
  t.esit([e.tik[0], e.tik[1], e.tik[3]], [null, null, null], "kör kapalıyken yıl, ay, saat kütüphanenin kendi biçiminde");
  t.dogru(/^(Paz|Pzt|Sal|Çar|Per|Cum|Cmt) \d{1,2}$/.test(e.tik[2]), `kör kapalıyken gün içi eksende gün adı + ayın günü (${e.tik[2]})`);
  t.dogru(/^(Paz|Pzt|Sal|Çar|Per|Cum|Cmt) \d{1,2} (Oca|Şub|Mar|Nis|May|Haz|Tem|Ağu|Eyl|Eki|Kas|Ara) \d{4} \d{2}:\d{2}$/.test(e.imlec), `kör kapalıyken imleç etiketi gün + tarih + saat (${e.imlec})`);

  // ─── Başlatma: rastgele mum, aralığın içinde ──────────────────────────────
  await s.calistir(() => { korDurum.rastgele = () => 0.5; });
  await s.ogeyeTikla("#kor-dugme");
  await s.kare(3);
  const bas = await s.calistir(() => ({ i: durum.i, n: durum.mumlar.length, replay: durum.replay, aktif: korAcik(), basT: korDurum.basT,
    ob: oturum.baslangic, son: sonAcilabilir(), t: durum.mumlar[durum.i][0] }));
  const lo = 300, hi = bas.son - 300;
  t.esit([bas.replay, bas.aktif], [true, true], "kör düğmesi replay'i başlatır, seans açık");
  t.esit(bas.i, lo + Math.floor(0.5 * (hi - lo + 1)), "başlangıç rastgele sayının seçtiği mum");
  t.esit(bas.basT, bas.ob, "seansın başlangıcı = oturumun başlangıcı");
  await s.calistir(() => { korDurum.rastgele = () => 0; });
  await s.ogeyeTikla("#kor-dugme"); // açıkken düğme = bitir (onay kutusu kabul edilir)
  await s.kare(3);
  t.esit(await s.calistir(() => [korAcik(), durum.replay]), [false, true], "açık seansta düğme seansı bitirir, replay sürer");
  t.dogru(await s.calistir(() => olaylar.liste[0]?.baslik === "Kör seans bitti" && /→/.test(olaylar.liste[0].ayrinti)),
    "bitince gerçek aralık Olaylar'a yazılır");
  t.dogru(TARIH.test(await s.calistir(() => olaylar.liste[0].ayrinti)), "açıklamada gerçek tarih var");

  await s.ogeyeTikla("#kor-dugme");
  await s.kare(3);
  t.esit(await s.calistir(() => durum.i), 300, "rastgele 0 → aralığın ilk mumu (solda 300 mum geçmiş)");
  await s.calistir(() => { korDurum.rastgele = () => 0.999999; });
  await s.ogeyeTikla("#kor-dugme"); await s.kare(3); // bitir
  await s.ogeyeTikla("#kor-dugme"); await s.kare(3); // yeni seans
  const sonI = await s.calistir(() => [durum.i, sonAcilabilir()]);
  t.esit(sonI[0], sonI[1] - 300, "rastgele ~1 → aralığın son mumu (sağda 300 mum açılacak)");

  // ─── Gizlenenler ───────────────────────────────────────────────────────────
  t.esit(await s.calistir(() => document.body.classList.contains("kor")), true, "kör seansta sayfa işaretli");
  t.esit(await gizliMi("eski-yatay"), true, "seanstan önceki çizim gizli");
  e = await eksen();
  t.dogru(e.tik.every((x) => typeof x === "string" && !TARIH.test(x)), `eksen etiketlerinde tarih yok (${JSON.stringify(e.tik)})`);
  t.dogru(/^(Paz|Pzt|Sal|Çar|Per|Cum|Cmt) \d{2}:\d{2}$/.test(e.imlec), `imleç etiketi gün + saat (${e.imlec})`);
  t.esit(await gorunur(s, "#anlik-zaman"), false, "replay saati (tarihli) gizli");
  t.dogru(/^(Paz|Pzt|Sal|Çar|Per|Cum|Cmt) \d{2}:\d{2}$/.test(await metin(s, "#kor-saat")), "yerinde gün + saat");
  t.esit(await s.calistir(() => ["#yol", "#yil-bas", "#yil-son", "#oturum-baslangic"].map((sc) => getComputedStyle(document.querySelector(sc)).visibility)),
    ["hidden", "hidden", "hidden", "hidden"], "konum çubuğu, yıllar, oturum başlangıcı gizli");
  t.esit(await gorunur(s, "#tarih-ac"), false, "Tarihe git gizli");
  t.dogru(await s.calistir(() => [...document.querySelectorAll("#olay-liste .zaman")].every((z) => getComputedStyle(z).visibility === "hidden")),
    "Olaylar'daki zamanlar gizli");

  // Seansta yapılan çizim görünür.
  await s.calistir(() => { cizimler().push({ id: "yeni-yatay", tur: "yatay", n: [{ t: durum.mumlar[durum.i][0], p: durum.mumlar[durum.i][4] }] }); cizimKaydet(); });
  t.esit(await gizliMi("yeni-yatay"), false, "seansta yapılan çizim görünür");

  // İlerleme: gün + saat güncellenir.
  const once = await metin(s, "#kor-saat");
  await s.tus("ArrowRight"); await s.kare(2);
  t.dogru((await metin(s, "#kor-saat")) !== once || (await s.calistir(() => durum.zd)) === "1D", "ilerleyince gün + saat güncellenir");

  // ─── Yenileme: seans sürer ─────────────────────────────────────────────────
  const iOnce = await s.calistir(() => durum.i);
  await yenile(s);
  t.esit(await s.calistir(() => [korAcik(), durum.replay, durum.i, document.body.classList.contains("kor")]), [true, true, iOnce, true],
    "sayfa yenilenince kör seans ve konum sürer");
  t.esit(await gizliMi("eski-yatay"), true, "yenilemeden sonra eski çizim hâlâ gizli");
  t.dogru(!TARIH.test((await eksen()).imlec), "yenilemeden sonra imleç etiketi kör biçimde");

  // ─── Kör seansta kapanan işlem defterde işaretli ──────────────────────────
  const i = await s.calistir(() => durum.i), kapanis = await s.calistir(() => durum.mumlar[durum.i][4]);
  await s.tus("l");
  const y = (await nokta(s, i, kapanis)).y + 60;
  await s.tikla(Math.round(g.x + g.w * 0.5), y);
  await s.kare(4);
  t.dogru(await s.calistir(() => cizimler().some((c) => c.tur === "long" && c.durum === "acik")), "kör seansta long açıldı");
  await s.tus("ArrowRight"); await s.kare(2);
  await s.ogeyeTikla('#emir [data-kart="kapat"]');
  await s.kare(4);
  const defter = await depoOku(s, DEPO.defter);
  const kayit = (defter?.islemler || []).at(-1);
  t.esit([kayit?.kor, /kör seans/.test(kayit?.not || "")], [true, true], "kör seansta kapanan işlem defterde kor: true ve notunda");
  t.esit(await s.calistir(() => korDurum.sayi), 1, "seans işlem sayısını tutar");

  // ─── Bitir: seans biter, açıklama işlem sayısıyla ─────────────────────────
  await s.ogeyeTikla("#replay-bitir");
  await s.bekleKosul(() => !durum.replay, { ad: "replay kapandı" });
  await s.kare(3);
  t.esit(await s.calistir(() => [korAcik(), document.body.classList.contains("kor")]), [false, false], "Bitir kör seansı da bitirir");
  t.dogru(await s.calistir(() => olaylar.liste.some((o) => o.baslik === "Kör seans bitti" && /1 işlem/.test(o.ayrinti))),
    "açıklamada işlem sayısı");
  t.esit(await gizliMi("eski-yatay"), false, "seans bitince eski çizim geri gelir");
  e = await eksen();
  t.esit([e.tik[0], e.tik[1], e.tik[3]], [null, null, null], "seans bitince yıl, ay, saat eski biçimine döner");
  t.dogru(/^(Paz|Pzt|Sal|Çar|Per|Cum|Cmt) \d{1,2}$/.test(e.tik[2]), `seans bitince gün içi eksen yine gün adı + ayın günü (${e.tik[2]})`);
  t.dogru(/^(Paz|Pzt|Sal|Çar|Per|Cum|Cmt) \d{1,2} (Oca|Şub|Mar|Nis|May|Haz|Tem|Ağu|Eyl|Eki|Kas|Ara) \d{4} \d{2}:\d{2}$/.test(e.imlec), `seans bitince imleç etiketi yine gün + tarih + saat (${e.imlec})`);
  t.esit((await depoOku(s, KOR)).aktif, false, "depoda seans kapalı");

  // ─── Normal replay seçmek de kör seansı bitirir ───────────────────────────
  await s.ogeyeTikla("#kor-dugme"); await s.kare(3);
  t.esit(await s.calistir(() => korAcik()), true, "yeni kör seans");
  await s.calistir(() => replayBaslat(durum.i - 50));
  await s.kare(2);
  t.esit(await s.calistir(() => korAcik()), false, "yeni başlangıç seçilince kör seans biter");

  // ─── Kısa veri: uyarı, seans açılmaz ───────────────────────────────────────
  await depoYaz(s, { [KOR]: null });
  const kisa = await s.calistir(() => {
    const asil = durum.mumlar;
    durum.mumlar = asil.slice(0, 500);
    const sonuc = korAralik();
    durum.mumlar = asil;
    return sonuc;
  });
  t.esit(kisa, null, "600 mumdan kısa veride kör aralık yok");
};
