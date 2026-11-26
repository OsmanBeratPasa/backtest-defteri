"use strict";

// Footprint göstergesi (Tur 11, parça 11b). js/gosterge/cekirdek.js'ten sonra yüklenir.
// Canlıda aggTrade WebSocket + açılışta/yeniden bağlanmada REST aggTrades (en çok son 6 saat, 400 istek)
// ile mum başına fiyat kovalarındaki alış/satış hacmini hesaplar ve yeterince yakınlaşınca (mum ≥ 40 px)
// mumun gövde alanında footprint hücrelerini (satış × alış, dengesizlik, POC, altta delta) çizer.
//
// Kurallar:
// - Yalnız 40 px ve üstü mum genişliğinde çizilir; küçükse hiçbir şey çizmez ve menüde ipucu gösterir.
// - Replay'de yalnız replay saatinden önce kapanmış mumlar çizilir (gelecek gizli); replay için veri çekilmez.
// - Ayarlar: ayar.gosterge["footprint"] (varsayılan kapalı) ve ayar.footprintAdim ("oto" | 1 | 5 | 10 | 25 | 50 | 100).
// - Üst düzey adlar fp / FP_ önekli; renkler Masa değişkenlerinden (css/masa.css).

const FP_KIMLIK = "footprint";
const FP_SIRA = 60;
const FP_REST_UCLAR = ["https://data-api.binance.vision", "https://api.binance.com"];
const FP_WS_UCLAR = ["wss://data-stream.binance.vision/ws", "wss://stream.binance.com:9443/ws"];
const FP_LIMIT = 1000;
const FP_EN_COK_ISTEK = 400;
const FP_EN_COK_SAAT_MS = 6 * 3600 * 1000;
const FP_ISTEK_ARALIGI_MS = 60;
const FP_ZAMAN_ASIMI_MS = 15000;
const FP_KALP_ATISI_MS = 60000;
const FP_ILK_BEKLEME_MS = 1000;
const FP_EN_COK_BEKLEME_MS = 30000;
const FP_VARSAYILAN_RETRY_MS = 2000;
const FP_EN_COK_RETRY_SN = 120;
const FP_418_EN_AZ_SN = 300;     // 418 (IP yasağı): en az 5 dk REST'e gidilmez (canlı modla aynı kural)
const FP_429_VARSAYILAN_SN = 60; // 429 ikinci kez gelirse ve Retry-After yoksa
const FP_EN_COK_MUM = 500;
const FP_MIN_GENISLIK = 40;
const FP_DENGESIZLIK_KATI = 3;
const FP_ELLE_ADIMLAR = [1, 5, 10, 25, 50, 100];

// ─── Biçimleyiciler (Türkçe, kısaltmasız) ────────────────────────────────────
const FP_TAM_BICIM = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 });
const FP_TEK_BICIM = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 0, maximumFractionDigits: 1 });
const FP_IKI_BICIM = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

function fpSayiBicimle(v) {
  if (!Number.isFinite(v)) return "0";
  const m = Math.abs(v);
  if (m === 0) return "0";
  if (m >= 100) return FP_TAM_BICIM.format(v);
  if (m >= 0.05) return FP_TEK_BICIM.format(v);
  return FP_IKI_BICIM.format(v);
}

function fpDeltaBicimle(d) {
  if (!Number.isFinite(d) || d === 0) return "0";
  const isaret = d > 0 ? "+" : "\u2212";
  return isaret + fpSayiBicimle(Math.abs(d));
}

// ─── Saf model işlevleri ─────────────────────────────────────────────────────
function fpYuvarla(v) {
  return Number(v.toFixed(8));
}

function fpKova(fiyat, adim) {
  if (!Number.isFinite(fiyat) || !Number.isFinite(adim) || adim <= 0) return NaN;
  const bolum = fiyat / adim;
  const indeks = Math.floor(bolum + 1e-12 * Math.max(1, Math.abs(bolum)));
  return fpYuvarla(indeks * adim);
}

function fpOtomatikAdim(fiyatAraligi) {
  if (!Number.isFinite(fiyatAraligi) || fiyatAraligi <= 0) return 10;
  const hedef = fiyatAraligi / 40;
  const us = Math.floor(Math.log10(hedef));
  const taban = Math.pow(10, us);
  const adaylar = [1, 2, 2.5, 5, 10];
  let enIyi = adaylar[0];
  let enYakin = Infinity;
  for (const a of adaylar) {
    const fark = Math.abs(Math.log10(a * taban) - Math.log10(hedef));
    if (fark < enYakin) {
      enYakin = fark;
      enIyi = a;
    }
  }
  return fpYuvarla(enIyi * taban);
}

function fpModelOlustur(adim = 10, enCokMum = FP_EN_COK_MUM) {
  return {
    adim: Number.isFinite(adim) && adim > 0 ? adim : 10,
    enCokMum: Number.isInteger(enCokMum) && enCokMum > 0 ? enCokMum : FP_EN_COK_MUM,
    mumlar: new Map(),
  };
}

function fpTabanAdimi(fiyat) {
  if (!Number.isFinite(fiyat) || fiyat <= 0) return 0.5;
  if (fiyat >= 5000) return 0.5;
  if (fiyat >= 500) return 0.25;
  if (fiyat >= 20) return 0.05;
  return 0.01;
}

// islem: { p, q, T, m }
// Binance aggTrade kuralı: m === true ise alıcı piyasa yapıcı = SATIŞ agresörü; m === false ise ALIŞ agresörü.
function fpEkle(model, islem, zdSn) {
  if (!model || !model.mumlar || !islem || !Number.isFinite(zdSn) || zdSn <= 0) return null;
  const p = Number(islem.p);
  const q = Number(islem.q);
  const T = Number(islem.T);
  if (!Number.isFinite(p) || p <= 0 || !Number.isFinite(q) || q <= 0 || !Number.isFinite(T)) return null;
  if (typeof islem.m !== "boolean") return null;

  const mumT = Math.floor(Math.floor(T / 1000) / zdSn) * zdSn;
  const kova = fpKova(p, model.adim);
  if (!Number.isFinite(kova)) return null;

  let kovalar = model.mumlar.get(mumT);
  if (!kovalar) {
    const sinir = model.enCokMum || FP_EN_COK_MUM;
    if (model.mumlar.size >= sinir) {
      let enEski = Infinity;
      for (const t of model.mumlar.keys()) {
        if (t < enEski) enEski = t;
      }
      if (mumT <= enEski) return null;
      model.mumlar.delete(enEski);
    }
    kovalar = new Map();
    model.mumlar.set(mumT, kovalar);
  }

  let kayit = kovalar.get(kova);
  if (!kayit) {
    kayit = { alis: 0, satis: 0 };
    kovalar.set(kova, kayit);
  }
  if (islem.m) kayit.satis += q;
  else kayit.alis += q;
  return mumT;
}

function fpMum(model, t, hedefAdim) {
  if (!model || !model.mumlar) return null;
  const ham = model.mumlar.get(t);
  if (!ham || !ham.size) return null;
  const adim = Number.isFinite(hedefAdim) && hedefAdim > 0 ? hedefAdim : model.adim;

  let kovalar = ham;
  if (adim !== model.adim) {
    kovalar = new Map();
    for (const [fiyat, k] of ham) {
      const yeni = fpKova(fiyat, adim);
      let hedef = kovalar.get(yeni);
      if (!hedef) {
        hedef = { alis: 0, satis: 0 };
        kovalar.set(yeni, hedef);
      }
      hedef.alis += k.alis;
      hedef.satis += k.satis;
    }
  }

  const sirali = [...kovalar.entries()].sort((a, b) => a[0] - b[0]);
  let toplamAlis = 0;
  let toplamSatis = 0;
  let poc = null;
  let pocHacim = -1;
  let pocIndeks = -1;

  const satirlar = sirali.map(([fiyat, k], idx) => {
    const alis = k.alis;
    const satis = k.satis;
    const toplam = alis + satis;
    toplamAlis += alis;
    toplamSatis += satis;
    if (toplam > pocHacim) {
      pocHacim = toplam;
      poc = fiyat;
      pocIndeks = idx;
    }
    let dengesizlik = null;
    if (alis > 0 && alis >= satis * FP_DENGESIZLIK_KATI * (1 - 1e-9)) dengesizlik = "alis";
    else if (satis > 0 && satis >= alis * FP_DENGESIZLIK_KATI * (1 - 1e-9)) dengesizlik = "satis";

    return {
      fiyat,
      alis,
      satis,
      toplam,
      delta: alis - satis,
      poc: false,
      dengesizlik,
    };
  });

  if (pocIndeks >= 0) satirlar[pocIndeks].poc = true;
  return {
    t,
    adim,
    satirlar,
    toplamAlis,
    toplamSatis,
    toplamHacim: toplamAlis + toplamSatis,
    delta: toplamAlis - toplamSatis,
    poc,
    pocHacim: pocHacim >= 0 ? pocHacim : 0,
  };
}

// ─── Ağ katmanı (Binance aggTrades REST + aggTrade WebSocket) ─────────────────
function fpGuvenli(f) {
  return typeof guvenli === "function" ? guvenli(FP_KIMLIK, f) : f;
}

function fpCagir(f, ...args) {
  if (typeof f === "function") fpGuvenli(f)(...args);
}

function fpHata(mesaj, durum = 0, bekleSn = null, ek) {
  const h = new Error(mesaj);
  h.durum = durum;
  h.bekleSn = bekleSn;
  if (ek) Object.assign(h, ek);
  return h;
}

function fpBekle(ms, secenek) {
  if (ms <= 0) return Promise.resolve();
  if (secenek && typeof secenek.bekle === "function") return secenek.bekle(ms);
  const zamanla = (secenek && secenek.setTimeout) || (typeof setTimeout === "function" ? setTimeout : null);
  if (!zamanla) return Promise.resolve();
  return new Promise((coz) => {
    zamanla(fpGuvenli(coz), ms);
  });
}

function fpRetryBasligi(headers) {
  if (!headers) return null;
  if (typeof headers.get === "function") {
    return headers.get("Retry-After") ?? headers.get("retry-after");
  }
  return headers["Retry-After"] ?? headers["retry-after"] ?? null;
}

function fpRetrySn(headers, simdi) {
  const ham = fpRetryBasligi(headers);
  if (ham == null || String(ham).trim() === "") return null;
  const sayi = Number(ham);
  if (Number.isFinite(sayi) && sayi >= 0) return sayi;
  const tarihMs = Date.parse(String(ham));
  if (Number.isFinite(tarihMs)) {
    return Math.max(0, Math.ceil((tarihMs - simdi()) / 1000));
  }
  return null;
}

function fpYanitOkMu(res) {
  return typeof res.ok === "boolean" ? res.ok : (res.status >= 200 && res.status < 300);
}

function fpAgHatasi(h) {
  if (h && (h.fpYedekle || h.fpYedekYok)) return h;
  const ayrinti = h && h.message ? h.message : "ağ hatası";
  return fpHata(`Binance sunucusuna ulaşılamadı: ${ayrinti}`, 0, null);
}

function fpAggSatirCoz(satir) {
  if (!satir || typeof satir !== "object") return null;
  const p = Number(satir.p);
  const q = Number(satir.q);
  const T = Number(satir.T);
  const a = satir.a != null ? Number(satir.a) : null;
  if (!Number.isFinite(p) || p <= 0 || !Number.isFinite(q) || q <= 0 || !Number.isFinite(T)) return null;
  if (typeof satir.m !== "boolean") return null;
  if (a != null && !Number.isFinite(a)) return null;
  return { a, p, q, T, m: satir.m };
}

async function fpAggTradesCek(parite, baslangicMs, bitisMs, secenek = {}) {
  const sembol = String(parite || "").trim().toUpperCase();
  if (!sembol) throw new Error("Geçersiz parite.");
  if (!Number.isFinite(baslangicMs) || !Number.isFinite(bitisMs)) {
    throw new Error("Geçersiz zaman aralığı.");
  }
  const istekAt = (secenek && secenek.fetch) || (typeof fetch === "function" ? fetch : null);
  if (!istekAt) throw new Error("İstek işlevi bulunamadı.");
  const simdi = (secenek && secenek.simdi) || Date.now;
  const zamanla = (secenek && secenek.setTimeout) || (typeof setTimeout === "function" ? setTimeout : null);
  const iptalEt = (secenek && secenek.clearTimeout) || (typeof clearTimeout === "function" ? clearTimeout : null);
  const AbortCtrl = (secenek && secenek.AbortController) || (typeof AbortController === "function" ? AbortController : null);
  const enCokIstek = Number.isInteger(secenek.enCokIstek) && secenek.enCokIstek > 0 ? secenek.enCokIstek : FP_EN_COK_ISTEK;
  const enCokSaatMs = Number.isFinite(secenek.enCokSaatMs) && secenek.enCokSaatMs > 0 ? secenek.enCokSaatMs : FP_EN_COK_SAAT_MS;
  const istekAraligiMs = Number.isFinite(secenek.istekAraligiMs) && secenek.istekAraligiMs >= 0 ? secenek.istekAraligiMs : FP_ISTEK_ARALIGI_MS;
  const disSinyal = secenek.sinyal || null;
  const iptalMi = () => Boolean(disSinyal?.aborted || secenek.iptalMi?.());

  const bit = Math.trunc(bitisMs);
  const bas = Math.max(Math.trunc(baslangicMs), bit - enCokSaatMs);
  if (bas > bit) {
    return { islemler: [], islemSayisi: 0, istekSayisi: 0, siniraUlasti: false, baslangicMs: bas, bitisMs: bit };
  }

  // 15 sn sınırı başlıkları da gövdeyi de kapsar: gövdesi takılan cevap doldurmayı sonsuza dek bekletmez.
  async function fpFetchZamanAsimli(url) {
    const ctrl = AbortCtrl ? new AbortCtrl() : null;
    let zamanAsimiId = null;
    let zamanAsimiOldu = false;
    const disDinleyici = () => {
      if (ctrl) {
        try { ctrl.abort(); } catch {}
      }
    };
    if (disSinyal && typeof disSinyal.addEventListener === "function") {
      if (disSinyal.aborted) disDinleyici();
      else disSinyal.addEventListener("abort", disDinleyici, { once: true });
    }
    const istekSozu = Promise.resolve(ctrl ? istekAt(url, { signal: ctrl.signal }) : istekAt(url))
      .then(async (res) => ({ res, veri: fpYanitOkMu(res) ? await res.json() : undefined }));
    istekSozu.catch(() => {});

    const zamanAsimiSozu = zamanla
      ? new Promise((_, reddet) => {
          zamanAsimiId = zamanla(fpGuvenli(() => {
            zamanAsimiId = null;
            zamanAsimiOldu = true;
            if (ctrl) {
              try { ctrl.abort(); } catch {}
            }
            reddet(fpHata("İstek zaman aşımına uğradı.", 0, null));
          }), FP_ZAMAN_ASIMI_MS);
        })
      : null;

    try {
      return zamanAsimiSozu ? await Promise.race([istekSozu, zamanAsimiSozu]) : await istekSozu;
    } catch (h) {
      if (zamanAsimiOldu) throw fpHata("İstek zaman aşımına uğradı.", 0, null);
      throw h;
    } finally {
      if (zamanAsimiId != null && iptalEt) iptalEt(zamanAsimiId);
      if (disSinyal && typeof disSinyal.removeEventListener === "function") {
        disSinyal.removeEventListener("abort", disDinleyici);
      }
    }
  }

  async function fpTekUcIstek(uc, yol) {
    let { res, veri } = await fpFetchZamanAsimli(uc + yol);
    if (res.status === 418) {
      throw fpHata(
        "Binance IP erişimi geçici olarak kısıtlandı (HTTP 418).",
        418,
        fpRetrySn(res.headers, simdi),
        { fpYedekYok: true }
      );
    }
    if (res.status === 429) {
      const bekleSn = fpRetrySn(res.headers, simdi);
      if (bekleSn != null && bekleSn > FP_EN_COK_RETRY_SN) {
        throw fpHata("Binance istek sınırı aşıldı (HTTP 429).", 429, bekleSn, { fpYedekYok: true });
      }
      const sureMs = bekleSn == null ? FP_VARSAYILAN_RETRY_MS : Math.round(bekleSn * 1000);
      await fpBekle(sureMs, secenek);
      if (iptalMi()) throw fpHata("İstek iptal edildi.", 0, null, { fpYedekYok: true, iptal: true });
      ({ res, veri } = await fpFetchZamanAsimli(uc + yol));
      if (res.status === 418) {
        throw fpHata(
          "Binance IP erişimi geçici olarak kısıtlandı (HTTP 418).",
          418,
          fpRetrySn(res.headers, simdi),
          { fpYedekYok: true }
        );
      }
      if (res.status === 429) {
        throw fpHata("Binance istek sınırı aşıldı (HTTP 429).", 429, fpRetrySn(res.headers, simdi), { fpYedekYok: true });
      }
    }
    if (res.status >= 500 && res.status < 600) {
      throw fpHata(`Binance sunucu hatası (HTTP ${res.status}).`, res.status, null, { fpYedekle: true });
    }
    if (!fpYanitOkMu(res)) {
      throw fpHata(`Binance isteği başarısız (HTTP ${res.status}).`, res.status, fpRetrySn(res.headers, simdi), { fpYedekYok: true });
    }
    if (!Array.isArray(veri)) {
      throw fpHata("Binance verisi beklenmeyen biçimde geldi.", res.status || 0, null, { fpYedekYok: true });
    }
    return veri;
  }

  async function fpSayfaGetir(yol, ucIndeks) {
    try {
      const veri = await fpTekUcIstek(FP_REST_UCLAR[ucIndeks], yol);
      return { veri, ucIndeks };
    } catch (h) {
      if (h && h.fpYedekYok) throw h;
      if (ucIndeks + 1 < FP_REST_UCLAR.length) {
        try {
          const veri = await fpTekUcIstek(FP_REST_UCLAR[ucIndeks + 1], yol);
          return { veri, ucIndeks: ucIndeks + 1 };
        } catch (h2) {
          throw fpAgHatasi(h2);
        }
      }
      throw fpAgHatasi(h);
    }
  }

  const islemler = [];
  let islemSayisi = 0;
  let istekSayisi = 0;
  let siniraUlasti = false;
  let ucIndeks = 0;
  let mevcutBas = bas;
  let sonrakiFromId = null;
  let sonA = null;
  const topla = secenek.toplama !== false;

  for (let sayfa = 0; sayfa < enCokIstek; sayfa++) {
    if (iptalMi()) break;
    if (sayfa > 0 && istekAraligiMs > 0) {
      await fpBekle(istekAraligiMs, secenek);
      if (iptalMi()) break;
    }

    const yol = sonrakiFromId != null
      ? `/api/v3/aggTrades?symbol=${encodeURIComponent(sembol)}&fromId=${Math.trunc(sonrakiFromId)}&limit=${FP_LIMIT}`
      : `/api/v3/aggTrades?symbol=${encodeURIComponent(sembol)}&startTime=${Math.trunc(mevcutBas)}&endTime=${bit}&limit=${FP_LIMIT}`;

    istekSayisi++;
    const sonuc = await fpSayfaGetir(yol, ucIndeks);
    ucIndeks = sonuc.ucIndeks;
    const veri = sonuc.veri;
    if (!veri.length) break;

    let sayfaSonT = -Infinity;
    let sayfaSonA = null;
    let bitisAsildi = false;

    for (const ham of veri) {
      const islem = fpAggSatirCoz(ham);
      if (!islem) continue;
      if (islem.T > bit) {
        bitisAsildi = true;
        break;
      }
      if (islem.T >= bas && (sonA == null || islem.a == null || islem.a > sonA)) {
        if (topla) islemler.push(islem);
        islemSayisi++;
        if (typeof secenek.islem === "function") secenek.islem(islem);
      }
      if (islem.a != null && (sonA == null || islem.a > sonA)) sonA = islem.a;
      if (islem.T > sayfaSonT) sayfaSonT = islem.T;
      if (islem.a != null) sayfaSonA = islem.a;
    }

    if (bitisAsildi || veri.length < FP_LIMIT) break;
    if (sayfa === enCokIstek - 1) {
      siniraUlasti = true;
      break;
    }

    if (sonrakiFromId != null) {
      if (sayfaSonA == null || sayfaSonA < sonrakiFromId) break;
      sonrakiFromId = sayfaSonA + 1;
    } else if (sayfaSonT > mevcutBas) {
      mevcutBas = sayfaSonT;
    } else if (sayfaSonA != null) {
      sonrakiFromId = sayfaSonA + 1;
    } else {
      mevcutBas = sayfaSonT + 1;
    }
    if (sonrakiFromId == null && mevcutBas > bit) break;
  }

  return { islemler, islemSayisi, istekSayisi, siniraUlasti, baslangicMs: bas, bitisMs: bit };
}

function fpAggAkis(parite, geriCagirmalar = {}, secenek = {}) {
  const sembolKucuk = String(parite || "").trim().toLowerCase();
  if (!sembolKucuk) throw new Error("Geçersiz parite.");
  const { islem, durum: durumBildir } = geriCagirmalar || {};
  const WsSinifi = (secenek && secenek.WebSocket) || (typeof WebSocket === "function" ? WebSocket : null);
  if (!WsSinifi) throw new Error("WebSocket desteklenmiyor.");
  const zamanla = (secenek && secenek.setTimeout) || (typeof setTimeout === "function" ? setTimeout : null);
  const iptalEt = (secenek && secenek.clearTimeout) || (typeof clearTimeout === "function" ? clearTimeout : null);

  let kapali = false;
  let aktifWs = null;
  let zamanlayici = null;
  let kalpZamanlayici = null;
  let beklemeMs = FP_ILK_BEKLEME_MS;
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
    kalpZamanlayici = zamanla(fpGuvenli(() => {
      kalpZamanlayici = null;
      if (kapali || ws !== aktifWs) return;
      aktifWs = null;
      try { ws.close(); } catch {}
      kopmaPlanla(true);
    }), FP_KALP_ATISI_MS);
  }

  function kopmaPlanla(acildi) {
    if (kapali) return;
    if (!acildi) ucIndeks = (ucIndeks + 1) % FP_WS_UCLAR.length;
    fpCagir(durumBildir, "koptu");
    if (kapali || !zamanla) return;
    const sure = beklemeMs;
    beklemeMs = Math.min(FP_EN_COK_BEKLEME_MS, beklemeMs * 2);
    zamanlayici = zamanla(fpGuvenli(() => {
      zamanlayici = null;
      if (!kapali) baglan();
    }), sure);
  }

  function baglan() {
    if (kapali) return;
    const url = `${FP_WS_UCLAR[ucIndeks]}/${encodeURIComponent(sembolKucuk)}@aggTrade`;
    let ws;
    let acildi = false;
    try {
      ws = new WsSinifi(url);
    } catch {
      kopmaPlanla(false);
      return;
    }
    aktifWs = ws;

    ws.onopen = fpGuvenli(() => {
      if (kapali || ws !== aktifWs) {
        try { ws.close(); } catch {}
        return;
      }
      acildi = true;
      beklemeMs = FP_ILK_BEKLEME_MS;
      fpCagir(durumBildir, "baglandi");
      kalpKur(ws);
    });

    ws.onmessage = fpGuvenli((ev) => {
      if (kapali || ws !== aktifWs) return;
      kalpKur(ws);
      let veri;
      try {
        veri = JSON.parse(ev && ev.data);
      } catch {
        return;
      }
      if (!veri || (veri.e && veri.e !== "aggTrade")) return;
      const cozulen = fpAggSatirCoz(veri);
      if (!cozulen) return;
      fpCagir(islem, cozulen);
    });

    ws.onerror = fpGuvenli(() => {});

    ws.onclose = fpGuvenli(() => {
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
      fpCagir(durumBildir, "kapandi");
    },
  };
}

// ─── Ayar ve canlı durum yönetimi ────────────────────────────────────────────
const fpModeller = new Map(); // "${parite}_${zd}" -> model
const fpDurum = {
  kusak: 1, // 0 değil: dolduruluyor = 0 "doldurma yok" demektir
  anahtar: null,
  akis: null,
  bagli: false,
  oncedenBagli: false,
  dolduruluyor: 0,
  doldurCtrl: null,
  yuklendi: false,
  sonIslemMs: null,
  sonRestId: null,
  wsIdler: new Set(),
  durumMetni: "Kapalı",
  mumGenisligi: 0,
  yakinYeterli: true,
  bozuk: false,
  sonCizim: { cizildi: false, cizilenMumlar: [], mumGenisligi: 0, adim: null, satirSayisi: 0 },
  // 418/429 sonrası bu ana kadar (ms) REST'e hiç gidilmez; sayfa boyunca ortak (parite değişse de, yeniden bağlansa da).
  restYasakMs: 0,
};

function fpAdimSecim() {
  if (typeof ayar !== "object" || !ayar) return "oto";
  const v = ayar.footprintAdim;
  if (v === "oto") return "oto";
  const n = Number(v);
  return FP_ELLE_ADIMLAR.includes(n) ? n : "oto";
}

function fpAnahtar(parite, zd) {
  return `${parite}_${zd}`;
}

function fpModelAl(parite, zd) {
  const anahtar = fpAnahtar(parite, zd);
  let model = fpModeller.get(anahtar);
  if (!model) {
    const m = typeof durum !== "undefined" ? durum.mumlar : null;
    const ornekFiyat = m && typeof durum !== "undefined" && durum.i >= 0 && m[durum.i] ? m[durum.i][4] : 50000;
    model = fpModelOlustur(fpTabanAdimi(ornekFiyat), FP_EN_COK_MUM);
    fpModeller.set(anahtar, model);
  }
  return model;
}

function fpKaynak() {
  const t = typeof window !== "undefined" ? window.canliTest : null;
  if (t && t.footprint && typeof t.footprint === "object") return t.footprint;
  if (t && t.kapali) return null;
  if (typeof fetch === "function" || typeof WebSocket === "function") {
    return {
      fetch: typeof fetch === "function" ? fetch : null,
      WebSocket: typeof WebSocket === "function" ? WebSocket : null,
    };
  }
  return null;
}

function fpDurumYaz(metin) {
  fpDurum.durumMetni = metin;
  fpBilgiYaz();
}

function fpAkisKapat() {
  fpDurum.kusak++;
  if (fpDurum.doldurCtrl) {
    try { fpDurum.doldurCtrl.abort(); } catch {}
    fpDurum.doldurCtrl = null;
  }
  const akis = fpDurum.akis;
  fpDurum.akis = null;
  fpDurum.anahtar = null;
  fpDurum.bagli = false;
  fpDurum.oncedenBagli = false;
  fpDurum.dolduruluyor = 0;
  if (akis) fpGuvenli(() => akis.kapat())();
}

const fpCizimIstek = typeof kareBirlestir === "function"
  ? kareBirlestir(FP_KIMLIK, () => fpKatmani.guncelle())
  : () => fpKatmani.guncelle();

function fpIslemKat(model, zdSn, islem, kaynaktan) {
  if (!islem) return;
  if (kaynaktan === "ws") {
    if (islem.a != null) {
      if (fpDurum.sonRestId != null && islem.a <= fpDurum.sonRestId) return;
      fpDurum.wsIdler.add(islem.a);
      if (fpDurum.wsIdler.size > 5000) {
        const ilk = fpDurum.wsIdler.values().next().value;
        fpDurum.wsIdler.delete(ilk);
      }
    }
  } else if (kaynaktan === "rest") {
    if (islem.a != null) {
      if (fpDurum.wsIdler.has(islem.a)) return;
      if (fpDurum.sonRestId == null || islem.a > fpDurum.sonRestId) fpDurum.sonRestId = islem.a;
    }
  }
  const t = fpEkle(model, islem, zdSn);
  if (t != null) {
    if (fpDurum.sonIslemMs == null || islem.T > fpDurum.sonIslemMs) fpDurum.sonIslemMs = islem.T;
  }
}

async function fpDoldur(kusak, kaynak, parite, zd, yenidenBaglandi) {
  if (!kaynak || !kaynak.fetch) return;
  if (fpDurum.dolduruluyor === kusak) return;
  const zdSn = typeof ZD !== "undefined" ? ZD[zd] : 14400;
  if (!zdSn) return;

  const simdiFn = typeof kaynak.simdi === "function" ? kaynak.simdi : Date.now;
  const bitMs = Math.trunc(simdiFn());
  if (bitMs < fpDurum.restYasakMs) {
    fpDurumYaz(`Binance sınırı · ${Math.ceil((fpDurum.restYasakMs - bitMs) / 1000)} sn REST beklemede`);
    return;
  }
  let ilkGorunenMs = bitMs - FP_EN_COK_SAAT_MS;
  if (typeof gorunenDizi === "function" && typeof durum !== "undefined" && durum.mumlar) {
    const r = gorunenDizi();
    if (r && isFinite(r.from)) {
      const basIdx = Math.max(0, Math.min(durum.i, Math.ceil(r.from)));
      if (durum.mumlar[basIdx]) ilkGorunenMs = durum.mumlar[basIdx][0] * 1000;
    }
  }

  let basMs = Math.max(bitMs - FP_EN_COK_SAAT_MS, Math.min(ilkGorunenMs, bitMs));
  if (yenidenBaglandi && fpDurum.sonIslemMs != null) {
    basMs = Math.max(bitMs - FP_EN_COK_SAAT_MS, fpDurum.sonIslemMs - 5000);
  }

  const ctrl = typeof AbortController === "function" ? new AbortController() : null;
  fpDurum.dolduruluyor = kusak;
  fpDurum.doldurCtrl = ctrl;
  fpDurumYaz(yenidenBaglandi ? "Yeniden dolduruluyor…" : "Son 6 saat yükleniyor…");

  const model = fpModelAl(parite, zd);
  try {
    const sonuc = await fpAggTradesCek(parite, basMs, bitMs, {
      fetch: kaynak.fetch,
      simdi: simdiFn,
      sinyal: ctrl ? ctrl.signal : null,
      iptalMi: () => kusak !== fpDurum.kusak,
      toplama: false,
      islem: (isl) => {
        if (kusak !== fpDurum.kusak) return;
        fpIslemKat(model, zdSn, isl, "rest");
        fpCizimIstek(); // doldurma dakikalar sürebilir: gelen sayfalar karede bir çizilir (kareBirlestir)
      },
    });
    if (kusak !== fpDurum.kusak) return;
    fpDurum.yuklendi = true;
    if (sonuc.siniraUlasti) {
      fpDurumYaz("Son 400 istek sınırı doldu");
    } else if (fpDurum.bagli) {
      fpDurumYaz("Canlı · son 6 saat yüklendi");
    } else {
      fpDurumYaz("Son 6 saat yüklendi");
    }
    fpCizimIstek();
  } catch (e) {
    if (e && (e.durum === 418 || e.durum === 429)) {
      const sn = e.durum === 418
        ? Math.max(FP_418_EN_AZ_SN, Number(e.bekleSn) || 0)
        : (Number(e.bekleSn) > 0 ? Number(e.bekleSn) : FP_429_VARSAYILAN_SN);
      fpDurum.restYasakMs = Math.max(fpDurum.restYasakMs, Math.trunc(simdiFn()) + sn * 1000);
    }
    if (kusak !== fpDurum.kusak || e?.iptal) return;
    fpDurumYaz(e && (e.durum === 418 || e.durum === 429) ? `Binance sınırı (HTTP ${e.durum}) · REST beklemede` : "Bağlantı yok");
  } finally {
    if (fpDurum.dolduruluyor === kusak) {
      fpDurum.dolduruluyor = 0;
      fpDurum.doldurCtrl = null;
    }
  }
}

function fpBaglantiKur() {
  if (typeof durum === "undefined" || !durum.mumlar) return;
  if (!gosterge.acik(FP_KIMLIK)) {
    fpAkisKapat();
    fpDurumYaz("Kapalı");
    return;
  }
  if (durum.replay) {
    // Replay için ayrıca veri çekilmez; elde biriken model çizilir. Aynı parite/zaman diliminin canlı akışı sürer
    // (canlı modla aynı): Bitir'de 6 saat yeniden çekilmez ve aradaki işlemler kaybolmaz. Gelecek çizimde gizlenir.
    if (!(fpDurum.akis && fpDurum.anahtar === fpAnahtar(durum.parite, durum.zd))) fpAkisKapat();
    const model = fpModeller.get(fpAnahtar(durum.parite, durum.zd));
    const sayi = model ? model.mumlar.size : 0;
    fpDurumYaz(sayi ? `Replay · ${sayi} mum` : "Replay · veri yok");
    return;
  }

  const kaynak = fpKaynak();
  if (!kaynak) {
    fpAkisKapat();
    fpDurumYaz("Bağlantı yok");
    return;
  }

  const anahtar = fpAnahtar(durum.parite, durum.zd);
  if (fpDurum.anahtar === anahtar && fpDurum.akis) {
    // Akış sürüyor (ör. replay'den dönüş): yalnız durum metni canlıya döner, veri yeniden çekilmez.
    if (!fpDurum.dolduruluyor) {
      fpDurumYaz(fpDurum.bagli ? (fpDurum.yuklendi ? "Canlı · son 6 saat yüklendi" : "Canlı · bağlı") : "Bağlantı yok");
    }
    return;
  }

  fpAkisKapat();
  const kusak = fpDurum.kusak;
  const parite = durum.parite;
  const zd = durum.zd;
  const zdSn = ZD[zd];
  fpDurum.anahtar = anahtar;
  fpDurum.yuklendi = false;
  fpDurum.sonIslemMs = null;
  fpDurum.sonRestId = null;
  fpDurum.wsIdler.clear();

  const model = fpModelAl(parite, zd);
  fpDoldur(kusak, kaynak, parite, zd, false);

  if (!kaynak.WebSocket) {
    if (!kaynak.fetch) fpDurumYaz("Bağlantı yok");
    return;
  }

  try {
    const akis = fpAggAkis(parite, {
      islem: fpGuvenli((isl) => {
        if (kusak !== fpDurum.kusak) return;
        fpIslemKat(model, zdSn, isl, "ws");
        fpCizimIstek();
      }),
      durum: fpGuvenli((d) => {
        if (kusak !== fpDurum.kusak) return;
        if (d === "baglandi") {
          const yeniden = fpDurum.oncedenBagli;
          fpDurum.bagli = true;
          fpDurum.oncedenBagli = true;
          if (yeniden) {
            fpDoldur(kusak, kaynak, parite, zd, true);
          } else if (!fpDurum.dolduruluyor) {
            fpDurumYaz(fpDurum.yuklendi ? "Canlı · son 6 saat yüklendi" : "Canlı · bağlı");
          }
        } else if (d === "koptu") {
          fpDurum.bagli = false;
          if (!fpDurum.dolduruluyor) fpDurumYaz("Bağlantı yok");
        }
      }),
    }, { WebSocket: kaynak.WebSocket });

    if (kusak !== fpDurum.kusak) fpGuvenli(() => akis?.kapat())();
    else fpDurum.akis = akis;
  } catch {
    fpDurumYaz("Bağlantı yok");
  }
}

// ─── Grafik katmanı (LWC primitive) ───────────────────────────────────────────
function fpMumGenisligi() {
  if (typeof durum === "undefined" || !durum.mumlar || typeof gorunenDizi !== "function" || typeof diziX !== "function") return 0;
  const r = gorunenDizi();
  if (r && isFinite(r.from) && isFinite(r.to)) {
    const bas = Math.max(0, Math.ceil(r.from));
    const bit = Math.min(durum.i, Math.floor(r.to));
    if (bit > bas) {
      const xa = diziX(bas);
      const xb = diziX(bas + 1);
      if (xa != null && xb != null) return Math.abs(xb - xa);
    }
    if (bas >= 1) {
      const xa = diziX(bas - 1);
      const xb = diziX(bas);
      if (xa != null && xb != null) return Math.abs(xb - xa);
    }
  }
  if (typeof grafik !== "undefined" && grafik.timeScale) {
    const opts = grafik.timeScale().options();
    if (opts && Number.isFinite(opts.barSpacing)) return opts.barSpacing;
  }
  return 0;
}

function fpGorunenFiyatAraligi(yukseklik) {
  if (typeof mumSerisi === "undefined" || !yukseklik) return 0;
  const ust = mumSerisi.coordinateToPrice(0);
  const alt = mumSerisi.coordinateToPrice(yukseklik);
  if (Number.isFinite(ust) && Number.isFinite(alt) && ust > alt) return ust - alt;
  return 0;
}

function fpGostergeCiz(ctx, boyut) {
  if (typeof durum === "undefined" || !durum.mumlar || fpDurum.bozuk || typeof gosterge === "undefined" || !gosterge.acik(FP_KIMLIK)) {
    fpDurum.sonCizim = { cizildi: false, cizilenMumlar: [], mumGenisligi: 0, adim: null, satirSayisi: 0 };
    return;
  }

  const mumG = fpMumGenisligi();
  fpDurum.mumGenisligi = mumG;
  const oncekiYakin = fpDurum.yakinYeterli;
  const yakin = mumG >= FP_MIN_GENISLIK;
  fpDurum.yakinYeterli = yakin;
  if (oncekiYakin !== yakin) fpBilgiYaz();

  if (!yakin) {
    fpDurum.sonCizim = { cizildi: false, cizilenMumlar: [], mumGenisligi: mumG, adim: null, satirSayisi: 0 };
    return;
  }

  const model = fpModeller.get(fpAnahtar(durum.parite, durum.zd));
  if (!model || !model.mumlar.size) {
    fpDurum.sonCizim = { cizildi: false, cizilenMumlar: [], mumGenisligi: mumG, adim: null, satirSayisi: 0 };
    return;
  }

  const r = gorunenDizi();
  if (!r || !isFinite(r.from) || !isFinite(r.to)) return;
  const bas = Math.max(0, Math.floor(r.from));
  const bit = Math.min(durum.i, Math.ceil(r.to));
  if (bas > bit) return;

  const secim = fpAdimSecim();
  const istenen = secim === "oto" ? fpOtomatikAdim(fpGorunenFiyatAraligi(boyut.height)) : secim;
  // Model taban adımda tutulur; daha ince bir adım boş satırlar üretirdi: taban adımın katına yuvarlanır.
  const adim = fpYuvarla(Math.max(1, Math.round(istenen / model.adim)) * model.adim);
  const rk = renkler();
  const zdSn = ZD[durum.zd];
  const saatSiniri = durum.replay && typeof replaySaati === "function" ? replaySaati() : Infinity;
  const kutuG = Math.max(FP_MIN_GENISLIK - 4, Math.floor(mumG * 0.88));
  const cizilenMumlar = [];
  let toplamSatir = 0;

  ctx.textBaseline = "middle";
  for (let j = bas; j <= bit; j++) {
    const m = durum.mumlar[j];
    if (!m) continue;
    // Replay açıkken yalnız replay saatinden önce kapanmış mumlar çizilir (gelecek gizli).
    if (durum.replay && m[0] + zdSn > saatSiniri) continue;

    const veri = fpMum(model, m[0], adim);
    if (!veri || !veri.satirlar.length) continue;

    const cx = diziX(j);
    if (cx == null || cx + kutuG / 2 < 0 || cx - kutuG / 2 > boyut.width) continue;
    const solX = Math.round(cx - kutuG / 2);

    // Mod açıkken modeli olan mumlarda alttaki mumu soluklaştır/ört:
    const yHigh = mumSerisi.priceToCoordinate(m[2]);
    const yLow = mumSerisi.priceToCoordinate(m[3]);
    if (yHigh != null && yLow != null) {
      const govdeUst = Math.round(Math.min(yHigh, yLow));
      const govdeAlt = Math.round(Math.max(yHigh, yLow));
      ctx.fillStyle = masaRgba(rk.zemin, 0.82);
      ctx.fillRect(solX, govdeUst, kutuG, Math.max(1, govdeAlt - govdeUst));
      // Mumun yönünü sol kenarda ince bir çizgiyle bırak.
      const yOpen = mumSerisi.priceToCoordinate(m[1]);
      const yClose = mumSerisi.priceToCoordinate(m[4]);
      if (yOpen != null && yClose != null) {
        const y1 = Math.round(Math.min(yOpen, yClose));
        const y2 = Math.round(Math.max(yOpen, yClose));
        ctx.fillStyle = masaRgba(m[4] >= m[1] ? rk.yukari : rk.asagi, 0.45);
        ctx.fillRect(solX, y1, 2, Math.max(2, y2 - y1));
      }
    }

    let enAltKovaY = yLow != null ? yLow : 0;
    const yaziBoy = Math.max(9, Math.min(11, Math.floor(kutuG / 7)));
    ctx.font = `500 ${yaziBoy}px ${YAZI_TIPI}`;

    for (const s of veri.satirlar) {
      const yUst = mumSerisi.priceToCoordinate(s.fiyat + veri.adim);
      const yAlt = mumSerisi.priceToCoordinate(s.fiyat);
      if (yUst == null || yAlt == null) continue;
      if (yAlt > enAltKovaY) enAltKovaY = yAlt;
      if (yUst > boyut.height || yAlt < 0) continue;

      const ry = Math.round(yUst);
      const rh = Math.max(2, Math.round(yAlt) - ry);

      ctx.fillStyle = masaRgba(rk.zemin, 0.9);
      ctx.fillRect(solX, ry, kutuG, rh);

      if (s.dengesizlik === "alis") {
        ctx.fillStyle = masaRgba(rk.kazanc, 0.24);
        ctx.fillRect(solX, ry, kutuG, rh);
      } else if (s.dengesizlik === "satis") {
        ctx.fillStyle = masaRgba(rk.zarar, 0.24);
        ctx.fillRect(solX, ry, kutuG, rh);
      }

      if (rh >= 3) {
        ctx.strokeStyle = masaRgba(rk.cizgi, 0.7);
        ctx.lineWidth = 1;
        ctx.strokeRect(solX + 0.5, ry + 0.5, kutuG - 1, rh - 1);
      }

      if (s.poc) {
        ctx.strokeStyle = rk.uyari;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(solX + 0.75, ry + 0.75, kutuG - 1.5, Math.max(1, rh - 1.5));
      }

      if (rh >= 10) {
        const satisYazi = fpSayiBicimle(s.satis);
        const alisYazi = fpSayiBicimle(s.alis);
        const ortaY = ry + rh / 2;
        ctx.save();
        ctx.beginPath();
        ctx.rect(solX + 2, ry, kutuG - 4, rh);
        ctx.clip();
        ctx.textAlign = "center";
        ctx.fillStyle = masaRgba(rk.yazi, 0.85);
        ctx.fillText("×", cx, ortaY);
        ctx.textAlign = "right";
        ctx.fillStyle = s.dengesizlik === "satis" ? rk.zarar : rk.anaYazi;
        ctx.fillText(satisYazi, cx - 5, ortaY);
        ctx.textAlign = "left";
        ctx.fillStyle = s.dengesizlik === "alis" ? rk.kazanc : rk.anaYazi;
        ctx.fillText(alisYazi, cx + 5, ortaY);
        ctx.restore();
      }
      toplamSatir++;
    }

    // Mumun altında delta
    const deltaY = Math.min(boyut.height - 16, Math.round(enAltKovaY) + 3);
    if (deltaY >= 0 && deltaY + 14 <= boyut.height) {
      ctx.fillStyle = masaRgba(rk.panel, 0.92);
      ctx.fillRect(solX, deltaY, kutuG, 14);
      ctx.strokeStyle = masaRgba(rk.cizgi, 0.9);
      ctx.lineWidth = 1;
      ctx.strokeRect(solX + 0.5, deltaY + 0.5, kutuG - 1, 13);
      ctx.font = `600 10px ${YAZI_TIPI}`;
      ctx.textAlign = "center";
      ctx.fillStyle = veri.delta > 0 ? rk.kazanc : veri.delta < 0 ? rk.zarar : rk.yazi;
      ctx.fillText(fpDeltaBicimle(veri.delta), cx, deltaY + 7);
    }

    cizilenMumlar.push(m[0]);
  }

  fpDurum.sonCizim = {
    cizildi: cizilenMumlar.length > 0,
    cizilenMumlar,
    mumGenisligi: mumG,
    adim,
    satirSayisi: toplamSatir,
  };
}

const fpKatmani = {
  guncelle: () => {},
  attached({ requestUpdate }) { this.guncelle = requestUpdate; },
  detached() {},
  updateAllViews() {},
  paneViews() {
    return [{
      zOrder: () => "normal",
      renderer: () => ({
        draw(hedef) {
          hedef.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
            ctx.save();
            try {
              fpGostergeCiz(ctx, mediaSize);
            } catch (e) {
              fpDurum.bozuk = true;
              hataBildir(FP_KIMLIK, e);
            }
            ctx.restore();
          });
        },
      }),
    }];
  },
};

if (typeof mumSerisi !== "undefined" && mumSerisi && typeof mumSerisi.attachPrimitive === "function") {
  mumSerisi.attachPrimitive(fpKatmani);
}

// ─── Menü ve gösterge kaydı ──────────────────────────────────────────────────
function fpBilgiYaz() {
  if (typeof document === "undefined") return;
  const durumEl = document.querySelector("#fp-durum");
  if (durumEl) {
    const metin = typeof gosterge !== "undefined" && gosterge.acik(FP_KIMLIK) ? fpDurum.durumMetni : "Kapalı";
    if (durumEl.textContent !== metin) durumEl.textContent = metin;
  }
  const yakinEl = document.querySelector("#fp-yakinlastir");
  if (yakinEl) {
    const goster = typeof gosterge !== "undefined" && gosterge.acik(FP_KIMLIK) && !fpDurum.yakinYeterli;
    yakinEl.hidden = !goster;
  }
}

function fpMenuYaz() {
  if (typeof document === "undefined") return;
  const adimEl = document.querySelector("#fp-adim");
  if (adimEl) adimEl.value = String(fpAdimSecim());
  if (typeof gosterge !== "undefined" && gosterge.acik(FP_KIMLIK)) {
    const mumG = fpMumGenisligi();
    fpDurum.mumGenisligi = mumG;
    fpDurum.yakinYeterli = mumG >= FP_MIN_GENISLIK;
  }
  fpBilgiYaz();
}

function fpKur() {
  fpDurum.bozuk = false;
  fpBaglantiKur();
  fpMenuYaz();
  fpKatmani.guncelle();
}

if (typeof gosterge !== "undefined" && gosterge && typeof gosterge.ekle === "function") {
  gosterge.ekle({
    kimlik: FP_KIMLIK,
    ad: "Footprint",
    sira: FP_SIRA,
    varsayilanAcik: false,
    kur: fpKur,
    pencere() { fpKatmani.guncelle(); },
    mum() { fpKatmani.guncelle(); },
    sonMum() { fpKatmani.guncelle(); },
    tema() { fpKatmani.guncelle(); },
    menu(kap) {
      const secenekler = [
        '<option value="oto">Otomatik</option>',
        ...FP_ELLE_ADIMLAR.map((a) => `<option value="${a}">${a} USD</option>`),
      ].join("");
      kap.innerHTML = `<div class="gosterge-bas">
          ${gosterge.anahtar(FP_KIMLIK, "var(--m-uyari)", "Footprint")}
          <span id="fp-durum" class="gosterge-not">Kapalı</span>
        </div>
        <div class="gosterge-bas" style="margin-top:8px">
          <label for="fp-adim" class="ikincil">Kova adımı</label>
          <select id="fp-adim" class="girdi kucuk">${secenekler}</select>
        </div>
        <p id="fp-yakinlastir" class="gosterge-not" hidden>Yakınlaştır (mum ≥ 40 px)</p>`;
      dinle(kap.querySelector("#fp-adim"), "change", (e) => {
        const ham = e.target.value;
        ayar.footprintAdim = ham === "oto" ? "oto" : Number(ham);
        ayarKaydet();
        fpKatmani.guncelle();
      }, FP_KIMLIK);
    },
    menuYaz: fpMenuYaz,
  });
}

modulHazir("footprint");
