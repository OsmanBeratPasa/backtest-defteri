"use strict";

// Oluşan mum hesabı (saf). DOM'a, grafiğe, durum'a, ayar'a dokunmaz; yalnızca verilen mum dizileriyle
// çalışır: [zaman_sn, açılış, yüksek, düşük, kapanış, hacim, (alıcı_hacmi)].
// Çoklu grafik görünümünde yan bölmenin büyük zaman dilimindeki oluşmakta olan mumu, ana dilimin
// kapanmış mumlarından geleceği sızdırmadan kurmak için kullanılır (test/takimlar/olusan-mum.test.js).
//
// ─── Arayüz ──────────────────────────────────────────────────────────────────
// omSonKapanan(dizi, zd, saat)  → indeks | -1
//     Kapanışı (t + zd) saat'e eşit ya da küçük son mumun indeksi; yoksa -1 (ikili arama).
// omOlusan(ana, anaZd, yanZd, saat)  → [b, a, y, d, k, h, alici?] | null
//     yanZd > anaZd ise, saat'in düştüğü b açılışlı yan mumun içinde (açılışı >= b, kapanışı <= saat)
//     kapanmış ana mumlarından oluşan mumu kurar.
//     Not: kapanış anı (saat === b + yanZd) dahildir; böylece omOlusan doğrudan çağrıldığında
//     oluşmuş tam mum gerçek verideki mumla karşılaştırılabilir. omYanGorunum yan dizide b açılışlı
//     kapanmış mum zaten varsa oluşan mumu null'a çeker.
//     Aralıkta hacimli mum (h > 0) varsa OHLC yalnızca hacimli mumlardan hesaplanır (Binance'te h === 0
//     yer tutucu mumlar önceki kapanışın kopyasıdır); hepsi hacimsizse tüm parçalar kullanılır.
//     Alıcı hacmi (7. alan) yalnızca aralıktaki bütün parçalarda sonlu sayı olarak varsa toplanır.
// omYanGorunum(ana, anaZd, yan, yanZd, saat)  → { son, olusan, eksik }
//     son: omSonKapanan(yan, yanZd, saat)
//     olusan: omOlusan(ana, anaZd, yanZd, saat); yan dizide aynı açılışta kapanmış mum varsa null
//     eksik: yan boşsa, son === -1 ise ya da son kapanan yan mumun kapanışından saat'e kadar
//            yanZd'den uzun boşluk varken olusan da null ise true.

// saat'in ait olduğu yanZd mumunun UTC açılış zamanı b (b < saat <= b + yanZd).
// Tam sayı saat için Math.floor((saat - 1) / yanZd) * yanZd ile aynıdır; kesirli saatte de b < saat <= b + yanZd korunur.
// Haftalık (604800 sn) mum Pazartesi 00:00 UTC'de açılır: 1970-01-01 Perşembe olduğundan 4 gün kaydırılır (Tur 27).
function omKovaBaslangici(saat, yanZd) {
  const o = yanZd === 604800 ? 4 * 86400 : 0;
  const k = Math.floor((saat - o) / yanZd);
  const b = k * yanZd + o;
  return b === saat ? b - yanZd : b;
}

// Kapanışı (t + zd) <= saat olan son mumun indeksi; yoksa -1.
function omSonKapanan(dizi, zd, saat) {
  if (!dizi || !dizi.length || !(zd > 0 && Number.isFinite(zd)) || typeof saat !== "number" || Number.isNaN(saat)) {
    return -1;
  }
  let lo = 0;
  let hi = dizi.length;
  while (lo < hi) {
    const o = (lo + hi) >>> 1;
    if (dizi[o][0] + zd <= saat) lo = o + 1;
    else hi = o;
  }
  return lo - 1;
}

// Büyük dilimde (yanZd > anaZd) saat anına kadar kapanmış ana mumlarından oluşan mumu kurar.
function omOlusan(ana, anaZd, yanZd, saat) {
  if (!ana || !ana.length) return null;
  if (!(anaZd > 0 && Number.isFinite(anaZd)) || !(yanZd > 0 && Number.isFinite(yanZd))) return null;
  if (!(yanZd > anaZd)) return null;
  if (typeof saat !== "number" || !Number.isFinite(saat)) return null;

  const b = omKovaBaslangici(saat, yanZd);
  // Açılışı >= b olan ilk ana mumu ikili aramayla bul.
  let lo = 0;
  let hi = ana.length;
  while (lo < hi) {
    const o = (lo + hi) >>> 1;
    if (ana[o][0] < b) lo = o + 1;
    else hi = o;
  }
  const bas = lo;
  const bit = omSonKapanan(ana, anaZd, saat);
  if (bas > bit) return null;

  let hacim = 0;
  let alici = 0;
  let aliciVar = true;
  let hacimliIlk = -1;
  let hacimliSon = -1;
  let yuksek = -Infinity;
  let dusuk = Infinity;

  for (let i = bas; i <= bit; i++) {
    const m = ana[i];
    const h = m[5];
    hacim += h;
    if (aliciVar) {
      if (m.length >= 7 && typeof m[6] === "number" && Number.isFinite(m[6])) {
        alici += m[6];
      } else {
        aliciVar = false;
      }
    }
    if (h > 0) {
      if (hacimliIlk === -1) hacimliIlk = i;
      hacimliSon = i;
      if (m[2] > yuksek) yuksek = m[2];
      if (m[3] < dusuk) dusuk = m[3];
    }
  }

  let acilis, kapanis;
  if (hacimliIlk !== -1) {
    acilis = ana[hacimliIlk][1];
    kapanis = ana[hacimliSon][4];
  } else {
    acilis = ana[bas][1];
    kapanis = ana[bit][4];
    for (let i = bas; i <= bit; i++) {
      const m = ana[i];
      if (m[2] > yuksek) yuksek = m[2];
      if (m[3] < dusuk) dusuk = m[3];
    }
  }

  return aliciVar
    ? [b, acilis, yuksek, dusuk, kapanis, hacim, alici]
    : [b, acilis, yuksek, dusuk, kapanis, hacim];
}

// Yan bölmenin belirli bir replay saatindeki görünümünü hesaplar: { son, olusan, eksik }.
function omYanGorunum(ana, anaZd, yan, yanZd, saat) {
  const son = omSonKapanan(yan, yanZd, saat);
  let olusan = omOlusan(ana, anaZd, yanZd, saat);
  if (olusan && son >= 0 && yan[son][0] === olusan[0]) {
    olusan = null;
  }
  const bosluk = son >= 0 && typeof saat === "number" && Number.isFinite(saat) && (saat - (yan[son][0] + yanZd)) > yanZd;
  const eksik = !yan || !yan.length || son === -1 || (bosluk && olusan === null);
  return { son, olusan, eksik };
}

if (typeof modulHazir === "function") modulHazir("olusan-mum");
