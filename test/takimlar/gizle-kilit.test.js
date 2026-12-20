"use strict";

// Tur 8 G8: çizimleri gizle / kilitle ve ekran görüntüsü.
// Gizli: "cizim" grubu çizilmez ve tıklanmaz, Long/Short görünür ve çalışır; Ctrl+Alt+H; araç seçilince gizlilik kalkar.
// Kilitli: çizim seçilir ama taşınmaz/boyutlanmaz/silinmez, pozisyon etkilenmez, yeni çizim yapılabilir.
// Kalıcılık (yenileme), eski depo (alanlar yok = kapalı), ekran görüntüsü düğmesi ve indirmesi.
const { DEPO, replayKonumu, ac, yenile, depoYaz, depoOku, bildirimler, gorunur, cizimListesi } = require("./_yardimci");

module.exports = async (t) => {
  let s = await ac(t, { [DEPO.konum]: replayKonumu() });

  // Sahne: bir dikdörtgen ve kapanmış bir Long, ekranda görünen mumlardan hesaplanan zaman ve fiyatlarla.
  const sahne = await s.calistir(() => {
    const m = durum.mumlar, i = durum.i, k = (j) => m[j][4];
    return {
      kutu: { id: "k1", tur: "kutu", n: [{ t: m[i - 40][0], p: k(i - 27) * 1.004 }, { t: m[i - 25][0], p: k(i - 27) * 0.996 }] },
      long: { id: "l1", tur: "long", durum: "kapali", kilit: true, zd: "4h", girisMumu: m[i - 13][0],
        n: [{ t: m[i - 12][0], p: k(i - 8) }, { t: m[i - 4][0], p: k(i - 8) * 1.01 }, { t: m[i - 4][0], p: k(i - 8) * 0.995 }],
        cikis: k(i - 8) * 1.01, cikisT: m[i - 6][0], neden: "hedef" },
    };
  });
  const SEED = (ayar) => ({ [DEPO.konum]: replayKonumu(), [DEPO.cizim]: { BTCUSDT: [sahne.kutu, sahne.long] }, [DEPO.ayar]: ayar });
  const kur = async (ayar) => {
    await depoYaz(s, SEED(ayar));
    await yenile(s);
    await s.calistir(() => {
      window.__say = { kutu: 0, long: 0 };
      for (const ad of ["kutu", "long"]) {
        const tur = cizim.turler[ad], o = tur.ciz;
        tur.ciz = function (...a) { window.__say[ad]++; return o.apply(this, a); };
      }
    });
  };
  // Bir türün o anki karede kaç kez çizildiği.
  const cizilen = async (ad) => {
    await s.calistir(() => { window.__say = { kutu: 0, long: 0 }; cizimKatmani.guncelle(); });
    await s.kare(4);
    return s.calistir((ad) => window.__say[ad], ad);
  };
  const durumu = () => s.calistir(() => ({
    gizli: ayar.cizimGizli, kilitli: ayar.cizimKilitli, secili: cizim.secili,
    gizleAktif: document.querySelector("#cizim-gizle")?.classList.contains("aktif"),
    kilitAktif: document.querySelector("#cizim-kilit")?.classList.contains("aktif"),
  }));
  const kutuN = async () => (await cizimListesi(s)).find((c) => c.id === "k1")?.n;
  // Kutunun üst kenarının orta noktası ve Long kutusunun içi (sayfa pikseli).
  const yerler = () => s.calistir(() => {
    const r = document.querySelector("#grafik").getBoundingClientRect(), d = cizim.depo.BTCUSDT;
    const k = d.find((c) => c.id === "k1"), l = d.find((c) => c.id === "l1");
    const kx = (xHesapla(k.n[0].t) + xHesapla(k.n[1].t)) / 2, ky = yHesapla(Math.max(k.n[0].p, k.n[1].p));
    const lx = (xHesapla(l.n[0].t) + xHesapla(l.n[1].t)) / 2, ly = (yHesapla(l.n[0].p) + yHesapla(l.n[1].p)) / 2;
    return { kutu: { x: Math.round(r.left + kx), y: Math.round(r.top + ky) }, long: { x: Math.round(r.left + lx), y: Math.round(r.top + ly) } };
  });
  const bos = () => s.calistir(() => { const r = document.querySelector("#grafik").getBoundingClientRect(); return { x: Math.round(r.left + 120), y: Math.round(r.top + r.height * 0.85) }; });
  const imlec = async () => { await s.tus("Escape"); await s.kare(2); };

  // ─── Başlangıç: eski depo (alanlar yok = kapalı) ───────────────────────────
  await kur({ vwap: false, stratejiId: "" });
  for (const id of ["#cizim-gizle", "#cizim-kilit"]) t.dogru(await gorunur(s, id), `${id} düğmesi araç sütununda`);
  t.esit(await durumu(), { gizli: undefined, kilitli: undefined, secili: null, gizleAktif: false, kilitAktif: false }, "eski depo: alanlar yok, ikisi de kapalı, düğmeler vurgusuz");
  t.dogru((await cizilen("kutu")) > 0 && (await cizilen("long")) > 0, "eski depo: çizimler görünür");
  let y = await yerler();
  await s.tikla(y.kutu.x, y.kutu.y);
  t.esit((await durumu()).secili, "k1", "eski depo: dikdörtgen tıklanınca seçilir");
  const ilk = await kutuN();
  await s.surukle(y.kutu.x, y.kutu.y, y.kutu.x + 40, y.kutu.y + 30);
  await s.kare(2);
  t.dogru(JSON.stringify(await kutuN()) !== JSON.stringify(ilk), "eski depo: kilitsiz dikdörtgen sürüklenince değişir");
  await kur({ vwap: false });

  // ─── Gizle ─────────────────────────────────────────────────────────────────
  y = await yerler();
  await s.tikla(y.kutu.x, y.kutu.y);
  t.esit((await durumu()).secili, "k1", "gizlemeden önce dikdörtgen seçili");
  await s.ogeyeTikla("#cizim-gizle");
  await s.kare(3);
  t.esit(await durumu(), { gizli: true, kilitli: undefined, secili: null, gizleAktif: true, kilitAktif: false }, "gizle: durum açık, düğme vurgulu, seçili çizim bırakıldı");
  t.esit((await depoOku(s, DEPO.ayar)).cizimGizli, true, "gizle: ayar.cizimGizli depoya yazıldı");
  t.esit([await cizilen("kutu"), (await cizilen("long")) > 0], [0, true], "gizli: dikdörtgen çizilmez, Long çizilir");
  await s.tikla(y.kutu.x, y.kutu.y);
  t.esit((await durumu()).secili, null, "gizli: dikdörtgen tıklanmaz");
  await s.tikla(y.long.x, y.long.y);
  t.esit((await durumu()).secili, "l1", "gizli: Long tıklanır, pozisyon çalışır");
  await s.tikla(...Object.values(await bos()));
  // Kısayol: Ctrl+Alt+H göstererek ve gizleyerek.
  await s.tus("h", { ctrl: true, alt: true });
  await s.kare(2);
  t.esit([(await durumu()).gizli, (await durumu()).gizleAktif, (await cizilen("kutu")) > 0], [undefined, false, true], "Ctrl+Alt+H: çizimler yeniden görünür, alan silinir");
  await s.tus("h", { ctrl: true, alt: true });
  await s.kare(2);
  t.esit([(await durumu()).gizli, await cizilen("kutu")], [true, 0], "Ctrl+Alt+H: tekrar gizler");
  // Gizliyken çizim aracı seçilince gizlilik kalkar ve bildirim çıkar.
  await s.tus("k");
  await s.kare(3);
  t.esit([(await durumu()).gizli, (await durumu()).gizleAktif, (await cizilen("kutu")) > 0], [undefined, false, true], "gizliyken araç seçilince gizlilik kalktı");
  t.dogru((await bildirimler(s)).some((m) => m.includes("yeniden gösterildi")), "gizlilik kalkınca kısa bildirim çıktı");
  await imlec();
  // Gizliyken Long aracı gizliliği kaldırmaz (pozisyonlar zaten görünür).
  await s.ogeyeTikla("#cizim-gizle");
  await s.tus("l");
  await s.kare(2);
  t.esit((await durumu()).gizli, true, "gizliyken Long aracı seçmek çizimleri açmaz");
  await imlec();
  await s.ogeyeTikla("#cizim-gizle");
  t.esit((await durumu()).gizli, undefined, "düğmeyle yeniden açılır");

  // ─── Kilitle ───────────────────────────────────────────────────────────────
  await s.ogeyeTikla("#cizim-kilit");
  await s.kare(3);
  t.esit(await durumu(), { gizli: undefined, kilitli: true, secili: null, gizleAktif: false, kilitAktif: true }, "kilit: durum açık, düğme vurgulu");
  t.esit((await depoOku(s, DEPO.ayar)).cizimKilitli, true, "kilit: ayar.cizimKilitli depoya yazıldı");
  y = await yerler();
  const once = await kutuN();
  await s.tikla(y.kutu.x, y.kutu.y);
  t.esit((await durumu()).secili, "k1", "kilitli: dikdörtgen yine seçilebilir");
  await s.surukle(y.kutu.x, y.kutu.y, y.kutu.x + 60, y.kutu.y + 40);
  await s.kare(2);
  t.esit(await kutuN(), once, "kilitli: sürükleme (taşıma/boyutlandırma) konumu değiştirmedi");
  await s.surukle(y.kutu.x - 5, y.kutu.y + 5, y.kutu.x + 5, y.kutu.y + 80);
  t.esit(await kutuN(), once, "kilitli: kenardan sürükleme de değiştirmedi");
  y = await yerler(); // boş yerden sürükleme grafiği kaydırmış olabilir
  await s.tikla(y.kutu.x, y.kutu.y);
  t.esit((await durumu()).secili, "k1", "kilitli: silme denemesi için dikdörtgen seçili");
  await s.tus("Delete");
  await s.kare(2);
  t.dogru((await cizimListesi(s)).some((c) => c.id === "k1"), "kilitli: Delete silmedi");
  await s.ogeyeTikla('#cizim-ayar [data-cubuk="sil"]');
  t.dogru((await cizimListesi(s)).some((c) => c.id === "k1"), "kilitli: çubuktaki Sil silmedi");
  await s.sagTikla(y.kutu.x, y.kutu.y);
  t.dogru((await cizimListesi(s)).some((c) => c.id === "k1"), "kilitli: sağ tık silmedi");
  // Yeni çizim yapılabilir (yalnız var olanlar kilitli).
  const n0 = (await cizimListesi(s)).length, b = await bos();
  await s.tus("y");
  await s.tikla(b.x, b.y);
  await s.kare(2);
  t.esit((await cizimListesi(s)).length, n0 + 1, "kilitliyken yeni çizim yapılabilir");
  // Pozisyon etkilenmez: seçilir, silinebilir.
  y = await yerler();
  await s.tikla(y.long.x, y.long.y);
  t.esit((await durumu()).secili, "l1", "kilitli: Long seçilir");
  await s.tus("Delete");
  await s.kare(2);
  t.dogru(!(await cizimListesi(s)).some((c) => c.id === "l1"), "kilitli: pozisyon (kapanmış Long) kilitten etkilenmeden silinebilir");
  t.dogru((await cizimListesi(s)).some((c) => c.id === "k1"), "kilitli: pozisyonu silerken dikdörtgen yerinde");
  // "Bu paritedeki çizimleri sil": kilitliyken "cizim" grubu korunur (yeni yatay çizgi de, dikdörtgen de kalır).
  await s.calistir(() => document.querySelector("#hepsini-sil").click());
  await s.kare(2);
  t.esit((await cizimListesi(s)).map((c) => c.tur).sort(), ["kutu", "yatay"], "kilitli: 'bu paritedeki çizimleri sil' kilitli çizimleri silmedi");

  // ─── Kalıcılık ─────────────────────────────────────────────────────────────
  await s.ogeyeTikla("#cizim-gizle");
  await yenile(s);
  t.esit(await durumu(), { gizli: true, kilitli: true, secili: null, gizleAktif: true, kilitAktif: true }, "yenileme: ikisi de açık ve düğmeler vurgulu");
  const son = await depoOku(s, DEPO.ayar);
  t.esit([son.cizimGizli, son.cizimKilitli], [true, true], "depoda iki alan da var");
  await s.ogeyeTikla("#cizim-gizle");
  await s.ogeyeTikla("#cizim-kilit");
  const kapali = await depoOku(s, DEPO.ayar);
  t.esit([kapali.cizimGizli, kapali.cizimKilitli], [undefined, undefined], "kapatınca alanlar depodan kalkar (yokluk = kapalı)");

  // ─── Çizimin kendi kilidi (genel kilit kapalıyken) ─────────────────────────
  await s.calistir(() => { cizim.depo.BTCUSDT.find((c) => c.id === "k1").kilitli = true; cizimKaydet(); yenidenCiz(); });
  await s.kare(2);
  y = await s.calistir(() => {   // Long az önce silindi: yalnızca dikdörtgenin üst kenarının ortası
    const r = document.querySelector("#grafik").getBoundingClientRect(), k = cizim.depo.BTCUSDT.find((c) => c.id === "k1");
    return { kutu: { x: Math.round(r.left + (xHesapla(k.n[0].t) + xHesapla(k.n[1].t)) / 2), y: Math.round(r.top + yHesapla(Math.max(k.n[0].p, k.n[1].p))) } };
  });
  await s.tikla(y.kutu.x, y.kutu.y);
  t.esit((await durumu()).secili, "k1", "kendi kilidi olan dikdörtgen seçilir");
  await s.tus("Delete");
  await s.kare(2);
  t.dogru((await cizimListesi(s)).some((c) => c.id === "k1"), "kendi kilidi: Delete silmedi");
  await s.sagTikla(y.kutu.x, y.kutu.y);
  await s.kare(2);
  t.dogru((await cizimListesi(s)).some((c) => c.id === "k1"), "kendi kilidi: sağ tık silmedi");
  t.dogru((await bildirimler(s)).some((m) => m.includes("Bu çizim kilitli")), "kendi kilidi: silinemediği bildirildi");
  // "Bu paritedeki çizimleri sil" kendi kilidi olan çizimi korur, öbürlerini siler.
  const kilitsizSay = await s.calistir(() => cizim.depo.BTCUSDT.filter((c) => c.id !== "k1").length);
  t.dogru(kilitsizSay > 0, "kendi kilidi: silinecek kilitsiz çizim var");
  await s.calistir(() => document.querySelector("#hepsini-sil").click());
  await s.kare(2);
  t.esit((await cizimListesi(s)).map((c) => c.id), ["k1"], "kendi kilidi: 'bu paritedeki çizimleri sil' yalnız kilitli dikdörtgeni bıraktı");
  await s.calistir(() => { delete cizim.depo.BTCUSDT.find((c) => c.id === "k1").kilitli; cizimKaydet(); });
  await s.sagTikla(y.kutu.x, y.kutu.y);
  await s.kare(2);
  t.dogru(!(await cizimListesi(s)).some((c) => c.id === "k1"), "kilit kalkınca sağ tık siler");
  t.esit(s.hatalar, [], "gizle/kilitle: sayfada hata yok");

  // ─── Ekran görüntüsü ───────────────────────────────────────────────────────
  t.dogru(await gorunur(s, "#ust-araclar #ekran-goruntusu"), "ekran görüntüsü düğmesi #ust-araclar içinde");
  t.esit(await s.calistir(() => {
    const b = document.querySelector("#ekran-goruntusu");
    return [b.classList.contains("d"), b.classList.contains("kare"), b.dataset.ipucu, b.getAttribute("aria-label"), b.querySelector("svg")?.getAttribute("viewBox")];
  }), [true, true, "Ekran görüntüsü", "Ekran görüntüsü", "0 0 20 20"], "düğme: d kare, ipucu, aria-label, 20x20 simge");
  await s.calistir(() => {
    window.__indirilen = [];
    HTMLAnchorElement.prototype.click = function () { window.__indirilen.push({ ad: this.download, href: this.href }); };
  });
  const oncesi = Date.now();
  await s.ogeyeTikla("#ekran-goruntusu");
  await s.ogeyeTikla("#eg-indir"); // Tur 51: düğme menü açar
  await s.bekleKosul(() => window.__indirilen.length > 0, { ad: "indirme başladı", sure: 10000 });
  const ind = await s.calistir(async () => {
    const i = window.__indirilen[0], r = await fetch(i.href), b = await r.blob();
    return { ...i, tur: b.type, boyut: b.size, adet: window.__indirilen.length, parite: durum.parite, zd: durum.zd };
  });
  t.dogru(/^blob:/.test(ind.href), "indirme bir blob adresi");
  t.dogru(/^replay-BTCUSDT-4h-\d{4}-\d\d-\d\d-\d\d-\d\d\.png$/.test(ind.ad), `dosya adı replay-<parite>-<zd>-<yyyy-aa-gg-ss-dd>.png (${ind.ad})`);
  const simdi = new Date(oncesi), iki = (n) => String(n).padStart(2, "0");
  t.dogru(ind.ad.includes(`${simdi.getFullYear()}-${iki(simdi.getMonth() + 1)}-${iki(simdi.getDate())}-`), "dosya adındaki zaman şimdiki zaman");
  t.esit([ind.tur, ind.boyut > 2000, ind.adet], ["image/png", true, 1], "PNG, dolu görüntü, tek indirme");

  // Tur 28: çizimler görüntüde var (üst katman). Ortada mor bir yatay çizgi, seçili; indirilen PNG'de mor piksel
  // olmalı, seçili çizimin tutamakları (beyaz dolgulu daireler) olmamalı, seçim çekimden sonra geri gelmeli.
  // Yalnız grafik alanında sayılır: fiyat eksenindeki mor etiket alt katmandadır, çizginin kendisi üst katmanda.
  const morSay = async (href) => s.calistir(async (href) => {
    const r = await fetch(href), b = await r.blob(), g = await createImageBitmap(b);
    const tv = document.createElement("canvas"); tv.width = g.width; tv.height = g.height;
    const x = tv.getContext("2d"); x.drawImage(g, 0, 0);
    const oran = g.height / grafik.chartElement().clientHeight;
    const gen = Math.floor(grafik.paneSize().width * oran) - 4;
    const d = x.getImageData(0, 0, gen, g.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] < 60 && d[i + 2] > 200) n++;
    return n;
  }, href);
  await s.calistir(() => {
    const m = durum.mumlar, i = durum.i;
    const p = (Math.max(...m.slice(i - 30, i + 1).map((x) => x[2])) + Math.min(...m.slice(i - 30, i + 1).map((x) => x[3]))) / 2;
    cizim.depo.BTCUSDT = [{ id: "ss1", tur: "yatay", n: [{ t: m[i - 10][0], p }], stil: { renk: "#ff00ff", kalinlik: 3 } }];
    cizimKaydet();
    cizim.secili = "ss1";
    yenidenCiz();
    window.__indirilen = [];
  });
  await s.kare(3);
  const altKatman = await s.calistir(() => grafik.takeScreenshot().toDataURL("image/png"));
  await s.ogeyeTikla("#ekran-goruntusu");
  await s.ogeyeTikla("#eg-indir"); // Tur 51: düğme menü açar
  await s.bekleKosul(() => window.__indirilen.length > 0, { ad: "çizimli indirme başladı", sure: 10000 });
  const cizimli = await s.calistir(() => window.__indirilen[0].href);
  t.dogru((await morSay(cizimli)) > 200, "ekran görüntüsünde çizim (grafik alanında mor yatay çizgi) var");
  t.esit(await s.calistir(() => cizim.secili), "ss1", "çekimden sonra seçim geri geldi");
  t.esit(await morSay(altKatman), 0, "kanıt: üst katmansız takeScreenshot() grafik alanında çizimi vermiyor (eski hata)");
  t.esit(s.hatalar, [], "ekran görüntüsü: sayfada hata yok");
};
