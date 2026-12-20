"use strict";

const { DEPO, replayKonumu, ac, yer, cizimListesi, yenile } = require("./_yardimci");

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });
  const son = await s.calistir(() => durum.i);
  const a = await yer(s, son - 48, 0.35), b = await yer(s, son - 25, 0.57);
  const liste = () => cizimListesi(s);
  const tik = (secici) => s.ogeyeTikla(secici);
  const cubuk = (id) => tik('#cizim-ayar [data-cubuk="' + id + '"]');
  const sekme = async (ad) => {
    const i = await s.calistir((ad) => [...document.querySelectorAll(".bl-pencere [role=tab]")].findIndex((el) => el.textContent === ad), ad);
    await tik(".bl-pencere [role=tab]:nth-child(" + (i + 1) + ")");
    await s.kare(2);
  };
  const ilkSec = async () => {
    const g = await s.kutu("#grafik");
    const p = await s.calistir(() => {
      const n = cizimler()[0].n[0];
      return { x: xHesapla(n.t), y: yHesapla(n.p) };
    });
    await s.tikla(g.x + p.x, g.y + p.y);
    await s.kare(2);
  };

  await s.tus("t");
  await s.tikla(a.x, a.y);
  await s.tikla(b.x, b.y);
  await s.kare(2);
  const ilk = (await liste())[0];
  t.esit(ilk.tur, "trend", "gerçek tıklamalarla trend çizilir");
  await s.ciftTikla(a.x, a.y);
  await s.kare(2);
  t.esit(await s.calistir(() => [...document.querySelectorAll(".bl-pencere [role=tab]")].map((el) => el.textContent)),
    ["Stil", "Metin", "Koordinatlar", "Görünürlük"], "çift tıkla ortak pencere açılır");

  await tik('.bl-pencere input[aria-label="Çizgi opaklığı (%)"]');
  await s.tus("a", { ctrl: true });
  await s.yaz("45");
  await sekme("Metin");
  await tik('.bl-pencere input[aria-label="Metin"]');
  await s.yaz("Seans çizgisi");
  await sekme("Koordinatlar");
  t.esit(await s.calistir(() => document.querySelectorAll(".bl-pencere input[type=datetime-local]").length), 2,
    "kör seans dışında her noktanın UTC girdisi var");
  await s.tus("Escape");
  await s.kare(3);
  t.esit([(await liste())[0].stil.saydamlik, (await liste())[0].stil.metin], [0.45, "Seans çizgisi"], "stil ve metin saklanır");

  await cubuk("kilit");
  await cubuk("ayar");
  await sekme("Koordinatlar");
  t.esit(await s.calistir(() => document.querySelector('.bl-pencere input[aria-label="1. nokta fiyatı"]').matches(":disabled")),
    true, "kilitliyken fiyat girdisi kapalıdır");
  await s.tus("Escape");
  await s.kare(2);
  await cubuk("kilit");
  await cubuk("kopyala");
  const kopya = (await liste())[1];
  t.dogru(kopya.id !== ilk.id && kopya.n[0].t > ilk.n[0].t && kopya.n[0].p !== ilk.n[0].p, "kopya yeni kimlik ve kaydırılmış konum alır");
  await s.tus("z", { ctrl: true });
  await s.kare(2);
  t.esit((await liste()).length, 1, "çoğaltma geri alınır");

  await ilkSec();
  await s.tus("c", { ctrl: true });
  await s.tus("v", { ctrl: true });
  await s.kare(2);
  t.esit((await liste()).length, 2, "Ctrl+C ve Ctrl+V çizimi çoğaltır");
  await cubuk("sira");
  await tik(".cizim-sira-menu button:nth-child(2)");
  t.esit((await liste())[1].id, ilk.id, "arkaya al çizim sırasını değiştirir");
  await s.tus("d", { ctrl: true });
  await s.kare(2);
  t.esit((await liste()).length, 3, "Ctrl+D seçimi çoğaltır");

  await tik("#nesne-dugme");
  await s.kare(2);
  await tik(".nesne-satir:first-child button:nth-of-type(2)");
  await s.tus("a", { ctrl: true });
  await s.yaz("Açılış eğimi");
  await s.tus("Enter");
  await tik(".nesne-satir:first-child button:nth-of-type(3)");
  t.esit((await liste()).at(-1).gizli, true, "nesne listesinden çizim gizlenir");
  await tik(".nesne-satir:first-child button:nth-of-type(3)");
  await tik(".nesne-satir:first-child .nesne-sec");
  await cubuk("ayar");
  await sekme("Görünürlük");
  await tik('.cizim-ayar-zd label:nth-child(8)');
  await s.tus("Escape");
  await yenile(s);
  const kayitli = (await liste()).at(-1);
  t.esit([kayitli.ad, kayitli.zdGorunur.includes("4h")], ["Açılış eğimi", false], "ad ve zaman dilimi filtresi yenilemede korunur");

  t.esit(await s.calistir(() => {
    const m = durum.mumlar, son = durum.i, t = m[son][0], sure = ZD[durum.zd];
    durum.mumlar = new Proxy(m, {
      get(hedef, alan) {
        if (/^\d+$/.test(String(alan)) && Number(alan) > son) throw new Error("Açılmamış mum okundu");
        return Reflect.get(hedef, alan);
      },
    });
    try { return [zamandanDizi(t + 2 * sure) - son, dizidenZamana(son + 2) - t]; }
    finally { durum.mumlar = m; }
  }), [2, 28800], "geleceğe uzatılan koordinat kapalı mum verisi okumaz");
  const g = await s.kutu("#grafik");
  const surukle = async (x, y, dx, dy, modifiers) => {
    await s.fare("mouseMoved", x, y, { modifiers });
    await s.fare("mousePressed", x, y, { button: "left", buttons: 1, clickCount: 1, modifiers });
    await s.fare("mouseMoved", x + dx, y + dy, { button: "left", buttons: 1, modifiers });
    await s.kare(2);
    await s.fare("mouseReleased", x + dx, y + dy, { button: "left", clickCount: 1, modifiers });
    await s.kare(2);
  };
  await s.tus("t");
  await surukle(g.x + 350, g.y + 300, 110, 18, 8);
  const yatay = (await liste()).at(-1);
  t.dogru(Math.abs(yatay.n[0].p - yatay.n[1].p) < 1e-8, "Shift küçük eğimi yataya oturtur");
  await surukle(g.x + 350, g.y + 300, 40, 38, 2);
  t.esit([(await liste()).length, (await liste()).at(-2).n], [5, yatay.n], "Ctrl+sürükle kopyayı taşır, aslı kalır");

  await tik("#kor-dugme");
  await s.kare(3);
  await tik("#nesne-dugme");
  t.esit(await s.calistir(() => document.querySelectorAll(".nesne-satir").length), 0, "kör seansta eski çizimler listelenmez");
  await s.tus("Escape");
  const kor = await s.kutu("#grafik");
  await s.tus("t");
  await surukle(kor.x + 300, kor.y + 250, 140, 80, 0);
  await cubuk("ayar");
  await sekme("Koordinatlar");
  t.esit(await s.calistir(() => document.querySelectorAll(".bl-pencere input[type=datetime-local]").length), 0,
    "kör seansta koordinat sekmesi tarih alanı kurmaz");
  await s.tus("Escape");
  t.esit(s.hatalar, [], "sayfada hata yok");
};
