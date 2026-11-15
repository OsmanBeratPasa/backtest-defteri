"use strict";
// Günlük sayfasının görünüm denetimi. Takım değildir (adı .test.js ile bitmez); elle çalıştırılır:
//
//   node test/kos.js test/takimlar/gunluk-bakis.js
//
// 1366×768'de, koyu ve açık temada şu sahneleri test/cikti/gunluk-<tema>-<sahne>.png olarak yazar: boş durum,
// akış, takvim, özet (üst ve alt), yeni işlem formu, kapatma formu, işlem ayrıntısı, büyük resim, ayarlar,
// içe aktarma özeti. Örnek veri yalnızca test tarayıcısının geçici deposuna yazılır. Görüntülere gözle bakılır;
// betik ayrıca yatay taşmayı ölçer (sayfa ve önemli kutular) ve sayfada hata olmadığını sınar.
const { GUNLUK, STRATEJILER, ornekVeri, ornekAyar, ornekResim, depoKur, hazir } = require("./gunluk-ornek");

module.exports = async (t) => {
  const s = await t.sayfa("gunluk.html", { genislik: 1366, yukseklik: 768 });
  await hazir(s);

  const tasma = () => s.calistir(() => {
    const l = [];
    if (document.documentElement.scrollWidth > innerWidth) l.push(`sayfa ${document.documentElement.scrollWidth}>${innerWidth}`);
    for (const sec of [".gn-nav", ".gn-arac", ".gn-ana", ".gn-panel-ic", ".gn-panel-alt", ".gn-satir", ".gn-karo", ".gn-hucre", ".gn-izgara", ".gn-karolar", ".gn-cubuk-satir", ".gn-panel-bas"]) {
      document.querySelectorAll(sec).forEach((el, k) => {
        if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== "auto") l.push(`${sec}[${k}] ${el.scrollWidth}>${el.clientWidth}`);
      });
    }
    // Kesilen (… ile) değerler
    document.querySelectorAll(".gn-karo-deger").forEach((el, k) => { if (el.scrollWidth > el.clientWidth + 1) l.push(`karo değeri kesik [${k}]`); });
    return l;
  });

  for (const koyu of [true, false]) {
    const tema = koyu ? "koyu" : "acik";
    await s.tema(koyu);
    const cek = async (ad) => {
      await s.bekle(150);
      await s.kare(3);
      const l = await tasma();
      t.esit(l, [], `${tema} ${ad}: yatay taşma yok`);
      await s.ekranGoruntusu(t.cikti(`gunluk-${tema}-${ad}.png`));
    };

    // Boş durum: depo temiz.
    await depoKur(s, { [GUNLUK.veri]: null, [GUNLUK.ayar]: null, [GUNLUK.defter]: null });
    await s.calistir(() => gnResim.temizle());
    await cek("bos");

    // Örnek veri + iki ekran görüntüsü.
    await depoKur(s, { [GUNLUK.defter]: { stratejiler: STRATEJILER, islemler: [] }, [GUNLUK.veri]: ornekVeri(), [GUNLUK.ayar]: ornekAyar() });
    const r1 = await ornekResim(s, 3), r2 = await ornekResim(s, 11), r3 = await ornekResim(s, 5, 900, 900);
    await s.calistir((r1, r2, r3) => {
      const i = gnDepo.veri.islemler.filter((x) => x.cikis != null).slice(-1)[0];
      gnDepo.islemKaydet({ ...i, resimler: [{ id: r1, an: "giris" }, { id: r3, an: "giris" }, { id: r2, an: "cikis" }] });
    }, r1, r2, r3);
    await s.yenile(); await hazir(s);

    await s.ogeyeTikla('[data-gorunum="akis"]');
    await cek("akis");

    // Ayrıntı: resimli işlem.
    const resimli = await s.calistir(() => gnDepo.veri.islemler.find((i) => i.resimler.length).id);
    await s.ogeyeTikla(`.gn-satir[data-id="${resimli}"]`);
    await s.bekle(200);
    await cek("detay");
    await s.calistir(() => document.querySelector(".gn-panel .gn-kucuk").scrollIntoView({ block: "center" }));
    await s.ogeyeTikla(".gn-panel .gn-kucuk");
    await s.bekleKosul(() => !!document.querySelector(".gn-resim-alan img"), { ad: "büyük resim" });
    await cek("resim");
    await s.tus("Escape");

    await s.ogeyeTikla('[data-gorunum="takvim"]');
    await s.ogeyeTikla(".gn-hucre-art");
    await cek("takvim");

    await s.ogeyeTikla('[data-gorunum="ozet"]');
    await s.calistir(() => { gn.donem = { tur: "ay", bas: gnHaftaBasi(gnBugun()), ay: gnAy(gnBugun()) }; gnAnaCiz(); });
    await cek("ozet");
    await s.calistir(() => { gn.donem.tur = "tumu"; gnAnaCiz(); });
    await cek("ozet-tumu");
    await s.calistir(() => { gn.donem = { tur: "hafta", bas: gnGunEkle(gnHaftaBasi(gnBugun()), -7), ay: gnAy(gnBugun()) }; gnAnaCiz(); document.getElementById("gn-ana").scrollTop = 1e6; });
    await cek("ozet-hafta");

    // Yeni işlem formu, yarı dolu.
    await s.ogeyeTikla('[data-gorunum="akis"]');
    await s.ogeyeTikla('.gn-arac [data-is="yeni-islem"]');
    await s.ogeyeTikla('#gn-form [name="parite"]'); await s.yaz("BTCUSDT");
    await s.ogeyeTikla('#gn-form [name="giris"]'); await s.yaz("67250");
    await s.ogeyeTikla('#gn-form [name="stop"]'); await s.yaz("66100");
    await s.ogeyeTikla('#gn-form [name="hedef"]'); await s.yaz("69550");
    await s.ogeyeTikla('#gn-form [name="riskYuzde"]'); await s.yaz("0,5");
    await s.ogeyeTikla('#gn-form [name="planNeden"]'); await s.yaz("Range dibinde spring; hacim kuruyor, içeri kapanış geldi.");
    await s.calistir(() => document.getElementById("gn-form").querySelector(".gn-panel-ic").scrollTop = 0);
    await cek("form");
    await s.calistir(() => { const p = document.querySelector("#gn-form .gn-panel-ic"); p.scrollTop = p.scrollHeight; });
    await cek("form-alt");
    await s.ogeyeTikla('[data-is="form-vazgec"]');
    await cek("form-vazgec-onay");
    await s.ogeyeTikla('[data-is="form-birak"]');

    // Kapatma formu: açık işlem.
    const acik = await s.calistir(() => gnDepo.veri.islemler.find((i) => i.cikis == null).id);
    await s.calistir((id) => gnPanelAc("form", { islemId: id, kapat: true }), acik);
    await s.ogeyeTikla('#gn-form [name="cikis"]');
    await s.yaz(await s.calistir((id) => gnGirdiSayi(gnDepo.islemBul(id).hedef), acik));
    await cek("kapat");
    await s.ogeyeTikla('#gn-form button[type="submit"]');
    await s.bekleKosul(() => gn.panel.kip === "detay", { ad: "kapatıldı" });
    await cek("kapat-sonra");

    await s.ogeyeTikla('.gn-nav [data-is="panel-ayar"]');
    await cek("ayar");
    const yedek = await s.calistir(async () => JSON.stringify(await gnYedekHazirla()));
    await s.calistir((metin) => gnPanelAc("ice", { dosya: new File([metin], "gunluk-yedek-2026-11-08.json", { type: "application/json" }) }), yedek);
    await s.bekleKosul(() => !!document.querySelector('[data-is="ice-uygula"]'), { ad: "içe aktarma özeti" });
    await cek("ice");
    await s.ogeyeTikla('[data-is="ice-degistir"]');
    await cek("ice-onay");
    await s.tus("Escape");
  }
  t.esit(s.hatalar, [], "sayfada hata yok");
};
module.exports.zamanAsimi = 240000;
