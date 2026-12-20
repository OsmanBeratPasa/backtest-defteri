"use strict";

// Ek şekil araçları ("Şekiller" kategorisi, "Şekiller" bölümü). Önek: sekEk / SEK_EK_.
//   Döndürülmüş dikdörtgen   3 tık: tabanın iki ucu ve yükseklik (tabana dik doğrultuda).
//   Daire                    2 tık: merkez ve yarıçap noktası.
//   Yay                      3 tık: başlangıç, bitiş ve yay tepesi (üç noktadan geçen çevrel çember yayı).
//   Eğri                     3 tık: başlangıç, bitiş ve kuadratik Bézier kontrol noktası.
//   Çift eğri                4 tık: başlangıç, bitiş ve iki kübik Bézier kontrol noktası.
// Eski kayıtlara ve öbür araç dosyalarına bağımlılık yok (KUTU_RENKLERI varsa hazirStiller için kullanır).

const SEK_EK_DOLGULU_STIL = {
  renk: "var(--m-cizim)",
  kalinlik: 1.5,
  cizgi: "duz",
  dolgu: "var(--m-cizim)",
  dolguSaydamlik: 0.1,
};
const SEK_EK_DOLGULU_ALANLAR = [
  { alan: "renk", tip: "renk", ad: "Kenar" },
  { alan: "dolgu", tip: "dolgu", ad: "Dolgu", saydamlik: "dolguSaydamlik" },
  { alan: "kalinlik", tip: "kalinlik" },
  { alan: "cizgi", tip: "cizgi" },
];
const SEK_EK_CIZGI_STIL = {
  renk: "var(--m-cizim)",
  kalinlik: 1.5,
  cizgi: "duz",
};
const SEK_EK_CIZGI_ALANLAR = [
  { alan: "renk", tip: "renk", ad: "Çizgi" },
  { alan: "kalinlik", tip: "kalinlik" },
  { alan: "cizgi", tip: "cizgi" },
];
const SEK_EK_YEDEK_RENKLER = [
  ["Mavi", "#2962ff"], ["Mor", "#9c27b0"], ["Yeşil", "#089981"], ["Kırmızı", "#f23645"],
  ["Turuncu", "#ff9800"], ["Sarı", "#fbc02d"], ["Gri", "#787b86"],
];
const SEK_EK_HAZIR = (typeof KUTU_RENKLERI === "object" && Array.isArray(KUTU_RENKLERI) ? KUTU_RENKLERI : SEK_EK_YEDEK_RENKLER)
  .map(([ad, renk]) => ({ ad, stil: { renk, dolgu: renk } }));

// Noktaların ekrandaki piksel koordinatları; herhangi biri çevrilemiyorsa null.
function sekEkKoseler(c) {
  if (!Array.isArray(c?.n) || !c.n.length) return null;
  const k = c.n.map((n) => ({ x: xHesapla(n.t), y: yHesapla(n.p) }));
  return k.every((p) => p.x != null && p.y != null && Number.isFinite(p.x) && Number.isFinite(p.y)) ? k : null;
}

// (x, y) noktasının (x0, y0)-(x1, y1) doğru parçasına en kısa piksel uzaklığı.
function sekEkParcaUzaklik(x, y, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, boy2 = dx * dx + dy * dy;
  if (boy2 < 1e-12) return Math.hypot(x - x0, y - y0);
  const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / boy2));
  return Math.hypot(x - (x0 + t * dx), y - (y0 + t * dy));
}

// Nokta çokgenin içinde mi (ışın yöntemi).
function sekEkCokgende(cokgen, x, y) {
  let ic = false;
  for (let i = 0, j = cokgen.length - 1; i < cokgen.length; j = i++) {
    const a = cokgen[i], b = cokgen[j];
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) ic = !ic;
  }
  return ic;
}

// Örneklenmiş açık ya da kapalı çoklu çizgiye yakınlık.
function sekEkCizgiyeYakin(noktalar, x, y, kapali) {
  for (let i = 1; i < noktalar.length; i++) {
    if (sekEkParcaUzaklik(x, y, noktalar[i - 1].x, noktalar[i - 1].y, noktalar[i].x, noktalar[i].y) <= YAKINLIK) return true;
  }
  if (kapali && noktalar.length >= 3) {
    const son = noktalar[noktalar.length - 1], ilk = noktalar[0];
    if (sekEkParcaUzaklik(x, y, son.x, son.y, ilk.x, ilk.y) <= YAKINLIK) return true;
  }
  return false;
}

function sekEkOpaklik(stil) {
  const v = Number(stil.dolguSaydamlik);
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : SEK_EK_DOLGULU_STIL.dolguSaydamlik;
}

function sekEkDoldurCiz(ctx, stil, secili) {
  const op = sekEkOpaklik(stil);
  if (op > 0) {
    ctx.fillStyle = cizimRgba(stil.dolgu || stil.renk, op);
    ctx.fill();
  }
  cizgiUygula(ctx, stil, secili ? 1 : 0);
  ctx.stroke();
}

// Seçili, üzerinde ya da yapım sırasında gösterilen ince kesik kontrol kolları.
function sekEkKilavuzCiz(ctx, stil, ciftler) {
  ctx.save();
  ctx.setLineDash([4, 4]);
  ctx.lineWidth = 1;
  ctx.strokeStyle = cizimRgba(stil.renk, 0.55);
  ctx.beginPath();
  for (const [a, b] of ciftler) {
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
  }
  ctx.stroke();
  ctx.restore();
}

const sekEkKilavuzGoster = (c, secili) => secili || c.id === cizim.uzerinde || cizim.yapim?.c === c;

// ─── 1. Döndürülmüş dikdörtgen (3 nokta) ─────────────────────────────────────
function sekEkDondurKoseler(k) {
  if (!k || k.length < 3) return null;
  const p0 = k[0], p1 = k[1], p2 = k[2];
  const vx = p1.x - p0.x, vy = p1.y - p0.y, boy = Math.hypot(vx, vy);
  if (boy < 1e-6) return null;
  const nx = -vy / boy, ny = vx / boy;
  const h = (p2.x - p0.x) * nx + (p2.y - p0.y) * ny;
  const ux = nx * h, uy = ny * h;
  return [p0, p1, { x: p1.x + ux, y: p1.y + uy }, { x: p0.x + ux, y: p0.y + uy }];
}

cizim.turEkle("dondurulmus-dikdortgen", {
  ad: "Döndürülmüş dikdörtgen",
  ikon: '<g transform="rotate(-24 10 10)"><rect x="3.5" y="6" width="13" height="8" rx="1" fill="none" stroke="currentColor" stroke-width="1.4"/></g><circle cx="4.6" cy="15.8" r="1.3" fill="currentColor"/><circle cx="16.4" cy="10.5" r="1.3" fill="currentColor"/>',
  kategori: "sekiller", bolum: "Şekiller", sira: 34,
  ipucuEk: "Üç tık: taban iki ucu ve yükseklik",
  nokta: "cok", enAz: 3, enCok: 3,
  varsayilanStil: SEK_EK_DOLGULU_STIL,
  stilAlanlari: SEK_EK_DOLGULU_ALANLAR,
  hazirStiller: SEK_EK_HAZIR,
  tutamakImleci: "pointer",
  tutamaklar: (c) => [tut(c, 0, 0), tut(c, 1, 1), tut(c, 2, 2)].filter((h) => h.t != null && h.p != null && c.n[h.ti]),
  dogrula: (c) => c.n.length === 3,
  ciz(ctx, c, boyut, secili, stil) {
    const k = sekEkKoseler(c);
    if (!k || k.length < 2) return;
    const d = sekEkDondurKoseler(k);
    if (!d) {
      ctx.beginPath();
      ctx.moveTo(k[0].x, k[0].y);
      ctx.lineTo(k[1].x, k[1].y);
      cizgiUygula(ctx, stil, secili ? 1 : 0);
      ctx.stroke();
      return;
    }
    ctx.beginPath();
    ctx.moveTo(d[0].x, d[0].y);
    ctx.lineTo(d[1].x, d[1].y);
    ctx.lineTo(d[2].x, d[2].y);
    ctx.lineTo(d[3].x, d[3].y);
    ctx.closePath();
    sekEkDoldurCiz(ctx, stil, secili);
  },
  isabet(c, x, y) {
    const k = sekEkKoseler(c);
    if (!k || k.length < 2) return null;
    const d = sekEkDondurKoseler(k);
    if (!d) return sekEkParcaUzaklik(x, y, k[0].x, k[0].y, k[1].x, k[1].y) <= YAKINLIK ? "govde" : null;
    if (sekEkCokgende(d, x, y) || sekEkCizgiyeYakin(d, x, y, true)) return "govde";
    return null;
  },
});

// ─── 2. Daire (2 nokta: merkez + yarıçap) ────────────────────────────────────
function sekEkDaireOlcu(c) {
  const k = sekEkKoseler(c);
  if (!k || k.length < 2) return null;
  const r = Math.hypot(k[1].x - k[0].x, k[1].y - k[0].y);
  return { cx: k[0].x, cy: k[0].y, r, u: k[1] };
}

cizim.turEkle("daire", {
  ad: "Daire",
  ikon: '<circle cx="10" cy="10" r="6.8" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M10 10l4.8-4.8" stroke="currentColor" stroke-width="1.1" stroke-dasharray="1.8 1.5"/><circle cx="10" cy="10" r="1.4" fill="currentColor"/>',
  kategori: "sekiller", bolum: "Şekiller", sira: 35,
  ipucuEk: "İki tık: merkez ve yarıçap",
  nokta: 2,
  varsayilanStil: SEK_EK_DOLGULU_STIL,
  stilAlanlari: SEK_EK_DOLGULU_ALANLAR,
  hazirStiller: SEK_EK_HAZIR,
  tutamakImleci: "pointer",
  tutamaklar: (c) => [tut(c, 0, 0), tut(c, 1, 1)],
  ciz(ctx, c, boyut, secili, stil) {
    const o = sekEkDaireOlcu(c);
    if (!o) return;
    ctx.beginPath();
    ctx.arc(o.cx, o.cy, Math.max(0.5, o.r), 0, Math.PI * 2);
    sekEkDoldurCiz(ctx, stil, secili);
    if (sekEkKilavuzGoster(c, secili)) {
      sekEkKilavuzCiz(ctx, stil, [[{ x: o.cx, y: o.cy }, o.u]]);
      ctx.beginPath();
      ctx.arc(o.cx, o.cy, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = stil.renk;
      ctx.fill();
    }
  },
  isabet(c, x, y) {
    const o = sekEkDaireOlcu(c);
    if (!o) return null;
    return Math.hypot(x - o.cx, y - o.cy) <= o.r + YAKINLIK ? "govde" : null;
  },
});

// ─── 3. Yay (3 nokta: başlangıç, bitiş, yay tepesi) ──────────────────────────
const sekEkAciNormalize = (a) => ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);

// p0, p2 (tepe), p1 noktalarından geçen çevrel çember yayı; doğrusal ise kuadratik yedek.
function sekEkYayOlcu(k) {
  if (!k || k.length < 3) return null;
  const p0 = k[0], p1 = k[1], p2 = k[2];
  const d = 2 * (p0.x * (p2.y - p1.y) + p2.x * (p1.y - p0.y) + p1.x * (p0.y - p2.y));
  const yedek = () => ({ tip: "egri", p0, p1, cp: { x: 2 * p2.x - 0.5 * (p0.x + p1.x), y: 2 * p2.y - 0.5 * (p0.y + p1.y) } });
  if (Math.abs(d) < 1e-3) return yedek();
  const s0 = p0.x * p0.x + p0.y * p0.y;
  const s2 = p2.x * p2.x + p2.y * p2.y;
  const s1 = p1.x * p1.x + p1.y * p1.y;
  const cx = (s0 * (p2.y - p1.y) + s2 * (p1.y - p0.y) + s1 * (p0.y - p2.y)) / d;
  const cy = (s0 * (p1.x - p2.x) + s2 * (p0.x - p1.x) + s1 * (p2.x - p0.x)) / d;
  const r = Math.hypot(p0.x - cx, p0.y - cy);
  if (!Number.isFinite(r) || r < 0.5 || r > 25000) return yedek();
  const a0 = sekEkAciNormalize(Math.atan2(p0.y - cy, p0.x - cx));
  const a1 = sekEkAciNormalize(Math.atan2(p1.y - cy, p1.x - cx));
  const a2 = sekEkAciNormalize(Math.atan2(p2.y - cy, p2.x - cx));
  const cw01 = sekEkAciNormalize(a1 - a0);
  const cw02 = sekEkAciNormalize(a2 - a0);
  // a2, a0'dan a1'e saat yönünde giderken aradaysa ccw=false; değilse ters yönden (ccw=true) geçilir.
  const ccw = cw02 > cw01;
  return { tip: "yay", cx, cy, r, a0, a1, ccw, p0, p1 };
}

function sekEkYayNoktalari(y) {
  const adim = 40;
  const liste = [];
  if (y.tip === "egri") {
    for (let i = 0; i <= adim; i++) {
      const t = i / adim, mt = 1 - t;
      liste.push({
        x: mt * mt * y.p0.x + 2 * mt * t * y.cp.x + t * t * y.p1.x,
        y: mt * mt * y.p0.y + 2 * mt * t * y.cp.y + t * t * y.p1.y,
      });
    }
    return liste;
  }
  let delta = sekEkAciNormalize(y.a1 - y.a0);
  if (y.ccw) delta -= Math.PI * 2;
  for (let i = 0; i <= adim; i++) {
    const a = y.a0 + (delta * i) / adim;
    liste.push({ x: y.cx + Math.cos(a) * y.r, y: y.cy + Math.sin(a) * y.r });
  }
  return liste;
}

cizim.turEkle("yay", {
  ad: "Yay",
  ikon: '<path d="M3.5 14.5A8 8 0 0 1 16.5 14.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="3.5" cy="14.5" r="1.4" fill="currentColor"/><circle cx="16.5" cy="14.5" r="1.4" fill="currentColor"/><circle cx="10" cy="6.5" r="1.3" fill="currentColor"/>',
  kategori: "sekiller", bolum: "Şekiller", sira: 36,
  ipucuEk: "Üç tık: başlangıç, bitiş ve yay tepesi",
  nokta: "cok", enAz: 3, enCok: 3,
  varsayilanStil: SEK_EK_DOLGULU_STIL,
  stilAlanlari: SEK_EK_DOLGULU_ALANLAR,
  hazirStiller: SEK_EK_HAZIR,
  tutamakImleci: "pointer",
  tutamaklar: (c) => [tut(c, 0, 0), tut(c, 1, 1), tut(c, 2, 2)].filter((h) => h.t != null && h.p != null && c.n[h.ti]),
  dogrula: (c) => c.n.length === 3,
  ciz(ctx, c, boyut, secili, stil) {
    const k = sekEkKoseler(c);
    if (!k || k.length < 2) return;
    if (k.length < 3) {
      ctx.beginPath();
      ctx.moveTo(k[0].x, k[0].y);
      ctx.lineTo(k[1].x, k[1].y);
      cizgiUygula(ctx, stil, secili ? 1 : 0);
      ctx.stroke();
      return;
    }
    const y = sekEkYayOlcu(k);
    if (!y) return;
    const op = sekEkOpaklik(stil);
    const yol = () => {
      ctx.beginPath();
      if (y.tip === "egri") {
        ctx.moveTo(y.p0.x, y.p0.y);
        ctx.quadraticCurveTo(y.cp.x, y.cp.y, y.p1.x, y.p1.y);
      } else {
        ctx.arc(y.cx, y.cy, y.r, y.a0, y.a1, y.ccw);
      }
    };
    if (op > 0) {
      yol();
      ctx.closePath();
      ctx.fillStyle = cizimRgba(stil.dolgu || stil.renk, op);
      ctx.fill();
    }
    yol();
    cizgiUygula(ctx, stil, secili ? 1 : 0);
    ctx.stroke();
  },
  isabet(c, x, y) {
    const k = sekEkKoseler(c);
    if (!k || k.length < 2) return null;
    if (k.length < 3) return sekEkParcaUzaklik(x, y, k[0].x, k[0].y, k[1].x, k[1].y) <= YAKINLIK ? "govde" : null;
    const yay = sekEkYayOlcu(k);
    if (!yay) return null;
    const noktalar = sekEkYayNoktalari(yay);
    if (sekEkCizgiyeYakin(noktalar, x, y, false)) return "govde";
    if (sekEkOpaklik(cizimStili(c)) > 0 && sekEkCokgende(noktalar, x, y)) return "govde";
    return null;
  },
});

// ─── 4. Eğri (3 nokta: başlangıç, bitiş, kontrol) ────────────────────────────
function sekEkKuadratikNoktalar(p0, p1, p2) {
  const adim = 32;
  const liste = [];
  for (let i = 0; i <= adim; i++) {
    const t = i / adim, mt = 1 - t;
    liste.push({
      x: mt * mt * p0.x + 2 * mt * t * p2.x + t * t * p1.x,
      y: mt * mt * p0.y + 2 * mt * t * p2.y + t * t * p1.y,
    });
  }
  return liste;
}

cizim.turEkle("egri", {
  ad: "Eğri",
  ikon: '<path d="M3.5 15Q10 2.5 16.5 15" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M3.5 15L10 4.8L16.5 15" fill="none" stroke="currentColor" stroke-width="0.9" stroke-dasharray="1.8 1.5" opacity=".75"/><circle cx="10" cy="4.8" r="1.4" fill="currentColor"/>',
  kategori: "sekiller", bolum: "Şekiller", sira: 37,
  ipucuEk: "Üç tık: başlangıç, bitiş ve kontrol noktası",
  nokta: "cok", enAz: 3, enCok: 3,
  varsayilanStil: SEK_EK_CIZGI_STIL,
  stilAlanlari: SEK_EK_CIZGI_ALANLAR,
  tutamakImleci: "pointer",
  tutamaklar: (c) => [tut(c, 0, 0), tut(c, 1, 1), tut(c, 2, 2)].filter((h) => h.t != null && h.p != null && c.n[h.ti]),
  dogrula: (c) => c.n.length === 3,
  ciz(ctx, c, boyut, secili, stil) {
    const k = sekEkKoseler(c);
    if (!k || k.length < 2) return;
    if (k.length >= 3 && sekEkKilavuzGoster(c, secili)) {
      sekEkKilavuzCiz(ctx, stil, [[k[0], k[2]], [k[1], k[2]]]);
    }
    ctx.beginPath();
    ctx.moveTo(k[0].x, k[0].y);
    if (k.length < 3) ctx.lineTo(k[1].x, k[1].y);
    else ctx.quadraticCurveTo(k[2].x, k[2].y, k[1].x, k[1].y);
    cizgiUygula(ctx, stil, secili ? 1 : 0);
    ctx.stroke();
  },
  isabet(c, x, y) {
    const k = sekEkKoseler(c);
    if (!k || k.length < 2) return null;
    if (k.length < 3) return sekEkParcaUzaklik(x, y, k[0].x, k[0].y, k[1].x, k[1].y) <= YAKINLIK ? "govde" : null;
    return sekEkCizgiyeYakin(sekEkKuadratikNoktalar(k[0], k[1], k[2]), x, y, false) ? "govde" : null;
  },
});

// ─── 5. Çift eğri (4 nokta: başlangıç, bitiş, kontrol 1, kontrol 2) ──────────
function sekEkKubikNoktalar(p0, p1, p2, p3) {
  const adim = 40;
  const liste = [];
  for (let i = 0; i <= adim; i++) {
    const t = i / adim, mt = 1 - t;
    const mt2 = mt * mt, t2 = t * t;
    liste.push({
      x: mt2 * mt * p0.x + 3 * mt2 * t * p2.x + 3 * mt * t2 * p3.x + t2 * t * p1.x,
      y: mt2 * mt * p0.y + 3 * mt2 * t * p2.y + 3 * mt * t2 * p3.y + t2 * t * p1.y,
    });
  }
  return liste;
}

cizim.turEkle("cift-egri", {
  ad: "Çift eğri",
  ikon: '<path d="M3 15C5.5 3 14.5 17 17 5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M3 15L6.2 5M17 5L13.8 15" stroke="currentColor" stroke-width="0.9" stroke-dasharray="1.6 1.4" opacity=".75"/><circle cx="6.2" cy="5" r="1.3" fill="currentColor"/><circle cx="13.8" cy="15" r="1.3" fill="currentColor"/>',
  kategori: "sekiller", bolum: "Şekiller", sira: 38,
  ipucuEk: "Dört tık: başlangıç, bitiş, kontrol 1 ve kontrol 2",
  nokta: "cok", enAz: 4, enCok: 4,
  varsayilanStil: SEK_EK_CIZGI_STIL,
  stilAlanlari: SEK_EK_CIZGI_ALANLAR,
  tutamakImleci: "pointer",
  tutamaklar: (c) => [tut(c, 0, 0), tut(c, 1, 1), tut(c, 2, 2), tut(c, 3, 3)].filter((h) => h.t != null && h.p != null && c.n[h.ti]),
  dogrula: (c) => c.n.length === 4,
  ciz(ctx, c, boyut, secili, stil) {
    const k = sekEkKoseler(c);
    if (!k || k.length < 2) return;
    if (sekEkKilavuzGoster(c, secili)) {
      if (k.length === 3) sekEkKilavuzCiz(ctx, stil, [[k[0], k[2]]]);
      else if (k.length >= 4) sekEkKilavuzCiz(ctx, stil, [[k[0], k[2]], [k[1], k[3]]]);
    }
    ctx.beginPath();
    ctx.moveTo(k[0].x, k[0].y);
    if (k.length === 2) ctx.lineTo(k[1].x, k[1].y);
    else if (k.length === 3) ctx.quadraticCurveTo(k[2].x, k[2].y, k[1].x, k[1].y);
    else ctx.bezierCurveTo(k[2].x, k[2].y, k[3].x, k[3].y, k[1].x, k[1].y);
    cizgiUygula(ctx, stil, secili ? 1 : 0);
    ctx.stroke();
  },
  isabet(c, x, y) {
    const k = sekEkKoseler(c);
    if (!k || k.length < 2) return null;
    if (k.length === 2) return sekEkParcaUzaklik(x, y, k[0].x, k[0].y, k[1].x, k[1].y) <= YAKINLIK ? "govde" : null;
    if (k.length === 3) return sekEkCizgiyeYakin(sekEkKuadratikNoktalar(k[0], k[1], k[2]), x, y, false) ? "govde" : null;
    return sekEkCizgiyeYakin(sekEkKubikNoktalar(k[0], k[1], k[2], k[3]), x, y, false) ? "govde" : null;
  },
});

modulHazir("sekil-ek");
