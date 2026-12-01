"use strict";

// Market Profile (TPO) hesabı. Saf: DOM'a ve grafiğe dokunmaz, Node'da da yüklenir.
// js/hesap/hacim-profili.js'ten SONRA yüklenir: POC ve değer alanı oradaki hacimPocSatiri / hacimDegerAlani ile
// bulunur (hacim yerine TPO sayısı verilir; kural iki profilde aynıdır).
//
// Ne hesaplar: bir oturum (UTC gün ya da hafta) eşit periyotlara (30 dk, 1 sa, 4 sa) bölünür; her periyota bir harf
// verilir (A, B, C…). Fiyat eşit satırlara bölünür; bir periyot, o periyodun düşük–yüksek aralığının değdiği her
// satıra bir TPO (zaman-fiyat fırsatı) bırakır. Bir satırdaki TPO sayısı, fiyatın o seviyede kaç periyot kaldığıdır.
//   POC   TPO'su en çok satır (eşitlikte ortaya en yakın; hacimPocSatiri)
//   VA    POC'tan başlayarak toplam TPO'nun %70'ini taşıyan satırlar (CME kuralı; hacimDegerAlani)
//   IB    ilk saatin (Initial Balance) aralığı: oturumun ilk 1 saatine düşen periyotlar
//
// Ortak kapsama bıraktığı adlar mp / MP_ ile başlar.
//
// Mum: [zaman (açılış, saniye), açılış, yüksek, düşük, kapanış, hacim, …].

const MP_GUN = 86400;
const MP_HAFTA = 7 * MP_GUN;
// 1970-01-01 perşembe; ilk pazartesi 4 gün sonra. Haftalık oturum pazartesi 00:00 UTC'de başlar.
const MP_HAFTA_KAYMA = 4 * MP_GUN;
const MP_HARFLER = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
// Satır sayısı sınırı: bozuk veride (sıfıra yakın adım) bellek patlamasın.
const MP_EN_COK_SATIR = 2000;

// Periyodun harfi: A–Z, a–z, sonra baştan.
const mpHarf = (p) => MP_HARFLER[((p % MP_HARFLER.length) + MP_HARFLER.length) % MP_HARFLER.length];

// t zamanını içeren oturumun başlangıcı (saniye, UTC).
function mpOturumBasi(t, oturum) {
  if (oturum === "hafta") return Math.floor((t - MP_HAFTA_KAYMA) / MP_HAFTA) * MP_HAFTA + MP_HAFTA_KAYMA;
  return Math.floor(t / MP_GUN) * MP_GUN;
}
const mpOturumSuresi = (oturum) => (oturum === "hafta" ? MP_HAFTA : MP_GUN);

// Satır yüksekliği: ham değerin üstündeki ilk "yuvarlak" sayı (1, 2, 2,5, 5 × 10^k).
function mpYuvarlakAdim(ham) {
  if (!(ham > 0) || !Number.isFinite(ham)) return 0;
  const us = Math.pow(10, Math.floor(Math.log10(ham)));
  for (const k of [1, 2, 2.5, 5, 10]) if (k * us >= ham * (1 - 1e-12)) return k * us;
  return 10 * us;
}

// Dizide zamanı ≥ t olan ilk mumun dizini (yoksa dizi uzunluğu).
function mpIlkMum(mumlar, t) {
  let a = 0, b = mumlar.length;
  while (a < b) { const o = (a + b) >> 1; if (mumlar[o][0] < t) a = o + 1; else b = o; }
  return a;
}

// [t0, t1) oturumunun periyotları. Yalnız açılışı ≥ t0, açılışı < t1 ve KAPANIŞI ≤ kesim olan mumlar girer
// (geleceği gizleme: replay'de kesim = replay saati). Periyot süresi mum süresinden kısa olamaz.
// Dönen: { periyot, liste: [{ p, yuksek, dusuk, acilis, kapanis }] } (yalnız mumu olan periyotlar, p sırasıyla).
function mpPeriyotlar(mumlar, mumSuresi, t0, t1, periyot, kesim = Infinity) {
  const per = Math.max(periyot, mumSuresi);
  const liste = [];
  if (!mumlar || !mumlar.length) return { periyot: per, liste };
  let son = null;
  for (let j = mpIlkMum(mumlar, t0); j < mumlar.length; j++) {
    const x = mumlar[j];
    if (x[0] >= t1) break;
    if (x[0] + mumSuresi > kesim) break;
    const y = x[2], d = x[3];
    if (!Number.isFinite(y) || !Number.isFinite(d)) continue;
    const p = Math.floor((x[0] - t0) / per);
    if (!son || son.p !== p) { son = { p, yuksek: y, dusuk: d, acilis: x[1], kapanis: x[4] }; liste.push(son); }
    else { if (y > son.yuksek) son.yuksek = y; if (d < son.dusuk) son.dusuk = d; son.kapanis = x[4]; }
  }
  return { periyot: per, liste };
}

// Oturumun fiyat aralığı (satır adımı seçmek için): { yuksek, dusuk } ya da periyot yoksa null.
function mpAralik(liste) {
  if (!liste.length) return null;
  let yuksek = -Infinity, dusuk = Infinity;
  for (const q of liste) { if (q.yuksek > yuksek) yuksek = q.yuksek; if (q.dusuk < dusuk) dusuk = q.dusuk; }
  return { yuksek, dusuk };
}

// Periyotlardan profil. adim: satır yüksekliği (fiyat). Satırlar adımın katlarına hizalıdır: k. satır
// [k·adim, (k+1)·adim). Bir periyot düşüğünün satırından yükseğinin satırına kadar her satıra bir TPO bırakır.
//   secenek.degerAlani   0–1 (varsayılan 0,7)
//   secenek.ibSuresi     ilk saatin süresi, saniye (varsayılan 3600); ilk periyotların başlangıcı bu süreden önceyse IB'ye girer
// Dönen profil:
//   periyot, periyotSayisi       etkin periyot süresi ve mumu olan periyot sayısı
//   adim, taban                  satır yüksekliği ve ilk satırın alt fiyatı (taban = altSatir·adim)
//   satirSayisi, satirlar        her satırdaki periyotlar (p sırasıyla): satirlar[i] = [p, …]
//   tpo                          satır başına TPO sayısı (satirlar[i].length); toplamTpo
//   pocSatir, poc                POC satırı ve fiyatı (satırın ortası)
//   vaAltSatir, vaUstSatir, val, vah    değer alanı (val: alt satırın altı, vah: üst satırın üstü), vaTpo
//   ibYuksek, ibDusuk            ilk saatin aralığı (periyot yoksa null)
//   acilis, kapanis, yuksek, dusuk      oturumun açılışı (ilk periyot), son kapanışı ve uçları
function mpProfil(liste, periyot, adim, secenek) {
  const { degerAlani = 0.7, ibSuresi = 3600 } = secenek || {};
  const bos = {
    periyot, periyotSayisi: 0, adim, taban: null, satirSayisi: 0, satirlar: [], tpo: [], toplamTpo: 0,
    pocSatir: -1, poc: null, vaAltSatir: -1, vaUstSatir: -1, val: null, vah: null, vaTpo: 0,
    ibYuksek: null, ibDusuk: null, acilis: null, kapanis: null, yuksek: null, dusuk: null,
  };
  if (!liste.length || !(adim > 0)) return bos;
  const satirNo = (f) => Math.floor(f / adim + 1e-9);
  let alt = Infinity, ust = -Infinity;
  for (const q of liste) { alt = Math.min(alt, satirNo(q.dusuk)); ust = Math.max(ust, satirNo(q.yuksek)); }
  const n = ust - alt + 1;
  if (!(n > 0) || n > MP_EN_COK_SATIR) return bos;

  const satirlar = Array.from({ length: n }, () => []);
  for (const q of liste) {
    const a = satirNo(q.dusuk) - alt, b = satirNo(q.yuksek) - alt;
    for (let i = a; i <= b; i++) satirlar[i].push(q.p);
  }
  const tpo = satirlar.map((s) => s.length);
  let toplamTpo = 0;
  for (const v of tpo) toplamTpo += v;
  const pocSatir = hacimPocSatiri(tpo);
  const va = hacimDegerAlani(tpo, pocSatir, degerAlani);
  const taban = alt * adim;

  let ibYuksek = null, ibDusuk = null;
  for (const q of liste) {
    if (q.p * periyot >= ibSuresi) break;
    ibYuksek = ibYuksek == null ? q.yuksek : Math.max(ibYuksek, q.yuksek);
    ibDusuk = ibDusuk == null ? q.dusuk : Math.min(ibDusuk, q.dusuk);
  }
  const ar = mpAralik(liste);
  return {
    periyot, periyotSayisi: liste.length, adim, taban, satirSayisi: n, satirlar, tpo, toplamTpo,
    pocSatir, poc: taban + (pocSatir + 0.5) * adim,
    vaAltSatir: va.altSatir, vaUstSatir: va.ustSatir, val: taban + va.altSatir * adim, vah: taban + (va.ustSatir + 1) * adim, vaTpo: va.hacim,
    ibYuksek, ibDusuk, acilis: liste[0].acilis, kapanis: liste[liste.length - 1].kapanis, yuksek: ar.yuksek, dusuk: ar.dusuk,
  };
}

// Bir oturumun profili, satır adımı dahil. Adım bir ÖNCEKİ oturumun aralığından seçilir (aralık / satırHedefi,
// yuvarlak sayıya): oturum sürerken adım değişmez, satırlar oynamaz; önceki oturum bitmiş olduğu için gelecek
// sızmaz. Önceki oturumda veri yoksa oturumun kendi (o ana kadarki) aralığı kullanılır.
//   secenek: { oturum: "gun"|"hafta", periyot (sn), satirHedefi, degerAlani (0–1), kesim }
function mpOturumProfili(mumlar, mumSuresi, t0, secenek) {
  const { oturum = "gun", periyot = 1800, satirHedefi = 30, degerAlani = 0.7, kesim = Infinity } = secenek || {};
  const sure = mpOturumSuresi(oturum);
  const { periyot: per, liste } = mpPeriyotlar(mumlar, mumSuresi, t0, t0 + sure, periyot, kesim);
  const onceki = mpAralik(mpPeriyotlar(mumlar, mumSuresi, t0 - sure, t0, periyot, kesim).liste);
  const kendi = mpAralik(liste);
  const ar = onceki && onceki.yuksek > onceki.dusuk ? onceki : kendi;
  let adim = ar ? mpYuvarlakAdim((ar.yuksek - ar.dusuk) / Math.max(1, satirHedefi)) : 0;
  // Tek fiyatlı veri: fiyatın binde biri.
  if (!(adim > 0) && kendi) adim = mpYuvarlakAdim(Math.abs(kendi.yuksek) * 0.001) || 1;
  const profil = mpProfil(liste, per, adim, { degerAlani });
  profil.t0 = t0;
  profil.t1 = t0 + sure;
  return profil;
}

if (typeof modulHazir === "function") modulHazir("market-profili-hesap");
