"use strict";

// Stil ve şablon veri modeli (js/cizim/cekirdek.js): cizimStili, stilYaz, varsayilanStilYaz/Sifirla, sablonlar,
// sablonKaydet/Sil/Uygula, cizgiUygula. Arayüzü yok (başka aşamanın işi); model sayfada doğrudan çağrılarak sınanır.
// Ayrıca: araçların varsayılan stili bugünkü sabit renklerle aynı, ciz stili oradan okuyor; eski ayarların
// (ayar.fib, ayar.vwap, ayar.rvwap) açılışta yeni yerlerine taşınması.
const { DEPO, SAAT, replayKonumu, ac, yenile, depoOku, nokta } = require("./_yardimci");

const S = 14400, T = (k) => SAAT - k * S;

module.exports = async (t) => {
  const ESKI_FIB = { seviyeler: [{ d: 0, renk: "#787b86", acik: true }, { d: 0.5, renk: "#4caf50", acik: true }, { d: 0.618, renk: "#112233", acik: false }, { d: 1, renk: "#787b86", acik: true }],
    fiyat: false, dolgu: true, uzat: true, ters: false };
  const CIZIMLER = { BTCUSDT: [
    { id: "y1", tur: "yatay", n: [{ t: T(70), p: 45250 }] },
    { id: "k1", tur: "kutu", n: [{ t: T(100), p: 44500 }, { t: T(85), p: 43500 }] },
    { id: "k2", tur: "kutu", n: [{ t: T(60), p: 44500 }, { t: T(50), p: 43500 }] },
    { id: "p1", tur: "polyline", n: [{ t: T(140), p: 43000 }, { t: T(130), p: 42000 }, { t: T(120), p: 43000 }], kapali: true },
    { id: "a1", tur: "avwap", n: [{ t: T(30), p: 43900 }] },
    { id: "f1", tur: "fib", n: [{ t: T(40), p: 42000 }, { t: T(32), p: 44800 }] },
    { id: "f2", tur: "fib", n: [{ t: T(28), p: 42000 }, { t: T(20), p: 44800 }] },
  ] };
  const s = await ac(t, { [DEPO.konum]: replayKonumu(), [DEPO.cizim]: CIZIMLER,
    [DEPO.ayar]: { vwap: false, rvwap: true, fib: ESKI_FIB, capa: { "4h": "hafta" }, stratejiId: "", kartKucuk: true } });

  // Bir çizimi sahte bir canvas'a çizdirir ve kullanılan stili kaydeder (son çizgi ve son dolgu).
  const cizdir = (id, secili = false) => s.calistir((id, secili) => {
    const c = cizim.depo.BTCUSDT.find((x) => x.id === id), k = { cizgiler: [], dolgular: [], desen: [] };
    const ctx = new Proxy({ strokeStyle: null, fillStyle: null, lineWidth: 1, globalAlpha: 1 }, {
      get(o, ad) {
        if (ad in o) return o[ad];
        if (ad === "setLineDash") return (d) => { k.desen = d; };
        if (ad === "stroke" || ad === "strokeRect") return () => { k.cizgiler.push([o.strokeStyle, o.lineWidth, k.desen.join(" ")]); };
        if (ad === "fill" || ad === "fillRect") return () => { k.dolgular.push(o.fillStyle); };
        if (ad === "measureText") return () => ({ width: 10 });
        return () => {};
      },
      set(o, ad, v) { o[ad] = v; return true; },
    });
    cizim.turler[c.tur].ciz(ctx, c, { width: 1000, height: 600 }, secili, cizimStili(c));
    return { cizgi: k.cizgiler.at(-1) ?? null, dolgu: k.dolgular.at(-1) ?? null, cizgiSayisi: k.cizgiler.length };
  }, id, secili);
  const stil = (id) => s.calistir((id) => cizimStili(cizim.depo.BTCUSDT.find((x) => x.id === id)), id);
  const cizimi = (id) => s.calistir((id) => JSON.parse(JSON.stringify(cizim.depo.BTCUSDT.find((x) => x.id === id))), id);
  const kayitli = async (id) => (await depoOku(s, DEPO.cizim)).BTCUSDT.find((x) => x.id === id);

  // ─── Varsayılan stiller: bugünkü sabit renkler ─────────────────────────────
  t.esit(await s.calistir(() => Object.fromEntries(["yatay", "polyline", "kutu", "avwap", "long", "short"].map((ad) => [ad, cizim.turler[ad].varsayilanStil]))), {
    yatay: { renk: "#2962ff", kalinlik: 1, cizgi: "duz" },
    polyline: { renk: "#2962ff", kalinlik: 1.5, cizgi: "duz", dolgu: "#2962ff", dolguSaydamlik: 0.1 },
    kutu: { renk: "#9c27b0", kalinlik: 1, cizgi: "duz", dolgu: "#9c27b0", dolguSaydamlik: 0.12 },
    avwap: { renk: "#ff9800", kalinlik: 2, cizgi: "duz" },
    long: { kar: "#089981", zarar: "#f23645", giris: "#787b86", dolguSaydamlik: 0.18 },
    short: { kar: "#089981", zarar: "#f23645", giris: "#787b86", dolguSaydamlik: 0.18 },
  }, "türlerin varsayılan stili");
  t.esit(await s.calistir(() => Object.fromEntries(["yatay", "polyline", "kutu", "avwap"].map((ad) => [ad, cizim.turler[ad].stilAlanlari.map((a) => `${a.alan}:${a.tip}${a.saydamlik ? ":" + a.saydamlik : ""}`)]))), {
    yatay: ["renk:renk", "kalinlik:kalinlik", "cizgi:cizgi"],
    polyline: ["renk:renk", "dolgu:dolgu:dolguSaydamlik", "kalinlik:kalinlik", "cizgi:cizgi"],
    kutu: ["renk:renk", "dolgu:dolgu:dolguSaydamlik", "kalinlik:kalinlik", "cizgi:cizgi", "metin:metin", "uzat:anahtar"],
    avwap: ["renk:renk", "kalinlik:kalinlik", "cizgi:cizgi"],
  }, "stil alanları (stil arayüzü bu listeden üretilecek)");
  t.esit(await s.calistir(() => cizim.turler.fib.varsayilanStil === FIB_VARSAYILAN && FIB_VARSAYILAN.seviyeler.length), 11, "Fibonacci'nin varsayılan stili FIB_VARSAYILAN");

  // ciz stili oradan okur; görünüş eskisiyle aynı değerler.
  t.esit([await cizdir("y1"), await cizdir("y1", true)], [{ cizgi: ["#2962ff", 1, ""], dolgu: null, cizgiSayisi: 1 }, { cizgi: ["#2962ff", 2, ""], dolgu: null, cizgiSayisi: 1 }], "yatay çizgi: mavi, 1 px (seçiliyken 2)");
  t.esit(await cizdir("k1"), { cizgi: ["#9c27b0", 1, ""], dolgu: "rgba(156,39,176,0.12)", cizgiSayisi: 1 }, "kutu: mor kenar, %12 dolgu");
  t.esit([await cizdir("p1"), (await cizdir("p1", true)).cizgi], [{ cizgi: ["#2962ff", 1.5, ""], dolgu: "rgba(41,98,255,0.1)", cizgiSayisi: 1 }, ["#2962ff", 2.5, ""]], "polyline: mavi 1,5 px (seçiliyken 2,5), kapalıysa %10 dolgu");
  t.esit([(await cizdir("a1")).cizgi, (await cizdir("a1", true)).cizgi], [["#ff9800", 2, ""], ["#ff9800", 2.5, ""]], "çapalı VWAP: turuncu 2 px (seçiliyken 2,5)");
  t.esit(await s.calistir(() => cizim.turler.yatay.eksen(cizim.depo.BTCUSDT[0])), { p: 45250, renk: "#2962ff" }, "eksen etiketi de stilin rengiyle");

  // ─── stilYaz: çizim başına stil ────────────────────────────────────────────
  await s.calistir(() => stilYaz(cizim.depo.BTCUSDT.find((c) => c.id === "k1"), { renk: "#ff0000", dolgu: "#00ff00", dolguSaydamlik: 0.5 }));
  t.esit((await cizimi("k1")).stil, { renk: "#ff0000", dolgu: "#00ff00", dolguSaydamlik: 0.5 }, "stilYaz değişikliği c.stil'e işler");
  t.esit(await kayitli("k1"), await cizimi("k1"), "ve tarayıcı deposuna kaydeder");
  await s.calistir(() => stilYaz(cizim.depo.BTCUSDT.find((c) => c.id === "k1"), { kalinlik: 3, cizgi: "kesik" }));
  t.esit(await stil("k1"), { renk: "#ff0000", kalinlik: 3, cizgi: "kesik", dolgu: "#00ff00", dolguSaydamlik: 0.5 }, "ikinci değişiklik öncekilerin üstüne eklenir; eksik alanlar varsayılandan");
  t.esit(await cizdir("k1"), { cizgi: ["#ff0000", 3, "6 4"], dolgu: "rgba(0,255,0,0.5)", cizgiSayisi: 1 }, "kutu yeni stille çizilir (kesik çizgi)");
  t.esit([await stil("k2"), (await cizimi("k2")).stil ?? null], [{ renk: "#9c27b0", kalinlik: 1, cizgi: "duz", dolgu: "#9c27b0", dolguSaydamlik: 0.12 }, null], "öbür kutu etkilenmez");
  await s.calistir(() => stilYaz(cizim.depo.BTCUSDT[0], { renk: "#123456", cizgi: "nokta", kalinlik: 2 }));
  t.esit([await cizdir("y1"), await s.calistir(() => cizim.turler.yatay.eksen(cizim.depo.BTCUSDT[0]).renk)], [{ cizgi: ["#123456", 2, "1.5 4"], dolgu: null, cizgiSayisi: 1 }, "#123456"], "yatay çizgi: noktalı, yeni renk; eksen etiketi de");

  // cizgiUygula
  t.esit(await s.calistir(() => {
    const k = {}, ctx = { setLineDash: (d) => { k.desen = d; } };
    return ["duz", "kesik", "nokta", "bilinmeyen"].map((cizgi) => { cizgiUygula(ctx, { renk: "#abcdef", kalinlik: 2, cizgi }, 0.5); return [ctx.strokeStyle, ctx.lineWidth, k.desen, ctx.lineCap]; });
  }), [["#abcdef", 2.5, [], "butt"], ["#abcdef", 2.5, [6, 4], "butt"], ["#abcdef", 2.5, [1.5, 4], "round"], ["#abcdef", 2.5, [], "butt"]], "cizgiUygula: renk, kalınlık (+ek), düz/kesik/noktalı");

  // ─── Varsayılan stil: "bundan sonra böyle başlasın" ────────────────────────
  await s.calistir(() => varsayilanStilYaz("kutu", { renk: "#0000ff", dolgu: "#0000ff" }));
  t.esit((await depoOku(s, DEPO.ayar)).stil.kutu, { renk: "#0000ff", dolgu: "#0000ff" }, "varsayilanStilYaz ayar.stil[tur]'a yazar ve kaydeder");
  t.esit(await stil("k2"), { renk: "#0000ff", kalinlik: 1, cizgi: "duz", dolgu: "#0000ff", dolguSaydamlik: 0.12 }, "kendi stili olmayan kutu kullanıcı varsayılanını izler");
  t.esit((await stil("k1")).renk, "#ff0000", "kendi stili olan kutu kendi stilinde kalır");
  // Yeni çizilen kutu da onunla başlar.
  const g = await s.kutu("#grafik");
  await s.tus("k");
  await s.surukle(g.x + 500, g.y + 150, g.x + 560, g.y + 200);
  const yeniKutu = await s.calistir(() => cizim.depo.BTCUSDT.at(-1));
  t.esit([yeniKutu.tur, yeniKutu.stil ?? null, (await stil(yeniKutu.id)).renk], ["kutu", null, "#0000ff"], "yeni kutu kullanıcı varsayılanıyla çizilir (kendi stili yok)");
  await s.calistir(() => varsayilanStilSifirla("kutu"));
  t.esit([(await stil("k2")).renk, (await depoOku(s, DEPO.ayar)).stil.kutu ?? null], ["#9c27b0", null], "varsayilanStilSifirla türün varsayılanına döndürür");

  // ─── Şablonlar ─────────────────────────────────────────────────────────────
  t.esit(await s.calistir(() => sablonlar("kutu")), [], "başta şablon yok");
  t.esit(await s.calistir(() => [sablonKaydet("kutu", "Kırmızı", { renk: "#ff0000", dolgu: "#ff0000", dolguSaydamlik: 0.3 }), sablonKaydet("kutu", " Yeşil ", { renk: "#00ff00" }), sablonKaydet("kutu", "  ", { renk: "#000000" }), sablonKaydet("yatay", "İnce", { kalinlik: 1 })]),
    [true, true, false, true], "sablonKaydet (boş ad kaydedilmez)");
  t.esit(await s.calistir(() => [sablonlar("kutu"), sablonlar("yatay"), sablonlar("fib")]),
    [[{ ad: "Kırmızı", stil: { renk: "#ff0000", dolgu: "#ff0000", dolguSaydamlik: 0.3 } }, { ad: "Yeşil", stil: { renk: "#00ff00" } }], [{ ad: "İnce", stil: { kalinlik: 1 } }], []], "şablonlar tür başına, ad kırpılarak");
  await s.calistir(() => sablonKaydet("kutu", "KIRMIZI", { renk: "#aa0000" }));
  t.esit(await s.calistir(() => sablonlar("kutu").map((x) => [x.ad, x.stil.renk])), [["Yeşil", "#00ff00"], ["KIRMIZI", "#aa0000"]], "aynı ad (büyük/küçük harf, Türkçe ı/İ) eskisinin üstüne yazar");
  t.esit((await depoOku(s, DEPO.ayar)).sablon, { kutu: [{ ad: "Yeşil", stil: { renk: "#00ff00" } }, { ad: "KIRMIZI", stil: { renk: "#aa0000" } }], yatay: [{ ad: "İnce", stil: { kalinlik: 1 } }] }, "şablonlar ayar deposunda (ayar.sablon)");
  t.esit(await s.calistir(() => [sablonUygula(cizim.depo.BTCUSDT.find((c) => c.id === "k2"), "yeşil"), sablonUygula(cizim.depo.BTCUSDT.find((c) => c.id === "k2"), "yok")]), [true, false], "sablonUygula: var olan uygulanır, olmayan false");
  t.esit([(await cizimi("k2")).stil, (await kayitli("k2")).stil, (await stil("k2")).renk], [{ renk: "#00ff00" }, { renk: "#00ff00" }, "#00ff00"], "şablon çizimin stili olur ve kaydedilir");
  // Şablon kopyalanır: çizimi sonradan değiştirmek şablonu değiştirmez.
  await s.calistir(() => stilYaz(cizim.depo.BTCUSDT.find((c) => c.id === "k2"), { renk: "#ffffff" }));
  t.esit(await s.calistir(() => sablonlar("kutu")[0].stil), { renk: "#00ff00" }, "şablon çizimden bağımsız (kopya)");
  t.esit(await s.calistir(() => [sablonSil("kutu", "kirmizi"), sablonSil("kutu", "kırmızı"), sablonlar("kutu").map((x) => x.ad), sablonSil("yatay", "ince"), sablonlar("yatay")]),
    [false, true, ["Yeşil"], true, []], "sablonSil (Türkçe harf kuralıyla eşleşir)");
  t.esit((await depoOku(s, DEPO.ayar)).sablon, { kutu: [{ ad: "Yeşil", stil: { renk: "#00ff00" } }] }, "silinen şablon depodan da kalkar");

  // ─── Fibonacci: eski ortak ayar → ayar.stil.fib ────────────────────────────
  t.esit(await s.calistir(() => [JSON.parse(JSON.stringify(fibAyar())), fibAyar() === ayar.stil.fib, "fib" in ayar]), [ESKI_FIB, true, false], "eski ayar.fib açılışta ayar.stil.fib'e taşındı");
  const a2 = await depoOku(s, DEPO.ayar);
  t.esit([a2.stil.fib, "fib" in a2], [ESKI_FIB, false], "kaydedilen ayarda Fibonacci yeni yerinde");
  t.esit(await s.calistir(() => fibSeviyeleri()), [[0, "#787b86"], [0.5, "#4caf50"], [1, "#787b86"]], "ortak ayarın açık seviyeleri");
  t.esit((await cizdir("f1")).cizgiSayisi, 4, "Fibonacci ortak ayarla çizilir: çapraz çizgi + 3 seviye");
  // Kendi stili olan Fibonacci kendi seviyeleriyle; öbürü ortak ayarı izler.
  await s.calistir(() => stilYaz(cizim.depo.BTCUSDT.find((c) => c.id === "f2"), { seviyeler: [{ d: 0, renk: "#000000", acik: true }, { d: 1, renk: "#000000", acik: true }], dolgu: false }));
  t.esit([(await cizdir("f2")).cizgiSayisi, (await cizdir("f1")).cizgiSayisi, (await stil("f2")).uzat], [3, 4, true], "kendi stili olan Fibonacci kendi seviyeleriyle; vermediği alan ortak ayardan");
  // Ayar penceresi ortak ayarı düzenler: kendi stili olmayan bütün Fibonacci'lere uygulanır.
  let p = await nokta(s, (await s.calistir(() => durum.i)) - 36, 43400);
  await s.ciftTikla(p.x, p.y);
  t.esit(await s.calistir(() => [document.querySelector("#fib-ayar").open, document.querySelectorAll("#fib-satirlar [data-fib-satir]").length]), [true, 4], "çift tık ayar penceresini açar: ortak ayarın 4 seviyesi");
  await s.ogeyeTikla('#fib-satirlar [data-fib-satir="1"] [data-fib="acik"]');
  t.esit([(await depoOku(s, DEPO.ayar)).stil.fib.seviyeler[1].acik, (await cizdir("f1")).cizgiSayisi, (await cizdir("f2")).cizgiSayisi], [false, 3, 3], "pencere ayar.stil.fib'i değiştirir; kendi stili olan etkilenmez");
  await s.ogeyeTikla("#fib-sifirla");
  t.esit(await s.calistir(() => [JSON.stringify(fibAyar()) === JSON.stringify(FIB_VARSAYILAN), fibAyar() !== FIB_VARSAYILAN]), [true, true], "Varsayılana dön: ortak ayar varsayılanın kopyası");
  await s.ogeyeTikla('#fib-ayar [aria-label="Kapat"]');

  // ─── Göstergeler: eski ayar.vwap / ayar.rvwap → ayar.gosterge ──────────────
  const a3 = await depoOku(s, DEPO.ayar);
  t.esit([a3.gosterge, "vwap" in a3, "rvwap" in a3, a3.capa, a3.kartKucuk], [{ vwap: false, rvwap: true }, false, false, { "4h": "hafta" }, true], "eski gösterge seçimleri ayar.gosterge'ye taşındı; öbür ayarlar aynen");
  t.esit(await s.calistir(() => [vwapSerisi.options().visible, rvwapSerisi.options().visible, gosterge.liste.map((x) => [x.kimlik, x.varsayilanAcik])]),
    [false, true, [["vwap", true], ["rvwap", true]]], "kapalı VWAP kapalı; ilk açılış varsayılanı gösterge kaydında");

  // ─── Yenileme: hepsi yerinde ───────────────────────────────────────────────
  await yenile(s);
  t.esit([await stil("k1"), (await stil("k2")).renk, (await stil("y1")).cizgi, await s.calistir(() => sablonlar("kutu").map((x) => x.ad)), (await stil("f2")).seviyeler.length],
    [{ renk: "#ff0000", kalinlik: 3, cizgi: "kesik", dolgu: "#00ff00", dolguSaydamlik: 0.5 }, "#ffffff", "nokta", ["Yeşil"], 2], "yenilemeden sonra stiller ve şablonlar yerinde");
  t.esit(await s.calistir(() => cizim.depo.BTCUSDT.length), 8, "stil taşıyan çizimler doğrulamadan geçer");
  t.esit(s.hatalar, [], "sayfada hata yok");
};
