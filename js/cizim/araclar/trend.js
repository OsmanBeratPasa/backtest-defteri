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
const TREND_UC_SECENEKLERI = [["yok", "Yok"], ["ok", "Ok"], ["nokta", "Nokta"]];
const TREND_EK_ALANLAR = [
  { alan: "ucSol", tip: "secim", ad: "Sol uç", ilk: "yok", secenekler: TREND_UC_SECENEKLERI, pencerede: true, bolum: "Uçlar" },
  { alan: "ucSag", tip: "secim", ad: "Sağ uç", ilk: "yok", secenekler: TREND_UC_SECENEKLERI, pencerede: true, bolum: "Uçlar" },
  { alan: "ortaNokta", tip: "anahtar", ad: "Orta nokta", pencerede: true, bolum: "Uçlar" },
  ...[["fiyatEtiketleri", "Fiyat etiketleri"], ["istFark", "Fiyat farkı"],
    ["istYuzde", "Yüzde değişim"], ["istMum", "Mum sayısı"], ["istAci", "Ekran açısı"]]
    .map(([alan, ad]) => ({ alan, ad, tip: "anahtar", pencerede: true, bolum: "Bilgiler" })),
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
  const ters = u.x0 > u.x1 || (u.x0 === u.x1 && u.y0 > u.y1);
  trendUcCiz(ctx, ters ? stil.ucSag : stil.ucSol, u.x0, u.y0, u.x1, u.y1);
  trendUcCiz(ctx, ters ? stil.ucSol : stil.ucSag, u.x1, u.y1, u.x0, u.y0);
  const mx = (u.x0 + u.x1) / 2, my = (u.y0 + u.y1) / 2;
  if (stil.ortaNokta) trendUcCiz(ctx, "nokta", mx, my, mx, my);
  ctx.globalAlpha = 1;

  const fark = c.n[1].p - c.n[0].p;
  const ist = [];
  if (stil.istFark) ist.push(fiyatYaz(fark));
  if (stil.istYuzde && c.n[0].p !== 0) ist.push("%" + trendSayi(100 * fark / c.n[0].p));
  if (stil.istMum) ist.push(Math.round(Math.abs(zamandanDizi(c.n[1].t) - zamandanDizi(c.n[0].t))) + " mum");
  if (stil.istAci) ist.push(trendSayi(Math.atan2(u.y0 - u.y1, u.x1 - u.x0) * 180 / Math.PI) + "°");
  if (ist.length) trendEtiket(ctx, ist.join(" · "), mx, my + 8, "center", "top", stil.renk, cizimMetinFontu({}));

  const metin = typeof stil.metin === "string" ? stil.metin.trim() : "";
  if (metin) {
    const hiza = stil.metinHiza || "orta", dikey = stil.metinDikey || "ust";
    const x = hiza === "sol" ? Math.min(u.x0, u.x1) : hiza === "sag" ? Math.max(u.x0, u.x1) : mx;
    const y = x === mx ? my : x === u.x0 ? u.y0 : u.y1;
    trendEtiket(ctx, metin, x, y + (dikey === "ust" ? -7 : dikey === "alt" ? (ist.length ? 27 : 7) : 0),
      hiza === "sol" ? "left" : hiza === "sag" ? "right" : "center",
      dikey === "ust" ? "bottom" : dikey === "alt" ? "top" : "middle", stil.metinRenk || stil.renk, cizimMetinFontu(stil));
  }
}

const trendSayi = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format;

function trendUcCiz(ctx, bicim, x, y, digerX, digerY) {
  if (!bicim || bicim === "yok") return;
  ctx.fillStyle = ctx.strokeStyle;
  ctx.beginPath();
  if (bicim === "nokta") ctx.arc(x, y, Math.max(2.5, ctx.lineWidth + 1), 0, 2 * Math.PI);
  else {
    const aci = Math.atan2(y - digerY, x - digerX), boy = 7 + ctx.lineWidth;
    ctx.moveTo(x, y);
    ctx.lineTo(x - boy * Math.cos(aci - 0.45), y - boy * Math.sin(aci - 0.45));
    ctx.lineTo(x - boy * Math.cos(aci + 0.45), y - boy * Math.sin(aci + 0.45));
    ctx.closePath();
  }
  ctx.fill();
}

function trendEtiket(ctx, metin, x, y, hiza, dikey, renk, font) {
  ctx.font = font;
  ctx.textAlign = hiza;
  ctx.textBaseline = dikey;
  const { width, fontBoundingBoxAscent: a, fontBoundingBoxDescent: d } = ctx.measureText(metin);
  const h = (a || 10) + (d || 4);
  const sol = hiza === "right" ? x - width : hiza === "center" ? x - width / 2 : x;
  const ust = dikey === "top" ? y : dikey === "bottom" ? y - h : y - h / 2;
  ctx.fillStyle = cizimRgba(renkler().zemin, 0.88);
  ctx.fillRect(sol - 3, ust - 1, width + 6, h + 2);
  ctx.fillStyle = renk;
  ctx.fillText(metin, x, y);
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
const TREND_KATEGORI = {
  kategori: "cizgiler", bolum: "Çizgiler",
  stilAlanlari: [...TREND_STIL_ALANLARI, stilMetinAlani, ...TREND_EK_ALANLAR],
  eksen(c) {
    const s = cizimStili(c);
    return s.fiyatEtiketleri ? c.n.slice(0, 2).map(({ p }) => ({ p, renk: s.renk })) : null;
  },
};
cizim.turEkle("trend", trendTuru("parca", { ad: "Trend çizgisi", ikon: TREND_IKON.trend, tus: "T", sira: 11, ...TREND_KATEGORI }));
cizim.turEkle("isin", trendTuru("isin", { ad: "Işın", ikon: TREND_IKON.isin, sira: 12, ...TREND_KATEGORI }));
cizim.turEkle("uzatilmis", trendTuru("uzatilmis", { ad: "Uzatılmış çizgi", ikon: TREND_IKON.uzatilmis, sira: 13, ...TREND_KATEGORI }));

modulHazir("trend");
