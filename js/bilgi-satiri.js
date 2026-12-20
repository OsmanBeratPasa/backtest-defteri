"use strict";

// Bilgi satırı: grafiğin üstündeki ikinci satır (Masa; grafiğin içinde değil, üstüne binmez). Farenin üstünde
// durduğu mumun açılış, yüksek, düşük, kapanış fiyatı, önceki kapanışa göre değişimi ve hacmi:
//   BTCUSDT 4h   Açılış 46.117,10  Yüksek 46.186,00  Düşük 45.734,56  Kapanış 45.757,98  Değişim −%0,78  Hacim 4,44 B
// Fare grafikte değilken son açık mum gösterilir. Sayılar Türkçe biçimde (eksenle aynı). Bir çizim seçilince satırı
// çizimin ayarları kaplar (js/cizim/cubuk.js); bu satır o sırada gizlidir ama yazılmaya devam eder.
//
// GELECEĞİ GİZLEME: gösterilen mumun indeksi durum.i'yi (açılmış son mum) geçemez; fare son mumun sağındaki
// boşluktayken de son açık mum gösterilir. Değişim bir önceki (yine açılmış) mumun kapanışına göredir.
//
// Hız: kütüphane artı imleci olayını her fare hareketinde yollar. Mum değişmediyse hiçbir şey yapılmaz; mum
// değişince de DOM'a yalnızca metni değişen alan yazılır.
// Ortak kapsama bıraktığı adlar bs / BS_ ile başlar.

const BS_ALANLAR = ["ad", "zd", "a", "y", "d", "k", "degisim", "hacim"];
const BS_ETIKET = { a: "Açılış", y: "Yüksek", d: "Düşük", k: "Kapanış" };
const BS_YUZDE = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const BS_HACIM = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 });
// Hacim: binler "B", milyonlar "Mn" (Türkçe kısaltma): 4440 → "4,44 B".
const bsHacim = (h) => (h >= 1e6 ? BS_HACIM.format(h / 1e6) + " Mn" : h >= 1e3 ? BS_HACIM.format(h / 1e3) + " B" : BS_HACIM.format(h));
const bsDurum = {
  x: null,        // farenin grafikteki x'i (piksel); grafikte değilse null
  anahtar: null,  // son yazılan mum: "parite|zd|indeks"
  yazilan: {},    // alan → son yazılan metin
  yon: null,      // son yazılan renk işareti: "mumun yönü|değişimin yönü"
  yazimSayisi: 0, // DOM'a yapılan yazım sayısı (test ve ölçüm için)
};
const bsKap = document.querySelector("#bilgi-satiri");
bsKap.innerHTML =
  '<span><span data-bs="ad" class="bs-ad"></span><span data-bs="zd" class="bs-zd"></span></span>' +
  ["a", "y", "d", "k"].map((h) => `<span class="bs-cift">${BS_ETIKET[h]}<span data-bs="${h}" class="bs-deger"></span></span>`).join("") +
  '<span class="bs-cift">Değişim<span data-bs="degisim" class="bs-deger"></span></span>' +
  '<span class="bs-cift">Hacim<span data-bs="hacim" class="bs-deger"></span></span>';
const bsOgeler = Object.fromEntries(BS_ALANLAR.map((ad) => [ad, bsKap.querySelector(`[data-bs="${ad}"]`)]));

// Gösterilecek mumun dizi indeksi: farenin üstündeki mum, yoksa (ya da açılmamış bir yerdeyse) son açık mum.
function bsIndeks() {
  if (bsDurum.x == null) return durum.i;
  const j = xtenDizi(bsDurum.x);
  return j == null || !Number.isFinite(j) ? durum.i : Math.max(0, Math.min(durum.i, Math.round(j)));
}

// Bir mumun satırdaki metinleri.
function bsMetinler(j) {
  const m = durum.mumlar[j], onceki = j > 0 ? durum.mumlar[j - 1][4] : m[1];
  const fiyat = mumSerisi.priceFormatter(), degisim = onceki ? ((m[4] - onceki) / onceki) * 100 : 0;
  return {
    ad: durum.parite, zd: durum.zd,
    a: fiyat.format(m[1]), y: fiyat.format(m[2]), d: fiyat.format(m[3]), k: fiyat.format(m[4]),
    degisim: (degisim > 0 ? "+" : degisim < 0 ? "−" : "") + "%" + BS_YUZDE.format(Math.abs(degisim)),
    hacim: bsHacim(m[5]),
    yon: (m[4] >= m[1] ? "yukari" : "asagi") + "|" + (degisim >= 0 ? "yukari" : "asagi"),
  };
}

olay.dinle("tema", () => {
  const o = grafikGorunum;
  for (const [alan, goster] of [
    ["ad", o.bilgiSembol], ["a", o.bilgiOHLC], ["y", o.bilgiOHLC], ["d", o.bilgiOHLC],
    ["k", o.bilgiOHLC], ["degisim", o.bilgiDegisim], ["hacim", o.bilgiHacim],
  ]) {
    const satir = bsOgeler[alan].parentElement;
    if (satir.hidden === goster) satir.hidden = !goster;
  }
}, "bilgi-satiri");

function bsGoster(acik) {
  if (bsKap.hidden === acik) bsKap.hidden = !acik;
}

function bsYaz() {
  if (!durum.mumlar || durum.i < 0) { bsGoster(false); return; }
  const j = bsIndeks(), anahtar = `${durum.parite}|${durum.zd}|${j}`;
  if (anahtar === bsDurum.anahtar) return;
  bsDurum.anahtar = anahtar;
  const metin = bsMetinler(j);
  for (const ad of BS_ALANLAR) {
    if (bsDurum.yazilan[ad] === metin[ad]) continue;
    bsDurum.yazilan[ad] = bsOgeler[ad].textContent = metin[ad];
    bsDurum.yazimSayisi++;
  }
  if (bsDurum.yon !== metin.yon) {
    bsDurum.yon = metin.yon;
    const [mum, degisim] = metin.yon.split("|");
    bsKap.dataset.mum = mum;
    bsKap.dataset.degisim = degisim;
    bsDurum.yazimSayisi++;
  }
  bsGoster(true);
}

// Artı imleci: fare grafiğin üstündeyken param.point dolu; grafikten çıkınca boş.
grafik.subscribeCrosshairMove(guvenli("bilgi-satiri", (param) => {
  bsDurum.x = param && param.point ? param.point.x : null;
  bsYaz();
}));
// Veri baştan kuruldu (parite, zaman dilimi, replay başladı/bitti) ya da replay'de yeni mum açıldı.
olay.dinle("kurulum", () => { bsDurum.anahtar = null; bsYaz(); }, "bilgi-satiri");
olay.dinle("mum", bsYaz, "bilgi-satiri");
// Canlı modda açık mum güncellenince (aynı indeks, yeni değerler) satır önbelleği atlanır.
olay.dinle("sonMum", () => { bsDurum.anahtar = null; bsYaz(); }, "bilgi-satiri");

modulHazir("bilgi-satiri");
