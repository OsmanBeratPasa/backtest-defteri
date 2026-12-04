"use strict";

// js/canli/binance.js: Binance REST eksik mum tamamlama ve WebSocket canlı akış katmanı.
// Tarayıcısız (t.betik) çalışır; gerçek ağa çıkmaz (sahte fetch, sahte WebSocket, sahte saat).
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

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

function klineSatiri(acilisSn, a, y, d, k, v, sureSn = 900, alici = v * 0.5) {
  const acilisMs = acilisSn * 1000;
  const kapanisMs = acilisMs + sureSn * 1000 - 1;
  return [acilisMs, String(a), String(y), String(d), String(k), String(v), kapanisMs, "0", 10, String(alici), "0", "0"];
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

module.exports = async (t) => {
  const b = t.betik("test/takimlar/_sahte-dom.js", "ortak.js", "js/cekirdek.js", "js/hesap/zd-birlestir.js", "js/canli/binance.js");
  const bnAralik = b.calistir("bnAralik");
  const bnEksikMumlar = b.calistir("bnEksikMumlar");
  const bnAkis = b.calistir("bnAkis");
  const VmError = b.calistir("Error");

  // ─── 1. Modül kaydı ve aralık eşleme ──────────────────────────────────────
  t.esit(b.calistir(() => moduller.has("binance")), true, "modül kendini kaydeder");
  t.esit(
    [bnAralik("15m"), bnAralik("1h"), bnAralik("4h"), bnAralik("1D")],
    ["15m", "1h", "4h", "1d"],
    "bnAralik: zaman dilimleri Binance aralığına çevrilir"
  );
  const aralikHatasi = await hataFirlatir(() => bnAralik("5m"));
  t.dogru(aralikHatasi instanceof VmError && aralikHatasi.message.includes("5m"), "desteklenmeyen zaman dilimi Error fırlatır");

  // ─── 2. REST sayfalama: 1000 + 1000 + 37 → 2037 kapalı mum ───────────────
  {
    const sonZaman = 1700000000;
    const aralikSn = 900;
    const tumSatirlar = [];
    for (let k = 1; k <= 2037; k++) {
      const acilis = sonZaman + k * aralikSn;
      const baz = 35000 + k * 0.5;
      const hacim = 10 + k * 0.25;
      tumSatirlar.push(klineSatiri(acilis, baz, baz + 12, baz - 8, baz + 4, hacim, aralikSn, Number((hacim * 0.6).toFixed(2))));
    }
    const simdiMs = (sonZaman + 2038 * aralikSn) * 1000;
    const istekler = [];
    const sahteFetch = async (url) => {
      istekler.push(url);
      const n = istekler.length;
      if (n === 1) return yanit({ body: tumSatirlar.slice(0, 1000) });
      if (n === 2) return yanit({ body: tumSatirlar.slice(1000, 2000) });
      return yanit({ body: tumSatirlar.slice(2000) });
    };

    const s = await bnEksikMumlar("btcusdt", "15m", sonZaman, { fetch: sahteFetch, simdi: () => simdiMs });
    t.esit(istekler.length, 3, "sayfalama: 1000 + 1000 + 37 için 3 istek atılır");
    t.esit(
      istekler[0],
      `https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=15m&startTime=${(sonZaman + 1) * 1000}&limit=1000`,
      "1. sayfa URL'i birincil uçta ve startTime = (sonZaman + 1) * 1000"
    );
    t.esit(
      istekler[1],
      `https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=15m&startTime=${tumSatirlar[999][0] + 1}&limit=1000`,
      "2. sayfa startTime = 1. sayfanın son açılışı + 1"
    );
    t.esit(
      istekler[2],
      `https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=15m&startTime=${tumSatirlar[1999][0] + 1}&limit=1000`,
      "3. sayfa startTime = 2. sayfanın son açılışı + 1"
    );
    t.esit([s.kapali.length, s.acik], [2037, null], "2037 kapalı mum döner, açık mum yok");
    // Elle hesaplanmış kontroller (alıcı = hacim * 0.6):
    // k = 1 → t = 1700000900, a = 35000.5, y = 35012.5, d = 34992.5, k = 35004.5, h = 10.25, alici = 6.15
    // k = 2037 → t = 1701833300, a = 36018.5, y = 36030.5, d = 36010.5, k = 36022.5, h = 519.25, alici = 311.55
    t.esit(s.kapali[0], [1700000900, 35000.5, 35012.5, 34992.5, 35004.5, 10.25, 6.15], "1. mum değerleri doğru");
    t.esit(s.kapali[999], [1700900000, 35500, 35512, 35492, 35504, 260, 156], "1000. mum değerleri doğru");
    t.esit(s.kapali[1000], [1700900900, 35500.5, 35512.5, 35492.5, 35504.5, 260.25, 156.15], "1001. mum değerleri doğru");
    t.esit(s.kapali[2036], [1701833300, 36018.5, 36030.5, 36010.5, 36022.5, 519.25, 311.55], "2037. mum değerleri doğru");
    t.dogru(s.kapali[0].length === 7 && s.kapali[0].every((x) => typeof x === "number"), "dönen mum 7 alanlı ve değerler Number");
  }

  // ─── 3. Açık mumun ayrılması ve sonZaman / kopya / sıra bozukluğu ──────────
  {
    const sonZaman = 1700000000;
    const simdiMs = (sonZaman + 2 * 3600 + 600) * 1000; // 2. mum kapanmamış (kapanışMs > simdiMs)
    const satirlar = [
      klineSatiri(sonZaman - 3600, 100, 105, 95, 102, 5, 3600, 2), // t < sonZaman → atılır
      klineSatiri(sonZaman, 102, 106, 101, 104, 6, 3600, 3), // t === sonZaman → alınmaz
      klineSatiri(sonZaman + 7200, 110, 115, 109, 112, 8, 3600, 5.5), // sıra bozuk: açık mum önde geldi
      klineSatiri(sonZaman + 3600, 104, 108, 103, 107, 7, 3600, 4), // eski kopya
      klineSatiri(sonZaman + 3600, 104, 109, 103, 108, 9, 3600, 6.25), // güncel kopya
    ];
    const s = await bnEksikMumlar("ETHUSDT", "1h", sonZaman, {
      fetch: async () => yanit({ body: satirlar }),
      simdi: () => simdiMs,
    });
    t.esit(s.kapali, [[sonZaman + 3600, 104, 109, 103, 108, 9, 6.25]], "sonZaman'a eşit/küçük mumlar alınmaz, kopyalar t'ye göre süzülür");
    t.esit(s.acik, [sonZaman + 7200, 110, 115, 109, 112, 8, 5.5], "kapanisMs > simdi olan mum acik alanına ayrılır");

    // İndeks 9 olmayan eski/kısa satırda 6 alanlı döner (uydurma 0 yazmaz); bozuk indeks 9 elenir.
    const kisa = await bnEksikMumlar("ETHUSDT", "1h", sonZaman, {
      fetch: async () => yanit({
        body: [
          [ (sonZaman + 3600) * 1000, "10", "11", "9", "10.5", "4", (sonZaman + 7200) * 1000 - 1 ],
          [ (sonZaman + 7200) * 1000, "10", "11", "9", "10.5", "4", (sonZaman + 10800) * 1000 - 1, "0", 1, "bozuk" ],
        ],
      }),
      simdi: () => (sonZaman + 20000) * 1000,
    });
    t.esit(kisa.kapali, [[sonZaman + 3600, 10, 11, 9, 10.5, 4]], "indeks 9 yoksa 6 alan döner, bozuk indeks 9 elenir");
  }

  // ─── 4. 50 sayfa güvenlik sınırı ──────────────────────────────────────────
  {
    const sonZaman = 1700000000;
    let sayfaSayisi = 0;
    const s = await bnEksikMumlar("BTCUSDT", "1h", sonZaman, {
      fetch: async (url) => {
        sayfaSayisi++;
        const m = /startTime=(\d+)/.exec(url);
        const basMs = Number(m[1]);
        const satirlar = [];
        for (let i = 0; i < 1000; i++) {
          const acilisMs = basMs + i * 3600000;
          satirlar.push([acilisMs, "100", "101", "99", "100", "1", acilisMs + 3599999]);
        }
        return yanit({ body: satirlar });
      },
      simdi: () => 9999999999000,
    });
    t.esit([sayfaSayisi, s.kapali.length], [50, 50000], "sayfalama en çok 50 sayfada durur");
  }

  // ─── 5. Birincil uç hata → yedek uç (ağ hatası ve 5xx) ───────────────────
  {
    const sonZaman = 1700000000;
    const istekler = [];
    const s = await bnEksikMumlar("BTCUSDT", "4h", sonZaman, {
      fetch: async (url) => {
        istekler.push(url);
        if (url.startsWith("https://data-api.binance.vision")) {
          throw new Error("bağlantı koptu");
        }
        return yanit({ body: [klineSatiri(sonZaman + 14400, 40000, 40500, 39800, 40200, 12, 14400, 7.5)] });
      },
      simdi: () => (sonZaman + 30000) * 1000,
    });
    t.esit(istekler.length, 2, "ağ hatasında birincilden yedek uca geçilir");
    t.dogru(istekler[0].startsWith("https://data-api.binance.vision"), "1. deneme data-api.binance.vision");
    t.dogru(istekler[1].startsWith("https://api.binance.com"), "2. deneme api.binance.com");
    t.esit(s.kapali, [[sonZaman + 14400, 40000, 40500, 39800, 40200, 12, 7.5]], "yedek uçtan veri döner");
  }
  {
    const sonZaman = 1700000000;
    const istekler = [];
    const s = await bnEksikMumlar("BTCUSDT", "1D", sonZaman, {
      fetch: async (url) => {
        istekler.push(url);
        if (url.startsWith("https://data-api.binance.vision")) return yanit({ status: 503 });
        return yanit({ body: [klineSatiri(sonZaman + 86400, 10, 12, 9, 11, 20, 86400)] });
      },
      simdi: () => (sonZaman + 200000) * 1000,
    });
    t.esit([istekler.length, istekler[1].startsWith("https://api.binance.com")], [2, true], "5xx hatasında api.binance.com denenir");
    t.esit(s.kapali.length, 1, "5xx sonrası yedek uç verisi alınır");
  }
  {
    const h = await hataFirlatir(() => bnEksikMumlar("BTCUSDT", "1h", 1700000000, {
      fetch: async () => { throw new Error("ağ yok"); },
    }));
    t.dogru(h instanceof VmError && h.message.includes("Binance sunucusuna ulaşılamadı"), "iki uç da başarısızsa Türkçe Error fırlatır");
    t.esit([h.durum, h.bekleSn], [0, null], "ağ hatasında durum=0 ve bekleSn=null taşınır");
  }

  // ─── 5b. Fetch zaman aşımı (15 sn, AbortController) ────────────────────────
  {
    const saat = sahteSaat();
    class SahteAbortController {
      constructor() {
        this.signal = { aborted: false };
      }
      abort() {
        this.signal.aborted = true;
      }
    }
    const istekler = [];
    const soz = bnEksikMumlar("BTCUSDT", "1h", 1700000000, {
      fetch: (url, opts) => {
        istekler.push({ url, signal: opts && opts.signal });
        if (url.startsWith("https://data-api.binance.vision")) {
          return new Promise(() => {}); // hiç yanıt vermez → 15 sn zaman aşımı
        }
        return Promise.resolve(yanit({ body: [klineSatiri(1700003600, 100, 102, 99, 101, 5, 3600)] }));
      },
      setTimeout: saat.setTimeout,
      clearTimeout: saat.clearTimeout,
      AbortController: SahteAbortController,
      simdi: () => 1700010000000,
    });
    await mikroBosalt();
    saat.ilerlet(14999);
    await mikroBosalt();
    t.esit([istekler.length, istekler[0].signal.aborted], [1, false], "15 sn dolmadan istek iptal edilmez");
    saat.ilerlet(1);
    const s = await soz;
    t.esit(
      [istekler.length, istekler[0].signal.aborted, istekler[1].url.startsWith("https://api.binance.com"), s.kapali.length, saat.bekleyenSayisi()],
      [2, true, true, 1, 0],
      "15 sn zaman aşımında AbortController tetiklenir, yedek uca geçilir ve yanıt gelir"
    );
  }
  {
    const saat = sahteSaat();
    class SahteAbortController {
      constructor() { this.signal = { aborted: false }; }
      abort() { this.signal.aborted = true; }
    }
    const sinyaller = [];
    const soz = hataFirlatir(() => bnEksikMumlar("BTCUSDT", "1h", 1700000000, {
      fetch: (_url, opts) => {
        sinyaller.push(opts && opts.signal);
        return new Promise(() => {});
      },
      setTimeout: saat.setTimeout,
      clearTimeout: saat.clearTimeout,
      AbortController: SahteAbortController,
    }));
    await mikroBosalt();
    saat.ilerlet(15000);
    await mikroBosalt();
    saat.ilerlet(15000);
    const h = await soz;
    t.esit(
      [sinyaller.length, sinyaller.every((s) => s && s.aborted), h instanceof VmError, h.durum, h.bekleSn, saat.bekleyenSayisi()],
      [2, true, true, 0, null, 0],
      "iki uç da 15 sn zaman aşımına uğrarsa yedek uç sonrası durum=0 ve bekleSn=null hata fırlatır"
    );
  }

  // ─── 6. 429 / 418 işleme, Retry-After sınırları ve hata alanları ─────────
  {
    const beklemeler = [];
    let deneme = 0;
    const s = await bnEksikMumlar("BTCUSDT", "1h", 1700000000, {
      fetch: async () => {
        deneme++;
        if (deneme === 1) return yanit({ status: 429, headers: { "Retry-After": "4" } });
        return yanit({ body: [klineSatiri(1700003600, 1, 2, 1, 2, 3, 3600)] });
      },
      bekle: async (ms) => { beklemeler.push(ms); },
      simdi: () => 1700010000000,
    });
    t.esit([deneme, beklemeler, s.kapali.length], [2, [4000], 1], "429 + Retry-After: 4 → 4000 ms bekler, yeniden dener");
  }
  {
    const saat = sahteSaat();
    let deneme = 0;
    const soz = bnEksikMumlar("BTCUSDT", "1h", 1699990000, {
      fetch: async () => {
        deneme++;
        if (deneme === 1) return yanit({ status: 429, headers: { "Retry-After": "30" } });
        return yanit({ body: [klineSatiri(1699993600, 10, 12, 9, 11, 5, 3600)] });
      },
      setTimeout: saat.setTimeout,
      clearTimeout: saat.clearTimeout,
      simdi: saat.simdi,
    });
    await mikroBosalt();
    saat.ilerlet(29999);
    await mikroBosalt();
    t.esit(deneme, 1, "429 + Retry-After: 30 → 29.999 sn'de henüz yeniden denenmez");
    saat.ilerlet(1);
    const s = await soz;
    t.esit([deneme, s.kapali.length, saat.bekleyenSayisi()], [2, 1, 0], "429 + Retry-After: 30 → tam 30 sn beklenip yeniden denenir");
  }
  {
    const saat = sahteSaat();
    let deneme = 0;
    const h = await hataFirlatir(() => bnEksikMumlar("BTCUSDT", "1h", 1700000000, {
      fetch: async () => {
        deneme++;
        return yanit({ status: 429, headers: { "Retry-After": "200" } });
      },
      setTimeout: saat.setTimeout,
      clearTimeout: saat.clearTimeout,
      simdi: saat.simdi,
    }));
    t.esit(
      [deneme, saat.gecikmeler.filter((ms) => ms !== 15000), h instanceof VmError, h.durum, h.bekleSn],
      [1, [], true, 429, 200],
      "429 + Retry-After: 200 (>120 sn) → beklemeden/yeniden denemeden durum=429, bekleSn=200 hata fırlatır"
    );
  }
  {
    const beklemeler = [];
    let deneme = 0;
    const h = await hataFirlatir(() => bnEksikMumlar("BTCUSDT", "1h", 1700000000, {
      fetch: async () => {
        deneme++;
        return yanit({ status: 418 });
      },
      bekle: async (ms) => { beklemeler.push(ms); },
      simdi: () => 1700010000000,
    }));
    t.esit(
      [deneme, beklemeler, h instanceof VmError, h.durum, h.bekleSn],
      [1, [], true, 418, null],
      "418 (IP yasağı) yeniden denemez, tek istek atar ve durum=418, bekleSn=null hata fırlatır"
    );
  }
  {
    let deneme = 0;
    const h = await hataFirlatir(() => bnEksikMumlar("BTCUSDT", "1h", 1700000000, {
      fetch: async () => {
        deneme++;
        return yanit({ status: 418, headers: { "Retry-After": "600" } });
      },
      simdi: () => 1700010000000,
    }));
    t.esit([deneme, h.durum, h.bekleSn], [1, 418, 600], "418 + Retry-After: 600 → tek istek, durum=418, bekleSn=600");
  }
  {
    const beklemeler = [];
    let deneme = 0;
    const h = await hataFirlatir(() => bnEksikMumlar("BTCUSDT", "1h", 1700000000, {
      fetch: async () => {
        deneme++;
        return yanit({ status: 429 });
      },
      bekle: async (ms) => { beklemeler.push(ms); },
      simdi: () => 1700010000000,
    }));
    t.esit([deneme, beklemeler], [2, [2000]], "429 sonrası ikinci kez 429 → bir kez bekler, toplam 2 istek");
    t.dogru(h instanceof VmError && h.message.includes("429") && h.durum === 429 && h.bekleSn === null, "ikinci kez 429 durum=429 hata fırlatır");
  }
  {
    let deneme = 0;
    const h = await hataFirlatir(() => bnEksikMumlar("BTCUSDT", "1h", 1700000000, {
      fetch: async () => {
        deneme++;
        return yanit({ status: 400 });
      },
    }));
    t.esit(deneme, 1, "400 hatasında yedek uca geçilmez");
    t.dogru(h instanceof VmError && h.message.includes("400") && h.durum === 400 && h.bekleSn === null, "400 Türkçe Error ve durum=400 fırlatır");
  }

  // ─── 7. Sahte WebSocket: mesaj, kapandi bayrağı, kopma, artan bekleme, kapat()
  {
    const saat = sahteSaat();
    const acilanlar = [];
    class SahteWs {
      constructor(url) {
        this.url = url;
        this.kapandi = false;
        acilanlar.push(this);
      }
      close() {
        this.kapandi = true;
      }
      ac() { this.onopen?.(); }
      mesaj(veri) { this.onmessage?.({ data: typeof veri === "string" ? veri : JSON.stringify(veri) }); }
      kop() { this.onclose?.(); }
    }

    const mumlar = [];
    const durumlar = [];
    const akis = bnAkis("BTCUSDT", "1D", {
      mum: (m, kapandi) => mumlar.push({ m, kapandi }),
      durum: (d) => durumlar.push(d),
    }, {
      WebSocket: SahteWs,
      setTimeout: saat.setTimeout,
      clearTimeout: saat.clearTimeout,
    });

    t.esit(acilanlar.length, 1, "bnAkis hemen WebSocket açar");
    t.esit(acilanlar[0].url, "wss://data-stream.binance.vision/ws/btcusdt@kline_1d", "birincil WS adresi küçük harfli sembol ve 1d ile");

    acilanlar[0].ac();
    t.esit(durumlar, ["baglandi"], "açılınca durum('baglandi')");

    acilanlar[0].mesaj({
      e: "kline",
      k: { t: 1700000000000, o: "36100.5", h: "36500", l: "35900.25", c: "36420.75", v: "123.45", V: "71.25", x: false },
    });
    acilanlar[0].mesaj({
      e: "kline",
      k: { t: 1700000000000, o: "36100.5", h: "36600", l: "35900.25", c: "36550", v: "200.5", V: "120.75", x: true },
    });
    acilanlar[0].mesaj({
      e: "kline",
      k: { t: 1700003600000, o: "36550", h: "36700", l: "36500", c: "36600", v: "50", x: false }, // k.V yok → 6 alan
    });
    acilanlar[0].mesaj({
      e: "kline",
      k: { t: 1700003600000, o: "36550", h: "36700", l: "36500", c: "36600", v: "50", V: "gecersiz", x: false }, // bozuk V yoksayılır
    });
    acilanlar[0].mesaj({ e: "trade", p: "36500" }); // kline dışı yoksayılır
    acilanlar[0].mesaj("{bozuk json"); // bozuk JSON yoksayılır
    t.esit(mumlar, [
      { m: [1700000000, 36100.5, 36500, 35900.25, 36420.75, 123.45, 71.25], kapandi: false },
      { m: [1700000000, 36100.5, 36600, 35900.25, 36550, 200.5, 120.75], kapandi: true },
      { m: [1700003600, 36550, 36700, 36500, 36600, 50], kapandi: false },
    ], "WebSocket mesajları 7 alanlı (k.V varsa) Number mum ve kapandi bayrağına çevrilir");

    // Kopma ve artan bekleme: 1, 2, 4, 8, 16, 30, 30 sn
    acilanlar[0].kop();
    t.esit(durumlar, ["baglandi", "koptu"], "kopunca durum('koptu')");
    t.esit(saat.gecikmeler.filter((ms) => ms !== 60000), [1000], "1. kopmada bekleme 1000 ms");

    const beklenenGecikmeler = [1000, 2000, 4000, 8000, 16000, 30000, 30000];
    for (let k = 0; k < beklenenGecikmeler.length - 1; k++) {
      saat.ilerlet(beklenenGecikmeler[k]);
      acilanlar.at(-1).kop();
    }
    t.esit(saat.gecikmeler.filter((ms) => ms !== 60000), beklenenGecikmeler, "artan bekleme 1, 2, 4, 8, 16, 30, 30 sn");
    t.esit(acilanlar[1].url, "wss://data-stream.binance.vision/ws/btcusdt@kline_1d", "açılmış bağlantı kopunca aynı uçla başlar");
    t.esit(acilanlar[2].url, "wss://stream.binance.com:9443/ws/btcusdt@kline_1d", "açılmadan kopunca yedek WS ucuna geçer");

    // Yeniden bağlanma başarılı olunca bekleme 1 sn'ye döner.
    saat.ilerlet(30000);
    acilanlar.at(-1).ac();
    t.esit(durumlar.at(-1), "baglandi", "yeniden bağlanma başarılı");
    acilanlar.at(-1).kop();
    t.esit(saat.gecikmeler.filter((ms) => ms !== 60000).at(-1), 1000, "başarılı bağlanma sonrası bekleme 1 sn'ye döner");

    // Bekleyen zamanlayıcı varken kapat() zamanlayıcıyı iptal eder, yeniden bağlanmaz.
    t.esit(saat.bekleyenSayisi(), 1, "kapat() öncesi bekleyen zamanlayıcı var");
    const sayiOnce = acilanlar.length;
    const iptalOnce = saat.iptaller.length;
    akis.kapat();
    t.esit([saat.bekleyenSayisi(), saat.iptaller.length, durumlar.at(-1)], [0, iptalOnce + 1, "kapandi"], "kapat() bekleyen zamanlayıcıyı iptal eder ve durum('kapandi')");
    saat.ilerlet(60000);
    t.esit(acilanlar.length, sayiOnce, "kapat() sonrası zaman ilerlese de yeniden bağlanmaz");

    // İkinci kapat() etkisiz.
    const durumSayisi = durumlar.length;
    akis.kapat();
    t.esit(durumlar.length, durumSayisi, "ikinci kapat() etkisiz");
  }

  // ─── 7b. Kalp atışı: 60 sn sessizlik → kapat + koptu + yeniden bağlanma, kapat() iptali
  {
    const saat = sahteSaat();
    const acilanlar = [];
    class SahteWs {
      constructor(url) { this.url = url; this.kapandi = false; acilanlar.push(this); }
      close() { this.kapandi = true; }
      ac() { this.onopen?.(); }
      mesaj(veri) { this.onmessage?.({ data: JSON.stringify(veri) }); }
      kop() { this.onclose?.(); }
    }
    const durumlar = [];
    const akis = bnAkis("BTCUSDT", "15m", { durum: (d) => durumlar.push(d) }, {
      WebSocket: SahteWs,
      setTimeout: saat.setTimeout,
      clearTimeout: saat.clearTimeout,
    });

    acilanlar[0].ac();
    saat.ilerlet(59999);
    t.esit([acilanlar[0].kapandi, durumlar], [false, ["baglandi"]], "59.999 sn sessizlikte bağlantı kapatılmaz");

    // Mesaj gelince 60 sn kalp atışı sayacı sıfırlanır.
    acilanlar[0].mesaj({ e: "kline", k: { t: 1700000000000, o: "100", h: "101", l: "99", c: "100", v: "1", x: false } });
    saat.ilerlet(59999);
    t.esit([acilanlar[0].kapandi, durumlar], [false, ["baglandi"]], "mesaj sonrası 60 sn sayacı sıfırlanır");

    // 1 ms daha sessizlik → toplam 60 sn: soket kapatılır, koptu bildirilir, yeniden bağlanma planlanır.
    saat.ilerlet(1);
    t.esit([acilanlar[0].kapandi, durumlar], [true, ["baglandi", "koptu"]], "60 sn sessizlikte soket kapatılır ve durum('koptu')");

    // Kapatılan eski soketten geç onclose gelse bile ikinci kez koptu üretmez.
    acilanlar[0].kop();
    t.esit(durumlar, ["baglandi", "koptu"], "sessizlik sonrası gelen onclose ikinci koptu üretmez");

    // 1 sn sonra yeniden bağlanır.
    saat.ilerlet(1000);
    t.esit(acilanlar.length, 2, "sessizlik kopmasından 1 sn sonra yeniden bağlanır");
    acilanlar[1].ac();
    t.esit(durumlar, ["baglandi", "koptu", "baglandi"], "yeniden bağlanan akış açılır");

    // kapat() sonrası kalp atışı zamanlayıcısı iptal edilir ve çalışmaz.
    const durumSayisi = durumlar.length;
    akis.kapat();
    t.esit([acilanlar[1].kapandi, saat.bekleyenSayisi(), durumlar.at(-1)], [true, 0, "kapandi"], "kapat() sonrası kalp atışı zamanlayıcısı iptal edilir");
    saat.ilerlet(120000);
    t.esit([acilanlar.length, durumlar.length], [2, durumSayisi + 1], "kapat() sonrası 120 sn ilerlese de kalp atışı tetiklenmez");
  }

  // Bağlıyken kapat() soketi kapatır, ardından onclose gelse de yeniden bağlanmaz.
  {
    const saat = sahteSaat();
    const acilanlar = [];
    class SahteWs {
      constructor(url) { this.url = url; this.kapandi = false; acilanlar.push(this); }
      close() { this.kapandi = true; }
      ac() { this.onopen?.(); }
      kop() { this.onclose?.(); }
    }
    const durumlar = [];
    const akis = bnAkis("ETHUSDT", "15m", { durum: (d) => durumlar.push(d) }, {
      WebSocket: SahteWs, setTimeout: saat.setTimeout, clearTimeout: saat.clearTimeout,
    });
    acilanlar[0].ac();
    akis.kapat();
    acilanlar[0].kop();
    saat.ilerlet(10000);
    t.esit([acilanlar[0].kapandi, acilanlar.length, durumlar], [true, 1, ["baglandi", "kapandi"]], "bağlıyken kapat() sonrası onclose yeniden bağlamaz");
  }

  // ─── 7c. 90m: Binance'te yok, 15m'den birleştirilir (Tur 31) ─────────────
  {
    const K = 5400, P = 900;
    const B1 = Math.floor(1700000000 / K) * K + K; // bir 90m kovasının başı
    const satir = (t, k) => klineSatiri(t, 100 + k, 110 + k, 90 + k, 105 + k, 1 + k, P, 0.5);
    // REST: B1 kovası tam (6 parça), B1+K kovasından 3 parça (sonuncusu açık).
    const rest = [];
    for (let k = 0; k < 9; k++) rest.push(satir(B1 + k * P, k));
    const istekler = [];
    const sahteFetch = async (url) => { istekler.push(url); return yanit({ body: rest }); };
    const simdiMs = (B1 + K + 2 * P + 60) * 1000;
    const s = await bnEksikMumlar("BTCUSDT", "90m", B1 - K, { fetch: sahteFetch, simdi: () => simdiMs });
    t.dogru(istekler[0].includes("interval=15m") && istekler[0].includes(`startTime=${B1 * 1000}&`),
      "90m REST: 15m aralığıyla, sonZaman'dan sonraki ilk kovanın başından istenir");
    t.esit(s.kapali, [[B1, 100, 115, 90, 110, 21, 3]], "90m REST: tam kova tek kapalı mum (açılış ilk, yüksek/düşük uç, kapanış son, hacim toplam)");
    t.esit(s.acik, [B1 + K, 106, 118, 96, 113, 24, 1.5], "90m REST: süren kova açık mum");
    t.esit((await bnEksikMumlar("BTCUSDT", "90m", B1, { fetch: sahteFetch, simdi: () => simdiMs })).kapali, [],
      "90m REST: sonZaman'daki kova dönmez");

    // Akış: kovanın ortasında bağlanılır; önceki parçalar REST'ten gelene kadar mum gönderilmez.
    const saat = sahteSaat();
    const acilanlar = [];
    class SahteWs {
      constructor(url) { this.url = url; acilanlar.push(this); }
      close() {}
      ac() { this.onopen?.(); }
      mesaj(t0, k, x) {
        const r = satir(t0, k);
        this.onmessage?.({ data: JSON.stringify({ e: "kline", k: { t: r[0], o: r[1], h: r[2], l: r[3], c: r[4], v: r[5], V: r[9], x } }) });
      }
    }
    const istek2 = [];
    const gelen = [];
    const akis = bnAkis("BTCUSDT", "90m", { mum: (m, x) => gelen.push([m, x]) }, {
      WebSocket: SahteWs, setTimeout: saat.setTimeout, clearTimeout: saat.clearTimeout, simdi: () => (B1 + 2 * P + 60) * 1000,
      fetch: async (url) => { istek2.push(url); return yanit({ body: rest.slice(0, 3) }); },
    });
    t.esit(acilanlar[0].url, "wss://data-stream.binance.vision/ws/btcusdt@kline_15m", "90m akış: 15m akışına bağlanır");
    acilanlar[0].ac();
    acilanlar[0].mesaj(B1 + 2 * P, 2, false);
    t.esit(gelen.length, 0, "90m akış: kovanın önceki parçaları yokken mum gönderilmez");
    for (let k = 0; k < 10; k++) await mikroBosalt();
    t.dogru(istek2.length === 1 && istek2[0].includes(`startTime=${B1 * 1000}&`), "90m akış: eksik parçalar kovanın başından istenir");
    t.esit(gelen.at(-1), [[B1, 100, 112, 90, 107, 6, 1.5], false], "90m akış: REST parçalarıyla tamamlanan kova gönderilir");
    for (let k = 3; k < 6; k++) acilanlar[0].mesaj(B1 + k * P, k, true);
    t.esit(gelen.at(-1), [[B1, 100, 115, 90, 110, 21, 3], true], "90m akış: kovanın son 15m parçası kapanınca 90m mum kapanır");
    t.esit(gelen.filter(([, x]) => x).length, 1, "90m akış: ara parçaların kapanışı 90m mumu kapatmaz");
    acilanlar[0].mesaj(B1 + K, 6, false);
    t.esit(gelen.at(-1), [[B1 + K, 106, 116, 96, 111, 7, 0.5], false], "90m akış: yeni kova ilk parçayla başlar, REST istenmez");
    t.esit(istek2.length, 1, "90m akış: tam kovada ek istek yok");
    akis.kapat();
  }

  // ─── 8. guvenli("binance", ...) yalıtımı ve guvenli yokken çalışma ─────────
  t.esit(b.calistir(() => hatalar.length), 0, "ana bağlamda hata kaydı boş");

  {
    const bHata = t.betik("test/takimlar/_sahte-dom.js", "ortak.js", "js/cekirdek.js", "js/canli/binance.js");
    const saat = sahteSaat();
    const gelenler = [];
    const acilanlar = [];
    class SahteWs {
      constructor(url) { this.url = url; acilanlar.push(this); }
      close() {}
      mesaj(veri) { this.onmessage?.({ data: JSON.stringify(veri) }); }
    }
    bHata.calistir("bnAkis")("BTCUSDT", "15m", {
      mum(m) {
        if (m[4] === 1) throw new Error("geri çağırma patladı");
        gelenler.push(m[4]);
      },
    }, { WebSocket: SahteWs, setTimeout: saat.setTimeout, clearTimeout: saat.clearTimeout });

    acilanlar[0].mesaj({ e: "kline", k: { t: 1000, o: "1", h: "1", l: "1", c: "1", v: "1", x: false } });
    acilanlar[0].mesaj({ e: "kline", k: { t: 2000, o: "2", h: "2", l: "2", c: "2", v: "1", x: true } });
    t.esit(gelenler, [2], "geri çağırma hatasından sonra sonraki mesajlar işlenir");
    t.esit(
      bHata.calistir(() => hatalar.map((h) => [h.modul, h.mesaj])),
      [["binance", "geri çağırma patladı"]],
      "hata guvenli('binance', ...) üzerinden bildirilir"
    );
  }

  // guvenli olmadan düz çalışma (bağımsız bağlam).
  {
    const saat = sahteSaat();
    const acilanlar = [];
    class SahteWs {
      constructor(url) { this.url = url; acilanlar.push(this); }
      close() {}
      ac() { this.onopen?.(); }
      mesaj(veri) { this.onmessage?.({ data: JSON.stringify(veri) }); }
    }
    const baglam = vm.createContext({
      console,
      modulHazir: () => {},
      Date,
      Math,
      Number,
      String,
      Boolean,
      Array,
      Map,
      Error,
      Promise,
      JSON,
      encodeURIComponent,
    });
    const kod = fs.readFileSync(path.join(t.kok, "js", "canli", "binance.js"), "utf8");
    vm.runInContext(kod, baglam, { filename: "js/canli/binance.js" });

    t.esit(baglam.bnAralik("1D"), "1d", "guvenli yokken bnAralik çalışır");
    const s = await baglam.bnEksikMumlar("BTCUSDT", "1h", 1700000000, {
      fetch: async () => yanit({ body: [klineSatiri(1700003600, 10, 12, 9, 11, 5, 3600)] }),
      simdi: () => 1700010000000,
    });
    t.esit(s.kapali.length, 1, "guvenli yokken bnEksikMumlar çalışır");

    const alinan = [];
    const akis = baglam.bnAkis("BTCUSDT", "1h", {
      mum: (m, x) => alinan.push([m[4], x]),
      durum: (d) => alinan.push(d),
    }, { WebSocket: SahteWs, setTimeout: saat.setTimeout, clearTimeout: saat.clearTimeout });
    acilanlar[0].ac();
    acilanlar[0].mesaj({ e: "kline", k: { t: 1700003600000, o: "10", h: "12", l: "9", c: "11", v: "5", V: "3", x: true } });
    akis.kapat();
    t.esit(alinan, ["baglandi", [11, true], "kapandi"], "guvenli yokken bnAkis düz çağrıyla çalışır");
  }
};
