"use strict";

// Tur 45 (TradingView taramasından): Regresyon trendi ("Çizgi araçları" > "Kanallar"). İki noktayla bir zaman aralığı
// seçilir (sürükle-bırak ya da iki tık); o aralıktaki mumların kapanışlarına en küçük kareler doğrusu çizilir (orta
// çizgi, kesik), iki yanında ±2 standart sapma (doğrudan sapmaların) çizgileri ve aralarında hafif dolgu.
// Noktaların fiyatı kullanılmaz: tutamaklar orta çizginin uçlarında durur ve yalnızca zamanı taşır.
// Geleceği gizleme: replay'de yalnız açılmış mumlar (0 … durum.i) hesaba girer; aralık geleceğe uzanıyorsa hesap
// durum.i'de kesilir, çizgiler de orada biter. Sonuç çizim başına saklanır, aralık ya da veri değişince yeniden kurulur.

const REG_SAPMA = 2;
const regBellek = new Map(); // id → { anahtar, sonuc }

// Aralığın mum indeksleri ve doğru: { i0, i1, a, b, sapma } (fiyat = a + b·(i − i0)); iki mumdan azsa null.
function regresyonHesapla(c) {
  const m = durum.mumlar;
  if (!m?.length) return null;
  const j0 = zamandanDizi(c.n[0].t), j1 = zamandanDizi(c.n[1].t);
  if (!Number.isFinite(j0) || !Number.isFinite(j1)) return null;
  const son = Math.min(Number.isInteger(durum.i) ? durum.i : m.length - 1, m.length - 1);
  const i0 = Math.max(0, Math.ceil(Math.min(j0, j1) - 1e-9)), i1 = Math.min(son, Math.floor(Math.max(j0, j1) + 1e-9));
  if (i1 - i0 < 1) return null;
  const anahtar = `${durum.parite}|${durum.zd}|${i0}|${i1}|${m[i0][0]}|${m[i1][0]}|${m[i1][4]}`;
  const b0 = regBellek.get(c.id);
  if (b0?.anahtar === anahtar) return b0.sonuc;
  let sx = 0, sy = 0, sxx = 0, sxy = 0;
  const n = i1 - i0 + 1;
  for (let i = i0; i <= i1; i++) { const x = i - i0, y = m[i][4]; sx += x; sy += y; sxx += x * x; sxy += x * y; }
  const pay = n * sxx - sx * sx, b = pay ? (n * sxy - sx * sy) / pay : 0, a = (sy - b * sx) / n;
  let kare = 0;
  for (let i = i0; i <= i1; i++) { const r = m[i][4] - (a + b * (i - i0)); kare += r * r; }
  const sonuc = { i0, i1, a, b, sapma: Math.sqrt(kare / n) };
  regBellek.set(c.id, { anahtar, sonuc });
  return sonuc;
}
const regFiyat = (r, i, kat = 0) => r.a + r.b * (i - r.i0) + kat * REG_SAPMA * r.sapma;
// Ekrandaki üç çizgi: { orta, ust, alt } her biri { x0, y0, x1, y1 }; çevrilemiyorsa null.
function regCizgileri(c) {
  const r = regresyonHesapla(c);
  if (!r) return null;
  const x0 = diziX(r.i0), x1 = diziX(r.i1);
  if (x0 == null || x1 == null) return null;
  const cizgi = (kat) => {
    const y0 = yHesapla(regFiyat(r, r.i0, kat)), y1 = yHesapla(regFiyat(r, r.i1, kat));
    return y0 == null || y1 == null ? null : { x0, y0, x1, y1 };
  };
  const orta = cizgi(0), ust = cizgi(1), alt = cizgi(-1);
  return orta && ust && alt ? { r, orta, ust, alt } : null;
}

cizim.turEkle("regresyon", {
  ad: "Regresyon trendi",
  ikon: '<path d="M2.5 13l15-7M2.5 17l15-7M2.5 9l15-7" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M2.5 13l15-7" stroke="currentColor" stroke-width="1.3" stroke-dasharray="2 1.6"/>',
  kategori: "cizgiler", bolum: "Kanallar", sira: 19,
  ipucuEk: "Bir zaman aralığı seç: kapanışların doğrusu ve ±2 standart sapma",
  nokta: 2,
  varsayilanStil: { renk: "var(--m-gosterge-1)", kalinlik: 1, dolgu: "var(--m-gosterge-1)", dolguSaydamlik: 0.08 },
  stilAlanlari: [
    { alan: "renk", tip: "renk", ad: "Çizgi" },
    { alan: "dolgu", tip: "dolgu", ad: "Dolgu", saydamlik: "dolguSaydamlik" },
    { alan: "kalinlik", tip: "kalinlik" },
  ],
  // Uç tutamakları orta çizginin uçlarında, yalnızca zamanı taşır (fiyat hesaptan gelir).
  tutamaklar(c) {
    const r = regresyonHesapla(c);
    return [0, 1].map((k) => {
      const ilk = (c.n[k].t <= c.n[1 - k].t) === true, i = r ? (ilk ? r.i0 : r.i1) : null;
      return { ti: k, pi: null, t: c.n[k].t, p: r ? regFiyat(r, i) : c.n[k].p };
    });
  },
  tutamakImleci: "ew-resize",
  ciz(ctx, c, boyut, secili, stil) {
    const g = regCizgileri(c);
    if (!g) {
      // Aralık iki mumdan kısa (çizilirken ilk an): iki nokta arası ince çizgi
      const x0 = xHesapla(c.n[0].t), y0 = yHesapla(c.n[0].p), x1 = xHesapla(c.n[1].t), y1 = yHesapla(c.n[1].p);
      if ([x0, y0, x1, y1].some((v) => v == null)) return;
      cizgiUygula(ctx, stil, 0);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      return;
    }
    const { orta, ust, alt } = g;
    const opaklik = Number.isFinite(Number(stil.dolguSaydamlik)) ? Number(stil.dolguSaydamlik) : 0.08;
    ctx.beginPath();
    ctx.moveTo(ust.x0, ust.y0); ctx.lineTo(ust.x1, ust.y1); ctx.lineTo(alt.x1, alt.y1); ctx.lineTo(alt.x0, alt.y0);
    ctx.closePath();
    ctx.fillStyle = cizimRgba(stil.dolgu || stil.renk, opaklik);
    ctx.fill();
    cizgiUygula(ctx, { ...stil, cizgi: "duz" }, secili ? 1 : 0);
    ctx.beginPath();
    ctx.moveTo(ust.x0, ust.y0); ctx.lineTo(ust.x1, ust.y1);
    ctx.moveTo(alt.x0, alt.y0); ctx.lineTo(alt.x1, alt.y1);
    ctx.stroke();
    cizgiUygula(ctx, { ...stil, cizgi: "kesik" }, secili ? 1 : 0);
    ctx.beginPath(); ctx.moveTo(orta.x0, orta.y0); ctx.lineTo(orta.x1, orta.y1); ctx.stroke();
  },
  isabet(c, x, y) {
    const g = regCizgileri(c);
    if (!g) return null;
    const { orta, ust, alt } = g;
    for (const l of [orta, ust, alt]) if (trendUzaklik(x, y, l.x0, l.y0, l.x1, l.y1, "parca") <= YAKINLIK) return "govde";
    if (x < Math.min(orta.x0, orta.x1) || x > Math.max(orta.x0, orta.x1)) return null;
    // Bandın içi: x'teki üst ve alt çizginin arası
    const k = orta.x1 === orta.x0 ? 0 : (x - orta.x0) / (orta.x1 - orta.x0);
    const yu = ust.y0 + (ust.y1 - ust.y0) * k, ya = alt.y0 + (alt.y1 - alt.y0) * k;
    return y >= Math.min(yu, ya) && y <= Math.max(yu, ya) ? "govde" : null;
  },
  silinince(c) { regBellek.delete(c.id); },
});

modulHazir("regresyon");
