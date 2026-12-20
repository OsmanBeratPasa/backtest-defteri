"use strict";

// Tur 50: Gann araçları ("Çizgi araçları" > "Gann"). İkisi de 2 noktayla çizilir.
//   Gann yelpazesi  1/8 … 8/1 açıları; ikinci nokta 1/1 ana çizgisini belirler, komşu ışınların arası hafif dolgulu.
//   Gann kutusu     0, 0,25, 0,382, 0,5, 0,618, 0,75, 1 yatay ve dikey ızgarası + iki ana köşegen ve Türkçe etiketler.
// Tuvalin çok dışındaki koordinatlarda donma olmaması için ışın, parça ve dilim çokgenleri kırpılır.

const GANN_ACILAR = [
  { ad: "1/8", xKat: 8, yKat: 1, oran: 1 / 8 },
  { ad: "1/4", xKat: 4, yKat: 1, oran: 1 / 4 },
  { ad: "1/3", xKat: 3, yKat: 1, oran: 1 / 3 },
  { ad: "1/2", xKat: 2, yKat: 1, oran: 1 / 2 },
  { ad: "1/1", xKat: 1, yKat: 1, oran: 1 },
  { ad: "2/1", xKat: 1, yKat: 2, oran: 2 },
  { ad: "3/1", xKat: 1, yKat: 3, oran: 3 },
  { ad: "4/1", xKat: 1, yKat: 4, oran: 4 },
  { ad: "8/1", xKat: 1, yKat: 8, oran: 8 },
];
const GANN_KUTU_ORANLAR = [0, 0.25, 0.382, 0.5, 0.618, 0.75, 1];
const GANN_YAZI = `11px ${YAZI_TIPI}`;
const GANN_VARSAYILAN_STIL = {
  renk: "var(--m-gosterge-2)",
  kalinlik: 1.5,
  cizgi: "duz",
  dolgu: "var(--m-gosterge-2)",
  dolguSaydamlik: 0.08,
};
const GANN_STIL_ALANLARI = [
  { alan: "renk", tip: "renk", ad: "Çizgi" },
  { alan: "dolgu", tip: "dolgu", ad: "Dolgu", saydamlik: "dolguSaydamlik" },
  { alan: "kalinlik", tip: "kalinlik" },
  { alan: "cizgi", tip: "cizgi" },
];
const GANN_IKON = {
  yelpaze: '<path d="M3 16L17 3M3 16L17 8.5M3 16L17 13M3 16L8.5 3M3 16L12.5 3" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>' +
    '<circle cx="3" cy="16" r="1.5" fill="currentColor"/><circle cx="11" cy="8.5" r="1.3" fill="currentColor"/>',
  kutu: '<rect x="3" y="3" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3"/>' +
    '<path d="M10 3v14M3 10h14M6.5 3v14M13.5 3v14M3 6.5h14M3 13.5h14" stroke="currentColor" stroke-width="0.9" opacity="0.7"/>' +
    '<path d="M3 17L17 3" stroke="currentColor" stroke-width="1.1"/>',
};

const gannOranYaz = (v) => String(Number(v.toFixed(4))).replace(".", ",").replace("-", "−");

// Saf hesap: iki nokta arasındaki farktan 9 Gann açısının ışın vektörleri.
function gannYelpazeIsinlari(x0, y0, x1, y1) {
  if (![x0, y0, x1, y1].every(Number.isFinite)) return [];
  const dx = x1 - x0, dy = y1 - y0;
  if (Math.abs(dx) < 1e-9 && Math.abs(dy) < 1e-9) return [];
  return GANN_ACILAR.map((a) => ({
    ad: a.ad,
    oran: a.oran,
    x0,
    y0,
    dx: a.xKat * dx,
    dy: a.yKat * dy,
  }));
}

// Saf hesap: Gann kutusunun yatay ve dikey oran çizgileri.
function gannKutuHesapla(x0, y0, x1, y1, oranlar = GANN_KUTU_ORANLAR) {
  if (![x0, y0, x1, y1].every(Number.isFinite)) return null;
  return {
    yatay: oranlar.map((oran) => ({ oran, y: y0 + (y1 - y0) * oran })),
    dikey: oranlar.map((oran) => ({ oran, x: x0 + (x1 - x0) * oran })),
  };
}

// Liang–Barsky ışın kırpma.
function gannIsinKirp(ax, ay, dx, dy, genislik, yukseklik, pay = 4) {
  if (![ax, ay, dx, dy, genislik, yukseklik].every(Number.isFinite)) return null;
  if (Math.abs(dx) < 1e-9 && Math.abs(dy) < 1e-9) return null;
  let u0 = 0, u1 = Infinity;
  const sinirlar = [
    [-dx, ax + pay],
    [dx, genislik + pay - ax],
    [-dy, ay + pay],
    [dy, yukseklik + pay - ay],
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
  return { ax: ax + u0 * dx, ay: ay + u0 * dy, bx: ax + u1 * dx, by: ay + u1 * dy };
}

// Liang–Barsky doğru parçası kırpma.
function gannParcaKirp(x0, y0, x1, y1, genislik, yukseklik, pay = 4) {
  if (![x0, y0, x1, y1, genislik, yukseklik].every(Number.isFinite)) return null;
  const dx = x1 - x0, dy = y1 - y0;
  let u0 = 0, u1 = 1;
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

// Sutherland–Hodgman çokgen kırpma.
function gannCokgenKirp(noktalar, genislik, yukseklik, pay = 4) {
  let liste = noktalar;
  const sol = -pay, sag = genislik + pay, ust = -pay, alt = yukseklik + pay;
  const kenarlar = [
    [(p) => p.x >= sol, (a, b) => ({ x: sol, y: a.y + ((b.y - a.y) * (sol - a.x)) / (b.x - a.x) })],
    [(p) => p.x <= sag, (a, b) => ({ x: sag, y: a.y + ((b.y - a.y) * (sag - a.x)) / (b.x - a.x) })],
    [(p) => p.y >= ust, (a, b) => ({ x: a.x + ((b.x - a.x) * (ust - a.y)) / (b.y - a.y), y: ust })],
    [(p) => p.y <= alt, (a, b) => ({ x: a.x + ((b.x - a.x) * (alt - a.y)) / (b.y - a.y), y: alt })],
  ];
  for (const [icinde, kes] of kenarlar) {
    if (!liste.length) return [];
    const cikti = [];
    for (let i = 0; i < liste.length; i++) {
      const simdi = liste[i];
      const onceki = liste[(i + liste.length - 1) % liste.length];
      const sIc = icinde(simdi), oIc = icinde(onceki);
      if (sIc) {
        if (!oIc) cikti.push(kes(onceki, simdi));
        cikti.push(simdi);
      } else if (oIc) {
        cikti.push(kes(onceki, simdi));
      }
    }
    liste = cikti;
  }
  return liste;
}

// Ortak tepeden çıkan iki ışın arasındaki üçgen dilimini tuvale kırpılmış sonlu çokgene çevirir.
function gannDilimCokgeni(isinA, isinB, genislik, yukseklik, pay = 4) {
  const bA = Math.hypot(isinA.dx, isinA.dy), bB = Math.hypot(isinB.dx, isinB.dy);
  if (bA < 1e-9 || bB < 1e-9) return [];
  const uAx = isinA.dx / bA, uAy = isinA.dy / bA;
  const uBx = isinB.dx / bB, uBy = isinB.dy / bB;
  const koseler = [
    { x: -pay, y: -pay }, { x: genislik + pay, y: -pay },
    { x: genislik + pay, y: yukseklik + pay }, { x: -pay, y: yukseklik + pay },
  ];
  let enBuyuk = 0;
  for (const k of koseler) {
    const tA = (k.x - isinA.x0) * uAx + (k.y - isinA.y0) * uAy;
    const tB = (k.x - isinB.x0) * uBx + (k.y - isinB.y0) * uBy;
    if (tA > enBuyuk) enBuyuk = tA;
    if (tB > enBuyuk) enBuyuk = tB;
  }
  if (enBuyuk <= 0) return [];
  const uzak = enBuyuk + Math.hypot(genislik + 2 * pay, yukseklik + 2 * pay);
  const p0 = { x: isinA.x0, y: isinA.y0 };
  const p1 = { x: p0.x + uAx * uzak, y: p0.y + uAy * uzak };
  const p2 = { x: p0.x + uBx * uzak, y: p0.y + uBy * uzak };
  return gannCokgenKirp([p0, p1, p2], genislik, yukseklik, pay);
}

// Noktanın ışına ya da doğru parçasına en kısa piksel uzaklığı.
function gannUzaklik(x, y, ax, ay, dx, dy, isinMi) {
  const boy2 = dx * dx + dy * dy;
  if (boy2 < 1e-12 || !Number.isFinite(boy2)) return uzaklik(x, y, ax, ay);
  let k = ((x - ax) * dx + (y - ay) * dy) / boy2;
  k = isinMi ? Math.max(0, k) : Math.max(0, Math.min(1, k));
  return uzaklik(x, y, ax + k * dx, ay + k * dy);
}

function gannUclar(c) {
  if (!Array.isArray(c?.n) || c.n.length < 2) return null;
  const x0 = xHesapla(c.n[0].t), y0 = yHesapla(c.n[0].p);
  const x1 = xHesapla(c.n[1].t), y1 = yHesapla(c.n[1].p);
  if (![x0, y0, x1, y1].every(Number.isFinite)) return null;
  return { x0, y0, x1, y1 };
}

function gannEtiketCiz(ctx, metin, x, y, renk, hiza = "center", dikey = "middle") {
  ctx.font = GANN_YAZI;
  ctx.textAlign = hiza;
  ctx.textBaseline = dikey;
  const w = Math.ceil(ctx.measureText(metin).width) + 6;
  const bx = hiza === "left" ? x - 3 : hiza === "right" ? x - w + 3 : x - w / 2;
  const by = dikey === "top" ? y - 1 : dikey === "bottom" ? y - 13 : y - 7;
  ctx.fillStyle = cizimRgba(renkler().zemin, 0.8);
  ctx.fillRect(bx, by, w, 14);
  ctx.fillStyle = renk;
  ctx.fillText(metin, x, y);
}

// ─── Gann yelpazesi ──────────────────────────────────────────────────────────
cizim.turEkle("gann-yelpaze", {
  ad: "Gann yelpazesi",
  ikon: GANN_IKON.yelpaze,
  kategori: "cizgiler",
  bolum: "Gann",
  sira: 24,
  ipucuEk: "2 tık: ikinci nokta 1/1 açısını belirler (1/8 … 8/1)",
  nokta: 2,
  varsayilanStil: GANN_VARSAYILAN_STIL,
  stilAlanlari: GANN_STIL_ALANLARI,
  tutamaklar: (c) => [tut(c, 0, 0), tut(c, 1, 1)],
  ciz(ctx, c, boyut, secili, stil) {
    const u = gannUclar(c);
    if (!u) return;
    const isinlar = gannYelpazeIsinlari(u.x0, u.y0, u.x1, u.y1);
    if (!isinlar.length) return;
    const w = boyut.width, h = boyut.height;
    const pay = Math.max(4, (Number(stil.kalinlik) || 1.5) + 4);
    const opaklik = Number.isFinite(Number(stil.dolguSaydamlik)) ? Number(stil.dolguSaydamlik) : GANN_VARSAYILAN_STIL.dolguSaydamlik;
    if (opaklik > 0) {
      const dolguRenk = stil.dolgu || stil.renk;
      for (let i = 0; i < isinlar.length - 1; i++) {
        const cg = gannDilimCokgeni(isinlar[i], isinlar[i + 1], w, h, pay);
        if (cg.length < 3) continue;
        ctx.fillStyle = cizimRgba(dolguRenk, i % 2 === 0 ? opaklik : opaklik * 0.45);
        ctx.beginPath();
        ctx.moveTo(cg[0].x, cg[0].y);
        for (let k = 1; k < cg.length; k++) ctx.lineTo(cg[k].x, cg[k].y);
        ctx.closePath();
        ctx.fill();
      }
    }
    const etiketler = [];
    for (const isin of isinlar) {
      const k = gannIsinKirp(isin.x0, isin.y0, isin.dx, isin.dy, w, h, pay);
      if (!k) continue;
      const ana = isin.ad === "1/1";
      ctx.save();
      cizgiUygula(ctx, stil, ana ? (secili ? 1.5 : 0.5) : (secili ? 0.5 : 0));
      if (!ana) {
        ctx.strokeStyle = cizimRgba(stil.renk, 0.78);
        ctx.lineWidth = Math.max(1, (Number(stil.kalinlik) || 1.5) * 0.8 + (secili ? 0.5 : 0));
      }
      ctx.beginPath();
      ctx.moveTo(k.ax, k.ay);
      ctx.lineTo(k.bx, k.by);
      ctx.stroke();
      ctx.restore();
      const lx = Math.max(18, Math.min(w - 18, k.bx - (k.bx - k.ax) * 0.04));
      const ly = Math.max(12, Math.min(h - 12, k.by - (k.by - k.ay) * 0.04));
      if (Number.isFinite(lx) && Number.isFinite(ly)) etiketler.push({ ad: isin.ad, x: lx, y: ly, ana });
    }
    for (let i = 0; i < etiketler.length; i++) {
      const e = etiketler[i];
      if (!e.ana && etiketler.some((d, j) => j < i && Math.hypot(d.x - e.x, d.y - e.y) < 18)) continue;
      gannEtiketCiz(ctx, e.ad, e.x, e.y, stil.renk);
    }
  },
  isabet(c, x, y) {
    const u = gannUclar(c);
    if (!u) return null;
    for (const isin of gannYelpazeIsinlari(u.x0, u.y0, u.x1, u.y1)) {
      if (gannUzaklik(x, y, isin.x0, isin.y0, isin.dx, isin.dy, true) <= YAKINLIK) return "govde";
    }
    return null;
  },
});

// ─── Gann kutusu ─────────────────────────────────────────────────────────────
cizim.turEkle("gann-kutu", {
  ad: "Gann kutusu",
  ikon: GANN_IKON.kutu,
  kategori: "cizgiler",
  bolum: "Gann",
  sira: 25,
  ipucuEk: "2 tık: 0 · 0,25 · 0,382 · 0,5 · 0,618 · 0,75 · 1 ızgarası",
  nokta: 2,
  varsayilanStil: GANN_VARSAYILAN_STIL,
  stilAlanlari: GANN_STIL_ALANLARI,
  tutamaklar: (c) => [tut(c, 0, 0), tut(c, 1, 1), tut(c, 0, 1), tut(c, 1, 0)],
  ciz(ctx, c, boyut, secili, stil) {
    const j0 = zamandanDizi(c.n[0].t), j1 = zamandanDizi(c.n[1].t);
    const p0 = c.n[0].p, p1 = c.n[1].p;
    if (![j0, j1, p0, p1].every(Number.isFinite)) return;
    const x0 = diziX(j0), x1 = diziX(j1), y0 = yHesapla(p0), y1 = yHesapla(p1);
    if (![x0, x1, y0, y1].every(Number.isFinite)) return;
    const w = boyut.width, h = boyut.height;
    const minX = Math.min(x0, x1), maxX = Math.max(x0, x1);
    const minY = Math.min(y0, y1), maxY = Math.max(y0, y1);
    if (maxX < -10 || minX > w + 10 || maxY < -10 || minY > h + 10) return;

    const kl = Math.max(0, minX), kr = Math.min(w, maxX);
    const ku = Math.max(0, minY), ka = Math.min(h, maxY);
    const opaklik = Number.isFinite(Number(stil.dolguSaydamlik)) ? Number(stil.dolguSaydamlik) : GANN_VARSAYILAN_STIL.dolguSaydamlik;
    if (opaklik > 0 && kr > kl && ka > ku) {
      ctx.fillStyle = cizimRgba(stil.dolgu || stil.renk, opaklik);
      ctx.fillRect(kl, ku, kr - kl, ka - ku);
    }

    const izgaraJ = gannKutuHesapla(j0, p0, j1, p1, GANN_KUTU_ORANLAR);
    if (!izgaraJ) return;
    const pay = 4;

    // İki ana köşegen (kesik)
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.strokeStyle = cizimRgba(stil.renk, 0.55);
    for (const [ax, ay, bx, by] of [[x0, y0, x1, y1], [x0, y1, x1, y0]]) {
      const k = gannParcaKirp(ax, ay, bx, by, w, h, pay);
      if (!k) continue;
      ctx.beginPath();
      ctx.moveTo(k.ax, k.ay);
      ctx.lineTo(k.bx, k.by);
      ctx.stroke();
    }
    ctx.restore();

    // Yatay ve dikey ızgara çizgileri: 0 ve 1 dış çerçeve, içler daha yumuşak.
    const yCizgiler = izgaraJ.yatay.map((s) => ({ oran: s.oran, y: yHesapla(s.y) })).filter((s) => Number.isFinite(s.y));
    const xCizgiler = izgaraJ.dikey.map((s) => ({ oran: s.oran, x: diziX(s.x) })).filter((s) => Number.isFinite(s.x));
    const ciz = (dis) => {
      ctx.save();
      cizgiUygula(ctx, stil, dis ? (secili ? 1 : 0) : 0);
      if (!dis) {
        ctx.strokeStyle = cizimRgba(stil.renk, 0.65);
        ctx.lineWidth = 1;
      }
      ctx.beginPath();
      for (const s of yCizgiler) {
        if ((s.oran === 0 || s.oran === 1) !== dis) continue;
        if (s.y < -pay || s.y > h + pay) continue;
        const yy = cizimKeskinY(s.y, ctx.lineWidth);
        ctx.moveTo(Math.max(-pay, minX), yy);
        ctx.lineTo(Math.min(w + pay, maxX), yy);
      }
      for (const s of xCizgiler) {
        if ((s.oran === 0 || s.oran === 1) !== dis) continue;
        if (s.x < -pay || s.x > w + pay) continue;
        const xx = cizimKeskinX(s.x, ctx.lineWidth);
        ctx.moveTo(xx, Math.max(-pay, minY));
        ctx.lineTo(xx, Math.min(h + pay, maxY));
      }
      ctx.stroke();
      ctx.restore();
    };
    ciz(false);
    ciz(true);

    // Görünür kenarlara Türkçe ondalık oran etiketleri (çakışmayı önle: ≥ 14 px aralık).
    const ex = Math.max(4, Math.min(w - 36, minX + 4));
    let sonY = -Infinity;
    for (const s of [...yCizgiler].sort((a, b) => a.y - b.y)) {
      if (s.y < 10 || s.y > h - 10 || s.y - sonY < 14) continue;
      sonY = s.y;
      gannEtiketCiz(ctx, gannOranYaz(s.oran), ex, s.y, stil.renk, "left", "middle");
    }
    const ey = Math.max(14, Math.min(h - 6, maxY - 4));
    let sonX = -Infinity;
    for (const s of [...xCizgiler].sort((a, b) => a.x - b.x)) {
      if (s.x < 18 || s.x > w - 18 || s.x - sonX < 32) continue;
      sonX = s.x;
      gannEtiketCiz(ctx, gannOranYaz(s.oran), s.x, ey, stil.renk, "center", "bottom");
    }
  },
  isabet(c, x, y) {
    const u = gannUclar(c);
    if (!u) return null;
    const minX = Math.min(u.x0, u.x1), maxX = Math.max(u.x0, u.x1);
    const minY = Math.min(u.y0, u.y1), maxY = Math.max(u.y0, u.y1);
    return x >= minX - YAKINLIK && x <= maxX + YAKINLIK && y >= minY - YAKINLIK && y <= maxY + YAKINLIK ? "govde" : null;
  },
});

modulHazir("gann");
