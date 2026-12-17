"use strict";

// Likidasyon (Tur 12): iki gösterge. js/gosterge/cekirdek.js'ten sonra yüklenir. Önek lk (ısı haritası lkh).
// Ağ ayrıntısı (Binance vadeli uçları) yalnız bu dosyada; binance.js'in iç işlevleri çağrılmaz.
//
// A) "likidasyon" — gerçekleşen tasfiyeler (GERÇEK veri, eksik örneklem)
//    Canlıda wss://fstream.binance.com/market/ws/<sembol>@forceOrder akışı. Binance sembol başına saniyede EN ÇOK BİR
//    olay gönderir; aynı saniyedeki öbür tasfiyeler gelmez. Olaylar yalnız sayfa açıkken (ve gösterge açıkken)
//    toplanır. S=SELL → long pozisyon tasfiye edildi (--m-zarar), S=BUY → short (--m-kazanc). Her olay
//    zamanına ve ortalama fiyatına (ap) konan saydam bir daire; alanı notional (ap·z) ile orantılı, yarıçap
//    LK_YARICAP ile sınırlı. Depo: "backtest-likidasyon-olaylar" = { PARITE: [[t (sn), fiyat, miktar, y], …] }
//    (y: 1 long tasfiyesi, −1 short), parite başına son 7 gün ve en çok 5000 olay. Replay'de yalnız replay
//    saatinden ÖNCEKİ olaylar çizilir.
//
// B) "likidasyon-harita" — tahmini likidasyon ısı haritası (MODEL, gerçek veri değil; menüde ve çizimde "tahmin")
//    Girdi (yalnız vadeli pariteler, LK_VADELI): /futures/data/openInterestHist (sumOpenInterest, baz birim),
//    /futures/data/takerlongshortRatio (buyVol, sellVol), /fapi/v1/klines; üçü aynı periyotta (LK_PERIYOT: zaman
//    dilimine göre) ve en çok son 30 gün (Binance OI'yi yalnız bu kadar veriyor).
//    OI zaman damgası (ÖLÇÜLDÜ 2026-11-26, BTCUSDT 1h ve 5m): openInterestHist damgası T, T anındaki ANLIK görüntüdür,
//    yani [T − ps, T] periyodunun SONUNDAKİ değerdir; periyodun başını göstermez. Kanıt: (1) saat 3013 sn ilerlemişken
//    en yeni 1h kaydın damgası içinde bulunulan saatin başıydı (1795654800) ve ~50 dakika boyunca değeri değişmedi
//    (kapanmamış periyodun birikimi olsaydı değişirdi); (2) 1h kaydın değeri aynı damgalı 5m kaydıyla birebir aynıydı
//    (96900,739 @1795651200; 96346,487 @1795654800). takerlongshortRatio ve klines ise PERİYODUN BAŞINI damgalar
//    (buyVol 1752,364 / 3011,379 / 9366,200, klines taker-buy alanı 1752,364 / 3011,379 / 9366,201 ile aynı damgada).
//    Karar: lkModelKur OI damgasını t − ps'e çeker; böylece OI(t) "t açılışlı mumun kapanışındaki OI" olur, ΔOI o mumun
//    içindeki değişimdir ve mumun fiyatıyla (ve oranıyla) eşleşir. Çekilmezse ΔOI bir önceki mumun değişimi olup yanlış
//    mumun fiyatına yazılırdı.
//    Model (lkModelKur), periyot periyot, zaman sırasıyla:
//      1. Tasfiye: önceki periyotlarda kurulmuş düzeylerden fiyatın bu periyotta ulaştıkları silinir
//         (long düzeyi: periyodun dibi ≤ düzey; short düzeyi: tepe ≥ düzey). Bu periyotta kurulan düzey
//         ancak sonraki periyotlarda silinebilir.
//      2. ΔOI = OI(bu) − OI(önceki). P = periyodun ortalama fiyatı: (y+d+k)/3 (secenek.fiyat "kapanis" ise k).
//         ΔOI > 0: yeni pozisyon açıldı sayılır. Long payı = buyVol / (buyVol + sellVol) (oran yoksa 0,5).
//           Her kaldıraç kademesi (L, ağırlık w) için:
//             long düzeyi  P·(1 − 1/L + b)   notional ΔOI·P·pay·w
//             short düzeyi P·(1 + 1/L − b)   notional ΔOI·P·(1 − pay)·w        b = bakım payı 0,005
//           Kademeler: 10x 0,35 · 25x 0,30 · 50x 0,20 · 100x 0,15.
//         ΔOI < 0: |ΔOI|·P notional, P'ye EN YAKIN düzeylerden başlayarak düşülür (yakından uzağa; aynı
//           uzaklıktaki düzeylerden notional'larıyla orantılı). Düzeyin notional'ı biterse düzey silinir.
//      3. Periyodun sütunu = o anda yaşayan düzeyler. OI'nin önceki değeri yoksa (ilk periyot) yalnız sütun açılır.
//    Sonuç (lkMatris): fiyat kovaları (adım otomatik: görünen fiyat aralığının ~1/80'i, yuvarlak sayıya) ×
//    zaman (periyot) yoğunluk matrisi; hücre = o kovadaki düzeylerin notional toplamı. Çizim mumların ARKASINDA
//    (series primitive, zOrder "bottom"), --m-vurgu tonunda, yoğunlukla artan opaklıkla yatay bantlar.
//    Replay'de model yalnız kapanışı replay saatinden sonra olmayan periyotlarla kurulur (gelecek gizli);
//    replay saati 30 günden eskiyse "Bu tarih için açık pozisyon verisi yok" yazar ve istek atılmaz.
//    Bu bir yaklaşıklıktır: gerçek pozisyonların kaldıracı, giriş fiyatı ve kapanışı bilinmiyor.
//
// Ağ: istek başına 15 sn zaman aşımı (AbortController). 429: Retry-After (≤ 120 sn, yoksa 2 sn) bekleyip bir
// kez yeniden dener, olmazsa en az 60 sn hiç istek atmaz. 418 (IP kısıtlaması): yeniden denemez, en az 5 dk ya
// da Retry-After kadar istek atmaz. Açılışta en çok ~10 istek (OI ve oran 500'lük, mumlar 1500'lük sayfalar),
// sonra 5 dakikada bir yalnız son sayfalar (3 istek). Ağ hataları Olaylar'a sayfa boyunca TEK uyarı.
// Akış: bağlantı açıldıktan sonra 60 sn mesaj gelmezse kapatılıp yeniden bağlanılır (sessiz piyasada da olur);
// kopunca artan bekleme 1, 2, 4 … 30 sn.
//
// Test kapısı: window.canliTest.likidasyon = { fetch, WebSocket, simdi? } verilirse ağ yerine o kullanılır
// (simdi: ms döndüren işlev; verinin "şimdi"si). canliTest.kapali ise (test ortamı) ağa hiç çıkılmaz.

const LK_KIMLIK = "likidasyon";
const LKH_KIMLIK = "likidasyon-harita";
const LK_VADELI = new Set(["BTCUSDT", "ETHUSDT", "SOLUSDT"]); // EURUSD, GBPUSD, XAUUSD, NAS100, DXY yok: vadeli verisi yok
const LK_FAPI = "https://fapi.binance.com";
// Ölçüldü (2026-11-26): eski /ws yolu bağlanıyor ama hiç mesaj göndermiyor (40 sn, !forceOrder@arr ve aggTrade 0);
// /market/ws yolu forceOrder gönderiyor.
const LK_WS = "wss://fstream.binance.com/market/ws";
const LK_OLAY_ANAHTARI = "backtest-likidasyon-olaylar";
const LK_OLAY_SN = 7 * 86400;
const LK_OLAY_EN_COK = 5000;
const LK_KALP_MS = 60000;
const LK_KURMA_MS = 250; // replayde modelin en sık yeniden kurulma aralığı
const LK_ILK_BEKLEME_MS = 1000;
const LK_EN_COK_BEKLEME_MS = 30000;
const LK_ZAMAN_ASIMI_MS = 15000;
const LK_YENILEME_MS = 5 * 60000;
const LK_OI_SN = 30 * 86400;
const LK_PERIYOT = { "3m": "5m", "5m": "5m", "15m": "30m", "30m": "30m", "1h": "1h", "90m": "30m", "2h": "1h", "4h": "2h", "6h": "2h", "12h": "6h", "1D": "6h", "1W": "1d" };
const LK_PERIYOT_SN = { "5m": 300, "15m": 900, "30m": 1800, "1h": 3600, "2h": 7200, "4h": 14400, "6h": 21600, "12h": 43200, "1d": 86400 };
const LK_KALDIRAC = [[10, 0.35], [25, 0.30], [50, 0.20], [100, 0.15]];
const LK_BAKIM = 0.005;
const LK_KOVA_BOLEN = 80;
const LK_YARICAP = [3, 24];
const LK_YARICAP_TABAN = 10000; // bu notional (USD) en küçük yarıçapı alır; alan notional ile orantılı
const LK_NOT_OLAY = "Yalnız sayfa açıkken toplanır; Binance saniyede bir olay gönderir";
const LKH_ESKI = "Bu tarih için açık pozisyon verisi yok (Binance yalnız son 30 günü veriyor)";

// ─── Saf hesap ───────────────────────────────────────────────────────────────
function lkTasfiyeFiyati(P, L, yon, bakim = LK_BAKIM) {
  return yon === "long" ? P * (1 - 1 / L + bakim) : P * (1 + 1 / L - bakim);
}

// Yuvarlak kova adımı: 1, 2, 2,5, 5 × 10^k içinden x'ten küçük olmayan ilki.
function lkGuzelAdim(x) {
  if (!(x > 0) || !Number.isFinite(x)) return 0;
  const us = Math.pow(10, Math.floor(Math.log10(x)));
  for (const c of [1, 2, 2.5, 5, 10]) if (c * us >= x * (1 - 1e-12)) return c * us;
  return 10 * us;
}

// ΔOI < 0: miktar (notional) P'ye en yakın düzeylerden düşülür; aynı uzaklıktakilerden orantılı.
function lkDus(canli, miktar, P, i, segmentler) {
  const sira = canli.map((z) => ({ z, u: Math.abs(z.p - P) })).sort((a, b) => a.u - b.u);
  let kalan = miktar;
  for (let a = 0; a < sira.length && kalan > 0;) {
    let b = a, grup = 0;
    const esik = sira[a].u + Math.abs(P) * 1e-12;
    while (b < sira.length && sira[b].u <= esik) { grup += sira[b].z.n; b++; }
    const al = Math.min(grup, kalan);
    if (grup > 0) {
      for (let k = a; k < b; k++) {
        const z = sira[k].z, yeni = z.n - (z.n * al) / grup;
        if (i > z.i0) segmentler.push({ p: z.p, yon: z.yon, n: z.n, i0: z.i0, i1: i });
        z.n = al === grup ? 0 : yeni;
        z.i0 = i;
      }
    }
    kalan -= al;
    a = b;
  }
  return canli.filter((z) => z.n > 0);
}

// Modeli kurar. oiSerisi [[t, oi]], fiyatSerisi [[t, a, y, d, k]], oranlar [[t, longPayi]] (t: periyodun açılışı,
// saniye; OI için t damgası periyodun SONUdur, model bunu t − periyot'a çeker, bkz. dosya başı). secenek: { periyot (sn), kaldiraclar [[L, w]], bakim, fiyat: "tipik" | "kapanis", bitis (sn) }.
// bitis verilirse kapanışı (t + periyot) bitis'ten sonra olan periyotlar hiç okunmaz.
// Dönen: { periyot, zamanlar [t], segmentler [{ p, yon, n, i0, i1 }] (düzey i0 … i1−1 sütunlarında n notional'la
// yaşadı), canli [{ p, yon, n, i0 }] (son sütunda yaşayanlar) }.
function lkModelKur(oiSerisi, fiyatSerisi, oranlar, secenek = {}) {
  const ps = Number.isFinite(secenek.periyot) ? secenek.periyot : 0;
  const kaldiraclar = Array.isArray(secenek.kaldiraclar) && secenek.kaldiraclar.length ? secenek.kaldiraclar : LK_KALDIRAC;
  const bakim = Number.isFinite(secenek.bakim) ? secenek.bakim : LK_BAKIM;
  const kapanis = secenek.fiyat === "kapanis";
  const bitis = Number.isFinite(secenek.bitis) ? secenek.bitis : Infinity;
  const mumlar = new Map();
  for (const k of fiyatSerisi || []) if (Array.isArray(k) && k.length >= 5 && k.every(Number.isFinite)) mumlar.set(k[0], k);
  const oranMap = new Map();
  for (const o of oranlar || []) if (Array.isArray(o) && Number.isFinite(o[0]) && o[1] >= 0 && o[1] <= 1) oranMap.set(o[0], o[1]);
  const oi = [...new Map((oiSerisi || []).filter((o) => Array.isArray(o) && Number.isFinite(o[0]) && Number.isFinite(o[1])).map((o) => [o[0] - ps, o[1]]))]
    .sort((a, b) => a[0] - b[0]);

  const zamanlar = [], segmentler = [];
  let canli = [], onceki = null;
  for (const [t, deger] of oi) {
    if (t + ps > bitis) break;
    const k = mumlar.get(t);
    if (!k) { onceki = deger; continue; }
    const i = zamanlar.length;
    zamanlar.push(t);
    const y = k[2], d = k[3];
    // 1) Fiyatın ulaştığı düzeyler tasfiye oldu.
    canli = canli.filter((z) => {
      const vurdu = z.yon === "long" ? d <= z.p : y >= z.p;
      if (vurdu) segmentler.push({ p: z.p, yon: z.yon, n: z.n, i0: z.i0, i1: i });
      return !vurdu;
    });
    // 2) Açık pozisyon değişimi.
    if (onceki != null) {
      const fark = deger - onceki, P = kapanis ? k[4] : (k[2] + k[3] + k[4]) / 3;
      if (fark > 0) {
        const pay = oranMap.has(t) ? oranMap.get(t) : 0.5;
        for (const [L, w] of kaldiraclar) {
          const nl = fark * P * pay * w, ns = fark * P * (1 - pay) * w;
          if (nl > 0) canli.push({ p: lkTasfiyeFiyati(P, L, "long", bakim), yon: "long", n: nl, i0: i });
          if (ns > 0) canli.push({ p: lkTasfiyeFiyati(P, L, "short", bakim), yon: "short", n: ns, i0: i });
        }
      } else if (fark < 0) {
        canli = lkDus(canli, -fark * P, P, i, segmentler);
      }
    }
    onceki = deger;
  }
  for (const z of canli) segmentler.push({ p: z.p, yon: z.yon, n: z.n, i0: z.i0, i1: zamanlar.length });
  return { periyot: ps, zamanlar, segmentler, canli: canli.map((z) => ({ ...z })) };
}

// Modelden yoğunluk matrisi. s: { adim, pAlt, pUst, c0, c1 } (hepsi isteğe bağlı: verilmezse bütün sütunlar ve
// düzeylerin bütün fiyat aralığı; adım aralığın 1/80'i). Kova k: [ (taban + k)·adim, (taban + k + 1)·adim ).
// Dönen: { adim, taban, kovaSayisi, c0, c1, periyot, zamanlar (c0 … c1), degerler (Float64Array, sütun sütun:
// degerler[(c − c0)·kovaSayisi + k]), sutunEnBuyuk, enBuyuk }.
function lkMatris(model, s = {}) {
  const N = model.zamanlar.length;
  const c0 = Math.max(0, Number.isFinite(s.c0) ? s.c0 : 0), c1 = Math.min(N - 1, Number.isFinite(s.c1) ? s.c1 : N - 1);
  let pAlt = s.pAlt, pUst = s.pUst;
  if (!Number.isFinite(pAlt) || !Number.isFinite(pUst)) {
    pAlt = Infinity; pUst = -Infinity;
    for (const g of model.segmentler) { if (g.p < pAlt) pAlt = g.p; if (g.p > pUst) pUst = g.p; }
  }
  const adim = s.adim > 0 ? s.adim : lkGuzelAdim((pUst - pAlt) / LK_KOVA_BOLEN) || 1;
  const bos = { adim, taban: 0, kovaSayisi: 0, c0, c1, periyot: model.periyot, zamanlar: [], degerler: new Float64Array(0), sutunEnBuyuk: [], enBuyuk: 0 };
  if (c1 < c0 || !(pUst >= pAlt)) return bos;
  const taban = Math.floor(pAlt / adim), kovaSayisi = Math.floor(pUst / adim) - taban + 1;
  if (!(kovaSayisi > 0) || kovaSayisi > 20000) return bos;
  const sutun = c1 - c0 + 1, d = new Float64Array(sutun * kovaSayisi);
  for (const g of model.segmentler) {
    if (g.i1 <= c0 || g.i0 > c1) continue;
    const k = Math.floor(g.p / adim) - taban;
    if (k < 0 || k >= kovaSayisi) continue;
    for (let c = Math.max(g.i0, c0), son = Math.min(g.i1 - 1, c1); c <= son; c++) d[(c - c0) * kovaSayisi + k] += g.n;
  }
  const sutunEnBuyuk = new Array(sutun).fill(0);
  let enBuyuk = 0;
  for (let c = 0; c < sutun; c++) {
    let e = 0;
    for (let k = 0, o = c * kovaSayisi; k < kovaSayisi; k++) if (d[o + k] > e) e = d[o + k];
    sutunEnBuyuk[c] = e;
    if (e > enBuyuk) enBuyuk = e;
  }
  return { adim, taban, kovaSayisi, c0, c1, periyot: model.periyot, zamanlar: model.zamanlar.slice(c0, c1 + 1), degerler: d, sutunEnBuyuk, enBuyuk };
}

// Model + matris tek çağrıda. secenek: lkModelKur'unkiler + lkMatris'inkiler. Ayrıca sütunlar:
// [{ t, kovalar: [[kovanın alt fiyatı, notional], …] }] (yalnız dolu kovalar; okumak ve sınamak için).
function lkHaritaKur(oiSerisi, fiyatSerisi, oranlar, secenek = {}) {
  const model = lkModelKur(oiSerisi, fiyatSerisi, oranlar, secenek);
  const m = lkMatris(model, secenek);
  const sutunlar = m.zamanlar.map((t, c) => {
    const kovalar = [];
    for (let k = 0; k < m.kovaSayisi; k++) {
      const v = m.degerler[c * m.kovaSayisi + k];
      if (v > 0) kovalar.push([(m.taban + k) * m.adim, v]);
    }
    return { t, kovalar };
  });
  return { ...m, sutunlar, segmentler: model.segmentler, canli: model.canli };
}

// Olay: [t (sn), fiyat, miktar, y (1 long tasfiyesi, −1 short)].
const lkOlayGecerli = (o) => Array.isArray(o) && o.length >= 4 && Number.isFinite(o[0]) && o[1] > 0 && o[2] > 0 && (o[3] === 1 || o[3] === -1);

// Son 7 gün (simdiSn'ye göre) ve en çok 5000 olay; zamana göre sıralı. Geçersiz kayıtlar atılır.
function lkOlayBudama(liste, simdiSn) {
  const alt = simdiSn - LK_OLAY_SN;
  const l = (Array.isArray(liste) ? liste : []).filter((o) => lkOlayGecerli(o) && o[0] >= alt).sort((a, b) => a[0] - b[0]);
  return l.length > LK_OLAY_EN_COK ? l.slice(l.length - LK_OLAY_EN_COK) : l;
}

// Olayı ekler (aynısı varsa eklemez) ve budar. Yeni liste döner.
function lkOlayEkle(liste, olay, simdiSn) {
  const l = Array.isArray(liste) ? liste.slice() : [];
  if (lkOlayGecerli(olay) && !l.some((o) => o[0] === olay[0] && o[1] === olay[1] && o[2] === olay[2] && o[3] === olay[3])) {
    l.push([olay[0], olay[1], olay[2], olay[3]]);
  }
  return lkOlayBudama(l, simdiSn);
}

// forceOrder mesajı → olay (ya da null). ap (ortalama fiyat) yoksa p; z (dolan miktar) yoksa q.
function lkOlayCoz(veri) {
  const o = veri && veri.e === "forceOrder" ? veri.o : null;
  if (!o) return null;
  const t = Number(o.T) / 1000, p = Number(o.ap) > 0 ? Number(o.ap) : Number(o.p), q = Number(o.z) > 0 ? Number(o.z) : Number(o.q);
  const y = o.S === "SELL" ? 1 : o.S === "BUY" ? -1 : 0;
  const olay = [t, p, q, y];
  return lkOlayGecerli(olay) ? olay : null;
}

// Dairenin yarıçapı: alan notional ile orantılı, [3, 24] piksel.
function lkYaricap(notional) {
  const r = LK_YARICAP[0] * Math.sqrt(Math.max(0, notional) / LK_YARICAP_TABAN);
  return Math.min(LK_YARICAP[1], Math.max(LK_YARICAP[0], r));
}

// ─── Ağ ──────────────────────────────────────────────────────────────────────
const lkGuvenli = (f) => (typeof guvenli === "function" ? guvenli(LK_KIMLIK, f) : f);

function lkKaynak() {
  const t = typeof window !== "undefined" ? window.canliTest : null;
  if (t && t.likidasyon && typeof t.likidasyon === "object") return t.likidasyon;
  if (t && t.kapali) return null;
  return {
    fetch: typeof fetch === "function" ? fetch.bind(globalThis) : null,
    WebSocket: typeof WebSocket === "function" ? WebSocket : null,
  };
}
const lkSimdiMs = () => { const k = lkKaynak(); return k && typeof k.simdi === "function" ? k.simdi() : Date.now(); };
const lkSimdiSn = () => lkSimdiMs() / 1000;

const lkAg = { uyarildi: false, bekleBitis: 0, istekSayisi: 0 };

function lkUyar(baslik, ayrinti) {
  if (lkAg.uyarildi) return;
  lkAg.uyarildi = true;
  if (typeof olayEkle === "function") olayEkle({ baslik, ayrinti, tur: "uyari", uzun: true });
  else if (typeof bildir === "function") bildir(`${baslik}: ${ayrinti}`, "warning");
}

function lkHata(mesaj, durumKodu = 0) {
  const h = new Error(mesaj);
  h.durum = durumKodu;
  return h;
}

function lkRetrySn(res) {
  const h = res && res.headers, ham = h ? (typeof h.get === "function" ? h.get("Retry-After") : h["Retry-After"]) : null;
  const n = Number(ham);
  return ham != null && String(ham).trim() !== "" && Number.isFinite(n) && n >= 0 ? n : null;
}

const lkBekle = (ms) => new Promise((coz) => setTimeout(lkGuvenli(coz), ms));

async function lkZamanAsimli(kaynak, url) {
  const ctrl = typeof AbortController === "function" ? new AbortController() : null;
  let zaman = null;
  try {
    return await Promise.race([
      Promise.resolve(kaynak.fetch(url, ctrl ? { signal: ctrl.signal } : undefined)),
      new Promise((_, reddet) => {
        zaman = setTimeout(lkGuvenli(() => {
          try { ctrl?.abort(); } catch {}
          reddet(lkHata("İstek zaman aşımına uğradı."));
        }), LK_ZAMAN_ASIMI_MS);
      }),
    ]);
  } catch (h) {
    throw h && h.durum != null ? h : lkHata(`Binance vadeli sunucusuna ulaşılamadı: ${h && h.message ? h.message : "ağ hatası"}`);
  } finally {
    if (zaman != null) clearTimeout(zaman);
  }
}

async function lkIstek(url, kaynak) {
  if (!kaynak || typeof kaynak.fetch !== "function") throw lkHata("İstek işlevi yok.");
  for (let deneme = 0; ; deneme++) {
    if (Date.now() < lkAg.bekleBitis) throw lkHata("Binance istek sınırı: bekleniyor.", 429);
    lkAg.istekSayisi++;
    const res = await lkZamanAsimli(kaynak, url);
    if (res.status === 418) {
      lkAg.bekleBitis = Date.now() + Math.max(300, lkRetrySn(res) ?? 0) * 1000;
      throw lkHata("Binance IP erişimi geçici olarak kısıtlandı (HTTP 418).", 418);
    }
    if (res.status === 429) {
      const sn = lkRetrySn(res);
      if (deneme === 0 && (sn == null || sn <= 120)) { await lkBekle((sn ?? 2) * 1000); continue; }
      lkAg.bekleBitis = Date.now() + Math.max(60, sn ?? 0) * 1000;
      throw lkHata("Binance istek sınırı aşıldı (HTTP 429).", 429);
    }
    const ok = typeof res.ok === "boolean" ? res.ok : res.status >= 200 && res.status < 300;
    if (!ok) throw lkHata(`Binance isteği başarısız (HTTP ${res.status}).`, res.status);
    const veri = await res.json();
    if (!Array.isArray(veri)) throw lkHata("Binance verisi beklenmeyen biçimde geldi.", res.status);
    return veri;
  }
}

// OI ya da oran: endTime'dan geriye 500'lük sayfalar, basSn'ye ulaşınca (en çok 4 sayfa) durur.
async function lkGeriyeSayfalar(yol, basSn, kaynak, coz) {
  const sonuc = new Map();
  let bitisMs = Math.trunc(lkSimdiMs());
  for (let sayfa = 0; sayfa < 4; sayfa++) {
    const v = await lkIstek(`${LK_FAPI}${yol}&limit=500&endTime=${bitisMs}`, kaynak);
    let ilk = Infinity;
    for (const r of v) {
      const t = Number(r && r.timestamp) / 1000, d = coz(r);
      if (!Number.isFinite(t) || d == null) continue;
      sonuc.set(t, d);
      if (t < ilk) ilk = t;
    }
    if (v.length < 500 || !(ilk > basSn)) break;
    bitisMs = ilk * 1000 - 1;
  }
  return [...sonuc].filter(([t]) => t >= basSn).sort((a, b) => a[0] - b[0]);
}

async function lkMumlarGetir(sembol, periyot, basSn, kaynak) {
  const sonuc = new Map();
  let bas = Math.trunc(basSn * 1000);
  for (let sayfa = 0; sayfa < 3; sayfa++) {
    const v = await lkIstek(`${LK_FAPI}/fapi/v1/klines?symbol=${sembol}&interval=${periyot}&startTime=${bas}&limit=1500`, kaynak);
    let son = -Infinity;
    for (const r of v) {
      const k = [Number(r[0]) / 1000, Number(r[1]), Number(r[2]), Number(r[3]), Number(r[4])];
      if (!k.every(Number.isFinite)) continue;
      sonuc.set(k[0], k);
      if (k[0] > son) son = k[0];
    }
    if (v.length < 1500 || !Number.isFinite(son)) break;
    bas = son * 1000 + 1;
  }
  return [...sonuc.values()].sort((a, b) => a[0] - b[0]);
}

const lkOiCoz = (r) => { const v = Number(r.sumOpenInterest); return Number.isFinite(v) ? v : null; };
const lkOranCoz = (r) => {
  const b = Number(r.buyVol), s = Number(r.sellVol);
  return b >= 0 && s >= 0 && b + s > 0 ? b / (b + s) : null;
};

// forceOrder akışı (bnAkis ile aynı kurallar: kalp atışı, artan bekleme, kapat()).
function lkAkis(parite, geri = {}, kaynak = lkKaynak()) {
  const Ws = kaynak && kaynak.WebSocket;
  if (typeof Ws !== "function") throw new Error("WebSocket yok.");
  const url = `${LK_WS}/${encodeURIComponent(String(parite).toLowerCase())}@forceOrder`;
  const cagir = (f, ...a) => { if (typeof f === "function") lkGuvenli(f)(...a); };
  let kapali = false, aktif = null, zamanlayici = null, kalp = null, bekleme = LK_ILK_BEKLEME_MS;

  const kalpIptal = () => { if (kalp != null) { clearTimeout(kalp); kalp = null; } };
  function kalpKur(ws) {
    kalpIptal();
    if (kapali || ws !== aktif) return;
    kalp = setTimeout(lkGuvenli(() => {
      kalp = null;
      if (kapali || ws !== aktif) return;
      aktif = null;
      try { ws.close(); } catch {}
      kopma(true);
    }), LK_KALP_MS);
  }
  function kopma(acildi) {
    if (kapali) return;
    cagir(geri.durum, "koptu", acildi);
    if (kapali) return;
    const sure = bekleme;
    bekleme = Math.min(LK_EN_COK_BEKLEME_MS, bekleme * 2);
    zamanlayici = setTimeout(lkGuvenli(() => { zamanlayici = null; if (!kapali) baglan(); }), sure);
  }
  function baglan() {
    if (kapali) return;
    let ws, acildi = false;
    try { ws = new Ws(url); } catch { kopma(false); return; }
    aktif = ws;
    ws.onopen = lkGuvenli(() => {
      if (kapali || ws !== aktif) { try { ws.close(); } catch {} return; }
      acildi = true;
      bekleme = LK_ILK_BEKLEME_MS;
      cagir(geri.durum, "baglandi");
      kalpKur(ws);
    });
    ws.onmessage = lkGuvenli((ev) => {
      if (kapali || ws !== aktif) return;
      kalpKur(ws);
      let veri;
      try { veri = JSON.parse(ev && ev.data); } catch { return; }
      const olay = lkOlayCoz(veri);
      if (olay) cagir(geri.olay, olay);
    });
    ws.onerror = lkGuvenli(() => {});
    ws.onclose = lkGuvenli(() => {
      if (ws !== aktif) return;
      kalpIptal();
      aktif = null;
      if (!kapali) kopma(acildi);
    });
  }
  baglan();
  return {
    url,
    kapat() {
      if (kapali) return;
      kapali = true;
      kalpIptal();
      if (zamanlayici != null) { clearTimeout(zamanlayici); zamanlayici = null; }
      if (aktif) { const ws = aktif; aktif = null; try { ws.close(); } catch {} }
    },
  };
}

// ─── Sayfa (yalnız tarayıcıda: gösterge çekirdeği ve grafik varsa) ─────────
const lkSayfada = typeof gosterge !== "undefined" && typeof mumSerisi !== "undefined" && typeof durum !== "undefined";

// Zaman (sn) → grafikteki x. Mumun açılışı sol kenarı (j − 0,5), mumun içinde orantılı; veri sonundan sonrası
// mum süresiyle uzatılır.
function lkZamanX(t) {
  const m = durum.mumlar;
  if (!m || !m.length) return null;
  const sure = ZD[durum.zd];
  let lo = 0, hi = m.length - 1, j = -1;
  while (lo <= hi) { const o = (lo + hi) >> 1; if (m[o][0] <= t) { j = o; lo = o + 1; } else hi = o - 1; }
  if (j < 0) return diziX(-0.5 + (t - m[0][0]) / sure);
  let oran = (t - m[j][0]) / sure;
  if (j < m.length - 1) oran = Math.min(1, oran);
  return diziX(j - 0.5 + oran);
}
// Dizi indeksi (kesirli) → zaman (sn); lkZamanX'in tersi.
function lkDiziZaman(j) {
  const m = durum.mumlar, sure = ZD[durum.zd];
  const k = Math.min(m.length - 1, Math.max(0, Math.floor(j + 0.5)));
  return m[k][0] + (j + 0.5 - k) * sure;
}
function lkGorunenZaman() {
  const r = gorunenDizi();
  if (!r || !Number.isFinite(r.from) || !Number.isFinite(r.to) || !durum.mumlar?.length) return null;
  return { sol: lkDiziZaman(r.from), sag: lkDiziZaman(r.to) };
}
const lkReplaySiniri = () => (durum.replay && typeof replaySaati === "function" ? replaySaati() : Infinity);

// ─── A: gerçekleşen tasfiyeler ───────────────────────────────────────────────
const lkA = {
  olaylar: null,     // { PARITE: [...] } (ilk kullanımda depodan okunur)
  akis: null, parite: null,
  durum: "yok",      // "yok" | "baglaniyor" | "bagli"
  basarisiz: 0,      // hiç açılamadan kopan art arda bağlantı
  kayitZaman: null,
  cizilen: 0,        // son karede çizilen daire (test)
  bozuk: false,
};

function lkOlaylarHepsi() {
  if (!lkA.olaylar) {
    const ham = typeof kayit !== "undefined" ? kayit.oku(LK_OLAY_ANAHTARI, {}) : {};
    const simdi = lkSimdiSn();
    lkA.olaylar = {};
    if (ham && typeof ham === "object" && !Array.isArray(ham)) {
      for (const [p, l] of Object.entries(ham)) { const b = lkOlayBudama(l, simdi); if (b.length) lkA.olaylar[p] = b; }
    }
  }
  return lkA.olaylar;
}
const lkOlaylar = (parite) => lkOlaylarHepsi()[parite] || [];

function lkOlaylariKaydet() {
  if (lkA.kayitZaman != null) { clearTimeout(lkA.kayitZaman); lkA.kayitZaman = null; }
  if (lkA.olaylar && typeof kayit !== "undefined") kayit.yaz(LK_OLAY_ANAHTARI, lkA.olaylar);
}
function lkKayitPlanla() {
  if (lkA.kayitZaman != null) return;
  lkA.kayitZaman = setTimeout(lkGuvenli(lkOlaylariKaydet), 2000);
}

function lkOlayGeldi(parite, olay) {
  const hepsi = lkOlaylarHepsi();
  hepsi[parite] = lkOlayEkle(hepsi[parite], olay, lkSimdiSn());
  lkKayitPlanla();
  lkKatmanIste();
  lkBilgiYaz();
}

function lkAkisKapat() {
  const a = lkA.akis;
  lkA.akis = null; lkA.parite = null; lkA.durum = "yok";
  if (a) lkGuvenli(() => a.kapat())();
}

function lkAkisKur() {
  const kaynak = lkKaynak(), parite = durum.parite;
  const ister = gosterge.acik(LK_KIMLIK) && LK_VADELI.has(parite) && !!kaynak && typeof kaynak.WebSocket === "function";
  if (!ister) { lkAkisKapat(); return; }
  if (lkA.akis && lkA.parite === parite) return;
  lkAkisKapat();
  lkA.parite = parite;
  lkA.durum = "baglaniyor";
  lkA.akis = lkAkis(parite, {
    olay: (o) => { if (lkA.parite === parite) lkOlayGeldi(parite, o); },
    durum: (ad, acildi) => {
      if (lkA.parite !== parite) return;
      if (ad === "baglandi") { lkA.durum = "bagli"; lkA.basarisiz = 0; }
      else if (ad === "koptu") {
        lkA.durum = "baglaniyor";
        if (!acildi && ++lkA.basarisiz >= 3) lkUyar("Likidasyon verisine ulaşılamadı", "Binance vadeli akışı (forceOrder) açılamadı; yeniden deneniyor.");
      }
      lkBilgiYaz();
    },
  }, kaynak);
}

function lkCiz(ctx, boyut) {
  lkA.cizilen = 0;
  if (lkA.bozuk || !gosterge.acik(LK_KIMLIK) || !durum.mumlar) return;
  const liste = lkOlaylar(durum.parite);
  const g = lkGorunenZaman();
  if (!liste.length || !g) return;
  const sinir = lkReplaySiniri(), sure = ZD[durum.zd];
  const zarar = masaRengi("zarar"), kazanc = masaRengi("kazanc");
  const renk = { 1: [masaRgba(zarar, 0.32), masaRgba(zarar, 0.75)], "-1": [masaRgba(kazanc, 0.32), masaRgba(kazanc, 0.75)] };
  ctx.lineWidth = 1;
  for (const o of liste) {
    if (o[0] >= sinir) break;
    if (o[0] < g.sol - sure || o[0] > g.sag + sure) continue;
    const x = lkZamanX(o[0]), y = mumSerisi.priceToCoordinate(o[1]);
    if (x == null || y == null) continue;
    const r = lkYaricap(o[1] * o[2]);
    if (x < -r || x > boyut.width + r || y < -r || y > boyut.height + r) continue;
    const [dolgu, kenar] = renk[o[3]];
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = dolgu; ctx.fill();
    ctx.strokeStyle = kenar; ctx.stroke();
    lkA.cizilen++;
  }
}

const lkKatmani = {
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
            try { lkCiz(ctx, mediaSize); } catch (e) { lkA.bozuk = true; hataBildir(LK_KIMLIK, e); }
            ctx.restore();
          });
        },
      }),
    }];
  },
};

function lkBilgiYaz() {
  if (typeof document === "undefined") return;
  const el = document.querySelector("#lk-bilgi");
  if (!el) return;
  let metin = "Kapalı";
  if (gosterge.acik(LK_KIMLIK)) {
    if (!LK_VADELI.has(durum.parite)) metin = "Bu parite için vadeli verisi yok";
    else {
      const n = lkOlaylar(durum.parite).length;
      const bag = lkA.durum === "bagli" ? "akış bağlı" : lkA.durum === "baglaniyor" ? "bağlanıyor…" : "bağlantı yok";
      metin = `${n.toLocaleString("tr-TR")} olay kayıtlı (son 7 gün) · ${bag}`;
    }
  }
  if (el.textContent !== metin) el.textContent = metin;
}

// ─── B: tahmini ısı haritası ─────────────────────────────────────────────────
const lkH = {
  veri: new Map(),       // "PARITE|periyot" → { oi, kline, oran, zaman (Date.now), surum }
  yukleniyor: new Set(),
  hata: null,            // son yükleme hatasının metni
  surum: 0,
  zamanlayici: null,
  model: null, modelAnahtar: "",
  modelBitis: 0, modelZaman: 0, // son modelin replay sınırı ve kurulma anı (ms); replayde kurmayı sıklaştırmamak için
  bekleyen: null,               // geciken kurma için zamanlayıcı (son istek kazanır)
  matris: null, matrisAnahtar: "",
  mesaj: "",             // menüdeki ve çizimdeki durum metni
  modelSayisi: 0,        // kurulan model sayısı (test)
  cizilen: 0,            // son karede çizilen bant (test)
  bozuk: false,
};
const lkhPeriyot = () => LK_PERIYOT[durum.zd] || "1h";
const lkhAnahtar = () => `${durum.parite}|${lkhPeriyot()}`;
const lkhEski = () => durum.replay && lkReplaySiniri() < lkSimdiSn() - LK_OI_SN;

async function lkhYukle(anahtar, parite, periyot) {
  const kaynak = lkKaynak();
  if (!kaynak || typeof kaynak.fetch !== "function" || lkH.yukleniyor.has(anahtar)) return;
  const ps = LK_PERIYOT_SN[periyot], eski = lkH.veri.get(anahtar);
  if (eski && Date.now() - eski.zaman < LK_YENILEME_MS - 1000) return;
  lkH.yukleniyor.add(anahtar);
  lkhBilgiYaz();
  try {
    const altSn = Math.floor((lkSimdiSn() - LK_OI_SN) / ps) * ps + ps;
    const son = (d) => (d && d.length ? d[d.length - 1][0] : altSn);
    const [oi, oran, kline] = await Promise.all([
      lkGeriyeSayfalar(`/futures/data/openInterestHist?symbol=${parite}&period=${periyot}`, eski ? son(eski.oi) : altSn, kaynak, lkOiCoz),
      lkGeriyeSayfalar(`/futures/data/takerlongshortRatio?symbol=${parite}&period=${periyot}`, eski ? son(eski.oran) : altSn, kaynak, lkOranCoz),
      lkMumlarGetir(parite, periyot, eski ? son(eski.kline) : altSn, kaynak),
    ]);
    const katil = (a, b, anahtarF) => {
      const m = new Map();
      for (const x of a || []) m.set(anahtarF(x), x);
      for (const x of b) m.set(anahtarF(x), x);
      return [...m.values()].filter((x) => x[0] >= altSn).sort((p, q) => p[0] - q[0]);
    };
    const ilk = (x) => x[0];
    lkH.veri.set(anahtar, {
      oi: katil(eski?.oi, oi, ilk), oran: katil(eski?.oran, oran, ilk), kline: katil(eski?.kline, kline, ilk),
      zaman: Date.now(), surum: ++lkH.surum,
    });
    lkH.hata = null;
  } catch (h) {
    lkH.hata = h && h.message ? h.message : String(h);
    if (eski) eski.zaman = Date.now(); // eski veriyle sürer; sonraki deneme 5 dakika sonra
    else lkH.veri.set(anahtar, null);
    lkUyar("Likidasyon verisi alınamadı", lkH.hata);
  } finally {
    lkH.yukleniyor.delete(anahtar);
    lkhKatmani.guncelle();
    lkhBilgiYaz();
  }
}

function lkhYukleGerekirse(zorla) {
  if (!gosterge.acik(LKH_KIMLIK) || !durum.mumlar || !LK_VADELI.has(durum.parite) || lkhEski()) return;
  const anahtar = lkhAnahtar();
  if (!zorla && lkH.veri.has(anahtar)) return;
  if (lkH.veri.get(anahtar) === null) lkH.veri.delete(anahtar);
  lkGuvenli(() => lkhYukle(anahtar, durum.parite, lkhPeriyot()))();
}

function lkhZamanlayici(acik) {
  if (!acik) { if (lkH.zamanlayici != null) { clearInterval(lkH.zamanlayici); lkH.zamanlayici = null; } return; }
  if (lkH.zamanlayici != null) return;
  lkH.zamanlayici = setInterval(lkGuvenli(() => {
    if (typeof document !== "undefined" && document.hidden) return;
    lkhYukleGerekirse(true);
  }), LK_YENILEME_MS);
}

// O anki model (önbellekli) ve durum metni.
function lkhModel() {
  if (!LK_VADELI.has(durum.parite)) return { mesaj: "Bu parite için vadeli verisi yok" };
  if (lkhEski()) return { mesaj: LKH_ESKI };
  const anahtar = lkhAnahtar(), v = lkH.veri.get(anahtar);
  if (!v) {
    if (!lkKaynak()) return { mesaj: "Bağlantı kapalı" };
    return { mesaj: lkH.yukleniyor.has(anahtar) ? "Yükleniyor…" : v === null ? "Veri alınamadı" : "Yükleniyor…" };
  }
  const periyot = lkhPeriyot(), ps = LK_PERIYOT_SN[periyot];
  const sinir = lkReplaySiniri();
  const bitis = Number.isFinite(sinir) ? Math.floor(sinir / ps) * ps : Infinity;
  const mAnahtar = `${anahtar}|${v.surum}|${bitis}`;
  if (mAnahtar !== lkH.modelAnahtar) {
    // Replay oynarken her yeni periyotta modeli baştan kurmak (1440 periyotta ~21 ms) akıcılığı bozar: aynı veriyle ve
    // ileriye doğru değişen sınırda en çok LK_KURMA_MS'de bir kurulur; arada eski (daha az bilen) model gösterilir,
    // gecikmiş yeniden çizim son sınırla kurar. Geri sarmada ya da veri değişince hemen kurulur (gelecek sızmaz).
    const simdiMs = Date.now(), bekle = LK_KURMA_MS - (simdiMs - lkH.modelZaman);
    const gecik = lkH.model && lkH.modelAnahtar.startsWith(`${anahtar}|${v.surum}|`) && bitis >= lkH.modelBitis && bekle > 0;
    if (gecik) {
      if (lkH.bekleyen == null) lkH.bekleyen = setTimeout(() => { lkH.bekleyen = null; lkhKatmani.guncelle(); }, bekle);
    } else {
      if (lkH.bekleyen != null) { clearTimeout(lkH.bekleyen); lkH.bekleyen = null; }
      lkH.model = lkModelKur(v.oi, v.kline, v.oran, { periyot: ps, bitis });
      lkH.modelAnahtar = mAnahtar;
      lkH.modelBitis = bitis;
      lkH.modelZaman = simdiMs;
      lkH.matrisAnahtar = "";
      lkH.modelSayisi++;
    }
  }
  const model = lkH.model;
  if (!model.zamanlar.length) return { mesaj: durum.replay ? LKH_ESKI : "Veri yok" };
  return { model, mesaj: `${model.zamanlar.length.toLocaleString("tr-TR")} periyot (${periyot}) · tahmin` };
}

function lkhCiz(ctx, boyut) {
  lkH.cizilen = 0;
  if (lkH.bozuk || !gosterge.acik(LKH_KIMLIK) || !durum.mumlar) return;
  const { model, mesaj } = lkhModel();
  if (mesaj !== lkH.mesaj) { lkH.mesaj = mesaj; lkhBilgiYaz(); }
  if (!model) { lkhEtiket(ctx, mesaj); return; }
  lkhBantlar(ctx, boyut, model);
  lkhEtiket(ctx, "");
}

// Görünen sütun × kova bantları (lkhCiz'den).
function lkhBantlar(ctx, boyut, model) {
  const g = lkGorunenZaman();
  if (!g) return;
  const z = model.zamanlar, ps = model.periyot, N = z.length;
  // Görünen sütunlar: t + ps > sol ve t < sag (son sütun grafiğin sağ kenarına kadar uzar).
  let lo = 0, hi = N;
  while (lo < hi) { const o = (lo + hi) >> 1; if (z[o] + ps > g.sol) hi = o; else lo = o + 1; }
  let c0 = lo;
  lo = 0; hi = N;
  while (lo < hi) { const o = (lo + hi) >> 1; if (z[o] < g.sag) lo = o + 1; else hi = o; }
  const c1 = lo - 1;
  if (c0 >= N) c0 = N - 1; // görünüm son sütunun sağında: son sütunun bandı yine kenara uzar
  if (c1 < c0) return;
  const pUst = mumSerisi.coordinateToPrice(0), pAlt = mumSerisi.coordinateToPrice(boyut.height);
  if (!Number.isFinite(pUst) || !Number.isFinite(pAlt) || !(pUst > pAlt)) return;
  const adim = lkGuzelAdim((pUst - pAlt) / LK_KOVA_BOLEN);
  const pay = (pUst - pAlt) / 2, blok = adim * 20;
  const qa = Math.floor((pAlt - pay) / blok) * blok, qu = Math.ceil((pUst + pay) / blok) * blok;
  const mAnahtar = `${lkH.modelAnahtar}|${c0}|${c1}|${adim}|${qa}|${qu}`;
  if (mAnahtar !== lkH.matrisAnahtar) {
    lkH.matris = lkMatris(model, { adim, pAlt: qa, pUst: qu, c0, c1 });
    lkH.matrisAnahtar = mAnahtar;
  }
  const m = lkH.matris;
  if (!m.kovaSayisi || !(m.enBuyuk > 0)) return;
  // Kovaların y'si ve sütunların x'i bir kez.
  const ys = new Float64Array(m.kovaSayisi + 1);
  for (let k = 0; k <= m.kovaSayisi; k++) ys[k] = mumSerisi.priceToCoordinate((m.taban + k) * m.adim) ?? NaN;
  const xs = new Float64Array(m.zamanlar.length + 1);
  for (let c = 0; c < m.zamanlar.length; c++) xs[c] = lkZamanX(m.zamanlar[c]) ?? NaN;
  xs[m.zamanlar.length] = c1 === N - 1 ? boyut.width : lkZamanX(m.zamanlar[m.zamanlar.length - 1] + ps) ?? NaN;
  // Opaklık 16 kademe (yoğunluğun 0,6. kuvvetiyle); her kademe tek dolgu.
  const KADEME = 16, yollar = Array.from({ length: KADEME + 1 }, () => []);
  for (let c = 0; c < m.zamanlar.length; c++) {
    const x0 = Math.round(xs[c]), x1 = Math.round(xs[c + 1]);
    if (!(x1 > x0) || x1 < 0 || x0 > boyut.width) continue;
    if (!(m.sutunEnBuyuk[c] > 0)) continue;
    for (let k = 0, o = c * m.kovaSayisi; k < m.kovaSayisi; k++) {
      const v = m.degerler[o + k] / m.enBuyuk;
      if (v < 0.02) continue;
      const ya = ys[k], yu = ys[k + 1];
      if (!Number.isFinite(ya) || !Number.isFinite(yu) || ya < 0 || yu > boyut.height) continue;
      const kd = Math.max(1, Math.ceil(KADEME * Math.pow(v, 0.6)));
      yollar[kd].push(x0, Math.round(yu), x1 - x0, Math.max(1, Math.round(ya) - Math.round(yu)));
    }
  }
  const vurgu = masaRengi("vurgu");
  for (let kd = 1; kd <= KADEME; kd++) {
    const l = yollar[kd];
    if (!l.length) continue;
    ctx.fillStyle = masaRgba(vurgu, 0.04 + (0.5 * kd) / KADEME);
    ctx.beginPath();
    for (let a = 0; a < l.length; a += 4) ctx.rect(l[a], l[a + 1], l[a + 2], l[a + 3]);
    ctx.fill();
    lkH.cizilen += l.length / 4;
  }
}

// Sol üstte "tahmin" etiketi (bantların üstünde, mumların altında: aynı bottom katmanında en son).
function lkhEtiket(ctx, mesaj) {
  const metin = `Likidasyon ısı haritası · tahmin${mesaj ? " · " + mesaj : ""}`;
  ctx.font = `11px ${YAZI_TIPI}`;
  ctx.textBaseline = "top";
  const w = ctx.measureText(metin).width;
  ctx.fillStyle = masaRgba(renkler().zemin, 0.8);
  ctx.fillRect(4, 4, w + 8, 17);
  ctx.fillStyle = renkler().yazi;
  ctx.fillText(metin, 8, 7);
}

// Mumların ARKASINDA: zOrder "bottom" (seriler ve mumlar bunun üstüne çizilir).
const lkhKatmani = {
  guncelle: () => {},
  attached({ requestUpdate }) { this.guncelle = requestUpdate; },
  detached() {},
  updateAllViews() {},
  paneViews() {
    return [{
      zOrder: () => "bottom",
      renderer: () => ({
        draw(hedef) {
          hedef.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
            ctx.save();
            try { lkhCiz(ctx, mediaSize); } catch (e) { lkH.bozuk = true; hataBildir(LKH_KIMLIK, e); }
            ctx.restore();
          });
        },
      }),
    }];
  },
};

function lkhBilgiYaz() {
  if (typeof document === "undefined") return;
  const el = document.querySelector("#lkh-bilgi");
  if (!el) return;
  const metin = gosterge.acik(LKH_KIMLIK) && durum.mumlar ? lkhModel().mesaj : "Kapalı";
  lkH.mesaj = metin;
  if (el.textContent !== metin) el.textContent = metin;
}

const lkKatmanIste = typeof kareBirlestir === "function" ? kareBirlestir(LK_KIMLIK, () => lkKatmani.guncelle()) : () => lkKatmani.guncelle();

// ─── Kayıt ───────────────────────────────────────────────────────────────────
if (lkSayfada) {
  mumSerisi.attachPrimitive(lkhKatmani);
  mumSerisi.attachPrimitive(lkKatmani);
  dinle(window, "pagehide", () => lkOlaylariKaydet(), LK_KIMLIK);

  gosterge.ekle({
    kimlik: LK_KIMLIK, ad: "Likidasyonlar (gerçekleşen)", kod: "LIQ", tur: "akis", sira: 70, varsayilanAcik: false,
    kur() {
      lkA.bozuk = false;
      lkAkisKur();
      lkKatmani.guncelle();
      lkBilgiYaz();
    },
    pencere() { lkKatmani.guncelle(); },
    mum() { lkKatmani.guncelle(); },
    sonMum() {},
    tema() { lkKatmani.guncelle(); },
    menu(kap) {
      kap.innerHTML = `<div class="gosterge-bas">
          ${gosterge.anahtar(LK_KIMLIK, "var(--m-zarar)", "Likidasyonlar")}
          <span class="gosterge-not">gerçekleşen</span>
        </div>
        <p id="lk-bilgi" class="gosterge-not">Kapalı</p>
        <p id="lk-not" class="gosterge-not">${LK_NOT_OLAY}. Daire: long tasfiyesi kırmızı, short yeşil; alanı tutarla orantılı.</p>`;
    },
    menuYaz: lkBilgiYaz,
  });

  gosterge.ekle({
    kimlik: LKH_KIMLIK, ad: "Likidasyon Isı Haritası (tahmin)", kod: "LIQ HM", tur: "akis", sira: 71, varsayilanAcik: false,
    kur() {
      lkH.bozuk = false;
      const acik = gosterge.acik(LKH_KIMLIK);
      lkhZamanlayici(acik);
      if (acik) lkhYukleGerekirse(false);
      lkhKatmani.guncelle();
      lkhBilgiYaz();
    },
    pencere() { lkhKatmani.guncelle(); },
    mum() { lkhKatmani.guncelle(); },
    sonMum() {},
    tema() { lkhKatmani.guncelle(); },
    menu(kap) {
      kap.innerHTML = `<div class="gosterge-bas">
          ${gosterge.anahtar(LKH_KIMLIK, "var(--m-vurgu)", "Likidasyon ısı haritası")}
          <span class="gosterge-not">tahmin</span>
        </div>
        <p id="lkh-bilgi" class="gosterge-not">Kapalı</p>
        <p id="lkh-not" class="gosterge-not">Tahmin, gerçek veri değil: açık pozisyon artışı ve kaldıraç kademelerinden
          (10x–100x) hesaplanan olası tasfiye fiyatları. Yalnız vadeli pariteler, son 30 gün.</p>`;
    },
    menuYaz: lkhBilgiYaz,
  });
}

modulHazir("likidasyon");
