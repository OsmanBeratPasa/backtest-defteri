"use strict";

// Tur 50: Dirgen araçları ("Çizgi araçları" > "Dirgenler"). Hepsi 3 noktayla (nokta: "cok", enAz=enCok=3) çizilir.
//   Dirgen (Andrews)     P0 kök; P1–P2 orta noktasına uzanan orta çizgi + ±0,5 ve ±1 paralelleri, arası dolgulu.
//   Schiff dirgeni       kök (P0.x, (P0.y + P1.y) / 2); diğerleri Andrews gibi.
//   Değiştirilmiş Schiff kök ((P0.x + P1.x) / 2, (P0.y + P1.y) / 2); diğerleri Andrews gibi.
//   İç dirgen            kök P0; taban uçları M01 (P0–P1 orta) ve P2; orta çizgi P0'dan M01–P2 ortasına uzanır.
// Tuvalin çok dışındaki koordinatlarda donma olmaması için ışın, doğru parçası ve dolgu şeritleri kırpılır.

const DIRGEN_SEVIYELER = [-1, -0.5, 0, 0.5, 1];
const DIRGEN_VARSAYILAN_STIL = {
  renk: "var(--m-gosterge-1)",
  kalinlik: 1.5,
  cizgi: "duz",
  dolgu: "var(--m-gosterge-1)",
  dolguSaydamlik: 0.1,
};
const DIRGEN_STIL_ALANLARI = [
  { alan: "renk", tip: "renk", ad: "Çizgi" },
  { alan: "dolgu", tip: "dolgu", ad: "Dolgu", saydamlik: "dolguSaydamlik" },
  { alan: "kalinlik", tip: "kalinlik" },
  { alan: "cizgi", tip: "cizgi" },
];
const DIRGEN_IKON = {
  dirgen: '<path d="M3 16l6-6M7 4l10-1M10 17l7-7M5 9l10 1M7.5 11.5L16 3" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<circle cx="3" cy="16" r="1.4" fill="currentColor"/><circle cx="7" cy="4" r="1.3" fill="currentColor"/><circle cx="10" cy="17" r="1.3" fill="currentColor"/>',
  schiff: '<path d="M3 10l6-1M7 4l10-1M10 17l7-7M7 4l3 13" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M3 16V10" stroke="currentColor" stroke-width="1.1" stroke-dasharray="1.8 1.5"/>' +
    '<circle cx="3" cy="16" r="1.4" fill="currentColor"/><circle cx="7" cy="4" r="1.3" fill="currentColor"/><circle cx="10" cy="17" r="1.3" fill="currentColor"/>',
  "schiff-degis": '<path d="M5 10l12-4M7 4l10-3.3M10 17l7-2.3M7 4l3 13" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M3 16L7 4" stroke="currentColor" stroke-width="1.1" stroke-dasharray="1.8 1.5"/>' +
    '<circle cx="3" cy="16" r="1.4" fill="currentColor"/><circle cx="5" cy="10" r="1.3" fill="currentColor"/>',
  "ic-dirgen": '<path d="M3 16L16.5 4.5M5 10l11.5-9.5M10 17l6.5-5.5M5 10l5 7" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M3 16L7 4" stroke="currentColor" stroke-width="1.1" stroke-dasharray="1.8 1.5"/>' +
    '<circle cx="3" cy="16" r="1.4" fill="currentColor"/><circle cx="7" cy="4" r="1.3" fill="currentColor"/><circle cx="10" cy="17" r="1.3" fill="currentColor"/>',
};

// Saf hesap: 3 noktadan dirgen geometrisi (kök, taban uçları u/v, orta nokta, yön ve 5 kol).
function dirgenHesapla(tip, p0, p1, p2) {
  if (!p0 || !p1 || !p2) return null;
  if (![p0.x, p0.y, p1.x, p1.y, p2.x, p2.y].every(Number.isFinite)) return null;
  const m01 = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
  const u = tip === "ic-dirgen" ? m01 : { x: p1.x, y: p1.y };
  const v = { x: p2.x, y: p2.y };
  const orta = { x: (u.x + v.x) / 2, y: (u.y + v.y) / 2 };
  let o;
  if (tip === "schiff") o = { x: p0.x, y: (p0.y + p1.y) / 2 };
  else if (tip === "schiff-degis") o = m01;
  else o = { x: p0.x, y: p0.y };
  const yon = { x: orta.x - o.x, y: orta.y - o.y };
  const hx = (u.x - v.x) / 2, hy = (u.y - v.y) / 2;
  const kollar = DIRGEN_SEVIYELER.map((oran) => ({
    oran,
    bas: oran === 0 ? { x: o.x, y: o.y } : { x: orta.x + oran * hx, y: orta.y + oran * hy },
    yon,
  }));
  return { tip, o, u, v, orta, yon, kollar };
}

// Liang–Barsky: (ax, ay) noktasından (dx, dy) yönlü ışını [-pay, w + pay] × [-pay, h + pay] kutusuna kırpar.
function dirgenIsinKirp(ax, ay, dx, dy, genislik, yukseklik, pay = 4) {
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

// Liang–Barsky: doğru parçasını [-pay, w + pay] × [-pay, h + pay] kutusuna kırpar.
function dirgenParcaKirp(x0, y0, x1, y1, genislik, yukseklik, pay = 4) {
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

// Sutherland–Hodgman: çokgeni [-pay, w + pay] × [-pay, h + pay] dikdörtgenine kırpar.
function dirgenCokgenKirp(noktalar, genislik, yukseklik, pay = 4) {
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

// a1 ve a2 noktalarından `yon` doğrultusunda uzanan iki ışının arasını tuvale kırpılmış sonlu çokgene çevirir.
function dirgenSeritCokgeni(a1, a2, yon, genislik, yukseklik, pay = 4) {
  const boy = Math.hypot(yon.x, yon.y);
  if (boy < 1e-9 || !Number.isFinite(boy)) return [];
  const ux = yon.x / boy, uy = yon.y / boy;
  const sol = -pay, sag = genislik + pay, ust = -pay, alt = yukseklik + pay;
  const koseler = [
    { x: sol, y: ust }, { x: sag, y: ust },
    { x: sag, y: alt }, { x: sol, y: alt },
  ];
  let enBuyuk = 0;
  for (const ref of [a1, a2]) {
    for (const k of koseler) {
      const t = (k.x - ref.x) * ux + (k.y - ref.y) * uy;
      if (t > enBuyuk) enBuyuk = t;
    }
  }
  if (enBuyuk <= 0) return [];
  const marj = Math.hypot(genislik + 2 * pay, yukseklik + 2 * pay);
  const t1 = enBuyuk + marj;
  const b1 = { x: a1.x + ux * t1, y: a1.y + uy * t1 };
  const b2 = { x: a2.x + ux * t1, y: a2.y + uy * t1 };
  return dirgenCokgenKirp([a1, b1, b2, a2], genislik, yukseklik, pay);
}

// Noktanın (ax, ay) + k*(dx, dy) ışınına ya da doğru parçasına en kısa piksel uzaklığı.
function dirgenUzaklik(x, y, ax, ay, dx, dy, isinMi) {
  const boy2 = dx * dx + dy * dy;
  if (boy2 < 1e-12 || !Number.isFinite(boy2)) return uzaklik(x, y, ax, ay);
  let k = ((x - ax) * dx + (y - ay) * dy) / boy2;
  k = isinMi ? Math.max(0, k) : Math.max(0, Math.min(1, k));
  return uzaklik(x, y, ax + k * dx, ay + k * dy);
}

function dirgenNoktalari(c) {
  if (!Array.isArray(c?.n) || c.n.length < 2) return null;
  const p = c.n.map((n) => ({ x: xHesapla(n.t), y: yHesapla(n.p) }));
  return p.every((q) => q.x != null && q.y != null && Number.isFinite(q.x) && Number.isFinite(q.y)) ? p : null;
}

function dirgenDolguCiz(ctx, cokgen, renk, opaklik) {
  if (cokgen.length < 3 || opaklik <= 0) return;
  ctx.fillStyle = cizimRgba(renk, opaklik);
  ctx.beginPath();
  ctx.moveTo(cokgen[0].x, cokgen[0].y);
  for (let i = 1; i < cokgen.length; i++) ctx.lineTo(cokgen[i].x, cokgen[i].y);
  ctx.closePath();
  ctx.fill();
}

function dirgenCiz(ctx, c, boyut, secili, stil, tip) {
  const p = dirgenNoktalari(c);
  if (!p) return;
  const w = boyut.width, h = boyut.height;
  if (p.length < 3) {
    const k = dirgenParcaKirp(p[0].x, p[0].y, p[1].x, p[1].y, w, h, 4);
    if (!k) return;
    cizgiUygula(ctx, stil, secili ? 1 : 0);
    ctx.beginPath();
    ctx.moveTo(k.ax, k.ay);
    ctx.lineTo(k.bx, k.by);
    ctx.stroke();
    return;
  }
  const g = dirgenHesapla(tip, p[0], p[1], p[2]);
  if (!g) return;
  const pay = Math.max(4, (Number(stil.kalinlik) || 1.5) + 4);
  const opaklik = Number.isFinite(Number(stil.dolguSaydamlik)) ? Number(stil.dolguSaydamlik) : DIRGEN_VARSAYILAN_STIL.dolguSaydamlik;
  const dolguRenk = stil.dolgu || stil.renk;
  if (opaklik > 0) {
    dirgenDolguCiz(ctx, dirgenSeritCokgeni(g.kollar[0].bas, g.kollar[4].bas, g.yon, w, h, pay), dolguRenk, opaklik);
    dirgenDolguCiz(ctx, dirgenSeritCokgeni(g.kollar[1].bas, g.kollar[3].bas, g.yon, w, h, pay), dolguRenk, opaklik * 0.65);
  }
  // Taban u–v bağlantısı ve Schiff / İç dirgende P0–P1 yardımcı çizgisi.
  ctx.save();
  ctx.setLineDash([4, 4]);
  ctx.lineWidth = 1;
  ctx.strokeStyle = cizimRgba(stil.renk, 0.55);
  const taban = dirgenParcaKirp(g.u.x, g.u.y, g.v.x, g.v.y, w, h, pay);
  if (taban) {
    ctx.beginPath();
    ctx.moveTo(taban.ax, taban.ay);
    ctx.lineTo(taban.bx, taban.by);
    ctx.stroke();
  }
  if (tip !== "dirgen") {
    const yard = dirgenParcaKirp(p[0].x, p[0].y, p[1].x, p[1].y, w, h, pay);
    if (yard) {
      ctx.beginPath();
      ctx.moveTo(yard.ax, yard.ay);
      ctx.lineTo(yard.bx, yard.by);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Ana kollar (0, -1, +1)
  cizgiUygula(ctx, stil, secili ? 1 : 0);
  ctx.beginPath();
  for (const kol of g.kollar) {
    if (kol.oran !== 0 && Math.abs(kol.oran) !== 1) continue;
    const k = dirgenIsinKirp(kol.bas.x, kol.bas.y, kol.yon.x, kol.yon.y, w, h, pay);
    if (!k) continue;
    let { ax, ay, bx, by } = k;
    if (Math.abs(ay - by) < 1e-6) ay = by = cizimKeskinY(ay, ctx.lineWidth);
    if (Math.abs(ax - bx) < 1e-6) ax = bx = cizimKeskinX(ax, ctx.lineWidth);
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
  }
  ctx.stroke();

  // İç paraleller (-0,5 ve +0,5)
  ctx.save();
  const icStil = { ...stil, cizgi: !stil.cizgi || stil.cizgi === "duz" ? "kesik" : stil.cizgi };
  cizgiUygula(ctx, icStil, secili ? 0.5 : 0);
  ctx.strokeStyle = cizimRgba(stil.renk, 0.78);
  ctx.lineWidth = Math.max(1, (Number(stil.kalinlik) || 1.5) * 0.8 + (secili ? 0.5 : 0));
  ctx.beginPath();
  for (const kol of g.kollar) {
    if (Math.abs(kol.oran) !== 0.5) continue;
    const k = dirgenIsinKirp(kol.bas.x, kol.bas.y, kol.yon.x, kol.yon.y, w, h, pay);
    if (!k) continue;
    let { ax, ay, bx, by } = k;
    if (Math.abs(ay - by) < 1e-6) ay = by = cizimKeskinY(ay, ctx.lineWidth);
    if (Math.abs(ax - bx) < 1e-6) ax = bx = cizimKeskinX(ax, ctx.lineWidth);
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
  }
  ctx.stroke();
  ctx.restore();
}

function dirgenIsabet(c, x, y, tip) {
  const p = dirgenNoktalari(c);
  if (!p || p.length < 3) return null;
  const g = dirgenHesapla(tip, p[0], p[1], p[2]);
  if (!g) return null;
  for (const kol of g.kollar) {
    if (dirgenUzaklik(x, y, kol.bas.x, kol.bas.y, kol.yon.x, kol.yon.y, true) <= YAKINLIK) return "govde";
  }
  if (dirgenUzaklik(x, y, g.u.x, g.u.y, g.v.x - g.u.x, g.v.y - g.u.y, false) <= YAKINLIK) return "govde";
  if (tip !== "dirgen" && dirgenUzaklik(x, y, p[0].x, p[0].y, p[1].x - p[0].x, p[1].y - p[0].y, false) <= YAKINLIK) return "govde";
  return null;
}

function dirgenTuru(tip, ozellik) {
  return {
    kategori: "cizgiler",
    bolum: "Dirgenler",
    nokta: "cok",
    enAz: 3,
    enCok: 3,
    varsayilanStil: DIRGEN_VARSAYILAN_STIL,
    stilAlanlari: DIRGEN_STIL_ALANLARI,
    tutamaklar: (c) => c.n.map((_, i) => tut(c, i, i)),
    dogrula: (c) => c.n.length === 3,
    ciz(ctx, c, boyut, secili, stil) { dirgenCiz(ctx, c, boyut, secili, stil, tip); },
    isabet(c, x, y) { return dirgenIsabet(c, x, y, tip); },
    ...ozellik,
  };
}

cizim.turEkle("dirgen", dirgenTuru("dirgen", {
  ad: "Dirgen",
  aracAdi: "Dirgen (Andrews)",
  ikon: DIRGEN_IKON.dirgen,
  sira: 20,
  ipucuEk: "3 tık: kök ve iki kanal ucu; orta çizgi ile 0,5 ve 1 paralelleri",
}));
cizim.turEkle("schiff", dirgenTuru("schiff", {
  ad: "Schiff dirgeni",
  ikon: DIRGEN_IKON.schiff,
  sira: 21,
  ipucuEk: "3 tık: kök ilk iki noktanın fiyat ortasına kayar",
}));
cizim.turEkle("schiff-degis", dirgenTuru("schiff-degis", {
  ad: "Değiştirilmiş Schiff",
  ikon: DIRGEN_IKON["schiff-degis"],
  sira: 22,
  ipucuEk: "3 tık: kök ilk iki noktanın tam ortasına kayar",
}));
cizim.turEkle("ic-dirgen", dirgenTuru("ic-dirgen", {
  ad: "İç dirgen",
  ikon: DIRGEN_IKON["ic-dirgen"],
  sira: 23,
  ipucuEk: "3 tık: taban çizgisi P0–P1 ortasından P2'ye kurulur",
}));

modulHazir("dirgen");
