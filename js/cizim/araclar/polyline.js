"use strict";

// Polyline: köşe köşe çizilen kırık çizgi. c.n köşelerin listesidir (en az 2); c.kapali ise son köşe ilkine
// bağlanır ve içi hafifçe boyanır. Her köşe ayrı bir tutamaktır: { ti: k, pi: k } yalnızca k. köşeyi
// taşır. Gövdeden sürükleme genel koddadır (js/cizim/fare.js) ve köşe sayısından bağımsız olarak hepsini
// kaydırır. Köşe köşe oluşturma da orada, genel "cok" türü olarak.

const polylineKoseleri = (c) => c.n.map((k) => ({ x: xHesapla(k.t), y: yHesapla(k.p) }));

// Bir noktanın bir doğru parçasına en kısa uzaklığı: noktanın parça üzerindeki dik izi parçanın
// dışına düşerse en yakın uca olan uzaklık alınır (yoksa uzun bir çizginin uzantısı da tıklanırdı).
function polylineParcaUzakligi(x, y, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, boy2 = dx * dx + dy * dy;
  const k = boy2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / boy2)) : 0;
  return uzaklik(x, y, ax + k * dx, ay + k * dy);
}

// Nokta çokgenin içinde mi: noktadan sağa giden yatay ışın kenarları tek sayıda keserse içeridedir.
// Dolgu da aynı kuralla ("evenodd") boyanır; kendini kesen şekilde boyalı görünen yer = tıklanan yer.
function polylineIcinde(x, y, k) {
  let ic = false;
  for (let a = 0, b = k.length - 1; a < k.length; b = a++) {
    if ((k[a].y > y) !== (k[b].y > y) &&
        x < k[b].x + ((y - k[b].y) * (k[a].x - k[b].x)) / (k[a].y - k[b].y)) ic = !ic;
  }
  return ic;
}

cizim.turEkle("polyline", {
  ad: "Polyline",
  ikon: '<path d="M3 15.5L7.5 6l4.5 7.5L17 4.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>' +
    '<g fill="currentColor"><circle cx="3" cy="15.5" r="1.8"/><circle cx="7.5" cy="6" r="1.8"/><circle cx="12" cy="13.5" r="1.8"/><circle cx="17" cy="4.5" r="1.8"/></g>',
  tus: "P",
  sira: 20,
  ipucuEk: "Her tıklama bir köşe; çift tık ya da Enter bitirir, ilk köşeye tıklamak şekli kapatır",
  nokta: "cok",
  varsayilanStil: { renk: "#2962ff", kalinlik: 1.5, cizgi: "duz", dolgu: "#2962ff", dolguSaydamlik: 0.1 },
  stilAlanlari: [
    { alan: "renk", tip: "renk", ad: "Çizgi" },
    { alan: "dolgu", tip: "dolgu", ad: "Dolgu", saydamlik: "dolguSaydamlik" },
    { alan: "kalinlik", tip: "kalinlik" }, { alan: "cizgi", tip: "cizgi" },
  ],
  // Köşe iki yönde serbestçe taşınır; kutu köşesindeki köşegen ok burada yanlış bir yön söylerdi.
  // "move" da gövdenin imleci; el imleci köşeyi gövdeden ayırır.
  tutamakImleci: "pointer",
  tutamaklar: (c) => c.n.map((_, k) => tut(c, k, k)),
  ciz(ctx, c, boyut, secili, stil) {
    const k = polylineKoseleri(c);
    if (k.some((v) => v.x == null || v.y == null)) return;
    ctx.beginPath();
    k.forEach((v, j) => (j ? ctx.lineTo(v.x, v.y) : ctx.moveTo(v.x, v.y)));
    if (c.kapali) { ctx.closePath(); ctx.fillStyle = cizimRgba(stil.dolgu, stil.dolguSaydamlik); ctx.fill("evenodd"); }
    cizgiUygula(ctx, stil, secili ? 1 : 0); // seçiliyken bir piksel kalın
    ctx.lineJoin = "round";
    ctx.stroke();
  },
  // Herhangi bir parçaya YAKINLIK pikselden yakınsa ya da (kapalıysa) şeklin içindeyse gövde.
  isabet(c, x, y) {
    const k = polylineKoseleri(c);
    if (k.some((v) => v.x == null || v.y == null)) return null;
    const parcaSayisi = c.kapali ? k.length : k.length - 1;
    for (let j = 0; j < parcaSayisi; j++) {
      const a = k[j], b = k[(j + 1) % k.length];
      if (polylineParcaUzakligi(x, y, a.x, a.y, b.x, b.y) <= YAKINLIK) return "govde";
    }
    return c.kapali && polylineIcinde(x, y, k) ? "govde" : null;
  },
});

modulHazir("polyline");
