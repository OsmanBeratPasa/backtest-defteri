"use strict";

// Delta / CVD göstergesi: saf hesap (elle hesaplanmış örneklerle Gün / Hafta / Hiç sıfırlama ve UTC gün/hafta sınırı),
// sürüm 1 veride "Bu veride alıcı hacmi yok" + çizim yok, sürüm 2 veride ayrı alt bölmede histogram + CVD çizgisi,
// replay'de geleceği görmeme, artımlı = baştan hesap, aç/kapa (ana grafik bozulmaz), tema ve kalıcılık.
const { DEPO, replayKonumu, ac, yenile, depoOku } = require("./_yardimci");

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });

  const menuAc = async () => {
    if (!(await s.calistir(() => document.querySelector("#gosterge-menu").matches(":popover-open")))) await s.ogeyeTikla("#gostergeler");
  };
  const menuKapat = async () => {
    if (await s.calistir(() => document.querySelector("#gosterge-menu").matches(":popover-open"))) await s.tus("Escape");
    await s.calistir(() => { if (typeof pencere !== "undefined") pencere.kapat(); document.activeElement.blur(); });
  };

  // Sürüm 2 sentetik alıcı hacmini durum.mumlar üzerine deterministik olarak ekler (gerçek veriyi bozmaz; kopyalar).
  const surum2Yukle = () => s.calistir(() => {
    durum.mumlar = durum.mumlar.map((m, idx) => {
      const oran = idx % 3 === 0 ? 0.65 : idx % 3 === 1 ? 0.3 : 0.55;
      return [...m.slice(0, 6), Number((m[5] * oran).toFixed(6))];
    });
    olay.yay("kurulum");
  });

  // Sürüm 1 durumunu sentetik kurar: veri dosyaları artık sürüm 2 olduğundan mumların alıcı hacmi alanı (7. alan) atılır.
  const surum1Yukle = () => s.calistir(() => {
    durum.mumlar = durum.mumlar.map((m) => m.slice(0, 6));
    olay.yay("kurulum");
  });

  const DONEM = {
    gun: (ts) => Math.floor(ts / 86400),
    hafta: (ts) => Math.floor((Math.floor(ts / 86400) + 3) / 7),
    hic: () => 0,
  };

  // Bağımsız kaba kuvvet hesap: [0..bitis] arasını tek tek dolaşıp pencere aralığını döndürür.
  const kabaCvd = (sifirlama, bas, bit) => s.calistir((sif, bas, bit) => {
    const donem = {
      gun: (ts) => Math.floor(ts / 86400),
      hafta: (ts) => Math.floor((Math.floor(ts / 86400) + 3) / 7),
      hic: () => 0,
    }[sif];
    let toplam = 0;
    let onceki = null;
    const cikti = [];
    for (let j = 0; j <= bit; j++) {
      const m = durum.mumlar[j];
      const k = donem(m[0]);
      if (onceki !== null && k !== onceki) toplam = 0;
      onceki = k;
      const d = 2 * m[6] - m[5];
      toplam += d;
      if (j >= bas) cikti.push({ time: m[0], delta: d, cvd: toplam });
    }
    return cikti;
  }, sifirlama, bas, bit);

  const bolmeDurumu = () => s.calistir(() => {
    const paneller = grafik.panes();
    return {
      bolmeSayisi: paneller.length,
      anaSeriSayisi: paneller[0].getSeries().length,
      anaBoyut: grafik.paneSize(0),
      altBoyut: paneller.length > 1 ? grafik.paneSize(1) : null,
      deltaAdet: cvdDeltaSerisi ? cvdDeltaSerisi.data().length : 0,
      cvdAdet: cvdCizgiSerisi ? cvdCizgiSerisi.data().length : 0,
      cvdRenk: cvdCizgiSerisi ? cvdCizgiSerisi.options().color : null,
      sonDelta: cvdDeltaSerisi ? cvdDeltaSerisi.data().at(-1) : null,
      sonCvd: cvdCizgiSerisi ? cvdCizgiSerisi.data().at(-1) : null,
      ofset: durum.ofset,
      bitis: durum.bitis,
      i: durum.i,
    };
  });

  // ─── 1. Saf hesap: elle hesaplanmış çok günlü/haftalı UTC örneği ──────────
  const saf = await s.calistir(() => {
    // 2024-01-07 Pazar 20:00 UTC, 2024-01-08 Pazartesi 00:00 ve 04:00, 2024-01-09 Salı 00:00
    const t0 = Date.UTC(2024, 0, 7, 20, 0) / 1000;
    const t1 = Date.UTC(2024, 0, 8, 0, 0) / 1000; // yeni UTC gün VE yeni UTC hafta (pazartesi)
    const t2 = Date.UTC(2024, 0, 8, 4, 0) / 1000; // aynı gün, aynı hafta
    const t3 = Date.UTC(2024, 0, 9, 0, 0) / 1000; // yeni UTC gün, AYNI hafta (salı)
    // mum: [t, a, y, d, k, hacim, alici] -> delta = 2*alici - hacim
    const mumlar = [
      [t0, 100, 101, 99, 100, 100, 70],  // delta = +40
      [t1, 100, 101, 99, 100, 100, 30],  // delta = -40
      [t2, 100, 101, 99, 100, 80, 60],   // delta = +40
      [t3, 100, 101, 99, 100, 50, 15],   // delta = -20
    ];
    const gizli = mumlar.map((m) => [...m]);
    gizli[3][6] = 999999;
    return {
      deltaV1: cvdDelta([t0, 100, 101, 99, 100, 100]),
      deltas: mumlar.map(cvdDelta),
      gun: cvdHesapla(mumlar, 3, "gun"),
      hafta: cvdHesapla(mumlar, 3, "hafta"),
      hic: cvdHesapla(mumlar, 3, "hic"),
      sizinti: cvdHesapla(gizli, 2, "gun"),
      v1Hesap: cvdHesapla([[t0, 1, 2, 1, 2, 10]], 0, "gun"),
    };
  });
  t.esit(saf.deltaV1, null, "6 alanlı mumda cvdDelta null");
  t.esit(saf.deltas, [40, -40, 40, -20], "cvdDelta = 2 * alıcı - hacim");
  t.esit(saf.gun, [
    { delta: 40, cvd: 40, yeniDonem: false },
    { delta: -40, cvd: -40, yeniDonem: true },
    { delta: 40, cvd: 0, yeniDonem: false },
    { delta: -20, cvd: -20, yeniDonem: true },
  ], "saf hesap Gün (UTC 00:00'da sıfırlanır): [40, -40, 0, -20]");
  t.esit(saf.hafta, [
    { delta: 40, cvd: 40, yeniDonem: false },
    { delta: -40, cvd: -40, yeniDonem: true },
    { delta: 40, cvd: 0, yeniDonem: false },
    { delta: -20, cvd: -20, yeniDonem: false },
  ], "saf hesap Hafta (pazartesi sıfırlanır, salı devam eder): [40, -40, 0, -20]");
  t.esit(saf.hic, [
    { delta: 40, cvd: 40, yeniDonem: false },
    { delta: -40, cvd: 0, yeniDonem: false },
    { delta: 40, cvd: 40, yeniDonem: false },
    { delta: -20, cvd: 20, yeniDonem: false },
  ], "saf hesap Hiç (sıfırlanmaz): [40, 0, 40, 20]");
  t.esit(saf.sizinti.map((x) => x.cvd), [40, -40, 0], "bitis=2 iken 3. mum sonucu etkilemez");
  t.esit(saf.v1Hesap, [null], "6 alanlı mum dizisinde cvdHesapla null üretir");
  t.esit(await s.calistir(() => [
    cvdEtkinSifirlama("gun", 3600), cvdEtkinSifirlama("gun", 86400), cvdEtkinSifirlama("hafta", 86400),
    cvdEtkinSifirlama("gun", 604800), cvdEtkinSifirlama("hafta", 604800), cvdEtkinSifirlama("hic", 604800),
  ]), ["gun", "hafta", "hafta", "hic", "hic", "hic"], "etkin sıfırlama zincirlenir: 1D'de Gün → Hafta, 1W'de Gün ve Hafta → Hiç");

  // ─── 2. İlk açılış: varsayılan kapalı, bölme yok, sürüm 1 veride uyarı ────
  let d = await bolmeDurumu();
  const ilkAnaSeri = d.anaSeriSayisi;
  t.esit([await s.calistir(() => gosterge.acik("cvd")), d.bolmeSayisi, ilkAnaSeri >= 2],
    [false, 1, true], "ilk açılışta CVD kapalı, bölme yok (yalnız ana bölme)");

  await menuAc();
  // Gerçek veri/ dosyaları sürüm 2 (7 alanlı): ek hazırlık olmadan açılınca uyarı gizli, alt bölmede çizim var.
  t.esit(await s.calistir(() => durum.mumlar[0].length), 7, "gerçek veri dosyası sürüm 2'dir (7 alanlı mum)");
  t.esit(await s.calistir(() => document.querySelector("#cvd-bilgi").hidden), true, "gerçek sürüm 2 veride 'alıcı hacmi yok' uyarısı gizlidir");
  await s.ogeyeTikla("#cvd-ac");
  await s.kare(3);
  d = await bolmeDurumu();
  t.dogru(d.bolmeSayisi === 2 && d.deltaAdet > 0 && d.cvdAdet > 0, "gerçek sürüm 2 veride açılınca alt bölmede delta ve CVD çizilir");
  await s.ogeyeTikla("#cvd-ac");
  await s.kare(2);
  d = await bolmeDurumu();
  t.esit([d.bolmeSayisi, d.deltaAdet, d.cvdAdet], [1, 0, 0], "gerçek sürüm 2 veride kapatınca bölme kalkar");

  // Sürüm 1: sentetik 6 alanlı mumlarla kurulur.
  await surum1Yukle();
  await s.kare(2);
  t.esit(await s.calistir(() => [
    document.querySelector("#cvd-ac").checked,
    document.querySelector('[name="cvd-sifirlama"][value="gun"]').checked,
    document.querySelector("#cvd-bilgi").hidden,
    document.querySelector("#cvd-bilgi").textContent,
  ]), [false, true, false, "Bu veride alıcı hacmi yok"], "sürüm 1 veride menüde 'Bu veride alıcı hacmi yok' yazar ve varsayılan Gün seçilidir");

  // Sürüm 1 veride açılınca değer çizmez ve alt bölme açmaz.
  await s.ogeyeTikla("#cvd-ac");
  await s.kare(2);
  d = await bolmeDurumu();
  t.esit([d.bolmeSayisi, d.deltaAdet, d.cvdAdet], [1, 0, 0], "sürüm 1 veride açılınca bölme oluşmaz ve değer çizilmez");

  // ─── 3. Sürüm 2 veriyle çizim, bölme, ana grafik korunumu ─────────────────
  await surum2Yukle();
  await s.kare(3);
  t.esit(await s.calistir(() => document.querySelector("#cvd-bilgi").hidden), true, "sürüm 2 veride 'alıcı hacmi yok' uyarısı gizlenir");
  d = await bolmeDurumu();
  t.esit([d.bolmeSayisi, d.anaSeriSayisi, d.deltaAdet, d.cvdAdet],
    [2, ilkAnaSeri, d.bitis - d.ofset + 1, d.bitis - d.ofset + 1], "sürüm 2 veride ayrı alt bölme açılır, ana bölme serileri korunur");
  t.dogru(d.anaBoyut.height > d.altBoyut.height && d.altBoyut.height > 40, "ana bölme üstte daha büyük, alt bölme görünür yükseklikte");

  // ─── 4. Sıfırlama seçenekleri: Gün, Hafta, Hiç (kaba kuvvetle aynı) ───────
  for (const [secenek, ad] of [["gun", "Gün"], ["hafta", "Hafta"], ["hic", "Hiç"]]) {
    await s.ogeyeTikla(`[name="cvd-sifirlama"][value="${secenek}"]`);
    await s.kare(2);
    const beklenen = await kabaCvd(secenek, d.ofset, d.bitis);
    const gercek = await s.calistir(() => ({
      delta: cvdDeltaSerisi.data().map((x) => [x.time, x.value]),
      cvd: cvdCizgiSerisi.data().map((x) => [x.time, x.value]),
    }));
    t.esit(gercek.delta, beklenen.map((x) => [x.time, x.delta]), `${ad}: delta histogramı kaba kuvvetle aynı`);
    t.esit(gercek.cvd, beklenen.map((x) => [x.time, x.cvd]), `${ad}: CVD çizgisi kaba kuvvetle aynı`);
    // LWC'de i → i+1 parçası i'nin rengini alır: saydam olan, dönemin SON noktası olmalı (yeni dönemin ilki değil).
    const saydam = await s.calistir(() => cvdCizgiSerisi.data().filter((x) => x.color === "transparent").map((x) => x.time));
    const beklenenSaydam = beklenen.filter((x, k) => k + 1 < beklenen.length && DONEM[secenek](beklenen[k + 1].time) !== DONEM[secenek](x.time)).map((x) => x.time);
    t.esit(saydam, beklenenSaydam, `${ad}: saydam yalnız dönemin son noktası (atlama çizilmez, yeni dönemin ilk parçası görünür)`);
    if (secenek !== "hic") t.dogru(beklenenSaydam.length > 0, `${ad}: pencerede en az bir dönem sınırı var (${beklenenSaydam.length})`);
  }

  // Sıfırlamayı Gün'e al ve menüyü kapat.
  await s.ogeyeTikla('[name="cvd-sifirlama"][value="gun"]');
  await s.kare(2);
  await menuKapat();

  // ─── 5. Replay: geleceği görmeme, artımlı güncelleme, geri alma ───────────
  const i0 = await s.calistir(() => durum.i);
  const oncekiSon = await s.calistir(() => cvdCizgiSerisi.data().slice(-15).map((x) => [x.time, x.value]));
  await s.calistir(() => {
    for (let k = durum.i + 1; k < durum.mumlar.length; k++) {
      durum.mumlar[k][6] = durum.mumlar[k][5] * 100 + 1e6;
    }
    gosterge.bul("cvd").kur();
  });
  await s.kare(2);
  t.esit(await s.calistir(() => cvdCizgiSerisi.data().slice(-15).map((x) => [x.time, x.value])), oncekiSon,
    "gelecekteki mumların alıcı hacmi değiştirilince CVD değişmez");

  // Karşı kontrol: son açık mumun (durum.i) alıcı hacmini değiştirince CVD değişir.
  const asilSonAlici = await s.calistir(() => durum.mumlar[durum.i][6]);
  await s.calistir((v) => {
    durum.mumlar[durum.i][6] = v + 50000;
    gosterge.bul("cvd").kur();
  }, asilSonAlici);
  await s.kare(2);
  t.dogru(await s.calistir((once) => cvdCizgiSerisi.data().at(-1).value !== once, oncekiSon.at(-1)[1]),
    "karşı kontrol: son açık mumun alıcı hacmi değişince CVD değişir");

  // Veriyi temiz sürüm 2'ye döndür ve 4 mum ilerle (artımlı = baştan hesap).
  await surum2Yukle();
  await s.kare(2);
  for (let k = 0; k < 4; k++) await s.tus("ArrowRight");
  await s.kare(2);
  const i1 = await s.calistir(() => durum.i);
  t.esit(i1, i0 + 4, "4 mum ilerlendi");
  const artimli = await s.calistir(() => ({
    delta: cvdDeltaSerisi.data().slice(-10).map((x) => [x.time, x.value]),
    cvd: cvdCizgiSerisi.data().slice(-10).map((x) => [x.time, x.value]),
  }));
  await s.calistir(() => gosterge.bul("cvd").kur());
  await s.kare(2);
  const bastan = await s.calistir(() => ({
    delta: cvdDeltaSerisi.data().slice(-10).map((x) => [x.time, x.value]),
    cvd: cvdCizgiSerisi.data().slice(-10).map((x) => [x.time, x.value]),
  }));
  t.esit(artimli, bastan, "mum() artımlı güncelleme = cvdKur() baştan hesap (bit bit)");

  // Canlı mod: sonMum() yolu (yalnız son mum) baştan hesapla aynı sonucu verir; Gün ve Hiç kipinde.
  for (const sif of ["gun", "hic"]) {
    const sonuc = await s.calistir((sif) => {
      ayar.cvdSifirlama = sif;
      const g = gosterge.bul("cvd");
      g.kur();
      // Toplama sırası farklı olduğundan son bitlerde kayan nokta farkı olabilir: 6 basamağa yuvarlanır.
      const yv = (v) => Math.round(v * 1e6) / 1e6;
      const oku = () => ({ d: cvdDeltaSerisi.data().slice(-5).map((x) => [x.time, yv(x.value)]), c: cvdCizgiSerisi.data().slice(-5).map((x) => [x.time, yv(x.value), x.color || null]) });
      const m = durum.mumlar[durum.i];
      const eski = m[6];
      const sonlar = [];
      for (const v of [eski + 7, eski * 0.5, eski + 3]) {
        m[6] = v;
        g.sonMum();
        const hizli = oku();
        const hizliCvd = cvdSon.cvd;
        g.kur();
        sonlar.push([hizli, oku(), Math.abs(hizliCvd - cvdSon.cvd) < 1e-6]);
      }
      m[6] = eski;
      g.kur();
      return sonlar;
    }, sif);
    t.esit(sonuc.map((x) => x[0]), sonuc.map((x) => x[1]), `sonMum (${sif}): değer tam hesapla aynı`);
    t.esit(sonuc.map((x) => x[2]), [true, true, true], `sonMum (${sif}): cvdSon tam hesapla aynı`);
  }
  await s.calistir(() => { ayar.cvdSifirlama = "gun"; gosterge.bul("cvd").kur(); });
  await s.kare(2);

  // Bir mum geri (←)
  await s.tus("ArrowLeft");
  await s.kare(2);
  t.esit(await s.calistir(() => [durum.i, cvdCizgiSerisi.data().at(-1).time === durum.mumlar[durum.i][0]]),
    [i1 - 1, true], "bir mum geri alınınca son CVD noktası yeni durum.i'ye döner");

  // Artımlı ilerleme gün sınırını geçince önceki günün son noktası saydamlaşır; renkler dahil baştan hesapla aynı.
  const adim = await s.calistir(() => {
    const g = (ts) => Math.floor(ts / 86400), k0 = g(durum.mumlar[durum.i][0]);
    let j = durum.i + 1;
    while (j < durum.mumlar.length && g(durum.mumlar[j][0]) === k0) j++;
    return j - durum.i + 1; // yeni günün ilk iki mumu açılsın
  });
  t.dogru(adim >= 2 && adim <= 120, `gün sınırına ${adim} mum`);
  for (let k = 0; k < adim; k++) await s.tus("ArrowRight");
  await s.kare(2);
  const renkliOku = () => s.calistir(() => cvdCizgiSerisi.data().slice(-30).map((x) => [x.time, Math.round(x.value * 1e6) / 1e6, x.color ?? null]));
  const artimliRenk = await renkliOku();
  await s.calistir(() => gosterge.bul("cvd").kur());
  await s.kare(2);
  t.esit(artimliRenk, await renkliOku(), "gün sınırı geçilince artımlı güncelleme = baştan hesap (renkler dahil)");
  const sinir = artimliRenk.findIndex((x, k) => k > 0 && DONEM.gun(x[0]) !== DONEM.gun(artimliRenk[k - 1][0]));
  t.esit([artimliRenk[sinir - 1][2], artimliRenk[sinir][2]], ["transparent", null], "artımlıda önceki günün son noktası saydam, yeni günün ilki değil");

  // ─── 6. Tema değişimi ──────────────────────────────────────────────────────
  await s.tema(true);
  await s.kare(2);
  const koyuRenk = await s.calistir(() => [
    cvdCizgiSerisi.options().color,
    masaRengi("gosterge-4"),
    cvdDeltaSerisi.data().find((x) => Number(x.value) > 0)?.color || null,
    cvdDeltaSerisi.data().find((x) => Number(x.value) < 0)?.color || null,
    masaRgba(masaRengi("kazanc"), 0.4),
    masaRgba(masaRengi("zarar"), 0.4),
  ]);
  t.esit(koyuRenk[0], koyuRenk[1], "koyu temada CVD çizgisi --m-gosterge-4");
  t.esit([koyuRenk[2], koyuRenk[3]], [koyuRenk[4], koyuRenk[5]], "koyu temada delta çubukları soluk --m-kazanc / --m-zarar");

  await s.tema(false);
  await s.kare(2);
  const acikRenk = await s.calistir(() => [cvdCizgiSerisi.options().color, masaRengi("gosterge-4")]);
  t.esit(acikRenk[0], acikRenk[1], "açık temada CVD çizgisi --m-gosterge-4");
  t.dogru(koyuRenk[0] !== acikRenk[0], "tema değişince CVD rengi güncellenir");

  // ─── 7. Kapatma, tekrar açma ve kalıcılık ──────────────────────────────────
  await menuAc();
  await s.ogeyeTikla('[name="cvd-sifirlama"][value="hafta"]');
  await s.kare(2);
  await s.ogeyeTikla("#cvd-ac");
  await s.kare(2);
  d = await bolmeDurumu();
  t.esit([d.bolmeSayisi, d.anaSeriSayisi, await s.calistir(() => [cvdDeltaSerisi, cvdCizgiSerisi, mumSerisi.data().length === durum.bitis - durum.ofset + 1])],
    [1, ilkAnaSeri, [null, null, true]], "kapatılınca alt bölme kaldırılır, ana grafik serileri bozulmadan kalır");
  await menuKapat();

  await s.tus("ArrowRight");
  await s.kare(2);
  t.esit((await bolmeDurumu()).bolmeSayisi, 1, "kapalıyken yeni mum gelince bölme açılmaz");

  await menuAc();
  await s.ogeyeTikla("#cvd-ac");
  await s.kare(2);
  t.esit((await bolmeDurumu()).bolmeSayisi, 2, "tekrar açılınca alt bölme geri gelir");
  await menuKapat();

  t.esit(await depoOku(s, DEPO.ayar), { gosterge: { cvd: true }, cvdSifirlama: "hafta" },
    "açık durumu ve sıfırlama seçimi ayar deposunda saklanır");

  await yenile(s);
  t.esit(await s.calistir(() => [
    gosterge.acik("cvd"),
    ayar.cvdSifirlama,
    document.querySelector("#cvd-ac").checked,
    document.querySelector('[name="cvd-sifirlama"][value="hafta"]').checked,
  ]), [true, "hafta", true, true], "yenilemede açık durumu ve Hafta sıfırlama seçimi korunur");

  // ─── 8. 1D: günlük sıfırlama anlamsız; haftalığa geçilir, çizgi görünür ────
  await menuAc();
  await s.ogeyeTikla('[name="cvd-sifirlama"][value="gun"]');
  await menuKapat(); // ayar paneli açıkken dışarıdaki ilk tık yalnızca paneli kapatır
  await s.ogeyeTikla('#zd-secici input[value="1D"]');
  await s.kare(4);
  const gunluk = await s.calistir(() => {
    const veri = cvdCizgiSerisi.data();
    return {
      etkin: cvdEtkinSifirlama(),
      secim: ayar.cvdSifirlama,
      gorunen: veri.filter((x) => x.color !== "transparent").length,
      adet: veri.length,
      not: document.querySelector("#cvd-bilgi").textContent,
      gizli: document.querySelector("#cvd-bilgi").hidden,
    };
  });
  t.esit([gunluk.etkin, gunluk.secim], ["hafta", "gun"], "1D'de Gün seçimi haftalığa çevrilir, ayardaki seçim değişmez");
  t.dogru(gunluk.adet > 1 && gunluk.gorunen > gunluk.adet / 2, `1D'de CVD çizgisinin görünür noktaları var (${gunluk.gorunen}/${gunluk.adet})`);
  t.esit([gunluk.gizli, gunluk.not], [false, "1D'de günlük sıfırlama anlamsız; haftalık kullanılıyor"], "1D'de menüde kısa not görünür");
  const kaba1D = await kabaCvd("hafta", await s.calistir(() => durum.ofset), await s.calistir(() => durum.bitis));
  t.esit(await s.calistir(() => cvdCizgiSerisi.data().map((x) => [x.time, x.value])), kaba1D.map((x) => [x.time, x.cvd]), "1D: CVD haftalık kaba kuvvetle aynı");

  // ─── 9. 1W: Gün seçimi zincirlenip sıfırlamasıza iner, bütün çizgi görünür ──
  await s.ogeyeTikla('#zd-secici input[value="1W"]');
  await s.kare(4);
  const haftalik = await s.calistir(() => {
    const veri = cvdCizgiSerisi.data();
    return {
      etkin: cvdEtkinSifirlama(),
      secim: ayar.cvdSifirlama,
      gorunen: veri.filter((x) => x.color !== "transparent").length,
      adet: veri.length,
      not: document.querySelector("#cvd-bilgi").textContent,
    };
  });
  t.esit([haftalik.etkin, haftalik.secim], ["hic", "gun"], "1W'de Gün seçimi sıfırlamasıza iner, ayardaki seçim değişmez");
  t.dogru(haftalik.adet > 1 && haftalik.gorunen === haftalik.adet, `1W'de bütün CVD noktaları görünür (${haftalik.gorunen}/${haftalik.adet})`);
  t.esit(haftalik.not, "1W'de günlük sıfırlama anlamsız; sıfırlamasız kullanılıyor", "1W'de menüde doğru not");
  const kaba1W = await kabaCvd("hic", await s.calistir(() => durum.ofset), await s.calistir(() => durum.bitis));
  const yv = (v) => Math.round(v * 1e4) / 1e4; // sıfırlamasızda toplama sırası farklı (ön toplam): kayan nokta payı
  t.esit(await s.calistir(() => cvdCizgiSerisi.data().map((x) => [x.time, Math.round(x.value * 1e4) / 1e4])), kaba1W.map((x) => [x.time, yv(x.cvd)]), "1W: CVD sıfırlamasız kaba kuvvetle aynı");
  await menuKapat();

  t.esit(s.hatalar, [], "sayfada hata yok");
};
