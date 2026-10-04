"use strict";

// js/hesap/hacim-profili.js: hacim profili hesabı (satırlara dağıtma, POC, VAH, VAL). Tarayıcısız çalışır.
// Her sayı ya elle hesaplanmış küçük bir örnekle ya da bu dosyadaki bağımsız, yavaş (kaba kuvvet) hesapla
// karşılaştırılır. Kaba hesaplar modülün kısa yollarını (satır tahmini, ilk/orta/son satır ayrımı) kullanmaz.
const fs = require("node:fs");
const path = require("node:path");

const PAY = 1e-9; // istenen doğruluk: göreli hata

const goreli = (a, b) => (a === b ? 0 : Math.abs(a - b) / Math.max(Math.abs(a), Math.abs(b)));
const dizi = (x) => Array.from(x); // Float64Array → düz dizi (karşılaştırma JSON ile yapılıyor)
const topla = (x) => { let s = 0; for (const v of x) s += v; return s; };

// Mum: [zaman, açılış, yüksek, düşük, kapanış, hacim]. yukselis: kapanış ≥ açılış (hacmi "alış").
const mum = (d, y, h, yukselis = true, zaman = 0) => [zaman, yukselis ? d : y, y, d, yukselis ? y : d, h];

// ─── Bağımsız hesaplar ───────────────────────────────────────────────────────
// Kaba kuvvet 1: her mum için BÜTÜN satırlara bakılır, kesişim genel formülle (min − max) bulunur.
// Uç satırlar dışa doğru sınırsız sayılır: aralığın en üst fiyatı son satıra aittir.
function kabaDagit(mumlar, bas, bit, alt, adim, n) {
  const alis = new Array(n).fill(0), satis = new Array(n).fill(0);
  const altSinir = (i) => (i === 0 ? -Infinity : alt + i * adim);
  const ustSinir = (i) => (i === n - 1 ? Infinity : alt + (i + 1) * adim);
  let hacim = 0;
  for (let j = bas; j <= bit; j++) {
    const [, a, y, d, k, h] = mumlar[j];
    if (!(h > 0)) continue;
    hacim += h;
    const hedef = k >= a ? alis : satis;
    for (let i = 0; i < n; i++) {
      if (y === d) { if (d >= altSinir(i) && d < ustSinir(i)) hedef[i] += h; continue; }
      const kesisim = Math.min(y, ustSinir(i)) - Math.max(d, altSinir(i));
      if (kesisim > 0) hedef[i] += (h * kesisim) / (y - d);
    }
  }
  return { alis, satis, toplam: alis.map((v, i) => v + satis[i]), hacim };
}

// Kaba kuvvet 2: her mum çok ince dilimlere bölünür; her dilimin hacmi, dilimin ORTASININ düştüğü satıra
// yazılır. Fiyatlar tam sayıysa ve satır sınırları dilim sınırlarına denk geliyorsa bu hesap da tamdır.
function dilimDagit(mumlar, alt, adim, n, dilim) {
  const toplam = new Array(n).fill(0);
  for (const [, , y, d, , h] of mumlar) {
    const adet = Math.round((y - d) / dilim);
    if (adet === 0) { toplam[Math.min(n - 1, Math.floor((d - alt) / adim))] += h; continue; }
    for (let s = 0; s < adet; s++) toplam[Math.floor((d + (s + 0.5) * dilim - alt) / adim)] += h / adet;
  }
  return toplam;
}

// POC: en büyük satırlar arasından ortaya en yakın olan, o da eşitse alttaki.
function kabaPoc(toplam) {
  const en = Math.max(0, ...toplam);
  if (!(en > 0)) return -1;
  const orta = (toplam.length - 1) / 2;
  return toplam.map((v, i) => i).filter((i) => toplam[i] === en)
    .sort((x, z) => Math.abs(x - orta) - Math.abs(z - orta) || x - z)[0];
}

// Değer alanı: satır kümesiyle, her turda baştan toplayarak.
function kabaDegerAlani(toplam, poc, oran) {
  if (poc < 0) return [-1, -1];
  const say = (satirlar) => satirlar.reduce((s, i) => s + toplam[i], 0);
  const hedef = oran * say(toplam.map((v, i) => i)) * (1 - PAY);
  const alan = new Set([poc]);
  while (say([...alan]) < hedef) {
    const a = Math.min(...alan), u = Math.max(...alan);
    const ust = [u + 1, u + 2].filter((i) => i < toplam.length), alt = [a - 1, a - 2].filter((i) => i >= 0);
    if (!ust.length && !alt.length) break;
    const ustT = say(ust), altT = say(alt);
    const ustAl = ust.length && (!alt.length || ustT >= altT), altAl = alt.length && (!ust.length || altT >= ustT);
    if (ustAl) ust.forEach((i) => alan.add(i));
    if (altAl) alt.forEach((i) => alan.add(i));
  }
  return [Math.min(...alan), Math.max(...alan)];
}

// Tohumlu rastgele sayı (mulberry32): aynı tohum hep aynı diziyi verir, test her koşuda aynı.
function rastgele(tohum) {
  let a = tohum >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = a;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

// Rastgele yürüyüş. Arada tek fiyatlı (düşük = yüksek), hacimsiz ve çok uzun mumlar da üretir.
// tam: fiyatlar tam sayı ve [0, tavan] içinde (dilim hesabı için).
function rastgeleMumlar(r, adet, { tam = false, tavan = 1200 } = {}) {
  const mumlar = [];
  let fiyat = tam ? tavan / 2 : 1000 + r() * 500;
  for (let j = 0; j < adet; j++) {
    const kat = r() < 0.03 ? 20 : 1;
    let a = fiyat, k = a + (r() - 0.5) * 40 * kat;
    let y = Math.max(a, k) + r() * 15 * kat, d = Math.min(a, k) - r() * 15 * kat;
    if (r() < 0.06) y = d = k = a;
    if (tam) {
      const sinirla = (x) => Math.min(tavan, Math.max(0, Math.round(x)));
      a = sinirla(a); k = sinirla(k); y = Math.max(a, k, sinirla(y)); d = Math.min(a, k, sinirla(d));
    }
    mumlar.push([j * 900, a, y, d, k, r() < 0.05 ? 0 : r() * 100]);
    fiyat = k;
  }
  return mumlar;
}

module.exports = async (t) => {
  const b = t.betik("test/takimlar/_sahte-dom.js", "ortak.js", "js/cekirdek.js", "veri.js", "js/hesap/hacim-profili.js");
  const hacimProfili = b.calistir("hacimProfili"), hacimProfiliZaman = b.calistir("hacimProfiliZaman");
  const hacimAralik = b.calistir("hacimAralik"), hacimKaynakDilimi = b.calistir("hacimKaynakDilimi");
  const hacimPocSatiri = b.calistir("hacimPocSatiri"), hacimDegerAlani = b.calistir("hacimDegerAlani");
  const EN_COK_SATIR = b.calistir("HACIM_EN_COK_SATIR");

  t.esit(b.calistir(() => moduller.has("hacim-profili-hesap")), true, "modül kendini kaydeder");

  // Profilin karşılaştırılacak özeti (düz, JSON'a çevrilebilir).
  const ozet = (p) => ({
    alt: p.alt, ust: p.ust, adim: p.adim, satirSayisi: p.satirSayisi,
    alis: dizi(p.alis), satis: dizi(p.satis), toplam: dizi(p.toplam), hacim: p.hacim,
    pocSatir: p.pocSatir, poc: p.poc, va: [p.vaAltSatir, p.vaUstSatir], vah: p.vah, val: p.val, vaHacim: p.vaHacim,
  });
  // null beklenen yerde NaN de JSON'da "null" görünür; bu yüzden ayrıca === null ile bakılır.
  const hepsiNull = (p) => p.poc === null && p.vah === null && p.val === null;

  // ─── Elle örnek 1: 4 mum, 4 satır (100–140, satır 10) ──────────────────────
  //   mum 1  100–120  hacim 20  yükseliş → satır 0 ve 1'e 10'ar (alış)
  //   mum 2  110–140  hacim 30  düşüş    → satır 1, 2, 3'e 10'ar (satış)
  //   mum 3  115–125  hacim 10  yükseliş → satır 1'e 5, satır 2'ye 5 (alış)
  //   mum 4  130–130  hacim  8  tek fiyat → 130'u içeren satır 3'e 8 (alış: kapanış = açılış)
  //   toplam [10, 25, 15, 18] = 68. POC satır 1 (110–120) → 115.
  //   Değer alanı %70 = 47,6: 25; üst çift (15 + 18 = 33) > alt çift (yalnızca 10) → 58 ≥ 47,6. Satır 1–3: VAL 110, VAH 140.
  const ornek1 = [mum(100, 120, 20), mum(110, 140, 30, false), mum(115, 125, 10), mum(130, 130, 8)];
  t.esit(ozet(hacimProfili(ornek1, 0, 3, { satir: 4 })), {
    alt: 100, ust: 140, adim: 10, satirSayisi: 4,
    alis: [10, 15, 5, 8], satis: [0, 10, 10, 10], toplam: [10, 25, 15, 18], hacim: 68,
    pocSatir: 1, poc: 115, va: [1, 3], vah: 140, val: 110, vaHacim: 58,
  }, "elle örnek 1: 4 mum, 4 satır");
  t.esit((({ bas, bit, mumSayisi }) => [bas, bit, mumSayisi])(hacimProfili(ornek1, 0, 3, { satir: 4 })), [0, 3, 4], "profil hesaba giren aralığı söyler");

  // ─── Elle örnek 2: 3 mum, 5 satır (0–50, satır 10) ─────────────────────────
  //   mum 1  0–50   hacim 50 yükseliş → her satıra 10 (alış)
  //   mum 2  10–20  hacim 30 düşüş    → satır 1'e 30 (yüksek tam sınırda: satır 2'ye hacim sızmaz)
  //   mum 3  30–40  hacim 30 yükseliş → satır 3'e 30
  //   toplam [10, 40, 10, 40, 10] = 110. İki tepe eşit ve ortaya (satır 2) aynı uzaklıkta → alttaki: satır 1 → 15.
  //   %70 = 77: 40; üst çift (10 + 40 = 50) > alt çift (10) → 90 ≥ 77. Satır 1–3: VAL 10, VAH 40.
  const ornek2 = [mum(0, 50, 50), mum(10, 20, 30, false), mum(30, 40, 30)];
  t.esit(ozet(hacimProfili(ornek2, 0, 2, { satir: 5 })), {
    alt: 0, ust: 50, adim: 10, satirSayisi: 5,
    alis: [10, 10, 10, 40, 10], satis: [0, 30, 0, 0, 0], toplam: [10, 40, 10, 40, 10], hacim: 110,
    pocSatir: 1, poc: 15, va: [1, 3], vah: 40, val: 10, vaHacim: 90,
  }, "elle örnek 2: 3 mum, 5 satır, POC eşitliği");
  // Dizinin bir parçası: yalnızca [bas, bit] hesaba girer.
  t.esit(ozet(hacimProfili(ornek2, 1, 1, { satir: 2 })), {
    alt: 10, ust: 20, adim: 5, satirSayisi: 2, alis: [0, 0], satis: [15, 15], toplam: [15, 15], hacim: 30,
    pocSatir: 0, poc: 12.5, va: [0, 1], vah: 20, val: 10, vaHacim: 30,
  }, "yalnızca [bas, bit] aralığındaki mumlar hesaba girer");

  // ─── POC kuralı ────────────────────────────────────────────────────────────
  t.esit(hacimPocSatiri([10, 25, 15, 18]), 1, "POC: en büyük satır");
  t.esit(hacimPocSatiri([40, 10, 10, 40, 10]), 3, "POC eşitliği: ortaya yakın olan (satır 3, orta 2)");
  t.esit(hacimPocSatiri([10, 40, 10, 40, 10]), 1, "POC eşitliği: ortaya aynı uzaklıkta → alttaki");
  t.esit(hacimPocSatiri([5, 5, 5, 5]), 1, "POC: hepsi eşit, çift sayıda satır → ortadaki iki satırın alttaki");
  t.esit(hacimPocSatiri([5, 5, 5, 5, 5]), 2, "POC: hepsi eşit, tek sayıda satır → ortadaki");
  t.esit([hacimPocSatiri([0, 0, 7]), hacimPocSatiri([7, 0, 0])], [2, 0], "POC en üst / en alt satırda");
  t.esit([hacimPocSatiri([0, 0, 0]), hacimPocSatiri([])], [-1, -1], "hacim yoksa POC yok (-1)");

  // ─── Değer alanı kuralı ────────────────────────────────────────────────────
  const va = (toplam, poc, oran) => { const s = hacimDegerAlani(toplam, poc, oran); return [s.altSatir, s.ustSatir, s.hacim]; };
  // 40; üst çift 25 + 15 = 40 > alt çift 10 + 5 = 15 → 80 ≥ 70.
  t.esit(va([5, 10, 40, 25, 15, 5], 2, 0.7), [2, 4, 80], "değer alanı: büyük çift üstte");
  // 40; üst çift 5 + 5 = 10 < alt çift 30 + 10 = 40 → 80 ≥ 70.
  t.esit(va([10, 30, 40, 5, 5, 10], 2, 0.7), [0, 2, 80], "değer alanı: büyük çift altta");
  // 40; üst 20 + 10 = alt 20 + 10 → ikisi de → 100.
  t.esit(va([10, 20, 40, 20, 10], 2, 0.7), [0, 4, 100], "değer alanı: çiftler eşitse ikisi de katılır");
  // İki tur: 30; üst (20 + 5 = 25) > alt (10 + 5 = 15) → 55 < 70; üst (5 + 5 = 10) < alt 15 → 70 ≥ 70.
  t.esit(va([5, 10, 30, 20, 5, 5, 5, 20], 2, 0.7), [0, 4, 70], "değer alanı: iki tur, önce üst sonra alt");
  // Altta tek satır kaldı: çift o tek satırdır. 40; üst 20 + 5 = 25 < alt 30 → 70 ≥ 70 (tam sınır).
  t.esit(va([30, 40, 20, 5, 5], 1, 0.7), [0, 1, 70], "değer alanı: tek satır kalan taraf, tam sınırda durur");
  // POC en üstte: üstte satır yok, alttan alınır. 50; alt çift 20 + 10 = 30 → 80 ≥ 70.
  t.esit(va([10, 10, 10, 20, 50], 4, 0.7), [2, 4, 80], "değer alanı: POC en üst satırda, alttan büyür");
  t.esit(va([50, 20, 10, 10, 10], 0, 0.7), [0, 2, 80], "değer alanı: POC en alt satırda, üstten büyür");
  // Kayan nokta payı: [3,3 4,4 2,2 0,55 0,55] toplamı 11,000000000000002 çıkar; 0,7 katı 7,700000000000001,
  // POC + alt satır ise 7,7. Pay olmasa alan "ulaşmadı" sayılıp bir çift daha büyürdü.
  t.dogru(4.4 + 3.3 < 0.7 * (3.3 + 4.4 + 2.2 + 0.55 + 0.55), "örnek gerçekten yuvarlamaya takılıyor (pay sınanıyor)");
  t.esit(va([3.3, 4.4, 2.2, 0.55, 0.55], 1, 0.7).slice(0, 2), [0, 1], "değer alanı: tam sınırdaki alan yuvarlama yüzünden büyümez");
  // %100: hacmi olan bütün satırlar. 40; üst 20 + 0 > alt 10 + 5 → 60; üst 0 < alt 15 → 75 = bütün hacim.
  t.esit(va([0, 5, 10, 40, 20, 0, 0], 3, 1), [1, 5, 75], "değer alanı %100: bütün hacim alanın içinde");
  t.esit(va([5, 10, 40, 25, 15, 5], 2, 0.0001), [2, 2, 40], "çok küçük oran: yalnızca POC satırı");
  t.esit(va([5, 10, 40, 25, 15, 5], 2, 0), [2, 2, 40], "oran 0: yalnızca POC satırı");
  t.esit(va([5, 10, 40, 25, 15, 5], 2, 70), [0, 5, 100], "oran 1'den büyükse 1 sayılır");
  t.esit(va([5, 10, 40, 25, 15, 5], 2, NaN), [2, 4, 80], "geçersiz oran: varsayılan %70");
  t.esit(va([5, 10, 40, 25, 15, 5], 2), [2, 4, 80], "oran verilmezse %70");
  t.esit([va([1, 2, 3], -1, 0.7), va([], 0, 0.7), va([1, 2, 3], 3, 0.7)], [[-1, -1, 0], [-1, -1, 0], [-1, -1, 0]], "POC yoksa değer alanı yok");

  // Profil üzerinden: oran seçeneği (elle örnek 1; toplam [10, 25, 15, 18]).
  const oranla = (o) => { const p = hacimProfili(ornek1, 0, 3, { satir: 4, degerAlani: o }); return [p.vaAltSatir, p.vaUstSatir, p.val, p.vah, p.vaHacim]; };
  t.esit(oranla(1), [0, 3, 100, 140, 68], "profil, değer alanı %100: VAL = alt, VAH = ust");
  t.esit(oranla(0.01), [1, 1, 110, 120, 25], "profil, çok küçük oran: VAL ve VAH POC satırının sınırları");
  t.esit(oranla(undefined), [1, 3, 110, 140, 58], "profil, oran verilmezse %70");

  // ─── Kenar durumlar ────────────────────────────────────────────────────────
  // Tek mum 100–200, hacim 100, 4 satır: her satıra 25. POC ortadaki iki satırın alttaki (satır 1) → 137,5.
  // %70 = 70: 25; üst çift 50 > alt çift 25 → 75. Satır 1–3: VAL 125, VAH 200.
  t.esit(ozet(hacimProfili([mum(100, 200, 100)], 0, 0, { satir: 4 })), {
    alt: 100, ust: 200, adim: 25, satirSayisi: 4, alis: [25, 25, 25, 25], satis: [0, 0, 0, 0], toplam: [25, 25, 25, 25], hacim: 100,
    pocSatir: 1, poc: 137.5, va: [1, 3], vah: 200, val: 125, vaHacim: 75,
  }, "tek mum: hacim satırlara eşit yayılır");
  t.esit(hacimProfili([mum(100, 200, 100)], 0, 0).satirSayisi, 24, "varsayılan satır sayısı 24");

  // Düşük = yüksek: hepsi tek satıra. En üst fiyat son satıra, en alt fiyat ilk satıra aittir.
  // (İlk mum 0–40 aralığını kurar ve satışa yazılır; tek fiyatlı mumlar alışta görülür.)
  const tekFiyatli = [mum(0, 40, 40, false), mum(40, 40, 7), mum(0, 0, 3), mum(20, 20, 5)];
  t.esit(dizi(hacimProfili(tekFiyatli, 0, 3, { satir: 4 }).alis), [3, 0, 5, 7], "düşük = yüksek: hacmin tamamı fiyatın düştüğü satıra (sınırdaki fiyat üstteki satıra, en üst fiyat son satıra)");

  // Tam satır sınırındaki fiyat: 0,3–1,1 aralığı 4 satırdır (0,2'lik); 0,7–0,9 mumu yalnızca satır 2'dedir.
  // (0,9 − 0,3) / 0,2 kayan noktada 2,9999… ya da 3 çıkabilir; satıra sınırın kendisi karar verir, yoksa
  // satır 3'e eksi bir kırıntı yazılırdı. (İlk mum aralığı kurar ve satışa yazılır.)
  t.esit(dizi(hacimProfili([mum(0.3, 1.1, 8, false), mum(0.7, 0.9, 1)], 0, 1, { satir: 4 }).alis), [0, 0, 1, 0], "tam sınırdaki fiyat: komşu satıra kırıntı (eksi hacim) yazılmaz");

  // Hepsi aynı fiyat: bölünecek aralık yok → tek satır, yüksekliği 0.
  const ayni = [mum(50, 50, 1), mum(50, 50, 2), mum(50, 50, 3)];
  t.esit(ozet(hacimProfili(ayni, 0, 2)), {
    alt: 50, ust: 50, adim: 0, satirSayisi: 1, alis: [6], satis: [0], toplam: [6], hacim: 6,
    pocSatir: 0, poc: 50, va: [0, 0], vah: 50, val: 50, vaHacim: 6,
  }, "hepsi aynı fiyat: tek satır, POC = VAH = VAL = o fiyat");
  t.esit((({ alt, ust, adim, satirSayisi, poc, vah, val }) => [alt, ust, adim, satirSayisi, poc, vah, val])(hacimProfili(ayni, 0, 2, { adim: 20 })),
    [40, 60, 20, 1, 50, 60, 40], "hepsi aynı fiyat, sabit adım: fiyatı içeren tek satır");

  // Boş profil: çizilecek bir şey yok.
  const bosMu = (p, mumSayisi = 0) => p.mumSayisi === mumSayisi && p.satirSayisi === 0 && p.toplam.length === 0 && p.alis.length === 0 && p.satis.length === 0 &&
    p.hacim === 0 && p.vaHacim === 0 && p.adim === 0 && p.pocSatir === -1 && p.vaAltSatir === -1 && p.vaUstSatir === -1 && p.alt === null && p.ust === null && hepsiNull(p);

  // Hacimsiz mumlar: boş profil; yalnızca aralıkta kaç mum olduğu bellidir.
  const hacimsiz = hacimProfili([mum(100, 150, 0), mum(120, 200, 0, false), mum(90, 95, 0)], 1, 2, { satir: 5 });
  t.dogru(bosMu(hacimsiz, 2) && hacimsiz.bas === 1 && hacimsiz.bit === 2, "hacimsiz mumlar: boş profil (POC, VAH, VAL null), mum sayısı belli");
  // Hacimsiz mum fiyat aralığını genişletmez: o mumda işlem yok, fiyatı önceki kapanışın kopyası.
  // 100–110 hacim 10, 10 satır → her satıra 1. Hacimsiz 100–200 mumu aralığı 200'e çekseydi tek satır dolardı.
  t.esit((({ alt, ust, toplam, hacim, mumSayisi }) => [alt, ust, dizi(toplam), hacim, mumSayisi])(hacimProfili([mum(100, 110, 10), mum(100, 200, 0), mum(50, 60, 0)], 0, 2, { satir: 10 })),
    [100, 110, [1, 1, 1, 1, 1, 1, 1, 1, 1, 1], 10, 3], "hacimsiz mum ne hacme ne fiyat aralığına girer");
  // Bozuk mum (hacim NaN ya da negatif) atlanır; sonuç sayı kalır.
  t.esit((({ alt, ust, toplam, hacim }) => [alt, ust, dizi(toplam), hacim])(hacimProfili([mum(0, 40, 40), mum(-50, 90, NaN), mum(-50, 90, -5)], 0, 2, { satir: 4 })),
    [0, 40, [10, 10, 10, 10], 40], "hacmi geçersiz mum atlanır");

  // Boş aralık.
  t.dogru(bosMu(hacimProfili(ornek1, 3, 1)), "bas > bit: boş profil (satır yok, POC/VAH/VAL null)");
  t.dogru(bosMu(hacimProfili([], 0, 10)) && bosMu(hacimProfili(null, 0, 0)) && bosMu(hacimProfili(ornek1, NaN, 2)), "boş dizi, dizi yok, geçersiz dizin: boş profil");
  t.dogru(bosMu(hacimProfili(ornek1, 4, 9)) && bosMu(hacimProfili(ornek1, -9, -1)), "aralık dizinin tümüyle dışında: boş profil");
  // Dizinin dışına taşan aralık kırpılır.
  t.esit(ozet(hacimProfili(ornek1, -5, 1e9, { satir: 4 })), ozet(hacimProfili(ornek1, 0, 3, { satir: 4 })), "dizinin dışına taşan aralık kırpılır");
  t.esit((({ bas, bit }) => [bas, bit])(hacimProfili(ornek1, 0.2, 2.9, { satir: 4 })), [1, 2], "kesirli dizin içe doğru yuvarlanır");

  // POC en üst / en alt satırda (profil üzerinden).
  //   0–40 hacim 40 → her satıra 10; 30–40 hacim 50 → satır 3'e 50: [10, 10, 10, 60]. %70 = 63: 60; alt çift 20 → 80.
  t.esit((({ toplam, pocSatir, poc, vaAltSatir, vaUstSatir, vah, val }) => [dizi(toplam), pocSatir, poc, vaAltSatir, vaUstSatir, vah, val])(
    hacimProfili([mum(0, 40, 40), mum(30, 40, 50)], 0, 1, { satir: 4 })), [[10, 10, 10, 60], 3, 35, 1, 3, 40, 10], "POC en üst satırda: VAH = ust");
  t.esit((({ toplam, pocSatir, poc, vaAltSatir, vaUstSatir, vah, val }) => [dizi(toplam), pocSatir, poc, vaAltSatir, vaUstSatir, vah, val])(
    hacimProfili([mum(0, 40, 40), mum(0, 10, 50, false)], 0, 1, { satir: 4 })), [[60, 10, 10, 10], 0, 5, 0, 2, 30, 0], "POC en alt satırda: VAL = alt");

  // Değer alanı son satıra ulaştıysa VAH, ust'ün kendisidir: 0,2 + 2 × 0,35 kayan noktada 0,8999999999999999 eder.
  t.esit((({ vah, val, ust, alt }) => [vah, val, ust, alt])(hacimProfili([mum(0.2, 0.9, 7)], 0, 0, { satir: 2, degerAlani: 1 })), [0.9, 0.2, 0.9, 0.2], "VAH son satırda tam olarak ust (yuvarlama kırıntısı yok)");

  // Satır sayısı seçeneği.
  const satirSay = (s) => hacimProfili(ornek1, 0, 3, { satir: s }).satirSayisi;
  t.esit([satirSay(1), satirSay(3.9), satirSay(0), satirSay(-4), satirSay(NaN), satirSay(1e9)], [1, 3, 24, 24, 24, EN_COK_SATIR], "satır sayısı: aşağı yuvarlanır, geçersizse 24, en çok " + EN_COK_SATIR);
  t.esit(dizi(hacimProfili(ornek1, 0, 3, { satir: 1 }).toplam), [68], "tek satır: bütün hacim o satırda");

  // ─── Sabit fiyat adımı ─────────────────────────────────────────────────────
  // 103–147, hacim 44, adım 10 → sınırlar 100…150, 5 satır: [7, 10, 10, 10, 7]. Üç eşit satırdan ortadaki POC.
  // %70 = 30,8: 10; üst çift 17 = alt çift 17 → ikisi de → 44.
  t.esit(ozet(hacimProfili([mum(103, 147, 44)], 0, 0, { adim: 10, satir: 3 })), {
    alt: 100, ust: 150, adim: 10, satirSayisi: 5, alis: [7, 10, 10, 10, 7], satis: [0, 0, 0, 0, 0], toplam: [7, 10, 10, 10, 7], hacim: 44,
    pocSatir: 2, poc: 125, va: [0, 4], vah: 150, val: 100, vaHacim: 44,
  }, "sabit adım: sınırlar adımın katlarında, satır sayısı aralıktan (satir yok sayılır)");
  t.esit((({ alt, ust, satirSayisi, toplam }) => [alt, ust, satirSayisi, dizi(toplam)])(hacimProfili([mum(100, 150, 50)], 0, 0, { adim: 25 })),
    [100, 150, 2, [25, 25]], "sabit adım: uçlar tam kattaysa fazladan boş satır açılmaz");
  // Kesirli adım: tam kattaki fiyat bölününce bir tık aşağı ya da yukarı düşebilir (0,3 / 0,1 = 2,9999…;
  // (2,1 − 0,7) / 0,7 = 2,0000000000000004). Yine de uçta içi boş "hayalet satır" açılmaz.
  for (const [d, y, adim, satir] of [[0.3, 0.7, 0.1, 4], [0.7, 2.1, 0.7, 2], [100, 100.9, 0.1, 9]]) {
    const p = hacimProfili([mum(d, y, satir)], 0, 0, { adim });
    t.dogru(p.satirSayisi === satir && dizi(p.toplam).every((v) => goreli(v, 1) <= PAY) && goreli(p.alt, d) <= PAY && goreli(p.ust, y) <= PAY,
      `kesirli adım ${adim}, ${d}–${y}: ${satir} satır, her birinde 1 (gelen ${p.satirSayisi} satır: ${dizi(p.toplam)})`);
  }
  // Çok küçük adım: satır sayısı sınırı aşılmaz, adım istenenin tam katına büyür.
  const kucukAdim = hacimProfili([mum(100, 200, 100)], 0, 0, { adim: 0.001 });
  t.dogru(kucukAdim.satirSayisi === EN_COK_SATIR && goreli(kucukAdim.adim, 0.02) <= PAY && goreli(topla(kucukAdim.toplam), 100) <= PAY,
    `çok küçük adım: satır sayısı ${EN_COK_SATIR} ile sınırlı, adım tam kat (gelen ${kucukAdim.satirSayisi} satır, adım ${kucukAdim.adim})`);
  t.esit([hacimProfili(ornek1, 0, 3, { adim: 0 }).satirSayisi, hacimProfili(ornek1, 0, 3, { adim: -5, satir: 4 }).satirSayisi, hacimProfili(ornek1, 0, 3, { adim: NaN, satir: 8 }).satirSayisi],
    [24, 4, 8], "geçersiz adım: satır sayısı kipi");

  // ─── Kaba kuvvetle karşılaştırma ───────────────────────────────────────────
  // Modülün sonucu, aynı ızgarada genel kesişim formülüyle bütün satırlara bakan yavaş hesapla karşılaştırılır.
  // Izgara ayrıca denetlenir. POC ve değer alanı, modülün satır toplamları üzerinde bağımsız yazılmış kuralla.
  function karsilastir(ad, mumlar, bas, bit, secenek) {
    const p = hacimProfili(mumlar, bas, bit, secenek);
    const sorun = [];
    let enDusuk = Infinity, enYuksek = -Infinity, hacim = 0;
    for (let j = bas; j <= bit; j++) {
      if (!(mumlar[j][5] > 0)) continue; // hacimsiz mum aralığa da hacme de girmez
      enDusuk = Math.min(enDusuk, mumlar[j][3]); enYuksek = Math.max(enYuksek, mumlar[j][2]);
      hacim += mumlar[j][5];
    }
    const n = p.satirSayisi;
    if (secenek.adim) {
      const kat = p.alt / p.adim, katAdim = p.adim / secenek.adim;
      if (Math.abs(kat - Math.round(kat)) > 1e-6 || Math.abs(katAdim - Math.round(katAdim)) > 1e-6) sorun.push("sınırlar adımın katı değil");
      if (p.alt > enDusuk + PAY * p.adim || p.ust < enYuksek - PAY * p.adim) sorun.push("ızgara aralığı kapsamıyor");
      if (p.alt + p.adim <= enDusuk || (n > 1 && p.ust - p.adim >= enYuksek)) sorun.push("uçta boş satır");
      if (goreli(p.ust, p.alt + n * p.adim) > 1e-12 || n > EN_COK_SATIR) sorun.push("satır sayısı tutmuyor");
    } else {
      if (p.alt !== enDusuk || p.ust !== enYuksek) sorun.push("alt/ust en düşük/en yüksek değil");
      if (n !== secenek.satir || goreli(p.adim, (enYuksek - enDusuk) / n) > 1e-12) sorun.push("satır sayısı ya da adım tutmuyor");
    }
    const kaba = kabaDagit(mumlar, bas, bit, p.alt, p.adim, n);
    let hata = 0;
    for (let i = 0; i < n; i++) {
      hata = Math.max(hata, goreli(p.alis[i], kaba.alis[i]), goreli(p.satis[i], kaba.satis[i]), goreli(p.toplam[i], kaba.toplam[i]));
    }
    hata = Math.max(hata, goreli(topla(p.toplam), hacim), goreli(p.hacim, hacim), goreli(topla(p.alis) + topla(p.satis), hacim));
    if (!(hata <= PAY)) sorun.push(`göreli hata ${hata}`);
    if (![...dizi(p.alis), ...dizi(p.satis)].every((v) => v >= 0)) sorun.push("eksi ya da geçersiz satır hacmi");
    const toplam = dizi(p.toplam), poc = kabaPoc(toplam), oran = secenek.degerAlani ?? 0.7;
    const [a, u] = kabaDegerAlani(toplam, poc, oran);
    if (p.pocSatir !== poc) sorun.push(`POC satırı ${p.pocSatir}, beklenen ${poc}`);
    if (p.vaAltSatir !== a || p.vaUstSatir !== u) sorun.push(`değer alanı ${p.vaAltSatir}–${p.vaUstSatir}, beklenen ${a}–${u}`);
    if (poc >= 0) {
      const vaHacim = topla(toplam.slice(a, u + 1));
      if (goreli(p.poc, p.alt + (poc + 0.5) * p.adim) > 1e-12 || goreli(p.val, p.alt + a * p.adim) > 1e-12 || goreli(p.vah, p.alt + (u + 1) * p.adim) > 1e-12) sorun.push("POC/VAH/VAL fiyatı satırla tutmuyor");
      if (goreli(p.vaHacim, vaHacim) > PAY || vaHacim < oran * hacim * (1 - 2 * PAY)) sorun.push("değer alanı hacmi tutmuyor");
      if (!(p.val <= p.poc && p.poc <= p.vah && p.alt <= p.val && p.vah <= p.ust)) sorun.push("sıra bozuk: alt ≤ VAL ≤ POC ≤ VAH ≤ ust olmalı");
      // Uçtaki satıra ulaşan değer alanının sınırı profilin sınırının kendisidir (son basamağa kadar).
      if ((u === n - 1 && p.vah !== p.ust) || (a === 0 && p.val !== p.alt)) sorun.push("uç satırda VAH ≠ ust ya da VAL ≠ alt");
    }
    t.dogru(sorun.length === 0, `kaba kuvvet, ${ad}: ${sorun.join("; ") || "aynı"} (en büyük göreli hata ${hata.toExponential(1)})`);
    return hata;
  }

  let enBuyukHata = 0;
  for (const tohum of [1, 2, 3]) {
    const mumlar = rastgeleMumlar(rastgele(tohum), 1500);
    for (const satir of [1, 2, 7, 24, 100, 333]) {
      enBuyukHata = Math.max(enBuyukHata, karsilastir(`rastgele ${tohum}, ${satir} satır`, mumlar, 0, mumlar.length - 1, { satir }));
    }
    for (const adim of [0.1, 1, 7.5, 50, 1000]) {
      enBuyukHata = Math.max(enBuyukHata, karsilastir(`rastgele ${tohum}, adım ${adim}`, mumlar, 0, mumlar.length - 1, { adim }));
    }
    enBuyukHata = Math.max(enBuyukHata, karsilastir(`rastgele ${tohum}, dizinin ortası, %90`, mumlar, 400, 900, { satir: 50, degerAlani: 0.9 }));
    enBuyukHata = Math.max(enBuyukHata, karsilastir(`rastgele ${tohum}, 3 mum, %30`, mumlar, 700, 702, { satir: 24, degerAlani: 0.3 }));
  }
  t.bilgi(`kaba kuvvet (rastgele mumlar): en büyük göreli hata ${enBuyukHata.toExponential(1)}`);

  // İnce dilim hesabı: fiyatlar tam sayı, aralık 0–1200 (iki uç mum bunu sabitler), dilim 0,25.
  // 24, 48, 100 ve 1200 satırda satır sınırları tam sayıya düşer: 50, 25, 12 ve 1.
  {
    const mumlar = [mum(0, 30, 10), ...rastgeleMumlar(rastgele(7), 800, { tam: true }), mum(1100, 1200, 10, false)];
    for (const satir of [24, 48, 100, 1200]) {
      const p = hacimProfili(mumlar, 0, mumlar.length - 1, { satir });
      const beklenen = dilimDagit(mumlar, 0, 1200 / satir, satir, 0.25);
      let hata = goreli(topla(p.toplam), topla(mumlar.map((m) => m[5])));
      for (let i = 0; i < satir; i++) hata = Math.max(hata, goreli(p.toplam[i], beklenen[i]));
      t.dogru(p.alt === 0 && p.ust === 1200 && p.satirSayisi === satir && hata <= PAY, `ince dilim hesabıyla aynı, ${satir} satır (en büyük göreli hata ${hata.toExponential(1)})`);
    }
  }

  // ─── Zaman aralığı ─────────────────────────────────────────────────────────
  // 15 dakikalık mumlar: 0, 900, 1800, 2700, sonra boşluk (borsa durması), 7200, 8100.
  const zamanli = [0, 900, 1800, 2700, 7200, 8100].map((z, k) => mum(100 + k, 110 + k, k + 1, true, z));
  const aralik = (t0, t1) => dizi(hacimAralik(zamanli, 900, t0, t1));
  t.esit(aralik(0, 3600), [0, 3], "zaman aralığı: açılışı ≥ t0, kapanışı ≤ t1 (uçlar dahil)");
  t.esit(aralik(0, 3599), [0, 2], "kapanışı t1'den 1 sn sonra olan mum alınmaz");
  t.esit(aralik(1, 3600), [1, 3], "açılışı t0'dan 1 sn önce olan mum alınmaz");
  t.esit(aralik(900, 2700), [1, 2], "aralığın içinde tam kapanan mumlar");
  t.esit(aralik(3000, 8100), [4, 4], "boşluktan sonra: yalnızca tam kapanmış mum");
  t.esit(aralik(-Infinity, Infinity), [0, 5], "sınırsız aralık: bütün dizi");
  t.dogru([aralik(3000, 7000), aralik(5000, 1000), aralik(-5000, -1), aralik(1e9, 2e9), dizi(hacimAralik([], 900, 0, 1e9))].every(([a, u]) => a > u), "mum düşmeyen aralık: bas > bit");
  t.dogru(bosMu(hacimProfiliZaman(zamanli, 900, 3000, 7000)), "mum düşmeyen zaman aralığı: boş profil");
  t.esit(ozet(hacimProfiliZaman(zamanli, 900, 900, 2700, { satir: 6 })), ozet(hacimProfili(zamanli, 1, 2, { satir: 6 })), "hacimProfiliZaman = aynı dizin aralığının profili");
  // Mum süresi: aynı mumlar 1 saatlik sayılırsa kapanışları değişir.
  t.esit(dizi(hacimAralik(zamanli, 3600, 0, 3600)), [0, 0], "mum süresi kapanışı belirler");

  // Replay'de gelecek sızmaz: t1 replay saatidir. Kapanışı t1'den sonra olan mumun bir kısmı aralığa düşse de
  // fiyatı ve hacmi sonuca girmez; sonraki mumlar ne olursa olsun sonuç değişmez.
  {
    const mumlar = rastgeleMumlar(rastgele(11), 40);
    const t1 = mumlar[25][0] + 450; // 25. mumun ortası: o mum henüz kapanmadı
    const once = hacimProfiliZaman(mumlar, 900, 0, t1, { satir: 30 });
    t.esit([once.bas, once.bit], [0, 24], "replay saati mumun ortasındaysa o mum alınmaz");
    t.esit(ozet(once), ozet(hacimProfili(mumlar, 0, 24, { satir: 30 })), "sonuç yalnızca kapanmış mumlardan");
    const gelecek = mumlar.map((m, j) => (j < 25 ? m : [m[0], 5e5, 1e6, 0.001, 0.002, 1e12])); // uç fiyat, dev hacim
    const sonra = hacimProfiliZaman(gelecek, 900, 0, t1, { satir: 30 });
    t.esit(ozet(sonra), ozet(once), "kapanmamış ve sonraki mumlar değişince sonuç değişmez (gelecek sızmıyor)");
    t.dogru(sonra.ust < 1e5 && sonra.alt > 1 && sonra.hacim < 1e6, "gelecekteki mumun fiyatı ve hacmi profilde yok");
    const kapaninca = hacimProfiliZaman(gelecek, 900, 0, mumlar[25][0] + 900, { satir: 30 });
    t.dogru(kapaninca.bit === 25 && kapaninca.ust === 1e6 && kapaninca.hacim > 1e11, "mum kapanınca (t1 = kapanış anı) profile girer");
  }

  // ─── Kaynak zaman dilimi ───────────────────────────────────────────────────
  const GUN = 86400;
  t.esit(hacimKaynakDilimi("4h", 30 * GUN), "15m", "4h grafikte 30 gün: 15m mumları (2 880 mum)");
  t.esit(hacimKaynakDilimi("1D", 365 * GUN), "15m", "1D grafikte 1 yıl: 15m (35 040 mum, sınırın altında)");
  t.esit(hacimKaynakDilimi("1D", 3 * 365 * GUN), "1h", "1D grafikte 3 yıl: 15m sığmaz (105 120), 1h sığar (26 280)");
  t.esit(hacimKaynakDilimi("1D", 9 * 365 * GUN), "4h", "1D grafikte 9 yıl: 1h de sığmaz, 4h sığar");
  t.esit(hacimKaynakDilimi("4h", 9 * 365 * GUN), "4h", "4h grafikte 9 yıl: ince dilimler sığmaz, grafiğin kendi dilimi");
  t.esit(hacimKaynakDilimi("1h", 9 * 365 * GUN), "1h", "1h grafikte 9 yıl: grafiğin kendi dilimi (kabası seçilmez)");
  t.esit([hacimKaynakDilimi("15m", GUN), hacimKaynakDilimi("15m", 99 * 365 * GUN)], ["15m", "15m"], "15m grafikte hep 15m");
  t.esit([hacimKaynakDilimi("1h", 50000 * 900), hacimKaynakDilimi("1h", 50001 * 900)], ["15m", "1h"], "varsayılan sınır 50 000 mum (sınırın kendisi dahil)");
  t.esit([hacimKaynakDilimi("1D", 10 * GUN, { sinir: 100 }), hacimKaynakDilimi("1D", 10 * GUN, { sinir: 5 })], ["4h", "1D"], "sınır seçeneği");
  t.esit(hacimKaynakDilimi("1w", GUN), "1w", "bilinmeyen zaman dilimi olduğu gibi döner");

  // ─── Gerçek veri ───────────────────────────────────────────────────────────
  const veriYolu = (ad) => path.join(t.kok, "veri", ad + ".js");
  if (!["BTCUSDT_15m", "BTCUSDT_4h"].every((ad) => fs.existsSync(veriYolu(ad)))) {
    t.dogru(false, "veri/BTCUSDT_15m.js ve veri/BTCUSDT_4h.js gerekli (proje klasöründe: python veri_hazirla.py)");
  } else {
    b.ata("atob", atob); // veri.js'in çözücüsü tarayıcının atob'unu kullanır; tarayıcısız kapsamda yok
    for (const ad of ["BTCUSDT_15m", "BTCUSDT_4h"]) b.calistir(fs.readFileSync(veriYolu(ad), "utf8"));
    const m15 = b.calistir('VERI["BTCUSDT_15m"]'), m4 = b.calistir('VERI["BTCUSDT_4h"]');
    const olc = (f, kosu = 20) => {
      let enIyi = Infinity, sonuc;
      for (let k = 0; k < kosu; k++) {
        const t0 = performance.now();
        sonuc = f();
        enIyi = Math.min(enIyi, performance.now() - t0);
      }
      return [enIyi, sonuc];
    };

    // Hız: son 50 000 mum, 100 satır.
    const bas = m15.length - 50000, bit = m15.length - 1;
    const [sure, p] = olc(() => hacimProfili(m15, bas, bit, { satir: 100 }));
    t.bilgi(`BTCUSDT 15m, 50 000 mum, 100 satır: ${sure.toFixed(2)} ms (20 koşunun en iyisi)`);
    t.dogru(sure < 20, `50 000 mum, 100 satır 20 ms'den kısa sürer (${sure.toFixed(2)} ms)`);
    t.dogru(p.mumSayisi === 50000 && p.satirSayisi === 100, "50 000 mum, 100 satır hesaplandı");
    t.bilgi(`  POC ${p.poc.toFixed(2)}, VAH ${p.vah.toFixed(2)}, VAL ${p.val.toFixed(2)}, değer alanı hacmin %${(100 * p.vaHacim / p.hacim).toFixed(1)}'i`);
    const [sureAdim] = olc(() => hacimProfili(m15, bas, bit, { adim: 100 }));
    const [sureHepsi] = olc(() => hacimProfili(m15, 0, m15.length - 1, { satir: 100 }), 8);
    const [sure4h] = olc(() => hacimProfili(m4, 0, m4.length - 1, { satir: 100 }));
    t.bilgi(`  50 000 mum, adım 100: ${sureAdim.toFixed(2)} ms · bütün 15m (${m15.length} mum): ${sureHepsi.toFixed(2)} ms · bütün 4h (${m4.length} mum): ${sure4h.toFixed(2)} ms`);

    // Doğruluk: aynı 50 000 mum kaba kuvvetle.
    karsilastir("BTCUSDT 15m, 50 000 mum, 100 satır", m15, bas, bit, { satir: 100 });
    karsilastir("BTCUSDT 15m, 50 000 mum, adım 250", m15, bas, bit, { adim: 250 });
    karsilastir("BTCUSDT 4h, bütün veri, 24 satır", m4, 0, m4.length - 1, { satir: 24 });

    // Aynı aralık 15m mumlarından da 4h mumlarından da aynı toplam hacmi ve aynı fiyat aralığını verir.
    // Aralık tam 4h mum sınırlarına oturtulur: 2000 mumun ilkinin açılışı – sonuncusunun kapanışı.
    const t0 = m4[m4.length - 2000][0], t1 = m4[m4.length - 1][0] + 14400;
    const p15 = hacimProfiliZaman(m15, 900, t0, t1, { satir: 100 }), p4 = hacimProfiliZaman(m4, 14400, t0, t1, { satir: 100 });
    t.esit([p4.mumSayisi, p15.mumSayisi], [2000, 32000], "2000 tane 4h mumu = 32 000 tane 15m mumu");
    t.dogru(goreli(p15.hacim, p4.hacim) <= PAY, `15m ve 4h mumlarından toplam hacim aynı (${p15.hacim} / ${p4.hacim})`);
    t.esit([p15.alt, p15.ust, p15.adim], [p4.alt, p4.ust, p4.adim], "15m ve 4h mumlarından fiyat aralığı ve satırlar aynı");
    t.dogru(goreli(topla(p15.toplam), p15.hacim) <= PAY && goreli(topla(p4.toplam), p4.hacim) <= PAY, "ikisinde de satırların toplamı = toplam hacim");
    // Bütün geçmiş (boşluklar dahil): 4h verisinin ilk açılışından son kapanışına.
    const h15 = hacimProfiliZaman(m15, 900, m4[0][0], t1), h4 = hacimProfiliZaman(m4, 14400, m4[0][0], t1);
    t.dogru(h4.mumSayisi === m4.length && goreli(h15.hacim, h4.hacim) <= PAY && h15.alt === h4.alt && h15.ust === h4.ust,
      `bütün geçmişte de 15m ve 4h toplam hacmi aynı (${h15.hacim} / ${h4.hacim})`);

    // Hacimsiz mum gerçek veride: 20.08.2017 03:00–04:00 UTC'nin dört 15m mumundan ilki hacimsizdir ve fiyatı
    // (4124,69) önceki kapanışın kopyasıdır; o saatte işlem 4094,62–4111,26 arasında dönmüştür (1h mumu da öyle).
    const saat3 = Date.UTC(2017, 7, 20, 3) / 1000, eski = hacimProfiliZaman(m15, 900, saat3, saat3 + 3600);
    t.esit([eski.mumSayisi, m15[eski.bas][5], m15[eski.bas][2], eski.alt, eski.ust], [4, 0, 4124.69, 4094.62, 4111.26], "gerçek veride hacimsiz mum fiyat aralığını genişletmez");
    t.yakin(eski.hacim, 0.347647, 1e-12, "o saatin hacmi (1h mumundaki 0,347647)");

    // Replay saati bir 4h mumunun ortasında (2 saat geçmiş): 4h kaynağı o mumu almaz, 15m kaynağı kapanmış
    // sekiz 15m mumunu alır; ikisinde de alınan son mumun kapanışı replay saatini geçmez.
    const i4 = m4.length - 500, saat = m4[i4][0] + 7200;
    const [, bit4] = hacimAralik(m4, 14400, t0, saat), [, bit15] = hacimAralik(m15, 900, t0, saat);
    t.esit(bit4, i4 - 1, "4h kaynağında yarım mum alınmaz");
    t.dogru(m15[bit15][0] + 900 === saat && m15[bit15 + 1][0] + 900 > saat, "15m kaynağında replay saatine kadar kapanmış mumlar alınır, sonrası alınmaz");
  }

  t.esit(b.calistir(() => hatalar.length), 0, "hata kaydı boş");
};
