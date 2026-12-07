"use strict";

// Tur 44: fiyat alarmı (js/alarm.js).
// Saf kural (alarmDegdi: mum aralığı, önceki kapanışla boşluk), seçili çizim çubuğundaki zil düğmesi (yalnız yatay
// çizgi ve yatay ışında), şablona girmemesi, zilin çizilmesi, oynatmada değen mumda durma + Olaylar + bir kez çalma,
// değmeyen ve henüz başlamamış ışının çalmaması, yenilemede kalıcılık.
const { DEPO, replayKonumu, ac, yenile, nokta, bildirimler, cizimListesi } = require("./_yardimci");

module.exports = async (t) => {
  let s = await ac(t, { [DEPO.konum]: replayKonumu() });

  // ─── Saf kural ─────────────────────────────────────────────────────────────
  const saf = await s.calistir(() => {
    const m = [0, 100, 110, 95, 105], d = (f, o) => alarmDegdi(m, o, f);
    return {
      ici: d(100), ust: d(110), alt: d(95), disari: d(111), alti: d(94.9),
      bosluk: d(90, [0, 0, 0, 0, 89]),         // önceki kapanış 89, mum 95'ten açıldı: 90 atlandı ama geçildi
      boslukYok: d(90, [0, 0, 0, 0, 96]),
      nan: alarmDegdi(m, null, NaN), mumYok: alarmDegdi(null, null, 100),
    };
  });
  t.esit(saf, { ici: true, ust: true, alt: true, disari: false, alti: false, bosluk: true, boslukYok: false, nan: false, mumYok: false },
    "alarmDegdi: uçlar dahil aralık, boşlukla geçilen seviye, geçersiz girdi");

  // ─── Sahne ─────────────────────────────────────────────────────────────────
  // Üç mum sonra değecek seviye (y1), hiç değmeyecek seviye (y2), aynı seviyede ama 10 mum sonra başlayan ışın (j1).
  const sahne = await s.calistir(() => {
    const m = durum.mumlar, i = durum.i;
    // i+1..i+2 değmesin, i+3 değsin: i+3'ün aralığında olup i+1, i+2 ve öncekilerin kapanışlarının dışında bir seviye
    for (let k = 3; k < 60; k++) {
      const hedef = m[i + k], ara = [];
      for (let j = 1; j < k; j++) ara.push([Math.min(m[i + j][3], m[i + j - 1][4]), Math.max(m[i + j][2], m[i + j - 1][4])]);
      const lo = Math.min(hedef[3], m[i + k - 1][4]), hi = Math.max(hedef[2], m[i + k - 1][4]);
      for (let f = 0; f <= 20; f++) {
        const p = lo + ((hi - lo) * f) / 20;
        if (ara.every(([a, b]) => p < a || p > b)) return { k, p, t0: m[i - 30][0], tIsin: m[i + k + 10][0], uzak: m[i][4] * 3 };
      }
    }
    return null;
  });
  t.dogru(!!sahne, "veride uygun bir alarm seviyesi bulundu");
  if (!sahne) return;
  const y1 = { id: "y1", tur: "yatay", n: [{ t: sahne.t0, p: sahne.p }] };
  const y2 = { id: "y2", tur: "yatay", n: [{ t: sahne.t0, p: sahne.uzak }], stil: { alarm: true } };
  const j1 = { id: "j1", tur: "yatay-isin", n: [{ t: sahne.tIsin, p: sahne.p }], stil: { alarm: true } };
  const { depoYaz } = require("./_yardimci");
  await depoYaz(s, { [DEPO.konum]: replayKonumu(), [DEPO.cizim]: { BTCUSDT: [y1, y2, j1] } });
  await yenile(s);
  const i0 = await s.calistir(() => durum.i);

  // ─── Zil düğmesi (arayüz) ──────────────────────────────────────────────────
  const zil = () => s.calistir(() => {
    const b = document.querySelector('#cizim-ayar [data-stil-alan="alarm"]');
    return b ? { var: true, basili: b.getAttribute("aria-pressed") } : { var: false };
  });
  const yer = await nokta(s, i0 - 10, sahne.p);
  await s.tikla(yer.x, yer.y);
  await s.kare(3);
  t.esit(await s.calistir(() => cizim.secili), "y1", "yatay çizgi tıklanınca seçilir");
  t.esit(await zil(), { var: true, basili: "false" }, "seçili yatay çizginin çubuğunda zil düğmesi var, kapalı");
  await s.ogeyeTikla('#cizim-ayar [data-stil-alan="alarm"]');
  await s.kare(3);
  t.esit(await zil(), { var: true, basili: "true" }, "zile basınca alarm açık görünür");
  t.esit((await cizimListesi(s)).find((c) => c.id === "y1").stil?.alarm, true, "alarm çizimin stiline yazıldı (depo)");
  t.esit(await s.calistir(() => "alarm" in stilPaylasilan(cizim.depo.BTCUSDT.find((c) => c.id === "y1"))), false,
    "alarm kişisel: şablona ve varsayılana girmez");
  t.esit(await s.calistir(() => ["kutu", "trend", "fib", "yatay", "yatay-isin"].map((tur) =>
    (cizim.turler[tur].stilAlanlari || []).some((a) => a.alan === "alarm"))), [false, false, false, true, true],
    "zil yalnız yatay çizgi ve yatay ışında");

  // Zil çizilir: alarmlı iki görünür çizgi (y1, y2) için; ışın ekranda değil (geleceğe başlıyor).
  const zilSayisi = await s.calistir(async () => {
    let n = 0;
    const o = window.alarmIsaretiCiz;
    window.alarmIsaretiCiz = (...a) => { n++; return o(...a); };
    cizimKatmani.guncelle();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    window.alarmIsaretiCiz = o;
    return n;
  });
  t.dogru(zilSayisi >= 1, `alarmlı çizginin başında zil çizildi (${zilSayisi})`);
  await s.tus("Escape");

  // ─── Oynatma değen mumda durur ─────────────────────────────────────────────
  await s.calistir(() => { document.querySelector("#hiz").value = "4"; document.querySelector("#hiz").dispatchEvent(new Event("input")); });
  await s.tus(" ");
  await s.bekleKosul(() => !durum.zamanlayici, { ad: "oynatma durdu", sure: 15000 });
  await s.kare(2);
  const sonra = await s.calistir(() => ({ i: durum.i, oynuyor: !!durum.zamanlayici }));
  t.esit(sonra, { i: i0 + sahne.k, oynuyor: false }, `oynatma seviyeye değen mumda (${sahne.k}. mum) durdu`);
  const liste = await cizimListesi(s);
  t.esit(liste.find((c) => c.id === "y1").stil?.alarm, false, "çalan alarm kapandı (bir kez çalar)");
  t.esit(liste.find((c) => c.id === "y2").stil?.alarm, true, "değmeyen seviyenin alarmı açık kalır");
  t.esit(liste.find((c) => c.id === "j1").stil?.alarm, true, "henüz başlamamış ışının alarmı çalmaz");
  const b = (await bildirimler(s)).filter((x) => x.startsWith("Alarm"));
  t.dogru(b.some((x) => x.includes("değdi") && x.includes("oynatma durdu")), "Olaylar'da alarm satırı");
  t.esit(await s.calistir(() => olaylar.liste.filter((o) => o.ayrinti.includes(fiyatYaz(cizim.depo.BTCUSDT.find((c) => c.id === "y1").n[0].p))).length), 1,
    "Olaylar'a tek satır yazılır (ayrıca 'Uyarı' satırı yok)");

  // Sonraki oynatma alarmsız ilerler (y1 kapalı).
  await s.tus("ArrowRight");
  await s.kare(2);
  t.esit(await s.calistir(() => durum.i), i0 + sahne.k + 1, "→ ile ilerleme sürer");

  // ─── Kalıcılık ─────────────────────────────────────────────────────────────
  await yenile(s);
  t.esit((await cizimListesi(s)).find((c) => c.id === "y2").stil?.alarm, true, "yenileyince açık alarm durur");
  t.esit(await s.calistir(() => typeof hatalar === "undefined" ? [] : hatalar.filter((h) => h.modul === "alarm").length), 0,
    "alarm modülü hata vermedi");
};
