"use strict";

// Defter: tarayıcı deposu. Anahtar ve biçim ortak.js'teki gibi (DEPO_ANAHTARI = "backtest-defteri-v1"); replay
// aynı kaydı yazar. Bu dosya ek olarak okur:
//   backtest-replay-cizimler   (yalnızca okunur) kapanmış pozisyonların giriş/çıkış zamanı, işlem kimliğiyle
//   backtest-defter-ayar       defter sayfasının kendi küçük ayarı: { sekme, siralama, sonYedek }
//
// Güvenlik: depodaki defter JSON olarak okunamıyorsa sayfa SALT OKUNUR açılır ve depoya hiçbir şey yazmaz
// (eski sayfa boş bir defterle üstüne yazıyordu). Tek tek okunamayan kayıtlar silinmez: ham dizide yerinde
// durur, hesaba katılmaz, sayılıp bildirilir; yazarken aynen geri yazılır.

const DF_CIZIM_ANAHTARI = "backtest-replay-cizimler";
const DF_AYAR_ANAHTARI = "backtest-defter-ayar";

// Döner: { durum: "bos" | "tamam" | "bozuk", ham: { stratejiler, islemler, …tanımadığımız alanlar }, metin }
function dfDepoOku() {
  let metin = null;
  try { metin = localStorage.getItem(DEPO_ANAHTARI); } catch { /* depo kapalı */ }
  if (metin == null) return { durum: "bos", ham: { stratejiler: [], islemler: [] }, metin: null };
  try {
    const v = JSON.parse(metin);
    if (v && typeof v === "object" && !Array.isArray(v) && (Array.isArray(v.islemler) || Array.isArray(v.stratejiler))) {
      if (!Array.isArray(v.islemler)) v.islemler = [];
      if (!Array.isArray(v.stratejiler)) v.stratejiler = [];
      return { durum: "tamam", ham: v, metin };
    }
  } catch { /* aşağıda bozuk */ }
  return { durum: "bozuk", ham: { stratejiler: [], islemler: [] }, metin };
}

function dfCizimDeposu() {
  try { return JSON.parse(localStorage.getItem(DF_CIZIM_ANAHTARI)) || null; } catch { return null; }
}

function dfAyarOku() {
  try {
    const v = JSON.parse(localStorage.getItem(DF_AYAR_ANAHTARI));
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch { return {}; }
}
function dfAyarYaz(a) {
  try { localStorage.setItem(DF_AYAR_ANAHTARI, JSON.stringify(a)); } catch { /* ayar önemsiz */ }
}
