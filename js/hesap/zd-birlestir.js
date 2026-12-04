"use strict";

// Türetilmiş zaman dilimleri (saf; Tur 27). DOM'a, grafiğe, durum'a dokunmaz; Node'da da yüklenir.
// Veri dosyası yalnız 15m, 1h, 4h, 1D için var. 30m, 90m, 2h, 6h, 12h ve 1W bunlardan birleştirilir (js/replay.js
// veriYukle; hangisinin hangisinden: js/grafik.js ZD_KAYNAK). Canlı modda Binance o dilimi doğrudan verir.
//
// ─── Arayüz ──────────────────────────────────────────────────────────────────
// zdOfset(sure)              → saniye: mum açılışlarının UTC kayması. Haftalık mum Pazartesi 00:00 UTC'de açılır
//                              (Binance); 1970-01-01 Perşembe olduğundan 4 gün. Öbür dilimler 0.
// zdKova(t, sure)            → t anının düştüğü sure'lik mumun açılışı (b <= t < b + sure)
// zdBirlestir(mumlar, sure)  → yeni dizi: [açılış, a, y, d, k, hacim, (alıcı hacmi)]
//     Kaynak mumlar açılışa göre sıralı, kaynak süresi sure'yi tam böler. Her kova: açılış kovanın başı (ilk
//     parçanın açılışı değil), yüksek/düşük en büyük/en küçük, açılış ilk, kapanış son parçanın. Kovada hacimli
//     parça (h > 0) varsa OHLC yalnız onlardan (Binance'in h === 0 yer tutucu mumları önceki kapanışın kopyası;
//     omOlusan da böyle yapar); hepsi hacimsizse bütün parçalardan. Alıcı hacmi yalnız bütün parçalarda sonlu
//     sayıysa toplanır. Verinin başındaki ve sonundaki yarım kova da mumdur (Binance'in ilk haftalık mumu da yarımdır;
//     son yarım mumu canlı mod kesin değeriyle değiştirir: eksikler hep bir mum geriden istenir).

const ZD_HAFTA = 604800;
const zdOfset = (sure) => (sure === ZD_HAFTA ? 4 * 86400 : 0);
function zdKova(t, sure) {
  const o = zdOfset(sure);
  return Math.floor((t - o) / sure) * sure + o;
}

function zdBirlestir(mumlar, sure) {
  const cikti = [];
  if (!Array.isArray(mumlar) || !(sure > 0)) return cikti;
  let k = 0;
  while (k < mumlar.length) {
    const b = zdKova(mumlar[k][0], sure);
    let son = k;
    while (son + 1 < mumlar.length && mumlar[son + 1][0] < b + sure) son++;
    let hacimli = false;
    for (let j = k; j <= son; j++) if (mumlar[j][5] > 0) { hacimli = true; break; }
    let a = null, y = -Infinity, d = Infinity, kap = null, h = 0, alici = 0, aliciVar = true;
    for (let j = k; j <= son; j++) {
      const m = mumlar[j];
      h += m[5] || 0;
      if (m.length > 6 && Number.isFinite(m[6])) alici += m[6]; else aliciVar = false;
      if (hacimli && !(m[5] > 0)) continue;
      if (a === null) a = m[1];
      if (m[2] > y) y = m[2];
      if (m[3] < d) d = m[3];
      kap = m[4];
    }
    cikti.push(aliciVar ? [b, a, y, d, kap, h, alici] : [b, a, y, d, kap, h]);
    k = son + 1;
  }
  return cikti;
}

if (typeof modulHazir === "function") modulHazir("zd-birlestir");
