"use strict";

// Çekirdek: hata yalıtımı, olay yolu, tarayıcı deposu, modül kaydı. ortak.js'ten sonra, replay sayfasındaki
// bütün öbür dosyalardan önce yüklenir.
//
// Amaç: bir parça (bir çizim aracı, bir gösterge, bir düğmenin işlevi) hata verirse yalnızca o parça dursun,
// sayfanın geri kalanı çalışmaya devam etsin. Bunun için parçalar birbirini doğrudan çağırmaz; buradaki
// üç kapıdan geçer ve her kapı çağırdığı işlevi tek tek korur:
//   olay.dinle / olay.yay   parçalar arası haberleşme ("mum", "kurulum", "pencere", …)
//   dinle(öğe, olay, f)     fare ve klavye dinleyicileri
//   guvenli(modül, f)       geri kalan her şey (zamanlayıcı, çizim işlevi, geri çağırma)
// Yakalanan hata hataBildir'e gider: konsola yazılır, listede tutulur, kullanıcıya kısa bir bildirim çıkar.

// ─── Hata ────────────────────────────────────────────────────────────────────
const hatalar = [];              // son hatalar: { zaman, modul, mesaj, yigin }; konsoldan bakılabilir
const HATA_SINIRI = 50;
const HATA_BILDIRIM_ARASI = 10000; // aynı modül bu süre (ms) içinde ikinci kez bildirim çıkarmaz
const hataBildirimZamani = new Map();

function hataBildir(modul, hata) {
  const mesaj = hata?.message || String(hata);
  hatalar.push({ zaman: Date.now(), modul, mesaj, yigin: hata?.stack || "" });
  if (hatalar.length > HATA_SINIRI) hatalar.shift();
  console.error(`[${modul}]`, hata);
  // Her karede yinelenen bir hata (ör. bozuk bir çizim) ekranı bildirimle doldurmasın.
  const simdi = Date.now();
  if (simdi - (hataBildirimZamani.get(modul) || 0) >= HATA_BILDIRIM_ARASI) {
    hataBildirimZamani.set(modul, simdi);
    try { bildir(`"${modul}" hata verdi; sayfanın geri kalanı çalışıyor. (${mesaj})`, "warning"); }
    catch { /* bildirim kutusu da çalışmıyorsa konsol yeter */ }
  }
  // Etkileşim parçaları (ör. fare) burada kendini toparlar: yarım sürükleme, kapalı kalmış kaydırma.
  for (const d of olay._liste("hata")) {
    try { d.f(modul, hata); } catch (e) { console.error("[hata dinleyicisi]", e); }
  }
}

// f'yi korumalı hâle getirir: hata verirse bildirilir ve `yedek` döner. Söz (Promise) dönen işlevlerde
// sözün reddi de yakalanır.
function guvenli(modul, f, yedek) {
  return function (...args) {
    try {
      const s = f.apply(this, args);
      if (s && typeof s.then === "function") return s.catch((e) => { hataBildir(modul, e); return yedek; });
      return s;
    } catch (e) {
      hataBildir(modul, e);
      return yedek;
    }
  };
}

// ─── Olay yolu ───────────────────────────────────────────────────────────────
// Parçalar arası haberleşme. Bir dinleyici hata verirse sıradakiler yine çalışır: ör. bir gösterge
// patlasa da açık işlemin stop/hedef kontrolü o mumda yapılır.
// Kullanılan olaylar GELISTIRME.md'de listeli ("mum", "kurulum", "pencere", "hata", …).
const olay = {
  _d: new Map(),
  _liste(ad) { return this._d.get(ad) || []; },
  // Dinlemeyi bırakan işlevi döndürür.
  dinle(ad, f, modul = "?") {
    if (!this._d.has(ad)) this._d.set(ad, []);
    this._d.get(ad).push({ f, modul });
    return () => this._d.set(ad, this._liste(ad).filter((d) => d.f !== f));
  },
  yay(ad, ...args) {
    for (const d of [...this._liste(ad)]) {
      try { d.f(...args); } catch (e) { hataBildir(d.modul, e); }
    }
  },
};

// Fare/klavye dinleyicisi ekler; işlev korumalıdır. hedef: öğe ya da CSS seçicisi. Dinlemeyi bırakan işlevi döndürür.
function dinle(hedef, tur, f, modul, secenek) {
  const el = typeof hedef === "string" ? document.querySelector(hedef) : hedef;
  if (!el) { hataBildir(modul, new Error(`Dinlenecek öğe yok: ${hedef}`)); return () => {}; }
  const g = guvenli(modul, f);
  el.addEventListener(tur, g, secenek);
  return () => el.removeEventListener(tur, g, secenek);
}

// Aynı karede kaç kez istenirse istensin f'yi bir kez, bir sonraki karede çalıştırır (yeniden çizimler için).
function kareBirlestir(modul, f) {
  let bekliyor = false;
  const g = guvenli(modul, f);
  return () => {
    if (bekliyor) return;
    bekliyor = true;
    requestAnimationFrame(() => { bekliyor = false; g(); });
  };
}

// ─── Tarayıcı deposu ─────────────────────────────────────────────────────────
// localStorage dolu, kapalı ya da içindeki kayıt bozuk olabilir; hiçbiri sayfayı durdurmamalı.
const kayit = {
  oku(anahtar, varsayilan = null) {
    try {
      const ham = localStorage.getItem(anahtar);
      return ham == null ? varsayilan : JSON.parse(ham) ?? varsayilan;
    } catch { return varsayilan; }
  },
  yaz(anahtar, deger) {
    try { localStorage.setItem(anahtar, JSON.stringify(deger)); return true; } catch { return false; }
  },
};

// Ayarlar: göstergeler, çizim stilleri ve şablonları, seçili strateji, işlem kartı tek depoda durur.
const AYAR_ANAHTARI = "backtest-replay-ayar";
const ayar = (() => {
  const v = kayit.oku(AYAR_ANAHTARI);
  return v && typeof v === "object" && !Array.isArray(v) ? v : {};
})();
const ayarKaydet = () => kayit.yaz(AYAR_ANAHTARI, ayar);

// ─── Modül kaydı ─────────────────────────────────────────────────────────────
// Her dosya sonunda modulHazir("ad") der. Sayfa, <script data-modul="ad"> etiketlerinden beklenenleri bilir;
// dosyası bulunamayan, yazım hatası olan ya da yüklenirken patlayan modül "hazır" olamaz ve eksik sayılır.
// Çekirdek modül (data-cekirdek) eksikse sayfa çalışamaz, açık bir mesaj gösterilir; öbürleri eksikse yalnızca
// o özellik yoktur.
const moduller = new Set();
const modulHazir = (ad) => { moduller.add(ad); };

function eksikModuller() {
  return [...document.querySelectorAll("script[data-modul]")]
    .filter((s) => !moduller.has(s.dataset.modul))
    .map((s) => ({ ad: s.dataset.modul, dosya: s.getAttribute("src"), cekirdek: "cekirdek" in s.dataset }));
}

// ─── Yakalanmamış hatalar ────────────────────────────────────────────────────
// Yukarıdaki kapılardan geçmeyen bir hata (ör. dosya yüklenirken) buraya düşer. Modül adı dosya adından çıkar.
const dosyadanModul = (dosya) => (dosya || "").split(/[\\/]/).pop().replace(/\.js.*$/, "") || "sayfa";
window.addEventListener("error", (e) => {
  if (e.error || e.message) hataBildir(dosyadanModul(e.filename), e.error || new Error(e.message));
});
window.addEventListener("unhandledrejection", (e) => hataBildir("sayfa", e.reason));

modulHazir("cekirdek");
