"use strict";

// Tur 45 (TradingView taramasından): trend çizgisinin iki bilgili hâli. İkisi de iki noktalıdır (sürükle-bırak ya da
// iki tık), trend çizgisinin stilini, isabetini ve uç tutamaklarını kullanır (js/cizim/araclar/trend.js trendTuru).
//   Bilgi çizgisi   ikinci ucun yanında küçük bir kutu: fiyat farkı ve yüzdesi, mum sayısı ve süre, ekrandaki açı.
//                   Sayılar ölçüm aracının hesabından gelir (js/cizim/araclar/olcum.js olcumHesapla): mumlar dizi
//                   indeksiyle sayılır, replay'de açılmamış mumların zaman damgalarına bakılmaz.
//   Trend açısı     çizginin ekrandaki eğimi: ilk uçtan yatay kesik bir çizgi, aralarında yay ve derece ("35,2°").
// Açı ekrandaki eğimdir (TradingView'deki gibi): grafiği yakınlaştırınca değişir; fiyatın birimi olmadığı için
// başka türlü tanımlanamaz.

const BILGI_YAZI = `11px ${YAZI_TIPI}`;
const BILGI_YAZI_KALIN = `600 11px ${YAZI_TIPI}`;
const BILGI_ACI_BICIMI = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
// Kutunun son yeri: üstüne tıklayınca da çizim seçilsin (isabet). id → { x, y, w, h }
const bilgiKutuYeri = new Map();

// Ekrandaki açı (derece): sağa doğru yükselen çizgi artı, alçalan eksi; sola çizilmişse yön sola göre ölçülür.
function bilgiAci(x0, y0, x1, y1) {
  if (Math.abs(x1 - x0) < 1e-9 && Math.abs(y1 - y0) < 1e-9) return 0;
  return (Math.atan2(y0 - y1, Math.abs(x1 - x0)) * 180) / Math.PI;
}
const bilgiAciMetni = (derece) => `${BILGI_ACI_BICIMI.format(Math.abs(derece) < 0.05 ? 0 : derece)}°`;

// Satırlar ([{ metin, kalin }]) zemini yarı saydam grafik zemini, kenarı çizginin rengi olan kutuda; kutu ekranın
// içinde kalır. (x, y) kutunun tercih edilen köşesi: sola ise sağ kenarı, yukari ise alt kenarı x/y'dedir. Yerini döner.
function bilgiKutusuCiz(ctx, satirlar, x, y, boyut, renk, sola = false, yukari = false) {
  const padX = 8, padY = 5, satirH = 15;
  let w = 0;
  for (const s of satirlar) { ctx.font = s.kalin ? BILGI_YAZI_KALIN : BILGI_YAZI; w = Math.max(w, ctx.measureText(s.metin).width); }
  w = Math.ceil(w) + padX * 2;
  const h = satirlar.length * satirH + padY * 2;
  const bx = Math.max(2, Math.min(boyut.width - w - 2, sola ? x - w : x));
  const by = Math.max(2, Math.min(boyut.height - h - 2, yukari ? y - h : y));
  const r = renkler();
  ctx.save();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.roundRect(bx + 0.5, by + 0.5, w - 1, h - 1, 4);
  ctx.fillStyle = cizimRgba(r.zemin, 0.9);
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = renk;
  ctx.stroke();
  ctx.fillStyle = r.anaYazi;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  satirlar.forEach((s, k) => {
    ctx.font = s.kalin ? BILGI_YAZI_KALIN : BILGI_YAZI;
    ctx.fillText(s.metin, bx + padX, by + padY + satirH * k + satirH / 2);
  });
  ctx.restore();
  return { x: bx, y: by, w, h };
}
const bilgiKutudaMi = (c, x, y) => {
  const k = bilgiKutuYeri.get(c.id);
  return !!k && x >= k.x && x <= k.x + k.w && y >= k.y && y <= k.y + k.h;
};

cizim.turEkle("bilgi", trendTuru("parca", {
  ad: "Bilgi çizgisi",
  ikon: '<path d="M3.5 16.5l9-9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="3.5" cy="16.5" r="1.7" fill="currentColor"/>' +
    '<rect x="10.5" y="2.5" width="7" height="6.5" rx="1" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M12.3 4.8h3.4M12.3 6.8h2.2" stroke="currentColor" stroke-width="1.1"/>',
  kategori: "cizgiler", bolum: "Çizgiler", sira: 12.5,
  ipucuEk: "Fiyat farkı, yüzde, mum sayısı, süre ve açı",
  ciz(ctx, c, boyut, secili, stil) {
    trendCiz(ctx, c, boyut, secili, stil, "parca");
    const u = trendUclar(c);
    if (!u) { bilgiKutuYeri.delete(c.id); return; }
    const o = olcumHesapla(c.n[0], c.n[1], ZD[durum.zd]);
    const satirlar = [
      { metin: o.satir1, kalin: true },
      { metin: o.satir2 },
      { metin: `Açı ${bilgiAciMetni(bilgiAci(u.x0, u.y0, u.x1, u.y1))}` },
    ];
    // Kutu ikinci ucun yanında, çizginin gittiği yönde; ekrana sığmazsa içeri itilir.
    const sola = u.x1 < u.x0, yukari = u.y1 < u.y0;
    bilgiKutuYeri.set(c.id, bilgiKutusuCiz(ctx, satirlar, u.x1 + (sola ? -10 : 10), u.y1 + (yukari ? -8 : 8), boyut, stil.renk, sola, yukari));
  },
  isabet(c, x, y) { return trendIsabet(c, x, y, "parca") || (bilgiKutudaMi(c, x, y) ? "govde" : null); },
  silinince(c) { bilgiKutuYeri.delete(c.id); },
}));

// Trend açısı: yatay kesik çizgi ilk uçtan çizginin gittiği yana; yay yatayla çizgi arasında; derece yayın ortasında.
cizim.turEkle("trend-acisi", trendTuru("parca", {
  ad: "Trend açısı",
  ikon: '<path d="M3 16.5L16 6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M3 16.5h14" stroke="currentColor" stroke-width="1.3" stroke-dasharray="2 1.6"/>' +
    '<path d="M9.6 16.5a6.6 6.6 0 00-1.5-4.2" fill="none" stroke="currentColor" stroke-width="1.3"/>',
  kategori: "cizgiler", bolum: "Çizgiler", sira: 13.5,
  ciz(ctx, c, boyut, secili, stil) {
    trendCiz(ctx, c, boyut, secili, stil, "parca");
    const u = trendUclar(c);
    if (!u) return;
    const boy = Math.hypot(u.x1 - u.x0, u.y1 - u.y0);
    if (boy < 6) return;
    const yon = u.x1 >= u.x0 ? 1 : -1, L = Math.max(36, Math.min(160, Math.abs(u.x1 - u.x0)));
    ctx.save();
    ctx.strokeStyle = stil.renk;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 3]);
    const yy = cizimKeskinY(u.y0, 1);
    ctx.beginPath(); ctx.moveTo(u.x0, yy); ctx.lineTo(u.x0 + yon * L, yy); ctx.stroke();
    ctx.setLineDash([]);
    // Yay: yatay yönden (0 ya da π) çizginin açısına, kısa yoldan.
    const r = Math.min(32, boy * 0.6), ref = yon > 0 ? 0 : Math.PI, aci = Math.atan2(u.y1 - u.y0, u.x1 - u.x0);
    let fark = aci - ref;
    while (fark > Math.PI) fark -= 2 * Math.PI;
    while (fark <= -Math.PI) fark += 2 * Math.PI;
    ctx.beginPath(); ctx.arc(u.x0, u.y0, r, ref, ref + fark, fark < 0); ctx.stroke();
    // Derece yayın ortasının biraz dışında
    const orta = ref + fark / 2, metin = bilgiAciMetni(bilgiAci(u.x0, u.y0, u.x1, u.y1));
    ctx.font = BILGI_YAZI_KALIN;
    ctx.textAlign = yon > 0 ? "left" : "right";
    ctx.textBaseline = "middle";
    const tx = u.x0 + Math.cos(orta) * (r + 6) + yon * 4, ty = u.y0 + Math.sin(orta) * (r + 6);
    const g = ctx.measureText(metin).width;
    ctx.fillStyle = cizimRgba(renkler().zemin, 0.85);
    ctx.fillRect(yon > 0 ? tx - 2 : tx - g - 2, ty - 8, g + 4, 16);
    ctx.fillStyle = stil.renk;
    ctx.fillText(metin, tx, ty);
    ctx.restore();
  },
}));

modulHazir("bilgi-cizgisi");
