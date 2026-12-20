"use strict";

// İnce mum hesabı (saf): iki an arasındaki fiyatı, elde olan ince dilimlerden parça parça bulur. DOM'a, grafiğe,
// durum'a dokunmaz. Açık işlem varken zaman dilimi değişince gerekir (Tur 49): yeni dilimin ilk mumu, bakılmış süreyi
// (ve girişten önceki fiyatları) da içerebilir; emir yalnız bakılmamış parçayla değerlendirilmelidir.
//
// Mum: [zaman_sn, açılış, yüksek, düşük, kapanış, hacim]. dizi: { m: mumlar, sure }.
//
// imKapsar(dizi, t0, t1)  → dizi [t0, t1] arasını bütünüyle kapsıyor mu (başı ve sonu)
// imParcalar(diziler, t0, t1)  → [{ mum, son }]
//     diziler inceden kabaya. [t0, t1], dizilerin mum sınırlarından kesilir. Bir parçanın aralığı, onu içeren
//     mumların KESİŞİMİDİR: 3m'lik 10:03–10:06 mumunun 10:05'ten sonrası, hem o mumun hem 10:05'te başlayan 5m
//     mumunun içindedir; fiyat ikisinin de dışına çıkmamıştır. Dizilerden birinde mumu olmayan parçada işlem
//     olmamıştır, atlanır. mum: düz mum (açılış zamanı parçanın başı), son: parçanın bitişi.
// imBirlestir(parcalar, t)  → açılışı t olan tek mum | null
// imSonFiyat(diziler, t)  → t anında ya da öncesinde kapanmış en son mumun kapanışı | null

function imIlk(m, sure, t) { // kapanışı t'den sonra olan ilk mumun indeksi
  let lo = 0, hi = m.length;
  while (lo < hi) { const o = (lo + hi) >>> 1; if (m[o][0] + sure <= t) lo = o + 1; else hi = o; }
  return lo;
}

const imKapsar = ({ m, sure }, t0, t1) => !!m?.length && m[0][0] <= t0 && m[m.length - 1][0] + sure >= t1;

function imParcalar(diziler, t0, t1) {
  if (!diziler.length || !(t1 > t0)) return [];
  const kesim = new Set([t0, t1]), listeler = [];
  for (const { m, sure } of diziler) {
    const l = [];
    for (let j = imIlk(m, sure, t0); j < m.length && m[j][0] < t1; j++) {
      const a = m[j][0], b = a + sure;
      l.push({ a, b, m: m[j] });
      if (a > t0) kesim.add(a);
      if (b < t1) kesim.add(b);
    }
    listeler.push({ l, k: 0 });
  }
  const anlar = [...kesim].sort((x, y) => x - y), sonuc = [];
  let onceki = null;
  for (let n = 0; n + 1 < anlar.length; n++) {
    const a = anlar[n], b = anlar[n + 1];
    const icinde = listeler.map((x) => {
      while (x.k < x.l.length && x.l[x.k].b <= a) x.k++;
      const y = x.l[x.k];
      return y && y.a <= a && y.b >= b ? y : null;
    });
    if (icinde.includes(null)) continue;
    let dusuk = Math.max(...icinde.map((y) => y.m[3])), yuksek = Math.min(...icinde.map((y) => y.m[2]));
    if (dusuk > yuksek) { dusuk = icinde[0].m[3]; yuksek = icinde[0].m[2]; } // kaynaklar uyuşmuyor: en ince dilim
    const sinirla = (p) => Math.min(yuksek, Math.max(dusuk, p));
    const bas = icinde.find((y) => y.a === a), bit = icinde.find((y) => y.b === b), tam = icinde.find((y) => y.a === a && y.b === b);
    const acilis = sinirla(bas ? bas.m[1] : onceki ?? icinde[0].m[1]);
    const kapanis = sinirla(bit ? bit.m[4] : acilis);
    onceki = kapanis;
    sonuc.push({ mum: [a, acilis, yuksek, dusuk, kapanis, tam ? tam.m[5] || 0 : 0], son: b });
  }
  return sonuc;
}

function imBirlestir(parcalar, t) {
  if (!parcalar.length) return null;
  const m = parcalar.map((p) => p.mum);
  return [t, m[0][1], Math.max(...m.map((x) => x[2])), Math.min(...m.map((x) => x[3])), m[m.length - 1][4], m.reduce((h, x) => h + x[5], 0)];
}

function imSonFiyat(diziler, t) {
  let an = -Infinity, fiyat = null;
  for (const { m, sure } of diziler) {
    const j = imIlk(m, sure, t) - 1;
    if (j >= 0 && m[j][0] + sure > an) { an = m[j][0] + sure; fiyat = m[j][4]; }
  }
  return fiyat;
}

modulHazir("ince-mum");
