"use strict";

// Trend çizgisi, Işın ve Uzatılmış çizgi araçları:
// araç çubuğu sırası ve simge, "T" kısayolu (çakışmasız), elle hesaplanmış uzaklık ve kenar kırpma,
// iki tık ve sürükle-bırak oluşturma, uç taşıma, gövde taşıma, ışın ve uzatılmış çizginin kenara uzadığı
// (isabet + tuval pikseli), silme yolları, yenilemede kalıcılık, zaman dilimi değişince aynı yerde durma.
const { DEPO, replayKonumu, ac, yenile, veriBekle, yer, nokta, fiyat, zamanIndeksi, cizimListesi } = require("./_yardimci");

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });
  const i0 = await s.calistir(() => durum.i);
  const g = await s.kutu("#grafik");

  const liste = () => cizimListesi(s);
  const bul = async (id) => (await liste()).find((c) => c.id === id);
  const hal = () => s.calistir(() => {
    const h = grafik.options().handleScroll;
    return {
      arac: cizim.arac,
      secili: cizim.secili,
      yapim: !!cizim.yapim,
      surukle: !!cizim.surukle,
      kaydirma: typeof h === "object" ? h.pressedMouseMove : h,
      imlec: document.querySelector("#grafik").style.cursor,
    };
  });
  const yakin = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
  const noktaEsit = (n, b) => !!n && n.t === b.t && yakin(n.p, b.p);
  const noktalarEsit = (n, b) => n.length === b.length && n.every((x, k) => noktaEsit(x, b[k]));
  const noktaYeri = async (n) => nokta(s, await zamanIndeksi(s, n.t), n.p);
  const cubuk = () => s.calistir(() => {
    const el = document.querySelector("#cizim-ayar");
    if (!document.querySelector("#satir").classList.contains("secili")) return null;
    return {
      ad: el.querySelector(".cubuk-ad")?.textContent.trim(),
      renk: !!el.querySelector('[data-stil-alan="renk"]'),
      kalinlik: !!el.querySelector('[data-stil-alan="kalinlik"]'),
      cizgi: !!el.querySelector('[data-stil-alan="cizgi"]'),
    };
  });

  // ─── Araç çubuğu, sıra, simgeler, kısayol ve varsayılan stil ──────────────
  const aracSirasi = await s.calistir(() => [...document.querySelectorAll("#arac-menu-cizgiler [data-arac]")].map((b) => ({
    ad: b.dataset.arac,
    ipucu: b.querySelector(".arac-satir-ad")?.textContent,
    tus: b.querySelector(".arac-satir-tus")?.textContent ?? null,
    viewBox: b.querySelector("svg")?.getAttribute("viewBox"),
  })));
  t.dogru(aracSirasi.some((x) => x.ad === "yatay"), "yatay çizgi Çizgi araçları menüsünde");
  t.esit([aracSirasi[0], aracSirasi[1], aracSirasi[3]], [
    { ad: "trend", ipucu: "Trend çizgisi", tus: "T", viewBox: "0 0 20 20" },
    { ad: "isin", ipucu: "Işın", tus: null, viewBox: "0 0 20 20" },
    { ad: "uzatilmis", ipucu: "Uzatılmış çizgi", tus: null, viewBox: "0 0 20 20" },
  ], "Çizgi araçları menüsü trend, ışın ile başlar, uzatılmış çizgi bilgi çizgisinden sonra; simgeler 20x20 ve tuşlar doğru");

  const tSayisi = await s.calistir(() => Object.values(cizim.turler).filter((x) => x.tus?.toUpperCase() === "T").length);
  t.esit(tSayisi, 1, "T kısayolu tek araçta (çakışma yok)");
  t.dogru(await s.calistir(() => [...document.querySelectorAll("#kisayollar > div")].some((d) =>
    d.querySelector("kbd").textContent === "T" && d.querySelector("span").textContent === "Trend çizgisi")),
    "yardımdaki kısayol listesinde T: Trend çizgisi var");

  t.esit(await s.calistir(() => {
    const beklenen = masaRengi("cizim");
    return ["trend", "isin", "uzatilmis"].map((tur) => cizimStili({ tur }).renk === beklenen);
  }), [true, true, true], "varsayılan renk var(--m-cizim) ile çözülür");

  await s.tus("t");
  t.esit((await hal()).arac, "trend", "t tuşu trend aracını seçer");
  await s.tus("Escape");
  await s.tus("T");
  t.esit((await hal()).arac, "trend", "T tuşu trend aracını seçer");
  await s.tus("Escape");
  await s.tus("t", { alt: true });
  t.esit((await hal()).arac, "imlec", "Alt+T aracı seçmez");

  // ─── Elle hesaplanmış uzaklık ve kenar kırpma kontrolleri ──────────────────
  // 3-4-5 üçgeni: A=(100,100), B=(140,130), dx=40, dy=30, boy=50, birim=(0.8,0.6), normal=(-0.6,0.8).
  const geo = await s.calistir(() => ({
    ortaParca: trendUzaklik(117, 119, 100, 100, 140, 130, "parca"),
    ortaIsin: trendUzaklik(117, 119, 100, 100, 140, 130, "isin"),
    ortaUzat: trendUzaklik(117, 119, 100, 100, 140, 130, "uzatilmis"),
    ileriParca: trendUzaklik(217, 194, 100, 100, 140, 130, "parca"),
    ileriIsin: trendUzaklik(217, 194, 100, 100, 140, 130, "isin"),
    ileriUzat: trendUzaklik(217, 194, 100, 100, 140, 130, "uzatilmis"),
    geriParca: trendUzaklik(17, 44, 100, 100, 140, 130, "parca"),
    geriIsin: trendUzaklik(17, 44, 100, 100, 140, 130, "isin"),
    geriUzat: trendUzaklik(17, 44, 100, 100, 140, 130, "uzatilmis"),
    cakisan: trendUzaklik(103, 104, 100, 100, 100, 100, "isin"),
    kYatayIsin: trendKenarKesim(100, 200, 200, 200, 800, 600, "isin"),
    kSolaIsin: trendKenarKesim(300, 200, 200, 200, 800, 600, "isin"),
    kUzatilmis: trendKenarKesim(200, 200, 400, 300, 800, 600, "uzatilmis"),
    kDisGiren: trendKenarKesim(-100, 100, 100, 200, 800, 600, "isin"),
    kDisKacan: trendKenarKesim(-100, 100, -200, 100, 800, 600, "isin"),
    kParca: trendKenarKesim(100, 100, 200, 150, 800, 600, "parca"),
  }));
  t.yakin(geo.ortaParca, 5, 1e-9, "elle örnek: parça orta noktaya uzaklık = 5");
  t.yakin(geo.ortaIsin, 5, 1e-9, "elle örnek: ışın orta noktaya uzaklık = 5");
  t.yakin(geo.ortaUzat, 5, 1e-9, "elle örnek: uzatılmış orta noktaya uzaklık = 5");
  t.yakin(geo.ileriParca, Math.hypot(77, 64), 1e-9, "elle örnek: parçada ileri uzantı uca ölçülür");
  t.yakin(geo.ileriIsin, 5, 1e-9, "elle örnek: ışında ileri uzantı doğruya uzaklık = 5");
  t.yakin(geo.ileriUzat, 5, 1e-9, "elle örnek: uzatılmışta ileri uzantı doğruya uzaklık = 5");
  t.yakin(geo.geriParca, Math.hypot(83, 56), 1e-9, "elle örnek: parçada geri uzantı ilk uca ölçülür");
  t.yakin(geo.geriIsin, Math.hypot(83, 56), 1e-9, "elle örnek: ışında geri uzantı ilk uca ölçülür");
  t.yakin(geo.geriUzat, 5, 1e-9, "elle örnek: uzatılmışta geri uzantı doğruya uzaklık = 5");
  t.yakin(geo.cakisan, 5, 1e-9, "elle örnek: çakışan iki noktada uzaklık noktaya = 5");
  t.esit(geo.kYatayIsin, { ax: 100, ay: 200, bx: 800, by: 200 }, "elle kırpma: yatay ışın sağ kenara gider");
  t.esit(geo.kSolaIsin, { ax: 300, ay: 200, bx: 0, by: 200 }, "elle kırpma: sola bakan ışın sol kenara gider");
  t.esit(geo.kUzatilmis, { ax: 0, ay: 100, bx: 800, by: 500 }, "elle kırpma: uzatılmış çizgi sol ve sağ kenara gider");
  t.esit(geo.kDisGiren, { ax: 0, ay: 150, bx: 800, by: 550 }, "elle kırpma: dışarıdan giren ışın iki kenara kırpılır");
  t.esit(geo.kDisKacan, null, "elle kırpma: dışarıda uzaklaşan ışın çizilmez");
  t.esit(geo.kParca, { ax: 100, ay: 100, bx: 200, by: 150 }, "elle kırpma: doğru parçası uçlarda kalır");

  // ─── Oluşturma: iki tık ve sürükle-bırak ───────────────────────────────────
  // 1) Trend çizgisi: T ile iki tık
  await s.tus("t");
  let a = await yer(s, i0 - 125, 0.20);
  let b = await yer(s, i0 - 105, 0.26);
  await s.tikla(a.x, a.y);
  let h = await hal();
  t.esit([h.arac, h.yapim, (await liste()).length], ["trend", true, 0], "trend ilk tıkta yapım aşamasında");
  await s.tikla(b.x, b.y);
  let l = await liste();
  const T1 = l.at(-1);
  t.dogru(l.length === 1 && T1.tur === "trend" && noktalarEsit(T1.n, [a, b]), "trend iki tıkla oluşturuldu");
  h = await hal();
  t.esit([h.arac, h.secili, h.yapim, h.kaydirma], ["imlec", T1.id, false, true], "trend bitince imleç, seçili, kaydırma açık");
  t.esit(await cubuk(), { ad: "Trend çizgisi", renk: true, kalinlik: true, cizgi: true }, "trend seçili çizim çubuğu ve stil alanları");

  // 2) Trend çizgisi: sürükle-bırak
  await s.ogeyeTikla('#araclar [data-arac="trend"]');
  a = await yer(s, i0 - 95, 0.22);
  b = await yer(s, i0 - 80, 0.30);
  await s.surukle(a.x, a.y, b.x, b.y);
  l = await liste();
  const T2 = l.at(-1);
  t.dogru(l.length === 2 && T2.tur === "trend" && noktalarEsit(T2.n, [a, b]), "trend sürükle-bırakla oluşturuldu");

  // 3) Işın: iki tık ve sürükle-bırak
  await s.ogeyeTikla('#araclar [data-arac="isin"]');
  a = await yer(s, i0 - 120, 0.38);
  b = await yer(s, i0 - 100, 0.41);
  await s.tikla(a.x, a.y);
  await s.tikla(b.x, b.y);
  l = await liste();
  const I1 = l.at(-1);
  t.dogru(l.length === 3 && I1.tur === "isin" && noktalarEsit(I1.n, [a, b]), "ışın iki tıkla oluşturuldu");
  t.esit((await cubuk()).ad, "Işın", "ışın seçili çizim çubuğu adı");

  await s.ogeyeTikla('#araclar [data-arac="isin"]');
  a = await yer(s, i0 - 70, 0.45);
  b = await yer(s, i0 - 55, 0.49);
  await s.surukle(a.x, a.y, b.x, b.y);
  l = await liste();
  const I2 = l.at(-1);
  t.dogru(l.length === 4 && I2.tur === "isin" && noktalarEsit(I2.n, [a, b]), "ışın sürükle-bırakla oluşturuldu");

  // 4) Uzatılmış çizgi: iki tık ve sürükle-bırak
  await s.ogeyeTikla('#araclar [data-arac="uzatilmis"]');
  a = await yer(s, i0 - 115, 0.60);
  b = await yer(s, i0 - 95, 0.63);
  await s.tikla(a.x, a.y);
  await s.tikla(b.x, b.y);
  l = await liste();
  const U1 = l.at(-1);
  t.dogru(l.length === 5 && U1.tur === "uzatilmis" && noktalarEsit(U1.n, [a, b]), "uzatılmış çizgi iki tıkla oluşturuldu");
  t.esit((await cubuk()).ad, "Uzatılmış çizgi", "uzatılmış çizgi seçili çizim çubuğu adı");

  await s.ogeyeTikla('#araclar [data-arac="uzatilmis"]');
  a = await yer(s, i0 - 65, 0.68);
  b = await yer(s, i0 - 50, 0.72);
  await s.surukle(a.x, a.y, b.x, b.y);
  l = await liste();
  const U2 = l.at(-1);
  t.dogru(l.length === 6 && U2.tur === "uzatilmis" && noktalarEsit(U2.n, [a, b]), "uzatılmış çizgi sürükle-bırakla oluşturuldu");

  // ─── Uç taşıma (tutamak sürükleme) ─────────────────────────────────────────
  let p0 = await noktaYeri(T1.n[0]);
  await s.fare("mouseMoved", p0.x, p0.y);
  t.esit((await hal()).imlec, "pointer", "trend uç tutamağında pointer imleci");
  b = await yer(s, i0 - 130, 0.16);
  await s.surukle(p0.x, p0.y, b.x, b.y);
  const tIlkSonrasi = await bul(T1.id);
  t.dogru(noktalarEsit(tIlkSonrasi.n, [b, T1.n[1]]), "trend ilk ucu taşınır, ikinci ucu sabit kalır");

  let p1 = await noktaYeri(tIlkSonrasi.n[1]);
  b = await yer(s, i0 - 102, 0.29);
  await s.surukle(p1.x, p1.y, b.x, b.y);
  let c = await bul(T1.id);
  t.dogru(noktalarEsit(c.n, [tIlkSonrasi.n[0], b]), "trend ikinci ucu taşınır, ilk ucu sabit kalır");

  p1 = await noktaYeri(I1.n[1]);
  b = await yer(s, i0 - 96, 0.44);
  await s.surukle(p1.x, p1.y, b.x, b.y);
  c = await bul(I1.id);
  t.dogru(noktalarEsit(c.n, [I1.n[0], b]), "ışın ikinci ucu taşınır, ilk ucu sabit kalır");

  p0 = await noktaYeri(U1.n[0]);
  b = await yer(s, i0 - 118, 0.57);
  await s.surukle(p0.x, p0.y, b.x, b.y);
  c = await bul(U1.id);
  t.dogru(noktalarEsit(c.n, [b, U1.n[1]]), "uzatılmış çizgi ilk ucu taşınır, ikinci ucu sabit kalır");

  // ─── Gövde taşıma ──────────────────────────────────────────────────────────
  const mumGenisligi = await s.calistir(() => diziX(durum.i) - diziX(durum.i - 1));
  const ileri = (tt, adim) => s.calistir((tt, adim) => durum.mumlar[durum.mumlar.findIndex((m) => m[0] === tt) + adim][0], tt, adim);

  // Trend: orta noktadan 4 mum sağa, 24 px aşağı
  const tOnce = await bul(T1.id);
  p0 = await noktaYeri(tOnce.n[0]);
  p1 = await noktaYeri(tOnce.n[1]);
  const ortaT = { x: Math.round((p0.x + p1.x) / 2), y: Math.round((p0.y + p1.y) / 2) };
  await s.fare("mouseMoved", ortaT.x, ortaT.y);
  t.esit((await hal()).imlec, "move", "trend gövdesinde move imleci");
  let dp = (await fiyat(s, ortaT.y + 24)) - (await fiyat(s, ortaT.y));
  await s.surukle(ortaT.x, ortaT.y, Math.round(ortaT.x + 4 * mumGenisligi), ortaT.y + 24);
  c = await bul(T1.id);
  let beklenen = [
    { t: await ileri(tOnce.n[0].t, 4), p: tOnce.n[0].p + dp },
    { t: await ileri(tOnce.n[1].t, 4), p: tOnce.n[1].p + dp },
  ];
  t.dogru(noktalarEsit(c.n, beklenen), "trend gövdeden bütün çizgiyle taşınır");

  // Işın: ikinci noktanın ötesindeki uzantıdan gövde sürükleme
  const iOnce = await bul(I1.id);
  p0 = await noktaYeri(iOnce.n[0]);
  p1 = await noktaYeri(iOnce.n[1]);
  const isinUzat = { x: Math.round(p1.x + (p1.x - p0.x) * 0.5), y: Math.round(p1.y + (p1.y - p0.y) * 0.5) };
  dp = (await fiyat(s, isinUzat.y - 20)) - (await fiyat(s, isinUzat.y));
  await s.surukle(isinUzat.x, isinUzat.y, Math.round(isinUzat.x + 3 * mumGenisligi), isinUzat.y - 20);
  c = await bul(I1.id);
  beklenen = [
    { t: await ileri(iOnce.n[0].t, 3), p: iOnce.n[0].p + dp },
    { t: await ileri(iOnce.n[1].t, 3), p: iOnce.n[1].p + dp },
  ];
  t.dogru(noktalarEsit(c.n, beklenen), "ışın uzantısından sürüklenince bütün çizgi taşınır");

  // Uzatılmış: ilk noktanın gerisindeki uzantıdan gövde sürükleme
  const uOnce = await bul(U1.id);
  p0 = await noktaYeri(uOnce.n[0]);
  p1 = await noktaYeri(uOnce.n[1]);
  const uzatGeri = { x: Math.round(p0.x - (p1.x - p0.x) * 0.5), y: Math.round(p0.y - (p1.y - p0.y) * 0.5) };
  dp = (await fiyat(s, uzatGeri.y + 18)) - (await fiyat(s, uzatGeri.y));
  await s.surukle(uzatGeri.x, uzatGeri.y, Math.round(uzatGeri.x - 2 * mumGenisligi), uzatGeri.y + 18);
  c = await bul(U1.id);
  beklenen = [
    { t: await ileri(uOnce.n[0].t, -2), p: uOnce.n[0].p + dp },
    { t: await ileri(uOnce.n[1].t, -2), p: uOnce.n[1].p + dp },
  ];
  t.dogru(noktalarEsit(c.n, beklenen), "uzatılmış çizgi geri uzantısından sürüklenince bütün çizgi taşınır");

  // ─── Silme yolları ─────────────────────────────────────────────────────────
  // 1) Delete
  p0 = await noktaYeri(T2.n[0]);
  p1 = await noktaYeri(T2.n[1]);
  await s.tikla(Math.round((p0.x + p1.x) / 2), Math.round((p0.y + p1.y) / 2));
  t.esit((await hal()).secili, T2.id, "trend seçildi (Delete için)");
  await s.tus("Delete");
  t.esit((await liste()).some((x) => x.id === T2.id), false, "Delete seçili trend çizgisini siler");

  // 2) Backspace
  p0 = await noktaYeri(I2.n[0]);
  p1 = await noktaYeri(I2.n[1]);
  await s.tikla(Math.round((p0.x + p1.x) / 2), Math.round((p0.y + p1.y) / 2));
  t.esit((await hal()).secili, I2.id, "ışın seçildi (Backspace için)");
  await s.tus("Backspace");
  t.esit((await liste()).some((x) => x.id === I2.id), false, "Backspace seçili ışını siler");

  // 3) Sağ tık ve çubuktaki Sil
  p0 = await noktaYeri(U2.n[0]);
  p1 = await noktaYeri(U2.n[1]);
  await s.sagTikla(Math.round((p0.x + p1.x) / 2), Math.round((p0.y + p1.y) / 2));
  t.esit((await liste()).some((x) => x.id === U2.id), false, "sağ tık uzatılmış çizgiyi siler");

  // Çubuktaki Sil'i de doğrula ve sonra geri eklememek için geçici trend ekleyip sil
  await s.tus("t");
  a = await yer(s, i0 - 50, 0.25);
  b = await yer(s, i0 - 38, 0.30);
  await s.tikla(a.x, a.y);
  await s.tikla(b.x, b.y);
  const geciciId = (await liste()).at(-1).id;
  await s.ogeyeTikla('#cizim-ayar [data-cubuk="sil"]');
  t.esit((await liste()).some((x) => x.id === geciciId), false, "çubuktaki Sil düğmesi çizimi siler");

  // ─── Işın ve uzatılmış çizginin kenara uzadığı (isabet + tuval pikseli) ───
  // Üst bölgede eğimi küçük çizimler kurup sol kenar (x=12) ve sağ kenar (alanG-12) piksel + isabetlerini kontrol et.
  const kenarSinamasi = async (tur) => {
    const pA = await yer(s, i0 - 110, 0.14);
    const pB = await yer(s, i0 - 75, 0.17);
    const id = `kenar-${tur}`;
    await s.calistir((id, tur, pA, pB) => {
      cizim.secili = null;
      cizimler().push({
        id,
        tur,
        n: [{ t: pA.t, p: pA.p }, { t: pB.t, p: pB.p }],
        stil: { renk: "#ff00ff", kalinlik: 2, cizgi: "duz" },
      });
      yenidenCiz();
    }, id, tur, { t: pA.t, p: pA.p }, { t: pB.t, p: pB.p });
    await s.kare(3);

    const sonuc = await s.calistir((id) => {
      const el = document.querySelector("#grafik"), r = el.getBoundingClientRect();
      const alanG = grafik.timeScale().width(), alanH = el.clientHeight - grafik.timeScale().height();
      const c = cizimler().find((x) => x.id === id);
      const x0 = xHesapla(c.n[0].t), y0 = yHesapla(c.n[0].p);
      const x1 = xHesapla(c.n[1].t), y1 = yHesapla(c.n[1].p);
      const dogruY = (x) => y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
      const xSol = 12, xOrta = (x0 + x1) / 2, xSag = alanG - 12;
      const ySol = dogruY(xSol), yOrta = dogruY(xOrta), ySag = dogruY(xSag);

      const magentaVar = (x, yy) => [...el.querySelectorAll("canvas")].some((cv) => {
        const b = cv.getBoundingClientRect();
        const px = x - (b.left - r.left), py = yy - (b.top - r.top);
        if (px < 0 || py < 0 || px >= b.width || py >= b.height) return false;
        const cx = Math.max(0, Math.min(cv.width - 1, Math.round((px * cv.width) / b.width)));
        const cy0 = Math.max(0, Math.round((py * cv.height) / b.height) - 2);
        const h = Math.min(5, cv.height - cy0);
        if (h <= 0) return false;
        const d = cv.getContext("2d").getImageData(cx, cy0, 1, h).data;
        for (let k = 0; k < d.length; k += 4) {
          if (d[k] > 180 && d[k + 1] < 100 && d[k + 2] > 180 && d[k + 3] > 100) return true;
        }
        return false;
      });

      const turObj = cizim.turler[c.tur];
      return {
        icerde: ySol > 5 && ySol < alanH - 5 && ySag > 5 && ySag < alanH - 5,
        isabetSol: turObj.isabet(c, xSol, ySol),
        isabetOrta: turObj.isabet(c, xOrta, yOrta),
        isabetSag: turObj.isabet(c, xSag, ySag),
        pikselSol: magentaVar(xSol, ySol),
        pikselOrta: magentaVar(xOrta, yOrta),
        pikselSag: magentaVar(xSag, ySag),
      };
    }, id);

    await s.calistir((id) => {
      cizim.depo[durum.parite] = cizimler().filter((x) => x.id !== id);
      yenidenCiz();
    }, id);
    await s.kare(2);
    return sonuc;
  };

  const kTrend = await kenarSinamasi("trend");
  t.esit([kTrend.icerde, kTrend.isabetSol, kTrend.isabetOrta, kTrend.isabetSag, kTrend.pikselSol, kTrend.pikselOrta, kTrend.pikselSag],
    [true, null, "govde", null, false, true, false], "trend çizgisi yalnızca iki nokta arasında çizilir ve isabet alır");

  const kIsin = await kenarSinamasi("isin");
  t.esit([kIsin.icerde, kIsin.isabetSol, kIsin.isabetOrta, kIsin.isabetSag, kIsin.pikselSol, kIsin.pikselOrta, kIsin.pikselSag],
    [true, null, "govde", "govde", false, true, true], "ışın grafiğin sağ kenarına kadar uzar (isabet + piksel), geriye uzamaz");

  const kUzat = await kenarSinamasi("uzatilmis");
  t.esit([kUzat.icerde, kUzat.isabetSol, kUzat.isabetOrta, kUzat.isabetSag, kUzat.pikselSol, kUzat.pikselOrta, kUzat.pikselSag],
    [true, "govde", "govde", "govde", true, true, true], "uzatılmış çizgi iki yönde de grafiğin kenarına uzar (isabet + piksel)");

  // ─── Yenilemede kalıcılık ──────────────────────────────────────────────────
  const onceki = await liste();
  t.esit(onceki.map((x) => x.tur), ["trend", "isin", "uzatilmis"], "kalan çizimler: trend, isin, uzatilmis");
  await yenile(s);
  t.esit(await liste(), onceki, "yenilemede trend, ışın ve uzatılmış çizgi aynen korunur");
  t.esit(await s.calistir((a) => JSON.parse(localStorage.getItem(a)), DEPO.cizim), { BTCUSDT: onceki }, "tarayıcı deposunda parite altında saklanır");

  const cYenilenen = await bul(I1.id);
  p0 = await noktaYeri(cYenilenen.n[0]);
  p1 = await noktaYeri(cYenilenen.n[1]);
  await s.tikla(Math.round((p0.x + p1.x) / 2), Math.round((p0.y + p1.y) / 2));
  t.esit((await hal()).secili, I1.id, "yenilemeden sonra çizim yine tıklanıp seçilir");
  await s.tus("Escape");

  // ─── Zaman dilimi değişince aynı zaman ve fiyatta durma ────────────────────
  const zdSec = async (zd) => {
    await s.ogeyeTikla(`#zd-secici input[value="${zd}"]`);
    await veriBekle(s, "BTCUSDT", zd);
    await s.calistir(() => document.activeElement.blur());
  };
  const isabetler = async () => {
    const sonuc = [];
    for (const x of await liste()) {
      const j0 = await zamanIndeksi(s, x.n[0].t), j1 = await zamanIndeksi(s, x.n[1].t);
      sonuc.push(await s.calistir((id, j0, j1) => {
        const c = cizim.depo[durum.parite].find((v) => v.id === id);
        const x0 = diziX(j0), x1 = diziX(j1), y0 = mumSerisi.priceToCoordinate(c.n[0].p), y1 = mumSerisi.priceToCoordinate(c.n[1].p);
        return cizim.turler[c.tur].isabet(c, (x0 + x1) / 2, (y0 + y1) / 2) === "govde";
      }, x.id, j0, j1));
    }
    return sonuc;
  };
  t.esit(await isabetler(), [true, true, true], "4h: üç çizim kendi zaman/fiyatında");
  for (const zd of ["1h", "15m", "1D"]) {
    await zdSec(zd);
    t.esit(await liste(), onceki, `${zd}: çizimlerin zamanı ve fiyatı değişmez`);
    t.esit(await isabetler(), [true, true, true], `${zd}: üç çizim de ekranda aynı zaman/fiyatta durur`);
  }
  await zdSec("4h");

  t.esit(s.hatalar, [], "sayfada hata yok");
};
