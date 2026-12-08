"use strict";

// Tur 45 (TradingView taramasından): Dikey çizgi ve Artı çizgi. İkisi de tek tıkla konur.
//   Dikey çizgi   tıklanan mumun zamanında grafiğin bütün yüksekliği boyunca uzanır; zamanı zaman ekseninde
//                 etiketlenir (js/cizim/katman.js zamanEkseni). Fiyatın anlamı yoktur: gövdeden tutup sürükleyince
//                 yalnızca zamanı taşınır (n[0].p kayıtta durur ama çizimi etkilemez).
//   Artı çizgi    aynı noktada yatay ve dikey iki çizgi: fiyatı fiyat ekseninde, zamanı zaman ekseninde.
// Rengi, kalınlığı ve çizgi tipi seçili çizim çubuğundan değişir (stilAlanlari; js/cizim/stil.js).

const DIKEY_STIL_ALANLARI = [
  { alan: "renk", tip: "renk", ad: "Çizgi" },
  { alan: "kalinlik", tip: "kalinlik" }, { alan: "cizgi", tip: "cizgi" },
];
const DIKEY_VARSAYILAN_STIL = { renk: "var(--m-cizim)", kalinlik: 1, cizgi: "duz" };

// Dikey çizginin ekrandaki x'i; ekranın dışındaysa (iki yanda birkaç piksel payla) null.
function dikeyX(c, boyut) {
  const x = xHesapla(c.n[0].t);
  return x == null || !Number.isFinite(x) || x < -4 || x > boyut.width + 4 ? null : x;
}

cizim.turEkle("dikey", {
  ad: "Dikey çizgi",
  ikon: '<path d="M10 2v16" stroke="currentColor" stroke-width="1.6"/><circle cx="10" cy="10" r="2" fill="currentColor"/>',
  tus: "V",
  kategori: "cizgiler", bolum: "Çizgiler", sira: 15,
  nokta: 1,
  varsayilanStil: DIKEY_VARSAYILAN_STIL,
  stilAlanlari: DIKEY_STIL_ALANLARI,
  tutamaklar: () => [],
  // Gövdeden sürüklenince yalnız zaman değişsin: fiyat sürükleme başındaki değerine döner.
  surukleSonrasi(c) { if (cizim.surukle?.c === c) c.n[0].p = cizim.surukle.kopya[0].p; },
  ciz(ctx, c, boyut, secili, stil) {
    const x = dikeyX(c, boyut);
    if (x == null) return;
    cizgiUygula(ctx, stil, secili ? 1 : 0);
    const xx = cizimKeskinX(x, ctx.lineWidth);
    ctx.beginPath(); ctx.moveTo(xx, 0); ctx.lineTo(xx, boyut.height); ctx.stroke();
  },
  isabet(c, x) {
    const xx = xHesapla(c.n[0].t);
    return xx != null && Math.abs(x - xx) <= YAKINLIK ? "govde" : null;
  },
  zamanEkseni: (c) => ({ t: c.n[0].t, renk: cizimStili(c).renk }),
});

cizim.turEkle("arti", {
  ad: "Artı çizgi",
  ikon: '<path d="M10 2v16M2 10h16" stroke="currentColor" stroke-width="1.5"/><circle cx="10" cy="10" r="2" fill="currentColor"/>',
  tus: "C",
  kategori: "cizgiler", bolum: "Çizgiler", sira: 16,
  nokta: 1,
  varsayilanStil: DIKEY_VARSAYILAN_STIL,
  stilAlanlari: DIKEY_STIL_ALANLARI,
  tutamaklar: () => [],
  ciz(ctx, c, boyut, secili, stil) {
    const x = dikeyX(c, boyut), y = yHesapla(c.n[0].p);
    cizgiUygula(ctx, stil, secili ? 1 : 0);
    ctx.beginPath();
    if (y != null) { const yy = cizimKeskinY(y, ctx.lineWidth); ctx.moveTo(0, yy); ctx.lineTo(boyut.width, yy); }
    if (x != null) { const xx = cizimKeskinX(x, ctx.lineWidth); ctx.moveTo(xx, 0); ctx.lineTo(xx, boyut.height); }
    ctx.stroke();
  },
  isabet(c, x, y) {
    const xx = xHesapla(c.n[0].t), yy = yHesapla(c.n[0].p);
    return (xx != null && Math.abs(x - xx) <= YAKINLIK) || (yy != null && Math.abs(y - yy) <= YAKINLIK) ? "govde" : null;
  },
  eksen: (c) => ({ p: c.n[0].p, renk: cizimStili(c).renk }),
  zamanEkseni: (c) => ({ t: c.n[0].t, renk: cizimStili(c).renk }),
});

modulHazir("dikey");
