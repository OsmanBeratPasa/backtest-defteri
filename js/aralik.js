"use strict";

// Zaman aralığı düğmeleri (Tur 44): alt şeritte 1G 5G 1A 3A 6A 1Y Tümü. TradingView ve GoCharting'in alt
// çubuğundaki aralık düğmelerinin karşılığı: her düğme bir süreyi kendisine uygun zaman dilimiyle gösterir
// ("1 yıl, günlük mumlarla"). Görünüm şimdiye (replay'de açılmış son muma, kapalıyken verinin sonuna) dayanır,
// yani replay'de gelecek hiçbir zaman görünmez. Dilim değişikliği üst çubukla aynı replay işlevinden geçer.
//
// Ortak arayüz: ARALIKLAR (test eder), aralikGoster(ad) (düğmenin yaptığı).

const ARALIKLAR = [
  { ad: "1G", baslik: "1 gün, 15 dakikalık mumlarla", gun: 1, zd: "15m" },
  { ad: "5G", baslik: "5 gün, 15 dakikalık mumlarla", gun: 5, zd: "15m" },
  { ad: "1A", baslik: "1 ay, 1 saatlik mumlarla", gun: 30, zd: "1h" },
  { ad: "3A", baslik: "3 ay, 4 saatlik mumlarla", gun: 91, zd: "4h" },
  { ad: "6A", baslik: "6 ay, 4 saatlik mumlarla", gun: 182, zd: "4h" },
  { ad: "1Y", baslik: "1 yıl, günlük mumlarla", gun: 365, zd: "1D" },
  { ad: "Tümü", baslik: "Bütün veri, haftalık mumlarla", gun: Infinity, zd: "1W" },
];
const ARALIK_SAG_PAY = 0.04; // son mumun sağında görünümün bu kadarı boş kalsın (yeni mum için yer)

const ARALIK_EN_FAZLA_MUM = 20000; // mevcut dilim korunurken (Tümü) pencere yüz binlerce muma şişmesin
let aralikBekleyen = null;
let aralikCalisiyor = false;

function aralikUygula(a) {
  const m = durum.mumlar, son = durum.i;
  if (!m || son < 0) return;
  const basSaat = m[son][0] + ZD[durum.zd] - a.gun * 86400;
  let bas = 0;
  if (Number.isFinite(basSaat)) {
    // ikili arama: basSaat'ten sonra açılan ilk mum
    let lo = 0, hi = son;
    while (lo < hi) { const o = (lo + hi) >> 1; if (m[o][0] < basSaat) lo = o + 1; else hi = o; }
    bas = lo;
  }
  bas = Math.max(bas, son - ARALIK_EN_FAZLA_MUM + 1);
  bas = Math.min(bas, Math.max(0, son - 5)); // çok kısa veride bile birkaç mum görünsün
  const genislik = son - bas + 1;
  gorunumuKur(bas - 0.5, son + 0.5 + genislik * ARALIK_SAG_PAY); // js/grafik.js
  aralikIsaretle(a.ad);
}

async function aralikGoster(ad) {
  const a = ARALIKLAR.find((x) => x.ad === ad);
  if (!a) return;
  const secim = { a, zd: ayar.aralikMevcutZd === true ? durum.zd : a.zd, parite: durum.parite };
  aralikBekleyen = secim;
  if (aralikCalisiyor) return;
  aralikCalisiyor = true;
  try {
    // Bir yükleme sürerken yalnız son isteği sakla. İki replay kurulumu aynı anda çalışmaz.
    while (aralikBekleyen) {
      const { a: aralik, zd, parite } = aralikBekleyen;
      aralikBekleyen = null;
      if (durum.parite !== parite) continue;
      if (durum.zd !== zd) await degistir(parite, zd);
      if (!aralikBekleyen && durum.parite === parite && durum.zd === zd) aralikUygula(aralik);
    }
  } finally {
    aralikCalisiyor = false;
  }
}

olay.dinle("kurulum", () => aralikIsaretle(null), "aralik");

// Seçili düğme yalnız kullanıcı kendisi kaydırıp yakınlaştırana kadar vurgulu kalır.
function aralikIsaretle(ad) {
  for (const b of document.querySelectorAll("button[data-aralik]")) {
    const secili = b.dataset.aralik === ad;
    if (b.classList.contains("aktif") !== secili) b.classList.toggle("aktif", secili);
    if (b.getAttribute("aria-pressed") !== String(secili)) b.setAttribute("aria-pressed", String(secili));
  }
}

(function aralikKur() {
  const kap = document.querySelector("#aralik");
  if (!kap) return;
  const menu = $("#aralik-menu"), dugme = $("#aralik-menu-dugme");
  const dugmeler = ARALIKLAR.map((a) =>
    `<button type="button" class="d aralik-d" data-aralik="${a.ad}" aria-pressed="false">${a.ad}</button>`).join("");
  kap.innerHTML = dugmeler;
  function ipucuYaz() {
    for (const b of document.querySelectorAll("button[data-aralik]")) {
      const a = ARALIKLAR.find((x) => x.ad === b.dataset.aralik);
      const ad = ayar.aralikMevcutZd === true ? a.baslik.split(",")[0] : a.baslik;
      b.setAttribute("aria-label", ad);
      b.dataset.ipucu = ad;
    }
  }
  dinle(kap, "click", (e) => {
    const b = e.target.closest("button[data-aralik]");
    if (b) return aralikGoster(b.dataset.aralik);
  }, "aralik");
  dinle(kap, "keydown", (e) => { if (e.key === " ") e.stopPropagation(); }, "aralik");
  if (menu && dugme) {
    menu.innerHTML = `<div class="aralik-menu-secimler">${dugmeler}</div>
      <label class="replay-menu-tercih"><input id="aralik-mevcut-zd" type="checkbox"> Şu anki mum dilimini koru</label>`;
    const tercih = $("#aralik-mevcut-zd");
    tercih.checked = ayar.aralikMevcutZd === true;
    dinle(tercih, "change", () => {
      ayar.aralikMevcutZd = tercih.checked;
      ayarKaydet();
      ipucuYaz();
    }, "aralik");
    dinle(menu, "click", (e) => {
      const b = e.target.closest("button[data-aralik]");
      if (!b) return;
      menu.hidePopover();
      return aralikGoster(b.dataset.aralik);
    }, "aralik");
    dinle(menu, "keydown", (e) => e.stopPropagation(), "aralik");
    dinle(dugme, "keydown", (e) => { if (e.key === " ") e.stopPropagation(); }, "aralik");
    dugme.hidden = false;
  }
  ipucuYaz();
  // Fare grafikte basılıp kaydırınca vurgu kalkar (görünüm artık düğmeninki değil).
  dinle("#grafik", "pointerdown", () => aralikIsaretle(null), "aralik");
  dinle("#grafik", "wheel", () => aralikIsaretle(null), "aralik", { passive: true });
})();

modulHazir("aralik");
