"use strict";

// İki noktalı çizgi araçları: Trend çizgisi (doğru parçası), Işın (ikinci noktadan kenara uzar) ve
// Uzatılmış çizgi (iki yönde de grafiğin kenarına uzar). Üçü ortak çizim ve isabet kodunu paylaşır.
// Seçili çizim çubuğundan rengi, kalınlığı ve çizgi tipi değiştirilir (js/cizim/stil.js).

const TREND_VARSAYILAN_STIL = { renk: "var(--m-cizim)", kalinlik: 1.5, cizgi: "duz" };
const TREND_STIL_ALANLARI = [
  { alan: "renk", tip: "renk", ad: "Çizgi" },
  { alan: "kalinlik", tip: "kalinlik" },
  { alan: "cizgi", tip: "cizgi" },
];
const TREND_IKON = {
  trend: '<path d="M4.5 15.5L15.5 4.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>' +
    '<circle cx="4.5" cy="15.5" r="1.8" fill="currentColor"/><circle cx="15.5" cy="4.5" r="1.8" fill="currentColor"/>',
  isin: '<path d="M4 16L17.5 2.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>' +
    '<circle cx="4" cy="16" r="1.8" fill="currentColor"/><circle cx="11" cy="9" r="1.8" fill="currentColor"/>',
  uzatilmis: '<path d="M2.5 17.5L17.5 2.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>' +
    '<circle cx="6.5" cy="13.5" r="1.8" fill="currentColor"/><circle cx="13.5" cy="6.5" r="1.8" fill="currentColor"/>',
};

function trendUclar(c) {
  if (!Array.isArray(c?.n) || c.n.length < 2) return null;
  const x0 = xHesapla(c.n[0].t), y0 = yHesapla(c.n[0].p);
  const x1 = xHesapla(c.n[1].t), y1 = yHesapla(c.n[1].p);
  if (![x0, y0, x1, y1].every(Number.isFinite)) return null;
  return { x0, y0, x1, y1 };
}

// Liang–Barsky: doğru parçası ("parca"), ışın ("isin") ya da sonsuz doğru ("uzatilmis") grafiğin
// [-pay, genislik + pay] × [-pay, yukseklik + pay] kutusuna kırpılır.
function trendKenarKesim(x0, y0, x1, y1, genislik, yukseklik, kip, pay = 0) {
  const dx = x1 - x0, dy = y1 - y0;
  if (Math.abs(dx) < 1e-9 && Math.abs(dy) < 1e-9) return null;
  let u0 = kip === "uzatilmis" ? -Infinity : 0;
  let u1 = kip === "parca" ? 1 : Infinity;
  const sinirlar = [
    [-dx, x0 + pay],
    [dx, genislik + pay - x0],
    [-dy, y0 + pay],
    [dy, yukseklik + pay - y0],
  ];
  for (const [p, q] of sinirlar) {
    if (Math.abs(p) < 1e-12) {
      if (q < 0) return null;
      continue;
    }
    const r = q / p;
    if (p < 0) {
      if (r > u1) return null;
      if (r > u0) u0 = r;
    } else {
      if (r < u0) return null;
      if (r < u1) u1 = r;
    }
  }
  if (u0 > u1 || !Number.isFinite(u0) || !Number.isFinite(u1)) return null;
  return { ax: x0 + u0 * dx, ay: y0 + u0 * dy, bx: x0 + u1 * dx, by: y0 + u1 * dy };
}

// Noktanın kipe göre doğruya/ışına/parçaya en kısa piksel uzaklığı.
function trendUzaklik(x, y, x0, y0, x1, y1, kip) {
  const dx = x1 - x0, dy = y1 - y0, boy2 = dx * dx + dy * dy;
  if (boy2 < 1e-12) return uzaklik(x, y, x0, y0);
  let k = ((x - x0) * dx + (y - y0) * dy) / boy2;
  if (kip === "parca") k = Math.max(0, Math.min(1, k));
  else if (kip === "isin") k = Math.max(0, k);
  return uzaklik(x, y, x0 + k * dx, y0 + k * dy);
}

function trendCiz(ctx, c, boyut, secili, stil, kip) {
  const u = trendUclar(c);
  if (!u) return;
  cizgiUygula(ctx, stil, secili ? 1 : 0);
  const pay = kip === "parca" ? 0 : ctx.lineWidth + 2;
  const k = trendKenarKesim(u.x0, u.y0, u.x1, u.y1, boyut.width, boyut.height, kip, pay);
  if (!k) return;
  let { ax, ay, bx, by } = k;
  if (Math.abs(ay - by) < 1e-6) ay = by = cizimKeskinY(ay, ctx.lineWidth);
  if (Math.abs(ax - bx) < 1e-6) ax = bx = cizimKeskinX(ax, ctx.lineWidth);
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();
}

function trendIsabet(c, x, y, kip) {
  const u = trendUclar(c);
  if (!u) return null;
  return trendUzaklik(x, y, u.x0, u.y0, u.x1, u.y1, kip) <= YAKINLIK ? "govde" : null;
}

function trendTuru(kip, ozellik) {
  return {
    nokta: 2,
    varsayilanStil: TREND_VARSAYILAN_STIL,
    stilAlanlari: TREND_STIL_ALANLARI,
    tutamakImleci: "pointer",
    tutamaklar: (c) => [tut(c, 0, 0), tut(c, 1, 1)],
    ciz(ctx, c, boyut, secili, stil) { trendCiz(ctx, c, boyut, secili, stil, kip); },
    isabet(c, x, y) { return trendIsabet(c, x, y, kip); },
    ...ozellik,
  };
}

// Tur 45: araç sütununda "Çizgi araçları" kategorisi (js/cizim/cubuk.js); sıra TradingView'deki gibi: trend, ışın, bilgi
// çizgisi, uzatılmış, trend açısı, yatay, yatay ışın, dikey, artı.
const TREND_KATEGORI = { kategori: "cizgiler", bolum: "Çizgiler" };
cizim.turEkle("trend", trendTuru("parca", { ad: "Trend çizgisi", ikon: TREND_IKON.trend, tus: "T", sira: 11, ...TREND_KATEGORI }));
cizim.turEkle("isin", trendTuru("isin", { ad: "Işın", ikon: TREND_IKON.isin, sira: 12, ...TREND_KATEGORI }));
cizim.turEkle("uzatilmis", trendTuru("uzatilmis", { ad: "Uzatılmış çizgi", ikon: TREND_IKON.uzatilmis, sira: 13, ...TREND_KATEGORI }));

modulHazir("trend");
