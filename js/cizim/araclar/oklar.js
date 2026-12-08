"use strict";

// Tur 45 (TradingView taramasından): oklar. "Şekiller" kategorisinin "Oklar" bölümünde, ok fırçasının yanında.
//   Ok                    iki noktalı düz ok: ilk noktadan ikinciye, ucu ikinci noktada. Trend çizgisinin stilini,
//                         isabetini ve tutamaklarını kullanır (js/cizim/araclar/trend.js); ucun büyüklüğü kalınlıkla büyür.
//   Yukarı / aşağı ok     tek tıkla konan dolu ok işareti; ucu tıklanan noktadadır (yukarı okun gövdesi ucun altında,
//   işareti               aşağı okunki üstünde). Varsayılan renkleri Long/Short ailesinden (al/sat işareti); isteğe
//                         bağlı kısa metin okun kuyruğunun ötesinde yazar (çubuktaki metin düğmesi; çift tık da açar).

const OK_YAZI = `12px ${YAZI_TIPI}`;
const OK_ISARETI = { genislik: 9, govde: 3.5, bas: 10, boy: 24 }; // piksel: yarım genişlik, gövdenin yarısı, uç, toplam boy

// Ok ucu: (x1, y1)'de, (x0, y0)'dan gelen yönde dolu üçgen. Çizginin ucu üçgenin içinde kalsın diye çizgi kısaltılır.
function okUcuCiz(ctx, x0, y0, x1, y1, renk, kalinlik) {
  const dx = x1 - x0, dy = y1 - y0, boy = Math.hypot(dx, dy);
  if (boy < 1) return;
  const ux = dx / boy, uy = dy / boy, h = Math.min(boy, 8 + 2.5 * kalinlik), w = 3.5 + 1.2 * kalinlik;
  ctx.save();
  ctx.setLineDash([]);
  ctx.fillStyle = renk;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - ux * h - uy * w, y1 - uy * h + ux * w);
  ctx.lineTo(x1 - ux * h + uy * w, y1 - uy * h - ux * w);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  return h;
}

cizim.turEkle("ok", trendTuru("parca", {
  ad: "Ok",
  ikon: '<path d="M4 16L14.2 5.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M16.5 3.5l-1.4 6.1-4.7-4.7z" fill="currentColor"/>',
  kategori: "sekiller", bolum: "Oklar", sira: 93.5,
  ciz(ctx, c, boyut, secili, stil) {
    const u = trendUclar(c);
    if (!u) return;
    cizgiUygula(ctx, stil, secili ? 1 : 0);
    const kal = ctx.lineWidth, boy = Math.hypot(u.x1 - u.x0, u.y1 - u.y0);
    // Çizgi ucun tabanında biter: kalın çizginin köşesi ucun sivri yerinden taşmasın.
    const h = Math.min(boy, 8 + 2.5 * kal) * 0.7, k = boy > 0 ? (boy - h) / boy : 0;
    ctx.beginPath();
    ctx.moveTo(u.x0, u.y0);
    ctx.lineTo(u.x0 + (u.x1 - u.x0) * k, u.y0 + (u.y1 - u.y0) * k);
    ctx.stroke();
    okUcuCiz(ctx, u.x0, u.y0, u.x1, u.y1, stil.renk, kal);
  },
}));

// Ok işaretinin ekrandaki kutusu (isabet ve metin için): ucu (x, y); yukarı okun gövdesi aşağıda.
function okIsaretiKutusu(x, y, yukari) {
  const { genislik: g, boy } = OK_ISARETI;
  return { sol: x - g, sag: x + g, ust: yukari ? y : y - boy, alt: yukari ? y + boy : y };
}

function okIsaretiTuru(yon) {
  const yukari = yon === "yukari";
  return {
    ad: yukari ? "Yukarı ok işareti" : "Aşağı ok işareti",
    ikon: yukari
      ? '<path d="M10 2.5l6 6.5h-3.6v8.5H7.6V9H4z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>'
      : '<path d="M10 17.5l6-6.5h-3.6V2.5H7.6V11H4z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>',
    kategori: "sekiller", bolum: "Oklar", sira: yukari ? 94 : 95,
    ipucuEk: "Grafiğe tıkla: ucu tıkladığın yerde",
    nokta: 1,
    varsayilanStil: { renk: yukari ? "var(--m-kazanc)" : "var(--m-zarar)" },
    stilAlanlari: [
      { alan: "renk", tip: "renk", ad: "Ok" },
      { alan: "metin", tip: "metin", ad: "Metin", yerTutucu: "Okun yazısı", kisisel: true },
    ],
    // Çift tık metni düzenler (kutudaki gibi; js/cizim/stil.js stilMetinDuzenle); ayrıca dişli düğmesi çıkmaz.
    ayarCubukta: false,
    ayarlar(c) { if (c && typeof stilMetinDuzenle === "function") stilMetinDuzenle(c); },
    tutamaklar: () => [],
    ciz(ctx, c, boyut, secili, stil) {
      const x = xHesapla(c.n[0].t), y = yHesapla(c.n[0].p);
      if (x == null || y == null) return;
      const { genislik: g, govde, bas, boy } = OK_ISARETI, s = yukari ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + g, y + s * bas);
      ctx.lineTo(x + govde, y + s * bas);
      ctx.lineTo(x + govde, y + s * boy);
      ctx.lineTo(x - govde, y + s * boy);
      ctx.lineTo(x - govde, y + s * bas);
      ctx.lineTo(x - g, y + s * bas);
      ctx.closePath();
      ctx.fillStyle = stil.renk;
      ctx.fill();
      if (secili) { ctx.lineWidth = 1; ctx.strokeStyle = renkler().anaYazi; ctx.stroke(); }
      const metin = typeof stil.metin === "string" ? stil.metin.trim() : "";
      if (metin) {
        ctx.font = OK_YAZI;
        ctx.textAlign = "center";
        ctx.textBaseline = yukari ? "top" : "bottom";
        ctx.fillStyle = stil.renk;
        ctx.fillText(metin, x, y + s * (boy + 4));
      }
    },
    isabet(c, x, y) {
      const xx = xHesapla(c.n[0].t), yy = yHesapla(c.n[0].p);
      if (xx == null || yy == null) return null;
      const k = okIsaretiKutusu(xx, yy, yukari);
      // Metin varsa onun satırı da (kuyruğun ötesinde ~16 px)
      const ek = cizimStili(c).metin ? 18 : 0;
      return x >= k.sol - 3 && x <= k.sag + 3 && y >= k.ust - 3 - (yukari ? 0 : ek) && y <= k.alt + 3 + (yukari ? ek : 0) ? "govde" : null;
    },
  };
}
cizim.turEkle("ok-yukari", okIsaretiTuru("yukari"));
cizim.turEkle("ok-asagi", okIsaretiTuru("asagi"));

modulHazir("oklar");
