"use strict";

// Tur 45 (TradingView taramasından): grafik desenleri ve Elliott dalgaları ("Desenler" kategorisi). Hepsi köşe köşe
// çizilir (her tık bir köşe; basıp sürüklemek grafiği kaydırır) ve köşe sayısı dolunca kendiliğinden biter
// (enAz = enCok). Köşeler harfle ya da numarayla etiketlenir: köşe komşularından yüksekse etiket üstünde, alçaksa altında.
//   XABCD             5 köşe; XAB ve BCD üçgenleri dolgulu; kesik çizgilerde oranlar: AB/XA, BC/AB, CD/BC, AD/XA
//   ABCD              4 köşe; kesik çizgilerde BC/AB ve CD/BC
//   Baş ve omuzlar    7 köşe (başlangıç, sol omuz, boyun, baş, boyun, sağ omuz, bitiş); boyun çizgisi iki boyun
//                     noktasından geçer ve desenin iki ucuna kadar uzar; omuzlarla baş dolgulu
//   Üçgen deseni      4 köşe (A, B, C, D); A–C ve B–D doğruları kesişiyorsa tepeye kadar uzar, arası dolgulu
//   Elliott itki      6 köşe: (0) (1) (2) (3) (4) (5)
//   Elliott düzeltme  4 köşe: (0) (A) (B) (C)
// Oranlar fiyat farklarının oranıdır (|B − A| / |A − X| …); bir fark sıfırsa o oran yazılmaz. Her köşe kendi
// tutamağından taşınır, gövdeden tutunca bütün desen taşınır.

const DESEN_YAZI = `600 11px ${YAZI_TIPI}`;
const DESEN_ORAN_BICIMI = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const DESEN_STIL = { renk: "var(--m-gosterge-2)", kalinlik: 1.5, dolgu: "var(--m-gosterge-2)", dolguSaydamlik: 0.12 };
const ELLIOTT_STIL = { renk: "var(--m-gosterge-4)", kalinlik: 1.5 };

// Köşelerin ekrandaki yerleri; çevrilemeyen varsa null.
function desenKoseleri(c) {
  const k = c.n.map((n) => ({ x: xHesapla(n.t), y: yHesapla(n.p), p: n.p }));
  return k.every((q) => q.x != null && q.y != null && Number.isFinite(q.x) && Number.isFinite(q.y)) ? k : null;
}
// İki fiyat farkının oranı (|b1 − b0| / |a1 − a0|); payda sıfırsa null.
const desenOrani = (a0, a1, b0, b1) => (Math.abs(a1 - a0) > 0 ? Math.abs(b1 - b0) / Math.abs(a1 - a0) : null);
// Etiket köşenin üstünde mi: köşe komşularının hepsinden yüksekse (eşitse de) üstte.
function desenUstte(k, i) {
  const komsu = [k[i - 1], k[i + 1]].filter(Boolean);
  return komsu.length ? komsu.every((q) => k[i].p >= q.p) : true;
}
// p noktası çokgenin içinde mi (ışın yöntemi).
function desenCokgende(cokgen, x, y) {
  let ic = false;
  for (let i = 0, j = cokgen.length - 1; i < cokgen.length; j = i++) {
    const a = cokgen[i], b = cokgen[j];
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) ic = !ic;
  }
  return ic;
}
// İki doğrunun (a1-a2, b1-b2) kesişimi; paralelse null.
function desenKesisim(a1, a2, b1, b2) {
  const d = (a1.x - a2.x) * (b1.y - b2.y) - (a1.y - a2.y) * (b1.x - b2.x);
  if (Math.abs(d) < 1e-9) return null;
  const u = ((a1.x - b1.x) * (b1.y - b2.y) - (a1.y - b1.y) * (b1.x - b2.x)) / d;
  return { x: a1.x + u * (a2.x - a1.x), y: a1.y + u * (a2.y - a1.y) };
}

// Köşe etiketi: kutulu (desen harfi: renkli zemin, zemine göre yazı) ya da yalın (Elliott: renkli yazı, arkasında
// grafiğin zemininden hafif bir leke).
function desenEtiketi(ctx, metin, x, y, ustte, renk, kutulu) {
  ctx.font = DESEN_YAZI;
  const w = Math.ceil(ctx.measureText(metin).width) + 8, h = 16, by = ustte ? y - 7 - h : y + 7;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (kutulu) {
    ctx.beginPath(); ctx.roundRect(x - w / 2, by, w, h, 3); ctx.fillStyle = renk; ctx.fill();
    ctx.fillStyle = zemineYazi(renk);
  } else {
    ctx.fillStyle = cizimRgba(renkler().zemin, 0.75); ctx.fillRect(x - w / 2, by, w, h);
    ctx.fillStyle = renk;
  }
  ctx.fillText(metin, x, by + h / 2 + 0.5);
}
// Kesik çizgi ve ortasında oran yazısı.
function desenOranCiz(ctx, a, b, oran, renk) {
  ctx.save();
  ctx.setLineDash([4, 4]);
  ctx.lineWidth = 1;
  ctx.strokeStyle = cizimRgba(renk, 0.8);
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.restore();
  if (oran == null) return;
  const metin = DESEN_ORAN_BICIMI.format(oran), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
  ctx.font = DESEN_YAZI;
  const w = Math.ceil(ctx.measureText(metin).width) + 8;
  ctx.fillStyle = cizimRgba(renkler().zemin, 0.85);
  ctx.fillRect(x - w / 2, y - 8, w, 16);
  ctx.fillStyle = renk;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(metin, x, y + 0.5);
}

// Desen türü. t: { ad, ikon, sira, bolum, etiketler (köşe sayısı kadar; null = etiketsiz), kutulu, dolgulu,
// stil, cokgenler(k) → [[köşe…], …] (dolgu ve isabet), oranlar: [[i, j, (k) → oran | null], …] (i–j kesik çizgisi),
// ekCiz(ctx, k, stil) (boyun çizgisi, üçgenin kolları) }. k: ekrandaki köşeler { x, y, p }; yapım sürerken eksik olabilir.
function desenTuru(t) {
  const N = t.etiketler.length;
  const ad = (i) => t.etiketler[i];
  return {
    ad: t.ad,
    ikon: t.ikon,
    kategori: "desenler", bolum: t.bolum, sira: t.sira,
    ipucuEk: t.ipucuEk || `${N} tık: ${t.etiketler.filter(Boolean).join(", ")}`,
    nokta: "cok", enAz: N, enCok: N,
    varsayilanStil: t.stil,
    stilAlanlari: [
      { alan: "renk", tip: "renk", ad: "Çizgi" },
      ...(t.dolgulu ? [{ alan: "dolgu", tip: "dolgu", ad: "Dolgu", saydamlik: "dolguSaydamlik" }] : []),
      { alan: "kalinlik", tip: "kalinlik" },
    ],
    tutamaklar: (c) => c.n.map((_, i) => tut(c, i, i)),
    dogrula: (c) => c.n.length === N,
    ciz(ctx, c, boyut, secili, stil) {
      const k = desenKoseleri(c);
      if (!k || k.length < 2) return;
      // Dolgu en altta
      if (t.dolgulu && typeof t.cokgenler === "function") {
        const opaklik = Number.isFinite(Number(stil.dolguSaydamlik)) ? Number(stil.dolguSaydamlik) : 0.12;
        ctx.fillStyle = cizimRgba(stil.dolgu || stil.renk, opaklik);
        for (const cg of t.cokgenler(k)) {
          if (cg.length < 3) continue;
          ctx.beginPath(); ctx.moveTo(cg[0].x, cg[0].y);
          for (const q of cg.slice(1)) ctx.lineTo(q.x, q.y);
          ctx.closePath(); ctx.fill();
        }
      }
      if (typeof t.ekCiz === "function") { ctx.save(); t.ekCiz(ctx, k, stil); ctx.restore(); }
      for (const [i, j, f] of t.oranlar || []) if (k[i] && k[j]) desenOranCiz(ctx, k[i], k[j], f(k), stil.renk);
      // Köşeleri birleştiren çizgi
      ctx.setLineDash([]);
      ctx.lineWidth = Math.max(1, Number(stil.kalinlik) || 1.5) + (secili ? 1 : 0);
      ctx.strokeStyle = stil.renk;
      ctx.lineJoin = "round";
      ctx.beginPath(); ctx.moveTo(k[0].x, k[0].y);
      for (const q of k.slice(1)) ctx.lineTo(q.x, q.y);
      ctx.stroke();
      k.forEach((q, i) => { if (ad(i)) desenEtiketi(ctx, ad(i), q.x, q.y, desenUstte(k, i), stil.renk, t.kutulu); });
    },
    isabet(c, x, y) {
      const k = desenKoseleri(c);
      if (!k) return null;
      for (let i = 1; i < k.length; i++) if (trendUzaklik(x, y, k[i - 1].x, k[i - 1].y, k[i].x, k[i].y, "parca") <= YAKINLIK) return "govde";
      if (t.dolgulu && typeof t.cokgenler === "function" && t.cokgenler(k).some((cg) => cg.length >= 3 && desenCokgende(cg, x, y))) return "govde";
      return null;
    },
  };
}

// ─── Grafik desenleri ────────────────────────────────────────────────────────
cizim.turEkle("xabcd", desenTuru({
  ad: "XABCD deseni",
  ikon: '<path d="M2.5 15l4-10 3 6.5 4-4.5 4 9" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M2.5 15l7-3.5M6.5 5l7 2" stroke="currentColor" stroke-width="1" stroke-dasharray="1.6 1.4"/>',
  bolum: "Grafik desenleri", sira: 70,
  etiketler: ["X", "A", "B", "C", "D"], kutulu: true, dolgulu: true, stil: DESEN_STIL,
  cokgenler: (k) => [k.slice(0, 3), k.slice(2, 5)],
  oranlar: [
    [0, 2, (k) => desenOrani(k[0].p, k[1].p, k[1].p, k[2].p)],   // AB / XA
    [1, 3, (k) => desenOrani(k[1].p, k[2].p, k[2].p, k[3].p)],   // BC / AB
    [2, 4, (k) => desenOrani(k[2].p, k[3].p, k[3].p, k[4].p)],   // CD / BC
    [0, 4, (k) => desenOrani(k[0].p, k[1].p, k[1].p, k[4].p)],   // AD / XA
  ],
}));

cizim.turEkle("abcd", desenTuru({
  ad: "ABCD deseni",
  ikon: '<path d="M3 15.5l5-11 4 7 5-7" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M3 15.5l9-4M8 4.5l9 0" stroke="currentColor" stroke-width="1" stroke-dasharray="1.6 1.4"/>',
  bolum: "Grafik desenleri", sira: 71,
  etiketler: ["A", "B", "C", "D"], kutulu: true, stil: DESEN_STIL,
  oranlar: [
    [0, 2, (k) => desenOrani(k[0].p, k[1].p, k[1].p, k[2].p)],   // BC / AB
    [1, 3, (k) => desenOrani(k[1].p, k[2].p, k[2].p, k[3].p)],   // CD / BC
  ],
}));

// Baş ve omuzlar: boyun çizgisinin x'teki yüksekliği (2. ve 4. köşeden geçen doğru); dikey kalırsa null.
function boyunY(k, x) {
  const a = k[2], b = k[4];
  if (!a || !b || Math.abs(b.x - a.x) < 1e-6) return null;
  return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
}
// a→b kolunun boyun çizgisini kestiği nokta; kol boyun çizgisinin tek yanındaysa null.
function boyunKesisimi(k, a, b) {
  const ya = boyunY(k, a.x), yb = boyunY(k, b.x);
  if (ya == null || yb == null) return null;
  const da = a.y - ya, db = b.y - yb;
  if (da === 0) return a;
  if (da * db > 0) return null;
  const u = da / (da - db);
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
}
cizim.turEkle("bas-omuz", desenTuru({
  ad: "Baş ve omuzlar",
  ikon: '<path d="M1.5 15l3-5 2.5 3 3-9 3 9 2.5-3 3 5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M2 13h16" stroke="currentColor" stroke-width="1" stroke-dasharray="1.6 1.4"/>',
  bolum: "Grafik desenleri", sira: 72,
  ipucuEk: "7 tık: başlangıç, sol omuz, boyun, baş, boyun, sağ omuz, bitiş",
  etiketler: [null, "Sol omuz", null, "Baş", null, "Sağ omuz", null], kutulu: true, dolgulu: true, stil: DESEN_STIL,
  // Yalnız omuzlar ve baş ile boyun çizgisi arası dolar: sol omuz giriş kolunun boyun çizgisini kestiği yerden başlar,
  // sağ omuz çıkış kolunun kestiği yerde biter (kol kesmiyorsa ucundan boyun çizgisine inilir). Yapım sürerken
  // eksik omuz boyun çizgisine dik iner.
  cokgenler(k) {
    if (k.length < 5) return [];
    const boyunda = (q) => { const y = boyunY(k, q.x); return y == null ? null : { x: q.x, y }; };
    const cokgenler = [[k[2], k[3], k[4]]];
    const sol = boyunKesisimi(k, k[0], k[1]), d0 = boyunda(k[0]);
    if (sol) cokgenler.push([sol, k[1], k[2]]);
    else if (d0) cokgenler.push([d0, k[0], k[1], k[2]]);
    if (k.length === 6) { const d = boyunda(k[5]); if (d) cokgenler.push([k[4], k[5], d]); }
    if (k.length >= 7) {
      const sag = boyunKesisimi(k, k[5], k[6]), d = boyunda(k[6]);
      if (sag) cokgenler.push([k[4], k[5], sag]);
      else if (d) cokgenler.push([k[4], k[5], k[6], d]);
    }
    return cokgenler;
  },
  ekCiz(ctx, k, stil) {
    if (k.length < 5) return;
    const x0 = k[0].x, x1 = k[k.length - 1].x, y0 = boyunY(k, x0), y1 = boyunY(k, x1);
    if (y0 == null || y1 == null) return;
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 1;
    ctx.strokeStyle = stil.renk;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  },
}));

// Üçgen deseni: A–C ve B–D kolları; kesişim desenin sağındaysa (daralan üçgen) kollar tepeye kadar uzar.
function ucgenDeseniTepe(k) {
  if (k.length < 4) return null;
  const tepe = desenKesisim(k[0], k[2], k[1], k[3]);
  const sag = Math.max(k[2].x, k[3].x);
  return tepe && tepe.x > sag && tepe.x - sag < 4000 ? tepe : null;
}
cizim.turEkle("ucgen-desen", desenTuru({
  ad: "Üçgen deseni",
  ikon: '<path d="M2.5 4.5l15 6-15 5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M2.5 4.5l4 10 4-7 3 5" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/>',
  bolum: "Grafik desenleri", sira: 73,
  etiketler: ["A", "B", "C", "D"], kutulu: true, dolgulu: true, stil: DESEN_STIL,
  cokgenler(k) {
    if (k.length < 4) return [];
    const tepe = ucgenDeseniTepe(k);
    return [tepe ? [k[0], k[2], tepe, k[3], k[1]] : [k[0], k[2], k[3], k[1]]];
  },
  ekCiz(ctx, k, stil) {
    if (k.length < 4) return;
    const tepe = ucgenDeseniTepe(k);
    ctx.lineWidth = 1;
    ctx.strokeStyle = stil.renk;
    ctx.beginPath();
    ctx.moveTo(k[0].x, k[0].y); ctx.lineTo((tepe || k[2]).x, (tepe || k[2]).y);
    ctx.moveTo(k[1].x, k[1].y); ctx.lineTo((tepe || k[3]).x, (tepe || k[3]).y);
    ctx.stroke();
  },
}));

// ─── Elliott dalgaları ───────────────────────────────────────────────────────
cizim.turEkle("elliott-itki", desenTuru({
  ad: "Elliott itki dalgası",
  ikon: '<path d="M2 16l3.5-6 2.5 3 4-9 2 4 4-5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><circle cx="12" cy="4" r="1.4" fill="currentColor"/>',
  bolum: "Elliott dalgaları", sira: 75,
  ipucuEk: "6 tık: (0) (1) (2) (3) (4) (5)",
  etiketler: ["(0)", "(1)", "(2)", "(3)", "(4)", "(5)"], stil: ELLIOTT_STIL,
}));
cizim.turEkle("elliott-duzeltme", desenTuru({
  ad: "Elliott düzeltme dalgası",
  ikon: '<path d="M2.5 4l5 9 4-5 6 9" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><circle cx="7.5" cy="13" r="1.4" fill="currentColor"/>',
  bolum: "Elliott dalgaları", sira: 76,
  ipucuEk: "4 tık: (0) (A) (B) (C)",
  etiketler: ["(0)", "(A)", "(B)", "(C)"], stil: ELLIOTT_STIL,
}));

modulHazir("desenler");
