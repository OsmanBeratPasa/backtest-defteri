"use strict";

// Osman'ın tarayıcısında önceki sürümlerden kalan gerçek veri var: çizimler, ayarlar, replay konumu, oturum,
// defter. Bu takım tarayıcı deposunu ESKİ biçimde (Tur 4 sonundaki hâliyle) yazar ve sayfayı açar: her şey
// olduğu gibi gelmeli, hiçbir şey kaybolmamalı. Depo anahtarları ve biçimleri değişirse bu takım kırılır.
const { DEPO, SAAT, ac, yenile, depoOku, nokta, fiyat, zamanIndeksi, bildirimler, gorunur, metin, cizimListesi } = require("./_yardimci");

module.exports = async (t) => {
  const S = 14400, T = (k) => SAAT - k * S; // SAAT'ten k mum (4h) önce
  const FIB = {
    seviyeler: [
      { d: 0, renk: "#787b86", acik: true }, { d: 0.5, renk: "#4caf50", acik: false },
      { d: 0.618, renk: "#112233", acik: true }, { d: 0.705, renk: "#00bcd4", acik: true }, { d: 1, renk: "#787b86", acik: true },
    ],
    fiyat: false, dolgu: true, uzat: true, ters: true,
  };
  const AYAR = { vwap: false, rvwap: true, capa: { "4h": "hafta", "1h": "ay" }, rvwapPencere: "7", fib: FIB, stratejiId: "s1", kartKucuk: true };
  const CIZIMLER = {
    BTCUSDT: [
      { id: "y1", tur: "yatay", n: [{ t: T(70), p: 45250.5 }] },
      { id: "p1", tur: "polyline", n: [{ t: T(140), p: 43000 }, { t: T(130), p: 42000 }, { t: T(120), p: 43000 }], kapali: true },
      { id: "p2", tur: "polyline", n: [{ t: T(112), p: 42500 }, { t: T(104), p: 41800 }] },
      { id: "k1", tur: "kutu", n: [{ t: T(100), p: 44500 }, { t: T(85), p: 43500 }] },
      { id: "f1", tur: "fib", n: [{ t: T(60), p: 42000 }, { t: T(45), p: 44800 }] },
      { id: "a1", tur: "avwap", n: [{ t: T(30), p: 43900 }] },
      { id: "l1", tur: "long", durum: "kapali", kilit: true, kilitli: true, zd: "4h", stratejiId: "s1", girisMumu: T(26),
        n: [{ t: T(25), p: 43800 }, { t: T(15), p: 45000 }, { t: T(15), p: 43200 }], cikis: 45000, cikisT: T(18), neden: "hedef", islemId: "eski1" },
      { id: "s2", tur: "short", durum: "acik", kilit: true, zd: "4h", stratejiId: "s1", girisMumu: T(1), not: "eski not",
        n: [{ t: T(0), p: 46100 }, { t: T(-30), p: 40000 }, { t: T(-30), p: 52000 }] },
    ],
    ETHUSDT: [{ id: "e1", tur: "yatay", n: [{ t: T(50), p: 2300 }] }],
  };
  const DEFTER = {
    stratejiler: [{ id: "s1", ad: "Kırılım", kart: "H3" }, { id: "s2", ad: "Geri çekilme" }],
    islemler: [{ id: "eski1", olusturma: 1704000000000, stratejiId: "s1", parite: "BTCUSDT", zd: "4h", tarih: "2024-01-05", yon: "long",
                 giris: 43800, stop: 43200, hedef: 45000, cikis: 45000, link: "", not: "Replay · hedef" }],
  };
  const OTURUM = { islemler: [{ id: "eski1", yon: "long", giris: 43800, stop: 43200, hedef: 45000, cikis: 45000 }] };
  const KONUM = { parite: "BTCUSDT", zd: "4h", replay: true, saat: SAAT };

  const s = await ac(t, { [DEPO.ayar]: AYAR, [DEPO.cizim]: CIZIMLER, [DEPO.defter]: DEFTER, [DEPO.oturum]: OTURUM, [DEPO.konum]: KONUM });
  const anahtarlar = () => s.calistir(() => Object.keys(localStorage).sort());
  const BES_ANAHTAR = Object.values(DEPO).sort();

  // Sayfa açılınca hiçbir şey kaybolmadı, depo aynen duruyor.
  const kontrol = async (ad) => {
    t.esit(await s.calistir(() => [durum.parite, durum.zd, durum.replay, replaySaati()]), ["BTCUSDT", "4h", true, SAAT], `${ad}: replay konumu`);
    t.esit(await cizimListesi(s, "BTCUSDT"), CIZIMLER.BTCUSDT, `${ad}: BTCUSDT çizimleri aynen`);
    t.esit(await cizimListesi(s, "ETHUSDT"), CIZIMLER.ETHUSDT, `${ad}: öbür paritenin çizimleri aynen`);
    t.esit(await depoOku(s, DEPO.cizim), CIZIMLER, `${ad}: depodaki çizim kaydı değişmedi`);
    t.esit(await depoOku(s, DEPO.defter), DEFTER, `${ad}: defter değişmedi`);
    t.esit(await anahtarlar(), BES_ANAHTAR, `${ad}: depoda yalnızca bilinen beş anahtar`);
    // Göstergeler: VWAP kapalı, RVWAP açık ve 7 gün, 4h'in dönemi hafta.
    t.esit(await s.calistir(() => [vwapSerisi.options().visible, vwapSerisi.data().length, document.querySelector("#vwap-ac").checked]), [false, 0, false], `${ad}: kapalı VWAP kapalı`);
    t.esit(await s.calistir(() => [rvwapSerisi.options().visible, rvwapSerisi.data().length === durum.bitis - durum.ofset + 1, document.querySelector("#rvwap-ac").checked]), [true, true, true], `${ad}: açık Rolling VWAP açık`);
    t.esit(await s.calistir(() => [document.querySelector('[name="vwap-capa"]:checked').value, document.querySelector('[name="rvwap-pencere"]:checked').value]), ["hafta", "7"], `${ad}: dönem ve pencere seçimi`);
    t.esit(await metin(s, "#rvwap-bilgi"), "Son 7 gün · en az 10 mum", `${ad}: RVWAP açıklaması`);
    // Fibonacci ayarı.
    t.esit(await s.calistir(() => JSON.parse(JSON.stringify(fibAyar()))), FIB, `${ad}: Fibonacci ayarı aynen`);
    t.esit(await s.calistir(() => fibSeviyeleri()), [[0, "#787b86"], [0.618, "#112233"], [0.705, "#00bcd4"], [1, "#787b86"]], `${ad}: Fibonacci'nin açık seviyeleri`);
    // Strateji, açık işlem, kart (küçük), oturum.
    t.esit(await s.calistir(() => [document.querySelector("#strateji").value, document.querySelector("#strateji").disabled]), ["s1", true], `${ad}: strateji seçili ve (açık işlem var) kilitli`);
    t.esit([await gorunur(s, "#islem-karti"), await s.calistir(() => !!document.querySelector('#islem-karti [data-kart="buyut"]'))], [true, true], `${ad}: açık işlem kartı görünür ve küçük`);
    t.esit(await s.calistir(() => ["sayi", "oran", "net"].map((a) => document.querySelector(`[data-oturum="${a}"]`).textContent)), ["1 işlem", "%100", "+1,27R"], `${ad}: oturum özeti`);
  };
  await kontrol("açılış");

  // Her çizim kendi yerinde: ortasına denk gelen ekran noktası o çizime isabet ediyor (yatay ve çapalı VWAP ayrıca).
  const isabet = async (c) => {
    const j0 = await zamanIndeksi(s, c.n[0].t), j1 = await zamanIndeksi(s, (c.n[1] || c.n[0]).t);
    return s.calistir((id, j0, j1) => {
      const c = cizim.depo[durum.parite].find((v) => v.id === id), son = c.n[1] || c.n[0];
      return !!cizim.turler[c.tur].isabet(c, (diziX(j0) + diziX(j1)) / 2, (mumSerisi.priceToCoordinate(c.n[0].p) + mumSerisi.priceToCoordinate(son.p)) / 2);
    }, c.id, j0, j1);
  };
  for (const c of CIZIMLER.BTCUSDT.filter((x) => x.tur !== "avwap" && x.id !== "p1")) t.esit(await isabet(c), true, `${c.tur} (${c.id}) çizimi yerinde`);
  // Çapalı VWAP: son değeri çapadan kaba kuvvetle.
  t.yakin(await s.calistir(() => cizim.turler.avwap.eksen(cizim.depo.BTCUSDT.find((c) => c.id === "a1")).p), await s.calistir((capaT) => {
    const m = durum.mumlar;
    let pv = 0, v = 0;
    for (let j = m.findIndex((x) => x[0] === capaT); j <= durum.i; j++) { const tipik = (m[j][2] + m[j][3] + m[j][4]) / 3; pv += tipik * m[j][5]; v += m[j][5]; }
    return pv / v;
  }, T(30)), 1e-9, "çapalı VWAP eski çapadan hesaplanıyor");
  // Kutu tıklanınca seçilir; kapanmış pozisyon kilitli.
  const i0 = await s.calistir(() => durum.i);
  let p = await nokta(s, i0 - 92, 44000);
  await s.tikla(p.x, p.y);
  t.esit(await s.calistir(() => [cizim.secili, document.querySelector("#cizim-cubugu span").textContent.trim()]), ["k1", "Dikdörtgen"], "eski kutu tıklanıp seçilir");
  p = await nokta(s, i0 - 20, 44000);
  await s.tikla(p.x, p.y);
  t.esit(await s.calistir(() => [cizim.secili, document.querySelector("#cizim-cubugu span").textContent.trim()]), ["l1", "Long · kapandı"], "eski kapanmış pozisyon seçilir");
  await s.surukle(p.x, p.y, p.x + 40, p.y + 40);
  t.esit((await cizimListesi(s)).find((c) => c.id === "l1"), CIZIMLER.BTCUSDT[6], "kapanmış pozisyon sürüklenmez");
  await s.tus("Escape");

  // Yenileme: yine aynı.
  await yenile(s);
  await kontrol("yenileme");

  // Kullanmaya devam: ayar kaydı tetiklenir (kart açılır), mum ilerler, açık işlem elle kapanır.
  await s.ogeyeTikla('#islem-karti [data-kart="buyut"]');
  // Eski açık işlem (alanlar: durum "acik", kilit true; ilkStop, emir yok) yeni kurallarla açık işlem sayılır:
  // giriş taşınmaz, stop ve hedef taşınır, 1R o anki (kayıttaki) stoptan ölçülür ve deftere o yazılır.
  const s2 = async () => (await cizimListesi(s)).find((c) => c.id === "s2");
  const kartta = (secici) => s.calistir((sc) => { const el = document.querySelector(`#islem-karti ${sc}`); return el ? [el.value ?? el.textContent, !!el.disabled] : null; }, secici);
  t.esit([await metin(s, '#islem-karti [data-deger="durum"]'), await s.calistir(() => document.querySelector("#islem-karti").dataset.durum)], ["Açık", "acik"], "eski açık işlem açık işlem olarak sürüyor (rozet: Açık)");
  t.dogru((await metin(s, '#islem-karti [data-deger="aciklama"]')).includes("Giriş kilitli"), "eski açık işlemde giriş kilitli");
  t.esit([await kartta('[data-seviye="giris"]'), await kartta('[data-seviye="stop"]'), await kartta('[data-seviye="hedef"]'), await metin(s, '#islem-karti [data-deger="risk"]')],
    [["46100.00", true], ["52000.00", false], ["40000.00", false], "5900.00"], "kart: giriş kutusu kapalı, stop ve hedef açık, 1R kayıttaki stoptan");
  t.esit(await s2(), CIZIMLER.BTCUSDT[7], "kart açılınca eski kayıt değişmedi");
  t.esit(await s.calistir(() => document.querySelector("#islem-not").value), "eski not", "işlem notu yerinde");
  // Kutunun içindeki bir yer (sayfa pikseli): x sol kenardan sağa `oran`, y = p fiyatı.
  const kutuda = async (oran, p) => {
    await s.kare(3);
    const c = await s2();
    return s.calistir((t0, t1, oran, p) => {
      const r = document.querySelector("#grafik").getBoundingClientRect(), x0 = xHesapla(t0), x1 = xHesapla(t1);
      return { x: Math.round(r.left + x0 + (x1 - x0) * oran), y: Math.round(r.top + mumSerisi.priceToCoordinate(p)) };
    }, c.n[0].t, c.n[1].t, oran, p);
  };
  const surukle = async (x, y, dy) => {
    await s.bekleKosul((x, y) => !document.elementFromPoint(x, y)?.closest("#toast"), { ad: "bildirim kalktı", sure: 9000 }, x, y);
    const dp = (await fiyat(s, y + dy)) - (await fiyat(s, y));
    await s.surukle(x, y, x, y + dy);
    await s.kare(3);
    return dp;
  };
  // Giriş çizgisi sürüklenmez.
  let yer = await kutuda(0.1, 46100);
  await surukle(yer.x, yer.y, 40);
  t.esit(await s2(), CIZIMLER.BTCUSDT[7], "eski açık işlemde giriş sürüklenmez");
  // Stop çizgisi fareyle taşınır: ilk stop = taşımadan önceki (kayıttaki) stop.
  yer = await kutuda(0.1, 52000);
  const dp = await surukle(yer.x, yer.y, 30);
  let c = await s2();
  t.dogru(dp < 0 && Math.abs(c.n[2].p - (52000 + dp)) <= 1e-9 * 52000 && c.ilkStop === 52000 && c.n[0].p === 46100 && c.n[1].p === 40000 && c.kilit === true && c.durum === "acik" && !c.bekliyor,
    `eski açık işlemde stop taşınır; ilk stop kayıttaki stop olur (${JSON.stringify(c)})`);
  t.esit([await metin(s, '#islem-karti [data-deger="risk"]'), await s.calistir(() => document.querySelector('#islem-karti [data-satir="stopta"]').hidden)], ["5900.00", false], "stop taşınınca 1R değişmez; \"Stopta çıkış\" satırı görünür");
  // Hedef karttan taşınır.
  await s.ogeyeTikla('#islem-karti [data-seviye="hedef"]');
  await s.calistir(() => document.activeElement.select());
  await s.yaz("41000");
  await s.tus("Enter");
  await s.kare(2);
  const sonStop = c.n[2].p;
  c = await s2();
  t.esit([c.n[1].p, c.n[2].p, c.ilkStop, c.n[0].p], [41000, sonStop, 52000, 46100], "eski açık işlemde hedef karttan taşınır");
  await s.tus("ArrowRight");
  c = await s2();
  t.esit([await s.calistir(() => durum.i), c.durum, c.kilit, c.ilkStop, c.n[2].p, c.n[1].p, c.n[0].p, c.girisMumu], [i0 + 1, "acik", true, 52000, sonStop, 41000, 46100, T(1)], "mum ilerledi, eski açık işlem (seviyeler uzak) açık kaldı; giriş ve ilk stop yerinde");
  await s.ogeyeTikla('#islem-karti [data-kart="kapat"]');
  const d = await depoOku(s, DEPO.defter);
  t.esit([d.islemler.length, d.islemler[0], d.stratejiler], [2, DEFTER.islemler[0], DEFTER.stratejiler], "kapanan işlem deftere eklendi; eski kayıtlar ve stratejiler aynen");
  t.esit([d.islemler[1].yon, d.islemler[1].giris, d.islemler[1].stop, d.islemler[1].hedef, d.islemler[1].stratejiId, d.islemler[1].not], ["short", 46100, 52000, 41000, "s1", "Replay · elle kapatıldı · stop taşındı · eski not"], "eski açık işlemin kaydı: stop = ilk (kayıttaki) stop, tarih alanları yerinde");
  t.esit(d.islemler[1].tarih, new Date(T(1) * 1000).toISOString().slice(0, 10), "eski açık işlemin kayıt tarihi giriş mumunun günü");
  t.dogru((await bildirimler(s)).some((b) => b.includes("deftere yazıldı")), "kapanış bildirimi");
  t.esit(await anahtarlar(), BES_ANAHTAR, "kullanımdan sonra da depoda yalnızca beş anahtar");

  // Kaydedilmiş ayarla yeniden açılış: kullanıcının seçimleri duruyor.
  await yenile(s);
  t.esit(await s.calistir(() => [vwapSerisi.options().visible, rvwapSerisi.options().visible, document.querySelector('[name="vwap-capa"]:checked').value, document.querySelector('[name="rvwap-pencere"]:checked').value]),
    [false, true, "hafta", "7"], "ayar yeniden kaydedildikten sonra gösterge seçimleri aynı");
  t.esit(await s.calistir(() => JSON.parse(JSON.stringify(fibAyar()))), FIB, "ayar yeniden kaydedildikten sonra Fibonacci ayarı aynı");
  t.esit(await s.calistir(() => document.querySelector("#strateji").value), "s1", "strateji seçimi aynı");
  const kayitliAyar = await depoOku(s, DEPO.ayar);
  t.esit([kayitliAyar.capa, kayitliAyar.rvwapPencere, kayitliAyar.stratejiId, kayitliAyar.kartKucuk], [AYAR.capa, "7", "s1", false], "ayar deposunda dönem, pencere, strateji, kart tercihi");
  // 1h'e geçince 1h için saklanan dönem (ay) gelir.
  await s.ogeyeTikla('#zd-secici input[value="1h"]');
  await s.bekleKosul(() => durum.zd === "1h" && !!durum.mumlar, { ad: "1h" });
  await s.kare(2);
  t.esit(await s.calistir(() => document.querySelector('[name="vwap-capa"]:checked').value), "ay", "zaman dilimi başına saklanan dönem");

  t.esit(s.hatalar, [], "sayfada hata yok");
};
