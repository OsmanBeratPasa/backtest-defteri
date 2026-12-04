"use strict";

// Tur 35: DXY (ABD dolar endeksi). Dukascopy'nin DOLLARIDXUSD'si, veri_forex.py ile (python veri_forex.py DXY).
// EURUSD gibi forex yolunda: NY+7 seans saati, canlı/footprint/likidasyon yok; fiyat 3 basamak; risk panelinde lot yok.
// Veri dosyaları git'te yok: veri/DXY_*.js yoksa önce indirilmeli.
const fs = require("fs");
const path = require("path");
const { ac, veriBekle, sec } = require("./_yardimci");

module.exports = async (t) => {
  const kok = path.join(__dirname, "..", "..");
  for (const zd of ["15m", "1h", "4h", "1D"]) {
    t.dogru(fs.existsSync(path.join(kok, "veri", `DXY_${zd}.js`)), `veri/DXY_${zd}.js var (yoksa: python veri_forex.py DXY)`);
  }

  const s = await ac(t);
  t.esit(await s.calistir(() => [VARSAYILAN_PARITELER.includes("DXY"), BINANCE_PARITELERI.has("DXY"), forexMi("DXY"), pariteOndalik("DXY"), pariteSaatAdi("DXY")]),
    [true, false, true, 3, "NY+7"], "DXY listede, forex yolunda (NY+7), 3 basamak");
  t.dogru(await s.calistir(() => [...document.querySelectorAll("#parite option")].some((o) => o.value === "DXY")), "parite seçicide DXY var");

  if (!fs.existsSync(path.join(kok, "veri", "DXY_4h.js"))) return;
  await sec(s, "#parite", "DXY");
  await veriBekle(s, "DXY", "4h");
  const v = await s.calistir(() => {
    const m = durum.mumlar, f = mumSerisi.options().priceFormat;
    let enDusuk = Infinity, enYuksek = -Infinity;
    for (const x of m) { enDusuk = Math.min(enDusuk, x[3]); enYuksek = Math.max(enYuksek, x[2]); }
    return { adet: m.length, son: m.at(-1)[0], enDusuk, enYuksek, adim: f.minMove, bicim: fiyatBicimle(101.051),
      hizali: m.every((x) => x[0] % 14400 === 0) };
  });
  t.dogru(Date.now() / 1000 - v.son < 10 * 86400, `DXY verisi güncel (son mum ${new Date(v.son * 1000).toISOString().slice(0, 10)})`);
  t.dogru(v.adet > 1000, `DXY 4h mum sayısı (${v.adet})`);
  t.dogru(v.enDusuk > 70 && v.enYuksek < 130, `DXY fiyat aralığı makul (${v.enDusuk} – ${v.enYuksek})`);
  t.esit([v.adim, v.bicim, v.hizali], [0.001, "101,051", true], "fiyat 3 basamak, eksen adımı 0,001, 4h mumları NY 17:00'den hizalı");
  t.esit(await s.calistir(() => [canliKaynak(), ygCanliKaynak(), fpKaynak()]), [null, null, null], "canlı, yan bölme canlısı, footprint: kaynak yok");
  t.esit(await s.calistir(() => rkMiktarBicimle(25.4)), "25 DXY", "risk: miktar birim, lot yazılmaz");

  await s.ogeyeTikla('#zd-secici input[value="90m"]');
  await veriBekle(s, "DXY", "90m");
  t.dogru(await s.calistir(() => durum.mumlar.length > 100 && durum.mumlar.every((m) => m[0] % 5400 === 0)), "DXY 90m (15m'den) yüklenir");

  await sec(s, "#parite", "BTCUSDT");
  await veriBekle(s, "BTCUSDT", "90m");
  t.esit(await s.calistir(() => [mumSerisi.options().priceFormat.minMove, rkMiktarBicimle(0.5)]), [0.01, "0,5 BTC"], "BTC'ye dönünce biçim eski hâli");
  t.esit(s.hatalar, [], "DXY: sayfada hata yok");
};
