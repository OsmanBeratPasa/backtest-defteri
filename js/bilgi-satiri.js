"use strict";

// Bilgi satırı: grafiğin sol üstündeki küçük satır (TradingView'deki gibi). Farenin üstünde durduğu mumun
// açılış, yüksek, düşük, kapanış fiyatı, önceki kapanışa göre değişimi ve hacmi:
//   BTCUSDT · 4h   A 46110.00  Y 46500.00  D 45900.00  K 46320.00  +0.46%   Hacim 12.35K
// Fare grafikte değilken son açık mum gösterilir. Sayılar grafiğin eksenleriyle aynı biçimde yazılır.
//
// GELECEĞİ GİZLEME: gösterilen mumun indeksi durum.i'yi (açılmış son mum) geçemez; fare son mumun sağındaki
// boşluktayken de son açık mum gösterilir. Değişim bir önceki (yine açılmış) mumun kapanışına göredir.
//
// Hız: kütüphane artı imleci olayını her fare hareketinde yollar. Mum değişmediyse hiçbir şey yapılmaz; mum
// değişince de DOM'a yalnızca metni değişen alan yazılır.
// Ortak kapsama bıraktığı adlar bs / BS_ ile başlar.

const BS_ALANLAR = ["ad", "a", "y", "d", "k", "degisim", "hacim"];
const bsDurum = {
  x: null,        // farenin grafikteki x'i (piksel); grafikte değilse null
  anahtar: null,  // son yazılan mum: "parite|zd|indeks"
  yazilan: {},    // alan → son yazılan metin
  yon: null,      // son yazılan renk işareti: "mumun yönü|değişimin yönü"
  yazimSayisi: 0, // DOM'a yapılan yazım sayısı (test ve ölçüm için)
};
const bsKap = document.querySelector("#bilgi-satiri");
bsKap.innerHTML =
  '<span data-bs="ad" class="bs-ad"></span>' +
  ["a", "y", "d", "k"].map((h) => `<span class="bs-cift"><span class="bs-etiket">${h.toUpperCase()}</span><span data-bs="${h}" class="bs-fiyat"></span></span>`).join("") +
  '<span data-bs="degisim"></span>' +
  '<span class="bs-cift"><span class="bs-etiket">Hacim</span><span data-bs="hacim"></span></span>';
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
    ad: `${durum.parite} · ${durum.zd}`,
    a: fiyat.format(m[1]), y: fiyat.format(m[2]), d: fiyat.format(m[3]), k: fiyat.format(m[4]),
    degisim: (degisim > 0 ? "+" : degisim < 0 ? "−" : "") + Math.abs(degisim).toFixed(2) + "%",
    hacim: hacimSerisi.priceFormatter().format(m[5]),
    yon: (m[4] >= m[1] ? "yukari" : "asagi") + "|" + (degisim >= 0 ? "yukari" : "asagi"),
  };
}

function bsGoster(acik) {
  if (bsKap.classList.contains("hidden") === acik) bsKap.classList.toggle("hidden", !acik);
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

// Artı imleci: fare grafiğin üstündeyken param.point dolu; grafikten çıkınca (ya da bir kartın, çubuğun üstüne
// gelince) boş.
grafik.subscribeCrosshairMove(guvenli("bilgi-satiri", (param) => {
  bsDurum.x = param && param.point ? param.point.x : null;
  bsYaz();
}));
// Veri baştan kuruldu (parite, zaman dilimi, replay başladı/bitti) ya da replay'de yeni mum açıldı.
olay.dinle("kurulum", () => { bsDurum.anahtar = null; bsYaz(); }, "bilgi-satiri");
olay.dinle("mum", bsYaz, "bilgi-satiri");

modulHazir("bilgi-satiri");
