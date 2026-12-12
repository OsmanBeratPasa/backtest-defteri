"use strict";

// Likidasyon (Tur 12): gerçekleşen tasfiyeler (forceOrder akışı, depo sınırları, daireler) ve tahmini ısı haritası
// (model elle hesaplanan örnekle aynı, düzey fiyat ulaşınca silinir, ΔOI<0 düşümü, replay'de gelecek gizli, 30 gün sınırı,
// mumların arkasında çizim, tek ağ uyarısı, aç/kapa ve kalıcılık).
//
// GERÇEK AĞA ÇIKMAZ. kos.js canlı modu kapatır ve dış fetch/WebSocket'i engeller; bu takım sayfayı about:blank'te açıp
// window.canliTest.likidasyon'a sahte bir kaynak koyar ({ fetch, WebSocket, simdi }). Sahte "Binance" verisini
// dosyanın 4h mumlarından türetir; "şimdi" dosyanın son 4h mumunun kapanışıdır (zamandan bağımsız).
const { PENCERE, DEPO, SAAT, depoYaz, hazirBekle, bildirimler, metin } = require("./_yardimci");

const OLAY_ANAHTARI = "backtest-likidasyon-olaylar";
const ESKI = "Bu tarih için açık pozisyon verisi yok (Binance yalnız son 30 günü veriyor)";

const sahte = (simdiMs) => `(() => {
  const SIMDI = ${simdiMs};
  const PS = { "30m": 1800, "1h": 3600, "2h": 7200, "6h": 21600 };
  const k = { istekler: [], soketler: [], hata: null, boz: null, simdi: () => SIMDI };
  const fiyat = (sembol, t) => {
    const a = window.VERI && window.VERI[sembol + "_4h"];
    if (!a) return [100, 110, 90, 105];
    let lo = 0, hi = a.length - 1, j = 0;
    while (lo <= hi) { const o = (lo + hi) >> 1; if (a[o][0] <= t) { j = o; lo = o + 1; } else hi = o - 1; }
    return a[j].slice(1, 5);
  };
  const boz = (t) => k.boz != null && t > k.boz;
  k.fetch = async (url) => {
    k.istekler.push(url);
    const hata = k.hata || localStorage.getItem("lk-test-hata");
    if (hata) throw new TypeError(hata);
    const u = new URL(url), q = u.searchParams, sembol = q.get("symbol"), ps = PS[q.get("period") || q.get("interval")];
    const alt = Math.floor((SIMDI / 1000 - 30 * 86400) / ps) * ps + ps, son = Math.floor(SIMDI / 1000 / ps) * ps - ps;
    const ts = [];
    if (u.pathname.includes("klines")) {
      for (let t = Math.max(Math.ceil(Number(q.get("startTime")) / 1000 / ps) * ps, alt); t <= son && ts.length < 1500; t += ps) ts.push(t);
    } else {
      for (let t = Math.min(Math.floor(Number(q.get("endTime")) / 1000 / ps) * ps, son); t >= alt && ts.length < 500; t -= ps) ts.unshift(t);
    }
    let veri;
    if (u.pathname.includes("openInterestHist")) {
      veri = ts.map((t) => { const j = t / ps; const oi = (50000 + 3000 * Math.sin(j / 5) + 2 * (j % 97)) * (boz(t - ps) ? 3 : 1);
        return { symbol: sembol, sumOpenInterest: String(oi), sumOpenInterestValue: "0", timestamp: t * 1000 }; });
    } else if (u.pathname.includes("takerlongshortRatio")) {
      veri = ts.map((t) => { const b = 1 + 0.5 * Math.sin(t / ps / 3); return { buySellRatio: String(b), buyVol: String(b), sellVol: "1", timestamp: t * 1000 }; });
    } else {
      veri = ts.map((t) => { const f = boz(t) ? 1.5 : 1, [a, y, d, c] = fiyat(sembol, t);
        return [t * 1000, String(a * f), String(y * f), String(d * f), String(c * f), "1", t * 1000 + ps * 1000 - 1]; });
    }
    return { status: 200, ok: true, headers: { get: () => null }, json: async () => veri };
  };
  class Soket {
    constructor(url) { this.url = url; this.readyState = 0; k.soketler.push(this); }
    ac() { this.readyState = 1; this.onopen && this.onopen({}); }
    mesaj(o) { this.onmessage && this.onmessage({ data: typeof o === "string" ? o : JSON.stringify(o) }); }
    close() { if (this.readyState === 3) return; this.readyState = 3; setTimeout(() => this.onclose && this.onclose({}), 0); }
    send() {}
  }
  k.WebSocket = Soket;
  window.canliTest.likidasyon = k;
})();`;

module.exports = async (t) => {
  // ─── Saf hesap (tarayıcısız) ───────────────────────────────────────────────
  const b = t.betik("test/takimlar/_sahte-dom.js", "ortak.js", "js/cekirdek.js", "js/canli/likidasyon.js");
  const tf = b.calistir(() => [lkTasfiyeFiyati(1000, 10, "long"), lkTasfiyeFiyati(1000, 10, "short"), lkTasfiyeFiyati(200, 100, "long"),
    lkTasfiyeFiyati(200, 100, "short"), lkTasfiyeFiyati(1000, 25, "long", 0)]);
  [905, 1095, 199, 201, 960].forEach((v, k) => t.yakin(tf[k], v, 1e-9, `tasfiye fiyatı ${k + 1}: long P(1−1/L+0,005), short P(1+1/L−0,005)`));

  // Elle hesap: iki periyot, tek kaldıraç (10x, ağırlık 1), kapanış fiyatı, adım 10.
  // ΔOI = 10, P = 1000, long payı 0,6 → long düzeyi 905 (notional 10·1000·0,6 = 6000), short 1095 (4000).
  const SADE = { periyot: 3600, kaldiraclar: [[10, 1]], bakim: 0.005, fiyat: "kapanis", adim: 10 };
  const kur = (oi, kline, oran, secenek) => b.calistir((oi, kline, oran, secenek) => {
    const r = lkHaritaKur(oi, kline, oran, secenek), yuv = (v) => Math.round(v * 1e6) / 1e6;
    return { zamanlar: r.sutunlar.map((s) => s.t), sutunlar: r.sutunlar.map((s) => s.kovalar.map(([p, v]) => [yuv(p), yuv(v)])),
      segmentler: r.segmentler.map((g) => ({ ...g, p: yuv(g.p), n: yuv(g.n) })).sort((a, c) => a.p - c.p || a.i0 - c.i0) };
  }, oi, kline, oran, secenek);
  // OI damgası periyodun SONUdur (t açılışlı mumun OI'si t + periyot damgasında); bkz. likidasyon.js başı.
  const OI2 = [[3600, 100], [7200, 110]];
  const K2 = [[0, 1000, 1010, 990, 1000], [3600, 1000, 1005, 995, 1000]];
  let r = kur(OI2, K2, [[3600, 0.6]], SADE);
  t.esit(r.zamanlar, [0, 3600], "model: iki periyot iki sütun");
  t.esit(r.sutunlar, [[], [[900, 6000], [1090, 4000]]], "model elle hesapla aynı: ilk sütun boş, ikinci 900 kovasında 6000, 1090'da 4000");
  t.esit(r.segmentler, [{ p: 905, yon: "long", n: 6000, i0: 1, i1: 2 }, { p: 1095, yon: "short", n: 4000, i0: 1, i1: 2 }], "düzeyler: 905 long, 1095 short");
  r = kur(OI2, K2, [], SADE);
  t.esit(r.sutunlar[1], [[900, 5000], [1090, 5000]], "oran yoksa long/short 0,5/0,5");
  r = kur(OI2, [K2[0], [3600, 1000, 1030, 990, 1010]], [[3600, 0.6]], { ...SADE, fiyat: "tipik" });
  t.esit(r.segmentler.map((g) => [g.p, g.n]), [[914.05, 6060], [1105.95, 4040]], "tipik fiyat (y+d+k)/3 = 1010");
  r = kur(OI2, K2, [[3600, 0.6]], { periyot: 3600, fiyat: "kapanis", adim: 10 });
  t.esit(r.segmentler.map((g) => [g.p, g.n]),
    [[905, 2100], [965, 1800], [985, 1200], [995, 900], [1005, 600], [1015, 800], [1035, 1200], [1095, 1400]],
    "varsayılan dört kademe: 10x 0,35 · 25x 0,30 · 50x 0,20 · 100x 0,15");

  // Düzey fiyat ulaşınca silinir (sonraki periyotta); kurulduğu periyodun mumu silmez.
  r = kur([...OI2, [10800, 110]], [...K2, [7200, 1000, 1001, 900, 950]], [[3600, 0.6]], SADE);
  t.esit(r.sutunlar[2], [[1090, 4000]], "dip 900 ≤ 905: long düzeyi silindi, short kaldı");
  t.esit(r.segmentler.find((g) => g.yon === "long"), { p: 905, yon: "long", n: 6000, i0: 1, i1: 2 }, "long düzeyi yalnız 2. sütunda yaşadı");
  r = kur([...OI2, [10800, 110]], [...K2, [7200, 1000, 1100, 999, 1050]], [[3600, 0.6]], SADE);
  t.esit(r.sutunlar[2], [[900, 6000]], "tepe 1100 ≥ 1095: short düzeyi silindi");
  r = kur(OI2, [K2[0], [3600, 1000, 1100, 900, 1000]], [[3600, 0.6]], SADE);
  t.esit(r.sutunlar[1], [[900, 6000], [1090, 4000]], "düzey kurulduğu periyodun mumuyla silinmez");

  // ΔOI < 0: en yakın düzeylerden düşülür.
  r = kur([...OI2, [10800, 105]], [...K2, [7200, 1000, 1001, 999, 1000]], [[3600, 0.6]], SADE);
  t.esit(r.sutunlar[2], [[900, 3000], [1090, 2000]], "ΔOI −5 · 1000 = 5000: eşit uzaklıktaki iki düzeyden orantılı (6000→3000, 4000→2000)");
  r = kur([...OI2, [10800, 105]], [...K2, [7200, 1050, 1051, 1049, 1050]], [[3600, 0.6]], SADE);
  t.esit(r.sutunlar[2], [[900, 4750]], "ΔOI −5 · 1050 = 5250: önce en yakın short (4000) biter, kalan 1250 long'dan");
  t.esit(r.segmentler.filter((g) => g.yon === "long").map((g) => [g.n, g.i0, g.i1]), [[6000, 1, 2], [4750, 2, 3]], "long düzeyinin notional'ı 2. periyottan itibaren 4750");

  // Gelecek gizli (saf): bitis'ten sonra kapanan periyotlar okunmaz.
  const ileri = [...OI2, [10800, 400]], ileriK = [...K2, [7200, 1000, 5000, 1, 3000]];
  const a1 = kur(OI2, K2, [[3600, 0.6]], { ...SADE, bitis: 7200 }), a2 = kur(ileri, ileriK, [[3600, 0.6], [7200, 0.1]], { ...SADE, bitis: 7200 });
  t.esit(a2, a1, "bitis = 7200: 7200'de açılan periyodun verisi sonucu değiştirmez");
  t.esit(kur(ileri, ileriK, [[3600, 0.6]], { ...SADE, bitis: 10799 }).zamanlar, [0, 3600], "kapanışı bitis'i geçen periyot hiç sütun olmaz");

  // Olay saklama: son 7 gün, en çok 5000, sıralı, kopyasız.
  const sak = b.calistir(() => {
    const simdi = 1e9, liste = [];
    for (let k = 0; k < 6000; k++) liste.push([simdi - k * 60, 100 + k, 1, k % 2 ? 1 : -1]);
    liste.push([simdi - 7 * 86400 - 1, 5, 1, 1], [simdi - 3, 5, 0, 1], ["x", 1, 1, 1]);
    const b1 = lkOlayBudama(liste, simdi);
    const eski = lkOlayBudama([[simdi - 8 * 86400, 1, 1, 1], [simdi - 86400, 2, 1, -1]], simdi);
    let e = lkOlayEkle([], [simdi - 10, 50, 2, 1], simdi);
    e = lkOlayEkle(e, [simdi - 10, 50, 2, 1], simdi);
    e = lkOlayEkle(e, [simdi - 20, 51, 2, -1], simdi);
    return { n: b1.length, ilk: b1[0][0], son: b1[b1.length - 1][0], sirali: b1.every((o, k) => !k || b1[k - 1][0] <= o[0]),
      eski: eski.map((o) => o[1]), ekle: e };
  });
  t.esit(sak, { n: 5000, ilk: 1e9 - 4999 * 60, son: 1e9, sirali: true, eski: [2], ekle: [[1e9 - 20, 51, 2, -1], [1e9 - 10, 50, 2, 1]] },
    "budama: 5000 en yeni olay, 7 günden eski ve geçersiz atılır, sıralı; aynı olay iki kez eklenmez");
  const coz = b.calistir(() => [
    lkOlayCoz({ e: "forceOrder", o: { s: "BTCUSDT", S: "SELL", p: "99", ap: "100", q: "3", z: "2", T: 1700000000000 } }),
    lkOlayCoz({ e: "forceOrder", o: { s: "BTCUSDT", S: "BUY", p: "99", ap: "0", q: "3", z: "0", T: 1700000001000 } }),
    lkOlayCoz({ e: "kline", o: {} }), lkYaricap(1), lkYaricap(4e4), lkYaricap(1e9), lkGuzelAdim(12.3), lkGuzelAdim(0.8), lkGuzelAdim(240)]);
  t.esit(coz, [[1700000000, 100, 2, 1], [1700000001, 99, 3, -1], null, 3, 6, 24, 20, 1, 250],
    "forceOrder: SELL long tasfiyesi (ap, z), BUY short (ap/z yoksa p/q); yarıçap alanla orantılı 3–24; yuvarlak adım");

  // ─── Sayfa: varsayılan (ağ kapalı) ─────────────────────────────────────────
  const s = await t.sayfa("replay.html", PENCERE);
  await depoYaz(s, { [DEPO.konum]: { parite: "BTCUSDT", zd: "4h", replay: false } });
  await s.yenile();
  await hazirBekle(s);
  const menuAc = async () => {
    if (!(await s.calistir(() => document.querySelector("#gosterge-menu").matches(":popover-open")))) await s.ogeyeTikla("#gostergeler");
  };
  const menuKapat = async () => {
    if (await s.calistir(() => document.querySelector("#gosterge-menu").matches(":popover-open"))) await s.tus("Escape");
    await s.calistir(() => { if (typeof pencere !== "undefined") pencere.kapat(); document.activeElement.blur(); });
  };
  const anahtarTikla = async (id) => {
    await menuAc();
    await s.calistir((id) => document.getElementById(id).scrollIntoView({ block: "center" }), id);
    await s.ogeyeTikla("#" + id);
    await menuKapat();
  };
  t.esit(await s.calistir(() => [gosterge.acik("likidasyon"), gosterge.acik("likidasyon-harita"), lkKaynak(), lkAg.istekSayisi]), [false, false, null, 0],
    "ilk açılışta iki gösterge kapalı; test ortamında ağ kaynağı yok, istek yok");
  await menuAc();
  const bolumler = await s.calistir(() => [...document.querySelectorAll("#gosterge-menu [data-gosterge]")].map((e) => e.dataset.gosterge));
  t.esit(bolumler.slice(-5, -3), ["likidasyon", "likidasyon-harita"], "Göstergeler menüsünde iki ayrı bölüm (sonda; ardından Tur 30'un killzone'u, Tur 34'ün Quarterly Theory'si ve Tur 46'nın Barbarians Key Levels'ı)");
  t.dogru((await metin(s, '[data-gosterge-ayar="likidasyon"]')).includes("Yalnız sayfa açıkken toplanır; Binance saniyede bir olay gönderir"), "menü: olaylar yalnız sayfa açıkken toplanır");
  t.dogru((await metin(s, '[data-gosterge="likidasyon-harita"]')).includes("tahmin"), "menü: ısı haritası 'tahmin' yazar");
  t.esit([await metin(s, "#lk-bilgi"), await metin(s, "#lkh-bilgi")], ["Kapalı", "Kapalı"], "bilgi satırları: Kapalı");
  await menuKapat();
  const SIMDI = await s.calistir(() => { const a = window.VERI.BTCUSDT_4h; return (a[a.length - 1][0] + 14400) * 1000; });
  t.esit(s.hatalar, [], "varsayılan sayfada hata yok");
  await s.kapat();

  // ─── Sahte Binance ile ─────────────────────────────────────────────────────
  const f = await t.sayfa("about:blank", PENCERE);
  await f.cdp("Page.addScriptToEvaluateOnNewDocument", { source: sahte(SIMDI) });
  const git = async () => { await f.git(f.adres("replay.html")); await hazirBekle(f); };
  await git();
  const fMenuAc = async () => {
    if (!(await f.calistir(() => document.querySelector("#gosterge-menu").matches(":popover-open")))) await f.ogeyeTikla("#gostergeler");
  };
  const fMenuKapat = async () => {
    if (await f.calistir(() => document.querySelector("#gosterge-menu").matches(":popover-open"))) await f.tus("Escape");
    await f.calistir(() => document.activeElement.blur());
  };
  const fTikla = async (id) => {
    await fMenuAc();
    await f.calistir((id) => document.getElementById(id).scrollIntoView({ block: "center" }), id);
    await f.ogeyeTikla("#" + id);
    await fMenuKapat();
  };
  const istekler = () => f.calistir(() => window.canliTest.likidasyon.istekler.slice());

  // B: ısı haritası
  await fTikla("likidasyon-harita-ac");
  await f.bekleKosul(() => !!lkH.model && lkH.cizilen > 0, { ad: "ısı haritası çizildi", sure: 15000 });
  let ist = await istekler();
  t.dogru(ist.length >= 3 && ist.length <= 10, `açılışta az istek (${ist.length})`);
  t.dogru(ist.every((u) => u.startsWith("https://fapi.binance.com/") && /(period|interval)=2h/.test(u) && u.includes("symbol=BTCUSDT")), "4h grafikte 2h periyot, vadeli uçlar");
  t.dogru(["openInterestHist", "takerlongshortRatio", "/fapi/v1/klines"].every((y) => ist.some((u) => u.includes(y))), "OI, oran ve vadeli mumlar istendi");
  const hm = await f.calistir(() => {
    const v = lkH.veri.get("BTCUSDT|2h"), m = lkModelKur(v.oi, v.kline, v.oran, { periyot: 7200 });
    return { ayni: JSON.stringify(m) === JSON.stringify(lkH.model), n: lkH.model.zamanlar.length, seg: lkH.model.segmentler.length,
      z: lkhKatmani.paneViews()[0].zOrder(), bilgi: document.querySelector("#lkh-bilgi").textContent, acik: gosterge.acik("likidasyon-harita") };
  });
  t.esit([hm.ayni, hm.z, hm.acik], [true, "bottom", true], "model sayfadaki veriden aynı kuruldu; çizim mumların arkasında (zOrder bottom)");
  t.dogru(hm.n > 300 && hm.seg > 100, `30 günlük model (${hm.n} periyot, ${hm.seg} düzey)`);
  t.esit(hm.bilgi, `${hm.n} periyot (2h) · tahmin`, "bilgi satırı periyot ve 'tahmin' yazar");
  // Mumlar haritanın üstünde: primitive'in bölmesindeki sıra (bottom katmanı serilerden önce çizilir).
  t.esit(await f.calistir(() => lkhKatmani.paneViews().map((p) => p.zOrder())), ["bottom"], "ısı haritasının tek görünümü bottom katmanında");

  // A: tasfiye akışı
  await fTikla("likidasyon-ac");
  await f.bekleKosul(() => window.canliTest.likidasyon.soketler.length === 1, { ad: "forceOrder soketi açıldı" });
  t.esit(await f.calistir(() => window.canliTest.likidasyon.soketler[0].url), "wss://fstream.binance.com/market/ws/btcusdt@forceOrder", "forceOrder akışının adresi");
  const son = await f.calistir(() => durum.mumlar[durum.mumlar.length - 1]);
  await f.calistir((son, SIMDI) => {
    const w = window.canliTest.likidasyon.soketler[0];
    w.ac();
    const T = (k) => SIMDI - k * 3600 * 1000;
    w.mesaj({ e: "forceOrder", E: 1, o: { s: "BTCUSDT", S: "SELL", o: "LIMIT", f: "IOC", q: "5", p: String(son[3]), ap: String(son[3]), X: "FILLED", l: "5", z: "5", T: T(2) } });
    w.mesaj({ e: "forceOrder", E: 2, o: { s: "BTCUSDT", S: "BUY", q: "0.1", p: String(son[2]), ap: String(son[2]), X: "FILLED", l: "0.1", z: "0.1", T: T(6) } });
    w.mesaj({ e: "forceOrder", E: 3, o: { s: "BTCUSDT", S: "SELL", q: "40", p: String(son[4]), ap: String(son[4]), X: "FILLED", l: "40", z: "40", T: T(10) } });
    w.mesaj("bozuk{");
  }, son, SIMDI);
  await f.bekleKosul(() => lkA.cizilen === 3, { ad: "üç daire çizildi" });
  t.esit(await f.calistir(() => [lkOlaylar("BTCUSDT").map((o) => o[3]), document.querySelector("#lk-bilgi").textContent]),
    [[1, -1, 1], "3 olay kayıtlı (son 7 gün) · akış bağlı"], "üç olay (bozuk mesaj atlandı): long, short, long; bilgi satırı");
  await f.calistir(() => lkOlaylariKaydet());
  const depo = await f.calistir((a) => JSON.parse(localStorage.getItem(a)), OLAY_ANAHTARI);
  t.esit([Object.keys(depo), depo.BTCUSDT.length, depo.BTCUSDT[0].length], [["BTCUSDT"], 3, 4], "olaylar parite başına depoda");
  await f.kare(3);
  await f.ekranGoruntusu(t.cikti("likidasyon-canli.png"));

  // Kalıcılık: yenileyince iki gösterge açık, olaylar yerinde, akış yeniden açılır.
  await git();
  await f.bekleKosul(() => !!lkH.model && lkA.cizilen === 3, { ad: "yenilemeden sonra çizim", sure: 15000 });
  t.esit(await f.calistir(() => [gosterge.acik("likidasyon"), gosterge.acik("likidasyon-harita"), lkOlaylar("BTCUSDT").length,
    window.canliTest.likidasyon.soketler.length, document.querySelector("#likidasyon-ac").checked]), [true, true, 3, 1, true], "yenilemede açık/kapalı ve olaylar kalıcı");

  // Replay: saat şimdiden 3 gün önce. Model yalnız o ana kadar; gelecekteki veri değişse de aynı.
  const R0 = SIMDI / 1000 - 3 * 86400;
  await depoYaz(f, { [DEPO.konum]: { parite: "BTCUSDT", zd: "4h", replay: true, saat: R0 } });
  await git();
  await f.bekleKosul(() => !!lkH.model && durum.replay && lkH.modelAnahtar.endsWith(String(Math.floor(replaySaati() / 7200) * 7200)), { ad: "replay modeli", sure: 15000 });
  const rp = await f.calistir(() => {
    const v = lkH.veri.get("BTCUSDT|2h"), z = lkH.model.zamanlar;
    return { R: replaySaati(), son: z[z.length - 1], veriSon: v.oi[v.oi.length - 1][0], seg: JSON.stringify(lkH.model.segmentler), cizilen: lkA.cizilen };
  });
  t.dogru(rp.son + 7200 <= rp.R && rp.veriSon > rp.R + 86400, "replay: modelin son periyodu replay saatinden önce kapanmış, veride gelecek var");
  t.esit(rp.cizilen, 0, "replay saatinden sonraki tasfiyeler çizilmez");
  await f.calistir((R) => {
    const k = window.canliTest.likidasyon;
    k.boz = R - 7200; // replay saatinden sonrası bambaşka
    lkH.veri.clear();
    gosterge.bul("likidasyon-harita").kur();
    const w = k.soketler[k.soketler.length - 1];
    w.ac();
    w.mesaj({ e: "forceOrder", o: { s: "BTCUSDT", S: "BUY", q: "1", ap: String(durum.mumlar[durum.i][4]), z: "1", T: (R - 3 * 3600) * 1000 } });
    w.mesaj({ e: "forceOrder", o: { s: "BTCUSDT", S: "SELL", q: "1", ap: String(durum.mumlar[durum.i][4]), z: "1", T: (R + 3600) * 1000 } });
  }, rp.R);
  await f.bekleKosul(() => !!lkH.veri.get("BTCUSDT|2h") && !!lkH.model && lkA.cizilen === 1, { ad: "bozuk gelecekle model", sure: 15000 });
  await f.kare(3);
  const rp2 = await f.calistir(() => ({ seg: JSON.stringify(lkH.model.segmentler), boz: lkH.veri.get("BTCUSDT|2h").oi.at(-1)[1] > 120000 }));
  t.esit([rp2.boz, rp2.seg === rp.seg], [true, true], "gelecekteki OI ve fiyat değişince replay modeli değişmez");
  t.esit(await f.calistir(() => lkA.cizilen), 1, "replay saatinden önceki tasfiye çizilir, sonraki çizilmez");
  await f.calistir(() => { window.canliTest.likidasyon.boz = null; });

  // Replay'de model kurma sıklığı: ileri giderken en çok LK_KURMA_MS'de bir kurulur (son istek kazanır); geri sarmada hemen.
  const ks = await f.calistir(async () => {
    const n0 = lkH.modelSayisi, i0 = durum.i, b0 = lkH.modelBitis;
    lkH.modelZaman = Date.now();
    durum.i = i0 + 1;
    const hemen = lkhModel().model === lkH.model;
    lkhModel(); lkhModel();
    const sayiHemen = lkH.modelSayisi, bekleyenVar = lkH.bekleyen != null;
    await new Promise((r) => setTimeout(r, LK_KURMA_MS + 150));
    const sayiSonra = lkH.modelSayisi, bitisIleri = lkH.modelBitis;
    durum.i = i0;
    lkhModel();
    return { n0, hemen, sayiHemen, bekleyenVar, sayiSonra, ileriBitis: bitisIleri > b0, geriBitis: lkH.modelBitis === b0, geriSayi: lkH.modelSayisi, bekleyenSonra: lkH.bekleyen };
  });
  t.esit([ks.sayiHemen - ks.n0, ks.bekleyenVar], [0, true], "replay ileri: sık değişen sınırda model hemen kurulmaz, tek zamanlayıcı bekler");
  t.esit([ks.sayiSonra - ks.n0, ks.ileriBitis], [1, true], "gecikmiş yeniden çizimde model son sınırla bir kez kurulur");
  t.esit([ks.geriBitis, ks.geriSayi - ks.sayiSonra, ks.bekleyenSonra], [true, 1, null], "replay geri: eski (gelecek bilen) model gösterilmez, hemen kurulur");

  // 30 günden eski replay: istek yok, mesaj.
  await depoYaz(f, { [DEPO.konum]: { parite: "BTCUSDT", zd: "4h", replay: true, saat: SAAT } });
  await git();
  await f.kare(4);
  t.esit([await metin(f, "#lkh-bilgi"), (await istekler()).length, await f.calistir(() => lkH.cizilen)], [ESKI, 0, 0],
    "30 günden eski replay saati: mesaj, istek yok, bant yok");

  // Ağ hatası: tek uyarı.
  await depoYaz(f, { [DEPO.konum]: { parite: "BTCUSDT", zd: "4h", replay: false } });
  await f.calistir(() => localStorage.setItem("lk-test-hata", "bağlantı yok")); // yeni belgede de geçerli
  await git();
  await f.bekleKosul(() => !lkH.yukleniyor.size && lkH.hata != null, { ad: "ilk hata" });
  await f.calistir(() => lkhYukleGerekirse(true));
  await f.bekleKosul(() => !lkH.yukleniyor.size, { ad: "ikinci deneme" });
  await f.kare(2);
  const uyarilar = (await bildirimler(f)).filter((x) => x.startsWith("Likidasyon verisi alınamadı"));
  t.esit([uyarilar.length, await metin(f, "#lkh-bilgi")], [1, "Veri alınamadı"], "ağ hatası Olaylar'a tek uyarı; bilgi satırı");

  // Kapat: akış kapanır, çizim kalkar.
  await f.calistir(() => localStorage.removeItem("lk-test-hata"));
  await fTikla("likidasyon-ac");
  await fTikla("likidasyon-harita-ac");
  await f.kare(3);
  t.esit(await f.calistir(() => [gosterge.acik("likidasyon"), gosterge.acik("likidasyon-harita"), lkA.akis, lkA.cizilen, lkH.cizilen, lkH.zamanlayici,
    window.canliTest.likidasyon.soketler.at(-1).readyState]), [false, false, null, 0, 0, null, 3], "kapatınca akış kapandı, çizim yok, yenileme zamanlayıcısı durdu");
  t.esit(f.hatalar, [], "sayfada hata yok");
};
module.exports.zamanAsimi = 240000;
