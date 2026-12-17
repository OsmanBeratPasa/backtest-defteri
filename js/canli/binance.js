"use strict";

// Binance veri ve canlı akış katmanı (Tur 9, parça 9a/9e; Tur 11, parça 11a).
// Yalnız ağ ve veri çözme ayrıntılarını içerir; grafik/DOM/durum bilmez.
// Sözleşme: ILERLEME.md "9a sözleşmesi" + "Tur 11" + 9e:
//   bnEksikMumlar ve bnAkis mumları 7 alanlı döndürür: [t, a, y, d, k, h, alici]
//   (REST klines indeks 9 = taker buy base volume; WebSocket k.V).
//   Eğer ham satırda/mesajda alıcı hacmi alanı yoksa 6 alanlı [t, a, y, d, k, h] döner.
//   bnEksikMumlar hata fırlatırken Error nesnesine iki alan ekler:
//     - durum: HTTP durum kodu (ağ hatası ve 15 sn zaman aşımında 0)
//     - bekleSn: Retry-After başlığındaki saniye ya da null
//   HTTP 418 (IP kısıtlaması): yeniden denemez ve yedek uca geçmez, hemen durum=418 ile hata fırlatır.
//   HTTP 429: Retry-After (en çok 120 sn; başlık yoksa 2 sn) kadar bekleyip bir kez yeniden dener;
//     Retry-After > 120 sn ise beklemeden/yeniden denemeden durum=429, bekleSn ile hata fırlatır.
//   İstek başına 15 sn AbortController zaman aşımı uygulanır; zaman aşımı ağ hatası gibi işlenir (durum=0).
//   bnAkis: bağlantı açıldıktan sonra 60 sn hiç mesaj gelmezse bağlantıyı kapatır, "koptu" durumu bildirir
//     ve artan beklemeyle yeniden bağlanır; kalp atışı zamanlayıcısı kapat() tarafından iptal edilir.

const bnRestUclar = ["https://data-api.binance.vision", "https://api.binance.com"];
const bnWsUclar = ["wss://data-stream.binance.vision/ws", "wss://stream.binance.com:9443/ws"];
const bnLimit = 1000;
const bnEnCokSayfa = 50;
const bnVarsayilanRetryMs = 2000;
const bnEnCokRetrySn = 120;
const bnIstekZamanAsimiMs = 15000;
const bnKalpAtisiMs = 60000;
const bnIlkBeklemeMs = 1000;
const bnEnCokBeklemeMs = 30000;
const bnAraliklar = { "3m": "3m", "5m": "5m", "15m": "15m", "30m": "30m", "1h": "1h", "2h": "2h", "4h": "4h", "6h": "6h", "12h": "12h", "1D": "1d", "1W": "1w" };

function bnGuvenli(f) {
  return typeof guvenli === "function" ? guvenli("binance", f) : f;
}

function bnCagir(f, ...args) {
  if (typeof f === "function") bnGuvenli(f)(...args);
}

function bnHata(mesaj, durum = 0, bekleSn = null, ek) {
  const h = new Error(mesaj);
  h.durum = durum;
  h.bekleSn = bekleSn;
  if (ek) Object.assign(h, ek);
  return h;
}

function bnBekle(ms, secenek) {
  if (secenek && typeof secenek.bekle === "function") return secenek.bekle(ms);
  const zamanla = (secenek && secenek.setTimeout) || (typeof setTimeout === "function" ? setTimeout : null);
  if (!zamanla) return Promise.resolve();
  return new Promise((coz) => {
    zamanla(bnGuvenli(coz), ms);
  });
}

function bnRetryBasligi(headers) {
  if (!headers) return null;
  if (typeof headers.get === "function") {
    return headers.get("Retry-After") ?? headers.get("retry-after");
  }
  return headers["Retry-After"] ?? headers["retry-after"] ?? null;
}

function bnRetrySn(headers, simdi) {
  const ham = bnRetryBasligi(headers);
  if (ham == null || String(ham).trim() === "") return null;
  const sayi = Number(ham);
  if (Number.isFinite(sayi) && sayi >= 0) return sayi;
  const tarihMs = Date.parse(String(ham));
  if (Number.isFinite(tarihMs)) {
    return Math.max(0, Math.ceil((tarihMs - simdi()) / 1000));
  }
  return null;
}

function bnYanitOkMu(res) {
  return typeof res.ok === "boolean" ? res.ok : (res.status >= 200 && res.status < 300);
}

function bnSatirCoz(satir) {
  if (!Array.isArray(satir) || satir.length < 7) return null;
  const acilisMs = Number(satir[0]);
  const t = acilisMs / 1000;
  const a = Number(satir[1]);
  const y = Number(satir[2]);
  const d = Number(satir[3]);
  const k = Number(satir[4]);
  const h = Number(satir[5]);
  const kapanisMs = Number(satir[6]);
  if (![acilisMs, t, a, y, d, k, h].every(Number.isFinite)) return null;
  if (satir.length > 9 && satir[9] != null && satir[9] !== "") {
    const alici = Number(satir[9]);
    if (!Number.isFinite(alici)) return null;
    return { acilisMs, kapanisMs, mum: [t, a, y, d, k, h, alici] };
  }
  return { acilisMs, kapanisMs, mum: [t, a, y, d, k, h] };
}

function bnAralik(zd) {
  const aralik = bnAraliklar[zd];
  if (!aralik) throw new Error(`Desteklenmeyen zaman dilimi: ${zd}`);
  return aralik;
}

function bnAgHatasi(h) {
  if (h && (h.bnYedekle || h.bnYedekYok)) return h;
  const ayrinti = h && h.message ? h.message : "ağ hatası";
  return bnHata(`Binance sunucusuna ulaşılamadı: ${ayrinti}`, 0, null);
}

// ─── Binance'te olmayan dilimler (90m) ───────────────────────────────────────
// Binance'in 90m aralığı yok. 90m mumları 15m mumlarından birleştirilir (dosyadaki veriyle aynı kural:
// js/hesap/zd-birlestir.js zdBirlestir/zdKova; kova UTC 00:00'a hizalı, günde 16 mum). Dışarıdan bakan için
// bnEksikMumlar ve bnAkis aynı sözleşmeyle çalışır: dönen/gelen mumlar 90m mumudur.
const bnTuretilmis = { "90m": { kaynak: "15m", sure: 5400, kaynakSure: 900 } };
const bnKova = (t, sure) => (typeof zdKova === "function" ? zdKova(t, sure) : Math.floor(t / sure) * sure);
function bnBirlestir(mumlar, sure) {
  if (typeof zdBirlestir !== "function") throw new Error("zd-birlestir yok");
  return zdBirlestir(mumlar, sure);
}

async function bnEksikMumlar(parite, zd, sonZaman, secenek = {}) {
  const tur = bnTuretilmis[zd];
  if (!tur) return bnEksikMumlarHam(parite, zd, sonZaman, secenek);
  if (typeof sonZaman !== "number" || !Number.isFinite(sonZaman)) throw new Error("Geçersiz son zaman.");
  // sonZaman'dan sonra açılan ilk kova tam gelsin diye kaynak mumlar o kovanın başından istenir.
  const ilkKova = bnKova(sonZaman, tur.sure) + tur.sure;
  const s = await bnEksikMumlarHam(parite, tur.kaynak, ilkKova - 1, secenek);
  const parcalar = s.acik ? [...s.kapali, s.acik] : s.kapali;
  const anSn = ((secenek && secenek.simdi) || Date.now)() / 1000;
  const kapali = [];
  let acik = null;
  for (const m of bnBirlestir(parcalar, tur.sure)) {
    if (!(m[0] > sonZaman)) continue;
    if (m[0] + tur.sure > anSn) acik = m;
    else kapali.push(m);
  }
  return { kapali, acik };
}

// 15m akışını 90m mumuna toplar. Bağlantı bir kovanın ortasında açılırsa kovanın önceki 15m parçaları REST'ten
// alınır; parçalar tamamlanmadan mum gönderilmez (yarım kova yanlış açılış/yüksek/düşük verirdi).
function bnAkis(parite, zd, geriCagirmalar = {}, secenek = {}) {
  const tur = bnTuretilmis[zd];
  if (!tur) return bnAkisHam(parite, zd, geriCagirmalar, secenek);
  const { mum, durum } = geriCagirmalar || {};
  const simdi = (secenek && secenek.simdi) || Date.now;
  let kova = null, doluyor = false, sonDeneme = -Infinity;
  const parcalar = new Map();
  const tam = () => {
    const son = Math.max(...parcalar.keys());
    for (let t = kova; t <= son; t += tur.kaynakSure) if (!parcalar.has(t)) return false;
    return true;
  };
  const gonder = (kapandi) => {
    if (!parcalar.size || !tam()) return;
    const sirali = [...parcalar.values()].sort((a, b) => a[0] - b[0]);
    bnCagir(mum, bnBirlestir(sirali, tur.sure)[0], kapandi);
  };
  const doldur = (b) => {
    if (doluyor || simdi() - sonDeneme < 10000) return;
    doluyor = true;
    sonDeneme = simdi();
    bnEksikMumlarHam(parite, tur.kaynak, b - 1, secenek).then((s) => {
      doluyor = false;
      if (b !== kova) return;
      for (const m of [...s.kapali, ...(s.acik ? [s.acik] : [])]) {
        if (bnKova(m[0], tur.sure) === b && !parcalar.has(m[0])) parcalar.set(m[0], m);
      }
      gonder(false);
    }, () => { doluyor = false; });
  };
  return bnAkisHam(parite, tur.kaynak, {
    durum,
    mum: (m, kapandi) => {
      const b = bnKova(m[0], tur.sure);
      if (kova !== null && b < kova) return; // geç gelen eski kova
      if (b !== kova) { kova = b; parcalar.clear(); }
      parcalar.set(m[0], m);
      if (!tam()) return doldur(b);
      gonder(kapandi && m[0] + tur.kaynakSure >= b + tur.sure);
    },
  }, secenek);
}

async function bnEksikMumlarHam(parite, zd, sonZaman, secenek = {}) {
  const aralik = bnAralik(zd);
  const sembol = String(parite || "").trim().toUpperCase();
  if (!sembol) throw new Error("Geçersiz parite.");
  if (typeof sonZaman !== "number" || !Number.isFinite(sonZaman)) {
    throw new Error("Geçersiz son zaman.");
  }
  const istekAt = (secenek && secenek.fetch) || (typeof fetch === "function" ? fetch : null);
  if (!istekAt) throw new Error("İstek işlevi bulunamadı.");
  const simdi = (secenek && secenek.simdi) || Date.now;
  const zamanla = (secenek && secenek.setTimeout) || (typeof setTimeout === "function" ? setTimeout : null);
  const iptalEt = (secenek && secenek.clearTimeout) || (typeof clearTimeout === "function" ? clearTimeout : null);
  const AbortCtrl = (secenek && secenek.AbortController) || (typeof AbortController === "function" ? AbortController : null);

  async function bnFetchZamanAsimli(url) {
    const ctrl = AbortCtrl ? new AbortCtrl() : null;
    let zamanAsimiId = null;
    let zamanAsimiOldu = false;
    const istekSozu = Promise.resolve(ctrl ? istekAt(url, { signal: ctrl.signal }) : istekAt(url));
    istekSozu.catch(() => {});

    const zamanAsimiSozu = zamanla
      ? new Promise((_, reddet) => {
          zamanAsimiId = zamanla(bnGuvenli(() => {
            zamanAsimiId = null;
            zamanAsimiOldu = true;
            if (ctrl) {
              try { ctrl.abort(); } catch {}
            }
            reddet(bnHata("İstek zaman aşımına uğradı.", 0, null));
          }), bnIstekZamanAsimiMs);
        })
      : null;

    try {
      return zamanAsimiSozu ? await Promise.race([istekSozu, zamanAsimiSozu]) : await istekSozu;
    } catch (h) {
      if (zamanAsimiOldu) throw bnHata("İstek zaman aşımına uğradı.", 0, null);
      throw h;
    } finally {
      if (zamanAsimiId != null && iptalEt) iptalEt(zamanAsimiId);
    }
  }

  async function bnTekUcIstek(uc, yol) {
    let res = await bnFetchZamanAsimli(uc + yol);
    if (res.status === 418) {
      throw bnHata(
        "Binance IP erişimi geçici olarak kısıtlandı (HTTP 418).",
        418,
        bnRetrySn(res.headers, simdi),
        { bnYedekYok: true }
      );
    }
    if (res.status === 429) {
      const bekleSn = bnRetrySn(res.headers, simdi);
      if (bekleSn != null && bekleSn > bnEnCokRetrySn) {
        throw bnHata("Binance istek sınırı aşıldı (HTTP 429).", 429, bekleSn, { bnYedekYok: true });
      }
      const sureMs = bekleSn == null ? bnVarsayilanRetryMs : Math.round(bekleSn * 1000);
      await bnBekle(sureMs, secenek);
      res = await bnFetchZamanAsimli(uc + yol);
      if (res.status === 418) {
        throw bnHata(
          "Binance IP erişimi geçici olarak kısıtlandı (HTTP 418).",
          418,
          bnRetrySn(res.headers, simdi),
          { bnYedekYok: true }
        );
      }
      if (res.status === 429) {
        throw bnHata("Binance istek sınırı aşıldı (HTTP 429).", 429, bnRetrySn(res.headers, simdi), { bnYedekYok: true });
      }
    }
    if (res.status >= 500 && res.status < 600) {
      throw bnHata(`Binance sunucu hatası (HTTP ${res.status}).`, res.status, null, { bnYedekle: true });
    }
    if (!bnYanitOkMu(res)) {
      throw bnHata(`Binance isteği başarısız (HTTP ${res.status}).`, res.status, bnRetrySn(res.headers, simdi), { bnYedekYok: true });
    }
    const veri = await res.json();
    if (!Array.isArray(veri)) {
      throw bnHata("Binance verisi beklenmeyen biçimde geldi.", res.status || 0, null, { bnYedekYok: true });
    }
    return veri;
  }

  async function bnSayfaGetir(yol, ucIndeks) {
    try {
      const veri = await bnTekUcIstek(bnRestUclar[ucIndeks], yol);
      return { veri, ucIndeks };
    } catch (h) {
      if (h && h.bnYedekYok) throw h;
      if (ucIndeks + 1 < bnRestUclar.length) {
        try {
          const veri = await bnTekUcIstek(bnRestUclar[ucIndeks + 1], yol);
          return { veri, ucIndeks: ucIndeks + 1 };
        } catch (h2) {
          throw bnAgHatasi(h2);
        }
      }
      throw bnAgHatasi(h);
    }
  }

  let baslangicMs = (sonZaman + 1) * 1000;
  let ucIndeks = 0;
  const hamSatirlar = [];

  for (let sayfa = 0; sayfa < bnEnCokSayfa; sayfa++) {
    const yol = `/api/v3/klines?symbol=${encodeURIComponent(sembol)}&interval=${encodeURIComponent(aralik)}&startTime=${Math.trunc(baslangicMs)}&limit=${bnLimit}`;
    const sonuc = await bnSayfaGetir(yol, ucIndeks);
    ucIndeks = sonuc.ucIndeks;
    const satirlar = sonuc.veri;
    for (const s of satirlar) hamSatirlar.push(s);
    if (satirlar.length < bnLimit) break;
    const sonAcilisMs = Number(satirlar[satirlar.length - 1][0]);
    if (!Number.isFinite(sonAcilisMs) || sonAcilisMs + 1 <= baslangicMs) break;
    baslangicMs = sonAcilisMs + 1;
  }

  const anMs = simdi();
  const map = new Map();
  for (const s of hamSatirlar) {
    const c = bnSatirCoz(s);
    if (!c) continue;
    const t = c.mum[0];
    if (!(t > sonZaman)) continue;
    const acikMi = Number.isFinite(c.kapanisMs) && c.kapanisMs > anMs;
    map.set(t, { mum: c.mum, acikMi });
  }

  const sirali = [...map.entries()].sort((a, b) => a[0] - b[0]);
  const kapali = [];
  let acik = null;
  for (const [, kayit] of sirali) {
    if (kayit.acikMi) acik = kayit.mum;
    else kapali.push(kayit.mum);
  }
  return { kapali, acik };
}

function bnAkisHam(parite, zd, geriCagirmalar = {}, secenek = {}) {
  const aralik = bnAralik(zd);
  const sembolKucuk = String(parite || "").trim().toLowerCase();
  if (!sembolKucuk) throw new Error("Geçersiz parite.");
  const { mum, durum } = geriCagirmalar || {};
  const WsSinifi = (secenek && secenek.WebSocket) || (typeof WebSocket === "function" ? WebSocket : null);
  if (!WsSinifi) throw new Error("WebSocket desteklenmiyor.");
  const zamanla = (secenek && secenek.setTimeout) || (typeof setTimeout === "function" ? setTimeout : null);
  const iptalEt = (secenek && secenek.clearTimeout) || (typeof clearTimeout === "function" ? clearTimeout : null);

  let kapali = false;
  let aktifWs = null;
  let zamanlayici = null;
  let kalpZamanlayici = null;
  let beklemeMs = bnIlkBeklemeMs;
  let ucIndeks = 0;

  function kalpIptal() {
    if (kalpZamanlayici != null) {
      if (iptalEt) iptalEt(kalpZamanlayici);
      kalpZamanlayici = null;
    }
  }

  function kalpKur(ws) {
    kalpIptal();
    if (kapali || ws !== aktifWs || !zamanla) return;
    kalpZamanlayici = zamanla(bnGuvenli(() => {
      kalpZamanlayici = null;
      if (kapali || ws !== aktifWs) return;
      aktifWs = null;
      try { ws.close(); } catch {}
      kopmaPlanla(true);
    }), bnKalpAtisiMs);
  }

  function kopmaPlanla(acildi) {
    if (kapali) return;
    if (!acildi) ucIndeks = (ucIndeks + 1) % bnWsUclar.length;
    bnCagir(durum, "koptu");
    if (kapali || !zamanla) return;
    const sure = beklemeMs;
    beklemeMs = Math.min(bnEnCokBeklemeMs, beklemeMs * 2);
    zamanlayici = zamanla(bnGuvenli(() => {
      zamanlayici = null;
      if (!kapali) baglan();
    }), sure);
  }

  function baglan() {
    if (kapali) return;
    const url = `${bnWsUclar[ucIndeks]}/${encodeURIComponent(sembolKucuk)}@kline_${encodeURIComponent(aralik)}`;
    let ws;
    let acildi = false;
    try {
      ws = new WsSinifi(url);
    } catch {
      kopmaPlanla(false);
      return;
    }
    aktifWs = ws;

    ws.onopen = bnGuvenli(() => {
      if (kapali || ws !== aktifWs) {
        try { ws.close(); } catch {}
        return;
      }
      acildi = true;
      beklemeMs = bnIlkBeklemeMs;
      bnCagir(durum, "baglandi");
      kalpKur(ws);
    });

    ws.onmessage = bnGuvenli((ev) => {
      if (kapali || ws !== aktifWs) return;
      kalpKur(ws);
      let veri;
      try {
        veri = JSON.parse(ev && ev.data);
      } catch {
        return;
      }
      if (!veri || veri.e !== "kline" || !veri.k) return;
      const k = veri.k;
      const t = Number(k.t) / 1000;
      const a = Number(k.o);
      const y = Number(k.h);
      const d = Number(k.l);
      const c = Number(k.c);
      const h = Number(k.v);
      if (![t, a, y, d, c, h].every(Number.isFinite)) return;
      if (k.V !== undefined && k.V !== null && k.V !== "") {
        const alici = Number(k.V);
        if (!Number.isFinite(alici)) return;
        bnCagir(mum, [t, a, y, d, c, h, alici], Boolean(k.x));
        return;
      }
      bnCagir(mum, [t, a, y, d, c, h], Boolean(k.x));
    });

    ws.onerror = bnGuvenli(() => {});

    ws.onclose = bnGuvenli(() => {
      if (ws !== aktifWs) return;
      kalpIptal();
      aktifWs = null;
      if (kapali) return;
      kopmaPlanla(acildi);
    });
  }

  baglan();

  return {
    kapat() {
      if (kapali) return;
      kapali = true;
      kalpIptal();
      if (zamanlayici != null) {
        if (iptalEt) iptalEt(zamanlayici);
        zamanlayici = null;
      }
      if (aktifWs) {
        const ws = aktifWs;
        aktifWs = null;
        try { ws.close(); } catch {}
      }
      bnCagir(durum, "kapandi");
    },
  };
}

modulHazir("binance");
