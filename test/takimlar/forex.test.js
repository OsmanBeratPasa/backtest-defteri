"use strict";

// Tur 29: EURUSD (forex, Dukascopy verisi, veri_forex.py). Parite listesinde; fiyat 5 basamak ve eksen adımı
// 0,00001; veri sürüm 1 (alıcı hacmi yok); son 10 yıl; hafta sonları boşluk; canlı mod, footprint ve likidasyon
// kaynağı yok; risk panelinde tutar 2 basamak, miktar EUR ve lot. Kriptoya dönünce biçim eski hâline döner.
// Veri dosyaları git'te yok: veri/EURUSD_*.js yoksa önce `python veri_forex.py` çalıştırılmalı.
const fs = require("fs");
const path = require("path");
const { ac, veriBekle, sec } = require("./_yardimci");

module.exports = async (t) => {
  const kok = path.join(__dirname, "..", "..");
  for (const zd of ["15m", "1h", "4h", "1D"]) {
    t.dogru(fs.existsSync(path.join(kok, "veri", `EURUSD_${zd}.js`)), `veri/EURUSD_${zd}.js var (yoksa: python veri_forex.py)`);
  }

  const s = await ac(t);
  t.dogru(await s.calistir(() => VARSAYILAN_PARITELER.includes("EURUSD") && !BINANCE_PARITELERI.has("EURUSD")), "EURUSD listede, Binance kümesinde değil");

  await sec(s, "#parite", "EURUSD");
  await veriBekle(s, "EURUSD", "4h");
  const v = await s.calistir(() => {
    const m = durum.mumlar, f = mumSerisi.options().priceFormat;
    let enDusuk = Infinity, enYuksek = -Infinity, uzunBosluk = 0, alan6 = true;
    for (let i = 0; i < m.length; i++) {
      enDusuk = Math.min(enDusuk, m[i][3]); enYuksek = Math.max(enYuksek, m[i][2]);
      if (m[i].length !== 6) alan6 = false;
      if (i && m[i][0] - m[i - 1][0] >= 40 * 3600) uzunBosluk++;
    }
    return { adet: m.length, ilk: m[0][0], son: m.at(-1)[0], enDusuk, enYuksek, uzunBosluk, alan6, adim: f.minMove,
      bicim: fiyatBicimle(1.0854), deger: m.at(-1)[4] };
  });
  const yil = 365.25 * 86400, simdi = Date.now() / 1000;
  t.dogru(simdi - v.ilk > 9.9 * yil && simdi - v.ilk < 10.1 * yil, `veri 10 yıl önce başlıyor (${new Date(v.ilk * 1000).toISOString().slice(0, 10)})`);
  t.dogru(simdi - v.son < 10 * 86400, `veri güncel (son mum ${new Date(v.son * 1000).toISOString().slice(0, 10)})`);
  t.dogru(v.adet > 14000, `4h mum sayısı makul (${v.adet})`);
  t.dogru(v.enDusuk > 0.9 && v.enYuksek < 1.3, `EURUSD fiyat aralığı makul (${v.enDusuk} – ${v.enYuksek})`);
  t.dogru(v.uzunBosluk > 450, `hafta sonları boşluk (${v.uzunBosluk} uzun boşluk)`);
  t.dogru(v.alan6, "alıcı hacmi yok (sürüm 1): CVD bu paritede çizilmez");
  t.esit([v.adim, v.bicim], [0.00001, "1,08540"], "fiyat 5 basamak, eksen adımı 0,00001");

  t.esit(await s.calistir(() => [canliKaynak(), ygCanliKaynak(), fpKaynak()]), [null, null, null], "canlı, yan bölme canlısı, footprint: kaynak yok");
  t.esit(await s.calistir(() => [document.querySelector("#canli-rozet").dataset.durum, document.querySelector("#canli-rozet").textContent.trim()]),
    ["dosya", "Geçmiş veri"], "rozet: 'Geçmiş veri' ('Bağlantı yok' değil)");
  t.esit(await s.calistir(() => [rkTutarBicimle(12.5), rkMiktarBicimle(125000.4)]), ["12,50", "125.000 EUR (1,25 lot)"], "risk: tutar 2 basamak, miktar EUR ve lot");

  // 15m de yüklenir; dosya boşluklarla doğru çözülmüş (mum zamanları artan, 15 dk'nın katı).
  await s.ogeyeTikla('#zd-secici input[value="15m"]');
  await veriBekle(s, "EURUSD", "15m");
  t.dogru(await s.calistir(() => durum.mumlar.every((m, i, a) => m[0] % 900 === 0 && (!i || m[0] > a[i - 1][0]))), "15m: zamanlar artan ve 15 dk'ya hizalı");
  await s.ogeyeTikla('#zd-secici input[value="1W"]');
  await veriBekle(s, "EURUSD", "1W");
  t.dogru(await s.calistir(() => durum.mumlar.length > 500), "1W (1D'den birleştirilir) yüklendi");
  // Tur 31: 90m da 15m'den; seans saatinde gün 00:00'da (NY 17:00) başladığı için ilk 90m mumu NY 17:00'de açılır.
  await s.ogeyeTikla('#zd-secici input[value="90m"]');
  await veriBekle(s, "EURUSD", "90m");
  t.dogru(await s.calistir(() => durum.mumlar.length > 100 && durum.mumlar.every((m) => m[0] % 5400 === 0) &&
    durum.mumlar.some((m) => m[0] % 86400 === 0)), "90m: mumlar NY 17:00'den (NY+7 00:00) başlayıp 90 dakikada bir açılır");

  // ─── Tur 30: seans saati (NY+7) ve killzone'lar ───────────────────────────
  t.esit(await s.calistir(() => [...document.querySelectorAll("[data-saat-adi]")].map((e) => e.textContent)).then((l) => [...new Set(l)]), ["NY+7"], "EURUSD'de saat adı NY+7");
  await s.ogeyeTikla('#zd-secici input[value="1D"]');
  await veriBekle(s, "EURUSD", "1D");
  t.dogru(await s.calistir(() => durum.mumlar.every((m) => m[0] % 86400 === 0 && ![0, 6].includes(new Date(m[0] * 1000).getUTCDay()))),
    "1D: gün NY 17:00'de kapanır, Pazar/Cumartesi mumu yok");
  await s.ogeyeTikla('#zd-secici input[value="4h"]');
  await veriBekle(s, "EURUSD", "4h");
  t.dogru(await s.calistir(() => durum.mumlar.every((m) => m[0] % 14400 === 0)), "4h: NY 17-21-01-05-09-13 (seans saatinde 0-4-8…)");
  t.esit(await s.calistir(() => {
    const kis = Date.UTC(2024, 0, 10, 12) / 1000, yaz = Date.UTC(2024, 6, 10, 12) / 1000;
    return [pariteSaatFarki("EURUSD", kis) / 3600, pariteSaatFarki("EURUSD", yaz) / 3600, pariteSaatFarki("BTCUSDT", yaz),
      pariteSaatCevir("EURUSD", "BTCUSDT", pariteSaatCevir("BTCUSDT", "EURUSD", yaz)) === yaz,
      nySaati("BTCUSDT", kis) === kis - 5 * 3600, nySaati("BTCUSDT", yaz) === yaz - 4 * 3600, nySaati("EURUSD", yaz) === yaz - 7 * 3600,
      nydenGrafik("BTCUSDT", nySaati("BTCUSDT", yaz)) === yaz];
  }), [2, 3, 0, true, true, true, true, true], "saat çevirileri: forex kışın +2, yazın +3; kripto 0; NY saati ve geri dönüş");

  await s.ogeyeTikla('#zd-secici input[value="15m"]');
  await veriBekle(s, "EURUSD", "15m");
  await s.calistir(() => { gosterge.acKapat("killzone", true); diziyiGoster(durum.i - 400, durum.i); });
  await s.kare(4);
  const kz = await s.calistir(() => kzAraliklar().map((z) => [z.bolge[0], durum.mumlar[z.ja][0] % 86400 / 3600, z.yuksek >= z.dusuk]));
  t.dogru(kz.length >= 4, `killzone'lar bulundu (${kz.length})`);
  const ilkSaat = { asya: 3, londra: 9, ny: 14 };
  t.dogru(kz.every(([b, saat, hd]) => hd && (ilkSaat[b] === undefined || saat === ilkSaat[b])), `EURUSD (NY+7): Asya 03:00, Londra 09:00, NY 14:00 (${JSON.stringify(kz.slice(0, 6))})`);
  t.dogru(!kz.some(([b]) => b === "kapanis"), "Londra kapanış varsayılan kapalı");
  t.dogru(await s.calistir(() => kzAraliklar().every((z) => z.jb <= durum.i)), "killzone geleceğe uzanmıyor");

  await sec(s, "#parite", "BTCUSDT");
  await veriBekle(s, "BTCUSDT", "15m");
  await s.calistir(() => diziyiGoster(durum.i - 400, durum.i));
  await s.kare(4);
  t.dogru(await s.calistir(() => kzAraliklar().filter((z) => z.bolge[0] === "londra").every((z) => {
    const t0 = durum.mumlar[z.ja][0], ny = nySaati("BTCUSDT", t0);
    return ny % 86400 === 2 * 3600;
  })), "BTCUSDT (UTC): Londra killzone'u NY 02:00'de başlıyor (yaz saati dahil)");
  t.esit(await s.calistir(() => document.querySelector(".utc").textContent), "UTC", "kriptoda saat adı UTC");
  await s.calistir(() => gosterge.acKapat("killzone", false));
  await s.ogeyeTikla('#zd-secici input[value="1W"]');
  await veriBekle(s, "BTCUSDT", "1W");
  t.esit(await s.calistir(() => [mumSerisi.options().priceFormat.minMove, fiyatBicimle(46110), rkMiktarBicimle(0.25)]),
    [0.01, "46.110,00", "0,25 BTC"], "BTCUSDT'ye dönünce 2 basamak, adım 0,01, miktar BTC (lotsuz)");
  t.esit(s.hatalar, [], "forex: sayfada hata yok");
};
