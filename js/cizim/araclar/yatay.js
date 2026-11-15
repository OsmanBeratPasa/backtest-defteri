"use strict";

// Yatay çizgi: tek tıkla konur, bütün grafik boyunca uzanır; fiyatı fiyat ekseninde etiketlenir.
// Rengi, kalınlığı ve çizgi tipi seçili çizim çubuğundan değişir (stilAlanlari; js/cizim/stil.js).

cizim.turEkle("yatay", {
  ad: "Yatay çizgi",
  ikon: '<path d="M2 10h16" stroke="currentColor" stroke-width="1.6"/><circle cx="10" cy="10" r="2" fill="currentColor"/>',
  tus: "Y",
  sira: 10,
  nokta: 1,
  varsayilanStil: { renk: "var(--m-uyari)", kalinlik: 1, cizgi: "duz" },   // Masa: temaya göre (js/grafik.js temaRengi)
  stilAlanlari: [
    { alan: "renk", tip: "renk", ad: "Çizgi" },
    { alan: "kalinlik", tip: "kalinlik" }, { alan: "cizgi", tip: "cizgi" },
  ],
  tutamaklar: () => [],
  ciz(ctx, c, boyut, secili, stil) {
    const y = yHesapla(c.n[0].p);
    if (y == null) return;
    cizgiUygula(ctx, stil, secili ? 1 : 0); // seçiliyken bir piksel kalın
    const yy = cizimKeskinY(y, ctx.lineWidth); // piksele oturt: 1 px çizgi bulanık çıkmasın
    ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(boyut.width, yy); ctx.stroke();
  },
  isabet(c, x, y) {
    const yy = yHesapla(c.n[0].p);
    return yy != null && Math.abs(y - yy) <= YAKINLIK ? "govde" : null;
  },
  // Fiyat ekseninde, TradingView'deki gibi çizginin fiyat etiketi.
  eksen: (c) => ({ p: c.n[0].p, renk: cizimStili(c).renk }),
});

modulHazir("yatay");
