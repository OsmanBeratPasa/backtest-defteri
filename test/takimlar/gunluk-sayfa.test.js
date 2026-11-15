"use strict";

// Günlük sayfası, kullanıcı gibi (fare ve klavye): boş durumdan bakiye girip ilk işlemi kaydetmek, bağlı risk
// kutuları, isteğe bağlı seçimi geri almak, Ctrl+V ile ekran görüntüsü, işlemi kapatmak, kaydedilmemiş formdan
// çıkarken ve silerken sayfa içi onay, gün notu, takvim, özet ve haftalık değerlendirme, süzgeç, büyük resim.
const { GUNLUK, STRATEJILER, hazir } = require("./gunluk-ornek");

module.exports = async (t) => {
  const s = await t.sayfa("gunluk.html", { genislik: 1366, yukseklik: 768 });
  await hazir(s);
  // Defter'de iki strateji var (ortak depo).
  await s.calistir((d) => localStorage.setItem("backtest-defteri-v1", JSON.stringify(d)), { stratejiler: STRATEJILER, islemler: [] });
  await s.yenile(); await hazir(s);

  const metin = (sec) => s.calistir((sec) => document.querySelector(sec)?.textContent || "", sec);
  const deger = (ad) => s.calistir((ad) => document.querySelector(`#gn-form [name="${ad}"]`).value, ad);
  const yazKutuya = async (sec, m) => {
    await s.calistir((sec) => document.querySelector(sec).scrollIntoView({ block: "center" }), sec);
    await s.ogeyeTikla(sec);
    await s.calistir((sec) => document.querySelector(sec).select?.(), sec);
    await s.yaz(m);
  };
  const tikla = async (sec) => {
    await s.calistir((sec) => document.querySelector(sec).scrollIntoView({ block: "center" }), sec);
    await s.ogeyeTikla(sec);
  };
  const kutuYaz = (ad, m) => yazKutuya(`#gn-form [name="${ad}"]`, m);

  // ─── Boş durum → bakiye ────────────────────────────────────────────────────
  t.dogru((await metin("#gn-ana")).includes("Günlüğün ilk kaydı"), "ilk açılışta boş durum");
  await tikla('#gn-ana [data-is="panel-ayar"]');
  t.dogru((await metin("#gn-panel")).includes("Hesap bakiyesi"), "Bakiyeyi gir ayar panelini açar");
  await yazKutuya('[data-hesap="demo"]', "10.000");
  await s.tus("Tab");
  t.esit(await s.calistir(() => gnDepo.ayar.bakiye.demo), 10, "nokta binlik değil ondalık: 10.000 → 10 (Defter'le aynı okuma)");
  await yazKutuya('[data-hesap="demo"]', "10000");
  // Kutudan çıkmadan doğrudan boş durumdaki düğmeye tıklanır: kutunun kaydı (blur) tıklamayı yutmamalı.
  await tikla('#gn-ana [data-is="yeni-islem"]');
  t.esit(await s.calistir(() => gnDepo.ayar.bakiye.demo), 10000, "demo bakiyesi kaydedildi");
  t.dogru(await s.calistir(() => document.querySelector(".gn-bos-tamam") != null), "boş durumda ilk adım tamamlandı görünür");

  // ─── Yeni işlem ────────────────────────────────────────────────────────────
  t.esit(await s.calistir(() => gn.panel.kip), "form", "İlk işlemi kaydet formu açar");
  t.dogru(await s.calistir(() => document.activeElement?.name === "parite"), "odak paritede");
  t.dogru(await s.calistir(() => [...document.querySelectorAll('#gn-form [name="strateji"] option')].some((o) => o.textContent.startsWith("Wyckoff Spring"))), "strateji listesi Defter'den gelir");
  await s.yaz("btcusdt");
  await kutuYaz("giris", "100");
  await kutuYaz("stop", "95");
  await kutuYaz("hedef", "115");
  await kutuYaz("riskYuzde", "1");
  // %1 × 10000 = 100 · 100 / 5 = 20 adet
  t.esit([await deger("riskTutar"), await deger("miktar")], ["100", "20"], "risk % yazınca tutar ve miktar hesaplanır");
  t.dogru((await metin("#gn-onizleme")).includes("3,00"), "önizlemede planlanan R:R 3");
  await kutuYaz("stop", "90");
  t.esit([await deger("riskTutar"), await deger("miktar"), await deger("riskYuzde")], ["100", "10", "1"], "stop değişince kaynak (yüzde) korunur, miktar yeniden hesaplanır");
  await kutuYaz("riskTutar", "50");
  t.esit([await deger("miktar"), await deger("riskYuzde")], ["5", "0,5"], "tutar yazınca kaynak tutar olur");
  await kutuYaz("riskTutar", "100");
  // Short seçince stop yanlış tarafta: önizleme uyarır.
  await tikla('#gn-form .gn-secim-short');
  t.dogru((await metin("#gn-onizleme")).includes("Short'ta stop girişin üstünde"), "short'ta stop altta: önizleme uyarır");
  await tikla('#gn-form .gn-secim-long');
  // Strateji ve zaman dilimi
  await s.calistir(() => { const sel = document.querySelector('#gn-form [name="strateji"]'); sel.value = "id:s1"; sel.dispatchEvent(new Event("change", { bubbles: true })); });
  await s.calistir(() => { const sel = document.querySelector('#gn-form [name="zd"]'); sel.value = "4h"; sel.dispatchEvent(new Event("input", { bubbles: true })); });
  // Duygu: seç, aynısına tıklayınca kalkar, yeniden seç.
  const duygu = '#gn-form input[name="duygu"][value="sabirsiz"]';
  const duyguSecili = () => s.calistir((d) => document.querySelector(d).checked, duygu);
  await tikla(duygu); t.esit(await duyguSecili(), true, "duygu seçilir");
  await tikla(duygu); t.esit(await duyguSecili(), false, "seçili duyguya yeniden tıklamak seçimi kaldırır");
  await tikla(duygu); t.esit(await duyguSecili(), true, "yeniden seçilir");
  await kutuYaz("planNeden", "Range dibinde spring");
  await tikla('#gn-form input[name="girisKalite"][value="4"]');

  // Ctrl+V ile ekran görüntüsü (giriş anı yuvası seçili).
  const yapistir = () => s.calistir(async () => {
    const c = document.createElement("canvas"); c.width = 300; c.height = 160;
    const x = c.getContext("2d"); x.fillStyle = "#2962ff"; x.fillRect(20, 20, 200, 100);
    const blob = await new Promise((coz) => c.toBlob(coz, "image/png"));
    const dt = new DataTransfer(); dt.items.add(new File([blob], "pano.png", { type: "image/png" }));
    document.querySelector('#gn-form [name="planNeden"]').dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  await yapistir();
  await s.bekleKosul(() => document.querySelectorAll('#gn-form-resimler [data-yuva="giris"] img[data-kucuk-id]').length === 1, { ad: "yapıştırılan resim" });
  t.esit(await s.calistir(() => gnForm.resimler.map((r) => r.an)), ["giris"], "Ctrl+V resmi giriş anı yuvasına ekler");
  t.esit(await deger("planNeden"), "Range dibinde spring", "resim yapıştırmak yazı kutusuna bir şey eklemez");
  // Ctrl+Enter kaydeder.
  await s.ogeyeTikla('#gn-form [name="planNeden"]');
  await s.tus("Enter", { ctrl: true });
  await s.bekleKosul(() => gn.panel.kip === "detay", { ad: "kaydedildi" });
  const i1 = await s.calistir(() => gnDepo.veri.islemler[0]);
  t.esit([i1.parite, i1.yon, i1.giris, i1.stop, i1.hedef, i1.miktar, i1.bakiye, i1.hesap, i1.cikis, i1.stratejiId, i1.stratejiAd, i1.zd, i1.duygu, i1.girisKalite],
    ["BTCUSDT", "long", 100, 90, 115, 10, 10000, "demo", null, "s1", "Wyckoff Spring", "4h", "sabirsiz", 4], "işlem kaydı (miktar ve işlem anındaki bakiye saklanır)");
  t.esit(i1.resimler.length, 1, "resim kimliği kayıtta");
  t.dogru(await s.calistir((id) => gnResim.al(id).then((r) => !!r), i1.resimler[0].id), "resim IndexedDB'de");
  t.dogru((await metin(".gn-satirlar")).includes("açık"), "akışta açık işlem satırı");
  t.dogru((await metin("#gn-panel")).includes("Açık"), "ayrıntıda açık");

  // ─── Kapat akışı ───────────────────────────────────────────────────────────
  await tikla('#gn-panel [data-is="islem-kapat"]');
  t.dogru(await s.calistir(() => document.querySelector("#gn-form").classList.contains("gn-form-kapat")), "kapat formu");
  t.dogru(await s.calistir(() => document.querySelector(".gn-bolum-sonuc").getBoundingClientRect().top < document.querySelector(".gn-bolum-islem").getBoundingClientRect().top), "sonuç bölümü öne gelir");
  t.dogru(await s.calistir(() => document.activeElement?.name === "cikis"), "odak çıkış fiyatında");
  t.dogru((await deger("cikisZamani")).length === 16, "çıkış zamanı şimdiyle dolu");
  await s.yaz("110");
  await s.calistir(() => { const c = document.querySelector('#gn-form [name="cikisZamani"]'); c.value = gnGunEkle(gnBugun(), 0) + "T23:59"; c.dispatchEvent(new Event("input", { bubbles: true })); });
  await tikla('#gn-form input[name="hatalar"][value="Erken çıkış"]');
  await tikla('#gn-form input[name="planaUyum"][value="kismen"]');
  await kutuYaz("maliyet", "4");
  await kutuYaz("ders", "Hedefi beklemedim.");
  // Çıkış anı yuvasına yapıştır (kapatırken o yuva seçili).
  await yapistir();
  await s.bekleKosul(() => document.querySelectorAll('#gn-form-resimler [data-yuva="cikis"] img[data-kucuk-id]').length === 1, { ad: "çıkış resmi" });
  // (110 − 100)/10 = 1R brüt; maliyet 4 / risk 100 = 0,04R → net 0,96R; kâr 10 × 10 − 4 = 96
  t.dogru((await metin("#gn-onizleme")).includes("+0,96R"), "önizlemede net R");
  await tikla('#gn-form button[type="submit"]');
  await s.bekleKosul(() => gn.panel.kip === "detay", { ad: "kapatıldı" });
  const i2 = await s.calistir(() => ({ i: gnDepo.veri.islemler[0], h: gnIslemHesapla(gnDepo.veri.islemler[0]) }));
  t.yakin(i2.h.netR, 0.96, 1e-9, "kapanan işlemin net R'si");
  t.yakin(i2.h.pnl, 96, 1e-9, "kapanan işlemin kâr/zararı");
  t.esit([i2.i.hatalar, i2.i.planaUyum, i2.i.ders, i2.i.resimler.map((r) => r.an)], [["Erken çıkış"], "kismen", "Hedefi beklemedim.", ["giris", "cikis"]], "kapatma alanları kaydedildi");
  t.dogru((await metin("#gn-panel .gn-buyuk-sayi")).includes("+0,96R"), "ayrıntıda net R");

  // ─── Büyük resim ana alanda ────────────────────────────────────────────────
  await tikla("#gn-panel .gn-kucuk");
  await s.bekleKosul(() => !!document.querySelector(".gn-resim-alan img"), { ad: "büyük resim" });
  t.dogru(await s.calistir(() => document.querySelector("#gn-ana .gn-resim-gorunum") != null && document.querySelector("#gn-panel .gn-panel-bas") != null), "büyük resim ana alanda, panel yerinde");
  await s.tus("ArrowRight");
  await s.bekleKosul(() => gn.resim?.k === 1 && !!document.querySelector(".gn-resim-alan img"), { ad: "sonraki resim" });
  t.dogru((await metin(".gn-resim-baslik")).includes("Çıkış anı"), "→ sonraki resme geçer");
  await s.tus("Escape");
  t.esit(await s.calistir(() => gn.resim), null, "Esc büyük resmi kapatır");

  // ─── Kaydedilmemiş formdan çıkarken sayfa içi onay ─────────────────────────
  await tikla('#gn-panel [data-is="islem-duzenle"]');
  await kutuYaz("ders", "Değiştirdim");
  await yapistir();
  await s.bekleKosul(() => gnForm.yeniler.size === 1, { ad: "yeni resim" });
  const yeniResim = await s.calistir(() => [...gnForm.yeniler][0]);
  await tikla('#gn-form [data-is="form-vazgec"]');
  t.dogru((await metin("#gn-form-dugmeler")).includes("Kaydedilmemiş değişiklikler var"), "vazgeç: sayfa içi onay");
  await tikla('[data-is="form-don"]');
  t.esit(await s.calistir(() => gn.panel.kip), "form", "Forma dön formda bırakır");
  // Akışta başka bir yere tıklamak da sorar.
  await tikla(".gn-gun-ad");
  t.dogru(await s.calistir(() => gn.panel.kip === "form" && !!document.querySelector('[data-is="form-birak"]')), "form açıkken başka kipe geçmek de onay ister");
  await tikla('[data-is="form-birak"]');
  t.esit(await s.calistir(() => gn.panel.kip), "gun", "kaydetmeden çıkınca istenen kipe geçer");
  t.esit(await s.calistir(() => gnDepo.veri.islemler[0].ders), "Hedefi beklemedim.", "kaydedilmeyen değişiklik yazılmadı");
  t.esit(await s.calistir((id) => gnResim.al(id).then((r) => r ?? null), yeniResim), null, "kaydedilmeden eklenen resim silindi");

  // ─── Gün notu ──────────────────────────────────────────────────────────────
  await tikla("#gn-gun-notu");
  await s.yaz("Bugün ikinci işlem almadım, setup yoktu.");
  await s.bekleKosul((g) => JSON.parse(localStorage.getItem("gunluk.veri")).gunNotlari[g]?.metin?.includes("setup yoktu"), { ad: "not kaydedildi", sure: 3000 }, await s.calistir(() => gnBugun()));
  t.dogru((await metin(".gn-gun-notu")).includes("setup yoktu"), "gün notu akışta görünür");

  // ─── İkinci işlem (kayıp) ve sil ───────────────────────────────────────────
  await s.calistir(() => gnDepo.islemKaydet({ id: "k2", olusturma: Date.now(), girisZamani: gnBugun() + "T08:00", parite: "ETHUSDT", yon: "short", giris: 200, stop: 210, cikis: 210, cikisZamani: gnBugun() + "T09:00", hesap: "demo", hatalar: ["FOMO"], duygu: "intikam", planaUyum: "hayir", resimler: [] }));
  await tikla('.gn-satir[data-id="k2"]');
  await tikla('#gn-panel [data-is="islem-sil"]');
  t.dogru((await metin("#gn-panel .gn-panel-alt")).includes("kalıcı olarak silinecek"), "sil: sayfa içi onay");
  await tikla('[data-is="islem-sil-vazgec"]');
  t.dogru(await s.calistir(() => !!gnDepo.islemBul("k2")), "vazgeç silmez");

  // ─── Takvim ────────────────────────────────────────────────────────────────
  await tikla('[data-gorunum="takvim"]');
  const bugun = await s.calistir(() => gnBugun());
  const hucre = await metin(`.gn-hucre[data-gun="${bugun}"]`);
  t.dogru(hucre.includes("−0,04R") && hucre.includes("2 işlem") && hucre.includes("not"), "bugünün hücresi: net R (0,96 − 1), işlem sayısı, not işareti");
  await tikla(`.gn-hucre[data-gun="${await s.calistir(() => gnGunEkle(gnBugun(), -1))}"]`);
  t.esit(await s.calistir(() => [gn.panel.kip, gn.panel.gun]), ["gun", await s.calistir(() => gnGunEkle(gnBugun(), -1))], "takvimde güne tıklamak o günü panelde açar");

  // ─── Özet ve haftalık değerlendirme ────────────────────────────────────────
  await tikla('[data-gorunum="ozet"]');
  const karolar = await metin(".gn-karolar");
  t.dogru(karolar.includes("−0,04R") && karolar.includes("%50"), "özet: net R ve kazanma oranı");
  t.dogru((await metin(".gn-cubuklar")).includes("FOMO"), "özet: hata dökümü");
  t.dogru(await s.calistir(() => !!document.querySelector("#gn-egri") && document.querySelector("#gn-egri").width > 0), "sermaye eğrisi tuvale çizildi");
  await tikla('#gn-hafta [data-alan="enIyi"]');
  await s.yaz("Planlı işlemi beklemek");
  await s.tus("Tab");
  const hafta = await s.calistir(() => gnHaftaBasi(gnBugun()));
  t.esit(await s.calistir((h) => JSON.parse(localStorage.getItem("gunluk.veri")).haftalar[h]?.enIyi, hafta), "Planlı işlemi beklemek", "haftalık cevap haftanın pazartesisine bağlı saklanır");
  await s.yenile(); await hazir(s);
  t.esit(await s.calistir(() => document.querySelector('#gn-hafta [data-alan="enIyi"]').value), "Planlı işlemi beklemek", "yenilemeden sonra cevap yerinde (görünüm de hatırlanır)");

  // ─── Süzgeç ────────────────────────────────────────────────────────────────
  await tikla('[data-gorunum="akis"]');
  await s.calistir(() => { const sel = document.querySelector('[data-suzgec="parite"]'); sel.value = "ETHUSDT"; sel.dispatchEvent(new Event("change", { bubbles: true })); });
  t.esit(await s.calistir(() => [...document.querySelectorAll(".gn-satir")].map((x) => x.dataset.id)), ["k2"], "parite süzgeci");
  t.esit(await s.calistir(() => document.querySelector('[data-is="suzgec-temizle"]').hidden), false, "süzgeç açıkken Temizle görünür");
  await tikla('[data-is="suzgec-temizle"]');
  t.esit(await s.calistir(() => document.querySelectorAll(".gn-satir").length), 2, "Temizle hepsini gösterir");

  // ─── Silme onayı ve resimlerin silinmesi ───────────────────────────────────
  const resimler = await s.calistir(() => gnDepo.veri.islemler.find((i) => i.parite === "BTCUSDT").resimler.map((r) => r.id));
  await tikla('.gn-satir[data-id="' + (await s.calistir(() => gnDepo.veri.islemler.find((i) => i.parite === "BTCUSDT").id)) + '"]');
  await tikla('#gn-panel [data-is="islem-sil"]');
  await tikla('[data-is="islem-sil-onay"]');
  t.esit(await s.calistir(() => gnDepo.veri.islemler.map((i) => i.id)), ["k2"], "onaydan sonra silindi");
  await s.bekle(200);
  t.esit(await s.calistir((l) => Promise.all(l.map((id) => gnResim.al(id))).then((x) => x.filter(Boolean).length), resimler), 0, "silinen işlemin resimleri de silindi");

  // ─── Esc paneli güne döndürür; panelin bir parçası patlarsa sayfa çalışır ───
  await tikla('.gn-satir[data-id="k2"]');
  await s.tus("Escape");
  t.esit(await s.calistir(() => gn.panel.kip), "gun", "Esc ayrıntıdan güne döner");
  const once = s.hatalar.length;
  await s.calistir(() => { gnKayit.gorunum.ozet.ciz = () => { throw new Error("deneme"); }; });
  await tikla('[data-gorunum="ozet"]');
  t.dogru((await metin("#gn-ana")).includes("çizilemedi"), "patlayan görünüm yerinde mesaj gösterir");
  await tikla('[data-gorunum="akis"]');
  t.esit(await s.calistir(() => document.querySelectorAll(".gn-satir").length), 1, "öbür görünüm çalışmaya devam eder");
  s.hatalar.splice(once);   // bilerek üretilen hata

  t.esit(s.diyaloglar, [], "tarayıcının confirm/alert kutusu hiç açılmadı");
  t.esit(s.hatalar, [], "sayfada hata yok");
};
module.exports.zamanAsimi = 180000;
