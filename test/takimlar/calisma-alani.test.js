"use strict";

// Çalışma alanı (js/calisma-alani.js): görünüm, göstergeler + ayarları, yerleşim ve sağ panel adla kaydedilir,
// tek tıkla uygulanır (sayfa yenilenmeden), önceki düzene dönülür; parite, zaman dilimi, replay anı, çizimler,
// açık işlem ve defter asla değişmez. Yeniden adlandır, üstüne yaz, sil, 20 sınırı ve doğrulamalı JSON dışa/içe aktarım.
const { DEPO, SAAT, replayKonumu, ac, yenile, depoOku, gorunur, bildirimler } = require("./_yardimci");

module.exports = async (t) => {
  const S = 14400;
  const DEFTER = { stratejiler: [{ id: "s1", ad: "Kırılım" }], islemler: [] };
  const CIZIM = {
    BTCUSDT: [
      { id: "y1", tur: "yatay", n: [{ t: SAAT - 20 * S, p: 44000 }] },
      {
        id: "p1", tur: "long", durum: "acik", kilit: true, zd: "4h", stratejiId: "s1", girisMumu: SAAT - 4 * S,
        n: [{ t: SAAT - 3 * S, p: 45000 }, { t: SAAT + 20 * S, p: 52000 }, { t: SAAT + 20 * S, p: 38000 }],
      },
    ],
  };

  const s = await ac(t, {
    [DEPO.konum]: replayKonumu(),
    [DEPO.defter]: DEFTER,
    [DEPO.cizim]: CIZIM,
    [DEPO.ayar]: { sagSutun: true, sagSekme: "emir", sagGenislik: 280, stratejiId: "s1" },
  });

  t.dogru(await gorunur(s, "#ust-araclar #calisma-alani-dugme"), "Çalışma alanı düğmesi #ust-araclar içinde");
  t.esit(await s.calistir(() => {
    const b = document.querySelector("#calisma-alani-dugme");
    return [b.classList.contains("d"), b.classList.contains("kare"), b.getAttribute("aria-label"), b.querySelector("svg")?.getAttribute("viewBox")];
  }), [true, true, "Çalışma alanı", "0 0 20 20"], "Düğme: d kare, aria-label, 20x20 SVG");

  // 1) İlk düzen: "Analiz" (koyu, mum, vwap+rsi(21), ikili 1D/15m, sağ panel açık 340px oturum).
  await s.calistir(() => {
    ayar.gorunum = gorunumCekirdek.dogrula({ tema: "dark", ortak: { tur: "mum" }, dark: { zemin: "#101927" } });
    temaUygula();
    ayar.gostergeAyar = { ...(ayar.gostergeAyar || {}), rsi: { uzunluk: 21 } };
    ayar.capa = { ...(ayar.capa || {}), "4h": "hafta" };
    gosterge.durumUygula(["vwap", "rsi"], [], { zorlaKur: new Set(["vwap", "rsi"]) });
    gosterge.lejantModuYaz("ad");
    ygBolmeZdSec(0, "1D");
    ygDuzenSec("ikili");
    sagGenislikYaz(340, true);
    sagSekmeSec("oturum");
    sagSutun(true, true);
    ayarKaydet();
  });
  await s.kare(3);

  await s.ogeyeTikla("#calisma-alani-dugme");
  await s.kare(1);
  await s.ogeyeTikla("#ca-yeni-ad");
  await s.yaz("Analiz");
  await s.ogeyeTikla("#ca-kaydet-dugme");
  await s.kare(1);
  t.esit(await s.calistir(() => ayar.calismaAlani.map((x) => x.ad)), ["Analiz"], "Analiz kaydedildi");
  await s.tus("Escape");

  // 2) İkinci düzen: "Sade" (açık, çizgi, yalnız vwap(gun), tek, sağ panel kapalı 260px emir).
  await s.calistir(() => {
    ayar.gorunum = gorunumCekirdek.dogrula({ tema: "light", ortak: { tur: "cizgi" }, light: { zemin: "#f7f8fa" } });
    temaUygula();
    ayar.gostergeAyar = { ...(ayar.gostergeAyar || {}), rsi: { uzunluk: 14 } };
    ayar.capa = { ...(ayar.capa || {}), "4h": "gun" };
    gosterge.durumUygula(["vwap"], [], { zorlaKur: new Set(["vwap"]) });
    gosterge.lejantModuYaz("tam");
    ygDuzenSec("tek");
    sagGenislikYaz(260, true);
    sagSekmeSec("emir");
    sagSutun(false, true);
    ayarKaydet();
    window.__sayfaIsaret = "ayni-sayfa";
  });
  await s.kare(3);

  await s.ogeyeTikla("#calisma-alani-dugme");
  await s.ogeyeTikla("#ca-yeni-ad");
  await s.yaz("Sade");
  await s.tus("Enter");
  await s.kare(1);

  const degismezOnce = await s.calistir(() => ({
    parite: durum.parite,
    zd: durum.zd,
    replay: durum.replay,
    i: durum.i,
    saat: replaySaati(),
    cizimler: JSON.stringify(cizim.depo),
    defter: localStorage.getItem("backtest-defteri-v1"),
  }));

  // 3) "Analiz" uygula: sayfa yenilenmez, değişmez alanlar aynı kalır, görünüm/gösterge/yerleşim/panel uygulanır.
  await s.ogeyeTikla('[data-ca-uygula="Analiz"]');
  await s.kare(4);

  const sonra = await s.calistir(() => ({
    isaret: window.__sayfaIsaret,
    parite: durum.parite,
    zd: durum.zd,
    replay: durum.replay,
    i: durum.i,
    saat: replaySaati(),
    cizimler: JSON.stringify(cizim.depo),
    defter: localStorage.getItem("backtest-defteri-v1"),
    tema: document.documentElement.dataset.theme,
    tur: grafikGorunum.tur,
    vwapAcik: gosterge.acik("vwap"),
    rsiAcik: gosterge.acik("rsi"),
    rsiUzunluk: ayar.gostergeAyar?.rsi?.uzunluk,
    capa: ayar.capa?.["4h"],
    lejant: gosterge.lejantModu(),
    duzen: ygDurum.duzen,
    panelAcik: sagSutunAcik(),
    panelGenislik: sagGenislik,
    panelSekme: ayar.sagSekme,
  }));
  t.esit(sonra.isaret, "ayni-sayfa", "Uygularken sayfa yenilenmez");
  t.esit({
    parite: sonra.parite, zd: sonra.zd, replay: sonra.replay, i: sonra.i,
    saat: sonra.saat, cizimler: sonra.cizimler, defter: sonra.defter,
  }, degismezOnce, "Parite, dilim, replay anı, çizimler, açık işlem ve defter değişmez");
  t.esit([sonra.tema, sonra.tur, sonra.vwapAcik, sonra.rsiAcik, sonra.rsiUzunluk, sonra.capa, sonra.lejant, sonra.duzen, sonra.panelAcik, sonra.panelGenislik, sonra.panelSekme],
    ["dark", "mum", true, true, 21, "hafta", "ad", "ikili", true, 340, "oturum"],
    "Görünüm, göstergeler + ayarları, yerleşim ve sağ panel uygulandı");

  // 4) Önceki düzene dön.
  await s.ogeyeTikla("#calisma-alani-dugme");
  t.dogru(await gorunur(s, "#ca-geri-al"), "Önceki düzene dön düğmesi görünür");
  await s.ogeyeTikla("#ca-geri-al");
  await s.kare(4);
  t.esit(await s.calistir(() => [
    document.documentElement.dataset.theme, grafikGorunum.tur, gosterge.acik("rsi"),
    ayar.capa?.["4h"], gosterge.lejantModu(), ygDurum.duzen, sagSutunAcik(), sagGenislik, ayar.sagSekme,
  ]), ["light", "cizgi", false, "gun", "tam", "tek", false, 260, "emir"],
  "Önceki düzene dön: uygulamadan önceki hâl geri geldi");

  // 5) Üstüne yaz, yeniden adlandır (Esc yalnız adlandırmayı iptal eder), sil.
  await s.ogeyeTikla("#calisma-alani-dugme");
  await s.ogeyeTikla('[data-ca-islem="adlandir"][data-ca-ad="Sade"]');
  await s.tus("Escape");
  t.esit(await s.calistir(() => [!!document.querySelector("#calisma-alani-menu"), !!document.querySelector(".ca-ad-girdi")]),
    [true, false], "Adlandırmada Esc yalnız adlandırmayı iptal eder, menü açık kalır");
  await s.ogeyeTikla('[data-ca-islem="adlandir"][data-ca-ad="Sade"]');
  await s.calistir(() => { const g = document.querySelector(".ca-ad-girdi"); g.value = "Yalın"; g.dispatchEvent(new Event("input", { bubbles: true })); });
  await s.ogeyeTikla('[data-ca-adlandir="kaydet"]');
  t.esit(await s.calistir(() => ayar.calismaAlani.map((x) => x.ad)), ["Analiz", "Yalın"], "Yeniden adlandırma kaydedildi");

  await s.calistir(() => { sagGenislikYaz(300, true); });
  await s.ogeyeTikla('[data-ca-islem="ustune"][data-ca-ad="Yalın"]');
  t.esit(await s.calistir(() => ayar.calismaAlani.find((x) => x.ad === "Yalın").deger.panel.genislik), 300, "Üstüne yaz güncel durumu kaydeder");

  await s.ogeyeTikla('[data-ca-islem="sil"][data-ca-ad="Yalın"]');
  await s.ogeyeTikla('[data-ca-onay="evet"]');
  t.esit(await s.calistir(() => ayar.calismaAlani.map((x) => x.ad)), ["Analiz"], "Satır içi onayla silindi");
  await s.tus("Escape");

  // 6) 20 kayıt sınırı.
  const sinirSonuc = await s.calistir(() => {
    for (let k = 1; k <= 25; k++) calismaAlani.kaydet("Alan " + k);
    return calismaAlani.listele().length;
  });
  t.esit(sinirSonuc, 20, "En çok 20 çalışma alanı kaydedilir");

  // 7) JSON dışa/içe aktar (doğrulamalı).
  const jsonSonuc = await s.calistir(() => {
    HTMLAnchorElement.prototype.click = function () {};
    const paket = calismaAlani.disaAktar();
    const gecerli = calismaAlani.jsonDogrula(JSON.stringify(paket));
    const bozuk1 = calismaAlani.jsonDogrula("{bozuk");
    const bozuk2 = calismaAlani.jsonDogrula(JSON.stringify({ tur: "yanlis", surum: 1, alanlar: [] }));
    const bozuk3 = calismaAlani.jsonDogrula(JSON.stringify({ tur: "backtest-calisma-alani", surum: 99, alanlar: [] }));
    const oncekiSay = ayar.calismaAlani.length;
    const red = calismaAlani.iceAktar('{"tur":"yanlis","surum":1,"alanlar":[]}');
    return {
      tur: paket.tur, gecerli: gecerli.gecerli, redler: [bozuk1.gecerli, bozuk2.gecerli, bozuk3.gecerli, red.ok],
      degismedi: ayar.calismaAlani.length === oncekiSay,
    };
  });
  t.esit(jsonSonuc, { tur: "backtest-calisma-alani", gecerli: true, redler: [false, false, false, false], degismedi: true },
    "JSON dışa aktar geçerli paket üretir; bozuk JSON reddedilir ve mevcut listeyi bozmaz");

  // Bildirimler yenilemede silinir; yenilemeden önce bakılır.
  t.dogru((await bildirimler(s)).length > 0, "İşlem bildirimleri oluştu");

  // 8) Yenilemede kalıcılık ve açık/koyu tema.
  await yenile(s);
  t.esit((await depoOku(s, DEPO.ayar)).calismaAlani.length, 20, "Çalışma alanları yenilemede korunur");
  await s.tema(true);
  await s.ogeyeTikla("#calisma-alani-dugme");
  t.dogru(await gorunur(s, "#calisma-alani-menu"), "Koyu temada menü görünür");
  await s.tus("Escape");
  await s.tema(false);
  await s.ogeyeTikla("#calisma-alani-dugme");
  t.dogru(await gorunur(s, "#calisma-alani-menu"), "Açık temada menü görünür");
  await s.tus("Escape");

  // ─── 9. Bulgu 4: yon, anaOran, imlecEsle, olcekEsle ve panel.yan korunur ───
  const caKaydirTikla = async (secici) => {
    await s.calistir((sc) => { document.querySelector(sc)?.scrollIntoView({ block: "nearest" }); }, secici);
    await s.kare(1);
    await s.ogeyeTikla(secici);
  };
  await s.calistir(() => {
    calismaAlani.sil("Alan 18");
    calismaAlani.sil("Alan 19");
  });

  if (!(await s.calistir(() => sagSutunAcik()))) await s.ogeyeTikla("#sag-dugme");
  await s.ogeyeTikla("#panel-yan");
  await s.ogeyeTikla("#yerlesim-dugme");
  await s.ogeyeTikla('#yerlesim-menu [data-yg-duzen="ikili"]');
  await s.ogeyeTikla("#yerlesim-dugme");
  await s.ogeyeTikla('#yerlesim-menu input[name="yg-yon"][value="dikey"]');
  await s.ogeyeTikla(".yg-imlec-esle");
  await s.ogeyeTikla(".yg-olcek-esle");
  await s.tus("Escape");
  await s.kare(2);
  await s.ogeyeTikla("#yg-ayirac");
  await s.tus("Home");
  for (let k = 0; k < 5; k++) await s.tus("ArrowDown");
  await s.kare(2);
  t.esit(await s.calistir(() => [
    ygDurum.yon, ygDurum.anaOran, ygDurum.imlecEsle, ygDurum.olcekEsle,
    ayar.panelYan, document.querySelector("#masa").classList.contains("panel-sol"),
  ]), ["dikey", 45, false, true, "sol", true], "Bulgu 4: hedef yerleşim ve sol panel kuruldu");

  await s.ogeyeTikla("#calisma-alani-dugme");
  await s.ogeyeTikla("#ca-yeni-ad");
  await s.yaz("DikeySol");
  await s.ogeyeTikla("#ca-kaydet-dugme");
  await s.tus("Escape");

  const disariIc = await s.calistir(() => {
    const eskiClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {};
    const paket = calismaAlani.disaAktar();
    HTMLAnchorElement.prototype.click = eskiClick;
    const sonuc = calismaAlani.jsonDogrula(JSON.stringify(paket));
    const d = sonuc.alanlar.find((a) => a.ad === "DikeySol")?.deger;
    return [d?.yerlesim?.yon, d?.yerlesim?.anaOran, d?.yerlesim?.imlecEsle, d?.yerlesim?.olcekEsle, d?.panel?.yan];
  });
  t.esit(disariIc, ["dikey", 45, false, true, "sol"], "Bulgu 4: JSON dışa/içe doğrulaması 5 yeni alanı korur");

  // Başka düzene geç.
  await s.ogeyeTikla("#panel-yan");
  await s.ogeyeTikla("#yerlesim-dugme");
  await s.ogeyeTikla('#yerlesim-menu input[name="yg-yon"][value="yatay"]');
  await s.ogeyeTikla(".yg-imlec-esle");
  await s.ogeyeTikla(".yg-olcek-esle");
  await s.tus("Escape");
  await s.kare(2);
  const ayiracKutu = await s.kutu("#yg-ayirac");
  await s.ciftTikla(ayiracKutu.ox, ayiracKutu.oy);
  await s.kare(2);

  // DikeySol'u uygula → 5 alan geri gelir.
  await s.ogeyeTikla("#calisma-alani-dugme");
  await caKaydirTikla('[data-ca-uygula="DikeySol"]');
  await s.kare(3);
  t.esit(await s.calistir(() => [
    ygDurum.yon, ygDurum.anaOran, ygDurum.imlecEsle, ygDurum.olcekEsle,
    document.querySelector("#grafik-alan").dataset.ygYon,
    document.querySelector("#grafik-alan").style.getPropertyValue("--yg-ana-pay"),
    ayar.panelYan, document.querySelector("#masa").classList.contains("panel-sol"),
  ]), ["dikey", 45, false, true, "dikey", "45%", "sol", true], "Bulgu 4: DikeySol uygulandığında 5 alan geri geldi");

  // Önceki düzene dön → yatay, 62, true, false, sag geri gelir.
  await s.ogeyeTikla("#calisma-alani-dugme");
  await s.ogeyeTikla("#ca-geri-al");
  await s.kare(3);
  t.esit(await s.calistir(() => [
    ygDurum.yon, ygDurum.anaOran, ygDurum.imlecEsle, ygDurum.olcekEsle,
    document.querySelector("#grafik-alan").dataset.ygYon,
    ayar.panelYan, document.querySelector("#masa").classList.contains("panel-sol"),
  ]), ["yatay", 62, true, false, "yatay", "sag", false], "Bulgu 4: Önceki düzene dön 5 alanı geri getirdi");

  // Eski çalışma alanı kaydı (yeni alanlar yok) bugünkü varsayılanla açılır.
  await s.calistir(() => {
    ayar.calismaAlani.push({
      ad: "EskiKayit",
      deger: {
        yerlesim: { duzen: "ikili", zd: ["1D", "15m"] },
        panel: { acik: true, genislik: 300, sekme: "emir" },
      },
    });
    ayarKaydet();
  });
  await s.ogeyeTikla("#calisma-alani-dugme");
  await caKaydirTikla('[data-ca-uygula="DikeySol"]');
  await s.kare(2);
  await s.ogeyeTikla("#calisma-alani-dugme");
  await caKaydirTikla('[data-ca-uygula="EskiKayit"]');
  await s.kare(2);
  t.esit(await s.calistir(() => [
    ygDurum.yon, ygDurum.anaOran, ygDurum.imlecEsle, ygDurum.olcekEsle,
    ayar.panelYan, document.querySelector("#masa").classList.contains("panel-sol"),
  ]), ["yatay", 62, true, false, "sag", false], "Bulgu 4: eski çalışma alanı kaydı varsayılanlarla açılır");

  // ─── 10. Bulgu 12: eski ayar.grafikRenk yeni temanın üstüne sızmaz ─────────
  await s.calistir(() => {
    ayar.grafikRenk = { dark: { zemin: "#112233", izgaraGizli: true } };
    ayar.gorunum = { tema: "dark", ortak: {}, dark: {}, light: {} };
    temaUygula();
    const idx = ayar.calismaAlani.findIndex((a) => a.ad === "EskiKayit");
    ayar.calismaAlani[idx] = {
      ad: "TemizKoyu",
      deger: { gorunum: { tema: "dark", ortak: {}, dark: {}, light: {} } },
    };
    ayarKaydet();
  });
  await s.kare(2);
  t.esit(await s.calistir(() => [
    grafik.options().layout.background.color,
    grafik.options().grid.vertLines.visible,
  ]), ["#112233", false], "Bulgu 12: başlangıçta eski grafikRenk temayı etkiliyor");

  await s.ogeyeTikla("#calisma-alani-dugme");
  await caKaydirTikla('[data-ca-uygula="TemizKoyu"]');
  await s.kare(3);
  t.esit(await s.calistir(() => [
    ayar.grafikRenk,
    grafik.options().layout.background.color,
    grafik.options().grid.vertLines.visible,
    grafik.options().grid.horzLines.visible,
  ]), [undefined, "#0c0c0d", true, true], "Bulgu 12: çalışma alanı uygulamasında eski grafikRenk temizlendi");

  await s.ogeyeTikla("#calisma-alani-dugme");
  await s.ogeyeTikla("#ca-geri-al");
  await s.kare(3);
  t.esit(await s.calistir(() => [
    ayar.grafikRenk?.dark?.zemin,
    grafik.options().layout.background.color,
    grafik.options().grid.vertLines.visible,
  ]), ["#112233", "#112233", false], "Bulgu 12: Önceki düzene dön eski grafikRenk'i geri yükledi");
  await s.calistir(() => { delete ayar.grafikRenk; temaUygula(); });

  // ─── 11. Bulgu 7: içe aktarımda boyut/öğe sınırı ve kayıt başarısızlığı ──
  const sinirTesti = await s.calistir(() => {
    const devMetin = JSON.stringify({
      tur: "backtest-calisma-alani",
      surum: 1,
      alanlar: [{ ad: "A", deger: { gostergeler: { secili: [], gizli: [], ayarlar: { gostergeAyar: { x: "a".repeat(270000) } } } } }],
    });
    const cokOge = JSON.stringify({
      tur: "backtest-calisma-alani",
      surum: 1,
      alanlar: Array.from({ length: 101 }, (_, i) => ({ ad: "K" + i, deger: { panel: { acik: true } } })),
    });
    const buyukAyar = {};
    for (let i = 0; i < 90; i++) buyukAyar["k" + i] = i;
    const derinSonuc = calismaAlani.jsonDogrula({
      tur: "backtest-calisma-alani",
      surum: 1,
      alanlar: [{
        ad: "Sinirli",
        deger: {
          gostergeler: {
            secili: [],
            gizli: [],
            ayarlar: { gostergeAyar: { metin: "x".repeat(1000), dizi: Array.from({ length: 100 }, (_, i) => i), nesne: buyukAyar } },
          },
        },
      }],
    });
    const ga = derinSonuc.alanlar?.[0]?.deger?.gostergeler?.ayarlar?.gostergeAyar;
    return {
      devRed: calismaAlani.jsonDogrula(devMetin).gecerli,
      cokOgeRed: calismaAlani.jsonDogrula(cokOge).gecerli,
      gecerli: derinSonuc.gecerli,
      metinBoy: ga?.metin?.length,
      diziBoy: ga?.dizi?.length,
      anahtarBoy: ga?.nesne ? Object.keys(ga.nesne).length : -1,
    };
  });
  t.esit(sinirTesti, { devRed: false, cokOgeRed: false, gecerli: true, metinBoy: 256, diziBoy: 64, anahtarBoy: 64 },
    "Bulgu 7: boyut, öğe sayısı ve caKopya dizge/dizi/anahtar sınırları uygulanır");

  // #ca-dosya üzerinden 260 KB dosya seçilince okumadan reddedilir.
  await s.ogeyeTikla("#calisma-alani-dugme");
  const dosyaOnceSayi = await s.calistir(() => ayar.calismaAlani.length);
  await s.calistir(() => {
    const girdi = document.querySelector("#ca-dosya");
    const dt = new DataTransfer();
    dt.items.add(new File(["x".repeat(260 * 1024)], "dev.json", { type: "application/json" }));
    girdi.files = dt.files;
    girdi.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await s.bekle(50);
  t.esit(await s.calistir(() => ayar.calismaAlani.length), dosyaOnceSayi, "Bulgu 7: büyük JSON dosyası reddedilir, liste değişmez");
  t.dogru((await bildirimler(s)).some((m) => /büyük/i.test(m)), "Bulgu 7: büyük JSON dosyasında hata bildirimi çıkar");
  await s.tus("Escape");

  // ayarKaydet false dönerse (kota dolu) önceki liste geri yüklenir ve hata bildirilir.
  const kotaSonuc = await s.calistir(() => {
    const onceki = JSON.stringify(ayar.calismaAlani);
    const asilYaz = Storage.prototype.setItem;
    Storage.prototype.setItem = () => { throw new DOMException("Quota exceeded", "QuotaExceededError"); };
    let r;
    try {
      r = calismaAlani.iceAktar(JSON.stringify({
        tur: "backtest-calisma-alani",
        surum: 1,
        alanlar: [{ ad: "DoluDeneme", deger: { panel: { acik: false } } }],
      }));
    } finally {
      Storage.prototype.setItem = asilYaz;
    }
    return { ok: r.ok, hata: r.hata, geriGeldi: JSON.stringify(ayar.calismaAlani) === onceki };
  });
  t.esit([kotaSonuc.ok, kotaSonuc.geriGeldi, /Kaydedilemedi/i.test(kotaSonuc.hata || "")],
    [false, true, true], "Bulgu 7: ayarKaydet başarısızlığında önceki liste geri yüklenir ve hata döner");
  t.dogru((await bildirimler(s)).some((m) => /Kaydedilemedi/i.test(m)), "Bulgu 7: kota hatasında kullanıcıya bildirim çıkar");

  t.esit(s.hatalar, [], "sayfada hata yok");
};
