"use strict";

// Stil ve şablon veri modeli (js/cizim/cekirdek.js): cizimStili, stilYaz, varsayilanStilYaz/Sifirla, sablonlar,
// sablonKaydet/Sil/Uygula, cizgiUygula. Arayüzü yok (başka aşamanın işi); model sayfada doğrudan çağrılarak sınanır.
// Ayrıca: araçların varsayılan stili bugünkü sabit renklerle aynı, ciz stili oradan okuyor; eski ayarların
// (ayar.fib, ayar.vwap, ayar.rvwap) açılışta yeni yerlerine taşınması.
const { DEPO, SAAT, replayKonumu, ac, yenile, depoOku } = require("./_yardimci");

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
    // Sahte tuval grafiğin gerçek genişliğinde: "sağa uzat" çizgileri sağ kenara kadar çizer; tuval çizimin
    // solunda biterse (dar tuval) çizecek bir şey kalmaz.
    cizim.turler[c.tur].ciz(ctx, c, { width: document.querySelector("#grafik").clientWidth, height: 600 }, secili, cizimStili(c));
    return { cizgi: k.cizgiler.at(-1) ?? null, dolgu: k.dolgular.at(-1) ?? null, cizgiSayisi: k.cizgiler.length };
  }, id, secili);
  const stil = (id) => s.calistir((id) => cizimStili(cizim.depo.BTCUSDT.find((x) => x.id === id)), id);
  const cizimi = (id) => s.calistir((id) => JSON.parse(JSON.stringify(cizim.depo.BTCUSDT.find((x) => x.id === id))), id);
  const kayitli = async (id) => (await depoOku(s, DEPO.cizim)).BTCUSDT.find((x) => x.id === id);

  // ─── Varsayılan stiller: Masa değişkenleri (Tur 7; temaya göre çözülür) ────
  t.esit(await s.calistir(() => Object.fromEntries(["yatay", "polyline", "kutu", "avwap", "long", "short"].map((ad) => [ad, cizim.turler[ad].varsayilanStil]))), {
    yatay: { renk: "var(--m-uyari)", kalinlik: 1, cizgi: "duz" },
    polyline: { renk: "var(--m-cizim)", kalinlik: 1.5, cizgi: "duz", dolgu: "var(--m-cizim)", dolguSaydamlik: 0.1 },
    kutu: { renk: "var(--m-cizim)", kalinlik: 1, cizgi: "duz", dolgu: "var(--m-cizim)", dolguSaydamlik: 0.1 },
    avwap: { renk: "var(--m-gosterge-3)", kalinlik: 2, cizgi: "duz" },
    long: { kar: "var(--m-kazanc)", zarar: "var(--m-zarar)", giris: "var(--m-yazi2)", dolguSaydamlik: 0.16 },
    short: { kar: "var(--m-kazanc)", zarar: "var(--m-zarar)", giris: "var(--m-yazi2)", dolguSaydamlik: 0.16 },
  }, "türlerin varsayılan stili");
  // Çizimin stili o anki temada "#rrggbb"ye çözülür; tema değişince varsayılan renk de değişir.
  const M = { koyu: { cizim: "#a8a8a8", uyari: "#f5a524", g3: "#ec7fb6" }, acik: { cizim: "#6b6b6b", uyari: "#c25a00", g3: "#c2407f" } };
  for (const koyu of [false, true]) {
    await s.tema(koyu); await s.bekle(50); await s.kare(2);
    const m = M[koyu ? "koyu" : "acik"];
    t.esit(await s.calistir(() => [cizimStili({ tur: "kutu" }).renk, cizimStili({ tur: "yatay" }).renk, cizimStili({ tur: "avwap" }).renk]), [m.cizim, m.uyari, m.g3],
      `${koyu ? "koyu" : "açık"} tema: varsayılan renkler o temanın Masa değerleri`);
  }
  const R = M.koyu, rgb = (h, a) => `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${a})`;
  t.esit(await s.calistir(() => Object.fromEntries(["yatay", "polyline", "kutu", "avwap"].map((ad) => [ad, cizim.turler[ad].stilAlanlari.map((a) => `${a.alan}:${a.tip}${a.saydamlik ? ":" + a.saydamlik : ""}`)]))), {
    yatay: ["renk:renk", "kalinlik:kalinlik", "cizgi:cizgi", "alarm:anahtar"],
    polyline: ["renk:renk", "dolgu:dolgu:dolguSaydamlik", "kalinlik:kalinlik", "cizgi:cizgi"],
    kutu: ["renk:renk", "dolgu:dolgu:dolguSaydamlik", "kalinlik:kalinlik", "cizgi:cizgi", "metin:metin", "metinHiza:hiza", "uzat:anahtar", "orta:anahtar",
      "solaUzat:anahtar", "ortaTip:secim", "kose:sayi"],
    avwap: ["renk:renk", "kalinlik:kalinlik", "cizgi:cizgi"],
  }, "stil alanları (stil arayüzü bu listeden üretilecek)");
  t.esit(await s.calistir(() => cizim.turler.fib.varsayilanStil === FIB_VARSAYILAN && FIB_VARSAYILAN.seviyeler.length), 11, "Fibonacci'nin varsayılan stili FIB_VARSAYILAN");

  // ciz stili oradan okur; görünüş eskisiyle aynı değerler.
  t.esit([await cizdir("y1"), await cizdir("y1", true)], [{ cizgi: [R.uyari, 1, ""], dolgu: null, cizgiSayisi: 1 }, { cizgi: [R.uyari, 2, ""], dolgu: null, cizgiSayisi: 1 }], "yatay çizgi: uyarı rengi, 1 px (seçiliyken 2)");
  t.esit(await cizdir("k1"), { cizgi: [R.cizim, 1, ""], dolgu: rgb(R.cizim, 0.1), cizgiSayisi: 1 }, "kutu: çizim rengi kenar, %10 dolgu");
  t.esit([await cizdir("p1"), (await cizdir("p1", true)).cizgi], [{ cizgi: [R.cizim, 1.5, ""], dolgu: rgb(R.cizim, 0.1), cizgiSayisi: 1 }, [R.cizim, 2.5, ""]], "polyline: çizim rengi 1,5 px (seçiliyken 2,5), kapalıysa %10 dolgu");
  t.esit([(await cizdir("a1")).cizgi, (await cizdir("a1", true)).cizgi], [[R.g3, 2, ""], [R.g3, 2.5, ""]], "çapalı VWAP: gösterge-3 2 px (seçiliyken 2,5)");
  t.esit(await s.calistir(() => cizim.turler.yatay.eksen(cizim.depo.BTCUSDT[0])), { p: 45250, renk: R.uyari }, "eksen etiketi de stilin rengiyle");

  // ─── stilYaz: çizim başına stil ────────────────────────────────────────────
  await s.calistir(() => stilYaz(cizim.depo.BTCUSDT.find((c) => c.id === "k1"), { renk: "#ff0000", dolgu: "#00ff00", dolguSaydamlik: 0.5 }));
  t.esit((await cizimi("k1")).stil, { renk: "#ff0000", dolgu: "#00ff00", dolguSaydamlik: 0.5 }, "stilYaz değişikliği c.stil'e işler");
  t.esit(await kayitli("k1"), await cizimi("k1"), "ve tarayıcı deposuna kaydeder");
  await s.calistir(() => stilYaz(cizim.depo.BTCUSDT.find((c) => c.id === "k1"), { kalinlik: 3, cizgi: "kesik" }));
  t.esit(await stil("k1"), { renk: "#ff0000", kalinlik: 3, cizgi: "kesik", dolgu: "#00ff00", dolguSaydamlik: 0.5 }, "ikinci değişiklik öncekilerin üstüne eklenir; eksik alanlar varsayılandan");
  t.esit(await cizdir("k1"), { cizgi: ["#ff0000", 3, "6 4"], dolgu: "rgba(0,255,0,0.5)", cizgiSayisi: 1 }, "kutu yeni stille çizilir (kesik çizgi)");
  t.esit([await stil("k2"), (await cizimi("k2")).stil ?? null], [{ renk: R.cizim, kalinlik: 1, cizgi: "duz", dolgu: R.cizim, dolguSaydamlik: 0.1 }, null], "öbür kutu etkilenmez");
  await s.calistir(() => stilYaz(cizim.depo.BTCUSDT[0], { renk: "#123456", cizgi: "nokta", kalinlik: 2 }));
  t.esit([await cizdir("y1"), await s.calistir(() => cizim.turler.yatay.eksen(cizim.depo.BTCUSDT[0]).renk)], [{ cizgi: ["#123456", 2, "1.5 4"], dolgu: null, cizgiSayisi: 1 }, "#123456"], "yatay çizgi: noktalı, yeni renk; eksen etiketi de");

  // cizgiUygula
  t.esit(await s.calistir(() => {
    const k = {}, ctx = { setLineDash: (d) => { k.desen = d; } };
    return ["duz", "kesik", "nokta", "bilinmeyen"].map((cizgi) => { cizgiUygula(ctx, { renk: "#abcdef", kalinlik: 2, cizgi }, 0.5); return [ctx.strokeStyle, ctx.lineWidth, k.desen, ctx.lineCap]; });
  }), [["#abcdef", 2.5, [], "butt"], ["#abcdef", 2.5, [6, 4], "butt"], ["#abcdef", 2.5, [1.5, 4], "round"], ["#abcdef", 2.5, [], "butt"]], "cizgiUygula: renk, kalınlık (+ek), düz/kesik/noktalı");

  t.esit(await s.calistir(() => {
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.save();
    cizgiUygula(ctx, { renk: "#abcdef", saydamlik: 0.25 });
    const alfa = ctx.globalAlpha;
    ctx.restore();
    return [alfa, ctx.globalAlpha, cizimStili({ tur: "kutu", stil: { saydamlik: "0.2", kose: -8 } }).saydamlik ?? 1];
  }), [0.25, 1, 1], "çizgi opaklığı uygulanır ve bozuk değer varsayılana döner");

  // ─── Varsayılan stil: "bundan sonra böyle başlasın" ────────────────────────
  await s.calistir(() => varsayilanStilYaz("kutu", { renk: "#0000ff", dolgu: "#0000ff" }));
  t.esit((await depoOku(s, DEPO.ayar)).stil.kutu, { renk: "#0000ff", dolgu: "#0000ff" }, "varsayilanStilYaz ayar.stil[tur]'a yazar ve kaydeder");
  t.esit(await stil("k2"), { renk: "#0000ff", kalinlik: 1, cizgi: "duz", dolgu: "#0000ff", dolguSaydamlik: 0.1 }, "kendi stili olmayan kutu kullanıcı varsayılanını izler");
  t.esit((await stil("k1")).renk, "#ff0000", "kendi stili olan kutu kendi stilinde kalır");
  // Yeni çizilen kutu da onunla başlar.
  const g = await s.kutu("#grafik");
  await s.tus("k");
  await s.surukle(g.x + 500, g.y + 150, g.x + 560, g.y + 200);
  const yeniKutu = await s.calistir(() => cizim.depo.BTCUSDT.at(-1));
  t.esit([yeniKutu.tur, yeniKutu.stil ?? null, (await stil(yeniKutu.id)).renk], ["kutu", null, "#0000ff"], "yeni kutu kullanıcı varsayılanıyla çizilir (kendi stili yok)");
  await s.calistir(() => varsayilanStilSifirla("kutu"));
  t.esit([(await stil("k2")).renk, (await depoOku(s, DEPO.ayar)).stil.kutu ?? null], [R.cizim, null], "varsayilanStilSifirla türün varsayılanına döndürür");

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
  // Ayar penceresi çizim başına stili düzenler; pencere, varsayılan stil ve eski ortak ayarlı depo
  // test/takimlar/fib.test.js'te sınanır.

  // ─── Göstergeler: eski ayar.vwap / ayar.rvwap → ayar.gosterge ──────────────
  const a3 = await depoOku(s, DEPO.ayar);
  t.esit([a3.gosterge, "vwap" in a3, "rvwap" in a3, a3.capa, a3.kartKucuk], [{ vwap: false, rvwap: true }, false, false, { "4h": "hafta" }, true], "eski gösterge seçimleri ayar.gosterge'ye taşındı; öbür ayarlar aynen");
  t.esit(await s.calistir(() => [vwapSerisi.options().visible, rvwapSerisi.options().visible, gosterge.liste.map((x) => [x.kimlik, x.varsayilanAcik])]),
    [false, true, [["vwap", true], ["rvwap", true], ["hacim-profili", false], ["market-profili", false], ["hacim-ort", false], ["cvd", false], ["footprint", false], ["likidasyon", false], ["likidasyon-harita", false], ["sma", false], ["ema", false], ["boll", false], ["supertrend", false],
      ["rsi", false], ["macd", false], ["stochrsi", false], ["atr", false], ["killzone", false], ["quarterly", false], ["barbar-levels", false]]], "kapalı VWAP kapalı; ilk açılış varsayılanı gösterge kaydında");

  // ─── Yenileme: hepsi yerinde ───────────────────────────────────────────────
  await yenile(s);
  t.esit([await stil("k1"), (await stil("k2")).renk, (await stil("y1")).cizgi, await s.calistir(() => sablonlar("kutu").map((x) => x.ad)), (await stil("f2")).seviyeler.length],
    [{ renk: "#ff0000", kalinlik: 3, cizgi: "kesik", dolgu: "#00ff00", dolguSaydamlik: 0.5 }, "#ffffff", "nokta", ["Yeşil"], 2], "yenilemeden sonra stiller ve şablonlar yerinde");
  t.esit(await s.calistir(() => cizim.depo.BTCUSDT.length), 8, "stil taşıyan çizimler doğrulamadan geçer");
  t.esit(s.hatalar, [], "sayfada hata yok");
};
