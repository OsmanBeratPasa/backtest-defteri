"use strict";

// Veri dosyalarının (veri/<PARITE>_<ZD>.js) çözücüsü. replay.html'de veri dosyalarından ÖNCE
// yüklenir. Veri dosyası yüklenince şunu çalıştırır:
//     window.VERI["BTCUSDT_15m"] = veriCoz({ ... });
// veriCoz eşzamanlı (senkron) çalışır: dosyanın <script> onload'ı geldiğinde dizi hazırdır.
// Sonuç:
//   sürüm 1 → [[zaman_sn, açılış, yüksek, düşük, kapanış, hacim], …]
//   sürüm 2 → [[zaman_sn, açılış, yüksek, düşük, kapanış, hacim, alıcı_hacmi], …]
//
// ─── Biçim (sürüm 1 ve 2) ────────────────────────────────────────────────────
// Nesnenin alanları:
//   surum         1 veya 2
//   adet          mum sayısı
//   ilk, adim     ilk mumun açılış zamanı (sn) ve mum süresi (sn). i. mumun zamanı normalde
//                 bir öncekinin zamanı + adim.
//   bosluklar     [[indeks, zaman], …] — adımın tutmadığı yerler (Binance'in bakım ya da işlem
//                 durdurma boşlukları). O indeksteki mumun zamanı listedeki zamandır; sonrakiler
//                 oradan adım adım devam eder.
//   fiyatOndalik  fiyatlar tam sayı olarak yazıldı: gerçek fiyat = tam sayı / 10^fiyatOndalik.
//   hacimOndalik  aynısı hacim (ve sürüm 2'de alıcı hacmi) için. Binance'in metninden bulunur
//                 (sondaki sıfırlar hariç en çok kaç basamak varsa), yani hiçbir basamak atılmaz.
//   veri          base64 bayt dizisi; her mum için sırayla "varint" sayılar:
//                   1. kapanış − önceki kapanış                (zigzag)
//                   2. açılış  − önceki kapanış                (zigzag; çoğu zaman 0)
//                   3. yüksek  − max(açılış, kapanış)         (zigzag; fitilin üst boyu)
//                   4. min(açılış, kapanış) − düşük           (zigzag; fitilin alt boyu)
//                   5. hacim                                   (olduğu gibi)
//                   6. alıcı taraflı hacim (yalnız sürüm 2)    (olduğu gibi; taker buy base)
//                 İlk mumda "önceki kapanış" 0'dır.
//
// Varint: sayı 7'şer bitlik parçalara bölünür, düşük parça önce; baytın üst biti 1 ise sayının
// devamı sonraki bayttadır. 0–127 tek bayt, 128–16383 iki bayt tutar. Fiyat farkları küçük
// olduğu için mum başına fiyatlar ~5–7 bayta iner (düz metinde ~35 karakterdi).
// Zigzag: işaretli farkı işaretsize katlar (0, −1, 1, −2, 2 … → 0, 1, 2, 3, 4 …), yoksa −1
// gibi küçük bir negatif sayı varint'te dev bir sayı olurdu.
//
// Neden bölme: tam sayı / 10^n, IEEE kuralı gereği gerçek ondalık değere en yakın double'ı
// verir; parseFloat("18993.33") de tam olarak onu verir. Yani sonuç eski dosyadaki sayıyla
// bitbit aynıdır. (tam sayı × 0.01 aynı sonucu vermezdi: 0.01'in kendisi zaten yuvarlanmış.)
// 10'un kuvvetleri de hesapla değil, tablodan (yazılı sabitlerden) gelir ki kesin olsunlar.

const VERI_ON_KUVVETLERI = [1, 10, 100, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10, 1e11, 1e12];

function veriCoz(p) {
  const surum = p.surum;
  if (surum !== 1 && surum !== 2) {
    throw new Error(`Veri dosyası bilinmeyen biçimde (sürüm ${surum}); veri.js ile veri_hazirla.py aynı sürümden olmalı.`);
  }
  const b = veriBase64Bayt(p.veri);
  const F = VERI_ON_KUVVETLERI[p.fiyatOndalik];
  const H = VERI_ON_KUVVETLERI[p.hacimOndalik];
  let j = 0; // b içinde okuma konumu

  // Hız (Tur 6): 15m dosyası ~320 bin mum; çözme açılışta ana iş parçacığını tutar. Dizi baştan tam boyunda
  // ayrılır (push ile büyütmek yerine) ve varint'ler döngünün içinde açık yazılır (her sayı için işlev çağrısı
  // yerine). İkisi birlikte çözmeyi ~%40 kısalttı; sonuç bit bit aynı (test/takimlar/veri.test.js eski
  // çözücüyle karşılaştırır).
  //
  // Varint okuma: çoğu sayı tek bayttır (x < 128), o yol kısa. Büyük sayılar için bit kaydırma yerine
  // çarpma: JS'te bit işlemleri 32 bittir, hacim tam sayısı ise 2^32'yi aşabilir.
  // Zigzag'ı geri açma: çift → pozitif, tek → negatif. (x & 1, 2^53'e kadar doğru: son bit korunur.)
  const n = p.adet, adim = p.adim, bosluklar = p.bosluklar;
  let bi = 0, sonrakiBosluk = bosluklar.length ? bosluklar[0][0] : -1;
  let zaman = p.ilk, oncekiK = 0;
  const mumlar = new Array(n);
  let x, c, carpan, v0, v1, v2, v3, v4;
  if (surum === 1) {
    for (let i = 0; i < n; i++) {
      if (i === sonrakiBosluk) {
        zaman = bosluklar[bi][1];
        bi++;
        sonrakiBosluk = bi < bosluklar.length ? bosluklar[bi][0] : -1;
      }
      // Sırayla: kapanış farkı, açılış farkı, üst fitil, alt fitil (dördü zigzag), hacim.
      x = b[j++]; if (x >= 128) { x &= 127; carpan = 128; do { c = b[j++]; x += (c & 127) * carpan; carpan *= 128; } while (c >= 128); }
      v0 = x & 1 ? -(x + 1) / 2 : x / 2;
      x = b[j++]; if (x >= 128) { x &= 127; carpan = 128; do { c = b[j++]; x += (c & 127) * carpan; carpan *= 128; } while (c >= 128); }
      v1 = x & 1 ? -(x + 1) / 2 : x / 2;
      x = b[j++]; if (x >= 128) { x &= 127; carpan = 128; do { c = b[j++]; x += (c & 127) * carpan; carpan *= 128; } while (c >= 128); }
      v2 = x & 1 ? -(x + 1) / 2 : x / 2;
      x = b[j++]; if (x >= 128) { x &= 127; carpan = 128; do { c = b[j++]; x += (c & 127) * carpan; carpan *= 128; } while (c >= 128); }
      v3 = x & 1 ? -(x + 1) / 2 : x / 2;
      x = b[j++]; if (x >= 128) { x &= 127; carpan = 128; do { c = b[j++]; x += (c & 127) * carpan; carpan *= 128; } while (c >= 128); }
      const k = oncekiK + v0;
      const a = oncekiK + v1;
      const y = (a > k ? a : k) + v2;
      const d = (a < k ? a : k) - v3;
      mumlar[i] = [zaman, a / F, y / F, d / F, k / F, x / H];
      zaman += adim;
      oncekiK = k;
    }
  } else {
    for (let i = 0; i < n; i++) {
      if (i === sonrakiBosluk) {
        zaman = bosluklar[bi][1];
        bi++;
        sonrakiBosluk = bi < bosluklar.length ? bosluklar[bi][0] : -1;
      }
      // Sırayla: kapanış farkı, açılış farkı, üst fitil, alt fitil (dördü zigzag), hacim, alıcı hacmi.
      x = b[j++]; if (x >= 128) { x &= 127; carpan = 128; do { c = b[j++]; x += (c & 127) * carpan; carpan *= 128; } while (c >= 128); }
      v0 = x & 1 ? -(x + 1) / 2 : x / 2;
      x = b[j++]; if (x >= 128) { x &= 127; carpan = 128; do { c = b[j++]; x += (c & 127) * carpan; carpan *= 128; } while (c >= 128); }
      v1 = x & 1 ? -(x + 1) / 2 : x / 2;
      x = b[j++]; if (x >= 128) { x &= 127; carpan = 128; do { c = b[j++]; x += (c & 127) * carpan; carpan *= 128; } while (c >= 128); }
      v2 = x & 1 ? -(x + 1) / 2 : x / 2;
      x = b[j++]; if (x >= 128) { x &= 127; carpan = 128; do { c = b[j++]; x += (c & 127) * carpan; carpan *= 128; } while (c >= 128); }
      v3 = x & 1 ? -(x + 1) / 2 : x / 2;
      x = b[j++]; if (x >= 128) { x &= 127; carpan = 128; do { c = b[j++]; x += (c & 127) * carpan; carpan *= 128; } while (c >= 128); }
      v4 = x;
      x = b[j++]; if (x >= 128) { x &= 127; carpan = 128; do { c = b[j++]; x += (c & 127) * carpan; carpan *= 128; } while (c >= 128); }
      const k = oncekiK + v0;
      const a = oncekiK + v1;
      const y = (a > k ? a : k) + v2;
      const d = (a < k ? a : k) - v3;
      mumlar[i] = [zaman, a / F, y / F, d / F, k / F, v4 / H, x / H];
      zaman += adim;
      oncekiK = k;
    }
  }
  if (j !== b.length) throw new Error("Veri dosyası bozuk: bayt sayısı tutmuyor. python veri_hazirla.py --sifirdan ile yeniden üret.");
  return mumlar;
}

// Tarayıcı destekliyorsa yerleşik (hızlı) base64 çözücü, yoksa atob.
function veriBase64Bayt(metin) {
  if (typeof Uint8Array.fromBase64 === "function") return Uint8Array.fromBase64(metin);
  const ikili = atob(metin);
  const b = new Uint8Array(ikili.length);
  for (let i = 0; i < ikili.length; i++) b[i] = ikili.charCodeAt(i);
  return b;
}
