"use strict";

// Tur 45 (TradingView taramasından): "Notlar" kategorisinde metnin yanına iki tek tıklık işaret.
//   Fiyat etiketi   tıklanan noktanın fiyatını yazan renkli etiket; sivri ucu noktayı gösterir, etiket noktanın
//                   üstündedir. Taşınınca fiyat da değişir (yazı her karede noktanın fiyatından).
//   Bayrak          noktaya dikilmiş küçük bayrak (bir mumu ya da olayı işaretlemek için).

const NOT_YAZI = `600 12px ${YAZI_TIPI}`;
const NOT_ETIKET = { yukseklik: 20, uc: 7, pay: 8 };  // piksel: etiketin boyu, sivri ucun boyu, yazının iki yanı
const NOT_BAYRAK = { direk: 26, en: 16, boy: 11 };     // piksel: direğin boyu, bayrağın eni ve boyu
const notEtiketYeri = new Map(); // id → { x, y, w, h } (son çizilen etiketin kutusu; isabet için)

cizim.turEkle("fiyat-etiketi", {
  ad: "Fiyat etiketi",
  ikon: '<path d="M3.5 4.5h13v8h-4.5L10 15.5 8 12.5H3.5z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M6.5 8.5h7" stroke="currentColor" stroke-width="1.4"/>',
  kategori: "notlar", sira: 95,
  ipucuEk: "Grafiğe tıkla: o noktanın fiyatı yazar",
  nokta: 1,
  varsayilanStil: { renk: "var(--m-gosterge-1)" },
  stilAlanlari: [{ alan: "renk", tip: "renk", ad: "Etiket" }],
  tutamaklar: () => [],
  ciz(ctx, c, boyut, secili, stil) {
    const x = xHesapla(c.n[0].t), y = yHesapla(c.n[0].p);
    if (x == null || y == null) { notEtiketYeri.delete(c.id); return; }
    const metin = fiyatYaz(c.n[0].p), { yukseklik: h, uc, pay } = NOT_ETIKET;
    ctx.font = NOT_YAZI;
    const w = Math.ceil(ctx.measureText(metin).width) + pay * 2;
    // Etiket noktanın üstünde, sivri ucu etiketin sol yanından noktaya iner.
    const bx = x - 10, by = y - uc - h;
    ctx.beginPath();
    ctx.roundRect(bx, by, w, h, 3);
    ctx.moveTo(x - 4, by + h - 0.5);
    ctx.lineTo(x, y);
    ctx.lineTo(x + 4, by + h - 0.5);
    ctx.closePath();
    ctx.fillStyle = stil.renk;
    ctx.fill();
    if (secili) { ctx.lineWidth = 1; ctx.strokeStyle = renkler().anaYazi; ctx.stroke(); }
    ctx.fillStyle = zemineYazi(stil.renk);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(metin, bx + pay, by + h / 2 + 0.5);
    notEtiketYeri.set(c.id, { x: bx, y: by, w, h: h + uc });
  },
  isabet(c, x, y) {
    const k = notEtiketYeri.get(c.id);
    return k && x >= k.x - 2 && x <= k.x + k.w + 2 && y >= k.y - 2 && y <= k.y + k.h + 2 ? "govde" : null;
  },
  silinince(c) { notEtiketYeri.delete(c.id); },
});

cizim.turEkle("bayrak", {
  ad: "Bayrak",
  ikon: '<path d="M5.5 17.5V3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M5.5 3.5c3-1.4 5 1.4 9.5 0v7c-4.5 1.4-6.5-1.4-9.5 0z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>',
  kategori: "notlar", sira: 96,
  ipucuEk: "Grafiğe tıkla: direğin dibi tıkladığın yerde",
  nokta: 1,
  varsayilanStil: { renk: "var(--m-uyari)" },
  stilAlanlari: [{ alan: "renk", tip: "renk", ad: "Bayrak" }],
  tutamaklar: () => [],
  ciz(ctx, c, boyut, secili, stil) {
    const x = xHesapla(c.n[0].t), y = yHesapla(c.n[0].p);
    if (x == null || y == null) return;
    const { direk, en, boy } = NOT_BAYRAK, xx = cizimKeskinX(x, 1.5), tepe = y - direk;
    ctx.setLineDash([]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = stil.renk;
    ctx.beginPath(); ctx.moveTo(xx, y); ctx.lineTo(xx, tepe); ctx.stroke();
    // Dalgalı bayrak: üst ve alt kenarı hafif kavisli
    ctx.beginPath();
    ctx.moveTo(xx, tepe);
    ctx.quadraticCurveTo(xx + en * 0.5, tepe - 3, xx + en, tepe);
    ctx.lineTo(xx + en, tepe + boy);
    ctx.quadraticCurveTo(xx + en * 0.5, tepe + boy - 3, xx, tepe + boy);
    ctx.closePath();
    ctx.fillStyle = stil.renk;
    ctx.fill();
    if (secili) { ctx.lineWidth = 1; ctx.strokeStyle = renkler().anaYazi; ctx.stroke(); }
    ctx.beginPath(); ctx.arc(xx, y, 2, 0, Math.PI * 2); ctx.fillStyle = stil.renk; ctx.fill();
  },
  isabet(c, x, y) {
    const xx = xHesapla(c.n[0].t), yy = yHesapla(c.n[0].p);
    if (xx == null || yy == null) return null;
    const { direk, en } = NOT_BAYRAK;
    return x >= xx - 4 && x <= xx + en + 3 && y >= yy - direk - 4 && y <= yy + 4 ? "govde" : null;
  },
});

modulHazir("notlar");
