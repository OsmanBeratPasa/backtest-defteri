"use strict";

// Tur 39-40: XAUUSD (altın), GBPUSD, NAS100 (Nasdaq 100); veri OANDA'dan (veri_oanda.py). EURUSD gibi forex yolunda: NY+7 seans
// saati, canlı/footprint/likidasyon yok. Ondalık: GBPUSD 5, XAUUSD ve NAS100 2. Lot: GBPUSD 100.000, XAUUSD 100 ons,
// NAS100 yok. Veri dosyaları git'te yok: yoksa `python veri_oanda.py` (üçünü aynı anda indirir).
const fs = require("fs");
const path = require("path");
const { ac, veriBekle, sec } = require("./_yardimci");

const PARITELER = [
  // [parite, ondalık, en düşük, en yüksek, biçim örneği, risk örneği]
  ["GBPUSD", 5, 1.0, 1.6, [1.2654, "1,26540"], [125000.4, "125.000 GBP (1,25 lot)"]],
  ["XAUUSD", 2, 1000, 10000, [2650.125, "2.650,13"], [250.4, "250 XAU (2,5 lot)"]],
  ["NAS100", 2, 3000, 50000, [21000.5, "21.000,50"], [3.4, "3 NAS100"]],
];

module.exports = async (t) => {
  const kok = path.join(__dirname, "..", "..");
  for (const [p] of PARITELER) {
    for (const zd of ["15m", "1h", "4h", "1D"]) {
      t.dogru(fs.existsSync(path.join(kok, "veri", `${p}_${zd}.js`)), `veri/${p}_${zd}.js var (yoksa: python veri_oanda.py)`);
    }
  }

  const s = await ac(t);
  for (const [p, ondalik, , , [ornek, bicim], [miktar, miktarYazi]] of PARITELER) {
    t.esit(await s.calistir((p) => [VARSAYILAN_PARITELER.includes(p), BINANCE_PARITELERI.has(p), forexMi(p), OANDA_PARITELERI.has(p), pariteOndalik(p), pariteSaatAdi(p)], p),
      [true, false, true, true, ondalik, "NY+7"], `${p} listede, forex yolunda (NY+7), ${ondalik} basamak`);
    t.dogru(await s.calistir((p) => [...document.querySelectorAll("#parite option")].some((o) => o.value === p), p), `parite seçicide ${p} var`);
    if (!fs.existsSync(path.join(kok, "veri", `${p}_4h.js`))) continue;

    await sec(s, "#parite", p);
    await veriBekle(s, p, "4h");
    const v = await s.calistir((ornek) => {
      const m = durum.mumlar, f = mumSerisi.options().priceFormat;
      let enDusuk = Infinity, enYuksek = -Infinity;
      for (const x of m) { enDusuk = Math.min(enDusuk, x[3]); enYuksek = Math.max(enYuksek, x[2]); }
      return { adet: m.length, son: m.at(-1)[0], enDusuk, enYuksek, adim: f.minMove, bicim: fiyatBicimle(ornek),
        hizali: m.every((x) => x[0] % 14400 === 0) };
    }, ornek);
    const [, , alt, ust] = PARITELER.find((x) => x[0] === p);
    t.dogru(Date.now() / 1000 - v.son < 10 * 86400, `${p} verisi güncel (son mum ${new Date(v.son * 1000).toISOString().slice(0, 10)})`);
    t.dogru(v.adet > 1000, `${p} 4h mum sayısı (${v.adet})`);
    t.dogru(v.enDusuk > alt && v.enYuksek < ust, `${p} fiyat aralığı makul (${v.enDusuk} – ${v.enYuksek})`);
    t.esit([v.adim, v.bicim, v.hizali], [10 ** -ondalik, bicim, true], `${p}: eksen adımı, fiyat biçimi, 4h mumları NY 17:00'den hizalı`);
    t.esit(await s.calistir(() => [canliKaynak(), ygCanliKaynak(), fpKaynak()]), [null, null, null], `${p}: canlı, yan bölme canlısı, footprint kaynağı yok`);
    t.esit(await s.calistir((m) => rkMiktarBicimle(m), miktar), miktarYazi, `${p}: risk panelinde miktar`);
  }

  await sec(s, "#parite", "BTCUSDT");
  await veriBekle(s, "BTCUSDT", "4h");
  t.esit(await s.calistir(() => mumSerisi.options().priceFormat.minMove), 0.01, "BTC'ye dönünce biçim eski hâli");
  t.esit(s.hatalar, [], "sayfada hata yok");
};
