"use strict";

// Dikdörtgen: iki köşeyle çizilir (sürükle-bırak ya da iki tık). Dört köşeden ve dört kenardan boyutlanır.
// Özelleştirme (seçili çizim çubuğu, js/cizim/stil.js): kenar rengi, dolgu rengi + opaklık, kalınlık, çizgi tipi,
// hazır renk çiftleri, isteğe bağlı kısa metin (kutunun sol üstünde; çift tık da düzenler) ve "sağa uzat"
// (sağ kenar grafiğin sonuna kadar gider: destek/direnç bölgesi). Metin ve uzatma c.stil'de durur
// (stil.metin, stil.uzat); varsayılanda ikisi de yoktur. Tur 19: "Orta çizgi" (stil.orta) kutunun %50 seviyesini kesik
// çizgiyle gösterir; sağ ucunda "%50" ve fiyatı yazar, fiyat ekseninde de etiketlenir. Şablona ve varsayılana girer.
// Metin hizası (stil.metinHiza: "sol" | "orta" | "sag", yoksa sol) metni kutunun üst kenarında sola, ortaya ya da
// sağa koyar; kutunun ekranda görünen kısmına göre hizalanır (kutu ekranın solundan taşsa da metin görünür).
// Şablona ve varsayılana girer.

const KUTU_YAZI = `12px ${YAZI_TIPI}`;
// Hazır renkler (TradingView paletinden): kenar + aynı rengin soluk dolgusu. Opaklık kutunun kendi ayarında kalır.
const KUTU_RENKLERI = [
  ["Mavi", "#2962ff"], ["Mor", "#9c27b0"], ["Yeşil", "#089981"], ["Kırmızı", "#f23645"],
  ["Turuncu", "#ff9800"], ["Sarı", "#fbc02d"], ["Gri", "#787b86"],
];

// Kutunun ekrandaki kenarları (piksel); nokta ekrana çevrilemiyorsa null. uzat: sağ kenar grafiğin sağ ucunda.
function kutuKenarlari(c, stil, genislik) {
  const x1 = xHesapla(c.n[0].t), x2 = xHesapla(c.n[1].t), y1 = yHesapla(c.n[0].p), y2 = yHesapla(c.n[1].p);
  if ([x1, x2, y1, y2].includes(null)) return null;
  const sol = Math.min(x1, x2);
  return { x1, x2, y1, y2,
    sol: stil.solaUzat ? Math.min(0, Math.max(x1, x2)) : sol,
    sag: stil.uzat ? Math.max(genislik, sol) : Math.max(x1, x2), ust: Math.min(y1, y2), alt: Math.max(y1, y2) };
}

// Orta çizgi: iki fiyatın ortası (%50). Kesik, kenarla aynı renk; sağ ucunda "%50  fiyat" (zeminli, okunur).
const kutuOrtaFiyat = (c) => (c.n[0].p + c.n[1].p) / 2;
function kutuOrtaCiz(ctx, c, stil, sol, sag, kal) {
  const y = yHesapla(kutuOrtaFiyat(c));
  if (y == null || sag <= sol) return;
  ctx.save();
  ctx.strokeStyle = stil.renk;
  ctx.lineWidth = Math.max(1, kal);
  ctx.setLineDash(stil.ortaTip ? CIZIM_CIZGI_DESENI[stil.ortaTip] : [5, 4]);
  const yy = cizimKeskinY(y, ctx.lineWidth);
  ctx.beginPath(); ctx.moveTo(sol, yy); ctx.lineTo(sag, yy); ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.setLineDash([]);
  const yazi = `%50  ${fiyatYaz(kutuOrtaFiyat(c))}`;
  ctx.font = KUTU_YAZI; ctx.textBaseline = "middle"; ctx.textAlign = "right";
  const g = Math.ceil(ctx.measureText(yazi).width);
  if (g + 16 < sag - sol) {
    const x = sag - 6;
    ctx.fillStyle = cizimRgba(renkler().zemin, 0.88);
    ctx.fillRect(x - g - 4, yy - 8, g + 8, 16);
    ctx.fillStyle = stil.renk;
    ctx.fillText(yazi, x, yy);
  }
  ctx.restore();
}

cizim.turEkle("kutu", {
  ad: "Dikdörtgen",
  ikon: '<rect x="3.5" y="5" width="13" height="10" rx="1" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  tus: "K",
  kategori: "sekiller", bolum: "Şekiller", sira: 30,
  nokta: 2,
  metinVarsayilanlari: { hiza: "sol", dikey: "ust" },
  varsayilanStil: { renk: "var(--m-cizim)", kalinlik: 1, cizgi: "duz", dolgu: "var(--m-cizim)", dolguSaydamlik: 0.1 },
  stilAlanlari: [
    { alan: "renk", tip: "renk", ad: "Kenar" },
    { alan: "dolgu", tip: "dolgu", ad: "Dolgu", saydamlik: "dolguSaydamlik" },
    { alan: "kalinlik", tip: "kalinlik" }, { alan: "cizgi", tip: "cizgi" },
    { alan: "metin", tip: "metin", ad: "Metin", yerTutucu: "Kutunun etiketi", kisisel: true },
    { alan: "metinHiza", tip: "hiza", ad: "Metin hizası" },
    { alan: "uzat", tip: "anahtar", ad: "Sağa uzat",
      ikon: '<path d="M11 5H4.5v10H11" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8.5 10h8m-2.8-2.8L16.5 10l-2.8 2.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>' },
    { alan: "orta", tip: "anahtar", ad: "Orta çizgi (%50)", bolum: "Orta çizgi",
      ikon: '<rect x="3.5" y="4.5" width="13" height="11" rx="1" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M3.5 10h13" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2.2 1.6"/>' },
    { alan: "solaUzat", tip: "anahtar", ad: "Sola uzat", pencerede: true },
    { alan: "ortaTip", tip: "secim", ad: "Orta çizgi tipi", ilk: "kesik", pencerede: true, bolum: "Orta çizgi",
      secenekler: [["duz", "Düz"], ["kesik", "Kesik"], ["nokta", "Noktalı"]] },
    { alan: "kose", tip: "sayi", ad: "Köşe yuvarlaklığı", min: 0, max: 24, pencerede: true },
  ],
  hazirStiller: KUTU_RENKLERI.map(([ad, renk]) => ({ ad, stil: { renk, dolgu: renk } })),
  // Çift tık kısa metin kutusunu, dişli ortak ayar penceresini açar.
  ayarCubukta: false,
  ayarlar(c) { if (c && typeof stilMetinDuzenle === "function") stilMetinDuzenle(c); },
  // Dört köşe ve dört kenarın ortası. Köşe iki yönde, kenar tek yönde taşır.
  tutamaklar: (c) => [
    tut(c, 0, 0), tut(c, 1, 1), tut(c, 0, 1), tut(c, 1, 0),
    tut(c, 0, null), tut(c, 1, null), tut(c, null, 0), tut(c, null, 1),
  ],
  ciz(ctx, c, boyut, secili, stil) {
    const k = kutuKenarlari(c, stil, boyut.width);
    if (!k) return;
    cizgiUygula(ctx, stil);
    // Kenarlar piksel ızgarasına oturtulur (bulanık 1 px çizgi olmasın); dolgu da aynı köşelere.
    const kal = ctx.lineWidth;
    const sol = stil.solaUzat ? Math.min(-kal - 1, k.sol) : cizimKeskinX(k.sol, kal), ust = cizimKeskinY(k.ust, kal), alt = cizimKeskinY(k.alt, kal);
    // Uzatılmış kutunun sağ kenarı ekranın dışında kalır: çizgisi görünmez.
    const sag = stil.uzat ? Math.max(boyut.width + kal + 1, k.sag) : cizimKeskinX(k.sag, kal);
    const w = sag - sol, h = alt - ust, yaricap = stil.kose || 0;
    const yuvarlak = yaricap > 0 && w > 0 && h > 0 && typeof ctx.roundRect === "function";
    if (yuvarlak) {
      ctx.beginPath();
      ctx.roundRect(sol, ust, w, h, Math.min(yaricap, w / 2, h / 2));
    }
    const alfa = ctx.globalAlpha;
    if (Number(stil.dolguSaydamlik) > 0) {
      ctx.fillStyle = cizimRgba(stil.dolgu, stil.dolguSaydamlik);
      ctx.globalAlpha = 1;
      if (yuvarlak) ctx.fill(); else ctx.fillRect(sol, ust, w, h);
    }
    ctx.globalAlpha = alfa;
    if (yuvarlak) ctx.stroke(); else ctx.strokeRect(sol, ust, w, h);
    if (stil.orta) kutuOrtaCiz(ctx, c, stil, Math.max(0, sol), Math.min(sag, boyut.width), kal);
    ctx.globalAlpha = 1;
    const metin = typeof stil.metin === "string" ? stil.metin.trim() : "";
    if (!metin) return;
    // Metin kutunun içinde, üst kenarda; hizası stil.metinHiza. Kutudan taşan kısmı kesilir.
    const gSol = Math.max(sol, 0), gSag = Math.min(sag, boyut.width);
    if (gSag <= gSol) return;
    ctx.beginPath(); ctx.rect(gSol, ust, gSag - gSol, alt - ust); ctx.clip();
    ctx.font = cizimMetinFontu(stil); ctx.textBaseline = "top"; ctx.textAlign = "left";
    // Hiza kutunun ekranda görünen kısmına göre: kutu ekranın solundan taşınca metin ekranın içinde kalır.
    const g = Math.ceil(ctx.measureText(metin).width), bosluk = 6 + kal / 2;
    const hiza = stil.metinHiza;
    const mx = hiza === "orta" ? Math.max(gSol + bosluk, (gSol + gSag - g) / 2)
      : hiza === "sag" ? Math.max(gSol + bosluk, gSag - bosluk - g)
        : gSol + bosluk;
    const metinH = (stil.metinBoyut ?? 12) + 4, pay = 5 + kal / 2;
    const my = stil.metinDikey === "orta" ? (ust + alt - metinH) / 2 + 2 :
      stil.metinDikey === "alt" ? alt - metinH - pay + 2 : ust + pay;
    // Arkasında grafiğin zemini (hafif saydam): mumların üstüne gelen etiket de okunur.
    ctx.fillStyle = cizimRgba(renkler().zemin, 0.88);
    ctx.fillRect(mx - 4, my - 2, g + 8, metinH);
    ctx.fillStyle = stil.metinRenk || stil.renk;
    ctx.fillText(metin, mx, my);
  },
  // Kenarın herhangi bir yerinden tutmak o kenarı taşır; içi bütün kutuyu taşır. Uzatılmış kutuda sağdaki
  // uzantı da gövdedir ve sağ kenar çizilmediği için oradan tutulmaz (sağdaki noktanın zamanı tutamağından taşınır).
  isabet(c, x, y) {
    const stil = cizimStili(c);
    const k = kutuKenarlari(c, stil, Infinity);
    if (k && stil.solaUzat) k.sol = -Infinity;
    if (!k) return null;
    const icinde = x >= k.sol - YAKINLIK && x <= k.sag + YAKINLIK && y >= k.ust - YAKINLIK && y <= k.alt + YAKINLIK;
    if (!icinde) return null;
    const { x1, x2, y1, y2 } = k;
    const sol = x1 <= x2 ? 0 : 1, sag = 1 - sol;
    if (!stil.solaUzat && Math.abs(x - Math.min(x1, x2)) <= YAKINLIK) return { ti: sol, pi: null };
    if (!stil.uzat && Math.abs(x - Math.max(x1, x2)) <= YAKINLIK) return { ti: sag, pi: null };
    if (Math.abs(y - y1) <= YAKINLIK) return { ti: null, pi: 0 };
    if (Math.abs(y - y2) <= YAKINLIK) return { ti: null, pi: 1 };
    return "govde";
  },
  // Orta çizgi açıksa %50 fiyatı eksende.
  eksen(c) {
    const st = cizimStili(c);
    return st.orta ? { p: kutuOrtaFiyat(c), renk: st.renk } : null;
  },
});

modulHazir("kutu");
