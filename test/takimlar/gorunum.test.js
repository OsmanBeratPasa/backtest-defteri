"use strict";

const { DEPO, replayKonumu, ac, yenile, depoOku } = require("./_yardimci");

module.exports = async (t) => {
  const b = t.betik("test/takimlar/_sahte-dom.js", "ortak.js", "js/cekirdek.js", "js/gorunum-cekirdek.js", "js/grafik-ayar.js");
  const ha1 = b.calistir(() => gorunumCekirdek.heikinAshi([1, 10, 17, 8, 13, 50]));
  t.esit(ha1, [1, 11.5, 17, 8, 12, 50], "HA ilk açılışı 11,5 ve kapanışı 12");
  t.esit(b.calistir((onceki) => gorunumCekirdek.heikinAshi([2, 13, 16, 12, 15, 40], (onceki[1] + onceki[4]) / 2), ha1),
    [2, 11.75, 16, 11.75, 14, 40], "HA açılışı önceki HA mumundan, düşük fiyat gerekirse HA açılışından");
  t.esit(b.calistir(() => gorunumCekirdek.dogrula({
    tema: "toString", ortak: { tur: "heikin", hacim: false, eksenBoyut: 17, sagBosluk: "20", filigranYazi: "Deneme" },
    dark: { zemin: "#AABBCC", panel: "url(x)", dikey: false }, light: { zemin: ["#ffffff"] },
  })), { ortak: { tur: "heikin", hacim: false, filigranYazi: "Deneme" }, dark: { dikey: false, zemin: "#aabbcc" }, light: {} },
  "ayarlar bozuk değerleri ayıklar, geçerli renk ve kapalı seçenek kalır");
  t.esit(b.calistir(() => [gorunumCekirdek.karistir("#000000", "#ffffff", .5), gorunumCekirdek.parlaklik("#ffffff"), gorunumCekirdek.yaziRengi("#ffffff")]),
    ["#808080", 1, "#000000"], "renk karışımı, parlaklık ve ideal yazı rengi");
  t.dogru(b.calistir(() => ["#000000", "#767676", "#808080", "#fbf7ec"].every((zemin) => {
    const r = gorunumCekirdek.panelRenkleri(zemin);
    const oran = (a, b) => {
      const x = gorunumCekirdek.parlaklik(a), y = gorunumCekirdek.parlaklik(b);
      return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
    };
    return [r.panel, r.kutu, r.hover].every((z) => oran(z, r.yazi) >= 4.5 && oran(z, r.yazi2) >= 4.5);
  })), "panel, kutu ve hover tonlarında yazı kontrastı en az 4,5:1");

  const eski = { zemin: "#102030", izgara: "#314253", yukari: "#008855", izgaraGizli: true };
  const s = await ac(t, { [DEPO.konum]: replayKonumu(), [DEPO.ayar]: { grafikRenk: { dark: eski, light: eski } } });
  const ayarlar = () => depoOku(s, DEPO.ayar);
  const tik = (secici) => s.ogeyeTikla(secici);
  const acik = () => s.calistir(() => !!document.querySelector(".ga-pencere"));
  const bolum = (i) => tik(`[data-ga-bolum="${i}"]`);
  const sec = async (ad, v) => {
    await tik(`[data-ga="${ad}"]`);
    await tik(`.bl-acilir [role="option"][data-deger="${v}"]`);
  };
  const tamam = () => tik(".ga-alt .bl-birincil");
  const durumOku = () => s.calistir(() => [
    mumSerisi.data().at(-1)?.close, grafikGoruntuSerisi?.data().at(-1)?.time,
    durum.mumlar[durum.i][0], grafikGoruntuSerisi?.data().length === mumSerisi.data().length,
  ]);

  t.esit(await s.calistir(() => [renkler().zemin, renkler().yukari, grafik.options().grid.vertLines.visible]),
    ["#102030", "#008855", false], "eski tema renkleri ve ızgara tercihi okunur");

  await tik("#gorunum-dugme");
  t.dogru(await acik(), "dişli görünüm ayarlarını açar");
  t.dogru(await s.calistir(() => {
    const pen = document.querySelector(".ga-pencere").getBoundingClientRect();
    const arac = document.querySelector("#araclar").getBoundingClientRect();
    const g = document.querySelector("#grafik").getBoundingClientRect();
    const perde = document.elementFromPoint(g.right - 30, g.top + g.height / 2);
    return pen.left >= arac.right && pen.left - arac.right < 24 && pen.right < g.right - 30 &&
      perde.classList.contains("ga-perde") && getComputedStyle(perde).backgroundColor === "rgba(0, 0, 0, 0)";
  }), "geniş ekranda pencere solda, son mumların önü açık ve perde saydam");
  const baslik = await s.kutu(".ga-ust");
  const [ekranG, ekranY] = await s.calistir(() => [innerWidth, innerHeight]);
  await s.surukle(baslik.ox, baslik.oy, ekranG - 2, ekranY - 2);
  t.dogru(await s.calistir(() => {
    const { right, bottom } = document.querySelector(".ga-pencere").getBoundingClientRect();
    return Math.abs(innerWidth - 12 - right) < 1 && Math.abs(innerHeight - 12 - bottom) < 1;
  }), "başlıktan sürüklenen pencere sağ ve alt kenarda durur");
  await s.tikla(6, 6);
  t.dogru(await acik(), "dışarı tıklamak pencereyi kapatmaz");
  t.esit(await s.calistir(() => document.querySelector(".ga-pencere").getAttribute("aria-modal")), "true", "modal işaretli");
  await tik('[data-ga="hacimOpaklik"]');
  await s.tus("End");
  t.esit(await s.calistir(() => {
    const el = document.querySelector('[data-ga="hacimOpaklik"]');
    return [el.type, el.nextElementSibling.textContent, grafikGorunum.hacimOpaklik];
  }), ["range", "%100", 100], "hacim kaydırıcısı yüzdeyi ve önizlemeyi günceller");
  await tik('[data-ga="yukari"]');
  await tik('.bl-acilir [data-renk="#089981"]');
  t.esit(await s.calistir(() => mumSerisi.options().upColor), "#089981", "renk seçici anında önizler");
  await s.tus("Escape");
  t.esit(await s.calistir(() => [!!document.querySelector(".ga-pencere"), acilirKutu.acik]),
    [true, false], "ilk Esc yalnız açılır kutuyu kapatır");
  await s.tus("Escape");
  t.esit(await s.calistir(() => [!!document.querySelector(".ga-pencere"), mumSerisi.options().upColor, document.activeElement.id]),
    [false, "#008855", "gorunum-dugme"], "ikinci Esc önizlemeyi geri alır ve odağı dişliye verir");
  t.esit((await ayarlar()).gorunum, undefined, "iptal edilen görünüm depoya yazılmaz");
  await s.boyut(1100, 800);
  await s.kare(2);
  await tik("#gorunum-dugme");
  t.dogru(await s.calistir(() => {
    const { left, right, top, bottom } = document.querySelector(".ga-pencere").getBoundingClientRect();
    return Math.abs(left + right - innerWidth) < 1 && Math.abs(top + bottom - innerHeight) < 1;
  }), "dar ekranda pencere ortada açılır");
  await s.tus("Escape");
  await s.boyut(ekranG, ekranY);
  await s.kare(2);

  await s.calistir(() => gorunumuKur(durum.i - 166, durum.i - 0.5));
  await s.kare(2);
  const acilisAraligi = await s.calistir(() => gorunenDizi());
  await tik("#gorunum-dugme");
  await bolum(2);
  await tik('[data-ga="sagBosluk"] input');
  await s.tus("a", { ctrl: true });
  await s.yaz("0");
  await s.kare(2);
  t.dogru(await s.calistir(() => grafikGorunum.sagBosluk === 0 && gorunenDizi().to < durum.i - 1),
    "sağ boşluk önizlemesi görünümü sağ uçtan uzaklaştırır");
  await s.tus("Escape");
  await s.kare(2);
  const iptalAraligi = await s.calistir(() => gorunenDizi());
  t.yakin(iptalAraligi.from, acilisAraligi.from, 0.01, "İptal görünür aralığın sol ucunu geri getirir");
  t.yakin(iptalAraligi.to, acilisAraligi.to, 0.01, "İptal görünür aralığın sağ ucunu geri getirir");

  const fiyat = await s.calistir(() => { window.gaTestSerisi = mumSerisi; return mumSerisi.data().at(-1).close; });
  await tik("#gorunum-dugme");
  await bolum(2);
  await sec("olcek", "yuzde");
  await bolum(0);
  for (const tur of ["bos", "bar", "cizgi", "alan", "taban", "heikin"]) {
    await sec("tur", tur);
    const [gercek, son, acikSon, es] = await durumOku();
    t.esit([gercek, son, es], [fiyat, acikSon, true], tur + " görünümü yalnız açılmış gerçek mumlarla eşlenir");
    if (tur !== "heikin") {
      await s.kare(2);
      t.dogru(await s.calistir(() => {
        const p = mumSerisi.data().at(-1).close;
        const a = mumSerisi.priceToCoordinate(p), b = grafikGoruntuSerisi.priceToCoordinate(p);
        return grafik.options().rightPriceScale.mode === LWC.PriceScaleMode.Percentage &&
          a != null && b != null && Math.abs(a - b) < 0.01;
      }), tur + " yüzde ekseninde gerçek mumla aynı koordinatı kullanır");
    }
    if (tur === "bar") {
      await tik('[data-ga="govde"] input');
      t.dogru(await s.calistir(() => grafikGoruntuSerisi.data().every((m) => m.color === grafikSaydam)),
        "Gövde kapanınca mevcut barların tümü saydam olur");
      await tik('[data-ga="govde"] input');
      t.dogru(await s.calistir(() => grafikGoruntuSerisi.data().at(-1).color !== grafikSaydam),
        "Gövde açılınca bar rengi geri gelir");
    }
  }
  await bolum(2);
  await tik('[data-ga="olcek"]');
  t.esit(await s.calistir(() => [
    grafikGorunum.olcek, gaPencere.taslak.ortak.olcek,
    !!document.querySelector('.bl-acilir [role="option"][data-deger="yuzde"]'),
  ]), ["normal", "yuzde", false], "HA yüzdeyi devre dışı bırakır ve tercihi korur");
  await s.tus("Escape");
  await bolum(0);
  await sec("tur", "cizgi");
  t.esit(await s.calistir(() => grafikGorunum.olcek), "yuzde", "HA'dan çıkınca yüzde tercihi geri gelir");
  await sec("tur", "heikin");
  t.esit(await s.calistir(() => {
    const ha = grafikGoruntuSerisi.data().at(-1);
    return [mumSerisi === window.gaTestSerisi, ha.close, document.querySelector('[data-bs="k"]').textContent];
  }), await s.calistir(() => {
    const m = durum.mumlar[durum.i];
    return [true, (m[1] + m[2] + m[3] + m[4]) / 4, fiyatBicimle(m[4])];
  }), "HA kapanışı sentetik, bilgi satırı ve koordinat serisi gerçek");
  await bolum(1);
  await tik('[data-ga="bilgiOHLC"] input');
  t.dogru(await s.calistir(() => document.querySelector('[data-bs="a"]').parentElement.hidden), "OHLC önizlemede gizlenir");

  await bolum(2);
  await sec("olcek", "log");
  t.esit(await s.calistir(() => [grafik.options().rightPriceScale.mode, mumSerisi.priceScale().options().mode]),
    await s.calistir(() => [LWC.PriceScaleMode.Logarithmic, LWC.PriceScaleMode.Logarithmic]),
    "logaritmik ölçek gerçek mumların sağ ekseninde uygulanır");
  await sec("olcek", "normal");
  await bolum(3);
  await tik('[data-ga="gecis"] input');
  await tik('[data-ga="dikey"] input');
  t.esit(await s.calistir(() => {
    const o = grafik.options();
    return [o.layout.background.type, o.grid.vertLines.visible, o.grid.horzLines.visible];
  }), ["gradient", true, false], "geçiş ve iki ızgara yönü bağımsız önizlenir");

  await bolum(4);
  t.esit(await s.calistir(() => document.querySelectorAll(".ga-kart .ga-ornek").length), 8, "sekiz hazır tema önizlemesi");
  await tik('[data-ga-kart="1"]');
  t.esit(await s.calistir(() => [etkinTema(), renkler().zemin, masaRengi("panel")]),
    ["dark", "#101927", "#152133"], "tema kartı tuval ve arayüzü tek tıkla değiştirir");
  await tik(".ga-alt .bl-dugme:first-child");
  await tik(".bl-acilir .bl-menu-oge");
  await tik(".bl-acilir .bl-menu-ad");
  for (const harf of "Deneme") await s.tus(harf);
  await tik(".bl-acilir .bl-menu-kaydet");
  await s.tus("Escape");
  await tamam();

  const kayit = await ayarlar();
  t.esit([kayit.gorunum?.tema, kayit.gorunum?.ortak.tur, kayit.gorunumSablon?.[0]?.ad],
    ["dark", "heikin", "Deneme"], "Tamam görünümü ve şablonu kaydeder");
  await yenile(s);
  await s.tema(false);
  await s.kare(2);
  t.esit(await s.calistir(() => [etkinTema(), grafikGorunum.tur, document.querySelector('[data-bs="a"]').parentElement.hidden]),
    ["dark", "heikin", true], "yenilemeden sonra ayarlar kalır, sabit tema sistem temasını ezer");

  const once = await durumOku();
  await tik("#sonraki");
  await s.kare(2);
  let [, son, acikSon, es] = await durumOku();
  t.dogru(son > once[1] && son === acikSon && es, "HA ileri adımda yalnız yeni açılan mumu alır");
  await tik("#geri");
  await s.kare(2);
  t.esit(await durumOku(), once, "HA geri adımda gerçek seriyle birlikte geri alınır");

  await tik("#gorunum-dugme");
  await tik('[data-ga="sifirla"]');
  t.esit(await s.calistir(() => [grafikGoruntuSerisi, etkinTema()]), [null, "light"],
    "varsayılan önizleme ek seriyi kaldırır ve sistem temasına döner");
  await tik(".ga-alt .bl-dugme:first-child");
  await tik('.bl-acilir [data-ad="Deneme"] .bl-menu-oge');
  t.esit(await s.calistir(() => [grafikGorunum.tur, etkinTema()]), ["heikin", "dark"], "kayıtlı şablon geri uygulanır");
  await tik('[data-ga="sifirla"]');
  await tamam();
  t.esit((await ayarlar()).grafikRenk, undefined, "varsayılana dönüş onaylandığında eski renk alanı temizlenir");
  // Bilgi satırının zemini grafiğinkini izler; yazısı okunmayacak zeminde temanınki kalır.
  await s.tema(true);
  const satirZemini = (zemin) => s.calistir((z) => { gorunumCekirdek.kokUygula(gorunumCekirdek.dogrula({ tema: "dark", dark: { zemin: z } }), masaRenkBellek, zemineYazi); return getComputedStyle(document.querySelector("#satir")).backgroundColor; }, zemin);
  t.esit([await satirZemini("#0b1a2b"), await satirZemini("#fdf6e3")], ["rgb(11, 26, 43)", "rgb(12, 12, 13)"], "bilgi satırı koyu zemini izler, okunmayan açık zemini izlemez");
  const canli = await ac(t, {
    [DEPO.konum]: replayKonumu({ replay: false }),
    [DEPO.ayar]: { gorunum: { ortak: { tur: "heikin", sagBosluk: 31 } } },
  });
  t.yakin(await canli.calistir(() => gorunenDizi().to - durum.i), 31, 0.01,
    "replay kapalı ilk açılışta kayıtlı sağ boşluk kullanılır");
  t.esit(await canli.calistir(() => {
    const kaynak = durum.mumlar, acilislar = grafikHeikinAcilislar;
    const son = kaynak.at(-1), yeni = [son[0] + ZD[durum.zd], son[4], son[4] + 3, son[4] - 1, son[4] + 2, 1];
    canliUygula(kaynak, canliBirlestir(kaynak, [yeni]));
    const ekleme = grafikHeikinAcilislar === acilislar && grafikHeikinKaynak === durum.mumlar;
    const k = durum.i - 4, oncekiAcilis = acilislar[k - 1], eskiSonAcilis = acilislar[durum.i];
    const guncel = durum.mumlar, duzeltme = guncel[k].slice();
    duzeltme[2] *= 1.05;
    canliUygula(guncel, canliBirlestir(guncel, [duzeltme]));
    let beklenen = (guncel[0][1] + guncel[0][4]) / 2;
    for (let j = 0; j < durum.i; j++) {
      const m = durum.mumlar[j];
      beklenen = (beklenen + (m[1] + m[2] + m[3] + m[4]) / 4) / 2;
    }
    return [ekleme, grafikHeikinAcilislar === acilislar, oncekiAcilis === acilislar[k - 1],
      eskiSonAcilis !== acilislar[durum.i], grafikGoruntuSerisi.data().at(-1).open === beklenen];
  }), [true, true, true, true, true], "canlı ekleme önbelleği korur, tarihî düzeltme yalnız devamını yeniler");
  t.esit(await canli.calistir(() => {
    const gecmis = grafikHeikinAcilislar, i = durum.i, ilk = durum.mumlar[i][4], zaman = durum.mumlar[i][0] + ZD[durum.zd];
    durum.olusan = [zaman, ilk, ilk + 10, ilk - 1, ilk + 5, 1];
    kilitli(goster);
    const gecici = grafikGoruntuSerisi.data().at(-1);
    const beklenenAcilis = gecmis[i + 1];
    const kesin = [zaman, ilk, ilk + 20, ilk - 2, ilk + 15, 2];
    canliUygula(durum.mumlar, canliBirlestir(durum.mumlar, [kesin]));
    const son = grafikGoruntuSerisi.data().at(-1);
    return [gecici.close !== son.close, son.open === beklenenAcilis, durum.olusan === null, gecmis === grafikHeikinAcilislar];
  }), [true, true, true, true], "oluşan mum kesin mumla değişir ve HA öneki korunur");
  for (const [parite, zd] of [["BTCUSDT", "1h"], ["ETHUSDT", "1h"]]) {
    t.dogru(await canli.calistir(async (p, z) => {
      const oncekiKaynak = grafikHeikinKaynak;
      await yukleVeKonumla(p, z, null);
      const ilk = durum.mumlar[0];
      return grafikHeikinKaynak === durum.mumlar && grafikHeikinKaynak !== oncekiKaynak &&
        grafikHeikinAcilislar[0] === (ilk[1] + ilk[4]) / 2;
    }, parite, zd), parite + " " + zd + " yüklenince HA önbelleği yeni veriyle başlar");
  }
  t.esit([...s.hatalar, ...canli.hatalar], [], "sayfada hata yok");
};
