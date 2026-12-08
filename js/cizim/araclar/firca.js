"use strict";

// Fırça araçları (Tur 25): serbest el çizimi. Üç seçenek, ortak çizim ve isabet kodu:
//   Fırça        ince, düz renk (B)
//   Vurgulayıcı  kalın, yarı saydam kalem (fosforlu kalem gibi; altındaki mumlar görünür)
//   Ok fırçası   fırça gibi, ucunda ok başı (bir hareketi ya da beklentiyi göstermek için)
// Oluşturma genel koddadır (js/cizim/fare.js, nokta: "serbest"): basılı tutup sürükle, bırakınca biter.
// c.n fırçanın geçtiği noktalardır (zaman + fiyat; muma yapışmaz). Bitince olusunca(c) noktaları ekranda
// gözle görülmeyecek kadar sadeleştirir (depo şişmesin). Köşe tutamağı yoktur; gövdeden tutup taşınır,
// Ctrl+Z ile geri alınır.

const FIRCA_SADE_PAYI = 0.6; // piksel: sadeleştirmede atılan noktanın çizgiden en çok uzaklığı

const fircaNoktalari = (c) => c.n.map((k) => ({ x: xHesapla(k.t), y: yHesapla(k.p) }));

function fircaParcaUzakligi(x, y, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, boy2 = dx * dx + dy * dy;
  const k = boy2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / boy2)) : 0;
  return uzaklik(x, y, ax + k * dx, ay + k * dy);
}

// Ramer–Douglas–Peucker: uçlar kalır; arada çizgiye pay'dan uzak olan en uzak nokta kalır, iki yana yinelenir.
function fircaSadelestir(p, pay) {
  if (p.length < 3) return p.map((_, i) => i);
  const kalan = new Uint8Array(p.length);
  kalan[0] = kalan[p.length - 1] = 1;
  const yigin = [[0, p.length - 1]];
  while (yigin.length) {
    const [a, b] = yigin.pop();
    let enUzak = -1, enCok = pay;
    for (let i = a + 1; i < b; i++) {
      const u = fircaParcaUzakligi(p[i].x, p[i].y, p[a].x, p[a].y, p[b].x, p[b].y);
      if (u > enCok) { enCok = u; enUzak = i; }
    }
    if (enUzak < 0) continue;
    kalan[enUzak] = 1;
    yigin.push([a, enUzak], [enUzak, b]);
  }
  return [...kalan.keys()].filter((i) => kalan[i]);
}

// Yol: noktaların orta noktalarından geçen ikinci derece eğriler (titrek el çizgisi yumuşar, köşe kalmaz).
function fircaYolu(ctx, k) {
  ctx.beginPath();
  ctx.moveTo(k[0].x, k[0].y);
  if (k.length === 2) { ctx.lineTo(k[1].x, k[1].y); return; }
  for (let i = 1; i < k.length - 1; i++) {
    ctx.quadraticCurveTo(k[i].x, k[i].y, (k[i].x + k[i + 1].x) / 2, (k[i].y + k[i + 1].y) / 2);
  }
  ctx.lineTo(k[k.length - 1].x, k[k.length - 1].y);
}

// Ok başı: yönü son noktadan ~3 kalınlık geride kalan noktaya göre (son iki nokta çok yakın olabilir).
function fircaOkBasi(ctx, k, kalinlik) {
  const son = k[k.length - 1], boy = Math.max(10, kalinlik * 4);
  let o = k[k.length - 2];
  for (let i = k.length - 2; i >= 0; i--) { o = k[i]; if (uzaklik(son.x, son.y, o.x, o.y) >= boy * 0.6) break; }
  const aci = Math.atan2(son.y - o.y, son.x - o.x);
  if (!Number.isFinite(aci)) return;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(son.x - boy * Math.cos(aci - 0.45), son.y - boy * Math.sin(aci - 0.45));
  ctx.lineTo(son.x, son.y);
  ctx.lineTo(son.x - boy * Math.cos(aci + 0.45), son.y - boy * Math.sin(aci + 0.45));
  ctx.stroke();
}

function fircaTuru(kip, ozellik) {
  return {
    nokta: "serbest",
    tutamakImleci: "pointer",
    ciz(ctx, c, boyut, secili, stil) {
      const k = fircaNoktalari(c);
      if (k.length < 2 || k.some((v) => v.x == null || v.y == null)) return;
      ctx.save();
      cizgiUygula(ctx, stil, secili ? 1 : 0);
      if (kip === "vurgulayici") ctx.strokeStyle = cizimRgba(stil.renk, stil.saydamlik ?? 0.35);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      fircaYolu(ctx, k);
      ctx.stroke();
      if (kip === "ok") fircaOkBasi(ctx, k, ctx.lineWidth);
      ctx.restore();
    },
    isabet(c, x, y) {
      const k = fircaNoktalari(c);
      if (k.some((v) => v.x == null || v.y == null)) return null;
      const pay = Math.max(YAKINLIK, (Number(cizimStili(c).kalinlik) || 1) / 2 + 3);
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const v of k) { if (v.x < x0) x0 = v.x; if (v.x > x1) x1 = v.x; if (v.y < y0) y0 = v.y; if (v.y > y1) y1 = v.y; }
      if (x < x0 - pay || x > x1 + pay || y < y0 - pay || y > y1 + pay) return null;
      for (let j = 0; j < k.length - 1; j++) {
        if (fircaParcaUzakligi(x, y, k[j].x, k[j].y, k[j + 1].x, k[j + 1].y) <= pay) return "govde";
      }
      return null;
    },
    // Çizim bitince: ekranda FIRCA_SADE_PAYI pikselden az sapan ara noktalar atılır.
    olusunca(c) {
      const k = fircaNoktalari(c);
      if (k.some((v) => v.x == null || v.y == null)) return;
      c.n = fircaSadelestir(k, FIRCA_SADE_PAYI).map((i) => c.n[i]);
    },
    ...ozellik,
  };
}

const FIRCA_IPUCU = "Basılı tutup çiz, bırakınca biter";
const FIRCA_KALEM_ALANLARI = [
  { alan: "renk", tip: "renk", ad: "Çizgi" },
  { alan: "kalinlik", tip: "kalinlik" },
  { alan: "cizgi", tip: "cizgi" },
];

cizim.turEkle("firca", fircaTuru("firca", {
  ad: "Fırça",
  ikon: '<path d="M3.5 14.5c2-1 2.5-4.5 5-5s2.5 3 5 2.5S16 7 17 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  tus: "B",
  kategori: "sekiller", bolum: "Fırçalar", sira: 91,
  ipucuEk: FIRCA_IPUCU,
  varsayilanStil: { renk: "var(--m-cizim)", kalinlik: 2, cizgi: "duz" },
  stilAlanlari: FIRCA_KALEM_ALANLARI,
}));

cizim.turEkle("vurgulayici", fircaTuru("vurgulayici", {
  ad: "Vurgulayıcı",
  ikon: '<path d="M3.5 13.5c2.5-1.5 4-5 7-5s3.5 2 6-1" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" opacity=".45"/>',
  kategori: "sekiller", bolum: "Fırçalar", sira: 92,
  ipucuEk: `${FIRCA_IPUCU} · yarı saydam, kalın`,
  varsayilanStil: { renk: "var(--m-uyari)", saydamlik: 0.35, kalinlik: 12, cizgi: "duz" },
  stilAlanlari: [
    { alan: "renk", tip: "dolgu", ad: "Kalem", saydamlik: "saydamlik" },
    { alan: "kalinlik", tip: "kalinlik", secenekler: [6, 10, 12, 16, 24] },
  ],
}));

cizim.turEkle("ok-firca", fircaTuru("ok", {
  ad: "Ok fırçası",
  ikon: '<path d="M3 15c2.5-.5 3-5 6-5.5s3.5 2 7.5-4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>' +
    '<path d="M12.3 5.2l4.2-.2.2 4.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
  kategori: "sekiller", bolum: "Oklar", sira: 93,
  ipucuEk: `${FIRCA_IPUCU} · ucunda ok`,
  varsayilanStil: { renk: "var(--m-cizim)", kalinlik: 2, cizgi: "duz" },
  stilAlanlari: FIRCA_KALEM_ALANLARI,
}));

modulHazir("firca");
