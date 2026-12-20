"use strict";

const { DEPO, replayKonumu, ac, yenile, depoOku, depoYaz, metin, nokta } = require("./_yardimci");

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

  t.esit(b.calistir(() => gorunumCekirdek.dogrula({
    ortak: {
      tur: "basamak", artiTip: "uzunKesik", sonTip: "uzunKesik", govdeOpaklik: 60,
      arayuzBoyut: "buyuk", arayuzAile: "esAralikli", imlec: "nokta", seansBicim: "serit",
      seanslar: { asya: { acik: true, renk: "#8B71D4", opaklik: 30, bas: "01:00", bit: "09:30" } },
    },
    dark: {}, light: {},
  })), {
    ortak: {
      tur: "basamak", sonTip: "uzunKesik", artiTip: "uzunKesik", govdeOpaklik: 60,
      arayuzBoyut: "buyuk", arayuzAile: "esAralikli", imlec: "nokta", seansBicim: "serit",
      seanslar: { asya: { acik: true, renk: "#8b71d4", opaklik: 30, bas: "01:00", bit: "09:30" } },
    },
    dark: {}, light: {},
  }, "Tur 51 alanları doğrulanır ve renkler küçük harfe çevrilir");
  t.esit(b.calistir(() => gorunumCekirdek.dogrula({
    ortak: {
      tur: "isaretli", govdeOpaklik: 101, imlec: "yok", arayuzBoyut: "dev", arayuzAile: "web",
      seanslar: { asya: { bas: "25:00", opaklik: 120, renk: "red" }, bilinmeyen: { acik: true } },
    },
    dark: {}, light: {},
  })), { ortak: { tur: "isaretli" }, dark: {}, light: {} },
  "geçersiz Tur 51 değerleri ve seans saatleri ayıklanır");
  t.dogru(b.calistir(() => {
    const oran = (a, b) => {
      const x = gorunumCekirdek.parlaklik(a), y = gorunumCekirdek.parlaklik(b);
      return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
    };
    const acik = GA_KARTLAR.filter((k) => k[1] === "light").length;
    const ozelTemalar = GA_KARTLAR.filter((k) => k[3]);
    return GA_KARTLAR.length === 16 && acik >= 5 && ozelTemalar.every(([, , , panel]) => {
      const r = gorunumCekirdek.panelRenkleri(panel);
      return [r.panel, r.kutu, r.hover].every((z) => oran(z, r.yazi) >= 4.5 && oran(z, r.yazi2) >= 4.5);
    });
  }), "16 hazır tema, en az 5 açık tema ve tüm özel temalarda ≥ 4,5:1 kontrast");
  t.dogru(b.calistir(() => {
    const oran = (a, b) => {
      const x = gorunumCekirdek.parlaklik(a), y = gorunumCekirdek.parlaklik(b);
      return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
    };
    const alanlar = ["zemin", "vurgu", "yukari", "asagi", "panel", "eksenRenk", "artiRenk", "dikeyRenk", "yatayRenk"];
    return [["#131722", "#3a6ea5", "#089981", "#f23645", "dark"], ["#fbf7ec", "#a58f70", "#089981", "#f23645", "light"]]
      .every(([z, v, y, a, tema]) => {
        const sonuc = gorunumCekirdek.ozelTema(z, v, y, a);
        const p = gorunumCekirdek.panelRenkleri(sonuc.renkler.panel);
        return sonuc.tema === tema && alanlar.every((k) => /^#[0-9a-f]{6}$/i.test(sonuc.renkler[k])) &&
          oran(z, sonuc.renkler.eksenRenk) >= 4.5 && oran(z, sonuc.renkler.vurgu) >= 4.5 &&
          oran(p.panel, p.yazi) >= 4.5 && oran(p.panel, p.yazi2) >= 4.5;
      });
  }), "ozelTema koyu ve açık zemin için uyumlu ve kontrastlı renkler türetir");
  t.esit(b.calistir(() => {
    const gecerli = JSON.stringify({
      v: 1,
      gorunum: {
        tema: "dark",
        ortak: { tur: "sutun", artiTip: "uzunKesik", seanslar: { londra: { acik: true, bas: "08:00", bit: "17:00" } } },
        dark: { zemin: "#102030" }, light: {},
      },
    });
    const coz = gorunumCekirdek.sablonCoz(gecerli);
    const bozuklar = [
      "{bozuk",
      JSON.stringify({ v: 2, gorunum: { ortak: {}, dark: {}, light: {} } }),
      JSON.stringify({ v: 1, ekstra: 1, gorunum: { ortak: {}, dark: {}, light: {} } }),
      JSON.stringify({ v: 1, gorunum: { ortak: { bilinmeyen: true }, dark: {}, light: {} } }),
      JSON.stringify({ v: 1, gorunum: { ortak: { seanslar: { asya: { bas: "25:00" } } }, dark: {}, light: {} } }),
      JSON.stringify({ v: 1, gorunum: { ortak: {}, dark: { zemin: "red" }, light: {} } }),
      "x".repeat(12001),
    ];
    return [coz?.tema, coz?.ortak?.tur, coz?.dark?.zemin, bozuklar.map((m) => gorunumCekirdek.sablonCoz(m))];
  }), ["dark", "sutun", "#102030", [null, null, null, null, null, null, null]],
  "sablonCoz geçerli JSON şablonunu çözer, bozuk veya beklenmeyen metni reddeder");

  const eski = { zemin: "#102030", izgara: "#314253", yukari: "#008855", izgaraGizli: true };
  const s = await ac(t, { [DEPO.konum]: replayKonumu(), [DEPO.ayar]: { grafikRenk: { dark: eski, light: eski } } });
  const ayarlar = () => depoOku(s, DEPO.ayar);
  // Pencerenin içi kaydırılır: alt çubuğun altında kalan öğeye tıklamak "Tamam"a basardı.
  const tik = async (secici) => {
    await s.calistir((sc) => document.querySelector(sc)?.scrollIntoView({ block: "nearest" }), secici);
    return s.ogeyeTikla(secici);
  };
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
  t.esit(await s.calistir(() => document.querySelectorAll(".ga-kart .ga-ornek").length), 16, "on altı hazır tema önizlemesi");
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
  // Canlı sayfa öndeydi; arka sekmede kare çizilmez, ilk sayfa yeniden öne alınır.
  await s.cdp("Page.bringToFront");
  // ─── Tur 51: Hızlı grafik türü, 4 yeni tür, tema atölyesi, palet, yazı, imleç ───
  await s.calistir(() => temaUygula());
  await s.kare(2);

  // 1. Hızlı grafik türü menüsü + klavye + favori + 4 yeni tür
  t.esit(await s.calistir(() => document.querySelector("#grafik-tur-dugme").dataset.tur), "mum", "hızlı tür düğmesi mum ile başlar");
  await tik("#grafik-tur-dugme");
  t.esit(await s.calistir(() => {
    const menu = document.querySelector(".ga-tur-menu");
    const basliklar = [...menu.querySelectorAll("h3")].map((h) => h.textContent);
    const satirlar = [...menu.querySelectorAll(".ga-tur-satir")];
    return [basliklar, satirlar.length, satirlar.every((r) => !!r.querySelector(".ga-tur-ikon svg") && !!r.querySelector(".ga-tur-yildiz"))];
  }), [["Mumlar", "Çizgiler", "Alanlar"], 11, true], "hızlı tür menüsü 3 grup, 11 simgeli ve yıldızlı satır");
  await s.tus("ArrowDown");
  await s.tus("ArrowRight");
  await s.tus("Enter");
  t.esit(await s.calistir(() => [
    document.activeElement.textContent, document.activeElement.getAttribute("aria-pressed"), ayar.grafikTurFavori,
  ]), ["★", "true", ["bos"]], "klavyeyle favori yıldızı işaretlenir ve kaydedilir");
  await s.tus("ArrowLeft");
  t.esit(await s.calistir(() => document.activeElement.dataset.gaTur), "bos", "sol ok tür düğmesine döner");
  await s.tus("Escape");
  t.esit(await s.calistir(() => [!!document.querySelector(".ga-tur-menu"), document.activeElement.id]),
    [false, "grafik-tur-dugme"], "Esc tür menüsünü kapatır ve odağı düğmeye döndürür");

  for (const tur of ["isaretli", "basamak", "sutun", "yuksekDusuk"]) {
    await tik("#grafik-tur-dugme");
    await tik(`[data-ga-tur="${tur}"]`);
    const bilgi = await s.calistir(() => ({
      dugme: document.querySelector("#grafik-tur-dugme").dataset.tur,
      tur: grafikGorunum.tur,
      son: grafikGoruntuSerisi?.data().at(-1)?.time,
      acikSon: durum.mumlar[durum.i][0],
      es: grafikGoruntuSerisi?.data().length === mumSerisi.data().length,
      opts: grafikGoruntuSerisi?.options(),
      nokta: grafikGoruntuSerisi?.data().at(-1),
    }));
    t.esit([bilgi.dugme, bilgi.tur, bilgi.son, bilgi.es], [tur, tur, bilgi.acikSon, true],
      tur + " menüden seçilir ve gelecek sızmadan eşlenir");
    if (tur === "isaretli") t.esit(bilgi.opts.pointMarkersVisible, true, "işaretçili çizgide işaretçiler görünür");
    if (tur === "basamak") t.esit(bilgi.opts.lineType, await s.calistir(() => LWC.LineType.WithSteps), "basamaklı çizgi WithSteps kullanır");
    if (tur === "yuksekDusuk") t.esit(bilgi.nokta.open, bilgi.nokta.close, "yüksek-düşük serisinde open === close");
  }
  await yenile(s);
  t.esit(await s.calistir(() => [ayar.grafikTurFavori, grafikGorunum.tur, document.querySelector("#grafik-tur-dugme").dataset.tur]),
    [["bos"], "yuksekDusuk", "yuksekDusuk"], "favori ve son seçili tür yenilemeden sonra kalır");
  await depoYaz(s, { [DEPO.ayar]: { ...await ayarlar(), grafikTurFavori: ["bos", "uydurma", 42, "bos"] } });
  await yenile(s);
  t.esit(await s.calistir(() => gaTurFavorileri()), ["bos"], "bozuk favori değerleri ayıklanır ve tekilleştirilir");
  await tik("#grafik-tur-dugme");
  await tik('[data-ga-tur="mum"]');

  // 2. Tema atölyesi: filtreler, Kendi temam, dışa/içe aktar
  await tik("#gorunum-dugme");
  await bolum(4);
  await tik('[data-ga-filtre="light"]');
  const acikSayi = await s.calistir(() => document.querySelectorAll(".ga-kart").length);
  t.dogru(acikSayi >= 5 && acikSayi === await s.calistir(() => GA_KARTLAR.filter((k) => k[1] === "light").length),
    "açık tema filtresi yalnız açık temaları gösterir (≥ 5)");
  await tik('[data-ga-filtre="dark"]');
  t.esit(await s.calistir(() => document.querySelectorAll(".ga-kart").length), 9, "koyu tema filtresi 9 koyu tema gösterir");
  await tik('[data-ga-filtre="tum"]');
  t.esit(await s.calistir(() => document.querySelectorAll(".ga-kart").length), 16, "tümü filtresi 16 kart gösterir");

  await tik('[aria-label="Kendi temam: Zemin"]');
  await tik('.bl-acilir [data-renk="#131722"]');
  await tik("[data-ga-ozel-uygula]");
  t.esit(await s.calistir(() => {
    const k = gaPencere.taslak.dark;
    return [gaPencere.taslak.tema, k.zemin, !!k.panel && !!k.eksenRenk && !!k.artiRenk && !!k.dikeyRenk && !!k.yatayRenk, renkler().zemin];
  }), ["dark", "#131722", true, "#131722"], "Kendi temam 4 ana renkten yardımcı tonları türetip uygular");

  await tik(".ga-aktarim .ga-aksiyonlar button:first-child");
  t.dogru(await s.calistir(() => !!gorunumCekirdek.sablonCoz(document.querySelector(".ga-sablon-metin").value)),
    "Dışa aktar geçerli JSON şablonu yazar");
  const oncekiTaslak = await s.calistir(() => JSON.stringify(gaPencere.taslak));
  await s.calistir(() => {
    const el = document.querySelector(".ga-sablon-metin");
    el.value = "{bozuk";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await tik(".ga-aktarim .ga-aksiyonlar button:last-child");
  t.esit(await s.calistir(() => [
    document.querySelector(".ga-sablon-metin").getAttribute("aria-invalid"),
    /geçersiz/i.test(document.querySelector(".ga-aktarim-durum").textContent),
    JSON.stringify(gaPencere.taslak),
  ]), ["true", true, oncekiTaslak], "bozuk şablon içe aktarımda hata verir ve taslağı değiştirmez");
  const iceMetin = JSON.stringify({
    v: 1,
    gorunum: { tema: "light", ortak: { tur: "basamak" }, dark: {}, light: { zemin: "#f6f9fc" } },
  });
  await s.calistir((m) => {
    const el = document.querySelector(".ga-sablon-metin");
    el.value = m;
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, iceMetin);
  t.esit(await s.calistir(() => document.querySelector(".ga-sablon-metin").hasAttribute("aria-invalid")),
    false, "girdi düzenlenince aria-invalid temizlenir");
  await tik(".ga-aktarim .ga-aksiyonlar button:last-child");
  t.esit(await s.calistir(() => [etkinTema(), grafikGorunum.tur, renkler().zemin]),
    ["light", "basamak", "#f6f9fc"], "geçerli JSON şablonu önizlemeye uygulanır");
  await tik('[data-ga="sifirla"]');

  // 3. Mum paletleri ve gövde opaklığı
  await bolum(0);
  t.esit(await s.calistir(() => document.querySelectorAll("[data-ga-palet]").length), 6, "altı mum paleti düğmesi var");
  await tik('[data-ga-palet="5"]');
  t.esit(await s.calistir(() => [
    renkler().yukari, renkler().asagi, document.querySelector('[data-ga-palet="5"]').getAttribute("aria-pressed"),
  ]), ["#009e73", "#cc79a7", "true"], "renk körü dostu palet mum renklerini tek tıkla uygular");
  await tik('[data-ga="govdeOpaklik"]');
  await s.tus("ArrowLeft");
  t.dogru(await s.calistir(() => grafikGorunum.govdeOpaklik < 100 && mumSerisi.options().upColor.startsWith("rgba(") && !!grafikSonFiyat),
    "gövde opaklığı düşürülünce mum rgba olur ve son fiyat çizgisi yedek seriye geçer");

  // 4. Yazı boyutu ve ailesi (eksenden bağımsız, büyükte taşma yok)
  await bolum(4);
  const eksenBoyutu = await s.calistir(() => grafik.options().layout.fontSize);
  await sec("arayuzBoyut", "kucuk");
  t.esit(await s.calistir(() => [
    document.documentElement.dataset.gaBoyut, getComputedStyle(document.body).fontSize, grafik.options().layout.fontSize,
  ]), ["kucuk", "11px", eksenBoyutu], "küçük arayüz yazısı eksen boyutundan bağımsız uygulanır");
  await sec("arayuzBoyut", "buyuk");
  await sec("arayuzAile", "esAralikli");
  await s.boyut(1366, 768);
  await s.kare(2);
  t.esit(await s.calistir(() => [
    document.documentElement.dataset.gaBoyut, document.documentElement.dataset.gaAile,
    getComputedStyle(document.body).fontSize,
    /mono/i.test(getComputedStyle(document.body).fontFamily),
    grafik.options().layout.fontSize,
    [".ust", "#serit", ".ga-pencere"].every((q) => {
      const el = document.querySelector(q);
      return el.scrollWidth <= el.clientWidth + 1;
    }) && document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
  ]), ["buyuk", "esAralikli", "14px", true, eksenBoyutu, true],
  "büyük eş aralıklı yazı eksenden bağımsızdır ve 1366×768'de yatay taşma yapmaz");
  await sec("arayuzAile", "dar");
  t.esit(await s.calistir(() => document.documentElement.dataset.gaAile), "dar", "dar yazı ailesi uygulanır");
  await tamam();
  await yenile(s);
  t.esit(await s.calistir(() => [document.documentElement.dataset.gaBoyut, document.documentElement.dataset.gaAile]),
    ["buyuk", "dar"], "yazı boyutu ve ailesi yenilemede kalır");

  // 5. İmleç biçimleri ve uzunKesik
  await tik("#gorunum-dugme");
  await bolum(3);
  await tik('[data-ga="artiTip"]');
  t.dogru(await s.calistir(() => !!document.querySelector('.bl-acilir [role="option"][data-deger="uzunKesik"]')),
    "uzunKesik çizgi tipi listede var");
  await tik('.bl-acilir [role="option"][data-deger="duz"]');
  await sec("artiTip", "uzunKesik");
  t.esit(await s.calistir(() => grafik.options().crosshair.vertLine.style),
    await s.calistir(() => LWC.LineStyle.LargeDashed), "uzunKesik çizgi tipi seçilip LargeDashed olarak uygulanır");
  await sec("imlec", "dikey");
  t.esit(await s.calistir(() => {
    const c = grafik.options().crosshair;
    return [c.vertLine.visible, c.horzLine.visible, c.horzLine.labelVisible];
  }), [true, false, false], "yalnız dikey imleçte yatay çizgi ve etiketi gizli");
  await sec("imlec", "ok");
  t.esit(await s.calistir(() => {
    const c = grafik.options().crosshair;
    const alan = document.querySelector("#grafik");
    alan.style.cursor = "";
    return [
      c.vertLine.visible, c.horzLine.visible, c.vertLine.labelVisible, c.horzLine.labelVisible,
      alan.dataset.gaImlec, getComputedStyle(alan.querySelector(".tv-lightweight-charts")).cursor,
    ];
  }), [false, false, false, false, "ok", "default"], "ok imlecinde çizgiler ve etiketler gizli, imleç default");
  await sec("imlec", "nokta");
  t.esit(await s.calistir(() => {
    const c = grafik.options().crosshair;
    return [c.vertLine.visible, c.horzLine.labelVisible];
  }), [false, true], "nokta imlecinde dikey çizgi gizli, yatay etiket açık");
  await tamam();
  const gk = await s.kutu("#grafik");
  await s.fare("mouseMoved", gk.ox, gk.oy);
  await s.kare(2);
  t.esit(await s.calistir(() => document.querySelector(".ga-imlec-nokta")?.hidden), false, "nokta imleci fare hareketinde görünür");
  await tik("#gorunum-dugme");
  await bolum(3);
  await sec("imlec", "arti");
  await tamam();
  t.esit(await s.calistir(() => document.querySelector(".ga-imlec-nokta")?.hidden), true, "artıya dönünce nokta imleci gizlenir");
  await tik("#gorunum-dugme");
  await tik('[data-ga="sifirla"]');
  await tamam();
  await s.boyut(ekranG, ekranY);
  await s.kare(2);

  t.esit([...s.hatalar, ...canli.hatalar], [], "sayfada hata yok");
};
