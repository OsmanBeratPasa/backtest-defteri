"use strict";

// Footprint göstergesi (Tur 11, parça 11b). js/gosterge/cekirdek.js'ten sonra yüklenir.
// Canlıda aggTrade WebSocket + açılışta/yeniden bağlanmada REST aggTrades (şimdiden geriye, en çok son 6 saat,
// 400 istek) ile mum başına fiyat kovalarındaki alış/satış hacmini hesaplar ve yeterince yakınlaşınca (mum ≥ 64 px)
// mumun gövde alanında footprint hücrelerini (satış × alış, çapraz dengesizlik, POC, altta delta, kısmi etiketi) çizer.
// İşlemler aggTrade kimliğiyle (a) model başına tekilleştirilir: hiçbir işlem iki kez sayılmaz.
//
// Görünüm (Tur 14; TradingView, LuxAlgo ve ATAS'taki yaygın düzenden esinlenildi, kod ya da görsel alınmadı): solda ince mum,
// sağında hücreler. Satış × Alış'ta satış çubuğu ortadan sola, alış sağa uzar (mumun en büyük tarafına oranlı); Delta'da
// zemin deltanın işareti ve büyüklüğüyle, Hacim'de soldan hacim çubuğu. Sayılar sığmazsa hiç yazılmaz (kırpılmış sayı yok).
// POC vurgu çerçevesi, değer alanı (%70) sağ kenarda çizgi, dengesizlik kenar işareti (art arda 3+ ise kalın), altta delta
// ve toplam hacim kutusu.
//
// Kurallar:
// - Yalnız 64 px ve üstü mum genişliğinde çizilir; küçükse hiçbir şey çizmez, grafikteki satırda ipucu gösterir.
// - Replay'de yalnız replay saatinden önce kapanmış mumlar çizilir (gelecek gizli); replay için veri çekilmez.
// - Ayarlar: ayar.gosterge["footprint"] (varsayılan kapalı), ayar.footprintAdim ("oto" | 1 | 5 | 10 | 25 | 50 | 100) ve
//   ayar.footprintStil ("satisAlis" | "delta" | "hacim").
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
const FP_MIN_GENISLIK = 64;      // bundan dar mumda footprint çizilmez (normal mum kalır); 40 px'te sayılar sıkışıyordu
const FP_ACILIS_GENISLIK = 120; // açılınca kendiliğinden yakınlaşmada hedef mum genişliği (px): satış × alış rahat okunur
const FP_YAZI_EN_AZ_SATIR = 12; // satır bundan alçaksa sayı yazılmaz, yalnız profil çubukları
const FP_SATIR_HEDEF_PX = 18;   // otomatik fiyat adımında hedef satır yüksekliği
const FP_DEGER_ALANI = 0.7;     // değer alanı: POC'tan dışa doğru toplam hacmin %70'i
const FP_YIGIN = 3;             // art arda bu kadar dengesiz satır "yığılmış" sayılır (kalın kenar)
const FP_STILLER = { satisAlis: "Satış × Alış", delta: "Delta", hacim: "Hacim" };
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

// Kısa biçim: binler "k", milyonlar "M" (12,3k); küçük sayılar fpSayiBicimle ile.
function fpKisaBicimle(v) {
  if (!Number.isFinite(v)) return "0";
  const m = Math.abs(v);
  if (m >= 1e6) return FP_TEK_BICIM.format(v / 1e6) + "M";
  if (m >= 1e4) return FP_TAM_BICIM.format(v / 1e3) + "k";
  if (m >= 1e3) return FP_TEK_BICIM.format(v / 1e3) + "k";
  return fpSayiBicimle(v);
}

// Hücrede yazılacaklar: Satış × Alış'ta iki sayı, öbürlerinde tek sayı (sol).
function fpHucreYazisi(s, stil) {
  if (stil === "delta") return { sol: fpDeltaBicimle(s.delta), sag: "" };
  if (stil === "hacim") return { sol: fpKisaBicimle(s.toplam), sag: "" };
  return { sol: fpKisaBicimle(s.satis), sag: fpKisaBicimle(s.alis) };
}

// Değer alanı: POC'tan başlayıp her adımda komşu iki satırdan hacmi büyük olanı ekleyerek toplamın oran'ına ulaşana kadar
// genişler. Satır indeksleri { alt, ust } (fiyata göre artan sırada).
function fpDegerAlani(satirlar, oran) {
  const n = satirlar.length;
  if (!n) return { alt: 0, ust: -1 };
  let poc = 0;
  for (let i = 1; i < n; i++) if (satirlar[i].toplam > satirlar[poc].toplam) poc = i;
  const toplam = satirlar.reduce((t, s) => t + s.toplam, 0);
  let alt = poc, ust = poc, top = satirlar[poc].toplam;
  while (top < toplam * oran && (alt > 0 || ust < n - 1)) {
    const asagi = alt > 0 ? satirlar[alt - 1].toplam : -1;
    const yukari = ust < n - 1 ? satirlar[ust + 1].toplam : -1;
    if (yukari >= asagi) top += satirlar[++ust].toplam; else top += satirlar[--alt].toplam;
  }
  return { alt, ust };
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

// yukseklik verilirse satırlar ~FP_SATIR_HEDEF_PX yüksekliğinde olacak şekilde; verilmezse görünen aralığın 1/40'ı.
function fpOtomatikAdim(fiyatAraligi, yukseklik) {
  if (!Number.isFinite(fiyatAraligi) || fiyatAraligi <= 0) return 10;
  const satirSayisi = Number.isFinite(yukseklik) && yukseklik > 0 ? Math.max(8, Math.floor(yukseklik / FP_SATIR_HEDEF_PX)) : 40;
  const hedef = fiyatAraligi / satirSayisi;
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

// Model: mumlar (mum açılışı sn → fiyat kovası → { alis, satis }), surumler (mum → her eklemede artan sayaç;
// fpMum önbelleğinin anahtarı), araliklar (modele eklenmiş aggTrade kimliklerinin (a) sıralı, birleşik aralıkları:
// { lo, hi, Tlo, Thi }; aynı işlem hangi yoldan gelirse gelsin iki kez sayılmaz, kapsam/kısmi hesabı da bunlardan),
// canli (son aralık şu an WebSocket'ten besleniyor mu; durum yöneticisi yazar).
function fpModelOlustur(adim = 10, enCokMum = FP_EN_COK_MUM, zdSn = null) {
  return {
    adim: Number.isFinite(adim) && adim > 0 ? adim : 10,
    enCokMum: Number.isInteger(enCokMum) && enCokMum > 0 ? enCokMum : FP_EN_COK_MUM,
    zdSn: Number.isFinite(zdSn) && zdSn > 0 ? zdSn : null,
    mumlar: new Map(),
    surumler: new Map(),
    onbellek: new Map(),
    araliklar: [],
    canli: false,
  };
}

// a'yı içeren ya da a'dan küçük en büyük lo'lu aralığın indeksi (yoksa -1).
function fpAralikBul(araliklar, a) {
  let alt = 0;
  let ust = araliklar.length - 1;
  let sonuc = -1;
  while (alt <= ust) {
    const orta = (alt + ust) >> 1;
    if (araliklar[orta].lo <= a) {
      sonuc = orta;
      alt = orta + 1;
    } else {
      ust = orta - 1;
    }
  }
  return sonuc;
}

// a kimliği modelde varsa onu içeren aralık, yoksa null.
function fpIdBilinen(model, a) {
  if (!model || !model.araliklar || !Number.isFinite(a)) return null;
  const i = fpAralikBul(model.araliklar, a);
  return i >= 0 && a <= model.araliklar[i].hi ? model.araliklar[i] : null;
}

// a kimliğini kaydeder; daha önce eklenmişse false (işlem atılır).
function fpIdKaydet(model, a, T) {
  const ar = model.araliklar;
  const son = ar[ar.length - 1];
  if (son && a === son.hi + 1) { // akışın olağan yolu: sondaki aralık bir uzar
    son.hi = a;
    if (T > son.Thi) son.Thi = T;
    if (T < son.Tlo) son.Tlo = T;
    return true;
  }
  const i = fpAralikBul(ar, a);
  const once = i >= 0 ? ar[i] : null;
  if (once && a <= once.hi) return false;
  const sonra = i + 1 < ar.length ? ar[i + 1] : null;
  const onceye = once && once.hi + 1 === a;
  const sonraya = sonra && sonra.lo - 1 === a;
  if (onceye && sonraya) {
    once.hi = sonra.hi;
    once.Tlo = Math.min(once.Tlo, sonra.Tlo, T);
    once.Thi = Math.max(once.Thi, sonra.Thi, T);
    ar.splice(i + 1, 1);
  } else if (onceye) {
    once.hi = a;
    once.Tlo = Math.min(once.Tlo, T);
    once.Thi = Math.max(once.Thi, T);
  } else if (sonraya) {
    sonra.lo = a;
    sonra.Tlo = Math.min(sonra.Tlo, T);
    sonra.Thi = Math.max(sonra.Thi, T);
  } else {
    ar.splice(i + 1, 0, { lo: a, hi: a, Tlo: T, Thi: T });
  }
  return true;
}

// Mum kısmi mi: başından sonuna kesintisiz kimlik aralığı yoksa kısmidir. Tam sayılmak için bir aralık mumun
// açılışından ÖNCEKİ bir işlemi içermeli (Tlo < açılış) ve mumun kapanışından sonraki bir işleme uzanmalı
// (Thi ≥ kapanış) ya da en yeni aralık olup akıştan canlı beslenmeli (açık mum). Zaman dilimi bilinmiyorsa false.
function fpKismiMi(model, t) {
  if (!model || !model.zdSn || !model.araliklar) return false;
  const basMs = t * 1000;
  const sonMs = (t + model.zdSn) * 1000;
  const ar = model.araliklar;
  for (let k = 0; k < ar.length; k++) {
    const I = ar[k];
    if (I.Tlo < basMs && (I.Thi >= sonMs || (k === ar.length - 1 && model.canli))) return false;
  }
  return true;
}

function fpTabanAdimi(fiyat) {
  if (!Number.isFinite(fiyat) || fiyat <= 0) return 0.5;
  if (fiyat >= 5000) return 0.5;
  if (fiyat >= 500) return 0.25;
  if (fiyat >= 20) return 0.05;
  return 0.01;
}

// islem: { a?, p, q, T, m }
// Binance aggTrade kuralı: m === true ise alıcı piyasa yapıcı = SATIŞ agresörü; m === false ise ALIŞ agresörü.
// a (aggTrade kimliği) varsa tekilleştirilir: modele bir kez girmiş kimlik (WS, REST, yeniden açma, zaman dilimi ya da
// parite değişip geri dönme fark etmez) ikinci kez eklenmez, null döner.
function fpEkle(model, islem, zdSn) {
  if (!model || !model.mumlar || !islem || !Number.isFinite(zdSn) || zdSn <= 0) return null;
  const p = Number(islem.p);
  const q = Number(islem.q);
  const T = Number(islem.T);
  if (!Number.isFinite(p) || p <= 0 || !Number.isFinite(q) || q <= 0 || !Number.isFinite(T)) return null;
  if (typeof islem.m !== "boolean") return null;
  const a = islem.a == null ? null : Number(islem.a);

  const mumT = typeof zdKova === "function" ? zdKova(Math.floor(T / 1000), zdSn) : Math.floor(Math.floor(T / 1000) / zdSn) * zdSn;
  const kova = fpKova(p, model.adim);
  if (!Number.isFinite(kova)) return null;
  // Kimlik, 500 mum sınırı yüzünden atılsa da kaydedilir: aralıklar kesintisiz kalır (o işlem hiçbir zaman sayılmaz).
  if (Number.isFinite(a) && model.araliklar && !fpIdKaydet(model, a, T)) return null;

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
      if (model.surumler) model.surumler.delete(enEski);
      if (model.onbellek) model.onbellek.delete(enEski);
    }
    kovalar = new Map();
    model.mumlar.set(mumT, kovalar);
  }
  if (model.surumler) model.surumler.set(mumT, (model.surumler.get(mumT) || 0) + 1);

  let kayit = kovalar.get(kova);
  if (!kayit) {
    kayit = { alis: 0, satis: 0 };
    kovalar.set(kova, kayit);
  }
  if (islem.m) kayit.satis += q;
  else kayit.alis += q;
  return mumT;
}

// Dengesizlik (çapraz, yaygın footprint tanımı): fiyatı artan sırada kova i için
//   alış dengesizliği:  alış[i]  ≥ 3 × satış[i − 1]  (bir alt kovanın satışı)
//   satış dengesizliği: satış[i] ≥ 3 × alış[i + 1]   (bir üst kovanın alışı)
// Komşu kova yoksa ya da boşsa karşı taraf 0 sayılır. Gürültüyü elemek için baskın taraf en az hacim eşiğini
// geçmeli: mumdaki kova toplam hacimlerinin medyanının yarısı (ve 0'dan büyük). Bir kova iki yönde birden
// dengesiz olabilir ("ikisi").
//
// Sonuç (mum t, adım, mumun sürümü) anahtarıyla önbellekte tutulur: işlem eklenmedikçe her karede yeniden
// toplanmaz/sıralanmaz. kismi her çağrıda yeniden hesaplanır (başka mumların işlemleri de kapsamı değiştirir).
function fpMum(model, t, hedefAdim) {
  if (!model || !model.mumlar) return null;
  const ham = model.mumlar.get(t);
  if (!ham || !ham.size) return null;
  const adim = Number.isFinite(hedefAdim) && hedefAdim > 0 ? hedefAdim : model.adim;
  const surum = model.surumler ? (model.surumler.get(t) || 0) : 0;
  const ob = model.onbellek ? model.onbellek.get(t) : null;
  if (ob && ob.adim === adim && ob.surum === surum) {
    ob.sonuc.kismi = fpKismiMi(model, t);
    return ob.sonuc;
  }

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
    return {
      fiyat,
      alis,
      satis,
      toplam,
      delta: alis - satis,
      poc: false,
      alisDengesiz: false,
      satisDengesiz: false,
      dengesizlik: null,
    };
  });

  if (pocIndeks >= 0) satirlar[pocIndeks].poc = true;

  const toplamlar = satirlar.map((s) => s.toplam).sort((x, y) => x - y);
  const n = toplamlar.length;
  const medyan = n % 2 ? toplamlar[(n - 1) / 2] : (toplamlar[n / 2 - 1] + toplamlar[n / 2]) / 2;
  const enAzHacim = Math.max(medyan / 2, 1e-12);
  const kat = FP_DENGESIZLIK_KATI * (1 - 1e-9);
  for (let i = 0; i < n; i++) {
    const s = satirlar[i];
    const alt = i > 0 && fpYuvarla(satirlar[i - 1].fiyat + adim) === s.fiyat ? satirlar[i - 1] : null;
    const ust = i + 1 < n && fpYuvarla(s.fiyat + adim) === satirlar[i + 1].fiyat ? satirlar[i + 1] : null;
    s.alisDengesiz = s.alis >= enAzHacim && s.alis >= (alt ? alt.satis : 0) * kat;
    s.satisDengesiz = s.satis >= enAzHacim && s.satis >= (ust ? ust.alis : 0) * kat;
    s.dengesizlik = s.alisDengesiz && s.satisDengesiz ? "ikisi" : s.alisDengesiz ? "alis" : s.satisDengesiz ? "satis" : null;
  }

  const sonuc = {
    t,
    adim,
    satirlar,
    toplamAlis,
    toplamSatis,
    toplamHacim: toplamAlis + toplamSatis,
    delta: toplamAlis - toplamSatis,
    poc,
    pocHacim: pocHacim >= 0 ? pocHacim : 0,
    kismi: fpKismiMi(model, t),
  };
  if (model.onbellek) model.onbellek.set(t, { adim, surum, sonuc });
  return sonuc;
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

  // secenek.fromId verilirse ileri sayfalama (boşluk doldurma, secenek.bitisId'ye kadar); yoksa şimdiden geriye.
  const ileri = Number.isFinite(secenek.fromId) && secenek.fromId >= 0;
  const bitisId = Number.isFinite(secenek.bitisId) ? Math.trunc(secenek.bitisId) : Infinity;

  const bit = Math.trunc(bitisMs);
  const bas = Math.max(Math.trunc(baslangicMs), bit - enCokSaatMs);
  if (!ileri && bas > bit) {
    return { islemler: [], islemSayisi: 0, istekSayisi: 0, siniraUlasti: false, tamamlandi: true, enEskiMs: null, baslangicMs: bas, bitisMs: bit };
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
  let tamamlandi = false;
  let ucIndeks = 0;
  let enEskiMs = null;
  const topla = secenek.toplama !== false;
  const S = encodeURIComponent(sembol);
  const ver = (islem) => {
    if (topla) islemler.push(islem);
    islemSayisi++;
    if (enEskiMs == null || islem.T < enEskiMs) enEskiMs = islem.T;
    if (typeof secenek.islem === "function") secenek.islem(islem);
  };

  if (ileri) {
    // İleri sayfalama (boşluk doldurma): fromId'den bitisId'ye (dahil) ya da en yeni işleme kadar.
    let from = Math.trunc(secenek.fromId);
    for (let sayfa = 0; sayfa < enCokIstek; sayfa++) {
      if (from > bitisId) { tamamlandi = true; break; }
      if (iptalMi()) break;
      if (sayfa > 0 && istekAraligiMs > 0) {
        await fpBekle(istekAraligiMs, secenek);
        if (iptalMi()) break;
      }
      const adet = Math.max(1, Math.min(FP_LIMIT, bitisId - from + 1));
      istekSayisi++;
      const sonuc = await fpSayfaGetir(`/api/v3/aggTrades?symbol=${S}&fromId=${from}&limit=${adet}`, ucIndeks);
      ucIndeks = sonuc.ucIndeks;
      const veri = sonuc.veri;
      let enBuyukA = -Infinity;
      for (const ham of veri) {
        const islem = fpAggSatirCoz(ham);
        if (!islem || islem.a == null || islem.a < from || islem.a > bitisId) continue;
        ver(islem);
        if (islem.a > enBuyukA) enBuyukA = islem.a;
      }
      if (!Number.isFinite(enBuyukA) || veri.length < adet || enBuyukA >= bitisId) { tamamlandi = true; break; }
      from = enBuyukA + 1;
      if (sayfa === enCokIstek - 1) siniraUlasti = true;
    }
    return { islemler, islemSayisi, istekSayisi, siniraUlasti, tamamlandi, enEskiMs, baslangicMs: bas, bitisMs: bit };
  }

  // Geriye sayfalama: önce en yeni 1000 işlem (parametresiz istek, Binance'in "en son işlemler" cevabı), sonra
  // fromId ile hep daha eski 1000'lik dilimler; bas'tan önceki bir işleme ulaşınca durur. Sınır dolarsa eksik kalan
  // en eski kısımdır (en yeni saatler hep doludur). secenek.bilinen(a) → { lo, Tlo } | null: modelde zaten olan
  // kimlik aralıkları atlanır (yeniden açmada aynı saatler yeniden indirilmez).
  let ust = null; // istenecek en büyük kimlik (dahil); null = en yeni sayfa
  dongu: for (let sayfa = 0; sayfa < enCokIstek; sayfa++) {
    if (iptalMi()) break;
    if (sayfa > 0 && istekAraligiMs > 0) {
      await fpBekle(istekAraligiMs, secenek);
      if (iptalMi()) break;
    }
    let yol;
    if (ust == null) {
      yol = `/api/v3/aggTrades?symbol=${S}&limit=${FP_LIMIT}`;
    } else {
      const alt = Math.max(0, ust - FP_LIMIT + 1);
      yol = `/api/v3/aggTrades?symbol=${S}&fromId=${alt}&limit=${ust - alt + 1}`;
    }
    istekSayisi++;
    const sonuc = await fpSayfaGetir(yol, ucIndeks);
    ucIndeks = sonuc.ucIndeks;
    const veri = sonuc.veri;
    if (!veri.length) { tamamlandi = true; break; }

    let enKucukA = Infinity;
    let enKucukT = Infinity;
    for (const ham of veri) {
      const islem = fpAggSatirCoz(ham);
      if (!islem) continue;
      if (ust != null && (islem.a == null || islem.a > ust)) continue;
      ver(islem);
      if (islem.a != null && islem.a < enKucukA) enKucukA = islem.a;
      if (islem.T < enKucukT) enKucukT = islem.T;
    }
    if (enKucukT < bas) { tamamlandi = true; break; }
    if (!Number.isFinite(enKucukA) || enKucukA <= 0 || (ust == null && veri.length < FP_LIMIT)) { tamamlandi = true; break; }

    let sonraki = enKucukA - 1;
    while (typeof secenek.bilinen === "function") {
      const b = secenek.bilinen(sonraki);
      if (!b) break;
      if (b.Tlo < bas || b.lo <= 0) { tamamlandi = true; break dongu; }
      sonraki = b.lo - 1;
    }
    if (sayfa === enCokIstek - 1) {
      siniraUlasti = true;
      break;
    }
    ust = sonraki;
  }

  return { islemler, islemSayisi, istekSayisi, siniraUlasti, tamamlandi, enEskiMs, baslangicMs: bas, bitisMs: bit };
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
const fpModeller = new Map(); // "${parite}_${zd}" -> model (kapatıp açınca, zaman dilimi/parite dönünce aynı model)
const fpDurum = {
  kusak: 1, // 0 değil: dolduruluyor = 0 "doldurma yok" demektir
  anahtar: null,
  akis: null,
  bagli: false,
  oncedenBagli: false,
  dolduruluyor: 0,
  doldurCtrl: null,
  yuklendi: false,
  // WS (yeniden) bağlandı: ilk mesajdan sonra REST'in son kimliğiyle akışın ilk kimliği arasındaki boşluk doldurulur.
  boslukBak: false,
  // Son geriye doldurmanın özeti: { basMs, gecmisYok, siniraUlasti, tamamlandi, enEskiMs, istekSayisi }.
  sonDoldurma: null,
  durumMetni: "Kapalı",
  mumGenisligi: 0,
  yakinYeterli: true,
  bozuk: false,
  sonCizim: { cizildi: false, cizilenMumlar: [], kismiMumlar: [], mumGenisligi: 0, adim: null, satirSayisi: 0 },
  // 418/429 sonrası bu ana kadar (ms) REST'e hiç gidilmez; sayfa boyunca ortak (parite değişse de, yeniden bağlansa da).
  restYasakMs: 0,
};

function fpStilSecim() {
  return Object.hasOwn(FP_STILLER, ayar.footprintStil) ? ayar.footprintStil : "satisAlis";
}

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

function fpZdSn(zd) {
  return typeof ZD !== "undefined" && ZD[zd] ? ZD[zd] : 14400;
}

function fpModelAl(parite, zd) {
  const anahtar = fpAnahtar(parite, zd);
  let model = fpModeller.get(anahtar);
  if (!model) {
    const m = typeof durum !== "undefined" ? durum.mumlar : null;
    const ornekFiyat = m && typeof durum !== "undefined" && durum.i >= 0 && m[durum.i] ? m[durum.i][4] : 50000;
    model = fpModelOlustur(fpTabanAdimi(ornekFiyat), FP_EN_COK_MUM, typeof ZD !== "undefined" ? ZD[zd] : null);
    fpModeller.set(anahtar, model);
  }
  return model;
}

function fpKaynak() {
  if (typeof BINANCE_PARITELERI !== "undefined" && !BINANCE_PARITELERI.has(durum.parite)) return null; // forex: işlem akışı yok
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
  const eski = fpDurum.anahtar ? fpModeller.get(fpDurum.anahtar) : null;
  if (eski) eski.canli = false; // akış bitti: en yeni aralık artık canlı beslenmiyor (açık mum kısmi sayılır)
  const akis = fpDurum.akis;
  fpDurum.akis = null;
  fpDurum.anahtar = null;
  fpDurum.bagli = false;
  fpDurum.oncedenBagli = false;
  fpDurum.dolduruluyor = 0;
  fpDurum.boslukBak = false;
  if (akis) fpGuvenli(() => akis.kapat())();
}

// aggTrade'ler en çok kare başına bir yeniden çizim ister (kareBirlestir); çizim de yalnız işlem gelen mumu yeniden
// toplar (fpMum önbelleği).
const fpCizimIstek = typeof kareBirlestir === "function"
  ? kareBirlestir(FP_KIMLIK, () => fpKatmani.guncelle())
  : () => fpKatmani.guncelle();

// Tekilleştirme fpEkle'dedir (aggTrade kimliği, model başına): WS, REST, yeniden açma hepsi aynı kuraldan geçer.
function fpIslemKat(model, zdSn, islem) {
  if (!islem) return false;
  return fpEkle(model, islem, zdSn) != null;
}

// Geriye doldurmanın alt sınırı: görünen ilk mumdan, en çok son 6 saat; o zaman dilimindeki ilk TAM mumun açılışına
// yukarı hizalanır (yarım mum tam görünmesin). Pencerede hiç mum açılışı yoksa (1D) bitMs'ten büyük döner: geçmiş
// çekilmez, yalnız akış biriktirir (mumlar kısmi etiketli).
function fpDoldurmaBaslangici(zd, bitMs) {
  const zdMs = fpZdSn(zd) * 1000;
  let kaba = bitMs - FP_EN_COK_SAAT_MS;
  if (typeof gorunenDizi === "function" && typeof durum !== "undefined" && durum.mumlar) {
    const r = gorunenDizi();
    if (r && isFinite(r.from)) {
      const basIdx = Math.max(0, Math.min(durum.i, Math.ceil(r.from)));
      if (durum.mumlar[basIdx]) kaba = Math.max(kaba, Math.min(durum.mumlar[basIdx][0] * 1000, bitMs));
    }
  }
  return Math.ceil(kaba / zdMs) * zdMs;
}

function fpYasakIsle(e, simdiFn) {
  if (e && (e.durum === 418 || e.durum === 429)) {
    const sn = e.durum === 418
      ? Math.max(FP_418_EN_AZ_SN, Number(e.bekleSn) || 0)
      : (Number(e.bekleSn) > 0 ? Number(e.bekleSn) : FP_429_VARSAYILAN_SN);
    fpDurum.restYasakMs = Math.max(fpDurum.restYasakMs, Math.trunc(simdiFn()) + sn * 1000);
  }
}

function fpCanliMetin() {
  const d = fpDurum.sonDoldurma;
  if (d && d.gecmisYok) return fpDurum.bagli ? "Canlı · yalnız akış (kısmi)" : "Yalnız canlı akış (kısmi)";
  if (d && d.siniraUlasti) return "400 istek sınırı doldu · eski mumlar kısmi";
  if (!fpDurum.yuklendi) return fpDurum.bagli ? "Canlı · bağlı" : "Bağlantı yok";
  return fpDurum.bagli ? "Canlı · son 6 saat yüklendi" : "Son 6 saat yüklendi";
}

// Şimdiden geriye doldurma (açılış, yeniden açma, yeniden bağlanma): modelde olan kimlik aralıkları atlanır.
async function fpDoldur(kusak, kaynak, parite, zd, yenidenBaglandi) {
  if (!kaynak || !kaynak.fetch) return;
  if (fpDurum.dolduruluyor === kusak) return;
  const zdSn = fpZdSn(zd);

  const simdiFn = typeof kaynak.simdi === "function" ? kaynak.simdi : Date.now;
  const bitMs = Math.trunc(simdiFn());
  if (bitMs < fpDurum.restYasakMs) {
    fpDurumYaz(`Binance sınırı · ${Math.ceil((fpDurum.restYasakMs - bitMs) / 1000)} sn REST beklemede`);
    return;
  }
  const basMs = fpDoldurmaBaslangici(zd, bitMs);
  const model = fpModelAl(parite, zd);
  if (basMs > bitMs) {
    fpDurum.yuklendi = true;
    fpDurum.sonDoldurma = { basMs, gecmisYok: true, siniraUlasti: false, tamamlandi: true, enEskiMs: null, istekSayisi: 0 };
    fpDurumYaz(fpCanliMetin());
    return;
  }

  const ctrl = typeof AbortController === "function" ? new AbortController() : null;
  fpDurum.dolduruluyor = kusak;
  fpDurum.doldurCtrl = ctrl;
  fpDurumYaz(yenidenBaglandi ? "Yeniden dolduruluyor…" : "Son 6 saat yükleniyor…");

  let basarili = false;
  try {
    const sonuc = await fpAggTradesCek(parite, basMs, bitMs, {
      fetch: kaynak.fetch,
      simdi: simdiFn,
      sinyal: ctrl ? ctrl.signal : null,
      iptalMi: () => kusak !== fpDurum.kusak,
      toplama: false,
      bilinen: (a) => fpIdBilinen(model, a),
      islem: (isl) => {
        if (kusak !== fpDurum.kusak) return;
        // doldurma dakikalar sürebilir: gelen sayfalar karede bir çizilir (kareBirlestir)
        if (fpIslemKat(model, zdSn, isl)) fpCizimIstek();
      },
    });
    if (kusak === fpDurum.kusak) {
      basarili = true;
      fpDurum.yuklendi = true;
      fpDurum.sonDoldurma = {
        basMs,
        gecmisYok: false,
        siniraUlasti: sonuc.siniraUlasti,
        tamamlandi: sonuc.tamamlandi,
        enEskiMs: sonuc.enEskiMs,
        istekSayisi: sonuc.istekSayisi,
      };
      fpDurumYaz(fpCanliMetin());
      fpCizimIstek();
    }
  } catch (e) {
    fpYasakIsle(e, simdiFn);
    if (kusak === fpDurum.kusak && !e?.iptal) {
      fpDurumYaz(e && (e.durum === 418 || e.durum === 429) ? `Binance sınırı (HTTP ${e.durum}) · REST beklemede` : "Bağlantı yok");
    }
  } finally {
    if (fpDurum.dolduruluyor === kusak) {
      fpDurum.dolduruluyor = 0;
      fpDurum.doldurCtrl = null;
    }
  }
  if (basarili && fpDurum.boslukBak && model.canli) await fpBoslukDoldur(kusak, kaynak, parite, zd);
}

// REST ile akış arasındaki boşluk: en yeni (akışın) aralığıyla bir öncekinin arası fromId ile ileri doldurulur.
// WS açıldıktan sonra ilk mesajda (ya da o sırada süren doldurma bitince) bir kez çalışır.
async function fpBoslukDoldur(kusak, kaynak, parite, zd) {
  if (!kaynak || !kaynak.fetch || kusak !== fpDurum.kusak || fpDurum.dolduruluyor) return;
  const model = fpModeller.get(fpAnahtar(parite, zd));
  if (!model || !model.canli) return;
  fpDurum.boslukBak = false;
  const ar = model.araliklar;
  if (ar.length < 2) return;
  const son = ar[ar.length - 1];
  const onceki = ar[ar.length - 2];
  const simdiFn = typeof kaynak.simdi === "function" ? kaynak.simdi : Date.now;
  const simdi = Math.trunc(simdiFn());
  if (simdi < fpDurum.restYasakMs) return;
  if (onceki.Thi < simdi - FP_EN_COK_SAAT_MS) return; // 6 saatten eski boşluğu geriye doldurma kapatır
  const zdSn = fpZdSn(zd);

  const ctrl = typeof AbortController === "function" ? new AbortController() : null;
  fpDurum.dolduruluyor = kusak;
  fpDurum.doldurCtrl = ctrl;
  try {
    await fpAggTradesCek(parite, simdi - FP_EN_COK_SAAT_MS, simdi, {
      fetch: kaynak.fetch,
      simdi: simdiFn,
      sinyal: ctrl ? ctrl.signal : null,
      iptalMi: () => kusak !== fpDurum.kusak,
      toplama: false,
      fromId: onceki.hi + 1,
      bitisId: son.lo - 1,
      islem: (isl) => {
        if (kusak !== fpDurum.kusak) return;
        if (fpIslemKat(model, zdSn, isl)) fpCizimIstek();
      },
    });
  } catch (e) {
    fpYasakIsle(e, simdiFn);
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
    if (!fpDurum.dolduruluyor) fpDurumYaz(fpCanliMetin());
    return;
  }

  fpAkisKapat();
  const kusak = fpDurum.kusak;
  const parite = durum.parite;
  const zd = durum.zd;
  const zdSn = fpZdSn(zd);
  fpDurum.anahtar = anahtar;
  fpDurum.yuklendi = false;
  fpDurum.sonDoldurma = null;

  // Model aynı anahtarda korunur (önceden biriken işlemler); yeniden doldurma yalnız eksik kimlikleri ekler.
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
        model.canli = true;
        if (fpIslemKat(model, zdSn, isl)) fpCizimIstek();
        if (fpDurum.boslukBak && !fpDurum.dolduruluyor) fpBoslukDoldur(kusak, kaynak, parite, zd);
      }),
      durum: fpGuvenli((d) => {
        if (kusak !== fpDurum.kusak) return;
        if (d === "baglandi") {
          const yeniden = fpDurum.oncedenBagli;
          fpDurum.bagli = true;
          fpDurum.oncedenBagli = true;
          fpDurum.boslukBak = true;
          if (yeniden) {
            fpDoldur(kusak, kaynak, parite, zd, true);
          } else if (!fpDurum.dolduruluyor) {
            fpDurumYaz(fpCanliMetin());
          }
        } else if (d === "koptu") {
          fpDurum.bagli = false;
          model.canli = false;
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
    fpDurum.sonCizim = { cizildi: false, cizilenMumlar: [], kismiMumlar: [], mumGenisligi: 0, adim: null, satirSayisi: 0 };
    return;
  }

  const mumG = fpMumGenisligi();
  fpDurum.mumGenisligi = mumG;
  const oncekiYakin = fpDurum.yakinYeterli;
  const yakin = mumG >= FP_MIN_GENISLIK;
  fpDurum.yakinYeterli = yakin;
  if (oncekiYakin !== yakin) fpBilgiYaz();

  if (!yakin) {
    fpDurum.sonCizim = { cizildi: false, cizilenMumlar: [], kismiMumlar: [], mumGenisligi: mumG, adim: null, satirSayisi: 0 };
    return;
  }

  const model = fpModeller.get(fpAnahtar(durum.parite, durum.zd));
  if (!model || !model.mumlar.size) {
    fpDurum.sonCizim = { cizildi: false, cizilenMumlar: [], kismiMumlar: [], mumGenisligi: mumG, adim: null, satirSayisi: 0 };
    return;
  }

  const r = gorunenDizi();
  if (!r || !isFinite(r.from) || !isFinite(r.to)) return;
  const bas = Math.max(0, Math.floor(r.from));
  const bit = Math.min(durum.i, Math.ceil(r.to));
  if (bas > bit) return;

  const secim = fpAdimSecim();
  const istenen = secim === "oto" ? fpOtomatikAdim(fpGorunenFiyatAraligi(boyut.height), boyut.height) : secim;
  // Model taban adımda tutulur; daha ince bir adım boş satırlar üretirdi: taban adımın katına yuvarlanır.
  const adim = fpYuvarla(Math.max(1, Math.round(istenen / model.adim)) * model.adim);
  const rk = renkler();
  const zdSn = ZD[durum.zd];
  const saatSiniri = durum.replay && typeof replaySaati === "function" ? replaySaati() : Infinity;
  const stil = fpStilSecim();
  // Bir mumun alanı: solda ince mum (gövde + fitil), sağında hücreler. Mumlar arasında boşluk kalır.
  const alanG = Math.max(FP_MIN_GENISLIK - 6, Math.floor(mumG * 0.9));
  const mumSeridi = Math.max(5, Math.min(9, Math.round(alanG * 0.09)));
  const hucreG = alanG - mumSeridi - 3;
  const cizilenMumlar = [];
  const kismiMumlar = [];
  let toplamSatir = 0;
  let yaziliSatir = 0;

  ctx.textBaseline = "middle";
  for (let j = bas; j <= bit; j++) {
    const m = durum.mumlar[j];
    if (!m) continue;
    // Replay açıkken yalnız replay saatinden önce kapanmış mumlar çizilir (gelecek gizli).
    if (durum.replay && m[0] + zdSn > saatSiniri) continue;

    const veri = fpMum(model, m[0], adim);
    if (!veri || !veri.satirlar.length) continue;

    const cx = diziX(j);
    if (cx == null || cx + alanG / 2 < 0 || cx - alanG / 2 > boyut.width) continue;
    const solX = Math.round(cx - alanG / 2);
    const hucreX = solX + mumSeridi + 3;
    const hucreOrta = hucreX + hucreG / 2;

    // Alttaki normal mum örtülür; yerine solda ince mum çizilir (yön ve fitil görünür kalır).
    const yHigh = mumSerisi.priceToCoordinate(m[2]);
    const yLow = mumSerisi.priceToCoordinate(m[3]);
    const yOpen = mumSerisi.priceToCoordinate(m[1]);
    const yClose = mumSerisi.priceToCoordinate(m[4]);
    if (yHigh != null && yLow != null) {
      const ust = Math.round(Math.min(yHigh, yLow)), alt = Math.round(Math.max(yHigh, yLow));
      ctx.fillStyle = rk.zemin;
      ctx.fillRect(solX - 1, ust - 1, alanG + 2, Math.max(1, alt - ust) + 2);
      const renk = m[4] >= m[1] ? rk.yukari : rk.asagi;
      const fitilX = solX + Math.floor(mumSeridi / 2);
      ctx.fillStyle = renk;
      ctx.fillRect(fitilX, ust, 1, Math.max(1, alt - ust));
      if (yOpen != null && yClose != null) {
        const y1 = Math.round(Math.min(yOpen, yClose)), y2 = Math.round(Math.max(yOpen, yClose));
        ctx.fillRect(solX, y1, mumSeridi, Math.max(1, y2 - y1));
      }
    }

    // Satır geometrisi, en büyük taraf (profil çubuklarının ölçeği), değer alanı (%70, POC'tan dışa doğru).
    const satirlar = veri.satirlar;
    const enBuyukTaraf = satirlar.reduce((e, s) => Math.max(e, s.alis, s.satis), 0) || 1;
    const enBuyukToplam = satirlar.reduce((e, s) => Math.max(e, s.toplam), 0) || 1;
    const enBuyukDelta = satirlar.reduce((e, s) => Math.max(e, Math.abs(s.delta)), 0) || 1;
    const va = fpDegerAlani(satirlar, FP_DEGER_ALANI);

    // Yazı boyu satır yüksekliğinden; sayılar sığmazsa hiç yazılmaz (yarım sayı yerine yalnız çubuklar).
    const y0 = mumSerisi.priceToCoordinate(satirlar[0].fiyat);
    const y1 = mumSerisi.priceToCoordinate(satirlar[0].fiyat + veri.adim);
    const satirH = y0 != null && y1 != null ? Math.abs(y0 - y1) : 0;
    const yaziBoy = Math.max(9, Math.min(12, Math.floor(satirH * 0.62)));
    ctx.font = `500 ${yaziBoy}px ${YAZI_TIPI}`;
    const yazilar = satirlar.map((s) => fpHucreYazisi(s, stil));
    const enGenisYazi = yazilar.reduce((e, y) => Math.max(e, ctx.measureText(y.sol).width, ctx.measureText(y.sag).width), 0);
    const yaziSigar = satirH >= FP_YAZI_EN_AZ_SATIR &&
      (stil === "satisAlis" ? enGenisYazi * 2 + 14 <= hucreG : enGenisYazi + 8 <= hucreG);

    let enAltY = yLow != null ? yLow : 0;
    let ardAlis = 0, ardSatis = 0;
    for (let k = 0; k < satirlar.length; k++) {
      const s = satirlar[k];
      const yUst = mumSerisi.priceToCoordinate(s.fiyat + veri.adim);
      const yAlt = mumSerisi.priceToCoordinate(s.fiyat);
      if (yUst == null || yAlt == null) continue;
      if (yAlt > enAltY) enAltY = yAlt;
      // Art arda dengesizlik (yığılmış): üç ve üstü ardışık satır kenarda kalın çizgiyle.
      ardAlis = s.alisDengesiz ? ardAlis + 1 : 0;
      ardSatis = s.satisDengesiz ? ardSatis + 1 : 0;
      if (yUst > boyut.height || yAlt < 0) continue;
      const ry = Math.round(yUst);
      const rh = Math.max(1, Math.round(yAlt) - ry);
      const ic = rh >= 4 ? 1 : 0; // satırlar arası ince boşluk

      // Zemin ve profil çubukları
      ctx.fillStyle = masaRgba(rk.panel, 0.96);
      ctx.fillRect(hucreX, ry, hucreG, rh - ic);
      if (stil === "satisAlis") {
        const yari = hucreG / 2 - 1;
        const sw = Math.round(yari * (s.satis / enBuyukTaraf)), aw = Math.round(yari * (s.alis / enBuyukTaraf));
        ctx.fillStyle = masaRgba(rk.zarar, s.satisDengesiz ? 0.5 : 0.26);
        ctx.fillRect(Math.round(hucreOrta) - sw, ry, sw, rh - ic);
        ctx.fillStyle = masaRgba(rk.kazanc, s.alisDengesiz ? 0.5 : 0.26);
        ctx.fillRect(Math.round(hucreOrta), ry, aw, rh - ic);
      } else if (stil === "delta") {
        const oran = Math.abs(s.delta) / enBuyukDelta;
        ctx.fillStyle = masaRgba(s.delta >= 0 ? rk.kazanc : rk.zarar, 0.12 + 0.5 * oran);
        ctx.fillRect(hucreX, ry, hucreG, rh - ic);
      } else {
        const w = Math.round(hucreG * (s.toplam / enBuyukToplam));
        ctx.fillStyle = masaRgba(s.delta >= 0 ? rk.kazanc : rk.zarar, 0.3);
        ctx.fillRect(hucreX, ry, w, rh - ic);
      }

      // Değer alanı: hücrelerin sağ kenarında ince dikey çizgi
      if (k >= va.alt && k <= va.ust) {
        ctx.fillStyle = masaRgba(rk.yazi, 0.55);
        ctx.fillRect(hucreX + hucreG + 1, ry, 1, rh);
      }
      // Dengesizlik: satış sol kenarda, alış sağ kenarda; üç ve üstü art arda ise kalın
      if (s.satisDengesiz) {
        ctx.fillStyle = rk.zarar;
        ctx.fillRect(hucreX, ry, ardSatis >= FP_YIGIN ? 3 : 2, rh - ic);
      }
      if (s.alisDengesiz) {
        ctx.fillStyle = rk.kazanc;
        const w = ardAlis >= FP_YIGIN ? 3 : 2;
        ctx.fillRect(hucreX + hucreG - w, ry, w, rh - ic);
      }
      // POC: satırın çevresinde vurgu renginde çerçeve
      if (s.poc) {
        ctx.strokeStyle = rk.vurgu;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(hucreX + 0.75, ry + 0.75, hucreG - 1.5, Math.max(1, rh - ic - 1.5));
      }

      if (yaziSigar) {
        const ortaY = ry + (rh - ic) / 2 + 0.5;
        const y = yazilar[k];
        if (stil === "satisAlis") {
          ctx.textAlign = "right";
          ctx.fillStyle = s.satisDengesiz ? rk.zarar : rk.anaYazi;
          ctx.fillText(y.sol, hucreOrta - 4, ortaY);
          ctx.textAlign = "left";
          ctx.fillStyle = s.alisDengesiz ? rk.kazanc : rk.anaYazi;
          ctx.fillText(y.sag, hucreOrta + 4, ortaY);
        } else {
          ctx.textAlign = "center";
          ctx.fillStyle = stil === "delta" ? (s.delta > 0 ? rk.kazanc : s.delta < 0 ? rk.zarar : rk.anaYazi) : rk.anaYazi;
          ctx.fillText(y.sol, hucreOrta, ortaY);
        }
        yaziliSatir++;
      }
      toplamSatir++;
    }

    // Mumun altında özet kutusu: delta ve toplam hacim (yer yoksa yalnız delta)
    const ikiSatir = hucreG >= 44;
    const kutuH = ikiSatir ? 26 : 14;
    const deltaY = Math.min(boyut.height - kutuH - 1, Math.round(enAltY) + 4);
    if (deltaY >= 0) {
      ctx.fillStyle = masaRgba(rk.panel, 0.96);
      ctx.fillRect(hucreX, deltaY, hucreG, kutuH);
      ctx.strokeStyle = masaRgba(veri.delta >= 0 ? rk.kazanc : rk.zarar, 0.55);
      ctx.lineWidth = 1;
      ctx.strokeRect(hucreX + 0.5, deltaY + 0.5, hucreG - 1, kutuH - 1);
      ctx.textAlign = "center";
      ctx.font = `600 10px ${YAZI_TIPI}`;
      ctx.fillStyle = veri.delta > 0 ? rk.kazanc : veri.delta < 0 ? rk.zarar : rk.yazi;
      ctx.fillText(fpDeltaBicimle(veri.delta), hucreOrta, deltaY + 7);
      if (ikiSatir) {
        ctx.font = `500 10px ${YAZI_TIPI}`;
        ctx.fillStyle = rk.yazi;
        ctx.fillText(fpKisaBicimle(veri.toplamHacim), hucreOrta, deltaY + 19);
      }
    }

    // Kısmi mum (başından beri veri yok: 6 saat sınırı, 400 istek sınırı, 1D ya da yalnız akış): özetin altında etiket.
    if (veri.kismi) {
      const kY = Math.min(boyut.height - 14, deltaY + kutuH + 2);
      if (kY >= 0 && kY + 13 <= boyut.height) {
        ctx.fillStyle = masaRgba(rk.panel, 0.92);
        ctx.fillRect(hucreX, kY, hucreG, 13);
        ctx.strokeStyle = masaRgba(rk.uyari, 0.8);
        ctx.lineWidth = 1;
        ctx.strokeRect(hucreX + 0.5, kY + 0.5, hucreG - 1, 12);
        ctx.font = `500 9px ${YAZI_TIPI}`;
        ctx.textAlign = "center";
        ctx.fillStyle = rk.uyari;
        ctx.fillText("kısmi", hucreOrta, kY + 6.5);
      }
      kismiMumlar.push(m[0]);
    }

    cizilenMumlar.push(m[0]);
  }

  fpDurum.sonCizim = {
    cizildi: cizilenMumlar.length > 0,
    cizilenMumlar,
    kismiMumlar,
    mumGenisligi: mumG,
    adim,
    satirSayisi: toplamSatir,
    yaziliSatir,
    stil,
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
  if (typeof gostergeLejantYaz === "function") gostergeLejantYaz();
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
  const notEl = document.querySelector("#fp-kismi-not");
  if (notEl) {
    const acik = typeof gosterge !== "undefined" && gosterge.acik(FP_KIMLIK);
    const metin = acik ? fpKismiNotu() : "";
    if (notEl.textContent !== metin) notEl.textContent = metin;
    notEl.hidden = !metin;
  }
}

// Geçmiş en çok son 6 saattir: mumu bu pencereye sığmayan zaman dilimlerinde menü ne gösterildiğini açıklar.
function fpKismiNotu() {
  const zd = typeof durum !== "undefined" ? durum.zd : null;
  if (typeof ZD === "object" && ZD[zd] >= 86400) return `${zd}: 6 saatlik geçmiş mumun başını kapsamaz; yalnız açıkken akıştan biriken işlemler, mumlar “kısmi”.`;
  if (typeof ZD === "object" && ZD[zd] > 21600) return `${zd}: geçmiş mumun başını kapsamaz; yalnız son 6 saatin işlemleri ve akıştan birikenler, mumlar “kısmi”.`;
  if (zd === "4h" || zd === "6h") return `${zd}: yalnız son 6 saat içinde açılan mumlar tam; öncekiler “kısmi”.`;
  if (fpDurum.sonDoldurma && fpDurum.sonDoldurma.siniraUlasti) return "400 istek sınırı doldu: en eski mumlar “kısmi”.";
  return "";
}

function fpMenuYaz() {
  if (typeof document === "undefined") return;
  const adimEl = document.querySelector("#fp-adim");
  if (adimEl) adimEl.value = String(fpAdimSecim());
  const stilEl = document.querySelector("#fp-stil");
  if (stilEl) stilEl.value = fpStilSecim();
  if (typeof gosterge !== "undefined" && gosterge.acik(FP_KIMLIK)) {
    const mumG = fpMumGenisligi();
    fpDurum.mumGenisligi = mumG;
    fpDurum.yakinYeterli = mumG >= FP_MIN_GENISLIK;
  }
  fpBilgiYaz();
}

// Footprint'in oturttuğu fiyat eksenini otomatiğe döndürür (sabitlemeyi kullanıcı yapmadıysa).
function fpOlcegiBirak() {
  if (!fpDurum.olcekSabit) return;
  fpDurum.olcekSabit = false;
  mumSerisi.priceScale().setAutoScale?.(true);
}

// Grafiğin içinde ilk tekerlek ya da basış (kaydırma, yakınlaştırma) ekseni bırakır. Fiyat ekseninin üstündeki
// basış sayılmaz: orada kullanıcı ekseni kendisi sürüklüyor (kütüphane sabit tutar).
function fpOlcegiBirakDinle() {
  const el = document.querySelector("#grafik");
  if (!el) return;
  const birak = (e) => {
    const r = el.getBoundingClientRect(), eksen = grafik.priceScale("right").width();
    if (e.clientX > r.right - eksen) return;
    el.removeEventListener("wheel", birak, true);
    el.removeEventListener("pointerdown", birak, true);
    fpOlcegiBirak();
  };
  el.addEventListener("wheel", birak, { capture: true, passive: true });
  el.addEventListener("pointerdown", birak, true);
}

function fpKur() {
  fpDurum.bozuk = false;
  // Açılışta oturtulan fiyat ekseni footprint kapanınca otomatiğe döner.
  if (!gosterge.acik(FP_KIMLIK)) fpOlcegiBirak();
  fpBaglantiKur();
  fpMenuYaz();
  fpKatmani.guncelle();
}

if (typeof gosterge !== "undefined" && gosterge && typeof gosterge.ekle === "function") {
  gosterge.ekle({
    kimlik: FP_KIMLIK,
    ad: "Footprint",
    kod: "FP",
    tur: "akis",
    // Grafikteki satırda durum: yükleniyor / yakınlaştır / canlı. Önceden yalnız menüdeydi; Göstergeler penceresi
    // gelince ayar paneline gizlenmişti ve footprint "çalışmıyor" görünüyordu (mumlar dar, uyarı görünmez).
    ozet: () => (!fpDurum.yakinYeterli ? `Yakınlaştır (mum ≥ ${FP_MIN_GENISLIK} px)` : fpDurum.durumMetni || ""),
    // Kullanıcı ekleyince mumlar footprint için çok darsa son mumlara yakınlaşılır (mum ~80 px); veri son 6 saattir.
    acildi() {
      if (typeof gorunumuKur !== "function" || durum.i < 0) return;
      if (fpMumGenisligi() >= FP_MIN_GENISLIK) return;
      const gen = document.querySelector("#grafik")?.clientWidth || 800;
      const n = Math.max(6, Math.min(30, Math.floor(gen / FP_ACILIS_GENISLIK)));
      const ilk = Math.max(0, durum.i - n + 2);
      gorunumuKur(ilk, durum.i + 2);
      // Fiyat ekseni de görünen mumlara oturtulur (VWAP gibi uzak çizgiler ekseni genişletip satırları ezmesin): mum başına
      // ~10 satır. Yalnız bu ilk görünüm için: kullanıcı grafiği kaydırınca ya da yakınlaştırınca eksen otomatiğe döner
      // (sabit kalsaydı kaydırınca mumlar eksenin dışına kayar, grafik bozuk görünürdü). Footprint kapanınca da döner.
      let lo = Infinity, hi = -Infinity;
      for (let j = ilk; j <= durum.i; j++) { lo = Math.min(lo, durum.mumlar[j][3]); hi = Math.max(hi, durum.mumlar[j][2]); }
      if (hi > lo && typeof mumSerisi.priceScale().setVisibleRange === "function") {
        const pay = (hi - lo) * 0.1;
        mumSerisi.priceScale().setVisibleRange({ from: lo - pay, to: hi + pay });
        fpDurum.olcekSabit = true;
        fpOlcegiBirakDinle();
      }
      fpMenuYaz();
    },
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
          <label for="fp-stil" class="ikincil">Hücrede</label>
          <select id="fp-stil" class="girdi">${Object.entries(FP_STILLER).map(([k, ad]) => `<option value="${k}">${ad}</option>`).join("")}</select>
        </div>
        <div class="gosterge-bas" style="margin-top:8px">
          <label for="fp-adim" class="ikincil">Kova adımı</label>
          <select id="fp-adim" class="girdi kucuk">${secenekler}</select>
        </div>
        <p id="fp-yakinlastir" class="gosterge-not" hidden>Yakınlaştır (mum ≥ ${FP_MIN_GENISLIK} px)</p>
        <p id="fp-kismi-not" class="gosterge-not" hidden></p>`;
      dinle(kap.querySelector("#fp-stil"), "change", (e) => {
        ayar.footprintStil = e.target.value;
        ayarKaydet();
        fpKatmani.guncelle();
      }, FP_KIMLIK);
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
