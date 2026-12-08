"use strict";

// Polyline: köşe köşe çizilen kırık çizgi. c.n köşelerin listesidir (en az 2); c.kapali ise son köşe ilkine
// bağlanır ve içi hafifçe boyanır. Her köşe ayrı bir tutamaktır: { ti: k, pi: k } yalnızca k. köşeyi
// taşır. Gövdeden sürükleme genel koddadır (js/cizim/fare.js) ve köşe sayısından bağımsız olarak hepsini
// kaydırır. Köşe köşe oluşturma da orada, genel "cok" türü olarak (tıklama köşe, sürükleme grafiği kaydırır,
// çift tık/Enter/sağ tık bitirir, Backspace son köşeyi geri alır).
// Bittikten sonra: bir kenara çift tık oraya yeni köşe ekler (ciftTik); çizim seçiliyken fare bir köşenin
// üstündeyken Delete o köşeyi siler (tutamakSil).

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
  kategori: "sekiller", bolum: "Şekiller", sira: 33,
  ipucuEk: "Her tıklama bir köşe; çift tık, Enter ya da sağ tık bitirir, ilk köşeye tıklamak şekli kapatır. Backspace son köşeyi geri alır",
  nokta: "cok",
  varsayilanStil: { renk: "var(--m-cizim)", kalinlik: 1.5, cizgi: "duz", dolgu: "var(--m-cizim)", dolguSaydamlik: 0.1 },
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
    // Çizilirken konmuş köşeler küçük dairelerle görünür (sondaki nokta fareyi izleyen önizlemedir).
    if (cizim.yapim?.c === c) {
      ctx.setLineDash([]);
      ctx.lineWidth = 1.5;
      ctx.fillStyle = renkler().zemin;
      for (const v of k.slice(0, -1)) { ctx.beginPath(); ctx.arc(v.x, v.y, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    }
  },
  // Herhangi bir parçaya YAKINLIK pikselden yakınsa ya da (kapalıysa) şeklin içindeyse gövde.
  isabet(c, x, y) {
    const k = polylineKoseleri(c);
    if (k.some((v) => v.x == null || v.y == null)) return null;
    // Ucuz ön eleme: nokta köşeleri saran kutunun dışındaysa parçalara tek tek bakılmaz.
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const v of k) { if (v.x < x0) x0 = v.x; if (v.x > x1) x1 = v.x; if (v.y < y0) y0 = v.y; if (v.y > y1) y1 = v.y; }
    if (x < x0 - YAKINLIK || x > x1 + YAKINLIK || y < y0 - YAKINLIK || y > y1 + YAKINLIK) return null;
    const parcaSayisi = c.kapali ? k.length : k.length - 1;
    for (let j = 0; j < parcaSayisi; j++) {
      const a = k[j], b = k[(j + 1) % k.length];
      if (polylineParcaUzakligi(x, y, a.x, a.y, b.x, b.y) <= YAKINLIK) return "govde";
    }
    return c.kapali && polylineIcinde(x, y, k) ? "govde" : null;
  },
  // Kenara çift tık: tıklanan yere (en yakın muma yapışarak) yeni köşe eklenir. Köşeye ya da kapalı
  // şeklin içine çift tık bir şey yapmaz.
  ciftTik(c, x, y, tutamak) {
    if (tutamak !== "govde") return false;
    const k = polylineKoseleri(c);
    if (k.some((v) => v.x == null || v.y == null)) return false;
    const parcaSayisi = c.kapali ? k.length : k.length - 1;
    let enYakin = -1, enAz = YAKINLIK;
    for (let j = 0; j < parcaSayisi; j++) {
      const a = k[j], b = k[(j + 1) % k.length], u = polylineParcaUzakligi(x, y, a.x, a.y, b.x, b.y);
      if (u <= enAz) { enAz = u; enYakin = j; }
    }
    const n = enYakin < 0 ? null : noktaBul(x, y);
    if (!n) return false;
    c.n.splice(enYakin + 1, 0, n);
    return true;
  },
  // Delete: köşe silinir. Açık çizgide en az 2, kapalı şekilde en az 3 köşe kalmalı; kalmıyorsa false
  // (o zaman çizimin tamamı silinir).
  tutamakSil(c, tutamak) {
    const j = tutamak?.ti;
    if (j == null || j !== tutamak.pi || !c.n[j] || c.n.length - 1 < (c.kapali ? 3 : 2)) return false;
    c.n.splice(j, 1);
    return true;
  },
});

modulHazir("polyline");
