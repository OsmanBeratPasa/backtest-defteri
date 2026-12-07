"use strict";

// Zaman aralığı düğmeleri (Tur 44): alt şeritte 1G 5G 1A 3A 6A 1Y Tümü. TradingView ve GoCharting'in alt
// çubuğundaki aralık düğmelerinin karşılığı: her düğme bir süreyi kendisine uygun zaman dilimiyle gösterir
// ("1 yıl, günlük mumlarla"). Görünüm şimdiye (replay'de açılmış son muma, kapalıyken verinin sonuna) dayanır,
// yani replay'de gelecek hiçbir zaman görünmez. Zaman dilimi farklıysa önce o dilime geçilir (#zd-secici'deki
// düğmeye basılmış gibi: açık işlem ve replay saati aynı yoldan korunur), görünüm yeni veri kurulunca uygulanır.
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

let aralikBekleyen = null; // zaman dilimi değişirken uygulanacak aralık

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
  bas = Math.min(bas, Math.max(0, son - 5)); // çok kısa veride bile birkaç mum görünsün
  const genislik = son - bas + 1;
  gorunumuKur(bas - 0.5, son + 0.5 + genislik * ARALIK_SAG_PAY); // js/grafik.js
  aralikIsaretle(a.ad);
}

function aralikGoster(ad) {
  const a = ARALIKLAR.find((x) => x.ad === ad);
  if (!a) return;
  if (durum.zd === a.zd || !(a.zd in ZD)) return aralikUygula(a);
  const radyo = document.querySelector(`#zd-secici input[value="${a.zd}"]`);
  if (!radyo) return aralikUygula(a);
  aralikBekleyen = a;
  radyo.click(); // "change" → js/replay.js degistir; veri kurulunca "kurulum" yayılır
}

olay.dinle("kurulum", () => {
  const a = aralikBekleyen;
  if (!a) return aralikIsaretle(null);
  if (durum.zd !== a.zd) return; // başka bir değişimin kurulumu: beklemeye devam
  aralikBekleyen = null;
  // Kurulumu yapan kod görünümü bu olaydan sonra kendisi de kuruyor (sagaYasla, diziyiGoster); aralık bir kare
  // sonra, onların üstüne uygulanır.
  requestAnimationFrame(guvenli("aralik", () => aralikUygula(a)));
}, "aralik");

// Seçili düğme yalnız kullanıcı kendisi kaydırıp yakınlaştırana kadar vurgulu kalır.
function aralikIsaretle(ad) {
  for (const b of document.querySelectorAll("#aralik button")) {
    const secili = b.dataset.aralik === ad;
    if (b.classList.contains("aktif") !== secili) b.classList.toggle("aktif", secili);
    b.setAttribute("aria-pressed", String(secili));
  }
}

(function aralikKur() {
  const kap = document.querySelector("#aralik");
  if (!kap) return;
  kap.innerHTML = ARALIKLAR.map((a) =>
    `<button type="button" class="d aralik-d" data-aralik="${a.ad}" data-ipucu="${a.baslik}" aria-label="${a.baslik}" aria-pressed="false">${a.ad}</button>`).join("");
  dinle(kap, "click", (e) => {
    const b = e.target.closest("button[data-aralik]");
    if (b) aralikGoster(b.dataset.aralik);
  }, "aralik");
  // Fare grafikte basılıp kaydırınca vurgu kalkar (görünüm artık düğmeninki değil).
  dinle("#grafik", "pointerdown", () => aralikIsaretle(null), "aralik");
  dinle("#grafik", "wheel", () => aralikIsaretle(null), "aralik", { passive: true });
})();

modulHazir("aralik");
