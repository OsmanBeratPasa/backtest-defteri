"use strict";

// Yatay ışın (Tur 18): tek tıkla konur, tıklanan mumdan başlar ve sağa, grafiğin kenarına kadar uzanır (yatay çizginin
// solu kesik hâli; TradingView'deki "Horizontal Ray"). Fiyatı fiyat ekseninde etiketlenir. Başlangıç noktası
// tutamaktan sürüklenir (zaman ve fiyat), gövdeden tutunca bütünü taşınır. Stil yatay çizgiyle aynı alanlar.

cizim.turEkle("yatay-isin", {
  ad: "Yatay ışın",
  ikon: '<path d="M5 10h13" stroke="currentColor" stroke-width="1.6"/><circle cx="5" cy="10" r="2" fill="currentColor"/>',
  tus: "J",
  kategori: "cizgiler", bolum: "Çizgiler", sira: 14.5,
  nokta: 1,
  varsayilanStil: { renk: "var(--m-uyari)", kalinlik: 1, cizgi: "duz" },
  stilAlanlari: [
    { alan: "renk", tip: "renk", ad: "Çizgi" },
    { alan: "kalinlik", tip: "kalinlik" }, { alan: "cizgi", tip: "cizgi" },
    // Tur 44: fiyat alarmı (js/alarm.js; modül yoksa düğme de yok)
    ...(typeof ALARM_STIL_ALANI === "object" ? [ALARM_STIL_ALANI] : []),
  ],
  tutamaklar: (c) => [{ ti: 0, pi: 0, t: c.n[0].t, p: c.n[0].p }],
  ciz(ctx, c, boyut, secili, stil) {
    const x = xHesapla(c.n[0].t), y = yHesapla(c.n[0].p);
    if (x == null || y == null || !Number.isFinite(x) || x > boyut.width) return;
    cizgiUygula(ctx, stil, secili ? 1 : 0);
    const yy = cizimKeskinY(y, ctx.lineWidth);
    ctx.beginPath(); ctx.moveTo(Math.max(0, x), yy); ctx.lineTo(boyut.width, yy); ctx.stroke();
    if (stil.alarm && typeof alarmIsaretiCiz === "function") alarmIsaretiCiz(ctx, Math.max(0, x) + 4, yy, stil.renk);
  },
  isabet(c, x, y) {
    const xx = xHesapla(c.n[0].t), yy = yHesapla(c.n[0].p);
    if (xx == null || yy == null) return null;
    return x >= xx - YAKINLIK && Math.abs(y - yy) <= YAKINLIK ? "govde" : null;
  },
  eksen: (c) => ({ p: c.n[0].p, renk: cizimStili(c).renk }),
});

modulHazir("yatay-isin");
