"use strict";

// Günlüğün tarayıcı deposu (localStorage). Defter'in anahtarlarıyla çakışmasın diye hepsi "gunluk." ile başlar.
//
//   gunluk.veri   { surum, islemler: [işlem], gunNotlari: { "YYYY-MM-DD": { metin, guncelleme } },
//                   haftalar: { pazartesi: { enIyi, enPahali, degisiklik, guncelleme } }, etiketler: [kendi hata etiketleri] }
//   gunluk.ayar   { bakiye: { demo, funded, gercek }, paraBirimi, sonYedek (ms), sonHesap, gorunum }
//   gunluk.bozuk  yalnızca gerekirse: açılışta ayıklanan bozuk kayıtlar [{ zaman, tur, kayit }] (silinmesin diye)
//
// Resimler burada değil, IndexedDB'de (js/gunluk/resim.js); işlem yalnızca resmin kimliğini tutar.
// Bozuk kayıt sayfayı çökertmez: JSON'ı okunamayan depo ya da tek tek bozuk kayıtlar gunluk.bozuk'a taşınır,
// geri kalanı açılır. Depo daha yeni bir sürümle yazılmışsa (surum > GN_SURUM) salt okunur açılır; üstüne
// yazmak yeni sürümün alanlarını silerdi.

const GN_ANAHTAR = { veri: "gunluk.veri", ayar: "gunluk.ayar", bozuk: "gunluk.bozuk" };

function gnAyarDuzelt(h) {
  const a = h && typeof h === "object" && !Array.isArray(h) ? h : {};
  const b = a.bakiye && typeof a.bakiye === "object" ? a.bakiye : {};
  const pozitif = (x) => (typeof x === "number" && Number.isFinite(x) && x > 0 ? x : null);
  return {
    bakiye: { demo: pozitif(b.demo), funded: pozitif(b.funded), gercek: pozitif(b.gercek) },
    paraBirimi: typeof a.paraBirimi === "string" && a.paraBirimi.trim() ? a.paraBirimi.trim().slice(0, 8) : "USD",
    sonYedek: typeof a.sonYedek === "number" && Number.isFinite(a.sonYedek) ? a.sonYedek : null,
    sonHesap: GN_HESAPLAR.includes(a.sonHesap) ? a.sonHesap : "demo",
    gorunum: ["akis", "takvim", "ozet"].includes(a.gorunum) ? a.gorunum : "akis",
  };
}

// Yerel saatle "YYYY-MM-DDTHH:MM" ve "YYYY-MM-DD".
function gnSimdi(t = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}T${p(t.getHours())}:${p(t.getMinutes())}`;
}
const gnBugun = () => gnSimdi().slice(0, 10);
const gnYeniId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const gnDepo = {
  veri: gnBosVeri(),
  ayar: gnAyarDuzelt(null),
  salt: false,      // true: yazılmaz (depo okunamadı ya da daha yeni sürümle yazılmış)
  uyari: "",        // açılışta gösterilecek tek satır

  yukle() {
    this.salt = false;
    this.uyari = "";
    let ham, ayarHam;
    try {
      ham = localStorage.getItem(GN_ANAHTAR.veri);
      ayarHam = localStorage.getItem(GN_ANAHTAR.ayar);
    } catch {
      this.salt = true;
      this.uyari = "Tarayıcı deposu açılamıyor; bu oturumda kayıt tutulamaz.";
      return;
    }
    try { this.ayar = gnAyarDuzelt(ayarHam ? JSON.parse(ayarHam) : null); } catch { this.ayar = gnAyarDuzelt(null); }

    if (ham == null) { this.veri = gnBosVeri(); return; }
    let nesne;
    try { nesne = JSON.parse(ham); } catch {
      // JSON bozuk: ham metin olduğu gibi saklanır, günlük boş açılır.
      if (this.karantina([{ tur: "ham", kayit: ham }])) {
        this.veri = gnBosVeri();
        this.kaydet();
        this.uyari = "Günlük deposu okunamadı; ham hâli gunluk.bozuk anahtarına taşındı ve boş bir günlük açıldı.";
      } else {
        this.veri = gnBosVeri();
        this.salt = true;
        this.uyari = "Günlük deposu okunamadı ve yedeği alınamadı; üstüne yazılmasın diye kayıt kapalı.";
      }
      return;
    }
    const { veri, bozuk } = gnVeriDuzelt(nesne);
    this.veri = veri;
    if (nesne && nesne.surum > GN_SURUM) {
      this.salt = true;
      this.uyari = "Bu günlük daha yeni bir sürümle yazılmış; bozulmasın diye yalnızca okunuyor.";
      return;
    }
    if (bozuk.length) {
      if (this.karantina(bozuk)) {
        this.kaydet();
        this.uyari = `${bozuk.length} bozuk kayıt ayıklandı (silinmedi, gunluk.bozuk anahtarında duruyor).`;
      } else {
        this.salt = true;
        this.uyari = "Bozuk kayıtlar ayıklanamadı; üstüne yazılmasın diye kayıt kapalı.";
      }
    }
  },

  // Bozuk kayıtları gunluk.bozuk'a ekler. Oradaki kayıt da bozuksa o da korunur (ilk eleman olarak).
  karantina(liste) {
    try {
      const eskiHam = localStorage.getItem(GN_ANAHTAR.bozuk);
      let eski = [];
      if (eskiHam) { try { eski = JSON.parse(eskiHam); } catch { eski = [{ tur: "ham", kayit: eskiHam }]; } }
      if (!Array.isArray(eski)) eski = [{ tur: "eski", kayit: eski }];
      const zaman = Date.now();
      localStorage.setItem(GN_ANAHTAR.bozuk, JSON.stringify([...eski, ...liste.map((b) => ({ zaman, ...b }))]));
      return true;
    } catch { return false; }
  },

  kaydet() {
    if (this.salt) { bildir("Günlük salt okunur açıldı; değişiklik kaydedilmedi.", "warning"); return false; }
    try {
      localStorage.setItem(GN_ANAHTAR.veri, JSON.stringify(this.veri));
      return true;
    } catch {
      bildir("Kaydedilemedi: tarayıcı deposu dolu ya da kapalı. Yedek alıp eski kayıtları temizle.", "error");
      return false;
    }
  },
  ayarYaz(degisiklik) {
    Object.assign(this.ayar, degisiklik);
    this.ayar = gnAyarDuzelt(this.ayar);
    try { localStorage.setItem(GN_ANAHTAR.ayar, JSON.stringify(this.ayar)); return true; } catch { return false; }
  },

  // ─── Değişiklikler (hepsi kaydeder ve "gn:veri" olayını yayar) ──────────────
  islemBul(id) { return this.veri.islemler.find((i) => i.id === id) || null; },
  islemKaydet(islem) {
    const temiz = gnIslemDuzelt({ ...islem, guncelleme: Date.now() });
    if (!temiz) return null;
    const k = this.veri.islemler.findIndex((i) => i.id === temiz.id);
    const once = k >= 0 ? this.veri.islemler[k] : null;
    if (k >= 0) this.veri.islemler[k] = temiz; else this.veri.islemler.push(temiz);
    if (!this.kaydet()) {
      if (once) this.veri.islemler[k] = once; else this.veri.islemler.pop();
      return null;
    }
    olay.yay("gn:veri");
    return temiz;
  },
  islemSil(id) {
    const once = this.veri.islemler;
    this.veri.islemler = once.filter((i) => i.id !== id);
    if (!this.kaydet()) { this.veri.islemler = once; return false; }
    olay.yay("gn:veri");
    return true;
  },
  // sessiz: olay yayılmaz (yazı kutusu ana alandayken yeniden çizim odağı kaçırmasın; çağıran kendisi çizer).
  notYaz(gun, metin, { sessiz = false } = {}) {
    const once = this.veri.gunNotlari[gun];
    if (String(metin).trim()) this.veri.gunNotlari[gun] = { metin: String(metin).slice(0, 5000), guncelleme: Date.now() };
    else delete this.veri.gunNotlari[gun];
    if (!this.kaydet()) { if (once) this.veri.gunNotlari[gun] = once; else delete this.veri.gunNotlari[gun]; return false; }
    if (!sessiz) olay.yay("gn:veri");
    return true;
  },
  haftaYaz(hafta, alanlar, { sessiz = false } = {}) {
    const once = this.veri.haftalar[hafta];
    const yeni = gnHaftaDuzelt({ ...(once || {}), ...alanlar, guncelleme: Date.now() });
    if (!yeni.enIyi.trim() && !yeni.enPahali.trim() && !yeni.degisiklik.trim()) delete this.veri.haftalar[hafta];
    else this.veri.haftalar[hafta] = yeni;
    if (!this.kaydet()) { if (once) this.veri.haftalar[hafta] = once; else delete this.veri.haftalar[hafta]; return false; }
    if (!sessiz) olay.yay("gn:veri");
    return true;
  },
  etiketEkle(ad) {
    const e = String(ad).trim().slice(0, 40);
    if (!e) return null;
    const var_ = [...GN_HATALAR, ...this.veri.etiketler].find((x) => gnKucuk(x) === gnKucuk(e));
    if (var_) return var_;
    this.veri.etiketler.push(e);
    this.kaydet();
    return e;
  },
  etiketSil(ad) {
    this.veri.etiketler = this.veri.etiketler.filter((e) => e !== ad);
    this.kaydet();
    olay.yay("gn:veri");
  },
  // Formda gösterilecek hata etiketleri: hazır olanlar + kendi eklediklerin + eski işlemlerde geçenler.
  etiketler() {
    const s = [...GN_HATALAR, ...this.veri.etiketler];
    for (const i of this.veri.islemler) for (const e of i.hatalar) if (!s.some((x) => gnKucuk(x) === gnKucuk(e))) s.push(e);
    return s;
  },
  bosMu() { return !this.veri.islemler.length && !Object.keys(this.veri.gunNotlari).length; },
};

modulHazir("gunluk-depo");
