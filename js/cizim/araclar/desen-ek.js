"use strict";

// Ek desen, Elliott dalgası ve döngü araçları ("Desenler" kategorisi). Önek: desEk / DES_EK_.
//   Grafik desenleri   Cypher (5 nokta), Üç sürüş (7 nokta)
//   Elliott dalgaları  Üçgen ABCDE (6), WXY (4), WXYXZ (6)
//   Döngüler           Döngü çizgileri (2: eşit aralıklı dikeyler), Sinüs çizgisi (2: yarım dalga)
// Öbür araç dosyalarına bağımlılık yok. Döngü çizgileri yalnız görünür aralıkta ve üst sınırla çizilir (donma yok).

const DES_EK_YAZI = `600 11px ${YAZI_TIPI}`;
const DES_EK_ORAN_BICIMI = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const DES_EK_STIL = { renk: "var(--m-gosterge-2)", kalinlik: 1.5, dolgu: "var(--m-gosterge-2)", dolguSaydamlik: 0.12 };
const DES_EK_ELLIOTT_STIL = { renk: "var(--m-gosterge-4)", kalinlik: 1.5 };
const DES_EK_DONGU_MAX = 250; // çok küçük aralıkta donmayı önleyen üst çizgi sınırı
const DES_EK_SINUS_MAX = 4096;

function desEkKoseler(c) {
  if (!Array.isArray(c?.n) || !c.n.length) return null;
  const k = c.n.map((n) => ({ x: xHesapla(n.t), y: yHesapla(n.p), p: n.p }));
  return k.every((q) => q.x != null && q.y != null && Number.isFinite(q.x) && Number.isFinite(q.y)) ? k : null;
}

const desEkOran = (a0, a1, b0, b1) => (Math.abs(a1 - a0) > 0 ? Math.abs(b1 - b0) / Math.abs(a1 - a0) : null);

function desEkUstte(k, i) {
  const komsu = [k[i - 1], k[i + 1]].filter(Boolean);
  return komsu.length ? komsu.every((q) => k[i].p >= q.p) : true;
}

function desEkCokgende(cokgen, x, y) {
  let ic = false;
  for (let i = 0, j = cokgen.length - 1; i < cokgen.length; j = i++) {
    const a = cokgen[i], b = cokgen[j];
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) ic = !ic;
  }
  return ic;
}

function desEkParcaUzaklik(x, y, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, boy2 = dx * dx + dy * dy;
  if (boy2 < 1e-12) return Math.hypot(x - x0, y - y0);
  const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / boy2));
  return Math.hypot(x - (x0 + t * dx), y - (y0 + t * dy));
}

function desEkEtiket(ctx, metin, x, y, ustte, renk, kutulu) {
  ctx.font = DES_EK_YAZI;
  const w = Math.ceil(ctx.measureText(metin).width) + 8, h = 16, by = ustte ? y - 7 - h : y + 7;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (kutulu) {
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") ctx.roundRect(x - w / 2, by, w, h, 3);
    else ctx.rect(x - w / 2, by, w, h);
    ctx.fillStyle = renk;
    ctx.fill();
    ctx.fillStyle = zemineYazi(renk);
  } else {
    ctx.fillStyle = cizimRgba(renkler().zemin, 0.75);
    ctx.fillRect(x - w / 2, by, w, h);
    ctx.fillStyle = renk;
  }
  ctx.fillText(metin, x, by + h / 2 + 0.5);
}

function desEkOranCiz(ctx, a, b, oran, renk) {
  ctx.save();
  ctx.setLineDash([4, 4]);
  ctx.lineWidth = 1;
  ctx.strokeStyle = cizimRgba(renk, 0.8);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.restore();
  if (oran == null) return;
  const metin = DES_EK_ORAN_BICIMI.format(oran), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
  ctx.font = DES_EK_YAZI;
  const w = Math.ceil(ctx.measureText(metin).width) + 8;
  ctx.fillStyle = cizimRgba(renkler().zemin, 0.85);
  ctx.fillRect(x - w / 2, y - 8, w, 16);
  ctx.fillStyle = renk;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(metin, x, y + 0.5);
}

function desEkDesenTuru(t) {
  const N = t.etiketler.length;
  return {
    ad: t.ad,
    ikon: t.ikon,
    kategori: "desenler",
    bolum: t.bolum,
    sira: t.sira,
    ipucuEk: t.ipucuEk || `${N} tık: ${t.etiketler.filter(Boolean).join(", ")}`,
    nokta: "cok",
    enAz: N,
    enCok: N,
    varsayilanStil: t.stil,
    stilAlanlari: [
      { alan: "renk", tip: "renk", ad: "Çizgi" },
      ...(t.dolgulu ? [{ alan: "dolgu", tip: "dolgu", ad: "Dolgu", saydamlik: "dolguSaydamlik" }] : []),
      { alan: "kalinlik", tip: "kalinlik" },
    ],
    tutamakImleci: "pointer",
    tutamaklar: (c) => c.n.map((_, i) => tut(c, i, i)),
    dogrula: (c) => c.n.length === N,
    ciz(ctx, c, boyut, secili, stil) {
      const k = desEkKoseler(c);
      if (!k || k.length < 2) return;
      if (t.dolgulu && typeof t.cokgenler === "function") {
        const op = Number.isFinite(Number(stil.dolguSaydamlik)) ? Number(stil.dolguSaydamlik) : 0.12;
        ctx.fillStyle = cizimRgba(stil.dolgu || stil.renk, Math.max(0, Math.min(1, op)));
        for (const cg of t.cokgenler(k)) {
          if (cg.length < 3) continue;
          ctx.beginPath();
          ctx.moveTo(cg[0].x, cg[0].y);
          for (const q of cg.slice(1)) ctx.lineTo(q.x, q.y);
          ctx.closePath();
          ctx.fill();
        }
      }
      if (typeof t.ekCiz === "function") {
        ctx.save();
        t.ekCiz(ctx, k, stil);
        ctx.restore();
      }
      for (const [i, j, f] of t.oranlar || []) {
        if (k[i] && k[j]) desEkOranCiz(ctx, k[i], k[j], f(k), stil.renk);
      }
      ctx.setLineDash([]);
      ctx.lineWidth = Math.max(1, Number(stil.kalinlik) || 1.5) + (secili ? 1 : 0);
      ctx.strokeStyle = stil.renk;
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(k[0].x, k[0].y);
      for (const q of k.slice(1)) ctx.lineTo(q.x, q.y);
      ctx.stroke();
      k.forEach((q, i) => {
        if (t.etiketler[i]) desEkEtiket(ctx, t.etiketler[i], q.x, q.y, desEkUstte(k, i), stil.renk, t.kutulu);
      });
    },
    isabet(c, x, y) {
      const k = desEkKoseler(c);
      if (!k) return null;
      for (let i = 1; i < k.length; i++) {
        if (desEkParcaUzaklik(x, y, k[i - 1].x, k[i - 1].y, k[i].x, k[i].y) <= YAKINLIK) return "govde";
      }
      if (t.dolgulu && typeof t.cokgenler === "function" && t.cokgenler(k).some((cg) => cg.length >= 3 && desEkCokgende(cg, x, y))) {
        return "govde";
      }
      return null;
    },
  };
}

// ─── Grafik desenleri ────────────────────────────────────────────────────────
cizim.turEkle("cypher", desEkDesenTuru({
  ad: "Cypher deseni",
  ikon: '<path d="M2 14.5l3.5-8 3.2 4.8L13 3.5l5 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M2 14.5l6.7-3.2M5.5 6.5l7.5-3M2 14.5l16 1" stroke="currentColor" stroke-width="0.9" stroke-dasharray="1.6 1.4"/>',
  bolum: "Grafik desenleri", sira: 74,
  etiketler: ["X", "A", "B", "C", "D"], kutulu: true, dolgulu: true, stil: DES_EK_STIL,
  cokgenler: (k) => [k.slice(0, 3), k.slice(2, 5)],
  oranlar: [
    [0, 2, (k) => desEkOran(k[0].p, k[1].p, k[1].p, k[2].p)],   // AB / XA
    [1, 3, (k) => desEkOran(k[0].p, k[1].p, k[0].p, k[3].p)],   // CX / XA
    [2, 4, (k) => desEkOran(k[2].p, k[3].p, k[3].p, k[4].p)],   // DC / CB
    [0, 4, (k) => desEkOran(k[0].p, k[3].p, k[3].p, k[4].p)],   // DC / CX
  ],
}));

cizim.turEkle("uc-surus", desEkDesenTuru({
  ad: "Üç sürüş",
  ikon: '<path d="M1.5 15l2.8-5.5 2 3 3-6.5 2 3 3.2-6 4 8" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/><path d="M4.3 9.5l5-3.5M9.3 6l5.2-3" stroke="currentColor" stroke-width="0.9" stroke-dasharray="1.5 1.4"/>',
  bolum: "Grafik desenleri", sira: 74.5,
  etiketler: ["0", "1", "A", "2", "B", "3", "C"], kutulu: true, dolgulu: true, stil: DES_EK_STIL,
  cokgenler: (k) => [k.slice(0, 3), k.slice(2, 5), k.slice(4, 7)].filter((cg) => cg.length >= 3),
  oranlar: [
    [0, 2, (k) => desEkOran(k[0].p, k[1].p, k[1].p, k[2].p)],   // A1 / 10
    [1, 3, (k) => desEkOran(k[1].p, k[2].p, k[2].p, k[3].p)],   // 2A / A1
    [2, 4, (k) => desEkOran(k[2].p, k[3].p, k[3].p, k[4].p)],   // B2 / 2A
    [3, 5, (k) => desEkOran(k[3].p, k[4].p, k[4].p, k[5].p)],   // 3B / B2
    [4, 6, (k) => desEkOran(k[4].p, k[5].p, k[5].p, k[6].p)],   // C3 / 3B
  ],
}));

// ─── Elliott dalgaları ───────────────────────────────────────────────────────
cizim.turEkle("elliott-ucgen", desEkDesenTuru({
  ad: "Elliott üçgen dalgası (ABCDE)",
  ikon: '<path d="M2 16l2.5-11 3.5 9 3-7 3 5.5 3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/><path d="M4.5 5l13 4M8 14l9.5-5" stroke="currentColor" stroke-width="0.9" stroke-dasharray="1.6 1.4"/>',
  bolum: "Elliott dalgaları", sira: 77,
  ipucuEk: "6 tık: (0) (A) (B) (C) (D) (E)",
  etiketler: ["(0)", "(A)", "(B)", "(C)", "(D)", "(E)"],
  stil: DES_EK_ELLIOTT_STIL,
  ekCiz(ctx, k, stil) {
    if (k.length < 4) return;
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.strokeStyle = cizimRgba(stil.renk, 0.75);
    ctx.beginPath();
    ctx.moveTo(k[1].x, k[1].y);
    ctx.lineTo(k.length >= 6 ? k[5].x : k[3].x, k.length >= 6 ? k[5].y : k[3].y);
    ctx.moveTo(k[2].x, k[2].y);
    ctx.lineTo(k[4] ? k[4].x : k[2].x, k[4] ? k[4].y : k[2].y);
    ctx.stroke();
  },
}));

cizim.turEkle("elliott-wxy", desEkDesenTuru({
  ad: "Elliott birleşik dalga (WXY)",
  ikon: '<path d="M2.5 5l4.5 10 5-7 5.5 8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><circle cx="7" cy="15" r="1.3" fill="currentColor"/><circle cx="17.5" cy="16" r="1.3" fill="currentColor"/>',
  bolum: "Elliott dalgaları", sira: 78,
  ipucuEk: "4 tık: (0) (W) (X) (Y)",
  etiketler: ["(0)", "(W)", "(X)", "(Y)"],
  stil: DES_EK_ELLIOTT_STIL,
}));

cizim.turEkle("elliott-wxyxz", desEkDesenTuru({
  ad: "Elliott üçlü dalga (WXYXZ)",
  ikon: '<path d="M1.5 5l3 8.5 3.5-6 3 7.5 3.5-5.5 4 7" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/><circle cx="11" cy="15" r="1.25" fill="currentColor"/><circle cx="18.5" cy="16.5" r="1.25" fill="currentColor"/>',
  bolum: "Elliott dalgaları", sira: 79,
  ipucuEk: "6 tık: (0) (W) (X) (Y) (X) (Z)",
  etiketler: ["(0)", "(W)", "(X)", "(Y)", "(X)", "(Z)"],
  stil: DES_EK_ELLIOTT_STIL,
}));

// ─── Döngüler ────────────────────────────────────────────────────────────────
// Görünür aralık dışına çizim yapmaz; çok küçük aralıkta DES_EK_DONGU_MAX sınırıyla seyrelterek donmayı önler.
function desEkDonguCizgileri(c, genislik) {
  if (!Array.isArray(c?.n) || c.n.length < 2 || !Number.isFinite(genislik) || genislik <= 0) return [];
  const aralik = gorunenDizi();
  if (!aralik || !Number.isFinite(aralik.from) || !Number.isFinite(aralik.to)) return [];
  const j0 = zamandanDizi(c.n[0].t), j1 = zamandanDizi(c.n[1].t);
  if (!Number.isFinite(j0) || !Number.isFinite(j1)) return [];
  const adim = Math.abs(j1 - j0);
  if (!Number.isFinite(adim)) return [];
  if (adim < 1e-6) {
    const x0 = diziX(j0);
    return x0 != null && Number.isFinite(x0) && x0 >= 0 && x0 <= genislik ? [x0] : [];
  }
  let kBas = Math.floor((aralik.from - j0) / adim);
  const kSon = Math.ceil((aralik.to - j0) / adim);
  if (!Number.isSafeInteger(kBas) || !Number.isSafeInteger(kSon) || kSon < kBas) return [];
  const adet = kSon - kBas + 1;
  let kat = 1;
  if (adet > DES_EK_DONGU_MAX) {
    kat = Math.ceil(adet / DES_EK_DONGU_MAX);
    kBas = Math.ceil(kBas / kat) * kat;
  }
  if (!Number.isSafeInteger(kBas)) return [];
  const liste = [];
  for (let i = 0, k = kBas; i < DES_EK_DONGU_MAX && k <= kSon; i++, k += kat) {
    const x = diziX(j0 + k * adim);
    if (x == null || !Number.isFinite(x) || x < 0 || x > genislik) continue;
    liste.push(x);
  }
  return liste;
}

cizim.turEkle("dongu-cizgileri", {
  ad: "Döngü çizgileri",
  ikon: '<path d="M3.5 3.5v13M8 3.5v13M12.5 3.5v13M17 3.5v13" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/><path d="M3.5 10h4.5" stroke="currentColor" stroke-width="1.1" stroke-dasharray="1.5 1.3"/>',
  kategori: "desenler", bolum: "Döngüler", sira: 80,
  ipucuEk: "İki tık: aralık kadar eşit aralıklı dikey çizgiler",
  nokta: 2,
  varsayilanStil: { renk: "var(--m-gosterge-1)", kalinlik: 1, cizgi: "duz" },
  stilAlanlari: [
    { alan: "renk", tip: "renk", ad: "Çizgi" },
    { alan: "kalinlik", tip: "kalinlik" },
    { alan: "cizgi", tip: "cizgi" },
  ],
  tutamakImleci: "pointer",
  tutamaklar: (c) => [tut(c, 0, 0), tut(c, 1, 1)],
  ciz(ctx, c, boyut, secili, stil) {
    const cizgiler = desEkDonguCizgileri(c, boyut.width);
    if (cizgiler.length) {
      cizgiUygula(ctx, stil, secili ? 1 : 0);
      ctx.beginPath();
      for (const x of cizgiler) {
        const xx = cizimKeskinX(x, ctx.lineWidth);
        ctx.moveTo(xx, 0);
        ctx.lineTo(xx, boyut.height);
      }
      ctx.stroke();
    }
    const x0 = xHesapla(c.n[0].t), y0 = yHesapla(c.n[0].p), x1 = xHesapla(c.n[1].t), y1 = yHesapla(c.n[1].p);
    if ([x0, y0, x1, y1].every((v) => v != null && Number.isFinite(v))) {
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1;
      ctx.strokeStyle = cizimRgba(stil.renk, 0.7);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
  },
  isabet(c, x, y) {
    const genislik = grafik.timeScale().width();
    for (const xx of desEkDonguCizgileri(c, genislik)) {
      if (Math.abs(x - xx) <= YAKINLIK) return "govde";
    }
    const x0 = xHesapla(c.n[0].t), y0 = yHesapla(c.n[0].p), x1 = xHesapla(c.n[1].t), y1 = yHesapla(c.n[1].p);
    if ([x0, y0, x1, y1].some((v) => v == null || !Number.isFinite(v))) return null;
    return desEkParcaUzaklik(x, y, x0, y0, x1, y1) <= YAKINLIK ? "govde" : null;
  },
});

function desEkSinusOlcu(c) {
  if (!Array.isArray(c?.n) || c.n.length < 2) return null;
  const x0 = xHesapla(c.n[0].t), y0 = yHesapla(c.n[0].p), x1 = xHesapla(c.n[1].t), y1 = yHesapla(c.n[1].p);
  if (![x0, y0, x1, y1].every((v) => v != null && Number.isFinite(v))) return null;
  return { x0, y0, x1, y1, dx: x1 - x0, ym: (y0 + y1) / 2, amp: (y0 - y1) / 2 };
}

const desEkSinusY = (o, x) => o.ym + o.amp * Math.cos((Math.PI * (x - o.x0)) / o.dx);

cizim.turEkle("sinus-cizgisi", {
  ad: "Sinüs çizgisi",
  ikon: '<path d="M2 10c2-7 4-7 6 0s4 7 6 0 3.5-5.5 4.5-3.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="5" cy="4.8" r="1.2" fill="currentColor"/><circle cx="11" cy="15.2" r="1.2" fill="currentColor"/>',
  kategori: "desenler", bolum: "Döngüler", sira: 81,
  ipucuEk: "İki tık: yarım dalga (tepe ve dip)",
  nokta: 2,
  varsayilanStil: { renk: "var(--m-gosterge-3)", kalinlik: 1.5, cizgi: "duz" },
  stilAlanlari: [
    { alan: "renk", tip: "renk", ad: "Çizgi" },
    { alan: "kalinlik", tip: "kalinlik" },
    { alan: "cizgi", tip: "cizgi" },
  ],
  tutamakImleci: "pointer",
  tutamaklar: (c) => [tut(c, 0, 0), tut(c, 1, 1)],
  ciz(ctx, c, boyut, secili, stil) {
    const o = desEkSinusOlcu(c);
    if (!o || !Number.isFinite(boyut.width) || boyut.width <= 0) return;
    cizgiUygula(ctx, stil, secili ? 1 : 0);
    ctx.beginPath();
    if (Math.abs(o.dx) < 2) {
      ctx.moveTo(o.x0, o.y0);
      ctx.lineTo(o.x1, o.y1);
    } else {
      const adim = Math.max(2, Math.ceil(boyut.width / DES_EK_SINUS_MAX));
      const adet = Math.min(DES_EK_SINUS_MAX, Math.floor(boyut.width / adim));
      ctx.moveTo(0, desEkSinusY(o, 0));
      for (let i = 1; i <= adet; i++) {
        const x = i * adim;
        ctx.lineTo(x, desEkSinusY(o, x));
      }
      if (adet * adim < boyut.width) ctx.lineTo(boyut.width, desEkSinusY(o, boyut.width));
    }
    ctx.stroke();
  },
  isabet(c, x, y) {
    const o = desEkSinusOlcu(c);
    if (!o) return null;
    if (Math.abs(o.dx) < 2) return desEkParcaUzaklik(x, y, o.x0, o.y0, o.x1, o.y1) <= YAKINLIK ? "govde" : null;
    const ornekler = [-6, -3, 0, 3, 6].map((dx) => ({ x: x + dx, y: desEkSinusY(o, x + dx) }));
    for (let i = 1; i < ornekler.length; i++) {
      if (desEkParcaUzaklik(x, y, ornekler[i - 1].x, ornekler[i - 1].y, ornekler[i].x, ornekler[i].y) <= YAKINLIK) return "govde";
    }
    return null;
  },
});

modulHazir("desen-ek");
