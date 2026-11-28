"use strict";

// js/hesap/olusan-mum.js: çoklu grafikte oluşan mum hesabı (omSonKapanan, omOlusan, omYanGorunum).
// Tarayıcısız (Node içinde) çalışır. Geleceği gizleme, elle örnekler, sınır durumları,
// gerçek BTCUSDT verisiyle eşitlik (15m→1h, 1h→4h, 4h→1D) ve 1 milyon mum hızını sınar.
const fs = require("node:fs");
const path = require("node:path");

const HACIM_TOLERANS = 1e-6;
const goreli = (a, b) => (a === b ? 0 : Math.abs(a - b) / Math.max(Math.abs(a), Math.abs(b)));

// Tekrarlanabilir tohumlu rastgele sayı (mulberry32).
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

// Kısa mum kurucuları: [t, a, y, d, k, h] ve 7 alanlı [t, a, y, d, k, h, alici].
const m6 = (t, a, y, d, k, h) => [t, a, y, d, k, h];
const m7 = (t, a, y, d, k, h, al) => [t, a, y, d, k, h, al];

module.exports = async (t) => {
  // ─── 1. Yükleme ve modül kaydı ─────────────────────────────────────────────
  // Tek başına (çekirdeksiz / DOM'suz) yüklenebilir.
  const yalin = t.betik("js/hesap/olusan-mum.js");
  t.esit(yalin.calistir(() => typeof omSonKapanan), "function", "çekirdeksiz yüklemede omSonKapanan tanımlı");
  t.esit(yalin.calistir(() => typeof omOlusan), "function", "çekirdeksiz yüklemede omOlusan tanımlı");
  t.esit(yalin.calistir(() => typeof omYanGorunum), "function", "çekirdeksiz yüklemede omYanGorunum tanımlı");

  // Çekirdekle yüklendiğinde kendini modül olarak kaydeder.
  const b = t.betik("test/takimlar/_sahte-dom.js", "ortak.js", "js/cekirdek.js", "veri.js", "js/hesap/olusan-mum.js");
  const omSonKapanan = b.calistir("omSonKapanan");
  const omOlusan = b.calistir("omOlusan");
  const omYanGorunum = b.calistir("omYanGorunum");

  t.esit(b.calistir(() => moduller.has("olusan-mum")), true, "modül kendini kaydeder");

  // ─── 2. omSonKapanan elle örnekler ve sınırlar ─────────────────────────────
  t.esit(omSonKapanan([], 900, 1800), -1, "omSonKapanan: boş dizide -1");
  t.esit(omSonKapanan(null, 900, 1800), -1, "omSonKapanan: null dizide -1");
  t.esit(omSonKapanan([m6(0, 10, 12, 9, 11, 5)], 0, 1000), -1, "omSonKapanan: zd <= 0 iken -1");
  t.esit(omSonKapanan([m6(0, 10, 12, 9, 11, 5)], NaN, 1000), -1, "omSonKapanan: zd NaN iken -1");
  t.esit(omSonKapanan([m6(0, 10, 12, 9, 11, 5)], 900, NaN), -1, "omSonKapanan: saat NaN iken -1");

  const tek = [m6(1000, 10, 12, 9, 11, 5)];
  t.esit(omSonKapanan(tek, 900, 1000), -1, "omSonKapanan: tek mum açılış anında henüz kapanmamış (-1)");
  t.esit(omSonKapanan(tek, 900, 1899), -1, "omSonKapanan: tek mum kapanıştan 1 sn önce (-1)");
  t.esit(omSonKapanan(tek, 900, 1900), 0, "omSonKapanan: tek mum tam kapanış anında (0)");
  t.esit(omSonKapanan(tek, 900, 5000), 0, "omSonKapanan: tek mum kapanıştan sonra (0)");

  // Boşluklu dizi: 0, 900, 1800, 7200, 8100 (15m)
  const bosluklu = [0, 900, 1800, 7200, 8100].map((z, k) => m6(z, 100 + k, 110 + k, 90 + k, 105 + k, k + 1));
  t.esit(omSonKapanan(bosluklu, 900, -1), -1, "omSonKapanan: veri öncesi -1");
  t.esit(omSonKapanan(bosluklu, 900, 899), -1, "omSonKapanan: ilk mum kapanmadan önce -1");
  t.esit(omSonKapanan(bosluklu, 900, 900), 0, "omSonKapanan: ilk mum tam kapanışında 0");
  t.esit(omSonKapanan(bosluklu, 900, 2700), 2, "omSonKapanan: boşluk öncesindeki son mumun kapanışında 2");
  t.esit(omSonKapanan(bosluklu, 900, 5000), 2, "omSonKapanan: boşluğun ortasında yine 2");
  t.esit(omSonKapanan(bosluklu, 900, 8099), 2, "omSonKapanan: boşluk sonrası mum kapanmadan 1 sn önce yine 2");
  t.esit(omSonKapanan(bosluklu, 900, 8100), 3, "omSonKapanan: boşluk sonrası mum tam kapanışında 3");
  t.esit(omSonKapanan(bosluklu, 900, 9000), 4, "omSonKapanan: son mumun kapanışında 4");
  t.esit(omSonKapanan(bosluklu, 900, 99999), 4, "omSonKapanan: son mumun çok sonrasında 4");
  t.esit(omSonKapanan(bosluklu, 900, Infinity), 4, "omSonKapanan: Infinity saatte son indeks");

  // ─── 3. omOlusan elle örnekler ve sınırlar ─────────────────────────────────
  // 00:00–01:00 UTC saatini oluşturan dört 15m mumu (t = 0, 900, 1800, 2700).
  const saat0 = [
    m7(0, 100, 105, 98, 102, 10, 6),
    m7(900, 102, 108, 101, 106, 20, 12),
    m7(1800, 106, 107, 95, 97, 30, 10),
    m7(2700, 97, 104, 96, 103, 40, 25),
    m7(3600, 103, 120, 90, 115, 99, 50), // sonraki saat
  ];
  t.esit(omOlusan(saat0, 900, 3600, 0), null, "omOlusan: tam açılış anı bir önceki boş saate düşer → null");
  t.esit(omOlusan(saat0, 900, 3600, 450), null, "omOlusan: ilk 15m kapanmadan önce → null");
  t.esit(omOlusan(saat0, 900, 3600, 900), [0, 100, 105, 98, 102, 10, 6], "omOlusan: 1. çeyrek kapanışında 1 mumluk oluşan mum");
  t.esit(omOlusan(saat0, 900, 3600, 1200), [0, 100, 105, 98, 102, 10, 6], "omOlusan: ara saniyede kapanmamış 2. mum alınmaz");
  t.esit(omOlusan(saat0, 900, 3600, 1800), [0, 100, 108, 98, 106, 30, 18], "omOlusan: 2. çeyrekte ilk iki 15m birleşir");
  t.esit(omOlusan(saat0, 900, 3600, 2700), [0, 100, 108, 95, 97, 60, 28], "omOlusan: 3. çeyrekte yeni düşük (95)");
  t.esit(omOlusan(saat0, 900, 3600, 3599), [0, 100, 108, 95, 97, 60, 28], "omOlusan: saat kapanışından 1 sn önce 4. çeyrek henüz yok");
  t.esit(omOlusan(saat0, 900, 3600, 3600), [0, 100, 108, 95, 103, 100, 53], "omOlusan: saat kapanışında 4 mumun tamamı birleşir");
  t.esit(omOlusan(saat0, 900, 3600, 4500), [3600, 103, 120, 90, 115, 99, 50], "omOlusan: yeni saatte açılış 3600");

  // 6 alanlı ve karışık (biri 6 biri 7 alanlı) dizide alıcı hacmi davranışı.
  const altiAlan = saat0.map(([t0, a, y, d, k, h]) => m6(t0, a, y, d, k, h));
  t.esit(omOlusan(altiAlan, 900, 3600, 1800), [0, 100, 108, 98, 106, 30], "omOlusan: 6 alanlı mumlardan 6 alanlı sonuç");
  const karisik = [saat0[0], altiAlan[1], saat0[2]];
  t.esit(omOlusan(karisik, 900, 3600, 2700), [0, 100, 108, 95, 97, 60], "omOlusan: bir parçada alıcı hacmi yoksa 6 alanlı sonuç");

  // Hacimsiz mum: başta h = 0 yer tutucu mum varsa OHLC hacimli mumlardan kurulur.
  const hacimsizBas = [
    m7(0, 500, 500, 500, 500, 0, 0),
    m7(900, 100, 110, 95, 105, 12, 7),
    m7(1800, 105, 105, 105, 105, 0, 0),
    m7(2700, 105, 112, 104, 108, 8, 3),
  ];
  t.esit(omOlusan(hacimsizBas, 900, 3600, 3600), [0, 100, 112, 95, 108, 20, 10], "omOlusan: hacimli mum varken h=0 yer tutucular OHLC'yi bozmaz");
  const hepsiHacimsiz = [
    m7(0, 100, 102, 99, 101, 0, 0),
    m7(900, 101, 103, 98, 100, 0, 0),
  ];
  t.esit(omOlusan(hepsiHacimsiz, 900, 3600, 1800), [0, 100, 103, 98, 100, 0, 0], "omOlusan: hepsi hacimsizse tüm parçalarla OHLC kurulur");

  // Kısmi pencere (ilk parça b'den sonra başlıyor: 4h→1D, 04:00 UTC başlangıcı) → zaman damgası yine b (0).
  const kismi = [m6(14400, 200, 220, 190, 210, 15), m6(28800, 210, 230, 205, 225, 25)];
  t.esit(omOlusan(kismi, 14400, 86400, 43200), [0, 200, 230, 190, 225, 40], "omOlusan: kova ortasından başlayan veride zaman damgası b'dir");

  // Yan dilim <= ana dilim veya geçersiz girdiler → null.
  t.esit(omOlusan(saat0, 900, 900, 1800), null, "omOlusan: yanZd === anaZd iken null");
  t.esit(omOlusan(saat0, 3600, 900, 1800), null, "omOlusan: yanZd < anaZd iken null");
  t.esit(omOlusan([], 900, 3600, 1800), null, "omOlusan: boş ana dizi → null");
  t.esit(omOlusan(null, 900, 3600, 1800), null, "omOlusan: null ana dizi → null");
  t.esit(omOlusan(saat0, 900, 3600, Infinity), null, "omOlusan: saat Infinity → null");
  t.esit(omOlusan(saat0, 900, 3600, 9000), null, "omOlusan: aralıkta ana mum yoksa → null");

  // ─── 4. omYanGorunum elle örnekler ve sınırlar ─────────────────────────────
  const yan1h = [
    m7(0, 100, 108, 95, 103, 100, 53),
    m7(3600, 103, 120, 90, 115, 99, 50),
  ];
  // İlk mum kapanmadan önce (saat 1800): son = -1, olusan var, eksik = true.
  t.esit(omYanGorunum(saat0, 900, yan1h, 3600, 1800), {
    son: -1,
    olusan: [0, 100, 108, 98, 106, 30, 18],
    eksik: true,
  }, "omYanGorunum: ilk yan mum kapanmadan önce son = -1, olusan var, eksik = true");

  // İlk mum tam kapanışında (saat 3600): yan[0] kapanmış olduğu için olusan = null, eksik = false.
  t.esit(omYanGorunum(saat0, 900, yan1h, 3600, 3600), {
    son: 0,
    olusan: null,
    eksik: false,
  }, "omYanGorunum: tam dilim sınırında yan mum mevcutsa olusan = null");

  // Yan dizide kapanmış mum eksikse (sadece [0] var, [3600] yok) saat 7200'de ana'dan kurulur.
  t.esit(omYanGorunum(saat0, 900, [yan1h[0]], 3600, 7200), {
    son: 0,
    olusan: [3600, 103, 120, 90, 115, 99, 50],
    eksik: false,
  }, "omYanGorunum: yan mum yoksa ama ana mumlar varsa olusan döner, eksik = false");

  // yanZd <= anaZd durumunda olusan hep null.
  t.esit(omYanGorunum(yan1h, 3600, saat0, 900, 1800), {
    son: 1,
    olusan: null,
    eksik: false,
  }, "omYanGorunum: yanZd < anaZd iken olusan = null");
  t.esit(omYanGorunum(saat0, 900, saat0, 900, 1800), {
    son: 1,
    olusan: null,
    eksik: false,
  }, "omYanGorunum: yanZd === anaZd iken olusan = null");

  // Boş yan dizi ve boş ana dizi durumları.
  t.esit(omYanGorunum(saat0, 900, [], 3600, 1800), {
    son: -1,
    olusan: [0, 100, 108, 98, 106, 30, 18],
    eksik: true,
  }, "omYanGorunum: boş yan dizide son = -1, eksik = true (olusan yine kurulur)");
  t.esit(omYanGorunum([], 900, [], 3600, 1800), {
    son: -1,
    olusan: null,
    eksik: true,
  }, "omYanGorunum: ikisi de boşsa { son: -1, olusan: null, eksik: true }");

  // Saat veri dışındayken eksik kontrolü:
  // son = 1 (yan[1] t=3600, kapanış=7200). saat = 7200 + 3600 = 10800 (boşluk === yanZd) → eksik: false.
  t.esit(omYanGorunum(saat0, 900, yan1h, 3600, 10800), {
    son: 1,
    olusan: null,
    eksik: false,
  }, "omYanGorunum: son kapanıştan tam yanZd sonrası henüz eksik sayılmaz");
  // saat = 10801 (boşluk > yanZd) ve olusan = null → eksik: true.
  t.esit(omYanGorunum(saat0, 900, yan1h, 3600, 10801), {
    son: 1,
    olusan: null,
    eksik: true,
  }, "omYanGorunum: son kapanıştan yanZd'den uzun boşluk ve olusan null → eksik = true");
  // saat veri başlangıcından önce → son: -1, eksik: true.
  t.esit(omYanGorunum(saat0, 900, yan1h, 3600, -500), {
    son: -1,
    olusan: null,
    eksik: true,
  }, "omYanGorunum: saat verinin öncesinde → eksik = true");
  // Küçük yan dilim (yanZd < anaZd) ve yan veri erken biterse de eksik = true.
  t.esit(omYanGorunum(yan1h, 3600, saat0, 900, 5401), {
    son: 4,
    olusan: null,
    eksik: true,
  }, "omYanGorunum: yanZd < anaZd iken yan veri erken biterse eksik = true");

  // Girdi dizilerini değiştirmez.
  const kopyaOnce = JSON.stringify([saat0, yan1h]);
  omYanGorunum(saat0, 900, yan1h, 3600, 1800);
  omYanGorunum(saat0, 900, yan1h, 3600, 4500);
  t.esit(JSON.stringify([saat0, yan1h]), kopyaOnce, "omYanGorunum girdi dizilerini değiştirmez");

  // ─── 5. Sızıntı yok (geleceği gizleme) ─────────────────────────────────────
  {
    const r = rastgele(42);
    const taban = 1700000000 - (1700000000 % 14400);
    // 160 adet 15m mumu (= 40 adet 1h = 10 adet 4h).
    const ana15 = [];
    let fiyat = 30000;
    for (let i = 0; i < 160; i++) {
      const t0 = taban + i * 900;
      const a = fiyat;
      const k = Math.round((a + (r() - 0.5) * 120) * 100) / 100;
      const y = Math.round((Math.max(a, k) + r() * 60) * 100) / 100;
      const d = Math.round((Math.min(a, k) - r() * 60) * 100) / 100;
      const h = Math.round(r() * 50 * 1000) / 1000;
      const al = Math.round(h * r() * 1000) / 1000;
      ana15.push([t0, a, y, d, k, h, al]);
      fiyat = k;
    }
    const toplaDilim = (kaynak, adet) => {
      const out = [];
      for (let i = 0; i + adet <= kaynak.length; i += adet) {
        const p = kaynak.slice(i, i + adet);
        let y = -Infinity, d = Infinity, h = 0, al = 0;
        for (const m of p) {
          if (m[2] > y) y = m[2];
          if (m[3] < d) d = m[3];
          h += m[5]; al += m[6];
        }
        out.push([p[0][0], p[0][1], y, d, p[p.length - 1][4], h, al]);
      }
      return out;
    };
    const yan1 = toplaDilim(ana15, 4);
    const yan4 = toplaDilim(ana15, 16);

    const senaryolar = [
      ["15m→1h", ana15, 900, yan1, 3600],
      ["15m→4h", ana15, 900, yan4, 14400],
      ["4h→15m", yan4, 14400, ana15, 900],
    ];
    let sizintiFark = 0;
    for (const [, anaD, anaZ, yanD, yanZ] of senaryolar) {
      const bas = anaD[0][0];
      const bit = anaD[anaD.length - 1][0] + anaZ;
      for (let k = 0; k < 40; k++) {
        const saat = bas + Math.floor(r() * (bit - bas + 1800)) - 900;
        const beklenen = omYanGorunum(anaD, anaZ, yanD, yanZ, saat);
        // saatten sonra kapanan bütün mumların fiyatları ve hacimleri rastgele bozulur.
        const boz = (dizi, zd) => dizi.map((m) =>
          m[0] + zd > saat
            ? [m[0], 9e7 + r() * 1e6, 9.9e7, 0.001, 123.45, 9e9, 4e9]
            : m
        );
        const kirp = (dizi, zd) => dizi.filter((m) => m[0] + zd <= saat);
        const bozulmus = omYanGorunum(boz(anaD, anaZ), anaZ, boz(yanD, yanZ), yanZ, saat);
        const kirpilmis = omYanGorunum(kirp(anaD, anaZ), anaZ, kirp(yanD, yanZ), yanZ, saat);
        if (JSON.stringify(bozulmus) !== JSON.stringify(beklenen) ||
            JSON.stringify(kirpilmis) !== JSON.stringify(beklenen)) {
          sizintiFark++;
        }
      }
    }
    t.esit(sizintiFark, 0, "sızıntı yok: saatten sonra kapanan ana/yan mumlar bozulunca veya silinince 120 noktada çıktı birebir aynı");
  }

  // ─── 6. Gerçek veriyle eşitlik (BTCUSDT 15m→1h, 1h→4h, 4h→1D) ───────────────
  const veriAdlari = ["BTCUSDT_15m", "BTCUSDT_1h", "BTCUSDT_4h", "BTCUSDT_1D"];
  const veriYolu = (ad) => path.join(t.kok, "veri", ad + ".js");
  if (!veriAdlari.every((ad) => fs.existsSync(veriYolu(ad)))) {
    t.dogru(false, "veri/BTCUSDT_{15m,1h,4h,1D}.js dosyaları gerekli");
  } else {
    b.ata("atob", atob);
    for (const ad of veriAdlari) {
      b.calistir(fs.readFileSync(veriYolu(ad), "utf8"));
    }
    const m15 = b.calistir('VERI["BTCUSDT_15m"]');
    const m1h = b.calistir('VERI["BTCUSDT_1h"]');
    const m4h = b.calistir('VERI["BTCUSDT_4h"]');
    const m1D = b.calistir('VERI["BTCUSDT_1D"]');

    const r = rastgele(20261129);
    const ciftler = [
      ["15m→1h", m15, 900, m1h, 3600],
      ["1h→4h", m1h, 3600, m4h, 14400],
      ["4h→1D", m4h, 14400, m1D, 86400],
    ];

    for (const [ad, ana, anaZd, yan, yanZd] of ciftler) {
      let ohlcFark = 0;
      let hacimFark = 0;
      let gorunumFark = 0;
      let enBuyukHacimHata = 0;
      for (let k = 0; k < 500; k++) {
        const idx = Math.floor(r() * yan.length);
        const gercek = yan[idx];
        const kapanis = gercek[0] + yanZd;

        const kurulan = omOlusan(ana, anaZd, yanZd, kapanis);
        if (!kurulan ||
            kurulan[0] !== gercek[0] ||
            kurulan[1] !== gercek[1] ||
            kurulan[2] !== gercek[2] ||
            kurulan[3] !== gercek[3] ||
            kurulan[4] !== gercek[4]) {
          ohlcFark++;
        }
        const hHata = kurulan ? goreli(kurulan[5], gercek[5]) : Infinity;
        const aHata = kurulan && gercek.length >= 7 ? goreli(kurulan[6], gercek[6]) : 0;
        enBuyukHacimHata = Math.max(enBuyukHacimHata, hHata, aHata);
        if (hHata > HACIM_TOLERANS || aHata > HACIM_TOLERANS) {
          hacimFark++;
        }

        const g = omYanGorunum(ana, anaZd, yan, yanZd, kapanis);
        if (g.son !== idx || g.olusan !== null || g.eksik !== false) {
          gorunumFark++;
        }
      }
      t.esit(ohlcFark, 0, `gerçek veri ${ad} (500 rastgele kapanış): t, açılış, yüksek, düşük, kapanış birebir aynı`);
      t.esit(hacimFark, 0, `gerçek veri ${ad} (500 rastgele kapanış): hacim ve alıcı hacmi <= ${HACIM_TOLERANS} (en büyük ${enBuyukHacimHata.toExponential(1)})`);
      t.esit(gorunumFark, 0, `gerçek veri ${ad} (500 rastgele kapanış): omYanGorunum son=idx, olusan=null, eksik=false`);
    }

    // Bilinen köşe noktaları (hacimsiz ilk mumlar ve ilk gün 04:00 başlangıcı).
    const ornek15_71 = omOlusan(m15, 900, 3600, m1h[71][0] + 3600);
    t.esit(ornek15_71.slice(0, 5), m1h[71].slice(0, 5), "gerçek veri köşe noktası: BTCUSDT 15m→1h [71] (hacimsiz ilk 15m)");
    const ornek4h_12256 = omOlusan(m1h, 3600, 14400, m4h[12256][0] + 14400);
    t.esit(ornek4h_12256.slice(0, 5), m4h[12256].slice(0, 5), "gerçek veri köşe noktası: BTCUSDT 1h→4h [12256] (bakım boşluğu + hacimsiz)");
    const ornek1D_0 = omOlusan(m4h, 14400, 86400, m1D[0][0] + 86400);
    t.esit(ornek1D_0.slice(0, 5), m1D[0].slice(0, 5), "gerçek veri köşe noktası: BTCUSDT 4h→1D [0] (04:00 başlangıç)");

    // Gerçek veride ara noktalarda gelecek sızıntısı yok ve değişmezler tutuyor.
    let araHata = 0;
    for (let k = 0; k < 50; k++) {
      const idx = 1 + Math.floor(r() * (m4h.length - 2));
      const m = m4h[idx];
      const saat = m[0] + 900 * (1 + Math.floor(r() * 15)); // 4h mumunun içinde 15m kapanışı
      const g = omYanGorunum(m15, 900, m4h, 14400, saat);
      if (g.son !== idx - 1 || g.eksik !== false || !g.olusan || g.olusan[0] !== m[0]) araHata++;
      if (g.olusan && (g.olusan[2] > m[2] || g.olusan[3] < m[3] || g.olusan[5] > m[5] * (1 + HACIM_TOLERANS))) araHata++;
      // Sonraki mumlar kesilince de sonuç aynı.
      const anaSon = omSonKapanan(m15, 900, saat);
      const yanSon = omSonKapanan(m4h, 14400, saat);
      const kesik = omYanGorunum(m15.slice(0, anaSon + 1), 900, m4h.slice(0, yanSon + 1), 14400, saat);
      if (JSON.stringify(kesik) !== JSON.stringify(g)) araHata++;
    }
    t.esit(araHata, 0, "gerçek veri 15m→4h (50 ara nokta): oluşan mum sınırları ve gelecek kesmeye karşı değişmezlik");
  }

  // ─── 7. Hız: 1 milyon mumda < 1 ms ─────────────────────────────────────────
  {
    const N = 1_000_000;
    const dev = new Array(N);
    for (let i = 0; i < N; i++) {
      dev[i] = [i * 900, 100, 105, 95, 102, 10];
    }
    const r = rastgele(999);
    const sorgular = [];
    for (let k = 0; k < 200; k++) {
      sorgular.push(Math.floor(r() * (N + 100)) * 900);
    }
    // JIT ısınması
    let toplam = 0;
    for (let k = 0; k < sorgular.length; k++) toplam += omSonKapanan(dev, 900, sorgular[k]);

    const t0 = performance.now();
    for (let tur = 0; tur < 5; tur++) {
      for (let k = 0; k < sorgular.length; k++) {
        toplam += omSonKapanan(dev, 900, sorgular[k]);
      }
    }
    const sureMs = (performance.now() - t0) / (5 * sorgular.length);
    t.dogru(Number.isFinite(toplam) && sureMs < 1, `1 milyon mumda omSonKapanan < 1 ms (ortalama ${sureMs.toFixed(4)} ms)`);
    t.bilgi(`1 milyon mumda omSonKapanan: ${sureMs.toFixed(4)} ms / çağrı`);
  }

  t.esit(b.calistir(() => hatalar.length), 0, "hata kaydı boş");
};
