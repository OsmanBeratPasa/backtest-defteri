"use strict";

// Fibonacci düzeltme: 1. nokta = seviye 1, 2. nokta = seviye 0 (TradingView'deki yön).
// Dipten tepeye çekilirse 0 tepede, 1 dipte olur; 0,618 "tepeden %61,8 geri çekilme" demek.
// 0'ın altındaki ve 1'in üstündeki seviyeler uzatmadır: 1,618 ilk noktanın, −0,618 ikinci noktanın ötesine düşer.
// "Ters çevir" iki noktanın rolünü değiştirir.
//
// Stil ÇİZİM BAŞINADIR (c.stil). cizimStili(c) üç katmanı birleştirir: FIB_VARSAYILAN (fabrika ayarı) →
// ayar.stil.fib (kullanıcının varsayılanı: yeni çizimler böyle başlar; kendi stili olmayan eski çizimler de bunu
// izler, yani önceki sürümün ortak ayarı aynen görünür) → c.stil. Ayar penceresi (aşağıda) seçili çizimin
// stilini düzenler; ilk değişiklikte stilin tamamı c.stil'e yazılır, çizim ondan sonra varsayılanı izlemez.
//
// Stil alanları:
//   seviyeler: [{ d, renk, acik }, …]   fiyat, dolgu, uzat, ters            (önceki sürümden; anlamları aynı)
//   seviyeYazi, yuzde                   etikette seviye değeri / yüzde olarak (0.618 → 61.8%)
//   etiketYan: "sol" | "sag"            etiketDikey: "ust" | "orta"         yaziBoyutu: "kucuk" | "orta" | "buyuk"
//   kalinlik (1–4), cizgi ("duz" | "kesik" | "nokta")                       seviye çizgileri
//   tekRenk, renk                       bütün seviyeler tek renkte
//   dolguSaydamlik (0–1)                seviyeler arası dolgunun opaklığı
//   trend, trendRenk                    iki nokta arasındaki kesikli çizgi
//   solaUzat                            (uzat = sağa uzat)

// Fabrika ayarı: TradingView'in düzeltme seviyeleri, açık; uzatma seviyeleri (hedef için) hazır ama kapalı gelir.
// Renkler Masa'ya göre (Tur 7): kırmızı ve yeşil yalnızca kâr/zarar için olduğundan seviyeler mavi–mor–kehribar
// aralığında; altın oran (0,618) belirgin. Hepsi orta tonda: açık ve koyu temada da okunur. Kullanıcının kaydettiği
// stil ve şablonlar (ayar.stil.fib, c.stil) olduğu gibi kalır; yalnızca varsayılan değişti.
const FIB_GRI = "#7b8aa3";
const FIB_VARSAYILAN = {
  seviyeler: [
    { d: -0.618, renk: "#9479cc", acik: false }, { d: -0.272, renk: "#b77fae", acik: false },
    { d: 0, renk: FIB_GRI, acik: true }, { d: 0.236, renk: "#6f93c6", acik: true },
    { d: 0.382, renk: "#4f9fbf", acik: true }, { d: 0.5, renk: "#a98fd8", acik: true },
    { d: 0.618, renk: "#d99a2b", acik: true }, { d: 0.786, renk: "#5f7fd6", acik: true },
    { d: 1, renk: FIB_GRI, acik: true },
    { d: 1.272, renk: "#b77fae", acik: false }, { d: 1.618, renk: "#9479cc", acik: false },
  ],
  fiyat: true, dolgu: true, uzat: false, ters: false,
  seviyeYazi: true, yuzde: false, etiketYan: "sol", etiketDikey: "ust", yaziBoyutu: "orta",
  kalinlik: 1, cizgi: "duz", tekRenk: false, renk: FIB_GRI,
  dolguSaydamlik: 0.08, trend: true, trendRenk: FIB_GRI, solaUzat: false,
};
const FIB_YAZI_BOYUTU = { kucuk: 10, orta: 11, buyuk: 13 };

// Hazır şablonlar (silinmez; ayar penceresindeki "Hazır" menüsü). Her biri stilin tamamını taşır: fabrika
// ayarının seçenekleri + kendi seviyeleri.
const fibHazirStil = (seviyeler, ek) => ({ ...FIB_VARSAYILAN, seviyeler: seviyeler.map(([d, renk, acik = true]) => ({ d, renk, acik })), ...ek });
const FIB_BEYAZ = "#ffffff";
const fibBarbarStil = (seviyeler, ek) => fibHazirStil(
  seviyeler.map((s) => (Array.isArray(s) ? [s[0], FIB_BEYAZ, s[1]] : [s, FIB_BEYAZ, true])),
  { tekRenk: true, renk: FIB_BEYAZ, trendRenk: FIB_BEYAZ, dolgu: false, dolguSaydamlik: 0, ...ek },
);
const FIB_HAZIR = [
  { ad: "Klasik", aciklama: "0–1 arası düzeltme seviyeleri", stil: fibHazirStil(FIB_VARSAYILAN.seviyeler.map((s) => [s.d, s.renk, s.acik])) },
  { ad: "Altın bölge", aciklama: "0,5 · 0,618 · 0,705 · 0,786 vurgulu",
    stil: fibHazirStil([[0, FIB_GRI], [0.236, FIB_GRI, false], [0.382, FIB_GRI, false], [0.5, "#98a6bb"], [0.618, "#d99a2b"], [0.705, "#d99a2b"],
      [0.786, "#d99a2b"], [1, FIB_GRI]], { dolguSaydamlik: 0.14 }) },
  { ad: "Uzatmalar", aciklama: "1,272 · 1,618 · 2 · 2,618 hedefleri açık",
    stil: fibHazirStil([[0, FIB_GRI], [0.236, "#6f93c6", false], [0.382, "#4f9fbf"], [0.5, "#a98fd8"], [0.618, "#d99a2b"], [0.786, "#5f7fd6", false],
      [1, FIB_GRI], [1.272, "#b77fae"], [1.618, "#9479cc"], [2, "#3fa7b5"], [2.618, "#6d6fd0"]]) },
  { ad: "Barbar Denge (0,5)", aciklama: "Yalnız orta çizgi (0,5): yıllık, aylık, haftalık ve dip-tepe ortası",
    stil: fibBarbarStil([[0, false], 0.5, [1, false]]) },
  { ad: "Barbar Altın Bölge", aciklama: "Geri çekilme ve altın cep (0,5 · 0,618–0,66 · 0,786–0,886)",
    stil: fibBarbarStil([0, 0.5, 0.618, 0.66, 0.786, 0.886, 1]) },
  { ad: "Barbar Pazartesi Aralığı", aciklama: "Pazartesi yüksek–düşük, orta (0,5) ve dış uzatmalar (±0,5 / ±1 kat)",
    stil: fibBarbarStil([-1, -0.5, 0, 0.5, 0.618, 0.786, 0.886, 1, 1.5, 2]) },
  { ad: "Barbar Tam Fib", aciklama: "Tüm düzeltme ve taşma hedefleri (−0,618'den 1,618'e)",
    stil: fibBarbarStil([-0.618, -0.214, -0.114, 0, 0.34, 0.382, 0.5, 0.618, 0.66, 0.786, 0.886, 1, 1.114, 1.214, 1.382, 1.5, 1.618]) },
];

// Eski sürüm ortak Fibonacci ayarını ayar.fib'te tutuyordu; açılışta yeni yerine (ayar.stil.fib) taşınır.
// Kullanıcının seviyeleri ve renkleri kaybolmaz, çizimler aynı görünür.
if (ayar.fib && typeof ayar.fib === "object") {
  const stiller = ayarBolumu("stil");
  if (!stiller.fib) stiller.fib = ayar.fib;
  delete ayar.fib;
}

// Kullanıcının varsayılan Fibonacci stili (ayar.stil[tur], tur: "fib" ya da "fib-uzatma"); yoksa o türün fabrika
// ayarı. Döndürdüğü nesne değiştirilmez.
function fibAyar(tur = "fib") {
  const s = stilNesnesi(stilNesnesi(ayar.stil)?.[tur]);
  return s && Array.isArray(s.seviyeler) ? s : tur === "fib-uzatma" ? FU_VARSAYILAN : FIB_VARSAYILAN;
}
// Açık seviyeler, küçükten büyüğe: [[değer, renk], …]. a: stil (verilmezse kullanıcının varsayılanı).
const fibSeviyeleri = (a = fibAyar()) => (Array.isArray(a.seviyeler) ? a.seviyeler : FIB_VARSAYILAN.seviyeler)
  .filter((s) => s && s.acik && s.d != null && isFinite(s.d)).sort((x, y) => x.d - y.d).map((s) => [Number(s.d), s.renk]);

// Seviyenin fiyatı. a: stil (verilmezse çizimin kendi stili); yalnızca "ters" alanına bakılır.
function fibFiyati(c, seviye, a = cizimStili(c)) {
  const [bir, sifir] = a.ters ? [c.n[1].p, c.n[0].p] : [c.n[0].p, c.n[1].p];
  return sifir + (bir - sifir) * seviye;
}

// Etiket yazısı: "0.618 (43250.00)", yalnızca biri ya da boş.
function fibEtiket(seviye, fiyat, a) {
  // Türkçe sayı: 0,618 ve %61,8 (fiyat da Türkçe: fiyatYaz).
  const tr = (v) => Number(v.toFixed(4)).toLocaleString("tr-TR", { maximumFractionDigits: 4 });
  const s = a.seviyeYazi === false ? "" : a.yuzde ? `%${tr(seviye * 100)}` : tr(seviye);
  const f = a.fiyat ? fiyatYaz(fiyat) : "";
  return s && f ? `${s} (${f})` : s || f;
}

// Çizimin ekrandaki yerleşimi: seviye çizgileri (y, uçlar) ve etiketler (yazı, yeri, kutusu). ciz ile isabet aynı
// hesabı kullanır; böylece tutulabilen yer çizilen yerle birebir aynıdır. genislik: çizim alanının genişliği
// ("uzat"), olc(yazi): yazının piksel genişliği. Noktalardan biri ekranda değilse null.
function fibYerlesim(c, a, genislik, secili, olc) {
  const x1 = xHesapla(c.n[0].t), x2 = xHesapla(c.n[1].t);
  if (x1 == null || x2 == null) return null;
  const renkOf = (r) => (a.tekRenk ? a.renk : r) || FIB_GRI;
  // Çizgiler piksel sınırına oturur: tek kalınlıkta yarım piksele, çift kalınlıkta tam piksele (bulanık olmasın).
  const kalinlik = Math.max(1, Math.min(4, Math.round(Number(a.kalinlik) || 1))) + (secili ? 1 : 0);
  const otur = (v) => (kalinlik % 2 ? Math.round(v - 0.5) + 0.5 : Math.round(v));
  const sol = a.solaUzat ? 0 : Math.round(Math.min(x1, x2)), sag = a.uzat ? Math.round(genislik) : Math.round(Math.max(x1, x2));
  const seviyeler = [];
  for (const [d, renk] of fibSeviyeleri(a)) {
    const fiyat = fibFiyati(c, d, a), y = yHesapla(fiyat);
    if (y != null) seviyeler.push({ d, fiyat, y: otur(y), renk: renkOf(renk) });
  }
  // Etiket çizginin üstünde durur ("ust") ya da çizgiyle aynı hizada, çizginin ucunun dışında ("orta"); çizgi o
  // kenara uzatılmışsa etiket kenara yaslanır ve çizgi etiketin bittiği yerde başlar: yazı hiçbir durumda çizginin
  // üstüne binmez. Birbirine çok yakın seviyelerde üst üste gelecek etiket yazılmaz (çizgisi çizilir).
  const yaziPx = FIB_YAZI_BOYUTU[a.yaziBoyutu] || FIB_YAZI_BOYUTU.orta;
  const sagda = a.etiketYan === "sag", ortada = a.etiketDikey === "orta";
  const BOSLUK = 6;
  let sonEtiketY = null;
  for (const s of seviyeler) {
    let yazi = fibEtiket(s.d, s.fiyat, a);
    if (yazi && sonEtiketY != null && Math.abs(s.y - sonEtiketY) < yaziPx + 3) yazi = "";
    let bas = sol, son = sag, yaziX = 0, hiza = "left";
    const w = yazi ? Math.ceil(olc(yazi)) : 0;
    if (yazi && ortada) {
      const disariSigar = sagda ? !a.uzat && sag + BOSLUK + w <= genislik : !a.solaUzat && sol - BOSLUK - w >= 0;
      if (disariSigar || sag - sol < w + 4 * BOSLUK) {
        [yaziX, hiza] = sagda ? [sag + BOSLUK, "left"] : [sol - BOSLUK, "right"];
      } else if (sagda) { yaziX = sag - BOSLUK; hiza = "right"; son = sag - w - 2 * BOSLUK; }
      else { yaziX = sol + BOSLUK; bas = sol + w + 2 * BOSLUK; }
    } else if (yazi) {
      [yaziX, hiza] = sagda ? [sag - 4, "right"] : [sol + 4, "left"];
    }
    Object.assign(s, { bas, son, yazi });
    if (!yazi) continue;
    sonEtiketY = s.y;
    const yaziY = ortada ? s.y : Math.floor(s.y - kalinlik / 2) - 2;
    const ust = ortada ? yaziY - yaziPx / 2 : yaziY - yaziPx;
    s.etiket = { x: yaziX, y: yaziY, hiza, taban: ortada ? "middle" : "bottom",
      kutu: { sol: hiza === "left" ? yaziX : yaziX - w, sag: hiza === "left" ? yaziX + w : yaziX, ust, alt: ust + yaziPx } };
  }
  return { x1, x2, sol, sag, kalinlik, seviyeler };
}

// İsabet için yazı ölçüsü: çizimdekiyle aynı yazı tipinde, ekrana bağlı olmayan bir tuvalde.
let fibOlcuTuvali = null;
function fibOlcucu(yaziPx) {
  if (!fibOlcuTuvali) fibOlcuTuvali = document.createElement("canvas").getContext("2d");
  if (!fibOlcuTuvali) return (yazi) => yazi.length * yaziPx * 0.6;
  fibOlcuTuvali.font = `${yaziPx}px ${YAZI_TIPI}`;
  return (yazi) => fibOlcuTuvali.measureText(yazi).width;
}

// Noktanın (x0,y0)–(x1,y1) parçasına piksel uzaklığı.
function fibParcaUzakligi(x, y, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, boy2 = dx * dx + dy * dy;
  const k = boy2 < 1e-12 ? 0 : Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / boy2));
  return uzaklik(x, y, x0 + k * dx, y0 + k * dy);
}

// Trend çizgisi: noktalar arasındaki hareket (kesikli). Düzeltmede iki nokta, uzatmada üç (A → B → C).
function fibTrendCiz(ctx, a, noktalar, belirgin) {
  if (a.trend === false || noktalar.length < 2) return;
  const xy = noktalar.map((n) => [xHesapla(n.t), yHesapla(n.p)]);
  if (xy.some(([x, y]) => x == null || y == null)) return;
  ctx.setLineDash([4, 4]); ctx.strokeStyle = a.trendRenk || FIB_GRI; ctx.lineWidth = 1;
  ctx.globalAlpha = belirgin ? 1 : 0.75;
  ctx.beginPath(); ctx.moveTo(xy[0][0], xy[0][1]);
  for (const [x, y] of xy.slice(1)) ctx.lineTo(x, y);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.setLineDash([]);
}

// Seviyeleri, dolguyu, trend çizgisini ve etiketleri çizer. yer: seviyelerin yerleşimini veren çizim (düzeltmede
// çizimin kendisi; uzatmada fuSanal), noktalar: trend çizgisinin noktaları.
function fibCiz(ctx, yer, a, boyut, secili, uzerinde, noktalar) {
  const yaziPx = FIB_YAZI_BOYUTU[a.yaziBoyutu] || FIB_YAZI_BOYUTU.orta;
  ctx.font = `${yaziPx}px ${YAZI_TIPI}`;
  const y = fibYerlesim(yer, a, boyut.width, secili, (m) => ctx.measureText(m).width);
  if (!y) return;
  const { sol, sag, kalinlik, seviyeler } = y;

  // Seviyeler arası dolgu: bantlar aynı tam piksel sınırını paylaşır, üst üste binmez ve aralarında boşluk kalmaz.
  const opaklik = Math.max(0, Math.min(1, Number(a.dolguSaydamlik ?? 0.08) || 0)) * (secili || uzerinde ? 1.5 : 1);
  if (a.dolgu && opaklik > 0 && sag > sol) {
    for (let k = 0; k < seviyeler.length - 1; k++) {
      const ya = Math.round(seviyeler[k].y), yb = Math.round(seviyeler[k + 1].y);
      ctx.fillStyle = cizimRgba(seviyeler[k + 1].renk, Math.min(1, opaklik));
      ctx.fillRect(sol, Math.min(ya, yb), sag - sol, Math.abs(yb - ya));
    }
  }
  fibTrendCiz(ctx, a, noktalar, secili || uzerinde);

  // Seviye çizgileri ve etiketleri (yerleri fibYerlesim'de).
  for (const s of seviyeler) {
    if (s.son > s.bas) {
      cizgiUygula(ctx, { renk: s.renk, kalinlik, cizgi: a.cizgi });
      ctx.beginPath(); ctx.moveTo(s.bas, s.y); ctx.lineTo(s.son, s.y); ctx.stroke();
    }
    if (!s.etiket) continue;
    ctx.fillStyle = s.renk;
    ctx.textAlign = s.etiket.hiza;
    ctx.textBaseline = s.etiket.taban;
    ctx.fillText(s.yazi, s.etiket.x, s.etiket.y);
  }
  ctx.setLineDash([]);
}

// Yalnızca çizilen yerlerden tutulur: seviye çizgileri ve trend çizgisi (YAKINLIK, öbür çizgi araçlarıyla aynı
// pay), seviye etiketleri; uç tutamakları fare.js'te. Seviyelerin arası (dolgu) boştur: oraya tıklamak alttaki
// çizime ya da grafiğe geçer.
function fibIsabet(yer, a, secili, x, y, noktalar) {
  const yaziPx = FIB_YAZI_BOYUTU[a.yaziBoyutu] || FIB_YAZI_BOYUTU.orta;
  const yl = fibYerlesim(yer, a, grafik.timeScale().width(), secili, fibOlcucu(yaziPx));
  if (!yl) return null;
  for (const s of yl.seviyeler) {
    if (s.son > s.bas && parcayaYakin(x, y, s.bas, s.son, s.y)) return "govde";
    const k = s.etiket?.kutu;
    if (k && x >= k.sol - 2 && x <= k.sag + 2 && y >= k.ust - 2 && y <= k.alt + 2) return "govde";
  }
  if (a.trend === false) return null;
  for (let k = 0; k < noktalar.length - 1; k++) {
    const x0 = xHesapla(noktalar[k].t), y0 = yHesapla(noktalar[k].p), x1 = xHesapla(noktalar[k + 1].t), y1 = yHesapla(noktalar[k + 1].p);
    if ([x0, y0, x1, y1].every((v) => v != null) && fibParcaUzakligi(x, y, x0, y0, x1, y1) <= YAKINLIK) return "govde";
  }
  return null;
}

cizim.turEkle("fib", {
  ad: "Fibonacci",
  aracAdi: "Fibonacci düzeltme",
  ikon: '<path d="M3 4h14M3 8h14M3 12h14M3 16h14" stroke="currentColor" stroke-width="1.3"/><path d="M4 16L16 4" stroke="currentColor" stroke-width="1" stroke-dasharray="2 2"/>',
  tus: "F",
  kategori: "fibonacci", sira: 40,
  ipucuEk: "Çift tık: ayarlar",
  nokta: 2,
  varsayilanStil: FIB_VARSAYILAN,
  tutamaklar: (c) => [tut(c, 0, 0), tut(c, 1, 1)],
  ciz(ctx, c, boyut, secili, a) {
    fibCiz(ctx, c, a, boyut, secili, !secili && cizim.uzerinde === c.id, c.n);
  },
  // Çizime çift tık ve seçili çizim çubuğundaki ayar düğmesi: o çizimin stili. Araç düğmesine çift tık (c yok):
  // seçili bir Fibonacci varsa onun, yoksa varsayılan stil.
  ayarlar: (c) => fibAyarAc(c),
  // Yalnızca çizilen yerlerden tutulur: seviye çizgileri ve trend çizgisi (YAKINLIK, öbür çizgi araçlarıyla aynı
  // pay), seviye etiketleri; uç tutamakları fare.js'te. Seviyelerin arası (dolgu) boştur: oraya tıklamak alttaki
  // çizime ya da grafiğe geçer.
  isabet: (c, x, y) => fibIsabet(c, cizimStili(c), cizim.secili === c.id, x, y, c.n),
});

// Sol araç menüsünün "Barbarians" bölümündeki hazır Fibonacci araçları: doğrudan o şablonla çizer (hepsi beyaz).
const FIB_IKON = '<path d="M3 4h14M3 8h14M3 12h14M3 16h14" stroke="currentColor" stroke-width="1.3"/><path d="M4 16L16 4" stroke="currentColor" stroke-width="1" stroke-dasharray="2 2"/>';
for (const [kimlik, ad, hazirAd, sira, ipucuEk] of [
  ["fib-barbar-denge", "Barbar Denge (0,5)", "Barbar Denge (0,5)", 45, "Yalnız 0,5 orta çizgi · beyaz"],
  ["fib-barbar-altin", "Barbar Altın Bölge", "Barbar Altın Bölge", 46, "0,5 · 0,618–0,66 · 0,786–0,886 · beyaz"],
  ["fib-barbar-pazartesi", "Barbar Pazartesi Aralığı", "Barbar Pazartesi Aralığı", 47, "Pazartesi aralığı ve ±0,5 / ±1 uzatmalar · beyaz"],
  ["fib-barbar-tam", "Barbar Tam Fib", "Barbar Tam Fib", 48, "Tüm Barbarians seviyeleri birlikte · beyaz"],
]) {
  cizim.turEkle(kimlik, {
    ad,
    aracAdi: ad,
    ikon: FIB_IKON,
    kategori: "fibonacci",
    bolum: "Barbarians",
    sira,
    ipucuEk,
    nokta: 2,
    hedefTur: "fib",
    baslangicStil: FIB_HAZIR.find((h) => h.ad === hazirAd)?.stil,
    ciz(ctx, c, boyut, secili, a) {
      fibCiz(ctx, c, a, boyut, secili, !secili && cizim.uzerinde === c.id, c.n);
    },
    ayarlar: (c) => fibAyarAc(c),
  });
}

// ─── Trend tabanlı Fibonacci uzatması ────────────────────────────────────────
// Üç tık (TradingView'deki gibi): A hareketin başı, B hareketin sonu, C geri çekilmenin bittiği yer. Seviye d'nin
// fiyatı C + (B − A) × d: 0 C'de, 1 "AB kadar bir hareket daha", 1,618 AB'nin 1,618 katı. Seviyeler C'den başlar,
// sağa AB'nin mum genişliği kadar uzanır (en az 10 mum). Düzeltmeyle aynı stil alanları ve aynı ayar penceresi
// (Ters çevir yok). Köşe köşe çizilir (fare.js "cok", enAz/enCok 3): üçüncü tıkta kendiliğinden biter; Esc,
// Backspace ve sağ tık polyline'daki gibi çalışır.
const FU_VARSAYILAN = {
  ...FIB_VARSAYILAN,
  seviyeler: [
    { d: 0, renk: FIB_GRI, acik: true }, { d: 0.236, renk: "#6f93c6", acik: false },
    { d: 0.382, renk: "#4f9fbf", acik: true }, { d: 0.5, renk: "#a98fd8", acik: false },
    { d: 0.618, renk: "#d99a2b", acik: true }, { d: 0.786, renk: "#5f7fd6", acik: false },
    { d: 1, renk: FIB_GRI, acik: true }, { d: 1.272, renk: "#b77fae", acik: true },
    { d: 1.618, renk: "#9479cc", acik: true }, { d: 2, renk: "#3fa7b5", acik: true },
    { d: 2.618, renk: "#6d6fd0", acik: true }, { d: 3.618, renk: "#5f7fd6", acik: false },
    { d: 4.236, renk: "#9479cc", acik: false },
  ],
};
const FU_HAZIR = [
  { ad: "Klasik", aciklama: "0 · 0,382 · 0,618 · 1 · 1,272 · 1,618 · 2 · 2,618", stil: fibHazirStil(FU_VARSAYILAN.seviyeler.map((s) => [s.d, s.renk, s.acik])) },
  { ad: "Hedefler", aciklama: "yalnız 1 · 1,272 · 1,618 · 2,618",
    stil: fibHazirStil([[0, FIB_GRI], [0.618, "#d99a2b", false], [1, FIB_GRI], [1.272, "#b77fae"], [1.618, "#d99a2b"], [2, "#3fa7b5", false], [2.618, "#6d6fd0"]]) },
  { ad: "Tam", aciklama: "0'dan 4,236'ya bütün seviyeler", stil: fibHazirStil(FU_VARSAYILAN.seviyeler.map((s) => [s.d, s.renk, true])) },
  { ad: "Barbar Uzatma", aciklama: "Trend hedefleri (0,5 · 0,618–0,66 · 0,786–0,886 · 1 · 1,618 · 2,618)",
    stil: fibBarbarStil([0, 0.5, 0.618, 0.66, 0.786, 0.886, 1, 1.272, 1.618, 2.618]) },
];
const FU_EN_AZ_MUM = 10;

// Seviyenin fiyatı: C + (B − A) × d.
function fuFiyati(c, seviye) {
  const [A, B, C] = c.n;
  return C.p + (B.p - A.p) * seviye;
}

// Düzeltmenin yerleşimine (fibYerlesim) verilen sanal iki noktalı çizim: seviye 1 (C + AB) ve seviye 0 (C);
// zamanları seviyelerin yatay uçları. Gelecekteki zaman da çevrilir (zamandanDizi sonrasını süreyle sayar).
function fuSanal(c) {
  const [A, B, C] = c.n;
  const jC = zamandanDizi(C.t), en = Math.max(FU_EN_AZ_MUM, Math.abs(zamandanDizi(B.t) - zamandanDizi(A.t)));
  return { n: [{ t: dizidenZamana(jC + en), p: C.p + (B.p - A.p) }, { t: C.t, p: C.p }] };
}

cizim.turEkle("fib-uzatma", {
  ad: "Fibonacci uzatması",
  aracAdi: "Trend tabanlı Fibonacci uzatması",
  ikon: '<path d="M2 17L6 7L9.5 12" stroke="currentColor" stroke-width="1" stroke-dasharray="2 2" fill="none"/><path d="M10 3h8M10 7h8M10 11h8M10 15h8" stroke="currentColor" stroke-width="1.3"/>',
  kategori: "fibonacci", sira: 41,
  ipucuEk: "Üç tık: hareketin başı, sonu, geri çekilmenin bittiği yer · Çift tık: ayarlar",
  nokta: "cok", enAz: 3, enCok: 3,
  varsayilanStil: FU_VARSAYILAN,
  tutamakImleci: "move",
  tutamaklar: (c) => c.n.map((_, k) => tut(c, k, k)),
  dogrula: (c) => c.n.length === 3,
  ciz(ctx, c, boyut, secili, a) {
    const uzerinde = !secili && cizim.uzerinde === c.id;
    // Çizilirken (A ve fareyi izleyen B): yalnızca trend çizgisi.
    if (c.n.length < 3) { fibTrendCiz(ctx, { ...a, trend: true }, c.n, true); return; }
    fibCiz(ctx, fuSanal(c), { ...a, ters: false }, boyut, secili, uzerinde, c.n);
  },
  isabet: (c, x, y) => (c.n.length < 3 ? null : fibIsabet(fuSanal(c), { ...cizimStili(c), ters: false }, cizim.secili === c.id, x, y, c.n)),
  ayarlar: (c) => fibAyarAc(c, "fib-uzatma"),
});

// Ayar penceresinin türe göre farkları.
const FIB_TURLERI = {
  fib: { varsayilan: FIB_VARSAYILAN, hazir: FIB_HAZIR, baslik: "Fibonacci", ters: true, fiyat: (c, d, s) => fibFiyati(c, d, s) },
  "fib-uzatma": { varsayilan: FU_VARSAYILAN, hazir: FU_HAZIR, baslik: "Fibonacci uzatması", ters: false, fiyat: (c, d) => fuFiyati(c, d) },
};

// ─── Ayar penceresi ──────────────────────────────────────────────────────────
// Bileşenlerle kurulur (js/bilesen/: pencere, onayKutusu, sayiKutusu, renkDugmesi, …). Seçili Fibonacci'nin kendi
// stilini düzenler; çizim verilmediyse kullanıcının varsayılan stilini (ayar.stil.fib). Her değişiklik anında
// uygulanır ve kaydedilir; arkadaki grafik görünür kalır. Ayrı bir "Kaydet" yok, "Tamam" yalnızca kapatır.
let fibAcikPencere = null;      // açıkken: { p, c }

// Depodan gelen stili pencerenin düzenleyeceği hâle getirir: bütün alanlar dolu, seviyeler sayı ve sıralı.
function fibDuzenlenecekStil(ham, varsayilan = FIB_VARSAYILAN) {
  const s = { ...stilKopya(varsayilan), ...stilKopya(ham) };
  s.seviyeler = (Array.isArray(s.seviyeler) ? s.seviyeler : stilKopya(varsayilan).seviyeler)
    .filter((x) => x && x.d != null && isFinite(x.d))
    .map((x) => ({ d: Number(x.d), renk: blHex(x.renk) || FIB_GRI, acik: !!x.acik }))
    .sort((x, y) => x.d - y.d);
  return s;
}

// Kendi stili olmayan Fibonacci'ler varsayılanı izler. Varsayılan bir çizimin penceresinden değiştirilirken
// ("Varsayılan yap") onlar olduğu gibi kalsın diye o anki görünüşleri kendi stilleri olarak yazılır.
function fibStilleriSabitle(tur = "fib") {
  let degisti = false;
  for (const liste of Object.values(cizim.depo)) {
    if (!Array.isArray(liste)) continue;
    for (const x of liste) {
      if (x && x.tur === tur && !stilNesnesi(x.stil)) { x.stil = stilKopya(cizimStili(x)); degisti = true; }
    }
  }
  if (degisti) cizimKaydet();
}

// Yeni seviye için değer: listede olmayan ilk yaygın seviye.
const FIB_EK_SEVIYELER = [0.705, 0.886, 1.272, 1.414, 1.618, 2, 2.618, 3.618, 4.236, -0.272, -0.618, 0.236, 0.382, 0.5, 0.618, 0.786];
const FIB_EK_RENKLER = ["#3fa7b5", "#6d6fd0", "#b77fae", "#9479cc", "#d99a2b", "#4f9fbf", "#5f7fd6", "#a98fd8"];

function fibAyarAc(istenen, tur = "fib") {
  const K = FIB_TURLERI[tur] || FIB_TURLERI.fib;
  if (typeof pencere !== "object" || typeof onayKutusu !== "function") { bildir("Ayar penceresi açılamadı: bileşenler yüklenmemiş.", "warning"); return; }
  const secili = seciliCizim();
  const c = istenen?.tur === tur ? istenen : secili?.tur === tur ? secili : null;
  let stil = fibDuzenlenecekStil(c ? cizimStili(c) : fibAyar(tur), K.varsayilan);

  // Düzenlenen stilin tamamını yazar: çizime (c.stil) ya da varsayılana (ayar.stil.fib).
  const uygula = () => (c ? stilYaz(c, stil) : varsayilanStilYaz(tur, stil));
  const degistir = (alan, deger) => { stil[alan] = deger; uygula(); };
  const isaretle = (el, ad) => { el.dataset.fib = ad; return el; };
  const satir = (...ogeler) => blOge("div", "bl-satir", null, ogeler);
  const onay = (alan, yazi, sonra) => isaretle(onayKutusu({ deger: stil[alan] !== false && !!stil[alan], yazi,
    degisince: (v) => { degistir(alan, v); if (sonra) sonra(v); } }), alan);
  const solukYap = (el, soluk) => { el.classList.toggle("fib-soluk", !!soluk); return el; };

  // ── Seviyeler ──────────────────────────────────────────────────────────────
  const svListe = blOge("div", "fib-sv-liste");
  const svSayi = blOge("span", "fib-sv-sayi");
  const tumu = isaretle(onayKutusu({ yazi: "Tüm seviyeler", degisince: (v) => {
    for (const s of stil.seviyeler) s.acik = v;
    uygula(); satirlariYaz();
  } }), "tumu");
  const tumuGirdi = tumu.querySelector("input");
  let satirlar = [];      // { s, el, acik, sayi, renk, fiyat }

  // Başlıktaki sayaç ve "tümü" kutusu, satırlardaki fiyatlar: her değişiklikten sonra.
  function ozetYaz() {
    const acik = stil.seviyeler.filter((s) => s.acik).length, n = stil.seviyeler.length;
    svSayi.textContent = n ? `${acik} / ${n} açık` : "";
    tumu.degerYaz(n > 0 && acik === n);
    if (tumuGirdi) tumuGirdi.indeterminate = acik > 0 && acik < n;
    svListe.classList.toggle("fib-tek-renk", !!stil.tekRenk);
    for (const r of satirlar) {
      r.el.classList.toggle("fib-kapali", !r.s.acik);
      r.fiyat.textContent = c ? fiyatYaz(K.fiyat(c, r.s.d, stil)) : "";
    }
  }
  function satirKur(s) {
    const r = { s };
    r.acik = isaretle(onayKutusu({ deger: s.acik, baslik: "Göster / gizle", degisince: (v) => { s.acik = v; uygula(); ozetYaz(); } }), "acik");
    r.sayi = isaretle(sayiKutusu({ deger: s.d, adim: 0.1, min: -100, max: 100, genislik: 92, baslik: "Seviye değeri",
      degisince: (v) => { s.d = v; uygula(); ozetYaz(); } }), "d");
    r.renk = isaretle(renkDugmesi({ renk: s.renk, baslik: "Seviye rengi", degisince: (renk) => { s.renk = renk; uygula(); } }), "renk");
    r.fiyat = blOge("span", "fib-sv-fiyat");
    const sil = isaretle(ikonDugme({ ikon: BL_IKON.cop, baslik: "Seviyeyi sil", sinif: "fib-sv-sil", tikla: () => {
      stil.seviyeler = stil.seviyeler.filter((x) => x !== s);
      uygula(); satirlariYaz();
    } }), "sil");
    r.el = blOge("div", "fib-sv-satir", { "data-fib-satir": "" }, [r.acik, r.sayi, r.renk, r.fiyat, sil]);
    // Sıralama yazarken değil, değer kutusundan çıkınca: satır yazanın elinin altından kaymasın.
    dinle(r.sayi.girdi, "blur", siralaIste, "fib");
    return r;
  }
  function satirlariYaz() {
    satirlar = stil.seviyeler.map(satirKur);
    svListe.replaceChildren(...(satirlar.length ? satirlar.map((r) => r.el) : [blOge("div", "bl-not fib-sv-bos", { yazi: "Seviye yok. Aşağıdan ekleyebilirsin." })]));
    ozetYaz();
  }
  // Seviyeleri değere göre sıralar (model ve satırlar). Sıra değiştiyse kaydeder.
  function sirala() {
    if (!fibAcikPencere || fibAcikPencere.p !== p) return;
    const sirali = [...stil.seviyeler].sort((x, y) => x.d - y.d);
    if (sirali.every((s, k) => s === stil.seviyeler[k])) return;
    stil.seviyeler = sirali;
    const odak = document.activeElement;
    satirlar.sort((x, y) => sirali.indexOf(x.s) - sirali.indexOf(y.s));
    svListe.append(...satirlar.map((r) => r.el));
    // Taşınan öğe odağını yitirir; odak (Tab ile geçilen sonraki kutu) geri verilir.
    if (odak && odak !== document.activeElement && svListe.contains(odak)) odak.focus({ preventScroll: true });
    uygula();
  }
  // Odak bir tıkla değiştiyse sıralama tık bitince yapılır: basış ile bırakış arasında satırlar yer değiştirirse
  // tık başka satıra düşerdi.
  let fareBasili = false, siralamaBekliyor = false;
  function siralaIste() {
    if (fareBasili) siralamaBekliyor = true; else sirala();
  }
  function seviyeEkle() {
    const mevcut = new Set(stil.seviyeler.map((s) => s.d));
    const d = FIB_EK_SEVIYELER.find((x) => !mevcut.has(x)) ?? Number((Math.max(1, ...mevcut) + 0.5).toFixed(3));
    const s = { d, renk: FIB_EK_RENKLER[stil.seviyeler.length % FIB_EK_RENKLER.length], acik: true };
    stil.seviyeler.push(s);
    uygula(); satirlariYaz();
    // Yeni satır sonda durur (kutusundan çıkınca yerine gider); değeri hemen yazılabilsin.
    const r = satirlar.find((x) => x.s === s);
    r.el.scrollIntoView({ block: "nearest" });
    r.sayi.girdi.focus(); r.sayi.girdi.select();
  }
  const sekmeSeviyeler = blOge("div", "fib-sekme", null, [
    blOge("div", "fib-sv-bas", null, [tumu, blOge("span", "bl-esnek"), svSayi]),
    svListe,
    blOge("div", "fib-sv-alt", null, [isaretle(yaziDugme({ yazi: "Seviye ekle", ikon: BL_IKON.arti, tikla: seviyeEkle }), "ekle")]),
  ]);

  // ── Stil / Etiketler / Seçenekler ──────────────────────────────────────────
  // Şablon uygulanınca ya da varsayılana dönülünce baştan kurulur (doldur).
  const sekmeStil = blOge("div", "fib-sekme"), sekmeEtiket = blOge("div", "fib-sekme"), sekmeSecenek = blOge("div", "fib-sekme");
  function digerSekmeleriYaz() {
    const secim = (alan, baslik, secenekler) => isaretle(secimListesi({ deger: stil[alan], baslik, secenekler, degisince: (v) => degistir(alan, v) }), alan);
    // Stil
    const tekRenkDugme = solukYap(isaretle(renkDugmesi({ renk: blHex(stil.renk) || FIB_GRI, baslik: "Seviyelerin rengi", degisince: (r) => degistir("renk", r) }), "renk"), !stil.tekRenk);
    const yuzdeYaz = () => `%${Math.round((Number(stil.dolguSaydamlik) || 0) * 100)}`;
    const opaklikYazi = blOge("span", "fib-yuzde", { yazi: yuzdeYaz() });
    const opaklik = isaretle(kaydirici({ deger: Math.round((Number(stil.dolguSaydamlik) || 0) * 100), min: 0, max: 50, baslik: "Dolgu opaklığı",
      degisince: (v) => { degistir("dolguSaydamlik", v / 100); opaklikYazi.textContent = yuzdeYaz(); } }), "dolguSaydamlik");
    const opaklikKap = solukYap(blOge("span", "fib-opaklik", null, [opaklik, opaklikYazi]), !stil.dolgu);
    const trendDugme = solukYap(isaretle(renkDugmesi({ renk: blHex(stil.trendRenk) || FIB_GRI, baslik: "Trend çizgisinin rengi", degisince: (r) => degistir("trendRenk", r) }), "trendRenk"), stil.trend === false);
    sekmeStil.replaceChildren(
      satir(blOge("span", "bl-etiket", { yazi: "Seviye çizgileri" }),
        isaretle(kalinlikSecici({ deger: Math.max(1, Math.min(4, Math.round(Number(stil.kalinlik) || 1))), degisince: (v) => degistir("kalinlik", v) }), "kalinlik"),
        isaretle(cizgiTipiSecici({ deger: ["duz", "kesik", "nokta"].includes(stil.cizgi) ? stil.cizgi : "duz", degisince: (v) => degistir("cizgi", v) }), "cizgi")),
      satir(onay("tekRenk", "Tek renk kullan", (v) => { solukYap(tekRenkDugme, !v); ozetYaz(); }), blOge("span", "bl-esnek"), tekRenkDugme),
      blOge("div", "bl-ayrac"),
      satir(onay("dolgu", "Dolgu", (v) => solukYap(opaklikKap, !v)), blOge("span", "bl-esnek"), opaklikKap),
      satir(onay("trend", "Trend çizgisi", (v) => solukYap(trendDugme, !v)), blOge("span", "bl-esnek"), trendDugme),
    );
    // Etiketler
    const yuzde = solukYap(onay("yuzde", "Yüzde olarak göster"), stil.seviyeYazi === false);
    sekmeEtiket.replaceChildren(
      satir(onay("seviyeYazi", "Seviye değeri", (v) => solukYap(yuzde, !v))),
      blOge("div", "bl-satir fib-girinti", null, [yuzde]),
      satir(onay("fiyat", "Fiyat")),
      blOge("div", "bl-ayrac"),
      satir(blOge("span", "bl-etiket", { yazi: "Konum" }),
        secim("etiketYan", "Yatay konum", [{ deger: "sol", yazi: "Sol" }, { deger: "sag", yazi: "Sağ" }]),
        secim("etiketDikey", "Dikey konum", [{ deger: "ust", yazi: "Çizginin üstü" }, { deger: "orta", yazi: "Çizginin ortası" }])),
      satir(blOge("span", "bl-etiket", { yazi: "Yazı boyutu" }),
        secim("yaziBoyutu", "Yazı boyutu", [{ deger: "kucuk", yazi: "Küçük" }, { deger: "orta", yazi: "Orta" }, { deger: "buyuk", yazi: "Büyük" }])),
    );
    // Seçenekler
    sekmeSecenek.replaceChildren(
      satir(onay("uzat", "Çizgileri sağa uzat")),
      satir(onay("solaUzat", "Çizgileri sola uzat")),
      ...(K.ters ? [blOge("div", "bl-ayrac"),
        satir(onay("ters", "Ters çevir", ozetYaz)),
        blOge("div", "bl-not fib-girinti", { yazi: "0 ve 1 seviyeleri yer değiştirir: 0 ilk noktaya, 1 ikinci noktaya geçer." })] : []),
    );
  }
  // Seçim listesinin değeri bilinmeyen bir şeyse (eski ya da bozuk kayıt) varsayılanı gösterilsin.
  for (const [alan, gecerli] of [["etiketYan", ["sol", "sag"]], ["etiketDikey", ["ust", "orta"]], ["yaziBoyutu", ["kucuk", "orta", "buyuk"]]]) {
    if (!gecerli.includes(stil[alan])) stil[alan] = FIB_VARSAYILAN[alan];
  }
  function doldur() { satirlariYaz(); digerSekmeleriYaz(); }

  // ── Alt çubuk: şablonlar ───────────────────────────────────────────────────
  // Bütün stili değiştirir (şablon, hazır şablon, fabrika ayarı) ve pencereyi yeni stille yeniden yazar.
  function stiliDegistir(yeni) {
    stil = fibDuzenlenecekStil(yeni, K.varsayilan);
    if (c) { c.stil = stilKopya(stil); cizimKaydet(); yenidenCiz(); } else varsayilanStilYaz(tur, stil);
    doldur();
  }
  const sablonDugme = isaretle(yaziDugme({ yazi: "Şablon", ok: true, baslik: "Şablonlar: kaydet, uygula, varsayılan yap", tikla: () => sablonMenusu.ac(sablonDugme, {
    yon: "ust",
    sablonlar: () => sablonlar(tur),
    uygula(ad) {
      const s = sablonlar(tur).find((x) => sablonAdiAyni(x.ad, ad));
      if (s) stiliDegistir(s.stil);
    },
    kaydet(ad) { if (sablonKaydet(tur, ad, stil)) bildir(`“${ad}” şablonu kaydedildi.`); },
    sil(ad) { sablonSil(tur, ad); },
    // Varsayılanı düzenlerken "Varsayılan yap" anlamsız: zaten o düzenleniyor.
    varsayilanYap: c ? () => {
      fibStilleriSabitle(tur);
      varsayilanStilYaz(tur, stil);
      bildir(`Yeni ${K.baslik} çizimleri bu stille başlayacak.`);
    } : undefined,
    varsayilanaDon() { stiliDegistir(K.varsayilan); },
  }) }), "sablon");
  const hazirDugme = isaretle(yaziDugme({ yazi: "Hazır", ok: true, baslik: "Hazır şablonlar", tikla: () => {
    const kok = blOge("div", "bl-menu fib-hazir", null, [blOge("div", "bl-menu-baslik", { yazi: "Hazır şablonlar" })]);
    for (const h of K.hazir) {
      const oge = blOge("button", "bl-menu-oge", { type: "button", "data-ad": h.ad }, [
        blOge("span", "fib-hazir-ornek", null, h.stil.seviyeler.filter((s) => s.acik).slice(0, 8).map((s) => {
          const cizgi = blOge("i");
          cizgi.style.background = s.renk;
          return cizgi;
        })),
        blOge("span", "bl-menu-metin", null, [blOge("span", "bl-menu-yazi", { yazi: h.ad }), blOge("span", "bl-menu-aciklama", { yazi: h.aciklama })]),
      ]);
      dinle(oge, "click", () => { acilirKutu.kapat(); stiliDegistir(h.stil); }, "fib");
      kok.append(oge);
    }
    hazirDugme.setAttribute("aria-expanded", String(acilirKutu.ac(hazirDugme, kok, { sinif: "bl-acilir-menu", etiket: "Hazır şablonlar", yon: "ust",
      kapaninca: () => hazirDugme.setAttribute("aria-expanded", "false") })));
  } }), "hazir");

  doldur();
  const p = pencere.ac({
    baslik: c ? K.baslik : `${K.baslik} · varsayılan stil`,
    genislik: 420,
    sekmeler: [{ ad: "Seviyeler", icerik: sekmeSeviyeler }, { ad: "Stil", icerik: sekmeStil }, { ad: "Etiketler", icerik: sekmeEtiket }, { ad: "Seçenekler", icerik: sekmeSecenek }],
    altSol: [sablonDugme, hazirDugme],
    altSag: isaretle(yaziDugme({ yazi: "Tamam", birincil: true, tikla: () => p.kapat() }), "tamam"),
    kapaninca() {
      for (const b of birak) b();
      if (fibAcikPencere?.p === p) fibAcikPencere = null;
    },
  });
  p.el.classList.add("fib-pencere");
  p.el.dataset.fibHedef = c ? "cizim" : "varsayilan";
  p.el.dataset.fibTur = tur;
  if (!c) p.govde.prepend(blOge("div", "bl-not fib-varsayilan-not", { yazi: `Yeni ${K.baslik} çizimleri bu stille başlar; kendi stili olmayan çizimler de bunu izler.` }));
  fibAcikPencere = { p, c };
  const birak = [
    dinle(p.el, "pointerdown", () => { fareBasili = true; }, "fib", true),
    dinle(window, "pointerup", () => {
      fareBasili = false;
      if (!siralamaBekliyor) return;
      siralamaBekliyor = false;
      setTimeout(guvenli("fib", sirala), 0);      // tık (click) işlendikten sonra
    }, "fib", true),
    dinle(window, "pointercancel", () => { fareBasili = false; }, "fib", true),
  ];
  return p;
}

// ─── Üst çubukta hızlı şablon ve seçenek düğmeleri ────────────────────────────
let fibHizliCubuk = null;
function fibHazirEslesir(s, h) {
  const a = fibSeviyeleri(s).map(([d]) => d), b = fibSeviyeleri(h.stil).map(([d]) => d);
  return a.length === b.length && a.every((d, k) => Math.abs(d - b[k]) < 1e-6) && !!s.dolgu === !!h.stil.dolgu;
}
function fibHizliGuncelle() {
  const d = fibHizliCubuk;
  if (!d || !d.kap.isConnected || seciliCizim() !== d.c) return;
  const s = cizimStili(d.c);
  for (const fn of d.guncelle) fn(s);
}
olay.dinle("cubuk", (c, kap) => {
  fibHizliCubuk = null;
  if (!kap || (c.tur !== "fib" && c.tur !== "fib-uzatma")) return;
  const hazirListe = c.tur === "fib" ? FIB_HAZIR : FU_HAZIR;
  const sablonlar = c.tur === "fib"
    ? [["Denge", "Barbar Denge (0,5)"], ["Altın", "Barbar Altın Bölge"], ["Pazartesi", "Barbar Pazartesi Aralığı"], ["Tam Fib", "Barbar Tam Fib"], ["Klasik", "Klasik"]]
    : [["Barbar Uzatma", "Barbar Uzatma"], ["Klasik", "Klasik"], ["Hedefler", "Hedefler"]];
  const secenekler = c.tur === "fib" ? [["Ters", "ters", "Seviyeleri ters çevir"], ["Uzat", "uzat", "Çizgileri sağa uzat"]] : [["Uzat", "uzat", "Çizgileri sağa uzat"]];
  const ayrac = () => { const s = document.createElement("span"); s.className = "cubuk-ayrac"; s.setAttribute("aria-hidden", "true"); return s; };
  const dugme = (yazi, ipucu, veri, tikla) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "fib-hizli"; b.textContent = yazi;
    if (ipucu) b.dataset.ipucu = ipucu;
    Object.assign(b.dataset, veri);
    dinle(b, "click", tikla, "fib");
    return b;
  };
  const guncelle = [];
  kap.append(ayrac());
  for (const [kisa, hazirAd] of sablonlar) {
    const h = hazirListe.find((x) => x.ad === hazirAd);
    if (!h) continue;
    const b = dugme(kisa, h.aciklama, { fibHizli: hazirAd }, () => stilYaz(c, stilKopya(h.stil)));
    kap.append(b);
    guncelle.push((s) => {
      const a = fibHazirEslesir(s, h);
      b.classList.toggle("aktif", a);
      b.setAttribute("aria-pressed", String(a));
    });
  }
  kap.append(ayrac());
  for (const [yazi, alan, ipucu] of secenekler) {
    const b = dugme(yazi, ipucu, { fibAnahtar: alan }, () => stilYaz(c, { ...cizimStili(c), [alan]: !cizimStili(c)[alan] }));
    kap.append(b);
    guncelle.push((s) => {
      const a = !!s[alan];
      b.classList.toggle("aktif", a);
      b.setAttribute("aria-pressed", String(a));
    });
  }
  fibHizliCubuk = { c, kap, guncelle };
  fibHizliGuncelle();
}, "fib");
olay.dinle("cizim", fibHizliGuncelle, "fib");

// Veri baştan kurulunca (parite, zaman dilimi) açık pencerenin çizimi ekranda olmayabilir: pencere kapanır.
olay.dinle("kurulum", () => { if (fibAcikPencere) fibAcikPencere.p.kapat(); }, "fib");

modulHazir("fib");
