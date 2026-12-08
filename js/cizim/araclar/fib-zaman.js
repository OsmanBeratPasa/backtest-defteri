"use strict";

// Tur 45 (TradingView taramasından): Fibonacci zaman bölgeleri. İki noktayla çizilir: ilk nokta 0, ikinci nokta 1.
// Aradaki mum sayısı birimdir; dikey çizgiler 0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144 birimde durur ve altlarında
// numarası yazar. Çizgiler gelecekte de durur (replay'de açılmamış mumların yerinde): yalnızca zaman konumudur,
// hiçbir fiyat ya da hacim okunmaz. İki nokta arası ince kesik bir çizgiyle bağlanır, iki ucu tutamaktır.

const FIBZ_SAYILAR = [0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144];
const FIBZ_YAZI = `11px ${YAZI_TIPI}`;

// İki noktanın dizi indeksleri ve birim (mum). Birim yarım mumdan kısaysa çizgi yalnız 0'da.
function fibZamanOlcu(c) {
  const j0 = zamandanDizi(c.n[0].t), j1 = zamandanDizi(c.n[1].t);
  return Number.isFinite(j0) && Number.isFinite(j1) ? { j0, birim: j1 - j0 } : null;
}
// Çizgilerin ekrandaki x'leri: [{ sayi, x }], ekranın biraz dışına kadar.
function fibZamanCizgileri(c, genislik) {
  const o = fibZamanOlcu(c);
  if (!o) return [];
  const liste = [];
  for (const sayi of Math.abs(o.birim) < 0.5 ? [0] : FIBZ_SAYILAR) {
    const x = diziX(o.j0 + sayi * o.birim);
    if (x == null || !Number.isFinite(x)) continue;
    if (x < -20 || x > genislik + 20) { if ((o.birim > 0 && x > genislik) || (o.birim < 0 && x < 0)) break; continue; }
    liste.push({ sayi, x });
  }
  return liste;
}

cizim.turEkle("fib-zaman", {
  ad: "Fibonacci zaman bölgeleri",
  ikon: '<path d="M3 3v14M6 3v14M9 3v14M13.5 3v14" stroke="currentColor" stroke-width="1.3"/><path d="M3 10h14" stroke="currentColor" stroke-width="1" stroke-dasharray="1.6 1.4"/>',
  kategori: "fibonacci", sira: 42,
  ipucuEk: "İki tık: 0 ve 1; çizgiler 0, 1, 2, 3, 5, 8, 13 … birimde",
  nokta: 2,
  varsayilanStil: { renk: "var(--m-gosterge-1)", kalinlik: 1, cizgi: "duz" },
  stilAlanlari: [
    { alan: "renk", tip: "renk", ad: "Çizgi" },
    { alan: "kalinlik", tip: "kalinlik" }, { alan: "cizgi", tip: "cizgi" },
  ],
  tutamaklar: (c) => [tut(c, 0, 0), tut(c, 1, 1)],
  ciz(ctx, c, boyut, secili, stil) {
    const cizgiler = fibZamanCizgileri(c, boyut.width);
    cizgiUygula(ctx, stil, secili ? 1 : 0);
    ctx.beginPath();
    for (const { x } of cizgiler) { const xx = cizimKeskinX(x, ctx.lineWidth); ctx.moveTo(xx, 0); ctx.lineTo(xx, boyut.height); }
    ctx.stroke();
    // Numaralar altta, çizginin sağında
    ctx.font = FIBZ_YAZI;
    ctx.fillStyle = stil.renk;
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    for (const { sayi, x } of cizgiler) ctx.fillText(String(sayi), x + 4, boyut.height - 4);
    // İki noktayı bağlayan kesik çizgi
    const x0 = xHesapla(c.n[0].t), y0 = yHesapla(c.n[0].p), x1 = xHesapla(c.n[1].t), y1 = yHesapla(c.n[1].p);
    if ([x0, y0, x1, y1].every((v) => v != null)) {
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1;
      ctx.strokeStyle = cizimRgba(stil.renk, 0.7);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    }
  },
  isabet(c, x, y) {
    for (const { x: xx } of fibZamanCizgileri(c, grafik.timeScale().width())) if (Math.abs(x - xx) <= YAKINLIK) return "govde";
    const x0 = xHesapla(c.n[0].t), y0 = yHesapla(c.n[0].p), x1 = xHesapla(c.n[1].t), y1 = yHesapla(c.n[1].p);
    if ([x0, y0, x1, y1].some((v) => v == null)) return null;
    return trendUzaklik(x, y, x0, y0, x1, y1, "parca") <= YAKINLIK ? "govde" : null;
  },
});

modulHazir("fib-zaman");
