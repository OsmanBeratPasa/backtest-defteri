"use strict";

// Türetilmiş zaman dilimleri (Tur 27, 90m Tur 31): 30m, 90m, 2h, 6h, 12h, 1W dosyadan değil birleştirmeyle gelir.
// 1) Saf hesap (js/hesap/zd-birlestir.js): elle örnekler, haftanın Pazartesi'ye hizası, gerçek veride birleştirmenin
//    Binance'in kendi mumlarıyla aynı çıkması (15m→1h, 1h→4h, 4h→1D: bu dosyaların ikisi de Binance'ten).
// 2) Sayfa: üst çubukta dokuz dilim; her yeni dilim açılır, mumlar kovaya hizalı; replay'de dilim değişince
//    gelecek sızmaz; yan bölme yeni dilimi seçebilir.
const fs = require("node:fs");
const path = require("node:path");
const { DEPO, replayKonumu, ac } = require("./_yardimci");

module.exports = async (t) => {
  // ─── 1. Saf hesap ──────────────────────────────────────────────────────────
  const b = t.betik("test/takimlar/_sahte-dom.js", "ortak.js", "js/cekirdek.js", "veri.js", "js/hesap/zd-birlestir.js");
  t.esit(b.calistir(() => moduller.has("zd-birlestir")), true, "modül kendini kaydeder");
  const zdBirlestir = b.calistir("zdBirlestir"), zdKova = b.calistir("zdKova");

  const H = 3600;
  t.esit(zdBirlestir([
    [0, 10, 12, 9, 11, 5], [900, 11, 15, 10, 14, 3], [1800, 14, 14, 8, 9, 2], [2700, 9, 10, 9, 10, 1],
    [H, 10, 11, 10, 11, 4],
  ], H), [[0, 10, 15, 8, 10, 11], [H, 10, 11, 10, 11, 4]], "15m → 1h: açılış ilk, yüksek/düşük uç, kapanış son, hacim toplam; yarım son kova da mum");
  t.esit(zdBirlestir([[0, 5, 5, 5, 5, 0], [900, 6, 8, 4, 7, 2], [1800, 7, 7, 7, 7, 0]], H), [[0, 6, 8, 4, 7, 2]],
    "hacimsiz yer tutucu mumlar OHLC'ye girmez");
  t.esit(zdBirlestir([[0, 5, 6, 4, 5, 0], [900, 5, 7, 5, 6, 0]], H), [[0, 5, 7, 4, 6, 0]], "hepsi hacimsizse bütün parçalar");
  t.esit(zdBirlestir([[0, 1, 2, 1, 2, 3, 1], [900, 2, 3, 2, 3, 4, 2]], H)[0][6], 3, "alıcı hacmi toplanır");
  t.esit(zdBirlestir([[0, 1, 2, 1, 2, 3, 1], [900, 2, 3, 2, 3, 4]], H)[0].length, 6, "bir parçada alıcı hacmi yoksa alan yok");
  t.esit(zdBirlestir([[900, 1, 2, 1, 2, 1], [5400, 2, 3, 2, 3, 1]], H).map((m) => m[0]), [0, H], "boşluklu veride kova başı açılış olur");
  // 2024-01-08 Pazartesi 00:00 UTC = 1704672000.
  const PZT = 1704672000;
  t.esit([zdKova(PZT, 604800), zdKova(PZT - 1, 604800), zdKova(PZT + 6 * 86400 + 86399, 604800)], [PZT, PZT - 604800, PZT],
    "haftalık kova Pazartesi 00:00 UTC'de başlar");
  t.esit(zdKova(PZT + 9000, 7200), PZT + 7200, "öbür dilimlerde kova UTC 00:00'a hizalı");
  t.esit([0, 5399, 5400, 86399, 86400].map((x) => zdKova(PZT + x, 5400) - PZT), [0, 0, 5400, 81000, 86400],
    "90m: kova günün başına (00:00) hizalı, günde 16 mum");

  const veriYolu = (ad) => path.join(t.kok, "veri", ad + ".js");
  const adlar = ["BTCUSDT_15m", "BTCUSDT_1h", "BTCUSDT_4h", "BTCUSDT_1D"];
  if (!adlar.every((ad) => fs.existsSync(veriYolu(ad)))) {
    t.dogru(false, "veri/BTCUSDT_{15m,1h,4h,1D}.js gerekli");
  } else {
    b.ata("atob", atob);
    for (const ad of adlar) b.calistir(fs.readFileSync(veriYolu(ad), "utf8"));
    const V = (ad) => b.calistir(`VERI["${ad}"]`);
    for (const [ad, kaynak, hedef, sure] of [["15m→1h", "BTCUSDT_15m", "BTCUSDT_1h", 3600], ["1h→4h", "BTCUSDT_1h", "BTCUSDT_4h", 14400], ["4h→1D", "BTCUSDT_4h", "BTCUSDT_1D", 86400]]) {
      const kurulan = zdBirlestir(V(kaynak), sure), gercek = V(hedef);
      const harita = new Map(kurulan.map((m) => [m[0], m]));
      // Kaynağın kapsadığı, son (yarım olabilecek) kova dışındaki gerçek mumlar.
      const bas = kurulan[0][0], son = kurulan[kurulan.length - 1][0];
      let sayi = 0, ohlc = 0, hacim = 0, eksik = 0;
      for (const g of gercek) {
        if (g[0] < bas || g[0] >= son) continue;
        sayi++;
        const k = harita.get(g[0]);
        if (!k) { eksik++; continue; }
        if (k[1] !== g[1] || k[2] !== g[2] || k[3] !== g[3] || k[4] !== g[4]) ohlc++;
        if (Math.abs(k[5] - g[5]) > 1e-6 * Math.max(1, g[5])) hacim++;
      }
      t.esit([eksik, ohlc, hacim], [0, 0, 0], `gerçek veri ${ad}: ${sayi} mumun hepsi Binance'in kendi mumuyla aynı (açılış, yüksek, düşük, kapanış, hacim)`);
    }
    const hafta = zdBirlestir(V("BTCUSDT_1D"), 604800);
    t.dogru(hafta.every((m) => (m[0] - 4 * 86400) % 604800 === 0), `1W: ${hafta.length} mumun hepsi Pazartesi açılışlı`);
    t.dogru(hafta.every((m, k) => k === 0 || m[0] - hafta[k - 1][0] === 604800), "1W: haftalar ardışık");
    // 90m: Binance'te 90m yok; doğrulama 90m mumlarının güne birleşince Binance'in kendi 1D mumunu vermesiyle.
    const d90 = zdBirlestir(V("BTCUSDT_15m"), 5400), gun90 = zdBirlestir(d90, 86400), gercekGun = new Map(V("BTCUSDT_1D").map((m) => [m[0], m]));
    let g90 = 0, f90 = 0;
    for (const m of gun90.slice(1, -1)) {
      const g = gercekGun.get(m[0]);
      if (!g) continue;
      g90++;
      if (m[1] !== g[1] || m[2] !== g[2] || m[3] !== g[3] || m[4] !== g[4] || Math.abs(m[5] - g[5]) > 1e-6 * Math.max(1, g[5])) f90++;
    }
    t.dogru(g90 > 1000 && f90 === 0, `gerçek veri 15m→90m→1D: ${g90} günün hepsi Binance'in 1D mumuyla aynı (${f90} fark)`);
    t.dogru(d90.every((m) => m[0] % 5400 === 0) && d90.filter((m) => m[0] % 86400 === 0).length > 1000, "90m: mumlar 00:00'dan başlayıp 90 dakikada bir açılır");
  }

  // ─── 2. Sayfa ──────────────────────────────────────────────────────────────
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });
  t.esit(await s.calistir(() => [...document.querySelectorAll("#zd-secici input")].map((e) => e.value)),
    ["3m", "5m", "15m", "30m", "1h", "90m", "2h", "4h", "6h", "12h", "1D", "1W"], "üst çubukta on iki zaman dilimi (3m/5m başta, 90m 1h ile 2h arasında)");
  const once = await s.calistir(() => replaySaati());
  for (const zd of ["30m", "90m", "2h", "6h", "12h", "1W"]) {
    await s.ogeyeTikla(`#zd-secici input[value="${zd}"]`);
    await s.bekleKosul((zd) => durum.zd === zd && durum.mumlar?.length > 0, { ad: `${zd} yüklendi` }, zd);
    const r = await s.calistir(() => {
      const m = durum.mumlar, sure = ZD[durum.zd];
      return { hizali: m.every((x) => zdKova(x[0], sure) === x[0]), sira: m.every((x, k) => k === 0 || x[0] > m[k - 1][0]),
        kapanis: m[durum.i][0] + sure, sonraki: durum.i + 1 < m.length ? m[durum.i + 1][0] + sure : null, replay: durum.replay,
        bildirim: document.querySelector(".bildirim, .toast")?.textContent ?? null };
    });
    t.esit([r.hizali, r.sira, r.replay], [true, true, true], `${zd}: mumlar sıralı ve kovaya hizalı, replay sürüyor`);
    t.dogru(r.kapanis <= once && (r.sonraki === null || r.sonraki > once), `${zd}: yalnız replay saatinden önce kapanmış mumlar açık (gelecek gizli)`);
  }
  // Yan bölme yeni dilimleri de seçebilir.
  t.esit(await s.calistir(() => YG_ZDLER.includes("30m") && YG_ZDLER.includes("90m") && YG_ZDLER.includes("1W")), true, "yan bölmenin dilim listesinde yeni dilimler var");
  // Yenilemede seçili dilim korunur.
  await s.yenile();
  await s.bekleKosul(() => typeof durum === "object" && durum.mumlar?.length > 0, { ad: "yenilendi" });
  t.esit(await s.calistir(() => durum.zd), "1W", "yenilemede türetilmiş dilim korunur");
};
