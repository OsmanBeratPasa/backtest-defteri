"use strict";

// Hacim profili: görünen aralık göstergesi (menüden aç/kapa, ayarlar, değerler hacimProfili ile aynı, alt dilim
// verisi, replay'de sızıntı yok, kaydırırken hesap sayısı) ve sabit aralık çizim aracı.
const { DEPO, replayKonumu, ac, yenile, veriBekle, gorunur, metin, bildirimler } = require("./_yardimci");

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });

  const menuAc = async () => {
    if (!(await s.calistir(() => document.querySelector("#gosterge-menu").matches(":popover-open")))) await s.ogeyeTikla("#gostergeler");
  };
  const menuKapat = async () => {
    if (await s.calistir(() => document.querySelector("#gosterge-menu").matches(":popover-open"))) await s.tus("Escape");
    await s.calistir(() => { if (typeof pencere !== "undefined") pencere.kapat(); document.activeElement.blur(); });
  };
  // Göstergenin sayfada tuttuğu son hesap (diziler düz diziye çevrilir).
  const durumu = () => s.calistir(() => {
    const g = hpGosterge, p = g.profil;
    return {
      bas: g.bas, bit: g.bit, t0: g.t0, t1: g.t1, zd: g.zd, bekliyor: g.bekliyor, hesap: g.hesapSayisi, i: durum.i,
      profil: p && { ...p, toplam: [...p.toplam], alis: [...p.alis], satis: [...p.satis] },
    };
  });
  // Bağımsız hesap: verilen dilimin mumlarından, açılışı ≥ t0 ve kapanışı ≤ t1 olanlar elle süzülür (sayfadaki
  // ikili aramadan ve replay kesmesinden bağımsız), sonra saf hacimProfili.
  const bagimsiz = (zd, t0, t1, secenek) => s.calistir((zd, t0, t1, secenek) => {
    const sure = ZD[zd], m = window.VERI[`${durum.parite}_${zd}`].filter((x) => x[0] >= t0 && x[0] + sure <= t1);
    const p = hacimProfili(m, 0, m.length - 1, secenek);
    return { ...p, toplam: [...p.toplam], alis: [...p.alis], satis: [...p.satis] };
  }, zd, t0, t1, secenek);
  const ALANLAR = ["mumSayisi", "alt", "ust", "adim", "satirSayisi", "hacim", "pocSatir", "poc", "vaAltSatir", "vaUstSatir", "vah", "val", "vaHacim", "toplam", "alis", "satis"];
  const sec = (p) => Object.fromEntries(ALANLAR.map((a) => [a, p?.[a]]));
  const ayni = async (ad, secenek = { satir: 24, degerAlani: 0.7 }) => {
    const d = await durumu();
    t.dogru(!!d.profil && d.profil.satirSayisi > 0, `${ad}: profil var`);
    t.esit(sec(d.profil), sec(await bagimsiz(d.zd, d.t0, d.t1, secenek)), `${ad}: değerler bağımsız hesapla (${d.zd} mumları) aynı`);
    return d;
  };
  const ekseniBekle = () => s.kare(3);

  // ─── Varsayılan: kapalı ────────────────────────────────────────────────────
  t.esit(await s.calistir(() => [gosterge.acik("hacim-profili"), hpGosterge.profil, hpGosterge.hesapSayisi, hpVeri.hesapSayisi, window.VERI.BTCUSDT_15m === undefined]),
    [false, null, 0, 0, true], "ilk açılışta kapalı: hesap yok, ince veri istenmedi");
  await menuAc();
  t.esit(await s.calistir(() => [document.querySelector("#hacim-profili-ac").checked, document.querySelector('[name="hp-satir"]:checked').value,
    document.querySelector("#hp-deger").value, document.querySelector("#hp-genislik").value, document.querySelector("#hp-ayrim").checked]),
    [false, "24", "70", "30", true], "menü: kapalı, 24 satır, %70, genişlik %30, ayrım açık");
  t.esit(await metin(s, "#hp-bilgi"), "Kapalı", "bilgi satırı: Kapalı");
  t.esit(await s.calistir(() => [...document.querySelectorAll("#gosterge-menu [data-gosterge]")].map((e) => e.dataset.gosterge)), ["sma", "ema", "boll", "supertrend", "vwap", "rvwap", "hacim-profili", "market-profili", "hacim-ort", "cvd", "rsi", "macd", "stochrsi", "atr", "footprint", "likidasyon", "likidasyon-harita", "killzone", "quarterly", "barbar-levels"], "pencerede türüne göre (Hacim ve VWAP'ın üçüncüsü)");

  // ─── Aç: önce grafiğin kendi mumlarıyla, 15m gelince yenilenir ─────────────
  await s.ogeyeTikla("#hacim-profili-ac");
  await s.bekleKosul(() => !!hpGosterge.profil && hpGosterge.zd === "15m" && !hpGosterge.bekliyor, { ad: "15m verisiyle profil" });
  let d = await ayni("açılınca");
  t.esit([d.zd, d.bit, d.t1], ["15m", d.i, await s.calistir(() => replaySaati())], "replay'de son görünen mum açılmış son mum, aralık replay saatinde biter");
  t.esit(await s.calistir(() => { const r = gorunenDizi(); return [Math.max(0, Math.ceil(r.from)), Math.min(durum.i, Math.floor(r.to))]; }), [d.bas, d.bit], "aralık = ekranda görünen açılmış mumlar");
  t.dogru(d.hesap >= 2, `veri gelince yeniden hesaplandı (${d.hesap} hesap)`);
  t.dogru(d.profil.val < d.profil.poc && d.profil.poc < d.profil.vah, "VAL < POC < VAH");
  t.esit(await metin(s, "#hp-bilgi"), `Görünen ${d.bit - d.bas + 1} mum · 15m mumlarından hesaplandı`, "bilgi satırı");
  await menuKapat();
  await ekseniBekle();
  await s.tema(true);
  await s.kare(4);
  await s.ekranGoruntusu(t.cikti("hacim-gosterge-koyu.png"));
  await s.tema(false);
  await s.kare(4);
  await s.ekranGoruntusu(t.cikti("hacim-gosterge-acik.png"));

  // ─── Replay'de sızıntı yok ─────────────────────────────────────────────────
  // 1) Profil, yalnızca replay saatine kadar KAPANMIŞ 15m mumlarından bağımsız hesaplananla aynı (yukarıda: t1 =
  //    replay saati). 2) Replay saatinden sonra kapanan bütün mumların (her dilimde) hacmi ve fiyatı değiştirilir;
  //    önbellek bırakılıp yeniden hesaplanınca sonuç değişmez.
  const gelecekBoz = (kat) => s.calistir((kat) => {
    const saat = replaySaati();
    let n = 0;
    for (const [anahtar, m] of Object.entries(window.VERI)) {
      const sure = ZD[anahtar.split("_")[1]];
      for (const x of m) if (x[0] + sure > saat) { x[5] *= kat; x[2] *= kat; n++; }
    }
    gosterge.bul("hacim-profili").kur(); // önbelleği bırakır
    return n;
  }, kat);
  const once = await durumu();
  const bozulan = await gelecekBoz(7);
  await s.kare(3);
  let sonra = await durumu();
  t.dogru(bozulan > 1000 && sonra.hesap > once.hesap, `gelecekteki ${bozulan} mum değiştirildi ve profil yeniden hesaplandı`);
  t.esit(sec(sonra.profil), sec(once.profil), "sızıntı yok: gelecekteki mumların hacmi ve fiyatı değişince profil değişmez");
  // Karşı kontrol: geçmişteki tek bir mumun hacmi değişince profil değişir (test gerçekten ölçüyor).
  await s.calistir(() => { const m = window.VERI.BTCUSDT_15m, saat = replaySaati(); const x = m.findLast((x) => x[0] + 900 <= saat); x[5] *= 50; gosterge.bul("hacim-profili").kur(); });
  await s.kare(3);
  t.dogru((await durumu()).profil.hacim > once.profil.hacim, "karşı kontrol: açılmış son 15m mumunun hacmi değişince profil değişir");
  await s.calistir(() => { const m = window.VERI.BTCUSDT_15m, saat = replaySaati(); const x = m.findLast((x) => x[0] + 900 <= saat); x[5] /= 50; });
  await gelecekBoz(1 / 7);
  await s.kare(3);
  t.esit(sec((await durumu()).profil), sec(once.profil), "veri eski hâline döndü");

  // Yeni mum: profil bir grafik mumu (16 adet 15m mumu) büyür, yine yalnızca kapanmış mumlardan.
  await s.tus("ArrowRight");
  await s.kare(3);
  d = await ayni("yeni mumdan sonra");
  t.esit([d.bit, d.t1, d.profil.mumSayisi - once.profil.mumSayisi + (d.bas - once.bas) * 16], [once.i + 1, once.t1 + 14400, 16], "yeni mum açılınca aralık bir mum uzar");

  // ─── Fiyat ölçeği: profil otomatik ölçeği değiştirmez ──────────────────────
  const olcek = () => s.calistir(() => [mumSerisi.coordinateToPrice(100), mumSerisi.coordinateToPrice(600)]);
  const olcekAcik = await olcek();
  await menuAc();
  await s.ogeyeTikla("#hacim-profili-ac");
  await s.kare(3);
  t.esit(await s.calistir(() => [gosterge.acik("hacim-profili"), hpGosterge.profil, hpKatmani.priceAxisViews().length]), [false, null, 0], "kapatınca profil ve eksen etiketleri kalkar");
  t.esit(await olcek(), olcekAcik, "gösterge açıkken ve kapalıyken fiyat ölçeği aynı");
  const kapaliHesap = (await durumu()).hesap;
  await menuKapat();
  await s.tus("ArrowRight");
  await s.kare(3);
  t.esit((await durumu()).hesap, kapaliHesap, "kapalıyken hesap yapılmaz");

  // ─── Ayarlar (gerçek fareyle) ──────────────────────────────────────────────
  await menuAc();
  await s.ogeyeTikla("#hacim-profili-ac");
  await s.ogeyeTikla('[name="hp-satir"][value="96"]');
  await s.kare(3);
  d = await ayni("96 satır", { satir: 96, degerAlani: 0.7 });
  t.esit(d.profil.satirSayisi, 96, "satır sayısı 96");
  const yaz = async (secici, deger) => { await s.ogeyeTikla(secici, { sayi: 3 }); await s.yaz(deger); await s.kare(3); };
  await yaz("#hp-deger", "40");
  d = await ayni("değer alanı %40", { satir: 96, degerAlani: 0.4 });
  const dar = d.profil.vah - d.profil.val;
  await yaz("#hp-deger", "5");
  t.esit(await s.calistir(() => [document.querySelector("#hp-deger").classList.contains("hatali"), ayar.hacimProfili.degerAlani]), [true, 40], "geçersiz değer (5) uygulanmaz, kutu kızarır");
  await yaz("#hp-deger", "90");
  d = await ayni("değer alanı %90", { satir: 96, degerAlani: 0.9 });
  t.dogru(d.profil.vah - d.profil.val > dar, "değer alanı büyüyünce VAH–VAL aralığı genişler");
  t.dogru(d.profil.vaHacim >= 0.9 * d.profil.hacim * (1 - 1e-9), "değer alanı hacmin en az %90'ı");
  const hesapOnce = d.hesap;
  await yaz("#hp-genislik", "45");
  await s.ogeyeTikla("#hp-ayrim");
  await s.kare(3);
  t.esit(await s.calistir(() => ayar.hacimProfili), { satir: 96, degerAlani: 90, genislik: 45, ayrim: false }, "ayarlar ayar.hacimProfili'nde");
  t.esit((await durumu()).hesap, hesapOnce, "genişlik ve ayrım yalnızca çizimi değiştirir (yeniden hesap yok)");
  await menuKapat();
  await s.kare(3);
  await s.ekranGoruntusu(t.cikti("hacim-gosterge-96-ayrimsiz.png"));

  // Yenilemede korunur.
  await yenile(s);
  await s.bekleKosul(() => !!hpGosterge.profil && !hpGosterge.bekliyor, { ad: "yenilemeden sonra profil" });
  t.esit(await s.calistir(() => [gosterge.acik("hacim-profili"), document.querySelector("#hacim-profili-ac").checked, document.querySelector('[name="hp-satir"]:checked').value,
    document.querySelector("#hp-deger").value, document.querySelector("#hp-genislik").value, document.querySelector("#hp-ayrim").checked]),
    [true, true, "96", "90", "45", false], "açık/kapalı ve ayarlar yenilemede korunur");
  await ayni("yenilemeden sonra", { satir: 96, degerAlani: 0.9 });
  await s.calistir(() => { hpAyarYaz({ satir: 24, degerAlani: 70, genislik: 30, ayrim: true }); gosterge.bul("hacim-profili").menuYaz(); });
  await s.kare(3);

  // ─── Kaydırma ve yakınlaştırma: hesap sayısı sınırlı ───────────────────────
  const g = await s.kutu("#grafik");
  const sayac = () => s.calistir(() => [hpGosterge.hesapSayisi, hpVeri.hesapSayisi, hpGosterge.bas]);
  // Fare gezdirmek (artı işareti her harekette grafiği yeniden çizdirir) hesap yaptırmaz.
  let [h0, v0, bas0] = await sayac();
  for (let k = 0; k < 30; k++) await s.fare("mouseMoved", g.x + 200 + 10 * k, g.y + 200 + 5 * k);
  await s.kare(3);
  t.esit((await sayac()).slice(0, 2), [h0, v0], "fare gezdirirken hesap yapılmaz (önbellek)");
  // Sürükleyerek kaydırma: kare sayısı sayfada sayılır; hesap ne kareyi ne kayan mum sayısını aşar.
  await s.calistir(() => { window.__kare = 0; const say = () => { window.__kare++; window.__say = requestAnimationFrame(say); }; say(); });
  await s.surukle(g.x + 300, g.y + 300, g.x + 700, g.y + 300, { adim: 40 });
  await s.kare(3);
  const kare = await s.calistir(() => { cancelAnimationFrame(window.__say); return window.__kare; });
  let [h1, v1, bas1] = await sayac();
  t.dogru(bas0 - bas1 >= 20, `grafik kaydı (${bas0 - bas1} mum)`);
  t.dogru(h1 - h0 >= 1 && h1 - h0 <= Math.min(kare, bas0 - bas1 + 2), `kaydırırken hesap sınırlı: ${h1 - h0} hesap, ${kare} kare, ${bas0 - bas1} mum`);
  t.esit(v1 - v0, h1 - h0, "her hesap bir kez (hpVeri sayacı aynı)");
  d = await ayni("kaydırdıktan sonra");
  t.dogru(d.bit < d.i, "sağ uç artık son açık mumdan önce (görünen aralık)");
  // Tekerlekle uzaklaştırma
  for (let k = 0; k < 5; k++) await s.tekerlek(g.x + 500, g.y + 300, 240);
  await s.kare(4);
  d = await ayni("uzaklaştırınca");
  t.dogru(d.bit - d.bas > once.bit - once.bas, `görünen mum arttı (${d.bit - d.bas + 1})`);

  // ─── Zaman dilimi ──────────────────────────────────────────────────────────
  const zdSec = async (zd) => {
    await s.ogeyeTikla(`#zd-secici input[value="${zd}"]`);
    await veriBekle(s, "BTCUSDT", zd);
    await s.calistir(() => { if (typeof pencere !== "undefined") pencere.kapat(); document.activeElement.blur(); });
    await s.bekleKosul(() => !!hpGosterge.profil && !hpGosterge.bekliyor, { ad: `${zd} profili` });
  };
  await zdSec("1h");
  d = await ayni("1h");
  t.esit([d.zd, d.t1 <= await s.calistir(() => replaySaati())], ["15m", true], "1h grafikte 15m mumları, replay saatini geçmez");
  await zdSec("15m");
  d = await ayni("15m");
  t.esit([d.zd, d.profil.mumSayisi], ["15m", d.bit - d.bas + 1], "15m grafikte kendi mumları: görünen her mum bir kez");
  await zdSec("1D");
  d = await ayni("1D");
  t.esit(d.zd, "15m", "1D grafikte (görünen aralık sınırı aşmıyorsa) 15m mumları");
  // İnce dilimin verisi aralığı kapsamıyorsa (dosya daha geç başlıyorsa) kullanılmaz: eksik mumlar profili
  // sessizce küçültürdü. 15m dizisi görünen aralığın ortasından başlatılır → 1h; 1h de kısaltılır → 4h … → 1D.
  const kirp = (zd) => s.calistir((zd, t) => {
    const a = `BTCUSDT_${zd}`;
    (window.__asil ||= {})[a] = window.VERI[a];
    window.VERI[a] = window.VERI[a].filter((x) => x[0] >= t);
    gosterge.bul("hacim-profili").kur();
  }, zd, Math.round((d.t0 + d.t1) / 2 / 86400) * 86400);
  await kirp("15m");
  await s.bekleKosul(() => !!hpGosterge.profil && !hpGosterge.bekliyor && hpGosterge.zd !== "15m", { ad: "15m kapsamıyor" });
  const d1 = await ayni("15m kapsamıyor");
  t.esit([d1.zd, d1.t0, d1.t1], ["1h", d.t0, d.t1], "15m aralığı kapsamıyor: 1h mumları, aralık aynı");
  await kirp("1h"); await kirp("4h");
  await s.kare(3);
  const d2 = await ayni("hiçbir ince dilim kapsamıyor");
  t.esit([d2.zd, d2.profil.mumSayisi], ["1D", d.bit - d.bas + 1], "hiçbiri kapsamıyor: grafiğin kendi mumları");
  t.yakin(d2.profil.hacim / d.profil.hacim, 1, 0.02, "toplam hacim dilimden bağımsız (aynı aralık)");
  await s.calistir(() => { Object.assign(window.VERI, window.__asil); gosterge.bul("hacim-profili").kur(); });
  await s.kare(3);
  t.esit(sec((await durumu()).profil), sec(d.profil), "veri geri gelince 15m ile aynı sonuç");

  // ─── Replay kapalı ─────────────────────────────────────────────────────────
  await zdSec("4h");
  await s.ogeyeTikla("#replay-bitir");
  await s.bekleKosul(() => !durum.replay && durum.i === durum.mumlar.length - 1, { ad: "Bitir" });
  await s.kare(4);
  d = await ayni("replay kapalı");
  t.esit(await s.calistir(() => { const r = gorunenDizi(); return [Math.max(0, Math.ceil(r.from)), Math.min(durum.i, Math.floor(r.to))]; }), [d.bas, d.bit], "replay kapalıyken ekranda görünen bütün mumlar");

  // ─── Alt dilim verisi yüklenemezse ─────────────────────────────────────────
  // ETHUSDT'nin 15m dosyası "yok": sayfa durmaz, bir kez bildirilir, bir sonraki dilimle (1h) hesaplanır.
  await s.calistir(() => {
    const asil = veriYukle;
    window.veriYukle = (p, zd) => (p === "ETHUSDT" && zd === "15m" ? Promise.reject(new Error("yok")) : asil(p, zd));
  });
  await s.calistir(() => { const el = document.querySelector("#parite"); el.value = "ETHUSDT"; el.dispatchEvent(new Event("change", { bubbles: true })); });
  await veriBekle(s, "ETHUSDT", "4h");
  // Yüklenene kadar grafiğin kendi mumlarıyla çizilmiş olmalı: ilk hesap 4h ile.
  await s.bekleKosul(() => hpGosterge.zd === "1h" && !hpGosterge.bekliyor, { ad: "1h ile profil" });
  d = await ayni("15m yüklenemeyince");
  t.esit([d.zd, await s.calistir(() => [hpVeri.istenen.get("ETHUSDT_15m"), window.VERI.ETHUSDT_15m === undefined])], ["1h", ["yok", true]], "15m yüklenemedi: 1h mumlarıyla devam");
  t.dogru((await bildirimler(s)).some((b) => b.includes("Hacim profili: 15m verisi yüklenemedi")), "yükleme hatası bir bildirimle söylenir");
  await s.tus("r"); await s.tus("Escape");
  t.esit(await s.calistir(() => hatalar.length), 0, "yükleme hatası sayfanın hata listesine girmez, sayfa çalışır");

  t.esit(s.hatalar, [], "sayfada hata yok");
};
