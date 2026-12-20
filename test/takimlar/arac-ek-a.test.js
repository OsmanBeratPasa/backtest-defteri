"use strict";

// Tur 50: Yeni çizim araçları A (dirgen.js, gann.js, fib-ek.js).
//   Kayıt & menü  12 araç, kategoriler, bölümler, 20×20 özgün simgeler, dolu stilAlanlari.
//   Saf hesap     elle hesaplanmış örneklerle dirgen, Gann ve ek Fibonacci geometrileri + Türkçe ondalık.
//   Uçtan uca     her araç menüden seçilir, gerçek tıklamayla çizilir, parlak renkle piksel boyadığı doğrulanır,
//                 tıklanıp seçilir ve Delete ile silinir.
//   Kalıcılık     yenilemeden sonra çizimler ve boyanan pikseller korunur, tıklanıp seçilir.
//   Uzak koordinat tuvalin çok dışındaki koordinatlarda donma ve hata yok.
const { DEPO, replayKonumu, ac, yenile, yer, cizimListesi } = require("./_yardimci");

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });
  const i0 = await s.calistir(() => durum.i);

  const liste = () => cizimListesi(s);
  const hal = () => s.calistir(() => ({ arac: cizim.arac, secili: cizim.secili, yapim: !!cizim.yapim }));
  const temizle = () => s.calistir(() => { cizimListesiYaz([]); cizim.secili = null; cizimKaydet(); yenidenCiz(); });
  const yakin = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

  const magentaVar = (hedefX, hedefY) => s.calistir((hx, hy) => {
    const el = document.querySelector("#grafik"), r = el.getBoundingClientRect();
    const x = hx - r.left, yy = hy - r.top;
    return [...el.querySelectorAll("canvas")].some((cv) => {
      const b = cv.getBoundingClientRect();
      const px = x - (b.left - r.left), py = yy - (b.top - r.top);
      if (px < 0 || py < 0 || px >= b.width || py >= b.height) return false;
      const cx0 = Math.max(0, Math.round((px * cv.width) / b.width) - 4);
      const cy0 = Math.max(0, Math.round((py * cv.height) / b.height) - 4);
      const w = Math.min(9, cv.width - cx0), h = Math.min(9, cv.height - cy0);
      if (w <= 0 || h <= 0) return false;
      const d = cv.getContext("2d").getImageData(cx0, cy0, w, h).data;
      for (let k = 0; k < d.length; k += 4) {
        if (d[k] > 180 && d[k + 1] < 100 && d[k + 2] > 180 && d[k + 3] > 100) return true;
      }
      return false;
    });
  }, hedefX, hedefY);

  const ARAC_LISTESI = [
    ["dirgen", "cizgiler", "Dirgenler", [[-100, 0.7], [-82, 0.3], [-68, 0.65]]],
    ["schiff", "cizgiler", "Dirgenler", [[-100, 0.7], [-82, 0.3], [-68, 0.65]]],
    ["schiff-degis", "cizgiler", "Dirgenler", [[-100, 0.7], [-82, 0.3], [-68, 0.65]]],
    ["ic-dirgen", "cizgiler", "Dirgenler", [[-100, 0.7], [-82, 0.3], [-68, 0.65]]],
    ["gann-yelpaze", "cizgiler", "Gann", [[-95, 0.7], [-75, 0.5]]],
    ["gann-kutu", "cizgiler", "Gann", [[-95, 0.7], [-65, 0.3]]],
    ["fib-kanal", "fibonacci", "Diğer", [[-100, 0.7], [-75, 0.5], [-85, 0.4]]],
    ["fib-yelpaze", "fibonacci", "Diğer", [[-95, 0.7], [-70, 0.4]]],
    ["fib-yay", "fibonacci", "Diğer", [[-85, 0.6], [-72, 0.6]]],
    ["fib-daire", "fibonacci", "Diğer", [[-85, 0.5], [-72, 0.5]]],
    ["fib-kama", "fibonacci", "Diğer", [[-95, 0.6], [-75, 0.35], [-72, 0.7]]],
    ["fib-trend-zaman", "fibonacci", "Diğer", [[-100, 0.5], [-92, 0.4], [-82, 0.6]]],
  ];

  // ─── 1) Kayıt, simge, stilAlanlari ve menü bölümleri ───────────────────────
  t.esit(await s.calistir(() => eksikModuller()), [], "eksik modül yok");
  const kayitDurumu = await s.calistir((adlar) => adlar.map(([ad, kat, bolum]) => {
    const tur = cizim.turler[ad];
    const satir = document.querySelector(`#arac-menu-${kat} [data-arac="${ad}"]`);
    const svg = satir?.querySelector("svg");
    return {
      ad,
      varMi: !!tur,
      kat: tur?.kategori === kat,
      bolum: tur?.bolum === bolum,
      stilDolu: Array.isArray(tur?.stilAlanlari) && tur.stilAlanlari.length >= 3,
      ikon20: svg?.getAttribute("viewBox") === "0 0 20 20" && svg.children.length > 0,
      menude: !!satir,
    };
  }), ARAC_LISTESI);
  for (const k of kayitDurumu) {
    t.esit(k, { ad: k.ad, varMi: true, kat: true, bolum: true, stilDolu: true, ikon20: true, menude: true },
      `${k.ad}: kayıt, kategori, bölüm, 20×20 simge ve stilAlanlari eksiksiz`);
  }
  const bolumBasliklari = await s.calistir(() => ({
    cizgiler: [...document.querySelectorAll("#arac-menu-cizgiler .arac-menu-baslik")].map((e) => e.textContent),
    fibonacci: [...document.querySelectorAll("#arac-menu-fibonacci .arac-menu-baslik")].map((e) => e.textContent),
  }));
  t.dogru(bolumBasliklari.cizgiler.includes("Dirgenler") && bolumBasliklari.cizgiler.includes("Gann"),
    "Çizgi araçları menüsünde Dirgenler ve Gann bölümleri var");
  t.dogru(bolumBasliklari.fibonacci.includes("Diğer"), "Fibonacci menüsünde Diğer bölümü var");

  // ─── 2) Elle hesaplanmış saf işlev sınamaları ──────────────────────────────
  const hesap = await s.calistir(() => {
    const p0 = { x: 0, y: 0 }, p1 = { x: 100, y: 80 }, p2 = { x: 200, y: 40 };
    return {
      andrews: dirgenHesapla("dirgen", p0, p1, p2),
      schiff: dirgenHesapla("schiff", p0, p1, p2),
      schiffDegis: dirgenHesapla("schiff-degis", p0, p1, p2),
      icDirgen: dirgenHesapla("ic-dirgen", p0, p1, p2),
      gannYelpaze: gannYelpazeIsinlari(10, 20, 20, 10),
      gannKutu: gannKutuHesapla(0, 100, 100, 200),
      fibKanal: fibEkKanalHesapla({ x: 0, y: 100 }, { x: 100, y: 100 }, { x: 50, y: 200 }, [0, 0.5, 1, 1.618]),
      fibYelpaze: fibEkYelpazeHesapla(0, 100, 100, 0, [0, 0.5, 1]),
      fibYay: fibEkYayHesapla(100, 100, 200, 100, [0.5, 1, 1.618]),
      fibDaire: fibEkDaireHesapla(100, 100, 100, 150, [0.382, 0.618, 1]),
      fibKama: fibEkKamaHesapla({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 80 }, [0.5, 1]),
      fibTZ: fibEkTrendZamanHesapla(10, 20, 30, [0, 0.382, 0.618, 1, 1.618]),
      trOndalik: [fibEkOranYaz(0.236), fibEkOranYaz(0.5), fibEkOranYaz(1.618), gannOranYaz(0.382)],
    };
  });
  t.esit([hesap.andrews.o, hesap.andrews.orta, hesap.andrews.yon],
    [{ x: 0, y: 0 }, { x: 150, y: 60 }, { x: 150, y: 60 }], "elle: Andrews dirgeni kök ve orta çizgi");
  t.esit([hesap.schiff.o, hesap.schiff.yon], [{ x: 0, y: 40 }, { x: 150, y: 20 }], "elle: Schiff dirgeni kökü");
  t.esit([hesap.schiffDegis.o, hesap.schiffDegis.yon], [{ x: 50, y: 40 }, { x: 100, y: 20 }], "elle: Değiştirilmiş Schiff kökü");
  t.esit([hesap.icDirgen.u, hesap.icDirgen.orta, hesap.icDirgen.yon],
    [{ x: 50, y: 40 }, { x: 125, y: 40 }, { x: 125, y: 40 }], "elle: İç dirgen tabanı ve orta çizgisi");
  t.esit(hesap.gannYelpaze.length, 9, "Gann yelpazesi 9 açı (1/8 … 8/1)");
  t.esit([hesap.gannYelpaze[0].dx, hesap.gannYelpaze[0].dy, hesap.gannYelpaze[4].dx, hesap.gannYelpaze[4].dy, hesap.gannYelpaze[8].dx, hesap.gannYelpaze[8].dy],
    [80, -10, 10, -10, 10, -80], "elle: Gann yelpazesi 1/8, 1/1 ve 8/1 vektörleri");
  t.esit(hesap.gannKutu.yatay.map((s) => s.y), [100, 125, 138.2, 150, 161.8, 175, 200], "elle: Gann kutusu yatay oran fiyatları");
  t.esit(hesap.fibKanal.map((s) => s.a.y), [100, 150, 200, 261.8], "elle: Fibonacci kanalı ofsetleri");
  t.esit(hesap.fibYelpaze.fiyat.map((s) => [s.dx, s.dy]), [[100, 0], [100, -50], [100, -100]], "elle: Fibonacci hız direnç ışınları");
  t.esit(hesap.fibYay.yaylar.map((s) => s.yaricap), [50, 100, 161.8], "elle: Fibonacci yay yarıçapları");
  t.esit(hesap.fibDaire.daireler.map((s) => s.yaricap), [19.1, 30.9, 50], "elle: Fibonacci daire yarıçapları");
  t.esit(hesap.fibKama.yaylar.map((s) => s.yaricap), [50, 100], "elle: Fibonacci kaması yarıçapları");
  t.esit(hesap.fibTZ.map((s) => s.j), [30, 33.82, 36.18, 40, 46.18], "elle: Trend tabanlı Fibonacci zaman indeksleri");
  t.esit(hesap.trOndalik, ["0,236", "0,5", "1,618", "0,382"], "oran etiketleri Türkçe ondalıklı");

  // ─── 3) Her araç: menüden seç, gerçek tıklamayla çiz, piksel, seç, sil ──────
  const isabetNoktasiBul = (id) => s.calistir((id) => {
    const r = document.querySelector("#grafik").getBoundingClientRect();
    const c = cizimler().find((x) => x.id === id);
    const p = c.n.map((n) => ({ x: xHesapla(n.t), y: yHesapla(n.p) }));
    let px = p[0].x, py = p[0].y;
    if (["dirgen", "schiff", "schiff-degis", "ic-dirgen"].includes(c.tur)) {
      const g = dirgenHesapla(c.tur, p[0], p[1], p[2]);
      const kol = g.kollar[2];
      const boy = Math.hypot(kol.yon.x, kol.yon.y) || 1;
      px = kol.bas.x + (kol.yon.x / boy) * 60;
      py = kol.bas.y + (kol.yon.y / boy) * 60;
    } else if (c.tur === "gann-yelpaze") {
      const isin = gannYelpazeIsinlari(p[0].x, p[0].y, p[1].x, p[1].y)[4];
      px = isin.x0 + isin.dx * 0.5;
      py = isin.y0 + isin.dy * 0.5;
    } else if (c.tur === "gann-kutu") {
      px = (p[0].x + p[1].x) / 2;
      py = p[0].y;
    } else if (c.tur === "fib-kanal") {
      const s0 = fibEkKanalHesapla(p[0], p[1], p[2], [0])[0];
      px = (s0.a.x + s0.b.x) / 2;
      py = (s0.a.y + s0.b.y) / 2;
    } else if (c.tur === "fib-yelpaze") {
      const f1 = fibEkYelpazeHesapla(p[0].x, p[0].y, p[1].x, p[1].y, [1]).fiyat[0];
      px = f1.x0 + f1.dx * 0.5;
      py = f1.y0 + f1.dy * 0.5;
    } else if (c.tur === "fib-yay") {
      const g = fibEkYayHesapla(p[0].x, p[0].y, p[1].x, p[1].y, [1]);
      px = g.cx + g.r * Math.cos(g.aci);
      py = g.cy + g.r * Math.sin(g.aci);
    } else if (c.tur === "fib-daire") {
      const g = fibEkDaireHesapla(p[0].x, p[0].y, p[1].x, p[1].y, [1]);
      px = g.cx + g.r * Math.cos(g.aci);
      py = g.cy + g.r * Math.sin(g.aci);
    } else if (c.tur === "fib-kama") {
      const g = fibEkKamaHesapla(p[0], p[1], p[2], [1]);
      const ortaAci = (g.basAci + g.bitAci) / 2;
      px = g.cx + g.r * Math.cos(ortaAci);
      py = g.cy + g.r * Math.sin(ortaAci);
    } else if (c.tur === "fib-trend-zaman") {
      const j0 = zamandanDizi(c.n[0].t), j1 = zamandanDizi(c.n[1].t), j2 = zamandanDizi(c.n[2].t);
      const s1 = fibEkTrendZamanHesapla(j0, j1, j2, [1])[0];
      px = diziX(s1.j);
      py = 120;
    }
    return { x: Math.round(r.left + px), y: Math.round(r.top + py) };
  }, id);

  for (const [ad, kat, , koseler] of ARAC_LISTESI) {
    await s.ogeyeTikla(`#arac-menu-${kat} [data-arac="${ad}"]`);
    await s.kare(1);
    t.esit((await hal()).arac, ad, `${ad}: menüden seçildi`);
    const yerler = [];
    for (const [dj, oran] of koseler) {
      const y = await yer(s, i0 + dj, oran);
      yerler.push(y);
      await s.tikla(y.x, y.y);
      await s.kare(1);
    }
    await s.kare(2);
    const l = await liste(), c = l[l.length - 1];
    t.dogru(
      l.length === 1 && c.tur === ad && c.n.length === koseler.length &&
      c.n.every((n, k) => n.t === yerler[k].t && yakin(n.p, yerler[k].p)),
      `${ad}: ${koseler.length} gerçek tıkla çizildi, noktalar eşleşti`,
    );
    t.esit(await hal(), { arac: "imlec", secili: c.id, yapim: false }, `${ad}: bitince imlece dönüldü, çizim seçili`);
    t.esit(await s.calistir(() => [...cizimKapali]), [], `${ad}: çizimde hata yok`);
    t.dogru(await s.calistir(() => !!document.querySelector('#cizim-ayar [data-stil-alan="renk"]')), `${ad}: stil çubuğu açıldı`);

    await s.calistir((id) => {
      const x = cizimler().find((v) => v.id === id);
      x.stil = { ...x.stil, renk: "#ff00ff", kalinlik: 2, dolgu: "#ff00ff", dolguSaydamlik: 0 };
      cizim.secili = null;
      cizimKaydet();
      yenidenCiz();
    }, c.id);
    await s.kare(3);
    const hedef = await isabetNoktasiBul(c.id);
    t.dogru(await magentaVar(hedef.x, hedef.y), `${ad}: tuvalde bilinen noktada piksel boyandı`);
    await s.tikla(hedef.x, hedef.y);
    await s.kare(2);
    t.esit((await hal()).secili, c.id, `${ad}: üstüne tıklayınca seçildi`);
    await s.tus("Delete");
    await s.kare(2);
    t.esit([(await liste()).length, (await hal()).secili], [0, null], `${ad}: Delete ile silindi`);
  }

  // ─── 4) Yenilemeden sonra kalıcılık ────────────────────────────────────────
  const kaliciOrnekler = [
    ["dirgen", "cizgiler", [[-105, 0.72], [-88, 0.35], [-74, 0.68]]],
    ["gann-kutu", "cizgiler", [[-62, 0.7], [-36, 0.3]]],
    ["fib-daire", "fibonacci", [[-22, 0.5], [-12, 0.5]]],
  ];
  for (const [ad, kat, koseler] of kaliciOrnekler) {
    await s.ogeyeTikla(`#arac-menu-${kat} [data-arac="${ad}"]`);
    for (const [dj, oran] of koseler) {
      const y = await yer(s, i0 + dj, oran);
      await s.tikla(y.x, y.y);
      await s.kare(1);
    }
    await s.kare(2);
  }
  await s.calistir(() => {
    for (const c of cizimler()) c.stil = { ...c.stil, renk: "#ff00ff", kalinlik: 2, dolgu: "#ff00ff", dolguSaydamlik: 0 };
    cizim.secili = null;
    cizimKaydet();
    yenidenCiz();
  });
  const onceki = await liste();
  t.esit(onceki.map((c) => c.tur), ["dirgen", "gann-kutu", "fib-daire"], "kalıcılık öncesi 3 çizim oluştu");
  await yenile(s);
  t.esit(await liste(), onceki, "yenilemeden sonra 3 çizim depoda aynen kaldı");
  await s.kare(3);
  for (const c of onceki) {
    const hedef = await isabetNoktasiBul(c.id);
    t.dogru(await magentaVar(hedef.x, hedef.y), `${c.tur}: yenilemeden sonra piksel boyalı`);
    await s.tikla(hedef.x, hedef.y);
    await s.kare(2);
    t.esit((await hal()).secili, c.id, `${c.tur}: yenilemeden sonra tıklanınca seçildi`);
    await s.tus("Escape");
  }
  await temizle();

  // ─── 5) Tuvalin çok dışındaki koordinatlar (donma / hata yok) ──────────────
  const sure = await s.calistir(() => {
    const t0 = performance.now();
    const uzak = [
      { id: "u-dirgen", tur: "dirgen", n: [{ t: -1e7, p: 1e6 }, { t: 1e6, p: -1e6 }, { t: 2e7, p: 5e5 }] },
      { id: "u-gann-y", tur: "gann-yelpaze", n: [{ t: -1e7, p: -1e6 }, { t: 1e7, p: 1e6 }] },
      { id: "u-gann-k", tur: "gann-kutu", n: [{ t: -1e7, p: -1e6 }, { t: 1e7, p: 1e6 }] },
      { id: "u-fib-y", tur: "fib-yay", n: [{ t: -1e7, p: 1e6 }, { t: 1e7, p: -1e6 }] },
      { id: "u-fib-d", tur: "fib-daire", n: [{ t: -1e7, p: 1e6 }, { t: 1e7, p: -1e6 }] },
      { id: "u-fib-k", tur: "fib-kama", n: [{ t: -1e7, p: 1e6 }, { t: 1e7, p: 0 }, { t: 1e7, p: -1e6 }] },
    ];
    cizimler().push(...uzak);
    yenidenCiz();
    return performance.now() - t0;
  });
  await s.kare(3);
  t.dogru(sure < 500, `çok uzak koordinatlar hızlı çizildi (${Math.round(sure)} ms)`);
  t.esit(await s.calistir(() => [...cizimKapali]), [], "çok uzak koordinatlarda hiçbir çizim kapanmadı");
  await temizle();

  t.esit(s.hatalar, [], "sayfada hata yok");
};
module.exports.zamanAsimi = 240000;
