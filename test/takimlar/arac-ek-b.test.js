"use strict";

// Yeni çizim araçları B: sekil-ek.js, desen-ek.js, not-ek.js.
//   Her araç menüden gerçek tıklamayla seçilir, gerçek tıklamayla çizilir, tuval piksellerinin boyandığı
//   doğrulanır, üstüne tıklanınca seçilir ve Delete ile silinir.
//   Yenilemeden sonra tüm çizimler depoda kalır, bozuk anahtarına düşmez ve tuvalde boyanır.
//   Döngü çizgileri görünür aralık dışına çizim yapmaz, çok küçük aralıkta donmaz.
//   Not metni kisisel: true (şablona girmez); üstüne gelince metin kartı açılır.
//   Uzun metinler satırlara sarılır. Simge aracında 12 özgün vektör işaret vardır.
const {
  DEPO, replayKonumu, ac, yenile, depoOku, yer, cizimListesi,
} = require("./_yardimci");

const YENI_ARACLAR = [
  // [tur, kategori, bolum, koseler ([dj, oran]), tikYeri, beklenenTutamak]
  ["dondurulmus-dikdortgen", "sekiller", "Şekiller", [[-95, 0.6], [-75, 0.55], [-85, 0.4]], "ilk", 3],
  ["daire", "sekiller", "Şekiller", [[-85, 0.5], [-75, 0.5]], "ilk", 2],
  ["yay", "sekiller", "Şekiller", [[-95, 0.6], [-75, 0.6], [-85, 0.4]], "ucuncu", 3],
  ["egri", "sekiller", "Şekiller", [[-95, 0.6], [-75, 0.6], [-85, 0.35]], "ilk", 3],
  ["cift-egri", "sekiller", "Şekiller", [[-96, 0.6], [-74, 0.4], [-89, 0.3], [-81, 0.7]], "ilk", 4],
  ["cypher", "desenler", "Grafik desenleri", [[-100, 0.7], [-92, 0.4], [-84, 0.58], [-74, 0.32], [-66, 0.52]], "orta", 5],
  ["uc-surus", "desenler", "Grafik desenleri", [[-102, 0.72], [-96, 0.56], [-90, 0.64], [-84, 0.44], [-78, 0.52], [-72, 0.3], [-66, 0.42]], "orta", 7],
  ["elliott-ucgen", "desenler", "Elliott dalgaları", [[-100, 0.68], [-93, 0.35], [-86, 0.62], [-79, 0.42], [-72, 0.56], [-65, 0.46]], "orta", 6],
  ["elliott-wxy", "desenler", "Elliott dalgaları", [[-96, 0.32], [-88, 0.64], [-80, 0.45], [-72, 0.72]], "orta", 4],
  ["elliott-wxyxz", "desenler", "Elliott dalgaları", [[-102, 0.3], [-95, 0.58], [-88, 0.42], [-81, 0.66], [-74, 0.5], [-67, 0.74]], "orta", 6],
  ["dongu-cizgileri", "desenler", "Döngüler", [[-90, 0.5], [-78, 0.5]], "ilk", 2],
  ["sinus-cizgisi", "desenler", "Döngüler", [[-92, 0.65], [-76, 0.35]], "ilk", 2],
  ["balon", "notlar", "", [[-90, 0.55], [-76, 0.4]], "ikinci", 2],
  ["not", "notlar", "", [[-85, 0.5]], { dy: -12 }, 1],
  ["fiyat-notu", "notlar", "", [[-90, 0.55], [-76, 0.38]], "ikinci", 2],
  ["tabela", "notlar", "", [[-82, 0.58]], { dy: -32 }, 1],
  ["simge", "notlar", "", [[-80, 0.48]], "ilk", 1],
];

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });
  await s.tema(true);
  await s.kare(3);
  const i0 = await s.calistir(() => durum.i);
  const g = await s.kutu("#grafik");

  const liste = () => cizimListesi(s);
  const hal = () => s.calistir(() => ({ arac: cizim.arac, secili: cizim.secili, yapim: !!cizim.yapim }));
  const acikMenu = () => s.calistir(() => [...document.querySelectorAll("#araclar .arac-menu")].filter((m) => m.matches(":popover-open")).map((m) => m.id));
  const yakin = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
  const temizle = () => s.calistir(() => { cizimListesiYaz([]); cizim.secili = null; cizim.uzerinde = null; cizimKaydet(); yenidenCiz(); });
  const fareyiCek = async () => { await s.fare("mouseMoved", g.x + 12, g.y + 12); await s.kare(2); };

  // Sayfadaki (x, y) merkezi çevresinde (2*yaricap+1)^2 bölgedeki birleştirilmiş tuval piksellerini döndürür.
  const bolgeOku = (x, y, yaricap = 24) => s.calistir((px, py, r) => {
    const el = document.querySelector("#grafik");
    const br = el.getBoundingClientRect();
    const w = r * 2 + 1, h = r * 2 + 1;
    const tv = document.createElement("canvas");
    tv.width = w; tv.height = h;
    const tctx = tv.getContext("2d");
    const sx = Math.round(px - br.left) - r, sy = Math.round(py - br.top) - r;
    for (const cv of el.querySelectorAll("canvas")) {
      const cr = cv.getBoundingClientRect();
      if (!cv.width || !cv.height || cr.width <= 0 || cr.height <= 0) continue;
      const ox = cr.left - br.left, oy = cr.top - br.top;
      const scaleX = cv.width / cr.width, scaleY = cv.height / cr.height;
      tctx.drawImage(cv, (sx - ox) * scaleX, (sy - oy) * scaleY, w * scaleX, h * scaleY, 0, 0, w, h);
    }
    return [...tctx.getImageData(0, 0, w, h).data];
  }, x, y, yaricap);

  const pikselFarki = (a, b) => {
    let fark = 0;
    for (let i = 0; i < a.length && i < b.length; i += 4) {
      if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) + Math.abs(a[i + 3] - b[i + 3]) > 8) fark++;
    }
    return fark;
  };

  const hedefBul = (yerler, tikYeri) => {
    if (tikYeri === "ilk") return { x: yerler[0].x, y: yerler[0].y };
    if (tikYeri === "ikinci") return { x: yerler[1].x, y: yerler[1].y };
    if (tikYeri === "ucuncu") return { x: yerler[2].x, y: yerler[2].y };
    if (tikYeri === "orta") return { x: Math.round((yerler[0].x + yerler[1].x) / 2), y: Math.round((yerler[0].y + yerler[1].y) / 2) };
    return { x: yerler[0].x, y: yerler[0].y + tikYeri.dy };
  };

  // ─── Modüller, kayıtlar, kategoriler ve bölümler ───────────────────────────
  t.esit(await s.calistir(() => eksikModuller()), [], "eksik modül yok");
  const tanimKontrol = await s.calistir((araclar) => {
    const hatalar = [];
    for (const [ad, kat, bolum] of araclar) {
      const tur = cizim.turler[ad];
      if (!tur) { hatalar.push(`${ad}: kayıtlı değil`); continue; }
      if (tur.kategori !== kat) hatalar.push(`${ad}: kategori ${tur.kategori} != ${kat}`);
      if ((tur.bolum || "") !== bolum) hatalar.push(`${ad}: bolum "${tur.bolum || ""}" != "${bolum}"`);
      if (typeof tur.ikon !== "string" || !tur.ikon.trim()) hatalar.push(`${ad}: ikon boş`);
      if (!Array.isArray(tur.stilAlanlari) || !tur.stilAlanlari.length) hatalar.push(`${ad}: stilAlanlari boş`);
      if (!document.querySelector(`#arac-menu-${kat} [data-arac="${ad}"]`)) hatalar.push(`${ad}: menüde yok`);
    }
    const basliklar = [...document.querySelectorAll("#arac-menu-desenler .arac-menu-baslik")].map((e) => e.textContent);
    if (!basliklar.includes("Döngüler")) hatalar.push("arac-menu-desenler içinde Döngüler bölümü yok");
    return hatalar;
  }, YENI_ARACLAR);
  t.esit(tanimKontrol, [], "17 aracın tümü kayıtlı, kategorili, bölümlü, simgeli ve stilAlanlari dolu");

  // ─── Her araç: menüden seç, gerçek tıklamayla çiz, piksel, seç, sil ───────
  for (const [ad, , , koseler, tikYeri, beklenenTutamak] of YENI_ARACLAR) {
    const yerler = [];
    for (const [dj, oran] of koseler) yerler.push(await yer(s, i0 + dj, oran));
    const hedef = hedefBul(yerler, tikYeri);

    await fareyiCek();
    const once = await bolgeOku(hedef.x, hedef.y, 24);

    await s.ogeyeTikla(`#araclar .arac-menu [data-arac="${ad}"]`);
    await s.kare(1);
    t.esit([(await hal()).arac, await acikMenu()], [ad, []], `${ad}: menüden seçilir, menü kapanır`);

    for (const y of yerler) {
      await s.tikla(y.x, y.y);
      await s.kare(1);
    }
    await s.kare(2);

    const l = await liste(), c = l[l.length - 1];
    const dogru = l.length === 1 && c.tur === ad && c.n.length === koseler.length && c.n.every((n, k) => n.t === yerler[k].t && yakin(n.p, yerler[k].p));
    t.dogru(dogru, `${ad}: ${koseler.length} gerçek tıkla çizildi, noktalar tıklanan yerde`);
    t.esit(await s.calistir((id) => turCagir(cizimler().find((x) => x.id === id), "tutamaklar", []).length, c.id), beklenenTutamak, `${ad}: tutamak sayısı tam (${beklenenTutamak})`);
    t.esit(await s.calistir(() => [...cizimKapali]), [], `${ad}: çizilirken hata yok`);

    await s.tus("Escape");
    await fareyiCek();
    const sonra = await bolgeOku(hedef.x, hedef.y, 24);
    t.dogru(pikselFarki(once, sonra) > 0, `${ad}: tuval pikselleri boyandı (fark=${pikselFarki(once, sonra)})`);

    await s.tikla(hedef.x, hedef.y);
    await s.kare(2);
    t.esit((await hal()).secili, c?.id ?? "?", `${ad}: gerçek tıklamayla seçilir`);

    await s.tus("Delete");
    await s.kare(2);
    t.esit([(await liste()).length, (await hal()).secili], [0, null], `${ad}: Delete ile silinir`);
  }

  // ─── Yenilemeden sonra kalıcılık ve tuvalde boyanma ────────────────────────
  await fareyiCek();
  const bosPiksel = await bolgeOku(g.x + Math.round(g.w * 0.45), g.y + Math.round(g.h * 0.5), 140);
  const cizilenIdler = [];
  for (const [ad, , , koseler] of YENI_ARACLAR) {
    await s.ogeyeTikla(`#araclar .arac-menu [data-arac="${ad}"]`);
    await s.kare(1);
    for (const [dj, oran] of koseler) {
      const y = await yer(s, i0 + dj, oran);
      await s.tikla(y.x, y.y);
      await s.kare(1);
    }
    await s.kare(1);
    const l = await liste();
    cizilenIdler.push(l[l.length - 1]?.id);
  }
  await s.tus("Escape");
  t.esit((await liste()).length, YENI_ARACLAR.length, "17 aracın tümü çizildi");

  await yenile(s);
  await s.kare(3);
  const yenilenen = await liste();
  t.esit(yenilenen.map((c) => c.tur).sort(), YENI_ARACLAR.map(([ad]) => ad).sort(), "yenilemeden sonra 17 aracın tümü depoda");
  t.esit(await depoOku(s, "backtest-replay-cizimler-bozuk"), null, "yenilemeden sonra bozuk çizim anahtarına hiç kayıt düşmedi");
  t.esit(await s.calistir(() => [...cizimKapali]), [], "yenilemeden sonra hiçbir çizim kapanmadı");
  await fareyiCek();
  const doluPiksel = await bolgeOku(g.x + Math.round(g.w * 0.45), g.y + Math.round(g.h * 0.5), 140);
  t.dogru(pikselFarki(bosPiksel, doluPiksel) > 10, "yenilemeden sonra çizimler tuvalde boyalı");
  await temizle();

  // ─── Döngü çizgileri: görünür aralık dışına çizmez, küçük aralıkta donmaz ─
  const donguSonuc = await s.calistir((i0) => {
    const m = durum.mumlar;
    const gen = grafik.timeScale().width();
    const normal = { id: "dg-normal", tur: "dongu-cizgileri", n: [{ t: m[i0 - 40][0], p: m[i0 - 40][4] }, { t: m[i0 - 30][0], p: m[i0 - 30][4] }] };
    const normalX = desEkDonguCizgileri(normal, gen);
    const kucuk = { id: "dg-kucuk", tur: "dongu-cizgileri", n: [{ t: m[i0 - 40][0], p: m[i0 - 40][4] }, { t: m[i0 - 40][0] + 1, p: m[i0 - 40][4] }] };
    const t0 = performance.now();
    const kucukX = desEkDonguCizgileri(kucuk, gen);
    const sure1 = performance.now() - t0;
    const sifir = { id: "dg-sifir", tur: "dongu-cizgileri", n: [{ t: m[i0 - 40][0], p: m[i0 - 40][4] }, { t: m[i0 - 40][0], p: m[i0 - 40][4] }] };
    const t1 = performance.now();
    const sifirX = desEkDonguCizgileri(sifir, gen);
    const sure0 = performance.now() - t1;
    return {
      gen,
      normalHepsiIcinde: normalX.length > 0 && normalX.every((x) => x >= 0 && x <= gen),
      kucukSinirli: kucukX.length <= DES_EK_DONGU_MAX && kucukX.every((x) => x >= 0 && x <= gen),
      kucukSure: sure1,
      sifirAdet: sifirX.length,
      sifirSure: sure0,
    };
  }, i0);
  t.dogru(donguSonuc.normalHepsiIcinde, "döngü çizgileri yalnız görünür [0, genişlik] aralığında");
  t.dogru(donguSonuc.kucukSinirli && donguSonuc.kucukSure < 100, `çok küçük aralıkta donma yok (${donguSonuc.kucukSure.toFixed(1)} ms)`);
  t.dogru(donguSonuc.sifirAdet <= 1 && donguSonuc.sifirSure < 100, `sıfır aralıkta tek çizgi ve hızlı (${donguSonuc.sifirSure.toFixed(1)} ms)`);

  t.esit(await s.calistir((i0) => {
    const eskiAralik = gorunenDizi, eskiDiziX = diziX;
    let hesap = 0;
    try {
      diziX = () => {
        if (++hesap > DES_EK_DONGU_MAX) throw new Error("Döngü örnekleme sınırı aşıldı");
        return -1;
      };
      gorunenDizi = () => ({ from: -(2 ** 70), to: -(2 ** 70) });
      const uzak = { n: [{ t: dizidenZamana(2 ** 60) }, { t: dizidenZamana(2 ** 60 + 512) }] };
      const uzakSonuc = [desEkDonguCizgileri(uzak, 100).length, hesap];
      gorunenDizi = () => ({ from: i0 - 200, to: i0 + 200 });
      const sik = { n: [{ t: dizidenZamana(i0) }, { t: dizidenZamana(i0) + 1 }] };
      const sikSonuc = desEkDonguCizgileri(sik, 100).length;
      return [uzakSonuc, sikSonuc, hesap > 0 && hesap <= DES_EK_DONGU_MAX];
    } finally {
      gorunenDizi = eskiAralik;
      diziX = eskiDiziX;
    }
  }, i0), [[0, 0], 0, true], "güvensiz döngü sayaçları reddedilir ve ekran dışına düşen örnekler de sınıra sayılır");

  t.esit(await s.calistir((i0) => {
    const c = { id: "genis-sinus", tur: "sinus-cizgisi",
      n: [i0 - 35, i0 - 20].map((i) => ({ t: durum.mumlar[i][0], p: durum.mumlar[i][4] })) };
    let adet = 0, sonX = 0;
    const ctx = { setLineDash() {}, beginPath() {}, moveTo() {}, stroke() {}, lineTo(x) {
      if (++adet > DES_EK_SINUS_MAX + 1) throw new Error("Sinüs örnekleme sınırı aşıldı");
      sonX = x;
    } };
    const genislik = 2 ** 60;
    cizim.turler[c.tur].ciz(ctx, c, { width: genislik, height: 600 }, false, cizimStili(c));
    return [adet, sonX === genislik];
  }, i0), [4096, true], "sinüs geniş ekranda sınırlı sayıda örnekle sağ kenara ulaşır");

  // ─── Metinler kisisel: true ve uzun metin sarma ────────────────────────────
  const kisiselKontrol = await s.calistir(() => ["balon", "not", "fiyat-notu", "tabela"].every((ad) =>
    cizim.turler[ad].stilAlanlari.some((a) => a.alan === "metin" && a.kisisel === true)));
  t.dogru(kisiselKontrol, "balon, not, fiyat-notu ve tabela metin alanları kisisel: true");

  const sarma = await s.calistir(() => {
    const tv = document.createElement("canvas");
    const ctx = tv.getContext("2d");
    const cumle = notEkSatirSar(ctx, "Bu çok uzun bir açıklama metnidir ve dar kutunun içine sığması için otomatik olarak birden fazla satıra sarılmalıdır", 140);
    const uzunKelime = notEkSatirSar(ctx, "ABCDEFGHIJKLMNOPQRSTUVWXYZABCDEFGHIJKLMNOPQRSTUVWXYZ", 100);
    return { cumleSatir: cumle.satirlar.length, cumleGenis: cumle.enGenis, kelimeSatir: uzunKelime.satirlar.length, kelimeGenis: uzunKelime.enGenis };
  });
  t.dogru(sarma.cumleSatir >= 3 && sarma.cumleGenis <= 141, `uzun cümle sarıldı (${sarma.cumleSatir} satır, en geniş ${sarma.cumleGenis} px)`);
  t.dogru(sarma.kelimeSatir >= 2 && sarma.kelimeGenis <= 101, `tek uzun kelime kırıldı (${sarma.kelimeSatir} satır, en geniş ${sarma.kelimeGenis} px)`);

  const bicimler = await s.calistir((i0) => {
    const n = [i0 - 45, i0 - 26].map((i) => ({ t: durum.mumlar[i][0], p: durum.mumlar[i][4] }));
    const boyut = { width: grafik.timeScale().width(), height: 600 };
    const ctx = document.createElement("canvas").getContext("2d");
    const olcumler = new Map(), yazilar = [];
    const olc = ctx.measureText.bind(ctx);
    ctx.measureText = (metin) => { olcumler.set(metin, ctx.font); return olc(metin); };
    ctx.fillText = (metin, x) => { yazilar.push([metin, x, ctx.font, ctx.fillStyle, ctx.textAlign]); };
    return ["balon", "not", "fiyat-notu", "tabela"].map((tur) => {
      const arac = cizim.turler[tur], c = { id: "metin-bicim-" + tur, tur, n };
      const metin = "Açılış notu";
      const stil = { ...cizimStili(c), metin };
      arac.ciz(ctx, c, boyut, true, stil);
      const once = notEkYerler.get(c.id);
      yazilar.length = 0;
      olcumler.clear();
      arac.ciz(ctx, c, boyut, true, { ...stil, metinBoyut: 24, metinKalin: true, metinItalik: true,
        metinRenk: "#125abc", metinHiza: "sag" });
      const sonra = notEkYerler.get(c.id);
      const kutu = sonra.kart || sonra.kutu, eskiKutu = once.kart || once.kutu;
      const metinAlani = arac.stilAlanlari.find((a) => a.alan === "metin");
      const ayarlar = cizimAyarMetin(c, metinAlani, arac);
      arac.silinince(c);
      return [tur, kutu.h > eskiKutu.h, yazilar.length > 0 && yazilar.every(([yazi, x, font, renk, hiza]) =>
        olcumler.get(yazi) === font && /italic.*(?:bold|700).*24px/.test(font) && renk === "#125abc" &&
        hiza === "right" && x === kutu.x + kutu.w - NOT_EK_DOLGU_X),
      ayarlar.querySelector('[aria-label="Dikey hiza"]') === null];
    });
  }, i0);
  t.esit(bicimler, ["balon", "not", "fiyat-notu", "tabela"].map((tur) => [tur, true, true, true]),
    "not araçları aynı metin biçimiyle ölçer ve çizer, desteklenmeyen dikey hizayı göstermez");

  // ─── Not aracı: üstüne gelince metin kartı açılır ──────────────────────────
  const notYer = await yer(s, i0 - 80, 0.5);
  await s.ogeyeTikla('#araclar .arac-menu [data-arac="not"]');
  await s.tikla(notYer.x, notYer.y);
  await s.kare(2);
  await s.calistir(() => {
    const c = cizimler().find((x) => x.tur === "not");
    stilYaz(c, { metin: "Üstüne gelindiğinde açılan çok satırlı örnek not metni" });
  });
  await s.tus("Escape");
  await fareyiCek();
  const kartOnce = await bolgeOku(notYer.x + 70, notYer.y - 12, 36);
  await s.fare("mouseMoved", notYer.x, notYer.y - 12);
  await s.kare(3);
  const notUzerinde = await s.calistir(() => cizim.uzerinde === cizimler().find((x) => x.tur === "not")?.id);
  const kartSonra = await bolgeOku(notYer.x + 70, notYer.y - 12, 36);
  t.dogru(notUzerinde && pikselFarki(kartOnce, kartSonra) > 20, "not simgesinin üstüne gelince metin kartı açılır ve boyanır");
  await temizle();

  // ─── Simge aracı: en az 12 vektör işaret ve gerçek tıklamayla değişim ───────
  const simgeHazir = await s.calistir(() => {
    const h = cizim.turler.simge.hazirStiller || [];
    const adlar = h.map((o) => o.ad);
    return {
      sayi: h.length,
      ikonlarDolu: h.every((o) => typeof o.ikon === "string" && o.ikon.trim().length > 0 && !/<svg\b/i.test(o.ikon)),
      adlarBenzersiz: new Set(adlar).size === h.length && adlar.every((a) => typeof a === "string" && a.trim().length > 0),
      stildeIkonYok: h.every((o) => o.stil && !("ikon" in o.stil)),
    };
  });
  t.esit(simgeHazir.sayi, 12, `simge aracında 12 hazır işaret var (${simgeHazir.sayi})`);
  t.dogru(simgeHazir.ikonlarDolu, "12 hazır işaretin hepsinde boş olmayan SVG ikon içeriği var (<svg> etiketi yok)");
  t.dogru(simgeHazir.adlarBenzersiz, "hazır işaret adları boş olmayan ve benzersiz");
  t.dogru(simgeHazir.stildeIkonYok, "hazır işaret stil alanında ikon yok");
  const simgeYer = await yer(s, i0 - 75, 0.5);
  await s.ogeyeTikla('#araclar .arac-menu [data-arac="simge"]');
  await s.tikla(simgeYer.x, simgeYer.y);
  await s.kare(2);
  const simgeOnce = await bolgeOku(simgeYer.x, simgeYer.y, 24);
  await s.ogeyeTikla('#cizim-ayar [data-hazir="Yıldız"]');
  await s.kare(2);
  const simgeDurum = await s.calistir(() => cizimler()[0]?.stil?.simge);
  const simgeSonra = await bolgeOku(simgeYer.x, simgeYer.y, 24);
  t.esit(simgeDurum, "yildiz", "hazır işaret düğmesine tıklayınca simge değişir");
  t.dogru(pikselFarki(simgeOnce, simgeSonra) > 10, "işaret değişince tuval pikselleri değişir");
  await s.ogeyeTikla('#cizim-ayar [data-cubuk="ayar"]');
  t.esit(await s.calistir(() => [...document.querySelectorAll(".bl-pencere [role=tab]")].map((el) => el.textContent)),
    ["Stil", "Koordinatlar", "Görünürlük"], "vektör simge metin sekmesi sunmaz");
  await s.tus("Escape");

  // ─── Açık / koyu tema geçişinde hata yok ───────────────────────────────────
  await s.tema(false);
  await s.kare(3);
  await s.tema(true);
  await s.kare(3);
  await temizle();

  t.esit(s.hatalar, [], "sayfada hata yok");
};
module.exports.zamanAsimi = 240000;
