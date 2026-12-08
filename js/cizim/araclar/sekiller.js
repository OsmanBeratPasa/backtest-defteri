"use strict";

// Tur 45 (TradingView taramasından): "Şekiller" kategorisinde dikdörtgenin yanına iki şekil.
//   Elips    iki köşeyle çizilir (dikdörtgen gibi: sürükle-bırak ya da iki tık); elips o kutunun içine oturur. Dört
//            tutamağı elipsin en sol, en sağ, en üst ve en alt noktasındadır: her biri tek yönde boyutlandırır.
//   Üçgen    üç tıkla çizilir (köşe köşe; üçüncü köşede kendiliğinden biter). Her köşe kendi tutamağından taşınır.
// İkisinin stili dikdörtgeninki gibi: kenar rengi, dolgu rengi + opaklık, kalınlık, çizgi tipi.

const SEKIL_VARSAYILAN_STIL = { renk: "var(--m-cizim)", kalinlik: 1, cizgi: "duz", dolgu: "var(--m-cizim)", dolguSaydamlik: 0.1 };
const SEKIL_STIL_ALANLARI = [
  { alan: "renk", tip: "renk", ad: "Kenar" },
  { alan: "dolgu", tip: "dolgu", ad: "Dolgu", saydamlik: "dolguSaydamlik" },
  { alan: "kalinlik", tip: "kalinlik" }, { alan: "cizgi", tip: "cizgi" },
];
// Hazır renkler: dikdörtgeninkiyle aynı (js/cizim/araclar/kutu.js KUTU_RENKLERI).
const SEKIL_HAZIR = typeof KUTU_RENKLERI === "object" ? KUTU_RENKLERI.map(([ad, renk]) => ({ ad, stil: { renk, dolgu: renk } })) : undefined;

function sekilDoldurCiz(ctx, stil, secili) {
  const opaklik = Number.isFinite(Number(stil.dolguSaydamlik)) ? Number(stil.dolguSaydamlik) : SEKIL_VARSAYILAN_STIL.dolguSaydamlik;
  if (opaklik > 0) { ctx.fillStyle = cizimRgba(stil.dolgu || stil.renk, opaklik); ctx.fill(); }
  cizgiUygula(ctx, stil, secili ? 1 : 0);
  ctx.stroke();
}

// Elipsin ekrandaki merkezi ve yarıçapları; nokta ekrana çevrilemiyorsa null.
function elipsOlcu(c) {
  const x1 = xHesapla(c.n[0].t), x2 = xHesapla(c.n[1].t), y1 = yHesapla(c.n[0].p), y2 = yHesapla(c.n[1].p);
  if ([x1, x2, y1, y2].some((v) => v == null || !Number.isFinite(v))) return null;
  return { cx: (x1 + x2) / 2, cy: (y1 + y2) / 2, rx: Math.abs(x2 - x1) / 2, ry: Math.abs(y2 - y1) / 2 };
}

cizim.turEkle("elips", {
  ad: "Elips",
  ikon: '<ellipse cx="10" cy="10" rx="7.5" ry="5.5" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  kategori: "sekiller", bolum: "Şekiller", sira: 31,
  nokta: 2,
  varsayilanStil: SEKIL_VARSAYILAN_STIL,
  stilAlanlari: SEKIL_STIL_ALANLARI,
  hazirStiller: SEKIL_HAZIR,
  // Elipsin dört uç noktası: sol ve sağ yalnızca zamanı, üst ve alt yalnızca fiyatı taşır.
  tutamaklar: (c) => [tut(c, 0, null), tut(c, 1, null), tut(c, null, 0), tut(c, null, 1)],
  ciz(ctx, c, boyut, secili, stil) {
    const o = elipsOlcu(c);
    if (!o) return;
    ctx.beginPath();
    ctx.ellipse(o.cx, o.cy, Math.max(0.5, o.rx), Math.max(0.5, o.ry), 0, 0, Math.PI * 2);
    sekilDoldurCiz(ctx, stil, secili);
  },
  // İçi dolu sayılır: içine ya da kenarına yakın tıklamak seçer.
  isabet(c, x, y) {
    const o = elipsOlcu(c);
    if (!o) return null;
    const rx = o.rx + YAKINLIK, ry = o.ry + YAKINLIK;
    return ((x - o.cx) / rx) ** 2 + ((y - o.cy) / ry) ** 2 <= 1 ? "govde" : null;
  },
});

// Üçgenin köşeleri ekranda; çevrilemeyen varsa null.
const ucgenKoseleri = (c) => {
  const k = c.n.map((n) => ({ x: xHesapla(n.t), y: yHesapla(n.p) }));
  return k.every((p) => p.x != null && p.y != null && Number.isFinite(p.x) && Number.isFinite(p.y)) ? k : null;
};
// Nokta üçgenin içinde mi (kenarların hepsinde aynı yanda).
function ucgenIcinde(k, x, y) {
  const d = (a, b) => (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);
  const s = [d(k[0], k[1]), d(k[1], k[2]), d(k[2], k[0])];
  return s.every((v) => v >= 0) || s.every((v) => v <= 0);
}

cizim.turEkle("ucgen", {
  ad: "Üçgen",
  ikon: '<path d="M10 3.5l7 13H3z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
  kategori: "sekiller", bolum: "Şekiller", sira: 32,
  ipucuEk: "Üç tık: üç köşe",
  nokta: "cok", enAz: 3, enCok: 3,
  varsayilanStil: SEKIL_VARSAYILAN_STIL,
  stilAlanlari: SEKIL_STIL_ALANLARI,
  hazirStiller: SEKIL_HAZIR,
  tutamaklar: (c) => c.n.map((_, k) => tut(c, k, k)),
  dogrula: (c) => c.n.length === 3,
  ciz(ctx, c, boyut, secili, stil) {
    const k = ucgenKoseleri(c);
    if (!k || k.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(k[0].x, k[0].y);
    for (const p of k.slice(1)) ctx.lineTo(p.x, p.y);
    ctx.closePath();
    sekilDoldurCiz(ctx, stil, secili);
  },
  isabet(c, x, y) {
    const k = ucgenKoseleri(c);
    if (!k || k.length < 3) return null;
    if (ucgenIcinde(k, x, y)) return "govde";
    for (let i = 0; i < 3; i++) {
      const a = k[i], b = k[(i + 1) % 3];
      if (trendUzaklik(x, y, a.x, a.y, b.x, b.y, "parca") <= YAKINLIK) return "govde";
    }
    return null;
  },
});

modulHazir("sekiller");
