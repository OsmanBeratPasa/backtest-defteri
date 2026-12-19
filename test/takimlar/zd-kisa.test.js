"use strict";

// Kısa zaman dilimleri 3m ve 5m (Tur 47). Kendi veri dosyaları var (veri_hazirla.py / veri_histdata.py --kisa), yalnız son
// 2 yılı tutarlar. 1) Gerçek veri: 3m ve 5m mumları 15m'ye birleşince Binance'in kendi 15m mumunu verir (dosyalar
// aynı kaynaktan ve tutarlı). 2) Sayfa: üst çubukta ilk iki dilim; replay'de geçince gelecek sızmaz; 2 yıldan eski
// bir replay anında geçilirse verinin başına uyarıyla konur; yan bölme ve canlı aralık listesi yeni dilimleri bilir.
const fs = require("node:fs");
const path = require("node:path");
const { DEPO, replayKonumu, ac, bildirimler } = require("./_yardimci");

module.exports = async (t) => {
  // ─── 1. Gerçek veri ────────────────────────────────────────────────────────
  const b = t.betik("test/takimlar/_sahte-dom.js", "ortak.js", "js/cekirdek.js", "veri.js", "js/hesap/zd-birlestir.js");
  const zdBirlestir = b.calistir("zdBirlestir");
  const veriYolu = (ad) => path.join(t.kok, "veri", ad + ".js");
  const adlar = ["BTCUSDT_3m", "BTCUSDT_5m", "BTCUSDT_15m"];
  if (!adlar.every((ad) => fs.existsSync(veriYolu(ad)))) {
    t.dogru(false, "veri/BTCUSDT_{3m,5m,15m}.js gerekli (python veri_hazirla.py 3m 5m)");
  } else {
    b.ata("atob", atob);
    for (const ad of adlar) b.calistir(fs.readFileSync(veriYolu(ad), "utf8"));
    const V = (ad) => b.calistir(`VERI["${ad}"]`);
    const on5 = V("BTCUSDT_15m"), harita = new Map(on5.map((m) => [m[0], m]));
    for (const [zd, sure] of [["3m", 180], ["5m", 300]]) {
      const m = V(`BTCUSDT_${zd}`);
      const gun = (m[m.length - 1][0] - m[0][0]) / 86400;
      t.dogru(m.length > 1000 && gun > 600 && gun < 740, `${zd}: ${m.length} mum, ${gun.toFixed(0)} gün (son ~2 yıl)`);
      t.dogru(m.every((x, k) => k === 0 || x[0] > m[k - 1][0]) && m.every((x) => x[0] % sure === 0), `${zd}: sıralı ve ${sure} sn'ye hizalı`);
      const kurulan = zdBirlestir(m, 900);
      let sayi = 0, fark = 0;
      for (const k of kurulan.slice(1, -1)) {
        const g = harita.get(k[0]);
        if (!g) continue;
        sayi++;
        if (k[1] !== g[1] || k[2] !== g[2] || k[3] !== g[3] || k[4] !== g[4] || Math.abs(k[5] - g[5]) > 1e-6 * Math.max(1, g[5])) fark++;
      }
      t.dogru(sayi > 50000 && fark === 0, `gerçek veri ${zd}→15m: ${sayi} mumun hepsi Binance'in 15m mumuyla aynı (${fark} fark)`);
    }
  }

  // Forex/altın/endeks (Tur 48): HistData + Dukascopy dakikaları; saat hizası ve fiyat Dukascopy'nin 1h mumlarıyla tutar.
  for (const [p, tolerans] of [["EURUSD", 0.0002], ["GBPUSD", 0.0003], ["XAUUSD", 1], ["NAS100", 5], ["DXY", 0.03]]) {
    const gerekli = ["3m", "5m", "1h"].map((zd) => `${p}_${zd}`);
    if (!gerekli.every((ad) => fs.existsSync(veriYolu(ad)))) {
      t.dogru(false, `veri/${p}_{3m,5m,1h}.js gerekli (python veri_histdata.py ${p} --kisa)`);
      continue;
    }
    b.ata("atob", atob);
    for (const ad of gerekli) b.calistir(fs.readFileSync(veriYolu(ad), "utf8"));
    const saatlik = new Map(b.calistir(`VERI["${p}_1h"]`).map((m) => [m[0], m]));
    for (const zd of ["3m", "5m"]) {
      const m = b.calistir(`VERI["${p}_${zd}"]`);
      const gun = (m[m.length - 1][0] - m[0][0]) / 86400;
      let sayi = 0, uyan = 0;
      for (const k of zdBirlestir(m, 3600).slice(1, -1)) {
        const g = saatlik.get(k[0]);
        if (!g) continue;
        sayi++;
        if ([1, 2, 3, 4].every((j) => Math.abs(k[j] - g[j]) <= tolerans)) uyan++;
      }
      t.dogru(gun > 600 && sayi > 10000 && uyan / sayi > 0.999, `${p} ${zd}→1h: ${gun.toFixed(0)} gün, ${sayi} saatin ${uyan} tanesi uyuyor`);
    }
  }

  // ─── 2. Sayfa ──────────────────────────────────────────────────────────────
  const YAKIN = Date.UTC(2026, 5, 10, 12) / 1000; // 2 yıllık pencerenin içinde
  const s = await ac(t, { [DEPO.konum]: replayKonumu({ zd: "15m", saat: YAKIN }) });
  t.esit((await s.calistir(() => [...document.querySelectorAll("#zd-secici input")].map((e) => e.value))).slice(0, 3),
    ["3m", "5m", "15m"], "üst çubukta 3m ve 5m en başta");
  const once = await s.calistir(() => replaySaati());
  for (const zd of ["5m", "3m"]) {
    await s.ogeyeTikla(`#zd-secici input[value="${zd}"]`);
    await s.bekleKosul((zd) => durum.zd === zd && durum.mumlar?.length > 0, { ad: `${zd} yüklendi` }, zd);
    const r = await s.calistir(() => {
      const m = durum.mumlar, sure = ZD[durum.zd];
      return { adim: m[1][0] - m[0][0], kapanis: m[durum.i][0] + sure, sonraki: durum.i + 1 < m.length ? m[durum.i + 1][0] + sure : null,
        replay: durum.replay };
    });
    t.esit([r.adim, r.replay], [zd === "5m" ? 300 : 180, true], `${zd}: dosyadan yüklendi, replay sürüyor`);
    t.dogru(r.kapanis <= once && once - r.kapanis < 600 && (r.sonraki === null || r.sonraki > once),
      `${zd}: replay saati korunur, yalnız o andan önce kapanmış mumlar açık (gelecek gizli)`);
  }
  // Bir mum ilerletince 3m'lik adım atılır.
  const i0 = await s.calistir(() => durum.i);
  await s.calistir(() => ilerle());
  t.esit(await s.calistir(() => durum.i), i0 + 1, "3m: bir mum ileri");
  t.esit(await s.calistir(() => YG_ZDLER.includes("3m") && YG_ZDLER.includes("5m")), true, "yan bölmenin dilim listesinde 3m ve 5m var");
  t.esit(await s.calistir(() => [bnAraliklar["3m"], bnAraliklar["5m"]]), ["3m", "5m"], "canlı mod Binance'in 3m/5m aralığını kullanır");

  // 2 yıldan eski replay anında 5m'ye geçiş: verinin başından GECMIS_MUM sonrasına, uyarıyla.
  const s2 = await ac(t, { [DEPO.konum]: replayKonumu({ zd: "1h" }) }); // 2024-01-10
  await s2.ogeyeTikla('#zd-secici input[value="5m"]');
  await s2.bekleKosul(() => durum.zd === "5m" && durum.mumlar?.length > 0, { ad: "eski anda 5m" });
  const e = await s2.calistir(() => ({ i: durum.i, replay: durum.replay }));
  e.uyari = (await bildirimler(s2)).join(" ");
  t.dogru(e.replay && e.i === 300, "eski anda 5m: replay verinin başından 300 mum sonra sürer");
  t.dogru(/verisi .* tarihinde başlıyor/.test(e.uyari), "eski anda 5m: verinin nerede başladığı söylenir");
};
