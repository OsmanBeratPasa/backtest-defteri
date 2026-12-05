"use strict";

// Defter (index.html) ve Replay (replay.html) sayfalarının ikisinin de kullandığı kod.
// R ve maliyet hesabı tek yerde dursun diye burada: iki sayfa aynı işlemi aynı sayıyla görür.

// ─── Sabitler ────────────────────────────────────────────────────────────────
// Her işlemden düşülen gidiş-dönüş maliyet, fiyatın oranı olarak. Osman'ın kararı (2026-12-01): maliyet yok,
// net R = brüt R; stopta çıkış tam −1R. Önce sabit %1'di. İleride ücret eklemek istenirse yalnız bu sayı değişir.
const MALIYET = 0;
// Etiketlerde görünen hali: "%0".
const MALIYET_ETIKETI = "%" + (MALIYET * 100).toLocaleString("tr-TR", { maximumFractionDigits: 4 });
// Bu sayının altındaki örneklemde sonuç şanstan ayırt edilemez; uyarı gösterilir.
const ORNEKLEM_ESIGI = 30;
const DEPO_ANAHTARI = "backtest-defteri-v1";
const VARSAYILAN_PARITELER = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "EURUSD", "GBPUSD", "XAUUSD", "NAS100", "DXY"];
// Binance'te olan pariteler (Tur 29). EURUSD forex: verisi Dukascopy'den (veri_forex.py), canlı mod, footprint ve
// likidasyon yalnız bu kümede çalışır.
const BINANCE_PARITELERI = new Set(["BTCUSDT", "ETHUSDT", "SOLUSDT"]);
// Verisi OANDA'dan (veri_oanda.py, Tur 40) gelenler; kalan forex (EURUSD, DXY) Dukascopy'den (veri_forex.py).
const OANDA_PARITELERI = new Set(["XAUUSD", "GBPUSD", "NAS100"]);
// Fiyatın ondalık basamağı; listede olmayan parite 2 (USDT kriptolar).
// DXY (Tur 35): ABD dolar endeksi, Dukascopy'nin DOLLARIDXUSD'si; forex gibi NY+7 seans saatinde, 3 basamak.
// Tur 39: GBPUSD 5 basamak; XAUUSD (altın) ve NAS100 (Nasdaq 100 CFD'si, Dukascopy USATECHIDXUSD) 2 basamak.
const PARITE_ONDALIK = { EURUSD: 5, GBPUSD: 5, XAUUSD: 2, NAS100: 2, DXY: 3 };
// Lotla işlem gören paritelerde 1 lotun birimi (risk panelinde "… lot" yazar): forex 100.000 birim, altın 100 ons.
// DXY ve NAS100 endekstir, lot yazılmaz.
const PARITE_LOT = { EURUSD: 100000, GBPUSD: 100000, XAUUSD: 100 };
const pariteOndalik = (p) => PARITE_ONDALIK[p] ?? 2;

// ─── Saat: UTC ve forex seans saati (Tur 30) ─────────────────────────────────
// Kripto verisinin saati UTC. Forex verisi (veri_forex.py) "seans saati"nde: New York saati + 7. Böylece New York
// 17:00 kapanışı 00:00'a düşer ve uygulamanın bütün UTC hizalı kova hesabı (1D, 4h, 1W, oluşan mum, VWAP günü)
// değişmeden TradingView'in forex günlüğünü verir: gün NY 17:00'de kapanır, Pazar mumu yoktur. (MT4 brokerlarının
// GMT+2 / yazın GMT+3 sunucu saati de budur.) Bu bölümdeki yaz saati kuralı veri_forex.py'deki ile aynı olmalı.
const SEANS_KAYMASI = 7 * 3600;
const NY_YAZ_SAATI = new Map();
// ABD yaz saati (2007'den beri): Mart'ın 2. Pazarı 02:00 EST (07:00 UTC) → Kasım'ın 1. Pazarı 02:00 EDT (06:00 UTC).
function nyYazAraligi(yil) {
  if (!NY_YAZ_SAATI.has(yil)) {
    const pazar = (ay, kacinci) => 1 + ((7 - new Date(Date.UTC(yil, ay, 1)).getUTCDay()) % 7) + 7 * (kacinci - 1);
    NY_YAZ_SAATI.set(yil, [Date.UTC(yil, 2, pazar(2, 2), 7) / 1000, Date.UTC(yil, 10, pazar(10, 1), 6) / 1000]);
  }
  return NY_YAZ_SAATI.get(yil);
}
// New York'un UTC'den farkı (sn) gerçek UTC anı t'de: yazın −4 saat, kışın −5 saat.
function nyFarki(t) {
  const [bas, son] = nyYazAraligi(new Date(t * 1000).getUTCFullYear());
  return t >= bas && t < son ? -4 * 3600 : -5 * 3600;
}
const forexMi = (p) => !BINANCE_PARITELERI.has(p);
// Paritenin grafik saatinin gerçek UTC'den farkı (sn), gerçek an t'de. Kripto 0; forex +2 ya da +3 saat.
const pariteSaatFarki = (p, t) => (forexMi(p) ? nyFarki(t) + SEANS_KAYMASI : 0);
// Grafik saati → gerçek UTC. Yaz saati değişimi hafta sonuna (forex kapalı) denk geldiği için 2,5 saatlik tahmin yeter.
const gercekZaman = (p, T) => (forexMi(p) ? T - pariteSaatFarki(p, T - 9000) : T);
// Paritenin grafik saatini başka paritenin grafik saatine çevirir (replay saati parite değişince kaymasın).
const pariteSaatCevir = (eski, yeni, T) => { const g = gercekZaman(eski, T); return g + pariteSaatFarki(yeni, g); };
// Grafik saati → New York yerel saati (sn, "duvar saati" UTC gibi okunur) ve tersi.
const nySaati = (p, T) => (forexMi(p) ? T - SEANS_KAYMASI : T + nyFarki(T));
const nydenGrafik = (p, ny) => (forexMi(p) ? ny + SEANS_KAYMASI : ny - nyFarki(ny + 16200));
// Grafikteki saatlerin adı: "UTC" ya da "NY+7".
const pariteSaatAdi = (p) => (forexMi(p) ? "NY+7" : "UTC");

const $ = (s) => document.querySelector(s);

// ─── Depo ────────────────────────────────────────────────────────────────────
// İki sayfa aynı tarayıcı deposunu paylaşır. Bir sayfa yazınca öbürü "storage" olayıyla
// haberdar olur ve kendi kopyasını yeniler; yoksa eski kopyasıyla yazıp yeni işlemi silebilirdi.
function depoOku() {
  try {
    const ham = localStorage.getItem(DEPO_ANAHTARI);
    if (ham) {
      const v = JSON.parse(ham);
      if (Array.isArray(v.stratejiler) && Array.isArray(v.islemler)) return v;
    }
  } catch (e) {
    console.warn("Depo okunamadı:", e);
  }
  return { stratejiler: [], islemler: [] };
}

function depoYaz(v) {
  try {
    localStorage.setItem(DEPO_ANAHTARI, JSON.stringify(v));
    return true;
  } catch (e) {
    bildir("Kaydedilemedi: tarayıcı deposu dolu ya da kapalı. Dışa aktararak yedek al.", "error");
    return false;
  }
}

const yeniId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ─── Hesap ───────────────────────────────────────────────────────────────────
// 1R = giriş ile stop arasındaki mesafe. Brüt R = (çıkış − giriş) ÷ 1R, short'ta işaret ters.
// Maliyet R = MALIYET × giriş ÷ 1R: yüzde maliyetin, bu işlemin risk birimi cinsinden karşılığı.
// maliyetOrani yalnız testler için: maliyet mekanizması MALIYET 0 iken de sınanabilsin.
function hesapla(i, maliyetOrani = MALIYET) {
  const risk = Math.abs(i.giris - i.stop);
  const yon = i.yon === "long" ? 1 : -1;
  const brut = (yon * (i.cikis - i.giris)) / risk;
  const maliyet = (maliyetOrani * i.giris) / risk;
  const planRR = i.hedef != null ? (yon * (i.hedef - i.giris)) / risk : null;
  return { risk, brut, maliyet, net: brut - maliyet, planRR };
}

// Replay tarihine göre sırala; aynı gündekileri giriliş sırasına göre.
const kronolojik = (a, b) => a.tarih.localeCompare(b.tarih) || a.olusturma - b.olusturma;

// ─── Biçim ───────────────────────────────────────────────────────────────────
// Biçimleyici bir kez kurulur: toLocaleString her çağrıda aynısını yeniden kuruyordu (replay'de açık işlemin
// kutusu ve kartı her karede birkaç R yazıyor). Çıktı aynı: toLocaleString de bu ayarlarla bunu kullanır.
const R_BICIMI = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function fmtR(r) {
  if (r == null || !isFinite(r)) return "—";
  const isaret = r > 0.004 ? "+" : r < -0.004 ? "−" : "";
  return isaret + R_BICIMI.format(Math.abs(r)) + "R";
}
const fmtYuzde = (x) => (x == null ? "—" : "%" + Math.round(x * 100));
const fmtFiyat = (x) => (x == null ? "—" : x.toLocaleString("tr-TR", { maximumFractionDigits: 8 }));
const renk = (r) => (r > 0.004 ? "text-success" : r < -0.004 ? "text-error" : "");

function kacis(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// Virgül varsa Türkçe yazım sayılır (67.250,5); yoksa nokta ondalıktır (0.0325).
function sayiOku(s) {
  const t = String(s ?? "").trim().replace(/\s/g, "");
  if (!t) return NaN;
  const x = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
  return Number(x);
}

const guvenliLink = (u) => typeof u === "string" && /^https?:\/\//i.test(u);

// ─── Bildirim ────────────────────────────────────────────────────────────────
// Defter ve Günlük: mesaj id="toast" olan kutuya (üst çubuktaki durum satırı) yazılır.
// Replay kendi hedefini tanımlar (js/olaylar.js bildirimHedefi): orada bildirim grafiğin üstünde çıkmaz; olaylar
// sağ sütundaki listeye, kısa mesajlar alt şeride gider. Hedef yoksa ve sayfada #toast da yoksa konsola yazılır.
function bildir(mesaj, tur = "success") {
  if (typeof window.bildirimHedefi === "function") return window.bildirimHedefi(mesaj, tur);
  if (!$("#toast")) { console.warn(`[bildirim] ${mesaj}`); return; }
  const el = document.createElement("div");
  el.className = `alert alert-${tur} alert-soft text-sm shadow-sm`;
  el.textContent = mesaj;
  $("#toast").appendChild(el);
  setTimeout(() => el.remove(), 3000);
}
