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

  t.esit(await s.calistir(() => {
    const basliklar = (kap) => [...kap.querySelectorAll(".bl-bolum")].map((el) => el.textContent);
    return [basliklar(document.querySelector(".bl-pencere")),
      basliklar(cizimAyarStil({ tur: "kutu" }, stilAlanlariOf("kutu")))];
  }), [["Çizgi", "Uçlar", "Bilgiler"], ["Çizgi", "Dolgu", "Orta çizgi"]], "trend ve kutu stilleri ilgili bölümlere ayrılır");
  await tik('.bl-pencere input[type="range"][aria-label="Çizgi opaklığı"]');
  await s.tus("End");
  await s.tus("ArrowLeft");
  t.esit(await s.calistir(() => [
    document.querySelector(".cizim-ayar-yuzde").textContent,
    document.querySelector('.bl-pencere input[type="range"]').getAttribute("aria-valuetext"),
  ]), ["%99", "%99"], "çizgi opaklığı yüzde işaretiyle gösterilir ve okunur");
  await sekme("Metin");
  await tik('.bl-pencere input[aria-label="Metin"]');
  await s.yaz("Seans çizgisi");
  await sekme("Koordinatlar");
  t.esit(await s.calistir(() => document.querySelectorAll(".bl-pencere input[type=datetime-local]").length), 2,
    "kör seans dışında her noktanın UTC girdisi var");
  t.esit(await s.calistir(() => document.querySelector('.bl-pencere input[aria-label="1. nokta fiyatı"]').value),
    ilk.n[0].p.toFixed(2), "BTCUSDT koordinat fiyatı iki ondalıkla gösterilir");
  await s.tus("Escape");
  await s.kare(3);
  const duzenlenen = (await liste())[0];
  t.esit([duzenlenen.stil.saydamlik, duzenlenen.stil.metin, duzenlenen.n], [0.99, "Seans çizgisi", ilk.n],
    "stil ve metin saklanır, koordinatlara bakmak noktaları yuvarlamaz");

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
  await s.calistir(() => {
    const metin = document.createElement("span");
    metin.id = "cizim-test-kopya";
    metin.textContent = "Sayfadan kopyalanacak metin";
    metin.style.position = "fixed";
    document.body.append(metin);
    const aralik = document.createRange();
    aralik.selectNodeContents(metin);
    document.getSelection().removeAllRanges();
    document.getSelection().addRange(aralik);
    window.addEventListener("keydown", (e) => { metin.dataset.yutuldu = String(e.defaultPrevented); }, { once: true });
  });
  await s.tus("c", { ctrl: true });
  t.esit(await s.calistir(() => {
    const metin = document.getElementById("cizim-test-kopya");
    const sonuc = [metin.dataset.yutuldu, fareCizimPanosi];
    document.getSelection().removeAllRanges();
    metin.remove();
    return sonuc;
  }), ["false", null], "seçili sayfa metninde Ctrl+C tarayıcıya kalır");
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
    const onceki = { mumlar: durum.mumlar, i: durum.i, parite: durum.parite };
    const sure = ZD[durum.zd], cuma = Date.UTC(2024, 0, 5, 20) / 1000;
    const pazar = cuma + 48 * 3600, fiyat = 1.1234567;
    const zamandanBaskaOkuma = () => { throw new Error("Kapalı mumun fiyatı veya hacmi okundu"); };
    const kapaliMum = (t) => Object.defineProperties([t, 0, 0, 0, 0, 0],
      Object.fromEntries([1, 2, 3, 4, 5].map((k) => [k, { get: zamandanBaskaOkuma }])));
    Object.assign(durum, { mumlar: [[cuma - sure], [cuma], kapaliMum(pazar), kapaliMum(pazar + sure)],
      i: 1, parite: "EURUSD" });
    try {
      const j = [1.5, 2, 2.5, 3, 4];
      const ileri = dizidenZamana(2);
      const c = { id: "hafta-sonu", tur: "trend", n: [{ t: cuma, p: fiyat }, { t: ileri, p: fiyat }] };
      cizimAyarAc(c);
      const panel = document.querySelector(".bl-pencere");
      panel.querySelectorAll('[role="tab"]')[2].click();
      const tarih = panel.querySelector('input[aria-label="2. nokta tarihi ve saati (UTC)"]');
      const girdi = panel.querySelector('input[aria-label="2. nokta fiyatı"]');
      return [j.map((v) => zamandanDizi(dizidenZamana(v))), ileri - cuma,
        tarih.value.slice(0, 16), girdi.value, c.n[1].p];
    } finally {
      Object.assign(durum, onceki);
      pencere.kapat();
    }
  }), [[1.5, 2, 2.5, 3, 4], 172800, "2024-01-07T20:00", "1.12346", 1.1234567],
  "48 saatlik boşlukta ileri mum indeksleri korunur ve koordinat penceresi fiyat ya da hacim okumaz");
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
  await surukle(g.x + 405, g.y + 300, 40, 38, 2);
  t.esit([(await liste()).length, (await liste()).at(-2).n], [5, yatay.n], "Ctrl+sürükle kopyayı taşır, aslı kalır");

  // Mıknatıs kapalıyken Ctrl basılı nokta koymak OHLC'ye yapışır (geçici tersi).
  const mumj = await s.calistir(() => durum.i - 35);
  const mumBilgi = await s.calistir((j) => {
    const r = document.querySelector("#grafik").getBoundingClientRect();
    const m = durum.mumlar[j];
    return { x: Math.round(r.left + diziX(j)), yHigh: Math.round(r.top + yHesapla(m[2])), high: m[2], ohlc: m.slice(1, 5) };
  }, mumj);
  await s.tus("y");
  await s.fare("mouseMoved", mumBilgi.x, mumBilgi.yHigh - 5, { modifiers: 2 });
  await s.fare("mousePressed", mumBilgi.x, mumBilgi.yHigh - 5, { button: "left", buttons: 1, clickCount: 1, modifiers: 2 });
  await s.fare("mouseReleased", mumBilgi.x, mumBilgi.yHigh - 5, { button: "left", clickCount: 1, modifiers: 2 });
  await s.kare(2);
  const miknatisY = (await liste()).at(-1);
  t.dogru(miknatisY.tur === "yatay" && miknatisY.n[0].p === mumBilgi.high, "mıknatıs kapalıyken Ctrl basılı nokta koymak OHLC'ye yapışır");
  await s.tus("Delete");
  await s.kare(1);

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
