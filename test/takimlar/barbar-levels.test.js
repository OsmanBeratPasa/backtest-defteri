"use strict";

// Tur 46: Barbarians Key Levels göstergesi (js/gosterge/barbar-levels.js).
// Dönem sınırları, kaba kuvvetle birebir karşılaştırma, dilim kuralları, replay'de geleceği gizleme
// (Pazartesi ortasında MDay H/L dahil), menü ve yenilemede kalıcılık.
const { ac, veriBekle, DEPO, replayKonumu, yenile } = require("./_yardimci");

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: { parite: "BTCUSDT", zd: "15m", replay: false } });
  t.dogru(await s.calistir(() => typeof bklDonemBasi === "function" && !!gosterge.bul("barbar-levels")), "gösterge kayıtlı");
  t.esit(await s.calistir(() => gosterge.acik("barbar-levels")), false, "varsayılan kapalı");

  // ─── 1. Saf dönem sınır hesabı ─────────────────────────────────────────────
  const d = await s.calistir(() => {
    const utc = (y, a, g, sa = 0, dk = 0) => Date.UTC(y, a, g, sa, dk) / 1000;
    const iso = (x) => new Date(x * 1000).toISOString().slice(0, 16);
    const ikisi = (tur, t0) => {
      const bas = bklDonemBasi(tur, t0);
      return [iso(bas), iso(bklOncekiDonemBasi(tur, bas))];
    };
    return {
      d4h: ikisi("d4h", utc(2024, 6, 30, 13, 45)),
      gun: ikisi("gun", utc(2024, 6, 30, 23, 15)),
      haftaCarsamba: ikisi("hafta", utc(2024, 6, 31, 10, 0)),
      haftaPazar: ikisi("hafta", utc(2024, 7, 4, 22, 0)),
      ayOcak: ikisi("ay", utc(2024, 0, 15, 12, 0)),
      ceyrekQ1: ikisi("ceyrek", utc(2024, 1, 20, 8, 0)),
      yil: ikisi("yil", utc(2024, 6, 15, 0, 0)),
    };
  });
  t.esit(d.d4h, ["2024-07-30T12:00", "2024-07-30T08:00"], "4H dönem başı ve önceki");
  t.esit(d.gun, ["2024-07-30T00:00", "2024-07-29T00:00"], "Günlük dönem başı ve önceki");
  t.esit(d.haftaCarsamba, ["2024-07-29T00:00", "2024-07-22T00:00"], "Çarşamba → haftanın Pazartesisi");
  t.esit(d.haftaPazar, ["2024-07-29T00:00", "2024-07-22T00:00"], "Pazar → aynı haftanın Pazartesisi");
  t.esit(d.ayOcak, ["2024-01-01T00:00", "2023-12-01T00:00"], "Ocak ayı ve önceki yıl Aralık");
  t.esit(d.ceyrekQ1, ["2024-01-01T00:00", "2023-10-01T00:00"], "Q1 ve önceki yıl Q4");
  t.esit(d.yil, ["2024-01-01T00:00", "2023-01-01T00:00"], "Yıllık dönem başı ve önceki");

  // ─── 2. 15m'de kaba kuvvetle birebir karşılaştırma ──────────────────────────
  await veriBekle(s, "BTCUSDT", "15m");
  await s.calistir(() => {
    gosterge.acKapat("barbar-levels", true);
    diziyiGoster(durum.i - 300, durum.i);
  });
  await s.kare(4);

  const kaba = await s.calistir(() => {
    const m = durum.mumlar, son = durum.i, a = bklAyar();
    const list = bklHesap();
    const bul = (etiket) => list.find((x) => x.etiket === etiket)?.fiyat ?? null;

    // Kaba kuvvet: bir [t0, t1) aralığının açılış, high, low'u (yalnız 0..son)
    const aralik = (t0, t1) => {
      let open = null, H = -Infinity, L = Infinity, varMi = false;
      for (let j = 0; j <= son; j++) {
        const ts = m[j][0];
        if (ts >= t0 && ts < t1) {
          if (!varMi) { open = m[j][1]; varMi = true; }
          if (m[j][2] > H) H = m[j][2];
          if (m[j][3] < L) L = m[j][3];
        }
      }
      return varMi ? { open, H, L, EQ: (H + L) / 2 } : null;
    };

    const tSon = m[son][0];
    const gBas = bklDonemBasi("gun", tSon), ogBas = bklOncekiDonemBasi("gun", gBas);
    const hBas = bklDonemBasi("hafta", tSon), ohBas = bklOncekiDonemBasi("hafta", hBas);
    const aBas = bklDonemBasi("ay", tSon), oaBas = bklOncekiDonemBasi("ay", aBas);
    const yBas = bklDonemBasi("yil", tSon);

    const gunM = aralik(gBas, gBas + 86400), gunO = aralik(ogBas, gBas);
    const pztM = aralik(hBas, hBas + 86400);
    const haftaM = aralik(hBas, hBas + 7 * 86400), haftaO = aralik(ohBas, hBas);
    const ayM = aralik(aBas, Infinity), ayO = aralik(oaBas, aBas);
    const yilM = aralik(yBas, Infinity);

    return {
      varsayilanAcik: a,
      eslesen: [
        [bul("DO"), gunM?.open ?? null],
        [bul("PDH"), gunO?.H ?? null],
        [bul("PDL"), gunO?.L ?? null],
        [bul("PD EQ"), gunO?.EQ ?? null],
        [bul("MDay H"), pztM?.H ?? null],
        [bul("MDay L"), pztM?.L ?? null],
        [bul("MDay EQ"), pztM?.EQ ?? null],
        [bul("WO"), haftaM?.open ?? null],
        [bul("PWH"), haftaO?.H ?? null],
        [bul("PWL"), haftaO?.L ?? null],
        [bul("PW EQ"), haftaO?.EQ ?? null],
        [bul("MO"), ayM?.open ?? null],
        [bul("PMH"), ayO?.H ?? null],
        [bul("PML"), ayO?.L ?? null],
        [bul("YO"), yilM?.open ?? null],
      ],
      eksenSayi: bklEksenEtiketleri().length,
      ozet: gosterge.bul("barbar-levels").ozet(),
    };
  });
  for (const [gercek, beklenen] of kaba.eslesen) {
    t.dogru(gercek !== null && gercek === beklenen, `seviye kaba kuvvetle aynı (${gercek} === ${beklenen})`);
  }
  t.dogru(kaba.eksenSayi >= 6, `fiyat ekseni etiketleri var (${kaba.eksenSayi})`);
  t.esit(kaba.ozet, "D · Mon · W · M · Y", "grafik satırı özeti");
  await s.ekranGoruntusu(t.cikti("barbar-levels-15m.png"));

  // ─── 3. Dilim kuralları: 4h ve 1D ──────────────────────────────────────────
  await s.calistir(() => bklAyarYaz({ d4h: true }));
  const h15With4h = await s.calistir(() => bklHesap().some((x) => x.etiket === "4H O"));
  t.esit(h15With4h, true, "15m'de 4H O çizilir");

  await s.ogeyeTikla('#zd-secici input[value="4h"]');
  await veriBekle(s, "BTCUSDT", "4h");
  await s.kare(3);
  const h4 = await s.calistir(() => {
    const e = bklHesap().map((x) => x.etiket);
    return { d4hVar: e.includes("4H O"), doVar: e.includes("DO"), woVar: e.includes("WO") };
  });
  t.esit(h4, { d4hVar: false, doVar: true, woVar: true }, "4h'te 4H çizilmez, DO ve WO çizilir");

  await s.ogeyeTikla('#zd-secici input[value="1D"]');
  await veriBekle(s, "BTCUSDT", "1D");
  await s.kare(3);
  const h1d = await s.calistir(() => {
    const e = bklHesap().map((x) => x.etiket);
    return { doVar: e.includes("DO"), pdhVar: e.includes("PDH"), mdayVar: e.includes("MDay H"), woVar: e.includes("WO"), moVar: e.includes("MO"), yoVar: e.includes("YO") };
  });
  t.esit(h1d, { doVar: false, pdhVar: false, mdayVar: true, woVar: true, moVar: true, yoVar: true },
    "1D'de DO/PDH çizilmez; MDay, WO, MO, YO çizilir");
  await s.calistir(() => bklAyarYaz({ d4h: false }));

  // ─── 4. Geleceği gizleme (replay) testi ────────────────────────────────────
  // 08.01.2024 Pazartesi 12:00 UTC → Pazartesi günü yarıda, günün ikinci yarısı gelecekte.
  const pztOglen = Date.UTC(2024, 0, 8, 12, 0) / 1000;
  await s.calistir((k) => localStorage.setItem("backtest-replay-konum", JSON.stringify(k)), replayKonumu({ zd: "15m", saat: pztOglen }));
  await yenile(s);
  await s.bekleKosul(() => typeof durum !== "undefined" && !!durum.mumlar && durum.replay, { ad: "replay hazır", sure: 20000 });
  await s.calistir(() => {
    gosterge.acKapat("barbar-levels", true);
    bklAyarYaz({ pazartesiExt: true });
    diziyiGoster(durum.i - 120, durum.i + 20);
  });
  await s.kare(3);

  const replayKontrol = await s.calistir(() => {
    const once = bklHesap().map((x) => [x.etiket, x.fiyat, x.basIndeks]);
    // Kaba kuvvet: yalnız 0..durum.i aralığındaki Pazartesi mumlarından MDay H/L
    const pztBas = bklDonemBasi("hafta", durum.mumlar[durum.i][0]);
    let H = -Infinity, L = Infinity;
    for (let j = 0; j <= durum.i; j++) {
      if (durum.mumlar[j][0] >= pztBas && durum.mumlar[j][0] < pztBas + 86400) {
        H = Math.max(H, durum.mumlar[j][2]);
        L = Math.min(L, durum.mumlar[j][3]);
      }
    }
    // Gelecekteki mumları (durum.i + 1 ve sonrası, aynı Pazartesi dahil) uçuk fiyatlarla boz
    const yedek = [];
    for (let j = durum.i + 1; j < durum.mumlar.length; j++) {
      yedek.push([j, durum.mumlar[j][1], durum.mumlar[j][2], durum.mumlar[j][3], durum.mumlar[j][4]]);
      durum.mumlar[j][1] = 500000;
      durum.mumlar[j][2] = 999999;
      durum.mumlar[j][3] = 1;
      durum.mumlar[j][4] = 500000;
    }
    bklOnbellek.temizle();
    const sonra = bklHesap().map((x) => [x.etiket, x.fiyat, x.basIndeks]);
    for (const [j, o, h, l, c] of yedek) {
      durum.mumlar[j][1] = o; durum.mumlar[j][2] = h; durum.mumlar[j][3] = l; durum.mumlar[j][4] = c;
    }
    bklOnbellek.temizle();
    const mdayH = once.find((x) => x[0] === "MDay H")?.[1];
    const mdayL = once.find((x) => x[0] === "MDay L")?.[1];
    const ex1 = once.find((x) => x[0] === "MDay Ex1+")?.[1];
    return {
      once, sonra,
      mdayDogru: mdayH === H && mdayL === L && Math.abs(ex1 - (H + 0.5 * (H - L))) < 1e-6,
      gelecekBas: once.some((x) => x[2] > durum.i),
    };
  });
  t.esit(replayKontrol.sonra, replayKontrol.once, "replay'de gelecekteki mumlar değişse de seviyeler birebir aynı");
  t.dogru(replayKontrol.mdayDogru, "Pazartesi ortasında MDay H/L ve Ex1+ yalnız açılmış mumlardan hesaplanır");
  t.esit(replayKontrol.gelecekBas, false, "hiçbir seviye durum.i sonrasında başlamıyor");

  // ─── 5. Menü ve ayarların yenilemede kalıcılığı ────────────────────────────
  await s.ogeyeTikla("#gostergeler");
  await s.kare(2);
  const kutuSayisi = await s.calistir(() => document.querySelectorAll("[data-bkl]").length);
  t.esit(kutuSayisi, 11, "menüde 11 ayar kutusu var");
  await s.calistir(() => {
    const el = document.querySelector('[data-bkl="ceyrek"]');
    el.checked = true;
    el.dispatchEvent(new Event("change", { bubbles: true }));
    const el2 = document.querySelector('[data-bkl="seans"]');
    el2.checked = true;
    el2.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await s.kare(2);
  t.esit(await s.calistir(() => [ayar.barbarLevels.ceyrek, ayar.barbarLevels.seans]), [true, true], "ayarlar ayara yazıldı");

  await yenile(s);
  await s.bekleKosul(() => typeof durum !== "undefined" && !!durum.mumlar, { ad: "yenileme", sure: 20000 });
  await s.kare(3);
  const kalici = await s.calistir(() => [
    gosterge.acik("barbar-levels"),
    ayar.barbarLevels.ceyrek,
    ayar.barbarLevels.seans,
    ayar.barbarLevels.pazartesiExt,
    bklHesap().some((x) => x.etiket === "QO"),
  ]);
  t.esit(kalici, [true, true, true, true, true], "yenilemeden sonra gösterge, ayarlar ve QO kalıcı");

  t.esit(s.hatalar, [], "sayfada hata yok");
};
