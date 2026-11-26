"use strict";

// Footprint göstergesi (Tur 11, parça 11b):
// 1) Tarayıcısız (t.betik): kovalama, alış/satış (m bayrağı), POC, delta, dengesizlik, 500 mum sınırı,
//    REST aggTrades sayfalama + 6 saat / 400 istek / 60 ms / 429-418 / 15 sn AbortController, WebSocket aggTrade.
// 2) Tarayıcı (sahte canliTest.footprint): varsayılan kapalı, ağ yok, mum < 64 px çizilmez + ipucu,
//    mum ≥ 64 px çizilir, yeniden bağlanınca doldurma, ayar kalıcılığı, replay'de gelecek gizli.
const { PENCERE, hazirBekle, sec, metin, gorunur } = require("./_yardimci");

function sahteSaat() {
  let simdi = 1700000000000;
  let sira = 0;
  const bekleyen = new Map();
  const gecikmeler = [];
  const iptaller = [];
  return {
    simdi: () => simdi,
    gecikmeler,
    iptaller,
    bekleyenSayisi: () => bekleyen.size,
    setTimeout(f, ms) {
      const id = ++sira;
      gecikmeler.push(ms);
      bekleyen.set(id, { f, tetik: simdi + ms });
      return id;
    },
    clearTimeout(id) {
      if (bekleyen.delete(id)) iptaller.push(id);
    },
    ilerlet(ms) {
      const hedef = simdi + ms;
      for (;;) {
        let sonrakiId = null;
        let enKucuk = Infinity;
        for (const [id, kayit] of bekleyen) {
          if (kayit.tetik <= hedef && kayit.tetik < enKucuk) {
            enKucuk = kayit.tetik;
            sonrakiId = id;
          }
        }
        if (sonrakiId == null) break;
        const kayit = bekleyen.get(sonrakiId);
        bekleyen.delete(sonrakiId);
        simdi = kayit.tetik;
        kayit.f();
      }
      simdi = hedef;
    },
  };
}

function yanit({ status = 200, ok, headers = {}, body = [] } = {}) {
  return {
    status,
    ok: ok ?? (status >= 200 && status < 300),
    headers: {
      get(ad) {
        const hedef = String(ad).toLowerCase();
        for (const [k, v] of Object.entries(headers)) {
          if (k.toLowerCase() === hedef) return v;
        }
        return null;
      },
    },
    async json() {
      return body;
    },
  };
}

async function hataFirlatir(fn) {
  try {
    await fn();
    return null;
  } catch (e) {
    return e;
  }
}

const mikroBosalt = () => new Promise((coz) => setImmediate(coz));

// Sahte Binance aggTrades ucu: kimlikler ardışık (ilkId…), her işlem q = 1. Parametresiz istek en yeni `limit`
// işlemi, fromId'li istek o kimlikten başlayan `limit` işlemi döner (gerçek uçla aynı).
function sahteBorsa(ilkId, adet, basT, aralikMs) {
  const islemler = [];
  const ekle = (n) => {
    for (let k = 0; k < n; k++) {
      const son = islemler[islemler.length - 1];
      const a = son ? son.a + 1 : ilkId;
      const T = son ? son.T + aralikMs : basT;
      islemler.push({ a, p: String(90000 + (a % 7) * 0.5), q: "1", T, m: a % 2 === 0 });
    }
    return islemler[islemler.length - 1];
  };
  ekle(adet);
  const istekler = [];
  const fetch = async (url) => {
    istekler.push(url);
    const u = new URL(url);
    const limit = Number(u.searchParams.get("limit")) || 500;
    const fromId = u.searchParams.get("fromId");
    let body;
    if (fromId == null) body = islemler.slice(-limit);
    else {
      const i = Math.max(0, Number(fromId) - islemler[0].a);
      body = islemler.slice(i, i + limit);
    }
    return yanit({ body: body.map((x) => ({ ...x })) });
  };
  return { islemler, istekler, fetch, ekle };
}

module.exports = async (t) => {
  // ═══ 1. Tarayıcısız saf model ve ağ katmanı ═════════════════════════════════
  const b = t.betik("test/takimlar/_sahte-dom.js", "ortak.js", "js/cekirdek.js", "js/canli/footprint.js");
  const fpKova = b.calistir("fpKova");
  const fpOtomatikAdim = b.calistir("fpOtomatikAdim");
  const fpSayiBicimle = b.calistir("fpSayiBicimle");
  const fpDeltaBicimle = b.calistir("fpDeltaBicimle");
  const fpModelOlustur = b.calistir("fpModelOlustur");
  const fpEkle = b.calistir("fpEkle");
  const fpMum = b.calistir("fpMum");
  const fpAggTradesCek = b.calistir("fpAggTradesCek");
  const fpAggAkis = b.calistir("fpAggAkis");
  const fpKismiMi = b.calistir("fpKismiMi");
  const fpIdBilinen = b.calistir("fpIdBilinen");
  const VmError = b.calistir("Error");

  t.esit(b.calistir(() => moduller.has("footprint")), true, "modül kendini kaydeder");

  // Kova, otomatik adım ve Türkçe kısa biçimleme ("1,2B" gibi değil)
  t.esit([fpKova(50004, 10), fpKova(50010, 10), fpKova(50009.99, 10), fpKova(123.45, 0.25)], [50000, 50010, 50000, 123.25], "fpKova sınırları doğru yuvarlar");
  t.esit([fpOtomatikAdim(400), fpOtomatikAdim(1000), fpOtomatikAdim(4000)], [10, 25, 100], "fpOtomatikAdim aralığın ~1/40'ını yuvarlak sayıya seçer");
  t.esit([fpSayiBicimle(12.34), fpSayiBicimle(4.1), fpSayiBicimle(1250)], ["12,3", "4,1", "1.250"], "sayılar Türkçe kısa biçimde ('1,2B' yok)");
  t.esit([fpDeltaBicimle(12.3), fpDeltaBicimle(-4.1), fpDeltaBicimle(0)], ["+12,3", "\u22124,1", "0"], "delta Türkçe işaretli biçimde");

  // Elle hesaplanmış örnek: alış/satış (m bayrağı), POC, delta, dengesizlik (>= 3x)
  {
    const m = fpModelOlustur(10, 500);
    const t0 = 1700006400; // 4h mum sınırı (14400'ün tam katı)
    const zdSn = 14400;
    // m=false → ALIŞ, m=true → SATIŞ
    const islemler = [
      { p: 50004, q: 2.5, T: t0 * 1000 + 1000, m: false }, // 50000: alis +2.5
      { p: 50008, q: 0.5, T: t0 * 1000 + 2000, m: true },  // 50000: satis +0.5 → alis=2.5, satis=0.5 (5x → alis dengesizliği)
      { p: 50012, q: 1.0, T: t0 * 1000 + 3000, m: false }, // 50010: alis +1.0
      { p: 50019, q: 4.0, T: t0 * 1000 + 4000, m: true },  // 50010: satis +4.0 → alis=1.0, satis=4.0 (4x → satis dengesizliği; POC=50010, top=5.0)
      { p: 50025, q: 2.0, T: t0 * 1000 + 5000, m: false }, // 50020: alis +2.0
      { p: 50025, q: 1.0, T: t0 * 1000 + 6000, m: true },  // 50020: satis +1.0 → alis=2.0, satis=1.0 (2x < 3x → dengesizlik yok)
    ];
    for (const isl of islemler) fpEkle(m, isl, zdSn);
    const o = fpMum(m, t0);
    t.esit([o.toplamAlis, o.toplamSatis, o.toplamHacim, o.delta, o.poc, o.pocHacim], [5.5, 5.5, 11, 0, 50010, 5], "elle hesap: toplamlar, delta=0, POC=50010");
    t.esit(
      o.satirlar.map((s) => [s.fiyat, s.satis, s.alis, s.poc, s.dengesizlik]),
      // Çapraz dengesizlik: 50000 alış 2,5 ≥ 3 × (alt kova yok → 0) ve ≥ eşik (medyan 3 / 2 = 1,5) → alış;
      // 50010 alış 1 < 3 × 0,5, satış 4 < 3 × 2 → yok; 50020 satış 1 < eşik 1,5 → yok.
      [
        [50000, 0.5, 2.5, false, "alis"],
        [50010, 4.0, 1.0, true, null],
        [50020, 1.0, 2.0, false, null],
      ],
      "elle hesap: satırların satış/alış dağılımı, POC işareti ve çapraz dengesizlik"
    );

    // Ek satış işlemiyle POC ve delta değişir; yeniden kovalama (adim=25) doğru toplanır.
    fpEkle(m, { p: 50022, q: 3.5, T: t0 * 1000 + 7000, m: true }, zdSn);
    const o2 = fpMum(m, t0);
    t.esit([o2.poc, o2.pocHacim, o2.delta], [50020, 6.5, -3.5], "ek işlem sonrası yeni POC=50020 ve delta=-3,5");
    const o25 = fpMum(m, t0, 25);
    t.esit(
      o25.satirlar.map((s) => [s.fiyat, s.satis, s.alis]),
      [[50000, 9.0, 5.5]],
      "fpMum hedefAdim=25 ile kovaları doğru birleştirir"
    );
  }

  // Çapraz dengesizlik (alış[i] ≥ 3 × satış[i−1], satış[i] ≥ 3 × alış[i+1]) ve en az hacim eşiği
  {
    const m = fpModelOlustur(10, 500);
    const t0 = 1700006400;
    const kova = [[100, 1, 1], [110, 0.5, 6], [120, 9, 3], [130, 1, 2]]; // [fiyat, satış, alış]
    let k = 0;
    for (const [p, s, a] of kova) {
      fpEkle(m, { p: p + 1, q: s, T: t0 * 1000 + ++k, m: true }, 14400);
      fpEkle(m, { p: p + 1, q: a, T: t0 * 1000 + ++k, m: false }, 14400);
    }
    const o = fpMum(m, t0);
    // toplamlar [2, 6,5, 12, 3] → medyan 4,75, eşik 2,375.
    // 110: alış 6 ≥ 3 × satış[100] 1 → alış. 120: satış 9 ≥ 3 × alış[130] 2 ve alış 3 ≥ 3 × satış[110] 0,5 → ikisi
    // (aynı satır karşılaştırması burada yalnız "satış" derdi). 130: satış 1 (üstte alış yok) eşiğin altında → yok.
    t.esit(o.satirlar.map((s) => [s.fiyat, s.dengesizlik]), [[100, null], [110, "alis"], [120, "ikisi"], [130, null]],
      "dengesizlik çaprazdır (bir alt/üst kovayla) ve en az hacim eşiği uygulanır");
  }

  // Tekilleştirme: aynı aggTrade kimliği (a) iki kez eklenmez; geriye gelen sayfalar aralıkları birleştirir
  {
    const m = fpModelOlustur(10, 500);
    const T = 1700006400 * 1000;
    const ilk = fpEkle(m, { a: 7, p: 50001, q: 2, T, m: false }, 900);
    const ikinci = fpEkle(m, { a: 7, p: 50001, q: 2, T, m: false }, 900);
    t.esit([ilk != null, ikinci, fpMum(m, 1700006400).toplamHacim], [true, null, 2], "aynı a kimliği ikinci kez sayılmaz");
    for (let a = 10; a <= 14; a++) fpEkle(m, { a, p: 50001, q: 1, T: T + a, m: true }, 900);
    for (let a = 8; a <= 9; a++) fpEkle(m, { a, p: 50001, q: 1, T: T + a, m: true }, 900);
    fpEkle(m, { a: 15, p: 50001, q: 1, T: T + 15, m: true }, 900);
    t.esit(m.araliklar.map((x) => [x.lo, x.hi]), [[7, 15]], "eklenen kimlikler tek, birleşik aralıkta tutulur");
  }

  // fpMum önbelleği: işlem eklenmedikçe aynı sonuç döner; yalnız işlem gelen mumun sürümü artar
  {
    const m = fpModelOlustur(0.5, 500, 900);
    const t0 = 1700006400;
    const t1 = t0 + 900;
    fpEkle(m, { a: 1, p: 50000, q: 1, T: t0 * 1000, m: false }, 900);
    fpEkle(m, { a: 2, p: 50000, q: 1, T: t1 * 1000, m: true }, 900);
    const o1 = fpMum(m, t0, 10);
    const ayni = fpMum(m, t0, 10) === o1;
    fpEkle(m, { a: 3, p: 50000, q: 1, T: t1 * 1000 + 5, m: true }, 900);
    const baskaMumSonrasi = fpMum(m, t0, 10) === o1;
    fpEkle(m, { a: 4, p: 50000, q: 2, T: t0 * 1000 + 5, m: false }, 900);
    const o2 = fpMum(m, t0, 10);
    t.esit([ayni, baskaMumSonrasi, o2 !== o1, o2.toplamHacim, fpMum(m, t0, 25) !== o2], [true, true, true, 3, true],
      "fpMum önbelleği: (mum, adım, sürüm) anahtarı; yalnız o muma işlem gelince yeniden hesaplanır");
  }

  // 500 mum bellek sınırı
  {
    const m = fpModelOlustur(10, 500);
    const baz = 1700000000;
    for (let k = 0; k < 520; k++) {
      fpEkle(m, { p: 50005, q: 1, T: (baz + k * 900) * 1000, m: false }, 900);
    }
    const anahtarlar = [...m.mumlar.keys()].sort((a, c) => a - c);
    t.esit([anahtarlar.length, anahtarlar[0], anahtarlar.at(-1)], [500, baz - (baz % 900) + 20 * 900, baz - (baz % 900) + 519 * 900],
      "bellek sınırı: en çok son 500 mum tutulur, en eski 20 mum atılır");
    const eski = fpEkle(m, { p: 50005, q: 1, T: (baz - 9000) * 1000, m: true }, 900);
    t.esit([eski, m.mumlar.size], [null, 500], "500 mum doluyken daha eski mum mevcut 500 mumu silmez");
  }

  // REST aggTrades: şimdiden geriye sayfalama (önce en yeni 1000, sonra fromId ile daha eskiler), ≥ 60 ms istek
  // aralığı, 6 saat kesmesi. Borsa: 5000 işlem (kimlik 1000…5999), son 8 saate yayılmış.
  {
    const saat = sahteSaat();
    const bitMs = saat.simdi();
    const borsa = sahteBorsa(1000, 5000, bitMs - 8 * 3600 * 1000, 5760);
    const s = await fpAggTradesCek("btcusdt", bitMs - 12 * 3600 * 1000, bitMs, {
      fetch: borsa.fetch,
      simdi: saat.simdi,
      bekle: async (ms) => { saat.gecikmeler.push(ms); },
    });
    const idler = s.islemler.map((x) => x.a);
    t.esit(borsa.istekler.map((u) => u.replace(/^https:\/\/[^/]+/, "")), [
      "/api/v3/aggTrades?symbol=BTCUSDT&limit=1000",
      "/api/v3/aggTrades?symbol=BTCUSDT&fromId=4000&limit=1000",
      "/api/v3/aggTrades?symbol=BTCUSDT&fromId=3000&limit=1000",
      "/api/v3/aggTrades?symbol=BTCUSDT&fromId=2000&limit=1000",
    ], "geriye sayfalama: en yeni sayfa, sonra fromId ile hep daha eski 1000'lik dilimler");
    t.esit([s.baslangicMs, s.tamamlandi, s.siniraUlasti], [bitMs - 6 * 3600 * 1000, true, false],
      "12 saatlik istek en çok son 6 saate kesilir; 6 saat öncesine ulaşınca durur");
    t.esit([s.islemSayisi, new Set(idler).size, Math.max(...idler), Math.min(...idler)], [4000, 4000, 5999, 2000],
      "sayfa sınırlarında işlem kaybı ve kopyası yok");
    t.esit(saat.gecikmeler.filter((ms) => ms !== 15000), [60, 60, 60], "sayfa istekleri arası en az 60 ms beklenir");
  }

  // İstek sınırı dolarsa eksik kalan EN ESKİ kısımdır; en yeni saatler doludur ve eski mumlar kısmi işaretlenir.
  {
    const saat = sahteSaat();
    const bitMs = saat.simdi();
    const borsa = sahteBorsa(1000, 5000, bitMs - 5 * 3600 * 1000, 3600);
    const model = fpModelOlustur(0.5, 500, 900);
    const s = await fpAggTradesCek("BTCUSDT", bitMs - 6 * 3600 * 1000, bitMs, {
      fetch: borsa.fetch, simdi: saat.simdi, bekle: async () => {}, enCokIstek: 3,
      islem: (isl) => fpEkle(model, isl, 900),
    });
    const ilkT = borsa.islemler[2000].T; // en eski çekilen işlem (kimlik 3000)
    const eskiMum = Math.floor(ilkT / 1000 / 900) * 900;
    const ortaMum = Math.floor(borsa.islemler[4000].T / 1000 / 900) * 900;
    t.esit([s.istekSayisi, s.siniraUlasti, s.tamamlandi, s.enEskiMs, model.araliklar.map((x) => [x.lo, x.hi])],
      [3, true, false, ilkT, [[3000, 5999]]], "sınır dolunca en yeni 3000 işlem eksiksiz, eksik kalan en eski kısım");
    t.esit([fpKismiMi(model, eskiMum), fpKismiMi(model, ortaMum)], [true, false], "sınırın kestiği en eski mum kısmi, ortadaki tam");

    // Modelde olan aralıklar atlanır: aynı pencere yeniden istenince yalnız eksik eski kısım çekilir.
    borsa.istekler.length = 0;
    const s2 = await fpAggTradesCek("BTCUSDT", bitMs - 6 * 3600 * 1000, bitMs, {
      fetch: borsa.fetch, simdi: saat.simdi, bekle: async () => {},
      bilinen: (a) => fpIdBilinen(model, a),
      islem: (isl) => fpEkle(model, isl, 900),
    });
    t.esit([s2.tamamlandi, borsa.istekler.length, borsa.istekler[1].includes("fromId=2000&limit=1000"), model.araliklar.map((x) => [x.lo, x.hi])],
      [true, 4, true, [[1000, 5999]]], "bilinen kimlik aralığı yeniden indirilmez; eksik eski kısım tamamlanır");
  }

  // 400 istek güvenlik sınırı (varsayılan)
  {
    const saat = sahteSaat();
    const bitMs = saat.simdi();
    const borsa = sahteBorsa(1, 450000, bitMs - 3600 * 1000, 7);
    const s = await fpAggTradesCek("BTCUSDT", bitMs - 3600 * 1000, bitMs, {
      fetch: borsa.fetch, bekle: async () => {}, simdi: saat.simdi, toplama: false,
    });
    t.esit([borsa.istekler.length, s.istekSayisi, s.siniraUlasti, s.islemSayisi, s.enEskiMs], [400, 400, true, 400000, borsa.islemler[50000].T],
      "REST aggTrades en çok 400 istekte durur (en yeni 400 bin işlem)");
  }

  // İleri sayfalama (boşluk doldurma): fromId → bitisId, istek başına en çok 1000
  {
    const saat = sahteSaat();
    const borsa = sahteBorsa(1000, 5000, saat.simdi() - 3600 * 1000, 500);
    const s = await fpAggTradesCek("BTCUSDT", saat.simdi() - 3600 * 1000, saat.simdi(), {
      fetch: borsa.fetch, simdi: saat.simdi, bekle: async () => {}, fromId: 2000, bitisId: 4499,
    });
    t.esit([borsa.istekler.map((u) => u.split("?")[1]), s.islemSayisi, s.islemler[0].a, s.islemler.at(-1).a], [[
      "symbol=BTCUSDT&fromId=2000&limit=1000",
      "symbol=BTCUSDT&fromId=3000&limit=1000",
      "symbol=BTCUSDT&fromId=4000&limit=500",
    ], 2500, 2000, 4499], "ileri boşluk doldurma fromId ile tam aralığı çeker");
  }

  // Yedek uç, 429 Retry-After, 418, ve 15 sn AbortController zaman aşımı
  {
    const istekler = [];
    const s = await fpAggTradesCek("ETHUSDT", 1700000000000, 1700000060000, {
      fetch: async (url) => {
        istekler.push(url);
        if (url.startsWith("https://data-api.binance.vision")) return yanit({ status: 502 });
        return yanit({ body: [{ a: 1, p: "2000", q: "1", T: 1700000010000, m: true }] });
      },
    });
    t.esit([istekler.length, istekler[1].startsWith("https://api.binance.com"), s.islemSayisi], [2, true, 1], "5xx hatasında yedek uç api.binance.com denenir");

    const beklemeler = [];
    let deneme = 0;
    const s429 = await fpAggTradesCek("BTCUSDT", 1700000000000, 1700000060000, {
      fetch: async () => {
        deneme++;
        if (deneme === 1) return yanit({ status: 429, headers: { "Retry-After": "3" } });
        return yanit({ body: [{ a: 2, p: "50000", q: "1", T: 1700000010000, m: false }] });
      },
      bekle: async (ms) => { beklemeler.push(ms); },
    });
    t.esit([deneme, beklemeler, s429.islemSayisi], [2, [3000], 1], "429 + Retry-After: 3 → 3000 ms bekler, yeniden dener");

    let deneme418 = 0;
    const h418 = await hataFirlatir(() => fpAggTradesCek("BTCUSDT", 1700000000000, 1700000060000, {
      fetch: async () => { deneme418++; return yanit({ status: 418, headers: { "Retry-After": "300" } }); },
    }));
    t.esit([deneme418, h418 instanceof VmError, h418.durum, h418.bekleSn], [1, true, 418, 300], "418 yeniden denemez ve yedek uca geçmez");

    const saat = sahteSaat();
    class SahteAbortController {
      constructor() { this.signal = { aborted: false }; }
      abort() { this.signal.aborted = true; }
    }
    const urlAborts = [];
    const soz = fpAggTradesCek("BTCUSDT", 1700000000000, 1700000060000, {
      fetch: (url, opts) => {
        urlAborts.push({ url, signal: opts && opts.signal });
        if (url.startsWith("https://data-api.binance.vision")) return new Promise(() => {});
        return Promise.resolve(yanit({ body: [{ a: 3, p: "50000", q: "2", T: 1700000010000, m: false }] }));
      },
      setTimeout: saat.setTimeout,
      clearTimeout: saat.clearTimeout,
      AbortController: SahteAbortController,
      simdi: saat.simdi,
    });
    await mikroBosalt();
    saat.ilerlet(15000);
    const sTimeout = await soz;
    t.esit([urlAborts[0].signal.aborted, urlAborts[1].url.startsWith("https://api.binance.com"), sTimeout.islemSayisi], [true, true, 1],
      "15 sn zaman aşımında AbortController tetiklenir ve yedek uca geçilir");

    // Başlıklar gelip gövde takılırsa da 15 sn sınırı geçerlidir (doldurma sonsuza dek beklemez).
    const saatG = sahteSaat();
    const govdeIstekleri = [];
    const sozG = fpAggTradesCek("BTCUSDT", 1700000000000, 1700000060000, {
      fetch: (url, opts) => {
        govdeIstekleri.push({ url, signal: opts && opts.signal });
        if (url.startsWith("https://data-api.binance.vision")) {
          return Promise.resolve({ status: 200, ok: true, headers: { get: () => null }, json: () => new Promise(() => {}) });
        }
        return Promise.resolve(yanit({ body: [{ a: 4, p: "50000", q: "1", T: 1700000010000, m: true }] }));
      },
      setTimeout: saatG.setTimeout,
      clearTimeout: saatG.clearTimeout,
      AbortController: SahteAbortController,
      simdi: saatG.simdi,
    });
    await mikroBosalt();
    saatG.ilerlet(15000);
    const sG = await sozG;
    t.esit([govdeIstekleri.length, govdeIstekleri[0].signal.aborted, sG.islemSayisi], [2, true, 1],
      "gövdesi 15 sn'de gelmeyen cevap iptal edilir, yedek uç denenir");
  }

  // 418/429 sonrası REST yasağı: yeniden bağlanma ya da yeniden açma yasak bitmeden istek atmaz
  {
    const fpDoldur = b.calistir("fpDoldur");
    let simdi = 1700000000000;
    let istek = 0;
    let cevap = () => yanit({ status: 418, headers: { "Retry-After": "10" } });
    const kaynak = { simdi: () => simdi, fetch: async () => { istek++; return cevap(); } };
    const k = b.calistir("fpDurum.kusak"); // geçerli kuşak: başka kuşağın doldurması kendini iptal eder
    await fpDoldur(k, kaynak, "BTCUSDT", "4h", false);
    t.esit([istek, b.calistir("fpDurum.restYasakMs") - simdi], [1, 300000], "418: tek istek, Retry-After 10 sn olsa da en az 5 dk REST yasağı");
    simdi += 299000;
    await fpDoldur(k, kaynak, "BTCUSDT", "4h", true);
    t.esit([istek, b.calistir("fpDurum.durumMetni").includes("REST beklemede")], [1, true], "yasak sürerken yeniden doldurma isteği atılmaz");
    simdi += 2000;
    cevap = () => yanit({ status: 429, headers: { "Retry-After": "30" } });
    await fpDoldur(k, kaynak, "BTCUSDT", "4h", false);
    t.esit([istek, b.calistir("fpDurum.restYasakMs") - simdi], [3, 30000], "429 iki kez: bir kez yeniden dener, sonra Retry-After kadar yasak");
    simdi += 31000;
    cevap = () => yanit({ body: [] });
    await fpDoldur(k, kaynak, "BTCUSDT", "4h", false);
    t.esit(istek, 4, "yasak bitince doldurma yeniden istek atar");
  }

  // Sahte aggTrade WebSocket
  {
    const saat = sahteSaat();
    const wsler = [];
    class SahteWs {
      constructor(url) { this.url = url; this.kapandi = false; wsler.push(this); }
      close() { this.kapandi = true; }
      ac() { this.onopen?.(); }
      mesaj(v) { this.onmessage?.({ data: JSON.stringify(v) }); }
      kop() { this.onclose?.(); }
    }
    const gelen = [];
    const durumlar = [];
    const akis = fpAggAkis("BTCUSDT", {
      islem: (x) => gelen.push(x),
      durum: (d) => durumlar.push(d),
    }, { WebSocket: SahteWs, setTimeout: saat.setTimeout, clearTimeout: saat.clearTimeout });

    t.esit(wsler[0].url, "wss://data-stream.binance.vision/ws/btcusdt@aggTrade", "birincil WS @aggTrade adresi doğru");
    wsler[0].ac();
    wsler[0].mesaj({ e: "aggTrade", a: 55, p: "50120.5", q: "2.4", T: 1700000010000, m: true });
    wsler[0].mesaj({ e: "aggTrade", a: 56, p: "50125", q: "1.1", T: 1700000011000, m: false });
    t.esit(gelen, [
      { a: 55, p: 50120.5, q: 2.4, T: 1700000010000, m: true },
      { a: 56, p: 50125, q: 1.1, T: 1700000011000, m: false },
    ], "WS aggTrade mesajları doğru çözülür");

    wsler[0].kop();
    saat.ilerlet(1000);
    wsler[1].kop(); // açılmadan kopunca yedek WS ucuna geçer
    saat.ilerlet(2000);
    t.esit(wsler[2].url, "wss://stream.binance.com:9443/ws/btcusdt@aggTrade", "açılmadan kopunca yedek WS ucuna geçer");
    akis.kapat();
    saat.ilerlet(60000);
    t.esit([wsler.length, durumlar.at(-1)], [3, "kapandi"], "kapat() sonrası yeniden bağlanmaz");
  }

  // Durum yöneticisi (tarayıcısız): kapat-aç, zaman dilimi/parite değişip geri dönme, replay başlat-Bitir aynı
  // işlemleri modele ikinci kez eklemez (aggTrade kimliğiyle tekilleştirme). Doldurma ilk tam mumun açılışına hizalı;
  // WS açılınca REST ile akış arasındaki boşluk fromId ile doldurulur; 1D'de geçmiş çekilmez (kısmi).
  {
    const b2 = t.betik("test/takimlar/_sahte-dom.js", "ortak.js", "js/cekirdek.js", "js/canli/footprint.js");
    const SIMDI = 1764100000000;
    const SAAT6 = 6 * 3600 * 1000;
    const borsa = sahteBorsa(50000, 3000, SIMDI - 7 * 3600 * 1000, 8400);
    const wsler = [];
    class Ws {
      constructor(url) { this.url = url; this.kapandi = false; wsler.push(this); }
      close() { this.kapandi = true; }
      ac() { this.onopen?.(); }
      mesaj(v) { this.onmessage?.({ data: JSON.stringify({ e: "aggTrade", ...v }) }); }
    }
    let acik = true;
    const D = { mumlar: [[Math.floor(SIMDI / 1000 / 900) * 900, 90000, 90010, 89990, 90000, 1]], i: 0, parite: "BTCUSDT", zd: "15m", replay: false };
    b2.ata("durum", D);
    b2.ata("ZD", { "15m": 900, "1h": 3600, "4h": 14400, "1D": 86400 });
    b2.ata("gosterge", { acik: () => acik });
    b2.ata("canliTest", { footprint: { fetch: borsa.fetch, WebSocket: Ws, simdi: () => SIMDI } });
    const bosalt = async () => {
      for (let i = 0; i < 400; i++) {
        await mikroBosalt();
        if (i > 5 && !b2.calistir("fpDurum.dolduruluyor")) break;
      }
      for (let i = 0; i < 5; i++) await mikroBosalt();
    };
    const kur = async () => { b2.calistir("fpBaglantiKur()"); await bosalt(); };
    const hacim = (k) => b2.calistir((anahtar) => {
      const m = fpModeller.get(anahtar);
      let s = 0;
      if (m) for (const [, kovalar] of m.mumlar) for (const [, v] of kovalar) s += v.alis + v.satis;
      return s;
    }, k);
    const kismi = (k, tSn) => b2.calistir((anahtar, t0) => fpKismiMi(fpModeller.get(anahtar), t0), k, tSn);

    await kur();
    const H0 = hacim("BTCUSDT_15m");
    const d0 = b2.calistir("fpDurum.sonDoldurma");
    const basBeklenen = Math.ceil((SIMDI - SAAT6) / 900000) * 900000;
    t.esit([H0, borsa.istekler.length, borsa.istekler[0].includes("fromId"), d0.tamamlandi], [3000, 3, false, true],
      "açılış: şimdiden geriye 3 sayfa, 3000 işlem bir kez");
    t.esit([d0.basMs, d0.basMs % 900000, d0.basMs >= SIMDI - SAAT6], [basBeklenen, 0, true],
      "doldurma başlangıcı 6 saat içindeki ilk tam 15m mumun açılışına hizalı");
    const ilkCekilenMum = Math.floor(borsa.islemler[0].T / 900000) * 900;
    const acikMum = Math.floor(SIMDI / 900000) * 900;
    t.esit([kismi("BTCUSDT_15m", d0.basMs / 1000), kismi("BTCUSDT_15m", ilkCekilenMum), kismi("BTCUSDT_15m", acikMum)], [false, true, true],
      "hizalı ilk mum tam; başı çekilmeyen mum ve akışsız açık mum kısmi");

    acik = false;
    await kur();
    acik = true;
    const istekKapatAc = borsa.istekler.length;
    await kur();
    t.esit([hacim("BTCUSDT_15m"), borsa.istekler.length - istekKapatAc], [H0, 1],
      "kapat-aç: toplam hacim değişmez (işlemler ikinci kez eklenmez), bilinen saatler yeniden indirilmez");

    D.zd = "1h";
    await kur();
    const H1 = hacim("BTCUSDT_1h");
    D.zd = "15m";
    await kur();
    D.zd = "1h";
    await kur();
    t.esit([hacim("BTCUSDT_15m"), hacim("BTCUSDT_1h"), H1 > 0], [H0, H1, true], "zaman dilimi 15m → 1h → 15m → 1h: iki modelin toplamı değişmez");
    D.zd = "15m";
    await kur();

    D.parite = "ETHUSDT";
    await kur();
    D.parite = "BTCUSDT";
    await kur();
    t.esit(hacim("BTCUSDT_15m"), H0, "parite değişip geri dönünce toplam hacim değişmez");

    const istekReplay = borsa.istekler.length;
    D.replay = true;
    await kur();
    D.replay = false;
    await kur();
    t.esit([hacim("BTCUSDT_15m"), borsa.istekler.length - istekReplay], [H0, 0], "replay başlat-Bitir: toplam hacim değişmez, veri yeniden çekilmez");

    // WS açılır; REST'in son kimliği (52999) ile akışın ilk kimliği (53020) arasındaki 20 işlem fromId ile doldurulur.
    const ws = wsler[wsler.length - 1];
    ws.ac();
    borsa.ekle(20);
    const istekBosluk = borsa.istekler.length;
    ws.mesaj(borsa.ekle(1));
    await bosalt();
    t.esit([hacim("BTCUSDT_15m"), borsa.istekler.slice(istekBosluk).map((u) => u.split("?")[1])], [H0 + 21, ["symbol=BTCUSDT&fromId=53000&limit=20"]],
      "WS açılınca REST ile akış arasındaki boşluk fromId ile bir istekte doldurulur");
    ws.mesaj(borsa.islemler[1000]); // REST'ten gelmiş bir işlem akıştan yeniden gelirse
    ws.mesaj(borsa.islemler.at(-1));
    t.esit([hacim("BTCUSDT_15m"), b2.calistir("fpModeller.get('BTCUSDT_15m').araliklar.length"), kismi("BTCUSDT_15m", acikMum)], [H0 + 21, 1, false],
      "akıştan gelen kopya sayılmaz; aralık kesintisiz, canlı açık mum tam");

    // 1D: 6 saatlik pencere mumun başını kapsamaz → geçmiş çekilmez, yalnız akış, kısmi.
    D.zd = "1D";
    const istek1D = borsa.istekler.length;
    await kur();
    const ws1D = wsler[wsler.length - 1];
    ws1D.ac();
    ws1D.mesaj(borsa.ekle(1));
    await bosalt();
    const gun = Math.floor(SIMDI / 86400000) * 86400;
    t.esit([borsa.istekler.length - istek1D, b2.calistir("fpDurum.sonDoldurma.gecmisYok"), b2.calistir("fpDurum.durumMetni").includes("kısmi"),
      hacim("BTCUSDT_1D"), kismi("BTCUSDT_1D", gun)], [0, true, true, 1, true], "1D: REST'e gidilmez, akıştan biriken mum kısmi");

    // 4h: 6 saat içinde açılan ilk 4h mumdan doldurulur.
    D.zd = "4h";
    await kur();
    t.esit(b2.calistir("fpDurum.sonDoldurma.basMs"), Math.ceil((SIMDI - SAAT6) / 14400000) * 14400000, "4h: doldurma 6 saat içindeki ilk 4h açılışından");
  }

  // ═══ 2. Tarayıcı bütünleştirme testleri (gerçek ağ kapalı) ═════════════════
  {
    const s = await t.sayfa("replay.html", PENCERE);
    await hazirBekle(s);
    const ilk = await s.calistir(() => ({
      acik: gosterge.acik("footprint"),
      durum: fpDurum.durumMetni,
      cizildi: fpDurum.sonCizim.cizildi,
    }));
    t.esit(ilk, { acik: false, durum: "Kapalı", cizildi: false }, "ilk açılışta footprint kapalı");
    t.esit(s.hatalar, [], "varsayılan sayfada hata yok");
    await s.kapat();
  }

  const SAHTE_FP = `(() => {
    const restIstekleri = [];
    const wsler = [];
    const uret = () => {
      const m = window.durum?.mumlar;
      if (!m || !m.length) return [];
      const son = m[m.length - 1];
      const once = m[m.length - 2] || son;
      return [
        { a: 101, p: String(once[4]), q: "4.0", T: once[0] * 1000 + 1000, m: false },
        { a: 102, p: String(once[4]), q: "1.0", T: once[0] * 1000 + 2000, m: true },
        { a: 201, p: String(son[4]), q: "3.0", T: son[0] * 1000 + 1000, m: true },
        { a: 202, p: String(son[4]), q: "0.5", T: son[0] * 1000 + 2000, m: false },
        { a: 203, p: String(son[4] + 10), q: "6.0", T: son[0] * 1000 + 3000, m: false },
      ];
    };
    class SahteFpWs {
      constructor(url) {
        this.url = url;
        this.kapandi = false;
        wsler.push(this);
        setTimeout(() => { if (!this.kapandi) this.onopen?.(); }, 10);
      }
      close() { this.kapandi = true; }
      gonder(v) { this.onmessage?.({ data: JSON.stringify(v) }); }
      kop() { this.onclose?.(); }
    }
    window.canliTest = {
      kapali: true,
      fpRestIstekleri: restIstekleri,
      fpWsler: wsler,
      footprint: {
        simdi() {
          const m = window.durum?.mumlar;
          return m && m.length ? (m[m.length - 1][0] + 7200) * 1000 : Date.now();
        },
        async fetch(url) {
          restIstekleri.push(url);
          return {
            status: 200,
            ok: true,
            headers: { get: () => null },
            async json() { return uret(); },
          };
        },
        WebSocket: SahteFpWs,
      },
    };
  })();`;

  const s = await t.sayfa("about:blank", PENCERE);
  await s.cdp("Page.addScriptToEvaluateOnNewDocument", { source: SAHTE_FP });
  await s.git(s.adres("replay.html"));
  await hazirBekle(s);

  const menuAc = async () => {
    if (!(await s.calistir(() => document.querySelector("#gosterge-menu").matches(":popover-open")))) {
      await s.ogeyeTikla("#gostergeler");
    }
  };
  const menuKapat = async () => {
    if (await s.calistir(() => document.querySelector("#gosterge-menu").matches(":popover-open"))) {
      await s.tus("Escape");
    }
    await s.calistir(() => { if (typeof pencere !== "undefined") pencere.kapat(); document.activeElement.blur(); });
  };

  await menuAc();
  t.esit(await metin(s, "#fp-durum"), "Kapalı", "menüde ilk durum Kapalı");
  const ilkGenislik = await s.calistir(() => fpMumGenisligi());
  t.dogru(ilkGenislik < 64, `varsayılan görünümde mum genişliği < 64 px (${ilkGenislik.toFixed(1)})`);
  await s.ogeyeTikla("#footprint-ac");
  await s.bekleKosul(() => fpDurum.yuklendi && canliTest.fpWsler.length === 1 && fpDurum.bagli, { ad: "footprint yüklendi ve WS bağlandı" });
  await s.kare(3);

  // Açılınca mumlar çok darsa son mumlara kendiliğinden yakınlaşılır; grafikteki satır durumu gösterir.
  const acilis = await s.calistir(() => ({ g: fpDurum.mumGenisligi, son: gorunenDizi().to >= durum.i }));
  t.dogru(acilis.g >= 64 && acilis.son, `açılınca son mumlara yakınlaşır (mum ${acilis.g.toFixed(1)} px ≥ 64, son mum görünür)`);
  t.dogru((await metin(s, '.gl-satir[data-gosterge="footprint"]')).includes("yüklendi"),
    `grafikteki FP satırında durum (${await metin(s, '.gl-satir[data-gosterge="footprint"]')})`);

  // Fiyat ekseni açılışta mumlara oturtulur; grafikte ilk kaydırma/yakınlaştırmada otomatiğe döner (sabit kalırsa
  // kaydırınca mumlar eksenin dışına kayıyordu).
  t.esit(await s.calistir(() => mumSerisi.priceScale().options().autoScale), false, "açılışta fiyat ekseni mumlara oturtulur");
  await menuKapat();
  const gk = await s.kutu("#grafik");
  await s.tekerlek(gk.x + gk.w * 0.4, gk.y + gk.h * 0.4, 120);
  await s.kare(2);
  t.esit(await s.calistir(() => [mumSerisi.priceScale().options().autoScale, fpDurum.olcekSabit]), [true, false], "grafikte ilk tekerlekte eksen otomatiğe döner");

  // Uzaklaşınca (< 64 px): hiçbir şey çizilmez, ipucu hem satırda hem panelde görünür
  await s.calistir(() => gorunumuKur(Math.max(0, durum.i - 400), durum.i + 2));
  await s.kare(3);
  t.esit(await s.calistir(() => fpDurum.sonCizim.cizildi), false, "mum < 64 px iken footprint çizilmez");
  t.dogru(await s.calistir(() => fpDurum.mumGenisligi < 64), "uzaklaşınca mum genişliği < 64 px");
  t.dogru((await metin(s, '.gl-satir[data-gosterge="footprint"]')).includes("Yakınlaştır (mum ≥ 64 px)"), "grafikteki FP satırında 'Yakınlaştır' ipucu");
  await s.calistir(() => gosterge.ayarAc("footprint")); // ipucu ayar panelinde
  await s.kare(2);
  t.esit(await gorunur(s, "#fp-yakinlastir"), true, "mum < 64 px iken 'Yakınlaştır (mum ≥ 64 px)' ipucu görünür");
  await s.calistir(() => pencere.kapat());
  t.esit(await metin(s, "#fp-yakinlastir"), "Yakınlaştır (mum ≥ 64 px)", "ipucu metni doğru");
  t.dogru((await metin(s, "#fp-durum")).includes("yüklendi"), `durum metni güncellendi (${await metin(s, "#fp-durum")})`);

  // Canlı WS aggTrade mesajı gelir ve modele eklenir
  const sonMumT = await s.calistir(() => durum.mumlar[durum.i][0]);
  const sonKapanis = await s.calistir(() => durum.mumlar[durum.i][4]);
  await s.calistir((t0, p) => {
    canliTest.fpWsler[0].gonder({ e: "aggTrade", a: 999, p: String(p + 10), q: "2.5", T: t0 * 1000 + 4000, m: true });
  }, sonMumT, sonKapanis);

  // Yeniden bağlanınca doldurma tekrar çalışır
  const istekOnce = await s.calistir(() => canliTest.fpRestIstekleri.length);
  await s.calistir(() => { canliTest.fpWsler[0].kop(); });
  await s.bekleKosul((n) => canliTest.fpRestIstekleri.length > n && fpDurum.bagli, { ad: "yeniden bağlanınca doldurma" }, istekOnce);

  // Yakınlaştır (mum ≥ 64 px): footprint çizilir, ipucu gizlenir
  await menuKapat();
  // Çizimdeki her renk Masa renklerinden (renkler()) gelmeli: tanımsız anahtar fillStyle'ı sessizce eski renkte bırakır.
  await s.calistir(() => {
    const asil = fpGostergeCiz;
    window.fpGecersizRenk = [];
    fpGostergeCiz = (ctx, boyut) => {
      const proto = Object.getPrototypeOf(ctx);
      for (const ad of ["fillStyle", "strokeStyle"]) {
        const d = Object.getOwnPropertyDescriptor(proto, ad);
        Object.defineProperty(ctx, ad, {
          configurable: true,
          get() { return d.get.call(this); },
          set(v) { if (typeof v !== "string" || !v || v === "undefined") window.fpGecersizRenk.push(String(v)); d.set.call(this, v); },
        });
      }
      try { asil(ctx, boyut); } finally { delete ctx.fillStyle; delete ctx.strokeStyle; }
    };
  });
  await s.calistir(() => gorunumuKur(durum.i - 12, durum.i + 2));
  await s.kare(4);
  t.esit(await s.calistir(() => window.fpGecersizRenk), [], "footprint çiziminde tanımsız renk yok (hepsi renkler()'den)");
  const cizim = await s.calistir(() => ({ ...fpDurum.sonCizim, yakin: fpDurum.yakinYeterli }));
  t.dogru(cizim.mumGenisligi >= 64 && cizim.cizildi && cizim.yakin, `yakınlaşınca (mum=${cizim.mumGenisligi.toFixed(1)} px >= 64) footprint çizilir`);
  t.dogru(cizim.cizilenMumlar.includes(sonMumT), "son mum footprint olarak çizildi");
  await menuAc();
  t.esit(await gorunur(s, "#fp-yakinlastir"), false, "mum ≥ 64 px iken yakınlaştır ipucu gizlenir");

  // Görünüm (Tur 14): varsayılan Satış × Alış; hücre içeriği seçilir.
  t.esit(cizim.stil, "satisAlis", "varsayılan hücre içeriği Satış × Alış");
  for (const stil of ["delta", "hacim", "satisAlis"]) {
    await sec(s, "#fp-stil", stil);
    await s.kare(3);
    t.esit(await s.calistir(() => [ayar.footprintStil, fpDurum.sonCizim.stil, fpDurum.sonCizim.cizildi]), [stil, stil, true], `hücre içeriği: ${stil}`);
  }
  t.esit(await s.calistir(() => window.fpGecersizRenk), [], "üç görünümde de tanımsız renk yok");
  // Saf yardımcılar
  t.esit(await s.calistir(() => [fpKisaBicimle(12.34), fpKisaBicimle(1234), fpKisaBicimle(23456), fpKisaBicimle(1250000)]),
    ["12,3", "1,2k", "23k", "1,3M"], "kısa sayı biçimi (k, M)");
  t.esit(await s.calistir(() => fpDegerAlani([5, 10, 40, 30, 10, 5].map((toplam) => ({ toplam })), 0.7)), { alt: 2, ust: 3 },
    "değer alanı: POC'tan dışa, toplamın %70'i (40+30 = 70/100)");
  t.esit(await s.calistir(() => fpDegerAlani([10, 10, 10, 10].map((toplam) => ({ toplam })), 0.7)), { alt: 0, ust: 2 },
    "değer alanı eşitlikte yukarı genişler");
  t.dogru(await s.calistir(() => fpOtomatikAdim(1000, 720) < fpOtomatikAdim(1000, 360)), "otomatik adım satır yüksekliğine göre (yüksek grafikte ince adım)");

  // Adım seçimi ve yenilemede kalıcılık
  await sec(s, "#fp-adim", "25");
  await s.kare(3);
  t.esit(await s.calistir(() => [ayar.footprintAdim, fpDurum.sonCizim.adim]), [25, 25], "kova adımı 25 olarak uygulanır ve ayara yazılır");
  await menuKapat();

  // Yenileme: s.yenile() sayfanın ilk adresine (about:blank) döner; sahte kaynak her belgede yeniden eklenir,
  // replay.html'i yeniden açmak kullanıcının F5'iyle aynıdır (depo aynı bağlamda kalır).
  await s.git(s.adres("replay.html"));
  await hazirBekle(s);
  await s.bekleKosul(() => fpDurum.yuklendi && fpDurum.bagli, { ad: "yenileme sonrası footprint yüklendi" });
  await s.kare(3);
  t.esit(await s.calistir(() => [location.pathname.endsWith("/replay.html"), gosterge.acik("footprint"), ayar.footprintAdim]), [true, true, 25],
    "yenilemede aç/kapa ve kova adımı ayarı korunur");
  t.dogru(await s.calistir(() => canliTest.fpRestIstekleri.length > 0 && canliTest.fpWsler.length === 1),
    "footprint açıkken yenilenen sayfa veriyi yükler, REST doldurur ve tek WS açar");

  // Replay: replay başlatılır, gelecek mum çizilmez, replay için ayrıca veri çekilmez
  await s.calistir(() => {
    const k = durum.mumlar.length - 3;
    replayBaslat(k);
    gorunumuKur(durum.i - 10, durum.i + 2);
  });
  await s.kare(4);
  const replayIstek0 = await s.calistir(() => canliTest.fpRestIstekleri.length);
  const acikT = await s.calistir(() => durum.mumlar[durum.i][0]);
  const gelecekT = await s.calistir(() => durum.mumlar[durum.i + 1][0]);
  await s.calistir((tA, tG) => {
    const model = fpModelAl(durum.parite, durum.zd);
    const pA = durum.mumlar[durum.i][4];
    const pG = durum.mumlar[durum.i + 1][4];
    fpEkle(model, { p: pA, q: 5, T: tA * 1000 + 1000, m: false }, ZD[durum.zd]);
    fpEkle(model, { p: pG, q: 9, T: tG * 1000 + 1000, m: true }, ZD[durum.zd]);
    fpKatmani.guncelle();
  }, acikT, gelecekT);
  await s.kare(4);
  const repCizim = await s.calistir(() => fpDurum.sonCizim);
  t.esit(await s.calistir(() => canliTest.fpRestIstekleri.length), replayIstek0, "replay açıkken ayrıca REST veri çekilmez");
  t.dogru(await s.calistir(() => fpDurum.akis !== null && canliTest.fpWsler.length === 1 && !canliTest.fpWsler[0].kapandi),
    "replay'de canlı akış sürer (yeni bağlantı açılmaz, kapanmaz)");
  t.dogru(repCizim.cizilenMumlar.includes(acikT), "replay'de kapanmış mum çizilir");
  t.esit(repCizim.cizilenMumlar.includes(gelecekT), false, "replay'de gelecek mum çizilmez");

  // → ile ilerleyince yeni açılan mum çizilir
  await s.tus("ArrowRight");
  await s.kare(4);
  t.dogru(await s.calistir((tG) => fpDurum.sonCizim.cizilenMumlar.includes(tG), gelecekT), "→ ile açılınca o mum da çizilir");

  // Kapatma
  await menuAc();
  await s.ogeyeTikla("#footprint-ac");
  await s.kare(3);
  t.esit(await s.calistir(() => [gosterge.acik("footprint"), fpDurum.sonCizim.cizildi, fpDurum.akis === null]), [false, false, true], "kapatınca çizim kalkar ve akış kapanır");

  t.esit(s.hatalar, [], "sayfada hata yok");
};
