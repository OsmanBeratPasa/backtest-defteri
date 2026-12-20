"use strict";

// Tur 50: Ek Fibonacci araçları ("Fibonacci" > "Diğer").
//   Fibonacci kanalı                3 nokta (taban P0–P1, paralel ofset P2)
//   Fibonacci hız direnç yelpazesi  2 nokta (fiyat ve zaman ışınları)
//   Fibonacci yayları               2 nokta (ekran pikselinde yarım yaylar)
//   Fibonacci daireleri             2 nokta (ekran pikselinde tam daireler)
//   Fibonacci kaması                3 nokta (P0 tepe, P1 ve P2 iki kol; aralarında yaylar)
//   Trend tabanlı Fibonacci zamanı  3 nokta (birim = P1 − P0, P2'den itibaren dikey çizgiler)
// Oranlar: 0,236 · 0,382 · 0,5 · 0,618 · 0,786 · 1 · 1,618. Etiketler Türkçe ondalık.
// Daire/yay çok büyük yarıçapta (r > 8000) donmaması için kutu kenarlarıyla kesişim parçaları hâlinde çizilir.

const FIBEK_ORANLAR = [0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618];
const FIBEK_TAM_ORANLAR = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618];
const FIBEK_ZAMAN_ORANLAR = [0, 0.236, 0.382, 0.5, 0.618, 0.786];
const FIBEK_YAZI = `11px ${YAZI_TIPI}`;
const FIBEK_BUYUK_R = 8000;
const FIBEK_VARSAYILAN_STIL = {
  renk: "var(--m-gosterge-1)",
  kalinlik: 1.5,
  cizgi: "duz",
  dolgu: "var(--m-gosterge-1)",
  dolguSaydamlik: 0.08,
};
const FIBEK_STIL_ALANLARI = [
  { alan: "renk", tip: "renk", ad: "Çizgi" },
  { alan: "dolgu", tip: "dolgu", ad: "Dolgu", saydamlik: "dolguSaydamlik" },
  { alan: "kalinlik", tip: "kalinlik" },
  { alan: "cizgi", tip: "cizgi" },
];
const FIBEK_ZAMAN_ALANLARI = [
  { alan: "renk", tip: "renk", ad: "Çizgi" },
  { alan: "kalinlik", tip: "kalinlik" },
  { alan: "cizgi", tip: "cizgi" },
];
const FIBEK_IKON = {
  kanal: '<path d="M2.5 13L13.5 4M4.5 15.5L15.5 6.5M6.5 18L17.5 9" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>' +
    '<circle cx="2.5" cy="13" r="1.2" fill="currentColor"/><circle cx="13.5" cy="4" r="1.2" fill="currentColor"/><circle cx="6.5" cy="18" r="1.2" fill="currentColor"/>',
  yelpaze: '<path d="M3 16L17 4M3 16L17 8.5M3 16L17 13M3 16L12 3" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>' +
    '<path d="M3 16h14V4" fill="none" stroke="currentColor" stroke-width="0.9" stroke-dasharray="1.8 1.4" opacity="0.7"/>' +
    '<circle cx="3" cy="16" r="1.3" fill="currentColor"/>',
  yay: '<path d="M6.5 15a4 4 0 017 0M4 15a6.5 6.5 0 0112 0M2 15a8.5 8.5 0 0116 0" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>' +
    '<path d="M10 15V6.5" stroke="currentColor" stroke-width="0.9" stroke-dasharray="1.8 1.4"/>' +
    '<circle cx="10" cy="15" r="1.3" fill="currentColor"/>',
  daire: '<circle cx="10" cy="10" r="2.8" fill="none" stroke="currentColor" stroke-width="1.2"/>' +
    '<circle cx="10" cy="10" r="5.5" fill="none" stroke="currentColor" stroke-width="1.1"/>' +
    '<circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" stroke-width="1"/>' +
    '<circle cx="10" cy="10" r="1.1" fill="currentColor"/>',
  kama: '<path d="M3 16L16.5 5M3 16L17 15.5" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>' +
    '<path d="M8.5 11.6A7 7 0 0110 15.8M11.6 9A11 11 0 0114 15.6" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/>' +
    '<circle cx="3" cy="16" r="1.3" fill="currentColor"/>',
  "trend-zaman": '<path d="M6 3v14M9.5 3v14M13.5 3v14M17 3v14" stroke="currentColor" stroke-width="1.2"/>' +
    '<path d="M2.5 12L5 7l1 5" fill="none" stroke="currentColor" stroke-width="1.1" stroke-dasharray="1.6 1.3"/>' +
    '<circle cx="2.5" cy="12" r="1.1" fill="currentColor"/><circle cx="6" cy="12" r="1.1" fill="currentColor"/>',
};

const fibEkOranYaz = (v) => String(Number(v.toFixed(4))).replace(".", ",").replace("-", "−");

// ─── Saf hesap işlevleri ─────────────────────────────────────────────────────
function fibEkKanalHesapla(p0, p1, p2, oranlar = FIBEK_TAM_ORANLAR) {
  if (!p0 || !p1 || !p2 || ![p0.x, p0.y, p1.x, p1.y, p2.x, p2.y].every(Number.isFinite)) return [];
  const dxx = p1.x - p0.x, dyy = p1.y - p0.y;
  if (Math.abs(dxx) > 1e-9) {
    const yTaban = p0.y + (dyy * (p2.x - p0.x)) / dxx;
    const dy = p2.y - yTaban;
    return oranlar.map((oran) => ({
      oran,
      a: { x: p0.x, y: p0.y + oran * dy },
      b: { x: p1.x, y: p1.y + oran * dy },
    }));
  }
  const dx = p2.x - p0.x;
  return oranlar.map((oran) => ({
    oran,
    a: { x: p0.x + oran * dx, y: p0.y },
    b: { x: p1.x + oran * dx, y: p1.y },
  }));
}

function fibEkYelpazeHesapla(x0, y0, x1, y1, oranlar = FIBEK_TAM_ORANLAR) {
  if (![x0, y0, x1, y1].every(Number.isFinite)) return { fiyat: [], zaman: [] };
  const dx = x1 - x0, dy = y1 - y0;
  if (Math.abs(dx) < 1e-9 && Math.abs(dy) < 1e-9) return { fiyat: [], zaman: [] };
  return {
    fiyat: oranlar.map((oran) => ({ oran, x0, y0, dx, dy: oran * dy })),
    zaman: FIBEK_ZAMAN_ORANLAR.map((oran) => ({ oran, x0, y0, dx: oran * dx, dy })),
  };
}

function fibEkYayHesapla(x0, y0, x1, y1, oranlar = FIBEK_ORANLAR) {
  if (![x0, y0, x1, y1].every(Number.isFinite)) return null;
  const r = Math.hypot(x1 - x0, y1 - y0);
  if (!Number.isFinite(r)) return null;
  const aci = Math.atan2(y1 - y0, x1 - x0);
  return {
    cx: x0,
    cy: y0,
    r,
    aci,
    basAci: aci - Math.PI / 2,
    bitAci: aci + Math.PI / 2,
    yaylar: oranlar.map((oran) => ({ oran, yaricap: r * oran })),
  };
}

function fibEkDaireHesapla(x0, y0, x1, y1, oranlar = FIBEK_ORANLAR) {
  if (![x0, y0, x1, y1].every(Number.isFinite)) return null;
  const r = Math.hypot(x1 - x0, y1 - y0);
  if (!Number.isFinite(r)) return null;
  const aci = Math.atan2(y1 - y0, x1 - x0);
  return {
    cx: x0,
    cy: y0,
    r,
    aci,
    daireler: oranlar.map((oran) => ({ oran, yaricap: r * oran })),
  };
}

function fibEkKamaHesapla(p0, p1, p2, oranlar = FIBEK_ORANLAR) {
  if (!p0 || !p1 || !p2 || ![p0.x, p0.y, p1.x, p1.y, p2.x, p2.y].every(Number.isFinite)) return null;
  const l1 = Math.hypot(p1.x - p0.x, p1.y - p0.y);
  const l2 = Math.hypot(p2.x - p0.x, p2.y - p0.y);
  const r = Math.max(l1, l2);
  if (!Number.isFinite(r)) return null;
  const aci1 = Math.atan2(p1.y - p0.y, p1.x - p0.x);
  const aci2 = Math.atan2(p2.y - p0.y, p2.x - p0.x);
  let dAci = aci2 - aci1;
  while (dAci <= -Math.PI) dAci += Math.PI * 2;
  while (dAci > Math.PI) dAci -= Math.PI * 2;
  const basAci = dAci >= 0 ? aci1 : aci2;
  const bitAci = basAci + Math.abs(dAci);
  return {
    cx: p0.x,
    cy: p0.y,
    r,
    aci1,
    aci2,
    basAci,
    bitAci,
    yaylar: oranlar.map((oran) => ({ oran, yaricap: r * oran })),
  };
}

function fibEkTrendZamanHesapla(j0, j1, j2, oranlar = FIBEK_TAM_ORANLAR) {
  if (![j0, j1, j2].every(Number.isFinite)) return [];
  const birim = j1 - j0;
  return oranlar.map((oran) => ({ oran, j: j2 + oran * birim }));
}

// ─── Kırpma ve geometri yardımcıları ─────────────────────────────────────────
function fibEkIsinKirp(ax, ay, dx, dy, genislik, yukseklik, pay = 4) {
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

function fibEkParcaKirp(x0, y0, x1, y1, genislik, yukseklik, pay = 4) {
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

function fibEkCokgenKirp(noktalar, genislik, yukseklik, pay = 4) {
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

function fibEkUzaklik(x, y, ax, ay, dx, dy, isinMi) {
  const boy2 = dx * dx + dy * dy;
  if (boy2 < 1e-12 || !Number.isFinite(boy2)) return uzaklik(x, y, ax, ay);
  let k = ((x - ax) * dx + (y - ay) * dy) / boy2;
  k = isinMi ? Math.max(0, k) : Math.max(0, Math.min(1, k));
  return uzaklik(x, y, ax + k * dx, ay + k * dy);
}

// Çemberin [basAci, bitAci] yayının [−pay, w+pay] × [−pay, h+pay] kutusunu kesme olasılığı.
function fibEkCemberGorunur(cx, cy, r, genislik, yukseklik, pay = 6) {
  if (![cx, cy, r, genislik, yukseklik].every(Number.isFinite) || r < 0.5) return false;
  const sol = -pay, sag = genislik + pay, ust = -pay, alt = yukseklik + pay;
  const yakinX = Math.max(sol, Math.min(sag, cx));
  const yakinY = Math.max(ust, Math.min(alt, cy));
  const enKisa = Math.hypot(cx - yakinX, cy - yakinY);
  if (enKisa > r) return false;
  const uzakX = Math.max(Math.abs(cx - sol), Math.abs(cx - sag));
  const uzakY = Math.max(Math.abs(cy - ust), Math.abs(cy - alt));
  const enUzun = Math.hypot(uzakX, uzakY);
  return r <= enUzun;
}

function fibEkAciNorm(a) {
  let x = a % (Math.PI * 2);
  if (x < 0) x += Math.PI * 2;
  return x;
}

function fibEkAciArada(aci, basAci, bitAci) {
  const span = bitAci - basAci;
  if (span >= Math.PI * 2 - 1e-9) return true;
  if (span <= 0) return false;
  const d = fibEkAciNorm(aci - basAci);
  return d <= span + 1e-6;
}

// Çok büyük çemberleri (r > 8000) tuvalin 4 kenarıyla kesişim parçaları hâlinde çizer (donmayı önler).
function fibEkCemberCiz(ctx, cx, cy, r, basAci, bitAci, tamCember, genislik, yukseklik, pay = 6) {
  if (!fibEkCemberGorunur(cx, cy, r, genislik, yukseklik, pay)) return false;
  if (r <= FIBEK_BUYUK_R) {
    ctx.beginPath();
    if (tamCember) ctx.arc(cx, cy, r, 0, Math.PI * 2);
    else ctx.arc(cx, cy, r, basAci, bitAci, false);
    ctx.stroke();
    return true;
  }
  const sol = -pay, sag = genislik + pay, ust = -pay, alt = yukseklik + pay;
  const acilar = [];
  const kesisimEkle = (x, y) => {
    const a = Math.atan2(y - cy, x - cx);
    if (tamCember || fibEkAciArada(a, basAci, bitAci)) acilar.push(fibEkAciNorm(tamCember ? a : a - basAci));
  };
  for (const xx of [sol, sag]) {
    const d = r * r - (xx - cx) ** 2;
    if (d >= 0) {
      const k = Math.sqrt(d);
      if (cy - k >= ust && cy - k <= alt) kesisimEkle(xx, cy - k);
      if (cy + k >= ust && cy + k <= alt) kesisimEkle(xx, cy + k);
    }
  }
  for (const yy of [ust, alt]) {
    const d = r * r - (yy - cy) ** 2;
    if (d >= 0) {
      const k = Math.sqrt(d);
      if (cx - k >= sol && cx - k <= sag) kesisimEkle(cx - k, yy);
      if (cx + k >= sol && cx + k <= sag) kesisimEkle(cx + k, yy);
    }
  }
  if (!tamCember) {
    const s = Math.max(0, bitAci - basAci);
    acilar.push(0, s);
  }
  if (acilar.length < 2) return false;
  acilar.sort((a, b) => a - b);
  const tekil = [acilar[0]];
  for (let i = 1; i < acilar.length; i++) if (acilar[i] - tekil[tekil.length - 1] > 1e-7) tekil.push(acilar[i]);
  const baz = tamCember ? 0 : basAci;
  const parcaSayisi = tamCember ? tekil.length : tekil.length - 1;
  let cizildi = false;
  for (let i = 0; i < parcaSayisi; i++) {
    const a0 = baz + tekil[i];
    const a1 = i === tekil.length - 1 ? baz + tekil[0] + Math.PI * 2 : baz + tekil[i + 1];
    const orta = (a0 + a1) / 2;
    const mx = cx + r * Math.cos(orta), my = cy + r * Math.sin(orta);
    if (mx < sol || mx > sag || my < ust || my > alt) continue;
    const adim = 24;
    ctx.beginPath();
    for (let k = 0; k <= adim; k++) {
      const a = a0 + ((a1 - a0) * k) / adim;
      const px = cx + r * Math.cos(a), py = cy + r * Math.sin(a);
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    cizildi = true;
  }
  return cizildi;
}

function fibEkNoktalar(c, enAz = 2) {
  if (!Array.isArray(c?.n) || c.n.length < enAz) return null;
  const liste = c.n.map((n) => ({ x: xHesapla(n.t), y: yHesapla(n.p) }));
  return liste.every((q) => q.x != null && q.y != null && Number.isFinite(q.x) && Number.isFinite(q.y)) ? liste : null;
}

function fibEkEtiketCiz(ctx, metin, x, y, renk, hiza = "center", dikey = "middle") {
  ctx.font = FIBEK_YAZI;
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

function fibEkDolguCiz(ctx, cokgen, renk, opaklik) {
  if (cokgen.length < 3 || opaklik <= 0) return;
  ctx.fillStyle = cizimRgba(renk, opaklik);
  ctx.beginPath();
  ctx.moveTo(cokgen[0].x, cokgen[0].y);
  for (let i = 1; i < cokgen.length; i++) ctx.lineTo(cokgen[i].x, cokgen[i].y);
  ctx.closePath();
  ctx.fill();
}

function fibEkYakinEtiketEngeli(etiketler, x, y, esik = 14) {
  return etiketler.some((e) => Math.hypot(e.x - x, e.y - y) < esik);
}

// ─── 1) Fibonacci kanalı (3 nokta) ───────────────────────────────────────────
cizim.turEkle("fib-kanal", {
  ad: "Fibonacci kanalı",
  ikon: FIBEK_IKON.kanal,
  kategori: "fibonacci",
  bolum: "Diğer",
  sira: 50,
  ipucuEk: "3 tık: taban çizgisi ve paralel kanal yüksekliği",
  nokta: "cok",
  enAz: 3,
  enCok: 3,
  varsayilanStil: FIBEK_VARSAYILAN_STIL,
  stilAlanlari: FIBEK_STIL_ALANLARI,
  tutamaklar: (c) => c.n.map((_, i) => tut(c, i, i)),
  dogrula: (c) => c.n.length === 3,
  ciz(ctx, c, boyut, secili, stil) {
    const p = fibEkNoktalar(c, 2);
    if (!p) return;
    const w = boyut.width, h = boyut.height;
    if (p.length < 3) {
      const k = fibEkParcaKirp(p[0].x, p[0].y, p[1].x, p[1].y, w, h, 4);
      if (!k) return;
      cizgiUygula(ctx, stil, secili ? 1 : 0);
      ctx.beginPath();
      ctx.moveTo(k.ax, k.ay);
      ctx.lineTo(k.bx, k.by);
      ctx.stroke();
      return;
    }
    const hatlar = fibEkKanalHesapla(p[0], p[1], p[2], FIBEK_TAM_ORANLAR);
    if (!hatlar.length) return;
    const pay = Math.max(4, (Number(stil.kalinlik) || 1.5) + 4);
    const opaklik = Number.isFinite(Number(stil.dolguSaydamlik)) ? Number(stil.dolguSaydamlik) : FIBEK_VARSAYILAN_STIL.dolguSaydamlik;
    if (opaklik > 0) {
      const dolguRenk = stil.dolgu || stil.renk;
      const h0 = hatlar.find((x) => x.oran === 0);
      const h1 = hatlar.find((x) => x.oran === 1);
      const h1618 = hatlar.find((x) => x.oran === 1.618);
      if (h0 && h1) fibEkDolguCiz(ctx, fibEkCokgenKirp([h0.a, h0.b, h1.b, h1.a], w, h, pay), dolguRenk, opaklik);
      if (h1 && h1618) fibEkDolguCiz(ctx, fibEkCokgenKirp([h1.a, h1.b, h1618.b, h1618.a], w, h, pay), dolguRenk, opaklik * 0.55);
    }
    const etiketler = [];
    for (const s of hatlar) {
      const k = fibEkParcaKirp(s.a.x, s.a.y, s.b.x, s.b.y, w, h, pay);
      if (!k) continue;
      const ana = s.oran === 0 || s.oran === 1 || s.oran === 0.618;
      ctx.save();
      cizgiUygula(ctx, stil, ana ? (secili ? 1 : 0) : 0);
      if (!ana) {
        ctx.strokeStyle = cizimRgba(stil.renk, 0.72);
        ctx.lineWidth = Math.max(1, (Number(stil.kalinlik) || 1.5) * 0.8 + (secili ? 0.5 : 0));
      }
      ctx.beginPath();
      ctx.moveTo(k.ax, k.ay);
      ctx.lineTo(k.bx, k.by);
      ctx.stroke();
      ctx.restore();
      const sagX = k.bx >= k.ax ? k.bx : k.ax;
      const sagY = k.bx >= k.ax ? k.by : k.ay;
      const lx = Math.max(20, Math.min(w - 6, sagX - 4));
      const ly = Math.max(10, Math.min(h - 10, sagY - 2));
      if (!fibEkYakinEtiketEngeli(etiketler, lx, ly, 13)) {
        etiketler.push({ x: lx, y: ly });
        fibEkEtiketCiz(ctx, fibEkOranYaz(s.oran), lx, ly, stil.renk, "right", "bottom");
      }
    }
  },
  isabet(c, x, y) {
    const p = fibEkNoktalar(c, 3);
    if (!p) return null;
    for (const s of fibEkKanalHesapla(p[0], p[1], p[2], FIBEK_TAM_ORANLAR)) {
      if (fibEkUzaklik(x, y, s.a.x, s.a.y, s.b.x - s.a.x, s.b.y - s.a.y, false) <= YAKINLIK) return "govde";
    }
    return null;
  },
});

// ─── 2) Fibonacci hız direnç yelpazesi (2 nokta) ─────────────────────────────
cizim.turEkle("fib-yelpaze", {
  ad: "Fibonacci hız direnç yelpazesi",
  ikon: FIBEK_IKON.yelpaze,
  kategori: "fibonacci",
  bolum: "Diğer",
  sira: 51,
  ipucuEk: "2 tık: fiyat ve zaman oranı ışınları",
  nokta: 2,
  varsayilanStil: FIBEK_VARSAYILAN_STIL,
  stilAlanlari: FIBEK_STIL_ALANLARI,
  tutamaklar: (c) => [tut(c, 0, 0), tut(c, 1, 1)],
  ciz(ctx, c, boyut, secili, stil) {
    const p = fibEkNoktalar(c, 2);
    if (!p) return;
    const w = boyut.width, h = boyut.height;
    const y = fibEkYelpazeHesapla(p[0].x, p[0].y, p[1].x, p[1].y, FIBEK_TAM_ORANLAR);
    if (!y.fiyat.length) return;
    const pay = Math.max(4, (Number(stil.kalinlik) || 1.5) + 4);
    const opaklik = Number.isFinite(Number(stil.dolguSaydamlik)) ? Number(stil.dolguSaydamlik) : FIBEK_VARSAYILAN_STIL.dolguSaydamlik;
    const f0 = y.fiyat[0], f1 = y.fiyat.find((s) => s.oran === 1);
    if (opaklik > 0 && f0 && f1) {
      const b0 = Math.hypot(f0.dx, f0.dy), b1 = Math.hypot(f1.dx, f1.dy);
      if (b0 > 1e-9 && b1 > 1e-9) {
        const uzak = Math.hypot(w + Math.abs(p[0].x) + 20, h + Math.abs(p[0].y) + 20) + Math.hypot(w, h);
        const q1 = { x: p[0].x + (f0.dx / b0) * uzak, y: p[0].y + (f0.dy / b0) * uzak };
        const q2 = { x: p[0].x + (f1.dx / b1) * uzak, y: p[0].y + (f1.dy / b1) * uzak };
        fibEkDolguCiz(ctx, fibEkCokgenKirp([p[0], q1, q2], w, h, pay), stil.dolgu || stil.renk, opaklik);
      }
    }
    // P0–P1 yardımcı kutusu (kesik)
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.strokeStyle = cizimRgba(stil.renk, 0.5);
    for (const [ax, ay, bx, by] of [
      [p[0].x, p[0].y, p[1].x, p[0].y],
      [p[1].x, p[0].y, p[1].x, p[1].y],
      [p[0].x, p[0].y, p[0].x, p[1].y],
      [p[0].x, p[1].y, p[1].x, p[1].y],
    ]) {
      const k = fibEkParcaKirp(ax, ay, bx, by, w, h, pay);
      if (!k) continue;
      ctx.beginPath();
      ctx.moveTo(k.ax, k.ay);
      ctx.lineTo(k.bx, k.by);
      ctx.stroke();
    }
    ctx.restore();

    const etiketler = [];
    for (const s of y.fiyat) {
      const k = fibEkIsinKirp(s.x0, s.y0, s.dx, s.dy, w, h, pay);
      if (!k) continue;
      const ana = s.oran === 0 || s.oran === 1 || s.oran === 0.618;
      ctx.save();
      cizgiUygula(ctx, stil, ana ? (secili ? 1 : 0) : 0);
      if (!ana) {
        ctx.strokeStyle = cizimRgba(stil.renk, 0.72);
        ctx.lineWidth = Math.max(1, (Number(stil.kalinlik) || 1.5) * 0.8 + (secili ? 0.5 : 0));
      }
      ctx.beginPath();
      ctx.moveTo(k.ax, k.ay);
      ctx.lineTo(k.bx, k.by);
      ctx.stroke();
      ctx.restore();
      const lx = Math.max(20, Math.min(w - 20, k.bx - (k.bx - k.ax) * 0.05));
      const ly = Math.max(12, Math.min(h - 12, k.by - (k.by - k.ay) * 0.05));
      if (!fibEkYakinEtiketEngeli(etiketler, lx, ly, 16)) {
        etiketler.push({ x: lx, y: ly });
        fibEkEtiketCiz(ctx, fibEkOranYaz(s.oran), lx, ly, stil.renk);
      }
    }
    ctx.save();
    cizgiUygula(ctx, { ...stil, cizgi: "kesik" }, secili ? 0.5 : 0);
    ctx.strokeStyle = cizimRgba(stil.renk, 0.45);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const s of y.zaman) {
      if (s.oran === 0) continue;
      const k = fibEkIsinKirp(s.x0, s.y0, s.dx, s.dy, w, h, pay);
      if (!k) continue;
      ctx.moveTo(k.ax, k.ay);
      ctx.lineTo(k.bx, k.by);
    }
    ctx.stroke();
    ctx.restore();
  },
  isabet(c, x, y) {
    const p = fibEkNoktalar(c, 2);
    if (!p) return null;
    const yp = fibEkYelpazeHesapla(p[0].x, p[0].y, p[1].x, p[1].y, FIBEK_TAM_ORANLAR);
    for (const s of yp.fiyat) {
      if (fibEkUzaklik(x, y, s.x0, s.y0, s.dx, s.dy, true) <= YAKINLIK) return "govde";
    }
    for (const s of yp.zaman) {
      if (fibEkUzaklik(x, y, s.x0, s.y0, s.dx, s.dy, true) <= YAKINLIK) return "govde";
    }
    return null;
  },
});

// ─── 3) Fibonacci yayları (2 nokta, ekran pikselinde) ────────────────────────
cizim.turEkle("fib-yay", {
  ad: "Fibonacci yayları",
  ikon: FIBEK_IKON.yay,
  kategori: "fibonacci",
  bolum: "Diğer",
  sira: 52,
  ipucuEk: "2 tık: merkez ve yarıçap; ekran pikselinde yarım yaylar",
  nokta: 2,
  varsayilanStil: FIBEK_VARSAYILAN_STIL,
  stilAlanlari: FIBEK_STIL_ALANLARI,
  tutamaklar: (c) => [tut(c, 0, 0), tut(c, 1, 1)],
  ciz(ctx, c, boyut, secili, stil) {
    const p = fibEkNoktalar(c, 2);
    if (!p) return;
    const w = boyut.width, h = boyut.height;
    const y = fibEkYayHesapla(p[0].x, p[0].y, p[1].x, p[1].y, FIBEK_ORANLAR);
    if (!y || y.r < 0.5) return;
    const pay = Math.max(6, (Number(stil.kalinlik) || 1.5) + 4);
    const opaklik = Number.isFinite(Number(stil.dolguSaydamlik)) ? Number(stil.dolguSaydamlik) : FIBEK_VARSAYILAN_STIL.dolguSaydamlik;
    if (opaklik > 0 && y.r <= FIBEK_BUYUK_R && fibEkCemberGorunur(y.cx, y.cy, y.r, w, h, pay)) {
      ctx.fillStyle = cizimRgba(stil.dolgu || stil.renk, opaklik);
      ctx.beginPath();
      ctx.arc(y.cx, y.cy, y.r, y.basAci, y.bitAci, false);
      ctx.closePath();
      ctx.fill();
    }
    const eksen = fibEkParcaKirp(p[0].x, p[0].y, p[1].x, p[1].y, w, h, pay);
    if (eksen) {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1;
      ctx.strokeStyle = cizimRgba(stil.renk, 0.55);
      ctx.beginPath();
      ctx.moveTo(eksen.ax, eksen.ay);
      ctx.lineTo(eksen.bx, eksen.by);
      ctx.stroke();
      ctx.restore();
    }
    const etiketler = [];
    for (const s of y.yaylar) {
      const ana = s.oran === 0.618 || s.oran === 1 || s.oran === 1.618;
      ctx.save();
      cizgiUygula(ctx, stil, ana ? (secili ? 1 : 0) : 0);
      if (!ana) {
        ctx.strokeStyle = cizimRgba(stil.renk, 0.78);
        ctx.lineWidth = Math.max(1, (Number(stil.kalinlik) || 1.5) * 0.8 + (secili ? 0.5 : 0));
      }
      fibEkCemberCiz(ctx, y.cx, y.cy, s.yaricap, y.basAci, y.bitAci, false, w, h, pay);
      ctx.restore();
      const lx = y.cx + s.yaricap * Math.cos(y.aci);
      const ly = y.cy + s.yaricap * Math.sin(y.aci);
      if (lx >= 16 && lx <= w - 16 && ly >= 10 && ly <= h - 10 && !fibEkYakinEtiketEngeli(etiketler, lx, ly, 15)) {
        etiketler.push({ x: lx, y: ly });
        fibEkEtiketCiz(ctx, fibEkOranYaz(s.oran), lx, ly, stil.renk);
      }
    }
  },
  isabet(c, x, y) {
    const p = fibEkNoktalar(c, 2);
    if (!p) return null;
    const g = fibEkYayHesapla(p[0].x, p[0].y, p[1].x, p[1].y, FIBEK_ORANLAR);
    if (!g || g.r < 0.5) return null;
    const d = uzaklik(x, y, g.cx, g.cy);
    const aci = Math.atan2(y - g.cy, x - g.cx);
    if (fibEkAciArada(aci, g.basAci, g.bitAci)) {
      for (const s of g.yaylar) if (Math.abs(d - s.yaricap) <= YAKINLIK) return "govde";
    }
    if (fibEkUzaklik(x, y, p[0].x, p[0].y, p[1].x - p[0].x, p[1].y - p[0].y, false) <= YAKINLIK) return "govde";
    return null;
  },
});

// ─── 4) Fibonacci daireleri (2 nokta, ekran pikselinde) ──────────────────────
cizim.turEkle("fib-daire", {
  ad: "Fibonacci daireleri",
  ikon: FIBEK_IKON.daire,
  kategori: "fibonacci",
  bolum: "Diğer",
  sira: 53,
  ipucuEk: "2 tık: merkez ve 1 yarıçapı; ekran pikselinde tam daireler",
  nokta: 2,
  varsayilanStil: FIBEK_VARSAYILAN_STIL,
  stilAlanlari: FIBEK_STIL_ALANLARI,
  tutamaklar: (c) => [tut(c, 0, 0), tut(c, 1, 1)],
  ciz(ctx, c, boyut, secili, stil) {
    const p = fibEkNoktalar(c, 2);
    if (!p) return;
    const w = boyut.width, h = boyut.height;
    const d = fibEkDaireHesapla(p[0].x, p[0].y, p[1].x, p[1].y, FIBEK_ORANLAR);
    if (!d || d.r < 0.5) return;
    const pay = Math.max(6, (Number(stil.kalinlik) || 1.5) + 4);
    const opaklik = Number.isFinite(Number(stil.dolguSaydamlik)) ? Number(stil.dolguSaydamlik) : FIBEK_VARSAYILAN_STIL.dolguSaydamlik;
    if (opaklik > 0 && d.r <= FIBEK_BUYUK_R && fibEkCemberGorunur(d.cx, d.cy, d.r, w, h, pay)) {
      ctx.fillStyle = cizimRgba(stil.dolgu || stil.renk, opaklik);
      ctx.beginPath();
      ctx.arc(d.cx, d.cy, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    const yaricap = fibEkParcaKirp(p[0].x, p[0].y, p[1].x, p[1].y, w, h, pay);
    if (yaricap) {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1;
      ctx.strokeStyle = cizimRgba(stil.renk, 0.55);
      ctx.beginPath();
      ctx.moveTo(yaricap.ax, yaricap.ay);
      ctx.lineTo(yaricap.bx, yaricap.by);
      ctx.stroke();
      ctx.restore();
    }
    const etiketler = [];
    for (const s of d.daireler) {
      const ana = s.oran === 0.618 || s.oran === 1 || s.oran === 1.618;
      ctx.save();
      cizgiUygula(ctx, stil, ana ? (secili ? 1 : 0) : 0);
      if (!ana) {
        ctx.strokeStyle = cizimRgba(stil.renk, 0.78);
        ctx.lineWidth = Math.max(1, (Number(stil.kalinlik) || 1.5) * 0.8 + (secili ? 0.5 : 0));
      }
      fibEkCemberCiz(ctx, d.cx, d.cy, s.yaricap, 0, Math.PI * 2, true, w, h, pay);
      ctx.restore();
      const lx = d.cx + s.yaricap * Math.cos(d.aci);
      const ly = d.cy + s.yaricap * Math.sin(d.aci);
      if (lx >= 16 && lx <= w - 16 && ly >= 10 && ly <= h - 10 && !fibEkYakinEtiketEngeli(etiketler, lx, ly, 15)) {
        etiketler.push({ x: lx, y: ly });
        fibEkEtiketCiz(ctx, fibEkOranYaz(s.oran), lx, ly, stil.renk);
      }
    }
  },
  isabet(c, x, y) {
    const p = fibEkNoktalar(c, 2);
    if (!p) return null;
    const g = fibEkDaireHesapla(p[0].x, p[0].y, p[1].x, p[1].y, FIBEK_ORANLAR);
    if (!g || g.r < 0.5) return null;
    const d = uzaklik(x, y, g.cx, g.cy);
    for (const s of g.daireler) if (Math.abs(d - s.yaricap) <= YAKINLIK) return "govde";
    if (fibEkUzaklik(x, y, p[0].x, p[0].y, p[1].x - p[0].x, p[1].y - p[0].y, false) <= YAKINLIK) return "govde";
    return null;
  },
});

// ─── 5) Fibonacci kaması (3 nokta) ───────────────────────────────────────────
cizim.turEkle("fib-kama", {
  ad: "Fibonacci kaması",
  ikon: FIBEK_IKON.kama,
  kategori: "fibonacci",
  bolum: "Diğer",
  sira: 54,
  ipucuEk: "3 tık: tepe noktası ve iki kama kolu",
  nokta: "cok",
  enAz: 3,
  enCok: 3,
  varsayilanStil: FIBEK_VARSAYILAN_STIL,
  stilAlanlari: FIBEK_STIL_ALANLARI,
  tutamaklar: (c) => c.n.map((_, i) => tut(c, i, i)),
  dogrula: (c) => c.n.length === 3,
  ciz(ctx, c, boyut, secili, stil) {
    const p = fibEkNoktalar(c, 2);
    if (!p) return;
    const w = boyut.width, h = boyut.height;
    if (p.length < 3) {
      const k = fibEkParcaKirp(p[0].x, p[0].y, p[1].x, p[1].y, w, h, 4);
      if (!k) return;
      cizgiUygula(ctx, stil, secili ? 1 : 0);
      ctx.beginPath();
      ctx.moveTo(k.ax, k.ay);
      ctx.lineTo(k.bx, k.by);
      ctx.stroke();
      return;
    }
    const g = fibEkKamaHesapla(p[0], p[1], p[2], FIBEK_ORANLAR);
    if (!g || g.r < 0.5) return;
    const pay = Math.max(6, (Number(stil.kalinlik) || 1.5) + 4);
    const opaklik = Number.isFinite(Number(stil.dolguSaydamlik)) ? Number(stil.dolguSaydamlik) : FIBEK_VARSAYILAN_STIL.dolguSaydamlik;
    if (opaklik > 0 && g.r <= FIBEK_BUYUK_R && fibEkCemberGorunur(g.cx, g.cy, g.r, w, h, pay)) {
      ctx.fillStyle = cizimRgba(stil.dolgu || stil.renk, opaklik);
      ctx.beginPath();
      ctx.moveTo(g.cx, g.cy);
      ctx.arc(g.cx, g.cy, g.r, g.basAci, g.bitAci, false);
      ctx.closePath();
      ctx.fill();
    }
    // İki kol (1,618 × R uzunluk, tuvale kırpılmış)
    const kolUzunluk = Math.min(g.r * 1.618, Math.max(w, h) * 3 + Math.hypot(g.cx, g.cy));
    cizgiUygula(ctx, stil, secili ? 1 : 0);
    ctx.beginPath();
    for (const aci of [g.aci1, g.aci2]) {
      const k = fibEkParcaKirp(g.cx, g.cy, g.cx + Math.cos(aci) * kolUzunluk, g.cy + Math.sin(aci) * kolUzunluk, w, h, pay);
      if (!k) continue;
      ctx.moveTo(k.ax, k.ay);
      ctx.lineTo(k.bx, k.by);
    }
    ctx.stroke();

    const ortaAci = (g.basAci + g.bitAci) / 2;
    const etiketler = [];
    for (const s of g.yaylar) {
      const ana = s.oran === 0.618 || s.oran === 1 || s.oran === 1.618;
      ctx.save();
      cizgiUygula(ctx, stil, ana ? (secili ? 1 : 0) : 0);
      if (!ana) {
        ctx.strokeStyle = cizimRgba(stil.renk, 0.78);
        ctx.lineWidth = Math.max(1, (Number(stil.kalinlik) || 1.5) * 0.8 + (secili ? 0.5 : 0));
      }
      fibEkCemberCiz(ctx, g.cx, g.cy, s.yaricap, g.basAci, g.bitAci, false, w, h, pay);
      ctx.restore();
      const lx = g.cx + s.yaricap * Math.cos(ortaAci);
      const ly = g.cy + s.yaricap * Math.sin(ortaAci);
      if (lx >= 16 && lx <= w - 16 && ly >= 10 && ly <= h - 10 && !fibEkYakinEtiketEngeli(etiketler, lx, ly, 15)) {
        etiketler.push({ x: lx, y: ly });
        fibEkEtiketCiz(ctx, fibEkOranYaz(s.oran), lx, ly, stil.renk);
      }
    }
  },
  isabet(c, x, y) {
    const p = fibEkNoktalar(c, 3);
    if (!p) return null;
    const g = fibEkKamaHesapla(p[0], p[1], p[2], FIBEK_ORANLAR);
    if (!g || g.r < 0.5) return null;
    for (const aci of [g.aci1, g.aci2]) {
      const dx = Math.cos(aci) * g.r * 1.618, dy = Math.sin(aci) * g.r * 1.618;
      if (fibEkUzaklik(x, y, g.cx, g.cy, dx, dy, false) <= YAKINLIK) return "govde";
    }
    const d = uzaklik(x, y, g.cx, g.cy);
    const aci = Math.atan2(y - g.cy, x - g.cx);
    if (fibEkAciArada(aci, g.basAci, g.bitAci)) {
      for (const s of g.yaylar) if (Math.abs(d - s.yaricap) <= YAKINLIK) return "govde";
    }
    return null;
  },
});

// ─── 6) Trend tabanlı Fibonacci zamanı (3 nokta) ─────────────────────────────
cizim.turEkle("fib-trend-zaman", {
  ad: "Trend tabanlı Fibonacci zamanı",
  ikon: FIBEK_IKON["trend-zaman"],
  kategori: "fibonacci",
  bolum: "Diğer",
  sira: 55,
  ipucuEk: "3 tık: P0–P1 zaman birimi, P2'den itibaren dikey oran çizgileri",
  nokta: "cok",
  enAz: 3,
  enCok: 3,
  varsayilanStil: { renk: "var(--m-gosterge-1)", kalinlik: 1, cizgi: "duz" },
  stilAlanlari: FIBEK_ZAMAN_ALANLARI,
  tutamaklar: (c) => c.n.map((_, i) => tut(c, i, i)),
  dogrula: (c) => c.n.length === 3,
  ciz(ctx, c, boyut, secili, stil) {
    const p = fibEkNoktalar(c, 2);
    if (!p) return;
    const w = boyut.width, h = boyut.height;
    // P0–P1 (–P2) kesik bağlantı çizgisi
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.strokeStyle = cizimRgba(stil.renk, 0.65);
    for (let i = 1; i < p.length; i++) {
      const k = fibEkParcaKirp(p[i - 1].x, p[i - 1].y, p[i].x, p[i].y, w, h, 4);
      if (!k) continue;
      ctx.beginPath();
      ctx.moveTo(k.ax, k.ay);
      ctx.lineTo(k.bx, k.by);
      ctx.stroke();
    }
    ctx.restore();
    if (c.n.length < 3) return;
    const j0 = zamandanDizi(c.n[0].t), j1 = zamandanDizi(c.n[1].t), j2 = zamandanDizi(c.n[2].t);
    const hatlar = fibEkTrendZamanHesapla(j0, j1, j2, FIBEK_TAM_ORANLAR);
    const gorunen = [];
    for (const s of hatlar) {
      const x = diziX(s.j);
      if (x == null || !Number.isFinite(x) || x < -20 || x > w + 20) continue;
      gorunen.push({ oran: s.oran, x });
    }
    cizgiUygula(ctx, stil, secili ? 1 : 0);
    ctx.beginPath();
    for (const s of gorunen) {
      const xx = cizimKeskinX(s.x, ctx.lineWidth);
      ctx.moveTo(xx, 0);
      ctx.lineTo(xx, h);
    }
    ctx.stroke();
    let sonX = -Infinity;
    for (const s of [...gorunen].sort((a, b) => a.x - b.x)) {
      if (s.x < 10 || s.x > w - 18 || s.x - sonX < 28) continue;
      sonX = s.x;
      fibEkEtiketCiz(ctx, fibEkOranYaz(s.oran), s.x + 4, h - 6, stil.renk, "left", "bottom");
    }
  },
  isabet(c, x, y) {
    const p = fibEkNoktalar(c, 2);
    if (!p) return null;
    for (let i = 1; i < p.length; i++) {
      if (fibEkUzaklik(x, y, p[i - 1].x, p[i - 1].y, p[i].x - p[i - 1].x, p[i].y - p[i - 1].y, false) <= YAKINLIK) return "govde";
    }
    if (c.n.length < 3) return null;
    const w = grafik.timeScale().width();
    const j0 = zamandanDizi(c.n[0].t), j1 = zamandanDizi(c.n[1].t), j2 = zamandanDizi(c.n[2].t);
    for (const s of fibEkTrendZamanHesapla(j0, j1, j2, FIBEK_TAM_ORANLAR)) {
      const xx = diziX(s.j);
      if (xx != null && Number.isFinite(xx) && xx >= -20 && xx <= w + 20 && Math.abs(x - xx) <= YAKINLIK) return "govde";
    }
    return null;
  },
});

modulHazir("fib-ek");
