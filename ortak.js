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
const VARSAYILAN_PARITELER = ["BTCUSDT", "ETHUSDT", "SOLUSDT"];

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
