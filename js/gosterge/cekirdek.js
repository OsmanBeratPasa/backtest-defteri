"use strict";

// Gösterge kaydı ve üst çubuktaki Göstergeler menüsü. Her gösterge kendi dosyasındadır (vwap.js, rvwap.js, …)
// ve kendini gosterge.ekle(tanim) ile buraya ekler; menü ve olaylar kayıttan yürür. Yeni gösterge eklemek:
// bir dosya yazmak ve replay.html'e bir <script> satırı eklemek.
//
// Tanım:
//   kimlik, ad, sira        kimlik ayarın anahtarıdır; sira menüdeki yeridir (küçük olan üstte)
//   varsayilanAcik          ilk açılışta açık mı (kullanıcı hiç dokunmadıysa)
//   kur()                   veri baştan kuruldu ya da gösterge açıldı/kapandı: hesapla, pencerenin dilimini
//                           grafiğe ver (kapalıysa grafikten boşalt)
//   pencere()               grafiğe verilen dilim kaydı (yalnızca açıkken çağrılır)
//   mum()                   replay'de yeni mum açıldı (yalnızca açıkken çağrılır)
//   sonMum()                canlı mod: açılmış son mum (durum.i) yerinde değişti (kapanmamış mum; dizinin kimliği
//                           aynı kalabilir). Yalnızca açıkken çağrılır; tanımda yoksa yerine kur() çağrılır (doğru
//                           ama pahalı: akışın her mesajında bütün hesap). Ucuz yol son mumun değerini günceller.
//   menu(kap)               Göstergeler menüsündeki kendi bölümünü kap'ın içine kurar
//   menuYaz()               kontrolleri ayardan yeniden yazar (zaman dilimi değişince)
//   tema(r)                 tema değişti (r: renkler())
// kimlik ve ad dışındakiler isteğe bağlıdır.
//
// Yalıtım: her göstergenin her çağrısı ayrı korunur. Bir gösterge hata verirse yalnızca o durur; öbür
// göstergeler, mumlar ve açık işlemin stop/hedef kontrolü o olayda yine çalışır.
//
// Açık/kapalı durumu ayar.gosterge[kimlik]'te durur; gizli gösterge hesaplanmaz ve grafiğe verilmez.

// Eski sürüm VWAP ve Rolling VWAP'ın açık/kapalı durumunu ayar.vwap / ayar.rvwap'ta tutuyordu; açılışta
// yeni yerine taşınır (kullanıcının seçimi kaybolmaz).
if (!ayar.gosterge || typeof ayar.gosterge !== "object" || Array.isArray(ayar.gosterge)) ayar.gosterge = {};
for (const k of ["vwap", "rvwap"]) {
  if (typeof ayar[k] === "boolean" && typeof ayar.gosterge[k] !== "boolean") ayar.gosterge[k] = ayar[k];
  delete ayar[k];
}

// Göstergelerin ortak hesabı: mumun tipik fiyatı.
const tipik = (m) => (m[2] + m[3] + m[4]) / 3;

// Göstergenin bir işlevini korumalı çağırır; hata o göstergenin adına bildirilir.
function gostergeCagir(g, islev, ...args) {
  if (typeof g[islev] !== "function") return undefined;
  try { return g[islev](...args); } catch (e) { hataBildir(g.kimlik, e); return undefined; }
}

const gosterge = {
  liste: [], // tanımlar, sira'ya göre

  bul: (kimlik) => gosterge.liste.find((g) => g.kimlik === kimlik) || null,

  ekle(tanim) {
    if (!tanim?.kimlik) throw new Error("Gösterge tanımında kimlik yok");
    gosterge.liste = [...gosterge.liste.filter((g) => g.kimlik !== tanim.kimlik), tanim]
      .sort((a, b) => (a.sira ?? 1000) - (b.sira ?? 1000));
    gostergeMenusuKur();
    // Veri bu dosya yüklenmeden hazır olduysa ilk kurulum kaçmıştır.
    if (durum.mumlar) gostergeCagir(tanim, "kur");
  },

  acik(kimlik) {
    const kayitli = ayar.gosterge[kimlik];
    return typeof kayitli === "boolean" ? kayitli : !!gosterge.bul(kimlik)?.varsayilanAcik;
  },

  // Açma/kapama: gizlenen gösterge grafikten boşaltılır, açılan hesaplanıp verilir (göstergenin kur()'u).
  acKapat(kimlik, acik) {
    ayar.gosterge[kimlik] = !!acik;
    ayarKaydet();
    const g = gosterge.bul(kimlik);
    if (g && durum.mumlar) gostergeCagir(g, "kur");
  },

  // Menü bölümünün başındaki açma/kapama anahtarı: anahtar, çizgi renginde küçük bir örnek, ad. Değişimi
  // buradaki ortak dinleyici işler (aşağıda); gösterge yalnızca HTML'i kendi bölümüne koyar.
  // renk: çizgi örneğinin rengi; Masa değişkeni ("var(--m-gosterge-1)") verilir ki tema değişince örnek de değişsin.
  anahtar: (kimlik, renk, ad) => `<label class="anahtar-kap">
      <input id="${kimlik}-ac" type="checkbox" role="switch" class="anahtar" data-gosterge-ac="${kimlik}">
      <span class="cizgi-ornek" style="background:${renk}"></span><span class="anahtar-ad">${kacis(ad)}</span>
    </label>`,
};

// ─── Göstergeler menüsü ──────────────────────────────────────────────────────
// Menü kayıttan üretilir: her gösterge için bir bölüm, aralarında ince ayırıcı. Bölümün içini gösterge
// kendisi kurar (menu(kap)). Her yeni kayıtta baştan kurulur (birkaç gösterge var; ucuz).
function gostergeMenusuKur() {
  const menu = $("#gosterge-menu");
  if (!menu) return;
  menu.textContent = "";
  for (const g of gosterge.liste) {
    if (typeof g.menu !== "function") continue;
    if (menu.children.length) {
      const ayirici = document.createElement("div");
      ayirici.className = "gosterge-ayrac";
      menu.appendChild(ayirici);
    }
    const kap = document.createElement("div");
    kap.dataset.gosterge = g.kimlik;
    menu.appendChild(kap);
    gostergeCagir(g, "menu", kap);
  }
  gostergeMenusunuYaz();
}

// Kontroller ayar deposundan doldurulur. Zaman dilimi değişince VWAP dönemi ve otomatik pencere de
// değişebildiği için her kurulumda yeniden yazılır.
function gostergeMenusunuYaz() {
  for (const el of document.querySelectorAll("#gosterge-menu [data-gosterge-ac]")) el.checked = gosterge.acik(el.dataset.gostergeAc);
  for (const g of gosterge.liste) gostergeCagir(g, "menuYaz");
}

dinle("#gosterge-menu", "change", (e) => {
  const kimlik = e.target.dataset?.gostergeAc;
  if (kimlik) gosterge.acKapat(kimlik, e.target.checked);
}, "gosterge");

// ─── Olaylar ─────────────────────────────────────────────────────────────────
olay.dinle("kurulum", () => {
  for (const g of gosterge.liste) gostergeCagir(g, "kur");
  gostergeMenusunuYaz();
}, "gosterge");
olay.dinle("pencere", () => { for (const g of gosterge.liste) if (gosterge.acik(g.kimlik)) gostergeCagir(g, "pencere"); }, "gosterge");
olay.dinle("mum", () => { for (const g of gosterge.liste) if (gosterge.acik(g.kimlik)) gostergeCagir(g, "mum"); }, "gosterge");
olay.dinle("sonMum", () => {
  for (const g of gosterge.liste) if (gosterge.acik(g.kimlik)) gostergeCagir(g, typeof g.sonMum === "function" ? "sonMum" : "kur");
}, "gosterge");
olay.dinle("tema", (r) => { for (const g of gosterge.liste) gostergeCagir(g, "tema", r); }, "gosterge");

modulHazir("gosterge");
